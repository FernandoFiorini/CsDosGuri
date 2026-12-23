"""Procura demos novas, lê e atualiza dados/partidas.json.

    python coletor/atualizar.py              lê as demos novas
    python coletor/atualizar.py --publicar   lê, faz commit + push dos dados e apaga
                                             as demos que já estão no site
    python coletor/atualizar.py --vigiar     fica de olho e repete sozinho
    python coletor/atualizar.py --tudo       relê todas as demos do zero
"""
import argparse
import bz2
import gzip
import hashlib
import json
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

import zstandard

sys.path.insert(0, str(Path(__file__).parent))
import leitor

RAIZ = Path(__file__).resolve().parent.parent
GURIS = RAIZ / "dados" / "guris.json"
PARTIDAS = RAIZ / "dados" / "partidas.json"
CACHE = RAIZ / ".cache"
LIDOS = CACHE / "lidos.json"
EXTENSOES = (".dem", ".dem.zst", ".dem.gz", ".dem.bz2")
INTERVALO = 30  # segundos entre as olhadas do --vigiar
PARADA = 15     # só lê arquivo que não muda há tantos segundos (download terminou)


def carregar(arquivo, padrao):
    return json.loads(arquivo.read_text("utf-8")) if arquivo.exists() else padrao


def salvar(arquivo, dados, **opcoes):
    arquivo.parent.mkdir(exist_ok=True)
    tmp = arquivo.with_suffix(".tmp")
    tmp.write_text(json.dumps(dados, ensure_ascii=False, **opcoes) + "\n", "utf-8", newline="\n")
    tmp.replace(arquivo)


def pastas():
    """Pasta dados/ do projeto e a de replays do CS2 (em qualquer biblioteca da Steam)."""
    lista = [RAIZ / "dados"]
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as k:
            steam = Path(winreg.QueryValueEx(k, "SteamPath")[0])
        vdf = (steam / "steamapps" / "libraryfolders.vdf").read_text("utf-8", "ignore")
        for lib in re.findall(r'"path"\s+"(.+?)"', vdf):
            lista.append(Path(lib.replace("\\\\", "\\"))
                         / "steamapps/common/Counter-Strike Global Offensive/game/csgo/replays")
    except OSError:
        pass
    return [p for p in lista if p.is_dir()]


def data_da_partida(arquivo):
    """(ISO, é aproximada?). O .info da Valve e o nome da GC têm a data certa."""
    info = arquivo.with_name(arquivo.name + ".info")
    if info.exists():
        b = info.read_bytes()
        # protobuf: campo 1 (id) e depois campo 2 (horário em segundos), ambos varint
        i, campos = 0, {}
        try:
            while i < len(b) and len(campos) < 2 and b[i] & 7 == 0:
                campo, i, valor, desl = b[i] >> 3, i + 1, 0, 0
                while True:
                    valor |= (b[i] & 127) << desl
                    desl += 7
                    i += 1
                    if not b[i - 1] & 128:
                        break
                campos[campo] = valor
        except IndexError:
            campos = {}
        if 1_600_000_000 < campos.get(2, 0) < 4_000_000_000:
            return datetime.fromtimestamp(campos[2]).isoformat(timespec="minutes"), False
    m = re.search(r"(20\d\d-\d\d-\d\d)__(\d\d)(\d\d)", arquivo.name)
    if m:
        return f"{m[1]}T{m[2]}:{m[3]}", False
    # O número da partida da Valve embute o horário, uns 40 minutos à frente do .info
    # (medido em 8 partidas; sobra um erro de uns 10 minutos).
    m = re.search(r"(?:^|_)(\d{21})_", arquivo.name)
    if m:
        segundos = (int(m[1]) >> 31) - 2400
        if 1_600_000_000 < segundos < 4_000_000_000:
            return datetime.fromtimestamp(segundos).isoformat(timespec="minutes"), True
    return datetime.fromtimestamp(arquivo.stat().st_mtime).isoformat(timespec="minutes"), True


def descompactar(arquivo):
    """Devolve (caminho da .dem, é temporária?)."""
    if arquivo.suffix == ".dem":
        return arquivo, False
    CACHE.mkdir(exist_ok=True)
    destino = CACHE / "temp.dem"
    with open(destino, "wb") as saida:
        if arquivo.suffix == ".zst":
            with open(arquivo, "rb") as e:
                zstandard.ZstdDecompressor().copy_stream(e, saida)
        else:
            abrir = gzip.open if arquivo.suffix == ".gz" else bz2.open
            with abrir(arquivo, "rb") as e:
                shutil.copyfileobj(e, saida, 1 << 20)
    return destino, True


def atualizar(tudo=False):
    """Lê o que for novo. Devolve quantas partidas entraram ou mudaram."""
    texto_guris = GURIS.read_bytes()
    guris = {s: g["id"] for g in json.loads(texto_guris)["guris"] for s in g["steamids"]}
    # Mudou a lista de guris ou o leitor? Então as demos que ainda existem são relidas.
    versao = hashlib.sha1(texto_guris + Path(leitor.__file__).read_bytes()).hexdigest()[:10]
    lidos = carregar(LIDOS, {})
    if tudo or lidos.get("versao") != versao:
        lidos = {"versao": versao, "arquivos": {}}

    partidas = {p["id"]: p for p in carregar(PARTIDAS, {"partidas": []})["partidas"]}
    mudou = 0
    for pasta in pastas():
        for arq in sorted(pasta.iterdir()):
            if not arq.name.lower().endswith(EXTENSOES) or not arq.is_file():
                continue
            st = arq.stat()
            chave = f"{arq}|{st.st_size}|{int(st.st_mtime)}"
            if chave in lidos["arquivos"] or time.time() - st.st_mtime < PARADA:
                continue
            print(f"Lendo {arq.name} ...", flush=True)
            registro = {}
            try:
                demo, temporaria = descompactar(arq)
                try:
                    partida, gente, _ = leitor.ler(demo, guris)
                finally:
                    if temporaria:
                        demo.unlink(missing_ok=True)
                partida["data"], aprox = data_da_partida(arq)
                if aprox:
                    partida["dataAprox"] = True
                antiga = partidas.get(partida["id"])
                # Cópia baixada depois não pode trocar a data certa por uma pior.
                if antiga and (aprox and (not antiga.get("dataAprox")
                                          or antiga["data"] < partida["data"])):
                    partida["data"] = antiga["data"]
                    partida.pop("dataAprox", None)
                    if antiga.get("dataAprox"):
                        partida["dataAprox"] = True
                registro = {"partida": partida["id"], "gente": gente}
                if antiga == partida:
                    print("   já estava no site")
                else:
                    partidas[partida["id"]] = partida
                    mudou += 1
                    print(f"   ok: {partida['mapa']} ({partida['origem']}) com "
                          + ", ".join(partida["jogadores"]))
            except leitor.DemoInvalida as e:
                registro = {"ignorada": str(e)}
                print(f"   ignorada: {e}")
            except (OSError, EOFError, zstandard.ZstdError) as e:
                print(f"   não consegui abrir, tento de novo na próxima: {e}")
                continue
            lidos["arquivos"][chave] = registro
            salvar(LIDOS, lidos)

    if mudou:
        ordem = sorted(partidas.values(), key=lambda p: p["data"], reverse=True)
        salvar(PARTIDAS, {"atualizado": datetime.now().isoformat(timespec="minutes"),
                          "partidas": ordem}, separators=(",", ":"))
    return mudou, lidos, guris


def mostrar_desconhecidos(lidos, guris):
    """Quem jogou do lado de um guri e ainda não está em guris.json."""
    vistos, contadas = {}, set()
    for r in lidos["arquivos"].values():
        if "gente" not in r or r["partida"] in contadas:
            continue
        contadas.add(r["partida"])
        lados = {j["time"] for s, j in r["gente"].items() if s in guris}
        for s, j in r["gente"].items():
            if s not in guris and j["time"] in lados:
                vistos.setdefault(s, [0, j["nome"]])[0] += 1
    if vistos:
        print("\nJogaram no time de algum guri e não estão em dados/guris.json:")
        for s, (n, nome) in sorted(vistos.items(), key=lambda x: -x[1][0])[:15]:
            print(f"   {s}  {n}x  {nome}")


def git(*args):
    return subprocess.run(["git", "-C", str(RAIZ), *args], capture_output=True,
                          text=True, encoding="utf-8", errors="replace")


def publicar():
    """Commit + push de dados/. Devolve True se o GitHub ficou com os dados daqui."""
    if not git("remote").stdout.strip():
        print("Sem repositório no GitHub ainda: nada foi publicado (veja o README).")
        return False
    git("add", "--", "dados")
    if git("diff", "--cached", "--quiet", "--", "dados").returncode:
        r = git("commit", "-m", "Partidas " + datetime.now().strftime("%d/%m/%Y"), "--", "dados")
        if r.returncode:
            print("O commit falhou:\n" + r.stderr + r.stdout)
            return False
    # Só faz push se tem commit que o GitHub ainda não tem (este ou um push que falhou antes).
    pendentes = git("rev-list", "--count", "@{upstream}..HEAD")
    if pendentes.returncode == 0 and pendentes.stdout.strip() == "0":
        print("Nada novo para publicar: o site já está em dia.")
        return True
    r = git("push")
    if r.returncode:
        print("O push falhou, nenhuma demo foi apagada:\n" + r.stderr)
        return False
    print("Publicado! O site atualiza em 1 ou 2 minutos.")
    return True


def apagar_publicadas(lidos):
    """Apaga as demos cuja partida já está no GitHub. Ignoradas e alteradas ficam."""
    r = git("show", "@{upstream}:dados/partidas.json")  # a cópia que está no GitHub
    if r.returncode:
        print("Não consegui ler os dados do GitHub: nenhuma demo foi apagada.")
        return
    no_site = {p["id"] for p in json.loads(r.stdout)["partidas"]}
    apagadas, liberado = 0, 0
    for chave, registro in lidos["arquivos"].items():
        if registro.get("partida") not in no_site:
            continue
        caminho, tamanho, mtime = chave.rsplit("|", 2)
        demo = Path(caminho)
        try:
            st = demo.stat()
        except FileNotFoundError:
            continue
        # Só a mesma demo que foi lida: se o arquivo mudou, ele ainda não foi validado.
        if st.st_size != int(tamanho) or int(st.st_mtime) != int(mtime):
            continue
        try:
            demo.unlink()
        except OSError as e:
            print(f"   não consegui apagar {demo.name}: {e}")
            continue
        demo.with_name(demo.name + ".info").unlink(missing_ok=True)
        apagadas += 1
        liberado += st.st_size
    if apagadas:
        print(f"{apagadas} demo(s) já publicada(s) apagada(s): {liberado / 2**30:.1f} GB liberados.")


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="Atualiza as estatísticas a partir das demos.")
    ap.add_argument("--publicar", action="store_true", help="commit + push dos dados")
    ap.add_argument("--vigiar", action="store_true", help="repete sozinho quando surgir demo nova")
    ap.add_argument("--tudo", action="store_true", help="relê todas as demos")
    op = ap.parse_args()

    mudou, lidos, guris = atualizar(op.tudo)
    print(f"\n{mudou} partida(s) nova(s) ou atualizada(s).")
    mostrar_desconhecidos(lidos, guris)
    if op.publicar and publicar():
        apagar_publicadas(lidos)
    if op.vigiar:
        print("\nDe olho nas demos novas. Ctrl+C para parar.")
        while True:
            time.sleep(INTERVALO)
            mudou, lidos, _ = atualizar()
            if mudou and op.publicar and publicar():
                apagar_publicadas(lidos)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass

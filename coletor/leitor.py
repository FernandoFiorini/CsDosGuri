"""Lê uma demo de CS2 e devolve as estatísticas dos guris naquela partida."""
import hashlib
from bisect import bisect_right
from collections import Counter, defaultdict

from demoparser2 import DemoParser

TICKS_POR_SEGUNDO = 64
CEGO_MIN = 1.0  # abaixo disso a tela mal pisca: não conta como cegueira

GRANADAS = {
    "weapon_flashbang": "flashes",
    "weapon_smokegrenade": "smokes",
    "weapon_hegrenade": "hes",
    "weapon_molotov": "molotovs",
    "weapon_incgrenade": "molotovs",
    "weapon_decoy": "decoys",
}
NOMES_GRANADA = {
    "Flashbang", "Smoke Grenade", "High Explosive Grenade",
    "Molotov", "Incendiary Grenade", "Decoy Grenade",
}
SNIPERS = {"awp", "ssg08", "scar20", "g3sg1"}
FOGO = {"inferno", "molotov", "incgrenade"}


class DemoInvalida(Exception):
    pass


def eh_faca(arma):
    return "knife" in arma or "bayonet" in arma


def sid(valor):
    """SteamID como texto; vazio quando não houver jogador (mundo, bomba)."""
    if valor is None or valor != valor:
        return ""
    texto = str(valor)
    return texto if texto.isdigit() and len(texto) == 17 else ""


def ler(caminho, guris):
    """guris: {steamid: id}. Devolve (partida, jogadores_da_demo)."""
    try:
        p = DemoParser(str(caminho))
        cab = p.parse_header()
        existentes = set(p.list_game_events())
    except BaseException as e:  # o leitor em Rust pode lançar PanicException
        if isinstance(e, KeyboardInterrupt):
            raise
        motivo = "demo do CS:GO antigo" if "Source1" in str(e) else str(e)[:120]
        raise DemoInvalida(motivo) from None

    def eventos(nome, player=(), other=()):
        # round_end é montado pelo leitor e não aparece na lista de eventos
        if nome not in existentes and nome != "round_end":
            return []
        df = p.parse_event(nome, player=list(player), other=list(other))
        return df.to_dict("records") if len(df) else []

    # A partida começa no último "match start": antes dele é aquecimento e round de faca.
    inicios = [e["tick"] for e in eventos("round_announce_match_start")]
    if not inicios:
        raise DemoInvalida("não achei o início da partida")
    inicio = max(inicios)

    rounds = sorted(
        (e["tick"], e["winner"]) for e in eventos("round_end")
        if e["tick"] > inicio and e["winner"] in ("CT", "T")
    )
    if not rounds:
        raise DemoInvalida("nenhum round completo")
    fim = rounds[-1][0]
    fins = [t for t, _ in rounds]

    # Cada round vai do fim do freeze até o próximo: kill no "pós-round" é do round que acabou.
    largadas = sorted(e["tick"] for e in eventos("round_freeze_end") if e["tick"] >= inicio)

    def round_de(tick):
        return min(max(bisect_right(largadas, tick) - 1, 0), len(fins) - 1)

    # Depois do último round ainda rola tiro por alguns segundos, e o jogo conta.
    paineis = [e["tick"] for e in eventos("cs_win_panel_match") if e["tick"] >= fim]
    limite = max(paineis) if paineis else fim

    def validos(lista):
        return [e for e in lista if inicio < e["tick"] <= limite]

    # ---------- Times: o último time conhecido de cada um (aguenta quem caiu) ----------
    foto = p.parse_ticks(
        ["team_num", "team_rounds_total", "kills_total", "deaths_total",
         "assists_total", "damage_total", "mvps"], ticks=fins)
    times, oficial, nomes = {}, {}, {}
    presentes = defaultdict(int)
    placar = {}
    for l in foto.sort_values("tick").to_dict("records"):
        s = sid(l["steamid"])
        if not s or l["team_num"] not in (2, 3):
            continue
        time = int(l["team_num"])
        times[s] = (l["tick"], time)
        nomes[s] = l["name"]
        presentes[s] += 1
        oficial[s] = l
        if l["tick"] == fim:
            placar[time] = int(l["team_rounds_total"])
    if len(placar) != 2:
        raise DemoInvalida("placar final incompleto")

    def novo():
        return defaultdict(float)

    st = defaultdict(novo)
    armas = defaultdict(Counter)
    cegou_quem = defaultdict(Counter)
    feriu_quem = defaultdict(Counter)
    matou_quem = defaultdict(Counter)  # só aliados

    # ---------- Cegueira ----------
    cegueiras = defaultdict(list)  # vítima -> [(início, fim, autor, é aliado)]
    for e in validos(eventos("player_blind", ["team_num", "is_alive"])):
        a, v, dur = sid(e["attacker_steamid"]), sid(e["user_steamid"]), e["blind_duration"]
        if not v or not a or dur < CEGO_MIN or e.get("user_is_alive") is False:
            continue
        if a == v:
            st[a]["cegouSi"] += 1
            st[a]["cegouSiSeg"] += dur
        elif e["attacker_team_num"] == e["user_team_num"]:
            st[a]["cegouAliado"] += 1
            st[a]["cegouAliadoSeg"] += dur
            st[v]["cegadoPorAliado"] += 1
            st[v]["cegadoPorAliadoSeg"] += dur
            cegou_quem[a][v] += 1
        else:
            st[a]["cegouInimigo"] += 1
            st[a]["cegouInimigoSeg"] += dur
            st[v]["cegadoPorInimigo"] += 1
        cegueiras[v].append((e["tick"], e["tick"] + dur * TICKS_POR_SEGUNDO, a,
                             a != v and e["attacker_team_num"] == e["user_team_num"]))

    # ---------- Mortes ----------
    mortes = sorted(validos(eventos("player_death", ["team_num"])), key=lambda e: e["tick"])
    abates_round = defaultdict(Counter)
    abriu = set()
    ticks_morte = []
    for e in mortes:
        a, v, s = sid(e["attacker_steamid"]), sid(e["user_steamid"]), sid(e["assister_steamid"])
        if not v:
            continue
        arma = e["weapon"]
        r = round_de(e["tick"])
        apos = e["tick"] > fins[r]
        st[v]["mortes"] += 1
        ticks_morte.append((v, e["tick"]))
        if eh_faca(arma) and a and a != v:
            st[v]["mortesFaca"] += 1
        if arma == "taser":
            st[v]["mortesZeus"] += 1
        if arma in ("world", "worldspawn", "trigger_hurt"):
            st[v]["mortesQueda"] += 1
        if arma == "planted_c4":
            st[v]["mortesBomba"] += 1
        for ini, ate, autor, aliado in cegueiras[v]:
            if ini <= e["tick"] <= ate:
                st[v]["morreuCego"] += 1
                if aliado and a and a != v:
                    st[v]["morreuCegoPorAliado"] += 1
                    st[autor]["flashAssassina"] += 1
                break
        if a == v:
            st[v]["suicidios"] += 1
            st[v]["mortesPropriaGranada"] += arma == "hegrenade" or arma in FOGO
        elif a and e["attacker_team_num"] == e["user_team_num"]:
            st[a]["tk"] += 1
            matou_quem[a][v] += 1
        elif a:
            k = st[a]
            k["kills"] += 1
            armas[a][("knife" if eh_faca(arma) else arma)] += 1
            k["hs"] += bool(e["headshot"])
            k["killsFaca"] += eh_faca(arma)
            k["killsZeus"] += arma == "taser"
            k["killsAwp"] += arma == "awp"
            k["killsSniper"] += arma in SNIPERS
            k["killsGranada"] += arma == "hegrenade" or arma in FOGO
            k["killsNoscope"] += bool(e["noscope"]) and arma in SNIPERS
            k["killsFumaca"] += bool(e["thrusmoke"])
            k["killsParede"] += (e["penetrated"] or 0) > 0
            k["killsCego"] += bool(e["attackerblind"])
            k["killsPulando"] += bool(e["attackerinair"])
            abates_round[a][r] += 1
            if r not in abriu and not apos:
                abriu.add(r)
                k["primeiraKill"] += 1
                st[v]["primeiraMorte"] += 1
        if s:
            if e["assister_team_num"] != e["user_team_num"]:
                st[s]["assists"] += 1
                st[s]["assistsFlash"] += bool(e["assistedflash"])

    for a, por_round in abates_round.items():
        for n in por_round.values():
            if n >= 3:
                st[a][f"multi{min(n, 5)}"] += 1

    # ---------- Clutches: ficou sozinho contra 1 ou mais (clutchG3 = ganhou um 1x3) ----------
    vivos = defaultdict(lambda: {2: set(), 3: set()})
    for l in p.parse_ticks(["is_alive", "team_num"], ticks=largadas).to_dict("records"):
        s = sid(l["steamid"])
        if s and l["is_alive"] and l["team_num"] in (2, 3):
            vivos[round_de(l["tick"])][int(l["team_num"])].add(s)
    # Quem cai do jogo também deixa o time com um a menos.
    saidas = defaultdict(set)
    for e in mortes + validos(eventos("player_disconnect")):
        saidas[e["tick"]].add(sid(e["user_steamid"]))
    sozinho = set()  # (round, time): cada lado só conta uma vez, quando fica com um
    for tick in sorted(saidas):
        r = round_de(tick)
        if tick > fins[r]:
            continue
        for lado in vivos[r].values():
            lado -= saidas[tick]
        for time in (2, 3):
            contra = len(vivos[r][5 - time])
            if len(vivos[r][time]) == 1 and contra and (r, time) not in sozinho:
                sozinho.add((r, time))
                ganhou = rounds[r][1] == ("T" if time == 2 else "CT")
                st[next(iter(vivos[r][time]))][f"clutch{'G' if ganhou else 'P'}{min(contra, 5)}"] += 1

    # ---------- Granadas que foram junto para o caixão ----------
    alvo = defaultdict(set)
    for v, t in ticks_morte:
        if v in guris:
            alvo[t - 1].add(v)
    if alvo:
        inv = p.parse_ticks(["inventory"], ticks=sorted(alvo))
        for l in inv.to_dict("records"):
            s = sid(l["steamid"])
            if s in alvo.get(l["tick"], ()) and l["inventory"] is not None:
                st[s]["granadasNoCaixao"] += sum(i in NOMES_GRANADA for i in l["inventory"])

    # ---------- Dano ----------
    # dmg_health é o dano bruto (AWP na cabeça passa de 400): vale só a vida que o alvo tinha.
    vida = {}
    for e in sorted(validos(eventos("player_hurt", ["team_num"])), key=lambda e: e["tick"]):
        a, v = sid(e["attacker_steamid"]), sid(e["user_steamid"])
        if not v:
            continue
        chave = (v, round_de(e["tick"]))
        dano, arma = max(vida.get(chave, 100) - e["health"], 0), e["weapon"]
        vida[chave] = e["health"]
        if not a:
            continue
        if a == v:
            st[a]["danoProprio"] += dano
        elif e["attacker_team_num"] == e["user_team_num"]:
            st[a]["danoAliado"] += dano
            feriu_quem[a][v] += dano
            st[v]["danoDeAliado"] += dano
        else:
            st[a]["dano"] += dano
            if arma == "hegrenade":
                st[a]["danoHe"] += dano
            elif arma in FOGO:
                st[a]["danoFogo"] += dano
            elif not eh_faca(arma):
                st[a]["acertos"] += 1

    # ---------- Tiros, facadas no vento e granadas ----------
    for e in validos(eventos("weapon_fire")):
        s, arma = sid(e["user_steamid"]), e["weapon"]
        if arma in GRANADAS:
            st[s][GRANADAS[arma]] += 1
        elif eh_faca(arma):
            st[s]["facadasNoVento"] += 1
        elif arma != "weapon_c4":
            st[s]["tiros"] += 1

    for nome, chave in (("bomb_planted", "plants"), ("bomb_defused", "defuses")):
        for e in validos(eventos(nome)):
            st[sid(e["user_steamid"])][chave] += 1

    # ---------- Saída ----------
    chaves = {s for s in guris if s in times}
    if not chaves:
        raise DemoInvalida("nenhum guri nesta partida")

    servidor = cab.get("server_name", "")
    baixo = servidor.lower()
    origem = ("Gamers Club" if "gamersclub" in baixo else "Faceit" if "faceit" in baixo
              else "Valve" if "valve" in baixo else "Outro")
    # Identidade pelo conteúdo: a mesma partida baixada duas vezes só conta uma.
    impressao = "|".join([cab["map_name"], *sorted(times),
                          *(str(e["tick"]) for e in mortes[:40])])

    jogadores = {}
    for s in sorted(chaves):
        time = times[s][1]
        meu, deles = placar[time], placar[5 - time]
        d = {k: (round(v, 1) if k.endswith("Seg") else int(v)) for k, v in st[s].items() if v}
        d["rounds"] = presentes[s]
        d["mvps"] = int(oficial[s]["mvps"] or 0)
        g = guris[s]
        jogadores[g] = {
            "nick": nomes[s],
            "placar": [meu, deles],
            "resultado": "V" if meu > deles else "D" if meu < deles else "E",
            "stats": d,
            "armas": dict(armas[s].most_common()),
            "cegouQuem": juntar(cegou_quem[s], guris),
            "feriuQuem": juntar(feriu_quem[s], guris),
            "matouQuem": juntar(matou_quem[s], guris),
        }
    partida = {
        "id": hashlib.sha1(impressao.encode()).hexdigest()[:12],
        "mapa": cab["map_name"],
        "origem": origem,
        "rounds": len(rounds),
        "jogadores": jogadores,
    }
    conferencia = {s: (int(st[s]["kills"]), int(oficial[s]["kills_total"]),
                       int(st[s]["mortes"]), int(oficial[s]["deaths_total"]),
                       int(st[s]["assists"]), int(oficial[s]["assists_total"]),
                       int(st[s]["dano"]), int(oficial[s]["damage_total"])) for s in times}
    return partida, {s: {"nome": nomes[s], "time": times[s][1]} for s in times}, conferencia


def juntar(contador, guris):
    """Troca SteamID por guri; quem é de fora vira 'outros' (não expõe desconhecido)."""
    saida = Counter()
    for s, n in contador.items():
        saida[guris.get(s, "outros")] += n
    return dict(saida)

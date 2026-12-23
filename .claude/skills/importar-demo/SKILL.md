---
name: importar-demo
description: Importa as demos novas de CS2 da pasta de replays para o site CS dos Guri, sem duplicar partidas, e publica se houver repositório. Use quando o usuário disser "importe demo", "importa a demo", "importar demos", "baixei uma demo", "atualiza o site" ou parecido.
---

# Importar demo

1. Na raiz do projeto, rode (cada demo leva alguns segundos; use timeout de 10 minutos):

   ```
   .venv/Scripts/python coletor/atualizar.py --publicar
   ```

   Se `.venv` não existir, crie antes: `python -m venv .venv` e `.venv/Scripts/python -m pip install -r requirements.txt`.

   O script lê a pasta `dados/` do projeto e a `replays` do CS2, e abre sozinho `.dem.bz2`, `.dem.gz` e `.dem.zst`. `--publicar` faz commit e push apenas da pasta `dados/` e, se o push der certo, apaga as demos cujas partidas já estão no GitHub; sem repositório remoto ou com push falho, não publica nem apaga nada.

2. Para cada partida nova, leia os números dela em `dados/partidas.json` (a mais recente vem primeiro).

3. Responda em português, curto:
   * quantas partidas entraram e, de cada uma: mapa, placar, resultado e K/D/A dos guris;
   * um ou dois destaques engraçados tirados dos números (aliados cegados, dano em aliado, granadas no caixão...);
   * se foi publicado ou não, e quantas demos foram apagadas.

## Como interpretar a saída

| Saída | Significado |
| ----- | ----------- |
| Nenhuma linha "Lendo" e 0 partidas | Todas as demos da pasta já foram importadas |
| `já estava no site` | Partida repetida: não duplicou |
| `ignorada: nenhum guri nesta partida` | Nenhum SteamID de `dados/guris.json` jogou |
| `ignorada:` com outro motivo | Demo antiga, incompleta ou corrompida: diga o motivo |
| `O push falhou` | Os dados foram salvos aqui, mas não publicados: mostre o erro |

Se o usuário acabou de baixar a demo e nada foi lido, pode ser que o download ainda não tenha terminado: arquivos alterados há menos de 15 segundos são pulados. Espere um pouco e rode mais uma vez.

## Cuidados

* Não edite `dados/partidas.json` à mão, nem apague `.cache/` ou `dados/partidas.json`.
* Não apague demos por conta própria, fora o que o `--publicar` já faz. Diga na resposta quantas demos ele apagou e quanto espaço liberou.
* A lista de "não estão em dados/guris.json" é só informativa. O grupo é fixo (Void, Nardi, m4gr3x e bz0T): não sugira cadastrar mais ninguém.

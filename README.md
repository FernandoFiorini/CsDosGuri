# 💡 CS dos Guri

Estatísticas (e vergonhas) dos guris no CS2, tiradas direto das demos: K/D, flashes, aliados cegados, fogo amigo, granada que morreu no bolso e por aí vai.

## Como atualizar

1. Baixe a demo no CS2, em *Assistir → Suas partidas → Baixar*.
2. Dê dois cliques em **`atualizar.bat`**.

Só entram as demos de duas pastas: a `dados/` deste projeto e a de replays do CS2:

`C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive\game\csgo\replays`

Para incluir uma demo da Faceit ou da Gamers Club, ou uma demo que um amigo mandou, copie o arquivo para uma delas (`.dem`, `.dem.zst`, `.dem.gz` ou `.dem.bz2`). A mesma partida repetida conta uma vez só.

Depois de publicar, o `atualizar.bat` **apaga as demos** cujas partidas já estão no GitHub, para liberar espaço. Demos ignoradas (CS:GO antigo, sem nenhum guri) ficam. Os números ficam em `dados/partidas.json`; só que um número novo criado depois não chega às partidas de demos já apagadas.

| Arquivo | O que faz |
| ------- | --------- |
| `atualizar.bat` | Lê as demos novas e publica |
| `vigiar.bat` | Fica aberto: cada demo que você baixar é lida e publicada sozinha |
| `ver-site.bat` | Abre o site neste PC, sem publicar |

Quem está com o site aberto recebe as partidas novas sem recarregar a página.

## Adicionar um amigo

Edite `dados/guris.json` com o SteamID64 dele (quem tem duas contas pode ter dois SteamIDs):

```json
{ "id": "fulano", "nome": "Fulano", "steamids": ["7656119..."] }
```

O `atualizar.bat` lista no final quem jogou no time dos guris e ainda não está cadastrado, com o SteamID pronto para copiar. Ao mudar a lista, as demos que ainda estão no PC são relidas para incluir a pessoa nas partidas antigas.

## Criar um título novo

Copie uma linha em `js/titulos.js`.

## Publicar no GitHub Pages (uma vez só)

Crie um repositório vazio e público no GitHub e rode nesta pasta:

```powershell
git init -b main
git add .
git commit -m "Primeira versão"
git remote add origin https://github.com/SEU_USUARIO/NOME_DO_REPO.git
git push -u origin main
```

Depois, no GitHub: *Settings → Pages → Deploy from a branch → main*.

## Como os números são contados

* Aquecimento e round de faca ficam de fora.
* Cegueira só conta a partir de 1 segundo.
* O dano vale só a vida que o alvo tinha, como no placar do jogo.
* Quem não está em `guris.json` nunca vai para o site: aparece só como "Aleatórios".
* Valve e Gamers Club informam a data certa da partida. Na Faceit vale a data do download, por isso o "por volta de".

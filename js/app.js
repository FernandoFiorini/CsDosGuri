/* Lê dados/partidas.json, soma as estatísticas e desenha as abas. */

const INTERVALO_BUSCA = 60000;

const ABAS = [
   ["placar", "📊 Placar"],
   ["titulos", "🏆 Títulos"],
   ["flashes", "💡 Flashes"],
   ["jogadores", "👥 Jogadores"],
   ["partidas", "🕒 Partidas"],
];

const ARMAS = {
   ak47: "AK-47", m4a1: "M4A4", m4a1_silencer: "M4A1-S", awp: "AWP", ssg08: "Scout", aug: "AUG",
   sg556: "SG 553", famas: "FAMAS", galilar: "Galil", g3sg1: "G3SG1", scar20: "SCAR-20",
   usp_silencer: "USP-S", hkp2000: "P2000", glock: "Glock", p250: "P250", fiveseven: "Five-SeveN",
   tec9: "Tec-9", cz75a: "CZ75", deagle: "Deagle", revolver: "R8", elite: "Dual Berettas",
   mac10: "MAC-10", mp9: "MP9", mp7: "MP7", mp5sd: "MP5-SD", ump45: "UMP-45", p90: "P90", bizon: "Bizon",
   nova: "Nova", xm1014: "XM1014", mag7: "MAG-7", sawedoff: "Cano serrado", m249: "M249", negev: "Negev",
   hegrenade: "HE", inferno: "Fogo", molotov: "Molotov", incgrenade: "Incendiária", flashbang: "Flash na cabeça",
   smokegrenade: "Smoke na cabeça", decoy: "Decoy na cabeça", knife: "Faca", taser: "Zeus", planted_c4: "C4",
};

const RESULTADOS = { V: "Vitória", D: "Derrota", E: "Empate" };

let dados = { partidas: [] };
let guris = [];
let filtroOrigem = "";
let jogadorAberto = null;
let ordem = { coluna: "kd", desc: true };

/* ---------- Utilidades ---------- */

/* Nicks vêm da demo (qualquer um escreve o que quiser): sempre texto, nunca HTML. */
function el(tag, classe, ...filhos) {
   const e = document.createElement(tag);
   if (classe) e.className = classe;
   e.append(...filhos.filter(f => f !== null && f !== undefined));
   return e;
}

const num = (v, casas = 0) =>
   v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;

const MAPAS = { dust2: "Dust 2", cbble: "Cobblestone" };

const nomeMapa = m => {
   const s = m.replace(/^(de|cs|ar)_/, "");
   return MAPAS[s] || s.charAt(0).toUpperCase() + s.slice(1);
};

function dataCurta(p) {
   const d = new Date(p.data);
   const dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
   if (p.dataAprox) return `por volta de ${dia}`;
   return `${dia} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

/* Estatística que não aparece na partida vale zero. */
const comZero = obj => new Proxy(obj, { get: (o, k) => (k in o ? o[k] : 0) });

const kd = s => s.kills / Math.max(s.mortes, 1);

/* ---------- Soma ---------- */

function somar(partidas) {
   return guris.map(g => {
      const s = { partidas: 0, vitorias: 0, derrotas: 0, empates: 0 };
      const armas = {}, cegouQuem = {};
      const juntar = (destino, origem) => {
         for (const [k, v] of Object.entries(origem)) destino[k] = (destino[k] || 0) + v;
      };
      for (const p of partidas) {
         const j = p.jogadores[g.id];
         if (!j) continue;
         s.partidas++;
         s[{ V: "vitorias", D: "derrotas", E: "empates" }[j.resultado]]++;
         juntar(s, j.stats);
         juntar(armas, j.armas);
         juntar(cegouQuem, j.cegouQuem);
      }
      return { ...g, s: comZero(s), armas, cegouQuem };
   }).filter(g => g.s.partidas > 0);
}

/* ---------- Peças ---------- */

function bloco(valor, rotulo, detalhe) {
   return el("div", "bloco",
      el("strong", "", valor), el("span", "", rotulo),
      detalhe ? el("small", "", detalhe) : null);
}

function botaoGuri(g) {
   const b = el("button", "link-guri", g.nome);
   b.onclick = () => {
      jogadorAberto = g.id;
      location.hash = "jogadores";
   };
   return b;
}

function cabecalho(nomes) {
   return el("thead", "", el("tr", "", ...nomes.map(n => {
      const th = el("th", "", n);
      th.scope = "col";
      return th;
   })));
}

const cartao = (titulo, ...filhos) => el("section", "card", el("h2", "", titulo), ...filhos);
const rolagem = tabela => el("div", "rolagem", tabela);
const nota = texto => el("p", "nota", texto);

/* ---------- Vitórias por mapa ---------- */

/* A partida vista pelo grupo; null quando os guris jogaram uns contra os outros. */
function visaoDoGrupo(p) {
   const js = Object.values(p.jogadores);
   return js.every(j => j.resultado === js[0].resultado) ? js[0] : null;
}

/* visao(p) devolve { resultado, placar } daquela partida, ou null para não contar. */
function cartaoMapas(titulo, partidas, visao) {
   const mapas = {};
   for (const p of partidas) {
      const j = visao(p);
      if (!j) continue;
      const m = mapas[p.mapa] ??= { nome: nomeMapa(p.mapa), V: 0, D: 0, E: 0, pro: 0, contra: 0 };
      m[j.resultado]++;
      m.pro += j.placar[0];
      m.contra += j.placar[1];
   }
   const linhas = Object.values(mapas)
      .map(m => ({ ...m, jogos: m.V + m.D + m.E, taxa: 100 * m.V / (m.V + m.D + m.E) }))
      .sort((a, b) => b.taxa - a.taxa || b.jogos - a.jogos || a.nome.localeCompare(b.nome));
   const tabela = el("table", "",
      cabecalho(["Mapa", "Taxa de vitória", "Jogos", "V", "D", "E", "Rounds"]),
      el("tbody", "", ...linhas.map(m => {
         const barra = el("span", "barra");
         barra.style.width = m.taxa + "%";
         return el("tr", "", el("td", "", m.nome),
            el("td", "", el("div", "taxa", el("span", "trilho", barra), el("strong", "", num(m.taxa) + "%"))),
            ...[m.jogos, m.V, m.D, m.E].map(v => el("td", "", num(v))),
            el("td", "", `${num(m.pro)} x ${num(m.contra)}`));
      })));
   return cartao(titulo, rolagem(tabela));
}

/* ---------- Placar ---------- */

const COLUNAS = [
   ["nome", "Guri", g => g.nome, v => v],
   ["partidas", "Jogos", g => g.s.partidas, v => num(v)],
   ["win", "Vitórias", g => 100 * g.s.vitorias / g.s.partidas, v => num(v) + "%"],
   ["kd", "K/D", g => kd(g.s), v => num(v, 2)],
   ["kills", "K", g => g.s.kills, v => num(v)],
   ["mortes", "D", g => g.s.mortes, v => num(v)],
   ["assists", "A", g => g.s.assists, v => num(v)],
   ["adr", "ADR", g => g.s.dano / g.s.rounds, v => num(v)],
   ["hs", "HS", g => g.s.kills ? 100 * g.s.hs / g.s.kills : 0, v => num(v) + "%"],
   ["flashes", "Flashes", g => g.s.flashes, v => num(v)],
   ["cegouAliado", "Aliados cegos", g => g.s.cegouAliado, v => num(v)],
];

function abaPlacar(lista, partidas) {
   const total = k => lista.reduce((t, g) => t + g.s[k], 0);

   /* Uma partida conta uma vez só, mesmo com vários guris nela. */
   const cont = { V: 0, D: 0, E: 0 };
   partidas.forEach(p =>
      new Set(Object.values(p.jogadores).map(j => j.resultado)).forEach(r => cont[r]++));

   const blocos = el("div", "blocos",
      bloco(num(partidas.length), partidas.length === 1 ? "partida" : "partidas",
         `${plural(cont.V, "vitória", "vitórias")}, ${plural(cont.D, "derrota", "derrotas")}`
         + (cont.E ? `, ${plural(cont.E, "empate", "empates")}` : "")),
      bloco(num(total("kills")), "kills", `e ${num(total("mortes"))} mortes`),
      bloco(num(total("flashes")), "flashes jogadas", `cegaram ${plural(total("cegouInimigo"), "inimigo", "inimigos")}`),
      bloco(num(total("cegouAliado")), "aliados cegados", `${num(total("cegouAliadoSeg"))} segundos de tela branca`),
      bloco(num(total("danoAliado")), "de dano em aliado", plural(total("tk"), "aliado morto", "aliados mortos")),
      bloco(num(total("granadasNoCaixao")), "granadas no caixão", "morreram no bolso do dono"));

   const valor = COLUNAS.find(c => c[0] === ordem.coluna)[2];
   const linhas = [...lista].sort((a, b) => {
      const x = valor(a), y = valor(b);
      const r = typeof x === "string" ? x.localeCompare(y) : x - y;
      return ordem.desc ? -r : r;
   });

   const cab = el("tr");
   for (const [id, rotulo] of COLUNAS) {
      const ativo = id === ordem.coluna;
      const b = el("button", "", rotulo + (ativo ? (ordem.desc ? " ▼" : " ▲") : ""));
      b.onclick = () => {
         ordem = { coluna: id, desc: ativo ? !ordem.desc : id !== "nome" };
         desenhar();
      };
      const th = el("th", "", b);
      th.scope = "col";
      if (ativo) th.setAttribute("aria-sort", ordem.desc ? "descending" : "ascending");
      cab.append(th);
   }
   const corpo = el("tbody", "", ...linhas.map(g => el("tr", "", ...COLUNAS.map(([id, , v, fmt]) =>
      el("td", id === ordem.coluna ? "ativo" : "", id === "nome" ? botaoGuri(g) : fmt(v(g)))))));

   return [
      cartao("Resumo da desgraça", blocos),
      cartao("Placar dos guri", rolagem(el("table", "", el("thead", "", cab), corpo)),
         nota("Clique no título de uma coluna para ordenar e no nome para ver os detalhes.")),
      cartaoMapas("Vitórias por mapa", partidas, visaoDoGrupo),
   ];
}

/* ---------- Títulos ---------- */

function linhaTitulo(t, lista) {
   const casas = t.casas ?? 1;
   const fator = 10 ** casas;
   const valores = lista.map(g => ({ g, v: Math.round((t.valor(g.s) || 0) * fator) / fator }));
   const maior = Math.max(...valores.map(x => x.v));
   const unidade = maior === 1 && t.um || t.unidade;

   return el("li", maior > 0 ? "" : "vago",
      el("div", "", el("h3", "", t.nome), el("p", "", t.desc)),
      el("div", "titulo-dono",
         el("strong", "", maior > 0 ? valores.filter(x => x.v === maior).map(x => x.g.nome).join(" e ") : "Vago"),
         maior > 0 ? el("p", "", num(maior, casas) + (unidade.startsWith("%") ? "" : " ") + unidade) : null));
}

function abaTitulos(lista) {
   const grupo = (tipo, nome) => cartao(nome, el("ul", "titulos",
      ...TITULOS.filter(t => t.tipo === tipo).map(t => linhaTitulo(t, lista))));
   return [el("div", "titulos-grupos", grupo("gloria", "Glória"), grupo("vergonha", "Vergonha"))];
}

/* ---------- Flashes ---------- */

function abaFlashes(lista) {
   const saldo = s => s.cegouInimigo - s.cegouAliado - s.cegouSi;
   const resumo = el("table", "",
      cabecalho(["Guri", "Flashes", "Inimigos cegos", "Aliados cegos", "A si mesmo", "Saldo", "Aliado cego (seg)", "Assists de flash"]),
      el("tbody", "", ...[...lista].sort((a, b) => saldo(b.s) - saldo(a.s)).map(g => {
         const n = saldo(g.s);
         return el("tr", "",
            el("td", "", botaoGuri(g)), el("td", "", num(g.s.flashes)), el("td", "", num(g.s.cegouInimigo)),
            el("td", "", num(g.s.cegouAliado)), el("td", "", num(g.s.cegouSi)),
            el("td", n < 0 ? "ruim" : "bom", (n > 0 ? "+" : "") + num(n)),
            el("td", "", num(g.s.cegouAliadoSeg)), el("td", "", num(g.s.assistsFlash)));
      })));

   const alvos = [...lista.map(g => [g.id, g.nome]), ["outros", "Aleatórios"]];
   const maior = Math.max(1, ...lista.flatMap(g => alvos.map(([id]) => g.cegouQuem[id] || 0)));
   const matriz = el("table", "matriz",
      cabecalho(["Quem jogou", ...alvos.map(a => a[1])]),
      el("tbody", "", ...lista.map(g => el("tr", "", el("td", "", botaoGuri(g)), ...alvos.map(([id]) => {
         if (id === g.id) return el("td", "proprio", "–");
         const n = g.cegouQuem[id] || 0;
         const td = el("td", "", num(n));
         td.style.backgroundColor = `rgba(224, 108, 80, ${0.6 * n / maior})`;
         return td;
      })))));

   return [
      cartao("Quem sabe jogar flash?", rolagem(resumo),
         nota("Saldo: inimigos cegados menos aliados e a si mesmo. Só conta cegueira de 1 segundo ou mais.")),
      cartao("Quem cegou quem no próprio time", rolagem(matriz),
         nota("Cada linha mostra os aliados que aquele guri cegou. Quanto mais forte a cor, mais processo.")),
   ];
}

/* ---------- Jogadores ---------- */

function abaJogadores(lista, partidas) {
   const g = lista.find(x => x.id === jogadorAberto) || lista[0];
   const s = g.s;
   const escolha = el("div", "escolha", ...lista.map(x => {
      const b = el("button", "aba" + (x === g ? " ativa" : ""), x.nome);
      b.setAttribute("aria-pressed", x === g);
      b.onclick = () => { jogadorAberto = x.id; desenhar(); };
      return b;
   }));

   const grupo = (titulo, itens) => cartao(titulo, el("dl", "lista", ...itens.map(([r, v]) =>
      el("div", "", el("dt", "", r), el("dd", "", typeof v === "number" ? num(v) : v)))));

   const armas = Object.entries(g.armas).sort((a, b) => b[1] - a[1]).slice(0, 8);
   const barras = el("div", "barras", ...armas.map(([a, n]) => {
      const b = el("span", "barra");
      b.style.width = 100 * n / armas[0][1] + "%";
      return el("div", "barra-linha", el("span", "", ARMAS[a] || a), el("span", "trilho", b), el("strong", "", num(n)));
   }));

   const forma = el("div", "forma", ...partidas.filter(p => p.jogadores[g.id]).slice(0, 10).map(p => {
      const j = p.jogadores[g.id];
      const d = el("span", "ponto " + j.resultado, j.resultado);
      d.title = `${nomeMapa(p.mapa)} ${j.placar.join(" x ")}`;
      return d;
   }), el("span", "nota", "mais recente primeiro"));

   return [
      escolha,
      cartao(g.nome, el("div", "blocos",
         bloco(num(kd(s), 2), "K/D", `${num(s.kills)} / ${num(s.mortes)} / ${num(s.assists)}`),
         bloco(num(s.dano / s.rounds), "de ADR", `${num(s.rounds)} rounds`),
         bloco(num(s.kills ? 100 * s.hs / s.kills : 0) + "%", "de headshot"),
         bloco(`${num(s.vitorias)}V ${num(s.derrotas)}D`, "resultados", s.empates ? plural(s.empates, "empate", "empates") : "")), forma),
      cartaoMapas("🗺️ Vitórias por mapa", partidas, p => p.jogadores[g.id]),
      el("div", "colunas",
         grupo("💡 Flash e granada", [
            ["Flashes jogadas", s.flashes], ["Inimigos cegados", s.cegouInimigo], ["Aliados cegados", s.cegouAliado],
            ["Cegou a si mesmo", s.cegouSi], ["Cegado por aliado", s.cegadoPorAliado],
            ["Morreu cego por aliado", s.morreuCegoPorAliado], ["Smokes", s.smokes], ["HEs", s.hes],
            ["Molotovs", s.molotovs], ["Dano de HE", s.danoHe], ["Dano de fogo", s.danoFogo],
            ["Granadas no caixão", s.granadasNoCaixao]]),
         grupo("🤡 Vergonha alheia", [
            ["Dano em aliado", s.danoAliado], ["Aliados mortos", s.tk], ["Dano em si mesmo", s.danoProprio],
            ["Suicídios", s.suicidios], ["Primeiro a morrer", s.primeiraMorte], ["Morreu cego", s.morreuCego],
            ["Morreu na própria granada", s.mortesPropriaGranada],
            ["Morreu na faca", s.mortesFaca], ["Morreu no zeus", s.mortesZeus], ["Morreu na C4", s.mortesBomba],
            ["Golpes de faca", s.facadasNoVento], ["Tiros dados", s.tiros],
            ["Tiros por acerto", s.acertos ? num(s.tiros / s.acertos, 1) : "–"]]),
         grupo("👑 Jogadas", [
            ["Primeira kill do round", s.primeiraKill], ["Rounds com 3 kills", s.multi3], ["Rounds com 4 kills", s.multi4],
            ["Aces", s.multi5], ["MVPs", s.mvps], ["Kills de sniper", s.killsSniper], ["Kills na faca", s.killsFaca], ["Kills de zeus", s.killsZeus],
            ["Noscopes", s.killsNoscope], ["Pela smoke", s.killsFumaca], ["Pela parede", s.killsParede],
            ["Matou cego", s.killsCego], ["Matou pulando", s.killsPulando],
            ["Bombas plantadas", s.plants], ["Bombas desarmadas", s.defuses]]),
         grupo("Clutches ganhos", [
            ["Total", clutches(s, "G"), clutches(s, "P")],
            ...[1, 2, 3, 4, 5].map(n => ["1x" + n, s["clutchG" + n], s["clutchP" + n]]),
         ].map(([rotulo, ganhos, perdidos]) =>
            [rotulo, ganhos + perdidos ? `${num(ganhos)} de ${num(ganhos + perdidos)}` : "–"])),
         cartao("🔫 Kills por arma", armas.length ? barras : nota("Nenhuma kill ainda. Força."))),
   ];
}

/* ---------- Partidas ---------- */

function abaPartidas(_, partidas) {
   return partidas.map(p => {
      const js = guris.filter(g => p.jogadores[g.id])
         .map(g => ({ g, j: p.jogadores[g.id], s: comZero(p.jogadores[g.id].stats) }))
         .sort((a, b) => kd(b.s) - kd(a.s));
      /* Guris em times opostos: não dá para chamar de vitória nem derrota. */
      const rivais = new Set(js.map(x => x.j.resultado)).size > 1;
      const { resultado, placar } = js[0].j;
      const tabela = el("table", "",
         cabecalho(["Guri", "K", "D", "A", "ADR", "Flashes", "Inimigos cegos", "Aliados cegos", "Dano em aliado"]),
         el("tbody", "", ...js.map(({ g, j, s }) => {
            const nome = el("td", "", botaoGuri(g));
            nome.title = "Nick na partida: " + j.nick;
            return el("tr", "", nome, ...[s.kills, s.mortes, s.assists, s.dano / s.rounds, s.flashes,
               s.cegouInimigo, s.cegouAliado, s.danoAliado].map(v => el("td", "", num(v))));
         })));
      return el("section", "card",
         el("div", "partida-topo", el("h2", "", nomeMapa(p.mapa)),
            el("span", "placar", `${placar[0]} x ${placar[1]}`),
            el("span", "selo " + (rivais ? "" : resultado), rivais ? "Guri contra guri" : RESULTADOS[resultado]),
            el("span", "nota", `${p.origem}, ${dataCurta(p)}`)),
         rolagem(tabela));
   });
}

/* ---------- Tela ---------- */

const PAGINAS = { placar: abaPlacar, titulos: abaTitulos, flashes: abaFlashes, jogadores: abaJogadores, partidas: abaPartidas };

function desenhar() {
   const pedida = location.hash.slice(1);
   const atual = Object.hasOwn(PAGINAS, pedida) ? pedida : "placar";
   document.getElementById("abas").replaceChildren(...ABAS.map(([id, nome]) => {
      const a = el("a", "aba" + (id === atual ? " ativa" : ""), nome);
      a.href = "#" + id;
      if (id === atual) a.setAttribute("aria-current", "page");
      return a;
   }));

   const sel = document.getElementById("filtroOrigem");
   const origens = [...new Set(dados.partidas.map(p => p.origem))].sort();
   if (!origens.includes(filtroOrigem)) filtroOrigem = "";
   sel.replaceChildren(new Option("Todas", ""), ...origens.map(o => new Option(o, o)));
   sel.value = filtroOrigem;

   const partidas = dados.partidas.filter(p => !filtroOrigem || p.origem === filtroOrigem);
   const lista = somar(partidas);
   document.getElementById("conteudo").replaceChildren(...(lista.length
      ? PAGINAS[atual](lista, partidas)
      : [el("section", "card", "Nenhuma partida ainda. Baixe uma demo pelo CS2 e rode o atualizar.bat.")]));
}

async function buscar() {
   const ler = async arq => {
      const r = await fetch(`dados/${arq}.json?t=${Date.now()}`, { cache: "no-store" });
      if (!r.ok) throw new Error(`${arq}: HTTP ${r.status}`);
      return r.json();
   };
   const [novo, lista] = await Promise.all([ler("partidas"), ler("guris")]);
   if (novo.atualizado === dados.atualizado) return;
   const primeira = !dados.atualizado;
   const novas = novo.partidas.length - dados.partidas.length;
   dados = novo;
   guris = lista.guris;
   document.getElementById("subtitulo").textContent = "Atualizado em " + dataCurta({ data: novo.atualizado });
   desenhar();
   if (!primeira && novas > 0) avisar(`🚨 ${plural(novas, "partida nova", "partidas novas")} no site`);
}

function avisar(texto) {
   const a = document.getElementById("aviso");
   a.textContent = texto;
   a.hidden = false;
   setTimeout(() => { a.hidden = true; }, 6000);
}

window.addEventListener("hashchange", desenhar);
document.getElementById("filtroOrigem").onchange = e => {
   filtroOrigem = e.target.value;
   desenhar();
};
buscar().catch(e => {
   console.error(e);
   document.getElementById("subtitulo").textContent = location.protocol === "file:"
      ? "Abra pelo ver-site.bat: o navegador não deixa ler os dados direto do arquivo."
      : "Não consegui carregar as partidas. Tente recarregar a página.";
});
/* Aba aberta se atualiza sozinha; falha de rede só espera a próxima rodada. */
setInterval(() => { if (!document.hidden) buscar().catch(console.warn); }, INTERVALO_BUSCA);

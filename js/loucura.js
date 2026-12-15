/* =====================================================
   ESTATÍSTICAS DA LOUCURA
   Pode mudar nomes, textos e pontos à vontade.
   s tem as estatísticas (mesmos nomes usados em titulos.js).
===================================================== */

/* Queda fica de fora: a demo registra expulsão do servidor do mesmo jeito. */
const mortesRidiculas = s => s.mortesPropriaGranada + s.mortesFaca + s.mortesZeus + s.mortesBomba;

/* Quanto vale cada loucura no ranking: [explicação, pontos, quantidade] */
const PONTOS_LOUCURA = [
   ["matar aliado", 10, s => s.tk],
   ["morte ridícula", 10, mortesRidiculas],
   ["aliado que morreu cego pela sua flash", 5, s => s.flashAssassina],
   ["cegar aliado", 1, s => s.cegouAliado],
   ["cegar a si mesmo", 1, s => s.cegouSi],
   ["cada 10 de dano em aliado", 1, s => s.danoAliado / 10],
];

/* Pior marca numa partida só. menor: true = ganha quem tiver o MENOR valor. */
const RECORDES = [
   { nome: "Show de luzes", desc: "Mais aliados cegados", valor: s => s.cegouAliado, unidade: "aliados cegados" },
   { nome: "Tava jogando pro outro time", desc: "Mais dano nos próprios aliados", valor: s => s.danoAliado, unidade: "de dano" },
   { nome: "Precisa de psicólogo", desc: "Mais aliados mortos", valor: s => s.tk, unidade: "aliados mortos", um: "aliado morto" },
   { nome: "Foi só passear no mapa", desc: "Menor dano por round", valor: s => s.dano / s.rounds, unidade: "de ADR", menor: true },
   { nome: "Saco de pancada", desc: "Mais mortes", valor: s => s.mortes, unidade: "mortes" },
   { nome: "Enterrado com a lojinha", desc: "Mais granadas no bolso ao morrer", valor: s => s.granadasNoCaixao, unidade: "granadas" },
   { nome: "Óculos de sol, por favor", desc: "Mais vezes que cegou a si mesmo", valor: s => s.cegouSi, unidade: "vezes", um: "vez" },
   { nome: "Atirando no reflexo", desc: "Mais tiros para acertar um", valor: s => s.acertos ? s.tiros / s.acertos : 0, unidade: "tiros por acerto", casas: 1 },
   { nome: "Sozinho e mal acompanhado", desc: "Mais clutches perdidos", valor: s => clutches(s, "P"), unidade: "clutches perdidos", um: "clutch perdido" },
   { nome: "Briga com o vento", desc: "Mais golpes de faca", valor: s => s.facadasNoVento, unidade: "golpes" },
];

function tempo(seg) {
   const min = Math.floor(seg / 60);
   return (min ? `${min} min ` : "") + `${Math.round(seg % 60)} s`;
}

/* Soma do grupo inteiro. texto(total) monta o número; o maior culpado sai sozinho. */
const CONTAS = [
   { nome: "Tela branca de presente", desc: "Tempo total que os aliados ficaram cegos", valor: s => s.cegouAliadoSeg, texto: tempo },
   { nome: "Balas doadas pro cenário", desc: "Tiros que não acertaram nenhum inimigo", valor: s => s.tiros - s.acertos, texto: v => `${num(v)} balas` },
   { nome: "Guris inteiros de fogo amigo", desc: "Dano em aliado dividido por 100 de vida", valor: s => s.danoAliado / 100, texto: v => `${num(v, 1)} guris` },
   { nome: "Cemitério de granada", desc: "Granadas que morreram no bolso", valor: s => s.granadasNoCaixao, texto: v => `${num(v)} granadas` },
   { nome: "Mortes ridículas", desc: "Própria granada, faca, zeus ou C4", valor: mortesRidiculas, texto: v => num(v) },
   { nome: "Facadas no nada", desc: "Golpes de faca que não mataram ninguém", valor: s => s.facadasNoVento - s.killsFaca, texto: v => `${num(v)} golpes` },
];

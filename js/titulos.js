/* =====================================================
   TÍTULOS DA CASA
   Cada título vai para quem tem o MAIOR valor; empate divide.
   Para criar um novo, copie uma linha:
     valor(s): s tem a soma das estatísticas, s.partidas e s.rounds
     unidade:  texto depois do número (um: o mesmo texto no singular)
     casas:    casas decimais (sem isso, 1)
   Quem tem valor zero não concorre.
===================================================== */

const porPartida = chave => s => s[chave] / s.partidas;

/* clutches(s, "G") soma os ganhos de 1x1 a 1x5; "P", os perdidos. */
const clutches = (s, tipo) => [1, 2, 3, 4, 5].reduce((t, n) => t + s[`clutch${tipo}${n}`], 0);

const TITULOS = [
   /* ---------- Vergonha ---------- */
   { tipo: "vergonha", nome: "Pode deixar que eu bango...", desc: "Aliados cegados por partida", valor: porPartida("cegouAliado"), unidade: "aliados/partida" },
   { tipo: "vergonha", nome: "Bangou, matou", desc: "Cegou o aliado e o aliado morreu cego", valor: s => s.flashAssassina, unidade: "mortes na conta", um: "morte na conta", casas: 0 },
   { tipo: "vergonha", nome: "Cego e burro", desc: "Vezes que cegou a si mesmo, por partida", valor: porPartida("cegouSi"), unidade: "vezes/partida" },
   { tipo: "vergonha", nome: "Fica dando tk", desc: "Dano nos próprios aliados, por partida", valor: porPartida("danoAliado"), unidade: "de dano/partida" },
   { tipo: "vergonha", nome: "Maior fdp ja registrado", desc: "Aliados mortos", valor: s => s.tk, unidade: "aliados mortos", um: "aliado morto", casas: 0 },
   { tipo: "vergonha", nome: "Compra e não usa, nunca vi", desc: "Granadas no bolso na hora de morrer", valor: s => s.mortes ? s.granadasNoCaixao / s.mortes : 0, unidade: "granadas/morte", casas: 2 },
   { tipo: "vergonha", nome: "Entry death", desc: "Primeiro a morrer no round", valor: s => 100 * s.primeiraMorte / s.rounds, unidade: "% dos rounds" },
   { tipo: "vergonha", nome: "Não acerta uma, incrível", desc: "Tiros dados para cada tiro que acerta", valor: s => s.acertos ? s.tiros / s.acertos : 0, unidade: "tiros por acerto" },
   { tipo: "vergonha", nome: "Deixa pra mim que sou canhoto", desc: "Ficou sozinho e perdeu o round", valor: s => clutches(s, "P"), unidade: "clutches perdidos", um: "clutch perdido", casas: 0 },
   { tipo: "vergonha", nome: "To cego entrou B", desc: "Morreu cego de flash", valor: s => s.morreuCego, unidade: "mortes", um: "morte", casas: 0 },
   { tipo: "vergonha", nome: "Achou que tava fazendo churrasquilho", desc: "Morreu no próprio molotov ou granada", valor: s => s.mortesPropriaGranada, unidade: "mortes", um: "morte", casas: 0 },
   { tipo: "vergonha", nome: "Corte rápido, faca", desc: "Morreu na faca", valor: s => s.mortesFaca, unidade: "mortes", um: "morte", casas: 0 },
   { tipo: "vergonha", nome: "Não sabe olhar se vai dar dano, muito ruim", desc: "Morreu na explosão da bomba", valor: s => s.mortesBomba, unidade: "explosões", um: "explosão", casas: 0 },
   { tipo: "vergonha", nome: "Quer se matar avisa", desc: "Dano causado em si próprio, por partida", valor: porPartida("danoProprio"), unidade: "de dano/partida" },
   { tipo: "vergonha", nome: "Só não morre mais porque já acabou", desc: "Mortes por round", valor: s => s.mortes / s.rounds, unidade: "mortes/round", casas: 2 },

   /* ---------- Glória ---------- */
   { tipo: "gloria", nome: "Eu sou muito bom nesse joguinho counter strike", desc: "Melhor K/D", valor: s => s.kills / Math.max(s.mortes, 1), unidade: "de K/D", casas: 2 },
   { tipo: "gloria", nome: "O que eu dou de dano não ta escrito", desc: "Dano por round (ADR)", valor: s => s.dano / s.rounds, unidade: "de ADR" },
   { tipo: "gloria", nome: "Mirinha chiclete", desc: "Kills com headshot", valor: s => s.kills ? 100 * s.hs / s.kills : 0, unidade: "% de HS", casas: 0 },
   { tipo: "gloria", nome: "Fallen", desc: "Kills de sniper", valor: s => s.killsSniper, unidade: "kills", um: "kill", casas: 0 },
   { tipo: "gloria", nome: "Fnx clutch monster", desc: "Ficou sozinho e ganhou o round", valor: s => clutches(s, "G"), unidade: "clutches ganhos", um: "clutch ganho", casas: 0 },
   { tipo: "gloria", nome: "Toca a perfeitinha", desc: "Inimigos cegados por partida", valor: porPartida("cegouInimigo"), unidade: "inimigos/partida" },
   { tipo: "gloria", nome: "Mais que ronaldinho", desc: "Assistências por partida", valor: porPartida("assists"), unidade: "assists/partida" },
   { tipo: "gloria", nome: "Entry fragger nato", desc: "Faz a primeira kill do round", valor: s => 100 * s.primeiraKill / s.rounds, unidade: "% dos rounds" },
   { tipo: "gloria", nome: "Queima até o capeta", desc: "Dano de HE e fogo por partida", valor: s => (s.danoHe + s.danoFogo) / s.partidas, unidade: "de dano/partida" },
   { tipo: "gloria", nome: "Mata & mata", desc: "Rounds com 3 kills ou mais", valor: s => s.multi3 + s.multi4 + s.multi5, unidade: "rounds", um: "round", casas: 0 },
   { tipo: "gloria", nome: "TITITI, eu estava escondido", desc: "Kills na faca ou no zeus", valor: s => s.killsFaca + s.killsZeus, unidade: "kills", um: "kill", casas: 0 },
   { tipo: "gloria", nome: "Smoke não é parede!", desc: "Kills cego ou através da smoke", valor: s => s.killsCego + s.killsFumaca, unidade: "kills", um: "kill", casas: 0 },
   { tipo: "gloria", nome: "Ó esse pixel nando, TUF", desc: "Kills através de parede ou objeto", valor: s => s.killsParede, unidade: "kills", um: "kill", casas: 0 },
   { tipo: "gloria", nome: "Pelotão antibomba pmsc", desc: "Bombas desarmadas", valor: s => s.defuses, unidade: "defuses", um: "defuse", casas: 0 },
   { tipo: "gloria", nome: "So fica exibindo a faca, mas também, é cara", desc: "Golpes de faca dados por partida", valor: porPartida("facadasNoVento"), unidade: "facadas/partida" },
];

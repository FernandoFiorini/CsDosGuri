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
   { tipo: "vergonha", nome: "Inimigo do próprio time", desc: "Aliados cegados por partida", valor: porPartida("cegouAliado"), unidade: "aliados/partida" },
   { tipo: "vergonha", nome: "Flash assassina", desc: "Cegou o aliado e o aliado morreu cego", valor: s => s.flashAssassina, unidade: "mortes na conta", um: "morte na conta", casas: 0 },
   { tipo: "vergonha", nome: "Olhou pra própria flash", desc: "Vezes que cegou a si mesmo, por partida", valor: porPartida("cegouSi"), unidade: "vezes/partida" },
   { tipo: "vergonha", nome: "Fogo amigo", desc: "Dano nos próprios aliados, por partida", valor: porPartida("danoAliado"), unidade: "de dano/partida" },
   { tipo: "vergonha", nome: "Judas", desc: "Aliados mortos", valor: s => s.tk, unidade: "aliados mortos", um: "aliado morto", casas: 0 },
   { tipo: "vergonha", nome: "Levou pro caixão", desc: "Granadas no bolso na hora de morrer", valor: s => s.mortes ? s.granadasNoCaixao / s.mortes : 0, unidade: "granadas/morte", casas: 2 },
   { tipo: "vergonha", nome: "Abriu a porta do céu", desc: "Primeiro a morrer no round", valor: s => 100 * s.primeiraMorte / s.rounds, unidade: "% dos rounds" },
   { tipo: "vergonha", nome: "Regador de parede", desc: "Tiros dados para cada tiro que acerta", valor: s => s.acertos ? s.tiros / s.acertos : 0, unidade: "tiros por acerto" },
   { tipo: "vergonha", nome: "Confia", desc: "Ficou sozinho e perdeu o round", valor: s => clutches(s, "P"), unidade: "clutches perdidos", um: "clutch perdido", casas: 0 },
   { tipo: "vergonha", nome: "Nem viu de onde veio", desc: "Morreu cego de flash", valor: s => s.morreuCego, unidade: "mortes", um: "morte", casas: 0 },
   { tipo: "vergonha", nome: "Virou churrasco", desc: "Morreu no próprio molotov ou granada", valor: s => s.mortesPropriaGranada, unidade: "mortes", um: "morte", casas: 0 },
   { tipo: "vergonha", nome: "Corte rápido", desc: "Morreu na faca", valor: s => s.mortesFaca, unidade: "mortes", um: "morte", casas: 0 },
   { tipo: "vergonha", nome: "Abraçou a C4", desc: "Morreu na explosão da bomba", valor: s => s.mortesBomba, unidade: "explosões", um: "explosão", casas: 0 },
   { tipo: "vergonha", nome: "Dublê de si mesmo", desc: "Dano causado em si próprio, por partida", valor: porPartida("danoProprio"), unidade: "de dano/partida" },
   { tipo: "vergonha", nome: "Assinante da tela cinza", desc: "Mortes por round", valor: s => s.mortes / s.rounds, unidade: "mortes/round", casas: 2 },

   /* ---------- Glória ---------- */
   { tipo: "gloria", nome: "Mata mais que a fome", desc: "Melhor K/D", valor: s => s.kills / Math.max(s.mortes, 1), unidade: "de K/D", casas: 2 },
   { tipo: "gloria", nome: "Trator", desc: "Dano por round (ADR)", valor: s => s.dano / s.rounds, unidade: "de ADR" },
   { tipo: "gloria", nome: "Mirinha chiclete", desc: "Kills com headshot", valor: s => s.kills ? 100 * s.hs / s.kills : 0, unidade: "% de HS", casas: 0 },
   { tipo: "gloria", nome: "Fallen", desc: "Kills de sniper", valor: s => s.killsSniper, unidade: "kills", um: "kill", casas: 0 },
   { tipo: "gloria", nome: "Fnx clutch monster", desc: "Ficou sozinho e ganhou o round", valor: s => clutches(s, "G"), unidade: "clutches ganhos", um: "clutch ganho", casas: 0 },
   { tipo: "gloria", nome: "Dono do sol", desc: "Inimigos cegados por partida", valor: porPartida("cegouInimigo"), unidade: "inimigos/partida" },
   { tipo: "gloria", nome: "Garçom", desc: "Assistências por partida", valor: porPartida("assists"), unidade: "assists/partida" },
   { tipo: "gloria", nome: "Primeiro na porrada", desc: "Faz a primeira kill do round", valor: s => 100 * s.primeiraKill / s.rounds, unidade: "% dos rounds" },
   { tipo: "gloria", nome: "Piromaníaco", desc: "Dano de HE e fogo por partida", valor: s => (s.danoHe + s.danoFogo) / s.partidas, unidade: "de dano/partida" },
   { tipo: "gloria", nome: "Sequência de respeito", desc: "Rounds com 3 kills ou mais", valor: s => s.multi3 + s.multi4 + s.multi5, unidade: "rounds", um: "round", casas: 0 },
   { tipo: "gloria", nome: "Açougueiro", desc: "Kills na faca ou no zeus", valor: s => s.killsFaca + s.killsZeus, unidade: "kills", um: "kill", casas: 0 },
   { tipo: "gloria", nome: "Matou sem ver", desc: "Kills cego ou através da smoke", valor: s => s.killsCego + s.killsFumaca, unidade: "kills", um: "kill", casas: 0 },
   { tipo: "gloria", nome: "Reformou a parede", desc: "Kills através de parede ou objeto", valor: s => s.killsParede, unidade: "kills", um: "kill", casas: 0 },
   { tipo: "gloria", nome: "Esquadrão antibomba", desc: "Bombas desarmadas", valor: s => s.defuses, unidade: "defuses", um: "defuse", casas: 0 },
   { tipo: "gloria", nome: "Cortador de vento", desc: "Golpes de faca dados por partida", valor: porPartida("facadasNoVento"), unidade: "facadas/partida" },
];

// Turnos, comandos, telas e sincronização online.
import { golpear, posicao, contato, forca, lim, planejar, sacadorDe, venceu, GOLPES, JANELA, ALCANCE, CARGA, RITMO, NIVEIS, RAQUETES, raq, janelaPerf, janelaMega } from './fisica.js?v=7';
import { criarCena, CORES } from './cena.js?v=7';
import { som, ligarSom, silenciar } from './som.js?v=7';
import { abrirSala } from './rede.js?v=7';

const VERSAO = 7, VMAX = 2.9, LANCE = { v: 2.7, g: 6, ideal: .78, folga: .2, fim: 1.05 };
const $ = id => document.getElementById(id), cena = criarCena($('tela'));
const guarda = (k, v) => { try { if (v === undefined) return localStorage.getItem('raquetada:' + k); localStorage.setItem('raquetada:' + k, v); } catch { return null; } };
const toque = () => matchMedia('(pointer:coarse)').matches;
const sinal = l => l ? 1 : -1; // lado da quadra em y
const YB = 1.8;

const pessoa = l => ({ x: 0, y: sinal(l) * YB, vx: 0, vy: 0, carga: null, recupera: 0, mergulho: 0, mao: l ? -1 : 1, oculto: false });
let J, modo = 'demo', ctl = ['bot', 'bot'], nivel = [NIVEIS.medio, NIVEIS.medio], vira = false, face = false, parado = false;
let sala = null, rtt = .08, querRev = [false, false], guia = false, ultimo = performance.now();
const ent = [0, 1].map(() => ({ mx: 0, my: 0, g: null })), cabeca = [{}, {}], alvoRem = { x: 0, y: YB };

function partida(alvo = 11, primeiro = 0, melhor = 1) {
  J = { melhor, jogos: [0, 0], game: 1, fimGame: false, fimPartida: false, congela: 0, smash: null, p: [pessoa(0), pessoa(1)], placar: [0, 0], pulo: [0, 0], alvo, primeiro, sacador: primeiro, fase: 'saque', rali: 0, n: 0, tr: null, tb: 0, taxa: 1, b: null, off: null, naMao: null, lanca: null, guia: null, agora: 0, espera: 0, cor: 'curta' };
  cena.limpar(); novoSaque();
}
function novoSaque() {
  const [a, b] = J.placar; J.sacador = sacadorDe(a + b, a, b, J.alvo, J.primeiro);
  J.fase = 'saque'; J.tr = null; J.lanca = null; J.rali = 0; J.espera = 0; J.off = null; cena.semTrilha();
  cabeca[0] = { s: .6 + Math.random() * .6 }; cabeca[1] = { s: .6 + Math.random() * .6 };
  J.p.forEach(p => { p.carga = null; p.recupera = 0; p.mergulho = 0; });
}
// só a partida online de verdade fala com o rival; a demonstração do menu nunca
const jogada = m => { if (sala && emJogo && modo === 'online') sala.enviar(m); };
const humano = l => ctl[l] === 'humano', meu = l => ctl[l] !== 'remoto';
const dizer = (l, s, cor, extra) => { if (modo !== 'demo') cena.texto(s, { lado: l, x: J.p[l].x, y: J.p[l].y, cor, ...extra }); };
const ouvir = (n, k) => { if (modo !== 'demo') som(n, k); };
const vibrar = ms => { try { navigator.vibrate?.(ms); } catch {} };

// ---------- golpes ----------
function soltou(l, g, mx, my) {
  const p = J.p[l], carga = p.carga; p.carga = null; if (!carga) return;
  const ay = my * -sinal(l);
  if (J.fase === 'saque' && J.sacador === l) {
    if (!J.lanca) return;
    const dt = J.lanca.t - LANCE.ideal, b = J.b;
    if (Math.abs(dt) > LANCE.folga) { J.lanca = null; jogada({ t: 'solta' }); return dizer(l, dt < 0 ? 'Cedo' : 'Tarde', '#fff'); }
    const pow = 1 - Math.max(0, Math.abs(dt) - .02) / LANCE.folga * .9;
    return bater(l, { lado: l, saque: true, g, pow, ax: mx, ay, dt: 0, x: b.x, y: b.y, z: b.z, inc: 0, est: 0, rs: 1, rali: 0, rq: rqs[l] }, Math.abs(dt) < .05);
  }
  if (J.fase !== 'jogo' || p.recupera > 0) return;
  const ar = s => { p.recupera = .22; cena.golpe(l, { x: p.x + p.mao * .4, y: p.y - sinal(l) * .3, z: .3, g }); ouvir('ar'); if (s) dizer(l, s, '#fff'); };
  const tr = J.tr; if (tr.lado === l) return ar();
  const c = contato(tr, p.x, p.y); if (!c) return ar();
  const dt = J.tb - c.t;
  if (J.tb <= tr.seg.at(-1).t0 + .01 || dt < -JANELA.max) return ar('Cedo!');
  if (dt > JANELA.max || J.tb >= tr.fim.t) return ar('Tarde!');
  const al = raq(rqs[l]).alcance;
  if (c.dist > ALCANCE.max * al) return ar('Longe!');
  const b = posicao(tr, J.tb), est = lim((c.dist - ALCANCE.bom * al) / ((ALCANCE.max - ALCANCE.bom) * al), 0, 1);
  p.mao = Math.sign(b.x - p.x) || 1;
  if (est > 0) { p.mergulho = .36; p.mdir = p.mao; p.recupera = .3; p.vx = p.mao * 2.4; } else p.recupera = .1;
  bater(l, { lado: l, g, pow: Math.max(.08, forca(carga.t)), ax: mx, ay, dt, x: b.x, y: b.y, z: b.z, inc: tr.efeito, est, rs: p.mao, rali: J.rali + 1, rq: rqs[l] }, Math.abs(dt) <= janelaPerf(rqs[l]));
}
function bater(l, e, limpo) {
  aplicar(e, false);
  jogada({ t: 'golpe', n: J.n, e });
  if (humano(l)) {
    vibrar(limpo ? 25 : 10);
    if (limpo) dizer(l, 'Perfeito', '#ffe14d'); else if (Math.abs(e.dt) > JANELA.bom * raq(e.rq).controle) dizer(l, e.dt < 0 ? 'Cedo' : 'Tarde', '#fff'); else if (e.est > .3) dizer(l, 'Esticou', '#fff');
  }
}
function aplicar(e, remoto) {
  const tr = golpear(e), antes = J.b;
  J.smash = null; J.smashJa = false; J.tr = tr; J.tb = 0; J.n++; J.fase = 'jogo'; J.lanca = null; J.naMao = null; J.cor = tr.nome; J.taxa = 1; J.soou = 0; if (!e.saque) J.rali++;
  J.off = remoto && antes ? { x: antes.x - e.x, y: antes.y - e.y, z: antes.z - e.z, k: 1 } : null;
  // quem bateu vê a bola ir um tico mais devagar; assim o rival sempre a recebe no tempo real
  if (sala && emJogo && !remoto) { const c = contato(tr, J.p[1 - e.lado].x, J.p[1 - e.lado].y), D = c ? c.t : tr.fim.t; J.taxa = D / (D + Math.min(.45, rtt) * RITMO); }
  cabeca[1 - e.lado] = {};
  cena.golpe(e.lado, { x: e.x, y: e.y, z: e.z, g: e.g, nome: tr.nome });
  const limpo = tr.perfeito && !e.saque;
  if (!['mega', 'balao', 'smash'].includes(tr.nome) && modo !== 'demo') cena.rotulo(e, e.saque ? 'Saque' : tr.g === 'drive' ? (Math.abs(e.ax) > .6 ? 'Topspin com curva' : e.pow > .85 ? 'Topspin forte' : 'Topspin') : tr.g === 'corte' ? (Math.abs(e.ax) > .6 ? 'Corte com curva' : 'Corte') : 'Bola curta', CORES[tr.nome]);
  if (tr.nome === 'mega') { J.congela = .3; ouvir('mega'); cena.mega(e, e.lado); vibrar([30, 40, 60]); }
  else if (tr.nome === 'balao') ouvir('bate', .2);
  else if (tr.nome === 'smash') { ouvir('smash'); cena.tremer(1.1); cena.estalo(e, CORES.smash, 12); dizer(e.lado, 'Smash!', '#ff3b1f', { tam: .34 }); }
  else if (limpo) { ouvir('perfeito'); cena.tremer(.5); cena.estalo(e, '#ffe14d'); } else ouvir('bate', e.pow);
}
function ponto(v, motivo, avisa = true) {
  if (J.fase !== 'jogo') return;
  J.placar[v]++; J.pulo[v] = 1; J.fase = 'pos'; J.espera = 1.35; J.p.forEach(p => p.carga = null);
  const fimGame = venceu(...J.placar, J.alvo), ace = motivo === 'ponto' && J.rali === 0;
  if (fimGame) { J.jogos[v]++; J.fimGame = true; J.fimPartida = J.jogos[v] >= Math.ceil(J.melhor / 2); }
  const acabou = J.fimPartida;
  cena.emocao(v, acabou);
  if (modo !== 'demo' && frases[v]) setTimeout(() => cena.texto(frases[v], { lado: v, x: J.p[v].x, y: J.p[v].y, cor: '#fff', d: 1.4, tam: .2 }), 380); cena.piscar(v ? '#ff3b1f' : '#ffe14d', J.rali > 7 || acabou ? .9 : .55);
  if (modo !== 'demo') cena.texto({ rede: 'Na rede!', fora: 'Fora!', ponto: ace ? 'Ace!' : 'Ponto!' }[motivo], { ambos: true, tam: .5, d: 1, cor: v ? '#ff5a43' : '#ffe14d' });
  ouvir(motivo === 'rede' ? 'rede' : 'quique'); const so = ctl.filter(c => c === 'humano').length === 1;
  setTimeout(() => ouvir(acabou ? 'fim' : so && !humano(v) ? 'perde' : 'ponto'), 120);
  if (acabou) J.espera = 1.9;
  else if (fimGame && modo !== 'demo') { J.espera = 2.6; setTimeout(() => { if (J.fimGame) cena.texto(`Game de ${nomes[v]}`, { ambos: true, tam: .34, d: 1.4, cor: '#fff' }); }, 700); }
  if (avisa) jogada({ t: 'ponto', v, m: motivo, placar: J.placar, n: J.n });
}

// ---------- computador ----------
function bot(l, dt) {
  const p = J.p[l], e = ent[l], nv = nivel[l], m = cabeca[l]; e.mx = e.my = 0;
  const ir = (x, y, k = 1) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d > .03) { const f = Math.min(1, d * 6) * nv.vel * k; e.mx = dx / d * f; e.my = dy / d * f; } };
  if (J.fase === 'saque' && J.sacador === l) {
    m.s -= dt; if (m.s > 0) return ir(0, sinal(l) * YB);
    if (!J.lanca) { m.g = GOLPES[Math.random() * 2.3 | 0]; m.r = LANCE.ideal + (Math.random() - .5) * nv.erro * 3; p.carga = { g: m.g, t: 0 }; J.lanca = { t: 0 }; }
    else if (J.lanca.t >= m.r) soltou(l, m.g, Math.random() * 1.8 - .9, Math.random() * -sinal(l));
    return;
  }
  if (J.fase !== 'jogo' || J.tr.lado === l) return ir(0, sinal(l) * YB, .8);
  if (J.tb < nv.reage) return;
  if (!('pl' in m)) m.pl = planejar(J.tr, p, J.p[1 - l], l, J.rali, nv, rqs[l]);
  if (!m.pl || m.fez) return;
  ir(m.pl.x, m.pl.y); const c = contato(J.tr, p.x, p.y), t = c.t + m.pl.erro;
  if (!p.carga && p.recupera <= 0 && J.tb >= t - m.pl.pow * CARGA) p.carga = { g: m.pl.g, t: 0 };
  if (J.tb >= t && p.carga) { m.fez = true; p.carga.t = Math.max(p.carga.t, m.pl.pow * CARGA * .9); soltou(l, m.pl.g, m.pl.ax, m.pl.ay * -sinal(l)); }
}

// ---------- quadro a quadro ----------
function passo(real) {
  J.agora += real;
  if (J.congela > 0) { J.congela -= real; return; } // pausa de impacto do mega smash
  const dt = real * RITMO;
  for (const l of [0, 1]) {
    const p = J.p[l], e = ent[l]; J.pulo[l] = Math.max(0, J.pulo[l] - real * 2.2);
    if (ctl[l] === 'bot') bot(l, dt);
    if (p.carga) { p.carga.t += dt; p.carga.f = forca(p.carga.t); if (humano(l)) p.carga.g = escolher(l, p.carga.f); }
    p.oculto = J.fase === 'saque' && J.sacador === l; p.recupera = Math.max(0, p.recupera - dt); p.mergulho = Math.max(0, p.mergulho - dt);
    if (ctl[l] === 'remoto') {
      const k = Math.min(1, real * 16), x = p.x, y = p.y; p.x += (alvoRem.x - p.x) * k; p.y += (alvoRem.y - p.y) * k;
      p.vx += ((p.x - x) / (dt || 1) - p.vx) * .3; p.vy += ((p.y - y) / (dt || 1) - p.vy) * .3;
    } else {
      let mx = e.mx, my = e.my; const sacando = p.oculto && J.lanca;
      if (sacando || J.fase === 'fim') mx = my = 0;
      if (J.fase === 'pos' || (p.oculto && !sacando)) my = lim((sinal(l) * YB - p.y) * 3, -.6, .6);
      const v = VMAX * (p.carga ? .5 : 1) * (p.recupera > 0 ? .3 : 1), k = Math.min(1, dt * (p.mergulho > 0 ? 5 : 15));
      p.vx += (mx * v - p.vx) * k; p.vy += (my * v - p.vy) * k;
      p.x = lim(p.x + p.vx * dt, -1.5, 1.5); p.y = sinal(l) * lim(Math.abs(p.y + p.vy * dt), 1.5, 2.55);
      if (Math.sign(p.y + p.vy * dt) !== sinal(l)) p.vy = 0;
    }
  }
  J.guia = null;
  if (J.fase === 'saque') {
    const l = J.sacador, p = J.p[l], h = { x: p.x - sinal(l) * .24, y: sinal(l) * 1.52, z: .25 }; J.naMao = h; p.mao = -sinal(l);
    if (J.lanca) {
      const t = J.lanca.t += dt; h.z = .25 + LANCE.v * t - LANCE.g * t * t / 2;
      if (guia && humano(l) && t > .35) J.guia = LANCE.ideal - t;
      if (t > LANCE.fim && meu(l)) { J.lanca = null; p.carga = null; dizer(l, 'Tarde', '#fff'); jogada({ t: 'solta' }); }
    }
    J.b = h;
  } else if (J.tr) {
    const tr = J.tr, r = 1 - tr.lado, antes = J.tb; J.tb += dt * J.taxa;
    J.b = posicao(tr, J.tb); J.giro = (J.giro || 0) + tr.efeito * dt * 38 * (tr.lado ? -1 : 1);
    if (J.off) { J.off.k *= Math.exp(-real * 14); for (const k of 'xyz') J.b[k] += J.off[k] * J.off.k; if (J.off.k < .02) J.off = null; }
    for (const q of tr.quiques) if (antes < q.t && J.tb >= q.t) { ouvir('quique'); cena.quique(q); if (tr.nome === 'mega') { cena.impacto(q); ouvir('smash'); } }
    if (J.fase === 'jogo') {
      const c = contato(tr, J.p[r].x, J.p[r].y);
      J.smash = tr.balao && humano(r) && c && J.tb < c.t + .05 ? contato(tr, 0, Math.abs(J.p[r].y)) : null; J.smashDe = r;
      // amarelo só na janela do tempo perfeito, medida de onde a pessoa está agora
      J.smashT = c ? c.t - J.tb : 9; J.smashJa = !!J.smash && Math.abs(J.smashT) <= janelaMega(rqs[r]);
      if (c && J.p[r].recupera <= 0) { if (Math.abs(c.x - J.p[r].x) > .1) J.p[r].mao = Math.sign(c.x - J.p[r].x); if (guia && humano(r) && c.t - J.tb < .5 && J.tb < c.t + JANELA.max) J.guia = c.t - J.tb; }
      // quem recebe é quem decide o ponto: não existe placar diferente nos dois aparelhos
      if (J.tb >= tr.fim.t && meu(r)) ponto(tr.fim.tipo === 'ponto' ? tr.lado : r, tr.fim.tipo);
    }
  }
  if (J.fase === 'pos' && (J.espera -= real) <= 0) proximo();
}
function proximo() {
  if (J.fimPartida) return terminar();
  if (J.fimGame) { J.fimGame = false; J.placar = [0, 0]; J.game++; J.primeiro = 1 - J.primeiro; if (modo !== 'demo') cena.texto(`Game ${J.game}`, { ambos: true, tam: .42, d: 1.1, cor: '#ffe14d' }); }
  novoSaque();
}
function terminar() {
  if (modo === 'demo') return partida(11, Math.random() * 2 | 0);
  J.fase = 'fim'; J.smash = null; const v = J.jogos[0] !== J.jogos[1] ? (J.jogos[0] > J.jogos[1] ? 0 : 1) : J.placar[0] > J.placar[1] ? 0 : 1, eu = ctl.indexOf('humano'), so = modo !== 'local';
  const vira2 = so && eu === 1, par = a => vira2 ? `${a[1]} : ${a[0]}` : a.join(' : ');
  $('fim-t').textContent = so ? (v === eu ? 'Você venceu!' : nomes[v] + ' venceu') : nomes[v] + ' venceu!';
  $('fim-p').textContent = par(J.melhor > 1 ? J.jogos : J.placar);
  $('fim-s').textContent = J.melhor > 1 ? `Games ganhos · melhor de ${J.melhor} · último game ${par(J.placar)}` : '';
  if (so) { const ganho = modo === 'online' ? (v === eu ? 40 : 10) : v === eu ? [10, 25, 50][Object.values(NIVEIS).indexOf(nivel[1])] || 10 : 0; if (ganho) { moedas += ganho; guarda('moedas', moedas); $('fim-s').textContent += (J.melhor > 1 ? ' · ' : '') + `+${ganho} moedas`; } } $('revanche').disabled = false; querRev = [false, false]; tela('fim');
}
let envio = 0, smashBtn = '';
function quadro(t) {
  const real = Math.min(.05, (t - ultimo) / 1000); ultimo = t;
  if (!parado) { const n = Math.ceil(real / .009); for (let i = 0; i < n; i++) passo(real / n); }
  if (sala && emJogo && (envio += real) > .045) { envio = 0; const l = dono ? 0 : 1, p = J.p[l]; sala.enviar({ t: 'p', x: +p.x.toFixed(3), y: +p.y.toFixed(3), g: p.carga?.g || 0 }); }
  const sm = J.smash && J.fase === 'jogo' ? (modo === 'local' ? J.smashDe : 0) : -1;
  const est = sm < 0 ? '' : sm + (J.smashJa ? 'j' : '');
  if (est !== smashBtn) { smashBtn = est; for (const i of [0, 1]) { const b = $('ctl' + i).querySelector('.bater'); b.classList.toggle('smash', i === sm); b.classList.toggle('ja', i === sm && J.smashJa); } }
  for (const i of [0, 1]) { const l = quem(i), c = J.p[l]?.carga, txt = c && humano(l) ? NOME_GOLPE[c.g] : 'Bater', b = $('ctl' + i).querySelector('.bater'); if (b.dataset.txt !== txt) { b.dataset.txt = txt; b.firstChild.textContent = txt; b.dataset.g = c && humano(l) ? c.g : ''; } }
  const hc = $('ctl0').hidden ? 0 : $('ctl0').offsetHeight, menu = modo === 'demo' && $('menu').dataset.t === 'inicio';
  cena.desenhar(J, parado ? 0 : real, { vira, face, topo: face ? hc : 8, base: menu ? Math.min(390, innerHeight * .48) : hc || 8 });
  requestAnimationFrame(quadro);
}

// ---------- comandos ----------
// O direcional fala a língua da tela; aqui vira direção de quadra.
const mundo = (l, sx, sy) => { const k = vira ? -1 : 1, e = ent[l]; if (!(sx || sy) && (e.mx || e.my)) ultDir[l] = { mx: e.mx, my: e.my, t: performance.now() }; e.mx = sx * k; e.my = sy * k; };
// soltar o analógico e o botão juntos é normal: vale a última direção dos últimos 0,2 s
const ultDir = [{ mx: 0, my: 0, t: 0 }, { mx: 0, my: 0, t: 0 }];
const direcao = l => ent[l].mx || ent[l].my || performance.now() - ultDir[l].t > 200 ? ent[l] : ultDir[l];
// Um botão só: a força vem do tempo segurando e o efeito da direção do analógico na hora de soltar.
// frente = topspin · trás = corte (defesa) · trás com toque rápido = bola curta · lado = curva
const NOME_GOLPE = { drive: 'Topspin', corte: 'Corte', curta: 'Bola curta' };
function escolher(l, pow) { const frente = direcao(l).my * -sinal(l); return frente < -.35 ? (pow < .42 ? 'curta' : 'corte') : 'drive'; }
function aperta(l) {
  if (parado || !humano(l) || J.p[l].carga) return; const p = J.p[l];
  if (J.fase === 'saque' && J.sacador === l) { if (J.lanca) return; J.lanca = { t: 0 }; jogada({ t: 'lanca' }); }
  else if (J.fase !== 'jogo') return;
  p.carga = { g: escolher(l, 0), t: 0, f: 0 };
}
const larga = l => { const c = J.p[l].carga, d = direcao(l); if (!parado && humano(l) && c) soltou(l, escolher(l, forca(c.t)), d.mx, d.my); };
const quem = i => modo === 'local' ? i : Math.max(0, ctl.indexOf('humano'));
const prender = (el, id) => { try { el.setPointerCapture(id); } catch {} };
const NOME_G = { drive: 'Drive', corte: 'Efeito', curta: 'Bola curta' }, soltadores = [];
// O fim do toque é ouvido na janela inteira: o celular às vezes entrega o "soltei" fora do botão,
// e o analógico ficava preso na última direção.
for (const i of [0, 1]) {
  const c = $('ctl' + i); c.innerHTML = `<div class="alav"><i></i><b></b></div><button class="gp bater"><span>Bater</span><small>segure para força</small></button>`;
  const a = c.querySelector('.alav'), [anel, bolinha] = a.children, gira = i === 1; let id = null, ox, oy;
  const poe = (x, y, kx, ky) => { const r = a.getBoundingClientRect(), g = gira ? -1 : 1, mx = (x - r.left - r.width / 2) * g, my = (y - r.top - r.height / 2) * g; anel.style.transform = `translate(${mx}px,${my}px)`; bolinha.style.transform = `translate(${mx + kx * g}px,${my + ky * g}px)`; };
  const soltaAlav = () => { id = null; mundo(quem(i), 0, 0); anel.style.transform = bolinha.style.transform = ''; };
  a.onpointerdown = e => { if (id !== null) soltaAlav(); id = e.pointerId; prender(a, id); ox = e.clientX; oy = e.clientY; poe(ox, oy, 0, 0); };
  addEventListener('pointermove', e => { if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const d = Math.hypot(x, y), R = 44; if (d > R) { ox += x - x / d * R; oy += y - y / d * R; x = x / d * R; y = y / d * R; } poe(ox, oy, x, y); const z = d < 6 ? 0 : 1; mundo(quem(i), x / R * z, -y / R * z); });
  const botoes = [...c.querySelectorAll('.gp')], soltaBotao = b => { if (b.dataset.p === undefined) return; delete b.dataset.p; b.classList.remove('ap'); larga(quem(i)); };
  for (const b of botoes) b.onpointerdown = e => { e.preventDefault(); prender(b, e.pointerId); b.dataset.p = e.pointerId; b.classList.add('ap'); aperta(quem(i)); };
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (e.pointerId === id) soltaAlav(); for (const b of botoes) if (b.dataset.p == e.pointerId) soltaBotao(b); });
  soltadores.push(() => { if (id !== null) soltaAlav(); botoes.forEach(soltaBotao); });
}
const soltaControles = () => soltadores.forEach(f => f());
// nenhum dedo na tela = nada pode continuar apertado
for (const ev of ['touchend', 'touchcancel']) addEventListener(ev, e => { if (!e.touches.length) soltaControles(); }, { passive: true });
const TECLAS = [{ KeyW: 'c', KeyS: 'b', KeyA: 'e', KeyD: 'd', KeyF: 'bater', Space: 'bater' }, { ArrowUp: 'c', ArrowDown: 'b', ArrowLeft: 'e', ArrowRight: 'd', KeyL: 'bater', Enter: 'bater' }], apert = new Set();
function tecla(e, baixo) {
  if (modo === 'demo' || e.target.tagName === 'INPUT') return;
  if (e.code === 'Escape' && baixo && !e.repeat) return pausar();
  TECLAS.forEach((m, i) => {
    const a = m[e.code]; if (!a) return; if ($('menu').hidden) e.preventDefault(); if (e.repeat) return;
    const l = modo === 'local' ? i : ctl.indexOf('humano');
    baixo ? apert.add(e.code) : apert.delete(e.code);
    if (a === 'bater') return baixo ? aperta(l) : TECLAS[i][e.code] && ![...apert].some(k => TECLAS[i][k] === 'bater') && larga(l);
    const on = k => TECLAS.some((t, j) => (modo !== 'local' || j === i) && Object.entries(t).some(([c, v]) => v === k && apert.has(c)));
    const x = on('d') - on('e'), y = on('c') - on('b'), d = Math.hypot(x, y) || 1; mundo(l, x / d, y / d);
  });
}
addEventListener('keydown', e => tecla(e, true)); addEventListener('keyup', e => tecla(e, false));
const soltaTudo = () => { apert.clear(); for (const l of [0, 1]) if (humano(l)) { ent[l].mx = ent[l].my = 0; if (J.p[l].carga) { J.p[l].carga = null; if (J.lanca && J.sacador === l) { J.lanca = null; jogada({ t: 'solta' }); } } } soltaControles(); };
addEventListener('blur', soltaTudo); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) { soltaTudo(); if ((modo === 'local' || modo === 'treino') && $('menu').hidden) pausar(); } });
for (const ev of ['pointerdown', 'pointerup', 'keydown']) addEventListener(ev, ligarSom);
document.addEventListener('gesturestart', e => e.preventDefault());

// ---------- telas ----------
function tela(t) {
  const m = $('menu'); m.hidden = !t; m.dataset.t = t || ''; m.scrollTop = 0;
  for (const s of m.children) s.hidden = s.dataset.t !== t;
  if (t === 'perfil' || t === 'loja') requestAnimationFrame(pintarPerfil);
  if (t) { J.p.forEach((p, l) => { if (humano(l)) p.carga = null; }); soltaControles(); } // abrir menu cancela o golpe armado
  $('pausa').hidden = !!t; const ctr = !t && toque() && modo !== 'demo';
  $('ctl0').hidden = !ctr; $('ctl1').hidden = !(ctr && face); document.body.classList.toggle('face', face && !t);
}
function aviso(s) { $('aviso').hidden = !s; $('aviso').textContent = s || ''; }
function comecar(m, c, o = {}) {
  perfisDe(m, c, o);
  modo = m; ctl = c; vira = !!o.vira; face = m === 'local' && toque(); parado = false; guia = !!o.guia; soltaTudo2();
  partida(o.alvo || 11, o.primeiro ?? (Math.random() * 2 | 0), o.melhor || 1); tela(''); aviso('');
}
const soltaTudo2 = () => { apert.clear(); ent.forEach(e => { e.mx = e.my = 0; }); };
function inicio() { perfisDe('demo'); sala?.fechar(); sala = null; modo = 'demo'; ctl = ['bot', 'bot']; nivel = [NIVEIS.medio, NIVEIS.medio]; vira = face = parado = guia = false; aviso(''); partida(); tela('inicio'); }
function pausar() { if (modo === 'demo' || J.fase === 'fim' || !$('menu').hidden) return; soltaTudo(); parado = modo !== 'online'; tela('pausa'); }
for (const b of document.querySelectorAll('[data-vai]')) b.onclick = () => { som('toque'); tela(b.dataset.vai); };
$('pausa').onclick = pausar; $('voltar').onclick = () => { parado = false; tela(''); }; $('sair').onclick = $('sair2').onclick = () => { sala?.enviar({ t: 'sair' }); inicio(); };
let mudo = guarda('mudo') === '1'; const pSom = () => { silenciar(mudo); $('som').textContent = mudo ? 'Som desligado' : 'Som ligado'; $('som').setAttribute('aria-pressed', !mudo); };
$('som').onclick = () => { mudo = !mudo; guarda('mudo', mudo ? '1' : '0'); pSom(); }; pSom();
let alvo = 11; for (const b of $('alvo').children) b.onclick = () => { alvo = +b.textContent; for (const o of $('alvo').children) o.setAttribute('aria-pressed', o === b); };
let melhor = [1, 3, 5].includes(+guarda('melhor')) ? +guarda('melhor') : 3;
const pMelhor = () => { for (const g of document.querySelectorAll('.melhor')) for (const b of g.children) b.setAttribute('aria-pressed', +b.dataset.n === melhor); };
for (const g of document.querySelectorAll('.melhor')) for (const b of g.children) b.onclick = () => { melhor = +b.dataset.n; guarda('melhor', melhor); pMelhor(); };
pMelhor();
$('ir-local').onclick = () => comecar('local', ['humano', 'humano'], { alvo, melhor });
$('guia').checked = guarda('guia') !== '0'; $('guia').onchange = () => guarda('guia', $('guia').checked ? '1' : '0');
const treino = nv => { nivel = [nv, nv]; comecar('treino', ['humano', 'bot'], { guia: $('guia').checked, bot: BOTS[Object.values(NIVEIS).indexOf(nv)] }); };
for (const b of document.querySelectorAll('[data-nv]')) b.onclick = () => treino(NIVEIS[b.dataset.nv]);
$('revanche').onclick = () => {
  if (modo === 'local') return comecar('local', ctl, { alvo, melhor, primeiro: 1 - J.primeiro });
  if (modo === 'treino') return treino(nivel[1]);
  querRev[0] = true; $('revanche').disabled = true; $('fim-s').textContent = 'Esperando o rival aceitar…'; sala?.enviar({ t: 'rev' }); tentaRev();
};

// ---------- apelido e visual ----------
const PALETA = ['#ffe14d', '#ff3b1f', '#1238e8', '#1fbf5a', '#ff7ac6', '#ff9a1f', '#8a2be2', '#ffffff', '#17131f'];
const ITENS = [['faixa', 'Faixa'], ['bone', 'Boné'], ['topete', 'Topete'], ['coroa', 'Coroa'], ['nada', 'Nada']];
const FESTAS = [['pulo', 'Pulo'], ['danca', 'Dancinha'], ['giro', 'Raquete no ar'], ['joelho', 'Joelhada'], ['forca', 'Bíceps'], ['provoca', 'Provocar']];
const GRUPOS = [['cor', 'Cor da faixa ou do item', PALETA], ['cabeca', 'Cabeça', PALETA], ['raquete', 'Cor da raquete', PALETA.slice(0, 9)], ['item', 'Na cabeça', ITENS], ['festa', 'Comemoração do ponto', FESTAS]];
const TESTE = true; // tudo liberado para testar; com false, vale o preço em moedas
const PADRAO = [{ nome: 'Jogador 1', cor: '#ffe14d', cabeca: '#17131f', raquete: '#ff3b1f', item: 'faixa', rq: 'classica', festa: 'pulo', frase: '' }, { nome: 'Jogador 2', cor: '#ff3b1f', cabeca: '#ffffff', raquete: '#ff3b1f', item: 'faixa', rq: 'classica', festa: 'danca', frase: '' }];
const BOTS = [{ nome: 'Aprendiz', cor: '#1fbf5a', cabeca: '#ffffff', raquete: '#1fbf5a', item: 'bone', rq: 'muralha', festa: 'pulo', frase: '' }, { nome: 'Federado', cor: '#1238e8', cabeca: '#ffffff', raquete: '#1238e8', item: 'faixa', rq: 'giro', festa: 'forca', frase: '' }, { nome: 'Lenda', cor: '#ff3b1f', cabeca: '#17131f', raquete: '#17131f', item: 'coroa', rq: 'martelo', festa: 'provoca', frase: 'Fácil demais' }];
function limpaPerfil(o, base = PADRAO[1]) {
  o = o && typeof o === 'object' ? o : {};
  const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
  const de = (k, lista) => lista.includes(o[k]) ? o[k] : base[k], par = (k, lista) => lista.some(i => i[0] === o[k]) ? o[k] : base[k];
  return { nome: txt(o.nome, 12) || base.nome, cor: de('cor', PALETA), cabeca: de('cabeca', PALETA), raquete: de('raquete', PALETA), item: par('item', ITENS),
    rq: typeof o.rq === 'string' && Object.hasOwn(RAQUETES, o.rq) ? o.rq : base.rq, festa: par('festa', FESTAS), frase: o.frase === undefined ? base.frase : txt(o.frase, 16) };
}
const lerPerfil = i => { let o = null; try { o = JSON.parse(guarda('perfil' + i)); } catch {} return limpaPerfil(o, PADRAO[i]); };
const perfis = [lerPerfil(0), lerPerfil(1)], nomes = ['', ''], frases = ['', ''], rqs = ['classica', 'classica'];
let moedas = +guarda('moedas') || 0;
function vestir(l, p) { nomes[l] = p.nome; frases[l] = p.frase || ''; rqs[l] = p.rq || 'classica'; cena.vestir(l, p); }
function perfisDe(m, c, o) {
  if (m === 'local') { vestir(0, perfis[0]); vestir(1, perfis[1]); }
  else if (m === 'treino') { vestir(0, perfis[0]); vestir(1, o.bot || BOTS[1]); }
  else if (m === 'online') { const eu = c.indexOf('humano'); vestir(eu, perfis[0]); vestir(1 - eu, rival || { ...PADRAO[1], nome: 'Rival', cor: perfis[0].cor === '#ff3b1f' ? '#1238e8' : '#ff3b1f' }); }
  else { vestir(0, { ...BOTS[1], nome: '' }); vestir(1, { ...BOTS[2], nome: '' }); }
}
let editando = 0;
function pintarPerfil() {
  const p = perfis[editando];
  $('nick').value = p.nome; $('on-nome').textContent = perfis[0].nome;
  for (const b of $('quem').children) b.setAttribute('aria-pressed', +b.dataset.i === editando);
  for (const [k] of GRUPOS) for (const b of $('g-' + k).children) b.setAttribute('aria-pressed', b.dataset.v === p[k]);
  $('frase').value = p.frase;
  pintarLoja();
}
function salvarPerfil() { guarda('perfil' + editando, JSON.stringify(perfis[editando])); pintarPerfil(); if (editando === 0 && sala) sala.enviar({ t: 'perfil', ...perfis[0] }); }
$('grupos').innerHTML = GRUPOS.map(([k, nome, lista]) => `<fieldset><legend>${nome}</legend><div class="${Array.isArray(lista[0]) ? 'itens' : 'cores'}" id="g-${k}">${lista.map(v => Array.isArray(v) ? `<button data-v="${v[0]}">${v[1]}</button>` : `<button data-v="${v}" style="--c:${v}" aria-label="${nome} ${v}"></button>`).join('')}</div></fieldset>`).join('');
for (const [k] of GRUPOS) for (const b of $('g-' + k).children) b.onclick = () => { perfis[editando][k] = b.dataset.v; salvarPerfil(); };
for (const b of $('quem').children) b.onclick = () => { editando = +b.dataset.i; pintarPerfil(); };
$('nick').oninput = () => { const v = limpaPerfil({ ...perfis[editando], nome: $('nick').value }, PADRAO[editando]); perfis[editando].nome = $('nick').value.trim() ? v.nome : PADRAO[editando].nome; guarda('perfil' + editando, JSON.stringify(perfis[editando])); $('on-nome').textContent = perfis[0].nome; if (editando === 0 && sala) sala.enviar({ t: 'perfil', ...perfis[0] }); };
$('nick').onblur = pintarPerfil;
$('frase').oninput = () => { perfis[editando].frase = limpaPerfil({ ...perfis[editando], frase: $('frase').value }).frase; guarda('perfil' + editando, JSON.stringify(perfis[editando])); if (editando === 0 && sala) sala.enviar({ t: 'perfil', ...perfis[0] }); };
$('frase').onblur = pintarPerfil;
// retrato animado mostra a comemoração escolhida
(function anima(t) { if ($('menu').dataset.t === 'perfil') cena.retrato($('retrato'), perfis[editando], t / 1000); requestAnimationFrame(anima); })(0);

// ---------- loja ----------
const STATS = [['vel', 'Velocidade'], ['efeito', 'Efeito'], ['controle', 'Controle'], ['alcance', 'Alcance'], ['smash', 'Smash']];
const temRq = id => TESTE || RAQUETES[id].preco === 0 || (guarda('tem-' + id) === '1');
$('raquetes').innerHTML = Object.entries(RAQUETES).map(([id, r]) => `<article class="rq" data-id="${id}">
  <svg viewBox="-30 -34 60 68" aria-hidden="true"><line x1="0" y1="6" x2="0" y2="32" stroke="#17131f" stroke-width="7" stroke-linecap="round"/><ellipse cx="0" cy="-6" rx="${19 * r.forma[0]}" ry="${22 * r.forma[1]}" fill="${r.cor}" stroke="#17131f" stroke-width="4"/></svg>
  <div><h3>${r.nome}</h3><p>${r.desc}</p>${r.inverte ? '<p class="tag">Inverte o efeito do rival</p>' : ''}
  <dl>${STATS.map(([k, n]) => `<dt>${n}</dt><dd><i style="width:${Math.round(lim((r[k] - .7) / .9, .05, 1) * 100)}%"></i></dd>`).join('')}</dl>
  <p class="preco">${r.preco ? r.preco + ' moedas' : 'Grátis'}${TESTE && r.preco ? ' · liberada para teste' : ''}</p>
  <button class="g b"></button></div></article>`).join('');
function pintarLoja() {
  $('moedas').textContent = moedas;
  for (const b of $('quem-loja').children) b.setAttribute('aria-pressed', +b.dataset.i === editando);
  for (const a of $('raquetes').children) { const id = a.dataset.id, eq = perfis[editando].rq === id, b = a.querySelector('button'); b.textContent = eq ? 'Equipada' : temRq(id) ? 'Equipar' : `Comprar por ${RAQUETES[id].preco}`; b.disabled = eq || (!temRq(id) && moedas < RAQUETES[id].preco); a.classList.toggle('eq', eq); }
}
for (const a of $('raquetes').children) a.querySelector('button').onclick = () => {
  const id = a.dataset.id, r = RAQUETES[id];
  if (!temRq(id)) { if (moedas < r.preco) return; moedas -= r.preco; guarda('moedas', moedas); guarda('tem-' + id, '1'); }
  perfis[editando].rq = id; perfis[editando].raquete = r.cor; salvarPerfil(); som('toque');
};
for (const b of $('quem-loja').children) b.onclick = () => { editando = +b.dataset.i; pintarPerfil(); };
$('perfil-form').onsubmit = e => { e.preventDefault(); $('nick').blur(); };
$('ir-perfil2').addEventListener('click', () => { editando = 1; });

// ---------- online ----------
const daOnline = typeof RTCPeerConnection !== 'undefined' && typeof Peer !== 'undefined' && !window.claude && !/claude/.test(location.hostname);
$('on-ok').hidden = !daOnline; $('on-nao').hidden = daOnline;
let pid; try { pid = sessionStorage.getItem('raquetada:pid'); } catch {} pid ||= Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem('raquetada:pid', pid); } catch {}
let dono = false, codigo = '', emJogo = false, rival = null;
const estado = () => ({ t: 'estado', v: VERSAO, alvo: J.alvo, primeiro: J.primeiro, placar: J.placar, n: J.n, fim: J.fase === 'fim', melhor: J.melhor, jogos: J.jogos, game: J.game });
function inicioOnline(s) {
  emJogo = true; comecar('online', dono ? ['humano', 'remoto'] : ['remoto', 'humano'], { vira: !dono, primeiro: s?.primeiro ?? 0, alvo: s?.alvo || 11, melhor: s?.melhor || 1 });
  if (s) { J.placar = [...s.placar]; J.jogos = [...(s.jogos || [0, 0])]; J.game = s.game || 1; J.n = s.n; novoSaque(); if (s.fim) terminar(); }
}
const tentaRev = () => { if (dono && querRev[0] && querRev[1]) { const primeiro = 1 - J.primeiro; inicioOnline({ primeiro, alvo: 11, melhor: J.melhor, placar: [0, 0], n: 0 }); sala.enviar(estado()); } };
const num = (v, a, b) => lim(Number.isFinite(v) ? v : 0, a, b);
function receber(m) {
  const r = ctl.indexOf('remoto'), jogando = emJogo && r >= 0;
  if (m.t === 'ping') return sala.enviar({ t: 'pong', k: m.k });
  if (m.t === 'perfil') { const l = dono ? 1 : 0; rival = limpaPerfil(m); if (ctl[l] === 'remoto') vestir(l, rival); return; }
  if (m.t === 'pong') { const v = (performance.now() - m.k) / 1000; if (v >= 0 && v < 2) rtt += (v - rtt) * .3; return; }
  if (m.t === 'oi' && dono) {
    if (!emJogo) inicioOnline({ primeiro: Math.random() * 2 | 0, alvo: 11, melhor, placar: [0, 0], n: 0 });
    else if (J.fase !== 'fim') { if (J.fase === 'pos') proximo(); else novoSaque(); }
    parado = false; aviso(''); return sala.enviar(estado());
  }
  if (m.t === 'estado' && !dono) {
    if (m.v !== VERSAO) return aviso(`Você está na versão ${VERSAO} e o rival na ${Number.isFinite(m.v) ? m.v : 'antiga'}. Recarreguem a página nos dois aparelhos.`);
    return inicioOnline({ primeiro: m.primeiro ? 1 : 0, alvo: num(m.alvo, 3, 21), melhor: [1, 3, 5].includes(m.melhor) ? m.melhor : 1, jogos: [0, 1].map(i => num(m.jogos?.[i], 0, 3) | 0), game: num(m.game, 1, 5) | 0, placar: [0, 1].map(i => num(m.placar?.[i], 0, 99) | 0), n: num(m.n, 0, 1e6) | 0, fim: !!m.fim });
  }
  if (!jogando) return; const p = J.p[r];
  if (m.t === 'sair') { sala.fechar(); sala = null; emJogo = false; aviso('O rival saiu da partida.'); parado = true; if (J.fase !== 'fim') { terminar(); $('fim-t').textContent = 'O rival saiu'; } $('revanche').disabled = true; $('fim-s').textContent = ''; return; }
  if (m.t === 'p') { alvoRem.x = num(m.x, -1.5, 1.5); alvoRem.y = sinal(r) * lim(Math.abs(num(m.y, -3, 3)), 1.5, 2.55); if (GOLPES.includes(m.g)) { if (p.carga?.g !== m.g) p.carga = { g: m.g, t: 0, f: 0 }; } else p.carga = null; return; }
  if ((m.t === 'lanca' || m.t === 'golpe') && J.fase === 'pos' && !J.fimPartida) proximo();
  if (m.t === 'lanca' && J.fase === 'saque' && J.sacador === r) J.lanca = { t: 0 };
  else if (m.t === 'solta' && J.fase === 'saque') J.lanca = null;
  else if (m.t === 'golpe' && m.n === J.n + 1 && m.e && GOLPES.includes(m.e.g) && (J.fase === 'saque' ? J.sacador === r : J.fase === 'jogo' && J.tr.lado !== r)) {
    const e = m.e; p.carga = null;
    aplicar({ lado: r, saque: J.fase === 'saque', g: e.g, pow: num(e.pow, 0, 1), ax: num(e.ax, -1, 1), ay: num(e.ay, -1, 1), dt: num(e.dt, -JANELA.max, JANELA.max), x: num(e.x, -3, 3), y: sinal(r) * Math.max(.3, Math.abs(num(e.y, -3, 3))), z: num(e.z, -.76, 1.5), inc: num(e.inc, -2, 2), rq: RAQUETES[e.rq] && Object.hasOwn(RAQUETES, e.rq) ? e.rq : 'classica', est: num(e.est, 0, 1), rs: e.rs < 0 ? -1 : 1, rali: num(e.rali, 0, 999) }, true);
    if (e.est > 0) { p.mergulho = .36; p.mdir = Math.sign(e.x - p.x); }
  } else if (m.t === 'ponto' && m.n === J.n && J.fase === 'jogo') ponto(m.v ? 1 : 0, ['rede', 'fora', 'ponto'].includes(m.m) ? m.m : 'ponto', false);
  else if (m.t === 'rev') { querRev[1] = true; if (!querRev[0]) $('fim-s').textContent = 'O rival quer revanche!'; tentaRev(); }
}
setInterval(() => sala?.enviar({ t: 'ping', k: performance.now() }), 900);
const link = () => location.href.split('#')[0] + '#' + codigo;
function conectar(cod, d) {
  sala?.fechar(); dono = d; rival = null; codigo = cod; emJogo = false; $('sala-c').textContent = cod; $('sala-t').textContent = d ? 'Sua sala' : 'Entrando na sala'; $('convidar').hidden = !d;
  $('sala-s').textContent = d ? 'Abrindo a sala…' : 'Procurando a sala…'; tela('sala');
  sala = abrirSala({
    codigo: cod, dono: d, eu: pid, aoReceber: receber,
    aoStatus(on, pronta) {
      if (on) { aviso(''); sala?.enviar({ t: 'perfil', ...perfis[0] }); return; }
      if (emJogo) { parado = true; soltaTudo2(); J.p.forEach(p => p.carga = null); aviso('Conexão caiu. Reconectando…'); } else if (pronta && d) $('sala-s').textContent = 'Mande o convite. A partida começa quando seu amigo entrar.';
    },
    aoErro(q) {
      const s = { procurando: 'Ninguém abriu essa sala ainda. Confira o código com seu amigo.', cheia: 'Essa sala já tem dois jogadores.', navegador: 'Este navegador não aceita a conexão. Tente no Safari ou no Chrome.', rede: 'Sem resposta do servidor de salas. Verifique a internet.' }[q];
      if (emJogo) { if (q !== 'procurando') aviso(s); } else $('sala-s').textContent = s;
      if (q === 'cheia') sala = null;
    },
  });
}
$('criar').onclick = () => conectar(Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join(''), true);
$('entrar').onsubmit = e => { e.preventDefault(); const c = $('cod').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) { $('cod').blur(); conectar(c, false); } else $('cod').focus(); };
$('sala-x').onclick = inicio;
$('convidar').onclick = async () => {
  const d = { title: 'Tênis de mesa', text: 'Te desafio no tênis de mesa! Sala ' + codigo, url: link() };
  try { if (navigator.share) return await navigator.share(d); await navigator.clipboard.writeText(d.url); $('sala-s').textContent = 'Link copiado. Cole na conversa com seu amigo.'; } catch (e) { if (e.name !== 'AbortError') $('sala-s').textContent = 'Passe o código ' + codigo + ' para seu amigo.'; }
};

document.fonts?.load('20px "Bowlby One"'); perfisDe('demo'); partida(); tela('inicio'); pintarPerfil();
// convite por link, também com a página já aberta
const pelaUrl = () => { const c = location.hash.slice(1).toUpperCase(); if (!daOnline || !/^[A-Z]{4}$/.test(c)) return; history.replaceState(null, '', location.pathname + location.search); if (c !== codigo || !sala) conectar(c, false); };
addEventListener('hashchange', pelaUrl); pelaUrl();
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__t = { get rqs() { return rqs; }, cena, vestir, aplicar, golpear, nomes, get sala() { return sala; }, get parado() { return parado; }, get vivo() { return sala?.vivo(); }, get J() { return J; }, get ctl() { return ctl; }, set ctl(v) { ctl = v; }, nivel, NIVEIS, get rtt() { return rtt; }, contato, ent };
requestAnimationFrame(t => { ultimo = t; quadro(t); });

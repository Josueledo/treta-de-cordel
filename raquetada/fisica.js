// Física e regras, sem nada de tela. Mesa real em metros: x = largura, y = comprimento, z = altura (0 = tampo).
// Jogador 0 fica em y negativo, jogador 1 em y positivo. Não há sorteio em nenhum golpe: errou, foi você.
export const MESA = { lx: .7625, ly: 1.37, rede: .1525, chao: -.76 };
export const GOLPES = ['drive', 'corte', 'curta'];
export const JANELA = { perfeito: .045, bom: .1, max: .17 };
export const ALCANCE = { bom: .62, max: 1.05 };
// Raquetes: os números valem igual nos dois aparelhos, por isso ficam aqui com a física.
// vel: bola mais rápida · efeito: mais curva e giro · controle: janela de tempo maior e menos erro
// alcance: pega bola mais longe · smash: mega smash mais fácil · inverte: devolve o efeito do rival ao contrário
export const RAQUETES = {
  classica: { nome: 'Clássica', desc: 'Equilibrada em tudo', preco: 0, vel: 1, efeito: 1, controle: 1, alcance: 1, smash: 1, cor: '#ff3b1f', forma: [1, 1] },
  foguete: { nome: 'Foguete', desc: 'A bola voa, mas exige precisão', preco: 400, vel: 1.22, efeito: .85, controle: .9, alcance: 1, smash: 1, cor: '#ff9a1f', forma: [1.05, .8] },
  giro: { nome: 'Giro', desc: 'Curvas fortes e corte pesado', preco: 400, vel: .95, efeito: 1.45, controle: .95, alcance: 1, smash: 1, cor: '#1238e8', forma: [1, 1] },
  espelho: { nome: 'Espelho', desc: 'Inverte o efeito que vem do rival', preco: 600, vel: .93, efeito: .9, controle: 1.05, alcance: 1, smash: .9, inverte: true, cor: '#8a2be2', forma: [1, 1] },
  muralha: { nome: 'Muralha', desc: 'Defesa: mais tempo e mais alcance', preco: 500, vel: .85, efeito: .9, controle: 1.18, alcance: 1.1, smash: .9, cor: '#1fbf5a', forma: [1.2, 1.15] },
  martelo: { nome: 'Martelo', desc: 'Feita para o mega smash', preco: 700, vel: 1.05, efeito: .9, controle: .85, alcance: 1, smash: 1.6, cor: '#17131f', forma: [1.1, 1.05] },
};
export const raq = id => RAQUETES[id] || RAQUETES.classica;
export const janelaPerf = id => JANELA.perfeito * raq(id).controle;
export const janelaMega = id => JANELA.perfeito * raq(id).controle * raq(id).smash;
export const zMega = id => .4 - (raq(id).smash - 1) * .16;
export const CARGA = .5; // tempo segurando até a força máxima
export const RITMO = .76; // o tempo do jogo corre mais devagar que o relógio
const mix = (a, b, k) => a + (b - a) * k, lim = (v, a, b) => Math.max(a, Math.min(b, v));
export { mix, lim };

// Força pela duração do botão: enche em CARGA e murcha se segurar demais.
export const forca = s => s < CARGA ? .08 + .92 * s / CARGA : s < 1.05 ? 1 : Math.max(.45, 1 - (s - 1.05) * 1.2);

const em = (s, t) => ({ x: s.x + s.vx * t + s.ax * t * t / 2, y: s.y + s.vy * t, z: s.z + s.vz * t - s.g * t * t / 2 });
const cai = (s, piso) => { const d = s.vz * s.vz + 2 * s.g * (s.z - piso); return d < 0 ? 0 : (s.vz + Math.sqrt(d)) / s.g; };

// e: {lado,g,pow,ax,ay,dt,x,y,z,inc,est,rs,rali,saque}  ->  trajetória completa, já com o desfecho
export function golpear(e) {
  const d = e.lado ? -1 : 1, Y0 = e.y * d, seg = [], quiques = [], R = raq(e.rq);
  const inc = R.inverte && !e.saque ? -e.inc * .5 : e.inc; // a Espelho vira o giro que chega
  let { x, z } = e, y = Y0, t0 = 0, err = 0, T, g, efeito, ty, ax = 0, nome = e.g;
  const q = Math.abs(e.dt), jb = JANELA.bom * R.controle, perfeito = q <= JANELA.perfeito * R.controle && e.est < .6;
  let pow = e.pow * (q > jb ? .6 : 1) * (1 - .45 * e.est);
  // golpe ruim mas não fatal: a bola sobe. É a chance do outro dar um smash.
  const balao = !e.saque && (q > jb || e.est > .55) && q <= .145 && e.est <= .9;
  const pressa = Math.max(.8, 1 - e.rali * .012);
  let tx = e.ax * .62;
  if (e.saque) {
    // primeiro quique no próprio lado
    const Ta = .17, yb = -.78, xb = x * .55 + tx * .1, ga = 6;
    seg.push({ t0: 0, t1: Ta, x, y, z, vx: (xb - x) / Ta, vy: (yb - y) / Ta, vz: (-z + ga * Ta * Ta / 2) / Ta, ax: 0, g: ga });
    quiques.push({ t: Ta, x: xb, y: yb }); x = xb; y = yb; z = 0; t0 = Ta;
  } else tx += (e.rs || 1) * (e.dt / JANELA.max) * .5 / R.controle;

  if (balao) {
    nome = 'balao'; efeito = .1; g = 5; ty = .82 + .3 * Math.max(0, e.ay); tx = lim(tx * .6, -.55, .55); T = .9 + .12 * (1 - pow);
  } else if (e.g === 'drive') {
    efeito = (.3 + .7 * pow) * R.efeito; g = 5 * (1 + .4 * efeito); ty = .9 + .12 * pow + .22 * e.ay; ax = e.ax * .45 * R.efeito;
    T = mix(.76, .36, pow) * (perfeito ? .93 : 1) * pressa / R.vel;
    // bola alta + força máxima + tempo perfeito = mega smash
    if (!e.saque && z > zMega(e.rq) && e.pow >= .95 && q <= janelaMega(e.rq) && e.est < .6) { nome = 'mega'; T *= .38; g *= 2.6; ax = e.ax * 1.5; efeito = 1.6; }
    // medidor cheio + força máxima = bola de fogo, de qualquer altura, com curva forte
    else if (!e.saque && e.esp && e.pow >= .9) { nome = 'fogo'; T *= .52; g = Math.max(g * 2, 1.6 / (T * T)); ax = (Math.abs(e.ax) > .2 ? e.ax : (e.rs || 1) * .6) * 1.9; efeito = 1.3; }
    else if (!e.saque && z > .36) { nome = 'smash'; T *= .8; }
    // bola cortada puxa para baixo: só sobe com força
    err = inc < 0 ? inc * 1.0 * (1 - .9 * pow) : inc * .12;
  } else if (e.g === 'corte') {
    efeito = -(.5 + .5 * pow) * R.efeito; g = 3.9; ty = 1.0 + .24 * e.ay; ax = e.ax * .7 * R.efeito;
    T = mix(.98, .64, pow) * pressa / R.vel;
    if (inc > 0) { ty -= .25; err = inc * (perfeito ? .08 : .42); }
  } else {
    efeito = -.25 * R.efeito; g = 4.6; ty = .5 + .16 * e.ay; T = mix(.6, .5, pow) / Math.sqrt(R.vel);
    err = inc > 0 ? inc * (perfeito ? .1 : .9) : 0;
  }
  if (e.saque) {
    const f = -y / (ty - y), Tm = Math.sqrt(2 * .185 / (g * f * (1 - f)));
    T = Tm * (1 + .45 * (1 - pow)); err = 0;
  } else if (!balao) err += (e.est * .22 + (q > jb ? .18 : 0)) / R.controle;
  if (e.turbo && !e.saque && !balao) T *= .8; // item Turbo da mesa
  // a Espelho devolve parte do giro do rival ao contrário
  if (R.inverte && !e.saque && !balao && nome !== 'mega' && nome !== 'fogo') efeito = mix(efeito, -e.inc, .55);

  const s = { t0, x, y, z, vx: (tx - x - ax * T * T / 2) / T, vy: (ty - y) / T, vz: (-z + g * T * T / 2) / T + err, ax: ax + (e.vento || 0), g };
  const tb = cai(s, 0), tn = -y / s.vy, n = em(s, tn);
  let fim;
  const fecha = (sg, dur) => { sg.t1 = sg.t0 + dur; seg.push(sg); };
  const a = em(s, tb);
  if (n.z < MESA.rede && Math.abs(n.x) < MESA.lx + .12 && n.z > -.3) {
    fecha(s, tn);
    const r = { t0: t0 + tn, ...n, vx: s.vx * .1, vy: -.35, vz: 0, ax: 0, g: 6 };
    fecha(r, cai(r, 0)); fim = { t: r.t1, tipo: 'rede' };
  } else if (Math.abs(a.x) > MESA.lx || a.y > MESA.ly || a.y < 0) {
    fecha(s, cai(s, MESA.chao)); fim = { t: s.t1, tipo: 'fora' };
  } else {
    fecha(s, tb); quiques.push({ t: s.t1, x: a.x, y: a.y });
    const vq = s.vz - g * tb;
    const mega = nome === 'mega' || nome === 'fogo';
    const ky = mega ? 1.25 : balao ? .6 : e.g === 'curta' ? .42 : .74 + .2 * lim(efeito, -1, 1);
    const kz = mega ? .5 : balao ? .92 : e.g === 'curta' ? .62 : efeito > 0 ? .98 : .8;
    const b = { t0: s.t1, x: a.x, y: a.y, z: 0, vx: (s.vx + s.ax * tb) * (ky + .1), vy: s.vy * ky, vz: Math.max(mega ? .7 : e.g === 'curta' ? 1 : 1.2, -vq * kz), ax: ax * 1.2 + (e.vento || 0), g: 5.2 };
    const t2 = 2 * b.vz / b.g, c = em(b, t2), naMesa = Math.abs(c.x) <= MESA.lx && c.y <= MESA.ly;
    fecha(b, naMesa ? t2 : cai(b, MESA.chao)); fim = { t: b.t1, tipo: 'ponto' };
  }
  for (const k of seg) { k.y *= d; k.vy *= d; }
  for (const k of quiques) k.y *= d;
  return { lado: e.lado, g: e.g, nome, balao, efeito, perfeito, pow, seg, quiques, fim, saque: !!e.saque };
}

export function posicao(tr, t) {
  let s = tr.seg[0];
  for (const k of tr.seg) if (t >= k.t0) s = k;
  const p = em(s, Math.min(t, s.t1) - s.t0);
  if (t > s.t1) { // depois do fim a bola segue pulando sem valer nada
    const u = t - s.t1, piso = p.z; p.x += s.vx * u * .6; p.y += s.vy * u * .6;
    const k = tr.fim.tipo === 'rede' ? .05 : .22; p.z = piso + Math.abs(Math.sin(u * 7)) * k * Math.exp(-u * 2.2);
    if (piso > -.1 && (Math.abs(p.x) > MESA.lx || Math.abs(p.y) > MESA.ly)) p.z = Math.max(MESA.chao, p.z - u * u * 3);
  }
  return p;
}

// Melhor instante para quem recebe, dado onde ele está. null = não há o que rebater.
export function contato(tr, px, py) {
  if (tr.fim.tipo !== 'ponto') return null;
  const s = tr.seg.at(-1), linha = Math.abs(py) - .3;
  let t = s.t0 + (linha - Math.abs(s.y)) / Math.abs(s.vy);
  t = lim(t, s.t0 + .07, s.t1 - .06);
  const b = em(s, t - s.t0);
  return { t, ...b, dist: Math.hypot(b.x - px, (Math.abs(b.y) - linha) * 1.1) };
}

export function sacadorDe(total, a, b, alvo, primeiro) {
  const iguais = a >= alvo - 1 && b >= alvo - 1;
  return (primeiro + (iguais ? total : Math.floor(total / 2))) % 2;
}
export const venceu = (a, b, alvo) => Math.max(a, b) >= alvo && Math.abs(a - b) >= 2;

// Jogador do computador: usa os mesmos golpes e as mesmas regras.
export const NIVEIS = {
  facil: { reage: .3, erro: .075, vel: .8, esperto: .25 },
  medio: { reage: .17, erro: .047, vel: .95, esperto: .7 },
  dificil: { reage: .08, erro: .026, vel: 1.05, esperto: 1 },
};
const normal = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.0;
export function planejar(tr, eu, rival, lado, rali, nv, rq) {
  const s = lado ? 1 : -1; let melhor = null;
  for (let py = 1.5; py <= 2.5; py += .1) {
    const c = contato(tr, 0, py); if (!c) return null;
    const falta = Math.abs(Math.abs(c.y) - (py - .3));
    const nota = -Math.abs(c.z - (tr.balao ? Math.max(.5, zMega(rq) + .08) : .28)) - falta * 3 - Math.abs(py - Math.abs(eu.y)) * .12;
    if (!melhor || nota > melhor.nota) melhor = { nota, py, c };
  }
  const { c, py } = melhor, rs = Math.random() < .5 ? 1 : -1, ops = [];
  for (const g of GOLPES) for (const pow of [.35, .65, 1]) for (const ax of [-.85, -.4, 0, .4, .85]) for (const ay of [0, .6]) {
    const o = { lado, g, pow, ax, ay, dt: 0, x: c.x, y: c.y, z: c.z, inc: tr.efeito, est: 0, rs, rali, rq, vento: nv.vento || 0 };
    const r = golpear(o); if (r.fim.tipo !== 'ponto') continue;
    const k = contato(r, rival.x, rival.y);
    const risco = [-.05, .05].filter(dt => { const b = posicao(tr, c.t + dt); return golpear({ ...o, dt, x: b.x, y: b.y, z: b.z }).fim.tipo !== 'ponto'; }).length;
    const nota = Math.abs(k.x - rival.x) * 1.3 + k.dist * .5 - k.t * 1.15 - risco * .9 + (g === 'curta' ? (Math.abs(rival.y) > 2 ? .5 : -.5) : 0) - (k.z > .3 ? .4 : 0) + (g === 'corte' ? .25 : 0);
    // personalidade: paredão ama o corte, canhão ama força, maluco ama curva
    const gosto = nv.estilo === 'corte' ? (g === 'corte' ? 1.4 : -.4) : nv.estilo === 'ataque' ? (g === 'drive' ? pow * 1.2 : -.6) : nv.estilo === 'maluco' ? Math.abs(ax) * 1.1 + (g === 'curta' ? .4 : 0) : 0;
    ops.push({ ...o, nota: nota + gosto + Math.random() * .5 + (1 - nv.esperto) * Math.random() * 3 });
  }
  ops.sort((a, b) => b.nota - a.nota);
  const o = ops[0] || { g: 'corte', pow: .5, ax: 0, ay: 0 };
  return { x: lim(c.x - rs * .3, -1.5, 1.5), y: py * s, g: o.g, pow: o.pow, ax: o.ax, ay: o.ay, erro: normal() * nv.erro * 1.7 };
}

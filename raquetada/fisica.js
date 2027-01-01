// Física e regras, sem nada de tela. Mesa real em metros: x = largura, y = comprimento, z = altura (0 = tampo).
// Jogador 0 fica em y negativo, jogador 1 em y positivo. Não há sorteio em nenhum golpe: errou, foi você.
export const MESA = { lx: .7625, ly: 1.37, rede: .1525, chao: -.76 };
export const GOLPES = ['drive', 'corte', 'curta'];
export const JANELA = { perfeito: .045, bom: .1, max: .17 };
export const ALCANCE = { bom: .62, max: 1.05 };
export const CARGA = .34;
export const RITMO = .76; // o tempo do jogo corre mais devagar que o relógio
const mix = (a, b, k) => a + (b - a) * k, lim = (v, a, b) => Math.max(a, Math.min(b, v));
export { mix, lim };

// Força pela duração do botão: enche em CARGA e murcha se segurar demais.
export const forca = s => s < CARGA ? s / CARGA : s < .8 ? 1 : Math.max(.45, 1 - (s - .8) * 1.3);

const em = (s, t) => ({ x: s.x + s.vx * t + s.ax * t * t / 2, y: s.y + s.vy * t, z: s.z + s.vz * t - s.g * t * t / 2 });
const cai = (s, piso) => { const d = s.vz * s.vz + 2 * s.g * (s.z - piso); return d < 0 ? 0 : (s.vz + Math.sqrt(d)) / s.g; };

// e: {lado,g,pow,ax,ay,dt,x,y,z,inc,est,rs,rali,saque}  ->  trajetória completa, já com o desfecho
export function golpear(e) {
  const d = e.lado ? -1 : 1, Y0 = e.y * d, seg = [], quiques = [];
  let { x, z } = e, y = Y0, t0 = 0, err = 0, T, g, efeito, ty, ax = 0, nome = e.g;
  const q = Math.abs(e.dt), perfeito = q <= JANELA.perfeito && e.est < .6;
  let pow = e.pow * (q > JANELA.bom ? .6 : 1) * (1 - .45 * e.est);
  // golpe ruim mas não fatal: a bola sobe. É a chance do outro dar um smash.
  const balao = !e.saque && (q > JANELA.bom || e.est > .55) && q <= .145 && e.est <= .9;
  const pressa = Math.max(.8, 1 - e.rali * .012);
  let tx = e.ax * .62;
  if (e.saque) {
    // primeiro quique no próprio lado
    const Ta = .17, yb = -.78, xb = x * .55 + tx * .1, ga = 6;
    seg.push({ t0: 0, t1: Ta, x, y, z, vx: (xb - x) / Ta, vy: (yb - y) / Ta, vz: (-z + ga * Ta * Ta / 2) / Ta, ax: 0, g: ga });
    quiques.push({ t: Ta, x: xb, y: yb }); x = xb; y = yb; z = 0; t0 = Ta;
  } else tx += (e.rs || 1) * (e.dt / JANELA.max) * .5;

  if (balao) {
    nome = 'balao'; efeito = .1; g = 5; ty = .82 + .3 * Math.max(0, e.ay); tx = lim(tx * .6, -.55, .55); T = .9 + .12 * (1 - pow);
  } else if (e.g === 'drive') {
    efeito = .45 + .55 * pow; g = 5 * (1 + .4 * efeito); ty = .98 + .24 * e.ay;
    T = mix(.64, .39, pow) * (perfeito ? .93 : 1) * pressa;
    // bola alta + força máxima + tempo perfeito = mega smash
    if (!e.saque && z > .4 && e.pow >= .95 && perfeito) { nome = 'mega'; T *= .38; g *= 2.6; ax = e.ax * 1.5; efeito = 1.6; }
    else if (!e.saque && z > .36) { nome = 'smash'; T *= .8; }
    // bola cortada puxa para baixo: só sobe com força
    err = e.inc < 0 ? e.inc * 1.0 * (1 - .9 * pow) : e.inc * .12;
  } else if (e.g === 'corte') {
    efeito = -(.5 + .5 * pow); g = 3.9; ty = 1.0 + .24 * e.ay; ax = e.ax * .7;
    T = mix(.88, .68, pow) * pressa;
    if (e.inc > 0) { ty -= .25; err = e.inc * (perfeito ? .08 : .42); }
  } else {
    efeito = -.25; g = 4.6; ty = .5 + .16 * e.ay; T = mix(.6, .5, pow);
    err = e.inc > 0 ? e.inc * (perfeito ? .1 : .9) : 0;
  }
  if (e.saque) {
    const f = -y / (ty - y), Tm = Math.sqrt(2 * .185 / (g * f * (1 - f)));
    T = Tm * (1 + .45 * (1 - pow)); err = 0;
  } else if (!balao) err += e.est * .22 + (q > JANELA.bom ? .18 : 0);

  const s = { t0, x, y, z, vx: (tx - x - ax * T * T / 2) / T, vy: (ty - y) / T, vz: (-z + g * T * T / 2) / T + err, ax, g };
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
    const mega = nome === 'mega';
    const ky = mega ? 1.25 : balao ? .6 : e.g === 'curta' ? .42 : .74 + .2 * Math.min(1, efeito);
    const kz = mega ? .5 : balao ? .92 : e.g === 'curta' ? .62 : efeito > 0 ? .98 : .8;
    const b = { t0: s.t1, x: a.x, y: a.y, z: 0, vx: (s.vx + ax * tb) * (ky + .1), vy: s.vy * ky, vz: Math.max(mega ? .7 : e.g === 'curta' ? 1 : 1.2, -vq * kz), ax: ax * 1.2, g: 5.2 };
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
export function planejar(tr, eu, rival, lado, rali, nv) {
  const s = lado ? 1 : -1; let melhor = null;
  for (let py = 1.5; py <= 2.5; py += .1) {
    const c = contato(tr, 0, py); if (!c) return null;
    const falta = Math.abs(Math.abs(c.y) - (py - .3));
    const nota = -Math.abs(c.z - (tr.balao ? .5 : .28)) - falta * 3 - Math.abs(py - Math.abs(eu.y)) * .12;
    if (!melhor || nota > melhor.nota) melhor = { nota, py, c };
  }
  const { c, py } = melhor, rs = Math.random() < .5 ? 1 : -1, ops = [];
  for (const g of GOLPES) for (const pow of [.35, .65, 1]) for (const ax of [-.85, -.4, 0, .4, .85]) for (const ay of [0, .6]) {
    const o = { lado, g, pow, ax, ay, dt: 0, x: c.x, y: c.y, z: c.z, inc: tr.efeito, est: 0, rs, rali };
    const r = golpear(o); if (r.fim.tipo !== 'ponto') continue;
    const k = contato(r, rival.x, rival.y);
    const risco = [-.05, .05].filter(dt => { const b = posicao(tr, c.t + dt); return golpear({ ...o, dt, x: b.x, y: b.y, z: b.z }).fim.tipo !== 'ponto'; }).length;
    const nota = Math.abs(k.x - rival.x) * 1.3 + k.dist * .5 - k.t * 1.15 - risco * .9 + (g === 'curta' ? (Math.abs(rival.y) > 2 ? .5 : -.5) : 0) - (k.z > .3 ? .4 : 0) + (g === 'corte' ? .25 : 0);
    ops.push({ ...o, nota: nota + Math.random() * .5 + (1 - nv.esperto) * Math.random() * 3 });
  }
  ops.sort((a, b) => b.nota - a.nota);
  const o = ops[0] || { g: 'corte', pow: .5, ax: 0, ay: 0 };
  return { x: lim(c.x - rs * .3, -1.5, 1.5), y: py * s, g: o.g, pow: o.pow, ax: o.ax, ay: o.ay, erro: normal() * nv.erro * 1.7 };
}

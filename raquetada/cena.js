// Desenho: tudo é traço. Recebe o estado do jogo e não muda nenhuma regra.
import { MESA, mix, lim, raq } from './fisica.js?v=9';
const TINTA = '#17131f', PISO = '#b3a2fb', SOMBRA = '#8f7ce0', NUM = '#a290f0', AMARELO = '#ffe14d', BRANCO = '#fff';
export const CORES = { fogo: '#ff9a1f', mega: '#ff3b1f', balao: '#ffffff', drive: '#ff3b1f', smash: '#ff3b1f', corte: '#1238e8', curta: '#ffffff' };
const VISUAL = [{ nome: '', cor: '#ffe14d', cabeca: TINTA, raquete: '#ff3b1f', item: 'faixa', rq: 'classica', festa: 'pulo' }, { nome: '', cor: '#ff3b1f', cabeca: BRANCO, raquete: '#ff3b1f', item: 'faixa', rq: 'classica', festa: 'pulo' }];
// cabeça com o item escolhido; usada no jogo e no retrato do menu
function cabeca(c, C, R, v, dir, fita, lw) {
  c.lineCap = c.lineJoin = 'round';
  if (v.item === 'faixa' && fita) for (const [w, cor] of [[lw * 1.9, TINTA], [lw * .9, v.cor]]) { c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); c.moveTo(...C); fita.forEach(q => c.lineTo(...q)); c.stroke(); }
  if (v.item === 'topete') { c.beginPath(); for (let i = 0; i < 4; i++) { const a = -2.5 + i * .42; c.moveTo(C[0] + Math.cos(a) * R * .8, C[1] + Math.sin(a) * R * .8); c.lineTo(C[0] + Math.cos(a + .2) * R * 1.75, C[1] + Math.sin(a + .2) * R * 1.75); c.lineTo(C[0] + Math.cos(a + .42) * R * .8, C[1] + Math.sin(a + .42) * R * .8); } c.closePath(); c.fillStyle = v.cor; c.fill(); c.strokeStyle = TINTA; c.lineWidth = lw * .8; c.stroke(); }
  if (v.item === 'coroa') { const b = C[1] - R * .55, w = R * .95; c.beginPath(); c.moveTo(C[0] - w, b); c.lineTo(C[0] - w, b - R * 1.05); c.lineTo(C[0] - w * .5, b - R * .5); c.lineTo(C[0], b - R * 1.2); c.lineTo(C[0] + w * .5, b - R * .5); c.lineTo(C[0] + w, b - R * 1.05); c.lineTo(C[0] + w, b); c.closePath(); c.fillStyle = v.cor; c.fill(); c.strokeStyle = TINTA; c.lineWidth = lw * .8; c.stroke(); }
  c.beginPath(); c.arc(C[0], C[1], R, 0, 7); c.fillStyle = v.cabeca; c.fill(); c.strokeStyle = TINTA; c.lineWidth = lw; c.stroke();
  if (v.item === 'faixa' || v.item === 'bone') {
    c.save(); c.beginPath(); c.arc(C[0], C[1], R, 0, 7); c.clip(); c.fillStyle = v.cor; c.strokeStyle = TINTA; c.lineWidth = lw * .5;
    if (v.item === 'faixa') { c.fillRect(C[0] - R * 1.2, C[1] - R * .55, R * 2.4, R * .55); c.strokeRect(C[0] - R * 1.4, C[1] - R * .55, R * 2.8, R * .55); }
    else { c.fillRect(C[0] - R * 1.2, C[1] - R * 1.2, R * 2.4, R * 1.05); c.beginPath(); c.moveTo(C[0] - R * 1.2, C[1] - R * .15); c.lineTo(C[0] + R * 1.2, C[1] - R * .15); c.stroke(); }
    c.restore();
    if (v.item === 'bone') { c.beginPath(); c.moveTo(C[0] + dir * R * .4, C[1] - R * .2); c.lineTo(C[0] + dir * R * 1.55, C[1] - R * .05); c.strokeStyle = TINTA; c.lineWidth = lw * 1.9; c.stroke(); c.strokeStyle = v.cor; c.lineWidth = lw * .9; c.stroke(); }
    c.beginPath(); c.arc(C[0], C[1], R, 0, 7); c.strokeStyle = TINTA; c.lineWidth = lw; c.stroke();
  }
}
function raquete(c, M, an, S, cor, lw, rq) { const [fx, fy] = raq(rq).forma; c.save(); c.translate(...M); c.rotate(an); c.strokeStyle = TINTA; c.lineCap = 'round'; c.lineWidth = lw; c.beginPath(); c.moveTo(0, 0); c.lineTo(S * .09, 0); c.stroke(); c.beginPath(); c.ellipse(S * (.08 + .09 * fy), 0, S * .115 * fy, S * .095 * fx, 0, 0, 7); c.fillStyle = cor; c.fill(); c.lineWidth = lw * .75; c.stroke(); c.restore(); }
const KY = .72, KZ = .62, FONTE = '"Bowlby One","Arial Black",Impact,sans-serif';

export function criarCena(cv) {
  const c = cv.getContext('2d');
  let W = 0, H = 0, S = 100, cx = 0, cy = 0, vira = false, face = false, treme = 0, flash = 0, flashCor = AMARELO, zoom = 0;
  const parts = [], textos = [], trilha = [], corpos = [0, 1].map(novo), falas = [null, null], humores = ['', ''];
  const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function novo() { return { pes: null, mao: null, raq: [], fita: null, inc: 0, golpe: null, festa: 0, salto: 0, trilha: [] }; }
  const pr = (x, y, z = 0) => { if (vira) { x = -x; y = -y; } return [cx + x * S, cy - (y * KY + z * KZ) * S]; };

  function medir(o) {
    const d = Math.min(devicePixelRatio || 1, 2.5); W = innerWidth; H = innerHeight;
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = W * d; cv.height = H * d; }
    c.setTransform(d, 0, 0, d, 0, 0); vira = o.vira; face = o.face;
    const h = H - o.topo - o.base; S = Math.min(W / 3.3, h / 4.75, 190);
    cx = W / 2; cy = o.topo + h / 2 + S * .22;
  }
  const traco = (w = 3) => { c.lineWidth = w * S / 110; c.strokeStyle = TINTA; c.lineCap = c.lineJoin = 'round'; };
  const poli = (ps, fill, st = true) => { c.beginPath(); ps.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (st) c.stroke(); };
  const rodado = (x, y, lado, f) => { c.save(); c.translate(x, y); if (face && lado === 1) c.rotate(Math.PI); f(); c.restore(); };

  function chao(j) {
    c.fillStyle = PISO; c.fillRect(-40, -40, W + 80, H + 80);
    if (flash > 0) { c.globalAlpha = flash; c.fillStyle = flashCor; c.fillRect(-40, -40, W + 80, H + 80); c.globalAlpha = 1; }
    // placar pintado no chão
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const l of [0, 1]) {
      const perto = (l === 1) === vira, [x, y] = [cx + (perto ? -1 : 1) * S * 1.3, cy + (perto ? 1 : -1) * S * .62];
      rodado(x, y, l, () => {
        const k = 1 + j.pulo[l] * .5; c.scale(k, k);
        c.font = `${S * .62}px ${FONTE}`; c.fillStyle = j.pulo[l] > .05 ? TINTA : SOMBRA; c.fillText(j.placar[l], 0, 0);
        if (j.sacador === l && j.fase !== 'fim') { c.beginPath(); c.arc(0, S * .42, S * .055, 0, 7); c.fillStyle = TINTA; c.fill(); }
      });
      if (j.melhor > 1) rodado(x, y, l, () => { const n = Math.ceil(j.melhor / 2), r = S * .06; for (let i = 0; i < n; i++) { c.beginPath(); c.arc((i - (n - 1) / 2) * r * 2.8, S * .62, r, 0, 7); c.fillStyle = j.jogos[l] > i ? TINTA : 'transparent'; c.fill(); c.lineWidth = 2.2 * S / 110; c.strokeStyle = TINTA; c.stroke(); } });
      if (j.medidor) rodado(lim(x, S * .35 + 8, W - S * .35 - 8), y, l, () => { const w = S * .7, h = S * .085, yy = S * (j.melhor > 1 ? .8 : .64), v = j.medidor[l] / 100, cheio = v >= 1, k = .5 + .5 * Math.sin(j.agora * 12);
        c.fillStyle = BRANCO; c.fillRect(-w / 2, yy, w, h); c.fillStyle = cheio ? (k > .5 ? AMARELO : '#ff9a1f') : '#ff9a1f'; c.fillRect(-w / 2, yy, w * v, h); c.lineWidth = 2.2 * S / 110; c.strokeStyle = TINTA; c.strokeRect(-w / 2, yy, w, h);
        if (cheio) { c.font = `${S * .11}px ${FONTE}`; c.fillStyle = TINTA; c.fillText('FOGO', 0, yy + h * 2.1); } });
      const nome = VISUAL[l].nome; if (!nome) continue;
      c.font = `700 ${S * .14}px Rubik,sans-serif`; const w = c.measureText(nome).width, f = Math.min(1, (W * .4) / w), nx = lim(x, w * f / 2 + 10, W - w * f / 2 - 10);
      rodado(nx, y, l, () => { c.scale(f, f); c.fillStyle = TINTA; c.globalAlpha = .75; c.fillText(nome, 0, -S * .46 / f); c.globalAlpha = 1; });
    }
    if (j.rali > 3) { c.font = `${S * .2}px ${FONTE}`; c.fillStyle = SOMBRA; for (const l of face ? [0, 1] : [0]) rodado(cx + (l ? -1 : 1) * S * 1.3, cy + (l ? -1 : 1) * S * .62, l, () => { c.fillText(j.rali, 0, 0); c.font = `600 ${S * .11}px Rubik,sans-serif`; c.fillText('trocas', 0, S * .17); c.font = `${S * .2}px ${FONTE}`; }); }
  }
  function itens(j) {
    const k = .5 + .5 * Math.sin(j.agora * 7);
    for (const it of j.itens || []) {
      if (it.pego) continue; const q = pr(it.x, it.y), r = S * (.13 + k * .02), cor = { fogo: '#ff9a1f', dourado: AMARELO, turbo: '#22d3ee' }[it.tipo];
      c.fillStyle = cor; c.globalAlpha = .35; c.beginPath(); c.ellipse(q[0], q[1], r * 1.9, r * 1.2, 0, 0, 7); c.fill(); c.globalAlpha = 1;
      c.beginPath(); c.ellipse(q[0], q[1], r * 1.9, r * 1.2, 0, 0, 7); c.lineWidth = 2.2 * S / 110; c.strokeStyle = TINTA; c.setLineDash([S * .04, S * .03]); c.stroke(); c.setLineDash([]);
      c.save(); c.translate(q[0], q[1] - S * .06 - k * S * .03); c.fillStyle = cor; c.strokeStyle = TINTA; c.lineWidth = 2.4 * S / 110; c.lineJoin = 'round'; c.beginPath();
      if (it.tipo === 'fogo') for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      else if (it.tipo === 'turbo') [[.2, -1], [-.45, .1], [0, .1], [-.2, 1], [.45, -.15], [0, -.15]].forEach(([x, y]) => c.lineTo(x * r, y * r));
      else c.arc(0, 0, r * .8, 0, 7);
      c.closePath(); c.fill(); c.stroke(); if (it.tipo === 'dourado') { c.font = `${r * .9}px ${FONTE}`; c.fillStyle = TINTA; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+1', 0, r * .05); }
      c.restore();
    }
  }
  function vento(j) {
    if (!j.vento) return; const d = Math.sign(j.vento) * (vira ? -1 : 1), k = Math.abs(j.vento) / 2.3, t = j.agora;
    c.strokeStyle = BRANCO; c.lineCap = 'round'; c.lineWidth = 3 * S / 110; c.globalAlpha = .55;
    for (let i = 0; i < 9; i++) { const y = cy - S * 2 + (i * 97 % 9) / 9 * S * 3.6, x = ((t * S * 3 * k * d + i * W * .37) % (W + S) + W + S) % (W + S) - S * .5, L = S * (.3 + k * .5); c.beginPath(); c.moveTo(x, y); c.lineTo(x - d * L, y); c.stroke(); }
    c.globalAlpha = 1; const y = cy - S * 1.5, txt = 'VENTO', cx = S * .75; c.font = `${S * .16}px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = S * .05; c.strokeStyle = TINTA; c.lineJoin = 'round';
    c.strokeText(txt, cx, y); c.fillStyle = '#22d3ee'; c.fillText(txt, cx, y);
    const L = S * (.35 + k * .6), x0 = cx - d * L / 2, x1 = cx + d * L / 2, ya = y + S * .2; c.lineWidth = 5 * S / 110; c.strokeStyle = TINTA; c.beginPath(); c.moveTo(x0, ya); c.lineTo(x1, ya); c.lineTo(x1 - d * S * .1, ya - S * .08); c.moveTo(x1, ya); c.lineTo(x1 - d * S * .1, ya + S * .08); c.stroke();
  }
  function balao(j) {
    for (const l of [0, 1]) {
      const f = falas[l]; if (!f) continue; f.t += 1 / 60; if (f.t > f.d) { falas[l] = null; continue; }
      const p = j.p[l], q = pr(p.x, p.y, MESA.chao + 1.9), perto = (l === 1) === vira; c.font = `700 ${S * .14}px Rubik,sans-serif`;
      const w = c.measureText(f.s).width + S * .3, h = S * .3, x = lim(q[0], w / 2 + 6, W - w / 2 - 6), y = perto ? q[1] - S * .25 : Math.max(h / 2 + 50, q[1] - S * .1), e = Math.min(1, f.t / .12);
      c.save(); c.translate(x, y); c.scale(e, e); c.fillStyle = BRANCO; c.strokeStyle = TINTA; c.lineWidth = 3 * S / 110; c.beginPath(); c.roundRect ? c.roundRect(-w / 2, -h / 2, w, h, h / 2) : c.rect(-w / 2, -h / 2, w, h); c.fill(); c.stroke();
      const tx = lim(q[0] - x, -w / 2 + h, w / 2 - h); c.beginPath(); c.moveTo(tx - S * .06, h / 2 - 1); c.lineTo(tx, h / 2 + S * .12); c.lineTo(tx + S * .06, h / 2 - 1); c.fill(); c.stroke(); c.fillRect(tx - S * .05, h / 2 - S * .03, S * .1, S * .04);
      c.fillStyle = TINTA; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.s, 0, 0); c.restore();
    }
  }
  function mesa() {
    const { lx, ly, rede } = MESA, q = (a, b, z) => pr(a, b, z);
    c.fillStyle = SOMBRA; const a = q(-lx, ly, MESA.chao), b = q(lx, -ly, MESA.chao);
    c.fillRect(Math.min(a[0], b[0]) + S * .06, Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    traco(3.4); const s = vira ? -1 : 1;
    for (const x of [-.62, .62]) { c.beginPath(); c.moveTo(...q(x, -ly * s, 0)); c.lineTo(...q(x, -ly * s, MESA.chao)); c.stroke(); }
    poli([q(-lx, -ly), q(lx, -ly), q(lx, ly), q(-lx, ly)], BRANCO);
    const p1 = q(-lx, -ly * s), p2 = q(lx, -ly * s), e = S * .05;
    poli([p1, p2, [p2[0], p2[1] + e], [p1[0], p1[1] + e]], TINTA);
    c.lineWidth = 1.6 * S / 110; c.beginPath(); c.moveTo(...q(0, -ly)); c.lineTo(...q(0, ly)); c.stroke();
  }
  function rede() {
    const { lx, rede: h } = MESA, w = lx + .12; traco(3.4);
    const A = pr(-w, 0), B = pr(w, 0), C = pr(w, 0, h), D = pr(-w, 0, h);
    c.globalAlpha = .82; poli([A, B, C, D], BRANCO, false); c.globalAlpha = 1; poli([A, B, C, D]);
    c.lineWidth = .9 * S / 110; c.beginPath();
    for (let i = 1; i < 18; i++) { const k = i / 18; c.moveTo(mix(A[0], B[0], k), A[1]); c.lineTo(mix(A[0], B[0], k), D[1]); } c.stroke();
  }

  function membro(a, b, comp, dobra) { // joelho/cotovelo por IK, traçado em curva
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, L = comp * S, h = d < L ? Math.sqrt(L * L - d * d) / 2 : 0;
    const k = [(a[0] + b[0]) / 2 - dy / d * h * dobra, (a[1] + b[1]) / 2 + dx / d * h * dobra];
    c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(k[0] + (k[0] - (a[0] + b[0]) / 2) * .6, k[1] + (k[1] - (a[1] + b[1]) / 2) * .6, ...b); c.stroke();
  }
  function boneco(j, l, dt) {
    const p = j.p[l], k = corpos[l], vis = VISUAL[l], f = l ? -1 : 1, piso = MESA.chao, px = p.x, py = p.y;
    const vx = p.vx || 0, vy = p.vy || 0, perto = (l === 1) === vira, sx = vira ? -1 : 1;
    const mergulho = p.mergulho > 0 ? Math.min(1, p.mergulho / .25) : 0, mx = (p.mdir || 0) * mergulho;
    // pés: ficam plantados e dão passadas
    if (!k.pes) k.pes = [-1, 1].map(s => ({ x: px + s * .2, y: py, s, n: 1, de: [0, 0], z: 0 }));
    const anda = Math.hypot(vx, vy);
    for (const q of k.pes) {
      const ax = px + q.s * (.2 + (mergulho ? .28 : 0)) + vx * .07 - mx * .35, ay = py - f * .04 * q.s * f + vy * .05;
      if (q.n >= 1 && Math.hypot(ax - q.x, ay - q.y) > .15 + anda * .04 && k.pes.every(o => o === q || o.n > .45)) { q.n = 0; q.de = [q.x, q.y]; }
      if (q.n < 1) { q.n = Math.min(1, q.n + dt / .1); q.x = mix(q.de[0], ax, q.n); q.y = mix(q.de[1], ay, q.n); q.z = Math.sin(q.n * Math.PI) * .13; if (q.n === 1 && anda > 1.5) poeira(q.x, q.y); } else q.z = 0;
      if (Math.hypot(ax - q.x, ay - q.y) > .9) { q.x = ax; q.y = ay; }
    }
    k.salto = Math.max(0, k.salto - dt); const voo = k.salto > 0 ? Math.sin(Math.PI * (1 - k.salto / .6)) * .55 : 0;
    k.festa = Math.max(0, k.festa - dt); k.triste = Math.max(0, (k.triste || 0) - dt);
    const t = j.agora, resp = Math.sin(t * 5 + l * 2) * .015, fz = k.festa > 0 ? k.festa : 0, ft = vis.festa || 'pulo', w = fz * 11;
    const pulo = !fz ? 0 : ft === 'pulo' ? Math.abs(Math.sin(fz * 9)) * .3 : ft === 'giro' ? Math.abs(Math.sin(fz * 7)) * .12 : ft === 'danca' ? Math.abs(Math.sin(w)) * .06 : 0;
    const afunda = !fz ? 0 : ft === 'joelho' ? .32 : ft === 'forca' ? .08 : 0;
    const carga = p.carga ? Math.min(1, p.carga.t / .34) : 0;
    k.inc = mix(k.inc, lim(vx * .075, -.24, .24) + mx * .5, Math.min(1, dt * 14));
    if (fz && ft === 'danca') k.inc = Math.sin(w) * .2; else if (fz && ft === 'joelho') k.inc = -f * .0;
    const qz = piso + .74 - carga * .13 - mergulho * .28 + resp + pulo + voo - afunda, hx = px + k.inc * .25, hy = py;
    const oz = qz + .5 - mergulho * .2 - (k.triste > 0 ? .1 : 0), ox = hx + k.inc + (k.triste > 0 ? .07 : 0), oy = py + f * (.14 + carga * .05);
    const cz = oz + .25, kx = ox + k.inc * .35 + (k.triste > 0 ? .08 : 0);
    // raquete
    const lad = p.mao || f; let alvo;
    if (k.golpe) {
      const g = k.golpe; g.t += dt; const u = Math.min(1, g.t / .17), e = 1 - (1 - u) ** 3, alto = g.nome === 'mega' ? .8 : g.nome === 'smash' ? .55 : g.g === 'drive' ? .5 : -.15;
      alvo = [mix(g.x + lad * .06, ox - lad * .32, e), mix(g.y, py + f * .5, e), mix(g.z, oz + alto * .6, e)];
      if (g.t > .3) k.golpe = null;
    } else if (fz) alvo = ({
      pulo: [ox + lad * .2, oy, oz + .62 + pulo * .3],
      danca: [ox + lad * .3, oy, oz + .3 + Math.sin(w) * .25],
      giro: [ox + Math.cos(fz * 16) * .34, oy + Math.sin(fz * 16) * .14, oz + .72],
      joelho: [ox + lad * .46, oy, oz + .5],
      forca: [ox + lad * .26, oy, oz + .36],
      provoca: [ox + lad * .12, oy + f * .62, oz + .12 + Math.sin(fz * 14) * .05],
    })[ft] || [ox + lad * .2, oy, oz + .62];
    else if (p.carga) alvo = [ox + lad * (.3 + .34 * carga), py - f * .34 * carga, p.carga.g === 'drive' ? oz - .42 * carga : p.carga.g === 'corte' ? oz + .32 * carga : oz - .05];
    else alvo = [ox + lad * .36, py + f * .3, oz - .24 + resp * 2];
    if (!k.mao) k.mao = alvo; const vel = k.golpe ? 1 : Math.min(1, dt * 16); k.mao = k.mao.map((v, i) => mix(v, alvo[i], vel));
    const [rx, ry, rz] = k.mao;

    // sombra
    const so = pr(px + k.inc * .4, py, piso); c.fillStyle = SOMBRA; c.beginPath(); c.ellipse(so[0], so[1], S * (.34 + mergulho * .2), S * .075, 0, 0, 7); c.fill();
    const Q = pr(hx, hy, qz), O = pr(ox, oy, oz), M = pr(rx, ry, rz), C = pr(kx, oy, cz);
    traco(4.4);
    for (const q of k.pes) { const P = pr(q.x, q.y, piso + q.z + (pulo ? pulo * .7 : 0) + voo * .85); membro(Q, P, .56, -q.s * sx); c.beginPath(); c.moveTo(...P); c.lineTo(P[0] + S * .07 * (Math.sign(vx * sx) || q.s * sx), P[1]); c.stroke(); }
    // rastro da raquete
    k.raq.push({ p: M, t }); while (k.raq.length && t - k.raq[0].t > .09) k.raq.shift();
    const desenhaRaq = () => {
      if (k.golpe && k.raq.length > 2) { c.strokeStyle = TINTA; c.lineWidth = S * .2; const cam = () => { c.beginPath(); k.raq.forEach((r, i) => i ? c.lineTo(...r.p) : c.moveTo(...r.p)); c.stroke(); }; cam(); c.strokeStyle = vis.raquete; c.lineWidth = S * .14; cam(); traco(4.4); }
      raquete(c, M, Math.atan2(M[1] - O[1], M[0] - O[0]), S, vis.raquete, 4 * S / 110, vis.rq); traco(4.4);
    };
    if (perto) { desenhaRaq(); }
    // tronco e braço livre
    c.beginPath(); c.moveTo(...Q); c.quadraticCurveTo((Q[0] + O[0]) / 2 - k.inc * S * .25 * sx, (Q[1] + O[1]) / 2, ...O); c.stroke();
    const livre = fz ? pr(...({
      pulo: [ox - lad * .25, oy, oz + .5], danca: [ox - lad * .3, oy, oz + .3 - Math.sin(w) * .25], giro: [ox - lad * .3, oy, oz + .45],
      joelho: [ox - lad * .46, oy, oz + .5], forca: [ox - lad * .3, oy, oz + .3 + Math.abs(Math.sin(fz * 12)) * .12], provoca: [ox - lad * .2, oy, oz - .28],
    })[ft] || [ox - lad * .25, oy, oz + .5]) : j.fase === 'saque' && j.sacador === l && j.naMao ? pr(j.naMao.x, j.naMao.y, Math.min(j.naMao.z, .28) - .03) : pr(ox - lad * (.3 + .1 * carga) - mx * .3, py + f * .22, oz - .2 + carga * .22);
    membro(O, livre, .56, lad * sx); membro(O, M, .6, -lad * sx);
    // fita da cabeça
    const nu = [C[0] - (vx * sx) * S * .01, C[1]], n = 5;
    if (!k.fita) k.fita = Array.from({ length: n }, () => [...nu]);
    k.fita.forEach((q, i) => { const a = i ? k.fita[i - 1] : nu; q[0] += -vx * sx * dt * 20 + Math.sin(t * 9 + i) * S * .002; q[1] += dt * S * .9; const dx = q[0] - a[0], dy = q[1] - a[1], d = Math.hypot(dx, dy) || 1, m = S * .065; if (d > m) { q[0] = a[0] + dx / d * m; q[1] = a[1] + dy / d * m; } });
    cabeca(c, C, S * .135, vis, lad * sx, k.fita, 4 * S / 110); traco(4.4);
    const hm = humores[l], R0 = S * .135;
    if (hm === 'bravo') { c.strokeStyle = '#ff3b1f'; c.lineWidth = 3 * S / 110; const a = [C[0] + R0 * 1.05, C[1] - R0 * 1.05], u = R0 * .35; c.beginPath(); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { c.moveTo(a[0] + dx * u * .3, a[1] + dy * u * .3); c.quadraticCurveTo(a[0] + (dx + dy) * u, a[1] + (dy - dx) * u, a[0] + dx * u * 1.2 + dy * u * .3, a[1] + dy * u * 1.2 - dx * u * .3); } c.stroke(); traco(4.4); }
    else if (hm === 'nervoso') { const yy = C[1] - R0 * .2 + ((t * 1.6) % 1) * R0 * 1.2; c.fillStyle = '#22d3ee'; c.strokeStyle = TINTA; c.lineWidth = 2 * S / 110; c.beginPath(); c.moveTo(C[0] + R0 * 1.15, yy - R0 * .45); c.quadraticCurveTo(C[0] + R0 * 1.45, yy, C[0] + R0 * 1.15, yy + R0 * .15); c.quadraticCurveTo(C[0] + R0 * .85, yy, C[0] + R0 * 1.15, yy - R0 * .45); c.fill(); c.stroke(); traco(4.4); }
    else if (hm === 'confiante') { c.strokeStyle = AMARELO; c.lineWidth = 3 * S / 110; const a = [C[0] - R0 * 1.3, C[1] - R0 * 1.1], u = R0 * (.3 + .1 * Math.sin(t * 9)); c.beginPath(); c.moveTo(a[0] - u, a[1]); c.lineTo(a[0] + u, a[1]); c.moveTo(a[0], a[1] - u); c.lineTo(a[0], a[1] + u); c.stroke(); traco(4.4); }
    if (!perto) desenhaRaq();
    // barra de força embaixo do jogador
    if (p.carga && !p.oculto) {
      const B = pr(px, py, piso), w = S * .5, h = S * .07, yy = B[1] + S * .13; c.fillStyle = BRANCO; traco(2.6); c.beginPath(); c.rect(B[0] - w / 2, yy, w, h); c.fill();
      c.fillStyle = p.carga.f >= 1 ? AMARELO : CORES[p.carga.g] === BRANCO ? SOMBRA : CORES[p.carga.g]; c.fillRect(B[0] - w / 2, yy, w * p.carga.f, h); c.stroke();
    }
  }
  function chamas(j) {
    if (!j.chamas || j.fase === 'fim') return; const k = .5 + .5 * Math.sin(j.agora * 10);
    c.font = `${S * .15}px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = S * .05; c.strokeStyle = TINTA; c.fillStyle = k > .5 ? '#ff9a1f' : AMARELO;
    for (const l of face ? [0, 1] : [0]) rodado(cx, cy + (l ? -1 : 1) * S * 1.55, l, () => { c.strokeText('EM CHAMAS · PONTO VALE 2', 0, 0); c.fillText('EM CHAMAS · PONTO VALE 2', 0, 0); });
  }
  function avisoSmash(j) {
    if (!j.smash || j.fase !== 'jogo' || !j.b) return;
    const ja = j.smashJa, P = pr(j.b.x, j.b.y, j.b.z), falta = lim(j.smashT, 0, .6), p = j.p[j.smashDe];
    // anel que fecha na bola: quando encosta, é a hora
    c.beginPath(); c.arc(...P, S * (.075 + falta * 1.3), 0, 7); c.lineWidth = (ja ? 9 : 3.5) * S / 110; c.strokeStyle = ja ? AMARELO : BRANCO; c.stroke();
    c.lineWidth = (ja ? 3 : 1.6) * S / 110; c.strokeStyle = TINTA; c.stroke();
    const txt = ja ? 'SOLTA!' : !p.carga ? 'SEGURA O BOTÃO' : p.carga.g !== 'drive' ? 'NÃO PUXE PRA TRÁS' : p.carga.f >= .95 ? 'ESPERA O AMARELO' : 'SEGURANDO...';
    rodado(cx, cy, face ? j.smashDe : 0, () => {
      const f = ja ? Math.min(S * .62, W / 4.2) : Math.min(S * .22, W / (txt.length * .78)); c.rotate(-.06); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `${f}px ${FONTE}`; c.lineJoin = 'round'; c.lineWidth = f * .3; c.strokeStyle = TINTA; c.strokeText(txt, 0, 0); c.fillStyle = ja ? AMARELO : BRANCO; c.fillText(txt, 0, 0);
    });
  }
  function alvoSmash(j) {
    const s = j.smash; if (!s) return; const q = pr(s.x, s.y, MESA.chao), k = .5 + .5 * Math.sin(j.agora * 14);
    c.globalAlpha = j.smashJa ? 1 : .6; c.fillStyle = j.smashJa ? AMARELO : BRANCO; c.beginPath(); c.ellipse(q[0], q[1], S * (.32 + k * .06), S * (.1 + k * .02), 0, 0, 7); c.fill(); c.globalAlpha = 1;
    c.save(); c.setLineDash([S * .06, S * .05]); c.lineWidth = 3.5 * S / 110; c.strokeStyle = TINTA; c.beginPath(); c.ellipse(q[0], q[1], S * (.32 + k * .06), S * (.1 + k * .02), 0, 0, 7); c.stroke(); c.restore();
    c.font = `${S * .13}px ${FONTE}`; c.textAlign = 'center'; c.lineWidth = S * .04; c.strokeStyle = TINTA; c.lineJoin = 'round'; c.strokeText('SMASH', q[0], q[1] + S * .24); c.fillStyle = j.smashJa ? AMARELO : BRANCO; c.fillText('SMASH', q[0], q[1] + S * .24);
  }
  function bola(j) {
    const b = j.b; if (!b) return;
    const so = Math.abs(b.x) < MESA.lx && Math.abs(b.y) < MESA.ly && b.z > -.03, q = pr(b.x, b.y, so ? 0 : MESA.chao);
    c.fillStyle = so ? 'rgba(23,19,31,.28)' : SOMBRA; c.beginPath(); c.ellipse(q[0], q[1], S * .06, S * .03, 0, 0, 7); c.fill();
    if (j.some) { trilha.length = 0; return; }
    const P = pr(b.x, b.y, b.z), t = j.agora;
    if (j.fase === 'jogo') trilha.push({ p: P, t, cor: CORES[j.cor] || BRANCO });
    const fogo = (j.cor === 'mega' || j.cor === 'fogo' || j.chamas) && j.fase === 'jogo', dur = fogo ? .4 : .17;
    if (fogo && !calmo) for (let i = 0; i < 5; i++) parts.push({ tipo: 'brasa', q: [P[0], P[1]], v: [(Math.random() - .5) * S * 1.4, (Math.random() - .8) * S * 1.2], t: 0, d: .35, cor: Math.random() < .5 ? AMARELO : '#ff3b1f' });
    while (trilha.length && t - trilha[0].t > dur) trilha.shift();
    for (const camada of fogo ? [2, 1, 0] : [1, 0]) for (let i = 1; i < trilha.length; i++) {
      const k = 1 - (t - trilha[i].t) / dur, w = S * (fogo ? .32 : .1) * k; c.beginPath(); c.moveTo(...trilha[i - 1].p); c.lineTo(...trilha[i].p); c.lineCap = 'round';
      c.lineWidth = camada === 2 ? w + 4 * S / 110 : camada === 1 ? (fogo ? w : w + 4 * S / 110) : fogo ? w * .45 : w;
      c.strokeStyle = camada === 2 ? TINTA : fogo ? (camada === 1 ? '#ff3b1f' : AMARELO) : camada ? TINTA : trilha[i].cor; c.stroke();
    }
    if (j.guia != null) { const r = S * (.085 + Math.abs(j.guia) * 1.1), ok = Math.abs(j.guia) < .045; c.beginPath(); c.arc(...P, r, 0, 7); c.lineWidth = (ok ? 6 : 2.5) * S / 110; c.strokeStyle = ok ? AMARELO : TINTA; c.stroke(); }
    const rb = S * .058; traco(3.2); c.beginPath(); c.arc(...P, rb, 0, 7); c.fillStyle = '#ffb02e'; c.fill(); c.stroke();
    if (j.fase === 'jogo') { const g = (j.giro || 0) * (vira ? -1 : 1), y = Math.sin(g) * rb * .8; c.save(); c.beginPath(); c.arc(...P, rb, 0, 7); c.clip(); c.lineWidth = 2.4 * S / 110; c.strokeStyle = TINTA; c.beginPath(); c.ellipse(P[0], P[1] + y, rb, rb * .28 * Math.abs(Math.cos(g)) + .5, 0, 0, 7); c.stroke(); c.restore(); }
  }
  function poeira(x, y) { if (calmo) return; for (let i = 0; i < 2; i++) parts.push({ q: pr(x, y, MESA.chao), v: [(Math.random() - .5) * S, -Math.random() * S * .5], t: 0, d: .25, tipo: 'pó' }); }
  function efeitos(dt) {
    for (let i = parts.length; i--;) {
      const a = parts[i]; a.t += dt; if (a.t > a.d) { parts.splice(i, 1); continue; } if (a.t < 0) continue; const k = a.t / a.d; c.globalAlpha = 1;
      if (a.tipo === 'anel') { c.strokeStyle = a.cor || TINTA; c.lineWidth = 3 * (1 - k) * S / 110; c.beginPath(); c.ellipse(a.q[0], a.q[1], S * (.05 + k * .2), S * (.03 + k * .12), 0, 0, 7); c.stroke(); }
      else if (a.tipo === 'rotulo') { const f = S * .15, yy = a.q[1] - k * S * .25; c.globalAlpha = Math.min(1, (1 - k) * 3); c.font = `${f}px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = f * .3; c.strokeStyle = TINTA; c.strokeText(a.s, a.q[0], yy); c.fillStyle = a.cor; c.fillText(a.s, a.q[0], yy); c.globalAlpha = 1; }
      else if (a.tipo === 'brasa') { a.q[0] += a.v[0] * dt; a.q[1] += a.v[1] * dt; a.v[1] -= S * 2 * dt; c.fillStyle = a.cor; c.beginPath(); c.arc(a.q[0], a.q[1], S * .04 * (1 - k), 0, 7); c.fill(); }
      else if (a.tipo === 'onda') { c.strokeStyle = a.cor; c.lineWidth = S * .12 * (1 - k); c.beginPath(); c.arc(a.q[0], a.q[1], S * (.2 + k * 2.6), 0, 7); c.stroke(); }
      else if (a.tipo === 'linhas') { c.strokeStyle = TINTA; c.globalAlpha = 1 - k; c.lineWidth = 3 * S / 110; for (const g of a.g) { const r0 = Math.max(W, H) * (.35 + k * .1); c.beginPath(); c.moveTo(a.q[0] + Math.cos(g) * r0, a.q[1] + Math.sin(g) * r0); c.lineTo(a.q[0] + Math.cos(g) * r0 * 2, a.q[1] + Math.sin(g) * r0 * 2); c.stroke(); } c.globalAlpha = 1; }
      else if (a.tipo === 'racha') { c.strokeStyle = TINTA; c.globalAlpha = Math.min(1, (1 - k) * 2); c.lineWidth = 2.6 * S / 110; c.beginPath(); for (const r of a.r) { c.moveTo(...a.q); let p = a.q; for (const [dx, dy] of r) { p = [p[0] + dx, p[1] + dy]; c.lineTo(...p); } } c.stroke(); c.globalAlpha = 1; }
      else if (a.tipo === 'pó') { a.q[0] += a.v[0] * dt; a.q[1] += a.v[1] * dt; c.fillStyle = BRANCO; c.beginPath(); c.arc(a.q[0], a.q[1], S * .03 * (1 - k), 0, 7); c.fill(); }
      else { c.strokeStyle = a.cor; c.lineWidth = 5 * (1 - k) * S / 110; c.lineCap = 'round'; for (let n = 0; n < a.n; n++) { const g = a.g + n * Math.PI * 2 / a.n, r = S * (.12 + k * .34); c.beginPath(); c.moveTo(a.q[0] + Math.cos(g) * r, a.q[1] + Math.sin(g) * r); c.lineTo(a.q[0] + Math.cos(g) * (r + S * .13 * (1 - k)), a.q[1] + Math.sin(g) * (r + S * .13 * (1 - k))); c.stroke(); } }
    }
    for (let i = textos.length; i--;) {
      const a = textos[i]; a.t += dt; if (a.t > a.d) { textos.splice(i, 1); continue; }
      const e = Math.min(1, a.t / .09), k = mix(1.7, 1, e), some = Math.min(1, (a.d - a.t) / .15);
      for (const l of a.ambos && face ? [0, 1] : [a.lado]) {
        let [x, y] = a.ambos ? [cx, cy + (face ? (l ? -1 : 1) * S * .6 : 0)] : pr(a.x, a.y, -.9);
        x = lim(x, S * .6, W - S * .6); if (!a.ambos) y = ((l === 1) === vira) ? y + S * .2 : pr(a.x, a.y, 1.25)[1];
        rodado(x, y, l, () => { c.globalAlpha = some; c.rotate(a.g); c.scale(k, k); c.textAlign = 'center'; c.textBaseline = 'middle'; const f = Math.min(a.tam * S, W / (a.s.length * .82)); c.font = `${f}px ${FONTE}`; c.lineJoin = 'round'; c.lineWidth = f * .26; c.strokeStyle = TINTA; c.strokeText(a.s, 0, 0); c.fillStyle = a.cor; c.fillText(a.s, 0, 0); });
      }
      c.globalAlpha = 1;
    }
  }
  return {
    pr, medir, limpar() { falas[0] = falas[1] = null; trilha.length = parts.length = textos.length = 0; corpos[0] = novo(); corpos[1] = novo(); }, semTrilha() { trilha.length = 0; },
    vestir(l, v) { VISUAL[l] = { ...v }; },
    retrato(cv, v, tempo) {
      const d = Math.min(devicePixelRatio || 1, 2.5), w = cv.clientWidth || 160, h = cv.clientHeight || 160;
      if (cv.width !== Math.round(w * d)) { cv.width = w * d; cv.height = h * d; }
      const q = cv.getContext('2d'); q.setTransform(d, 0, 0, d, 0, 0); q.clearRect(0, 0, w, h); const s = h / 2.3, lw = 4 * s / 110, x = w / 2, ch = h * .93;
      // a cada 2,4 s: pose parada e depois a comemoração
      const u = tempo ? tempo % 2.4 : 0, fz = u > 1 ? u - 1 : 0, ft = v.festa || 'pulo', wv = fz * 11;
      const hop = !fz ? 0 : ft === 'pulo' ? Math.abs(Math.sin(fz * 9)) * .28 : ft === 'giro' ? Math.abs(Math.sin(fz * 7)) * .1 : ft === 'danca' ? Math.abs(Math.sin(wv)) * .06 : 0;
      const baixa = !fz ? 0 : ft === 'joelho' ? .3 : ft === 'forca' ? .06 : 0, sway = fz && ft === 'danca' ? Math.sin(wv) * .12 : 0;
      const Y = k => ch - (k + hop - baixa) * s, X = k => x + (k + sway) * s;
      const Q = [X(0), Y(.72)], O = [X(-.04 + sway), Y(1.24)], C = [X(-.06 + sway * 1.5), Y(1.5)];
      const M = !fz ? [x + s * .5, ch - s * 1.02] : ({ pulo: [X(.3), Y(1.9)], danca: [X(.35), Y(1.35 + Math.sin(wv) * .25)], giro: [X(Math.cos(fz * 16) * .34), Y(1.98)], joelho: [X(.5), Y(1.6)], forca: [X(.3), Y(1.58)], provoca: [X(.58), Y(1.2)] })[ft];
      const L = !fz ? [x - s * .4, ch - s * .78] : ({ pulo: [X(-.35), Y(1.75)], danca: [X(-.35), Y(1.35 - Math.sin(wv) * .25)], giro: [X(-.32), Y(1.7)], joelho: [X(-.5), Y(1.6)], forca: [X(-.32), Y(1.42 + Math.abs(Math.sin(fz * 12)) * .1)], provoca: [X(-.22), Y(.95)] })[ft];
      const pe = [x - s * (.28 + (ft === 'joelho' && fz ? .12 : 0)), ch - hop * s], pd = [x + s * (.28 + (ft === 'joelho' && fz ? .12 : 0)), ch - hop * s];
      q.fillStyle = SOMBRA; q.beginPath(); q.ellipse(x, ch, s * .4, s * .08, 0, 0, 7); q.fill(); q.strokeStyle = TINTA; q.lineCap = q.lineJoin = 'round'; q.lineWidth = lw * 1.1;
      q.beginPath(); q.moveTo(...pe); q.quadraticCurveTo(pe[0] - s * .06, (pe[1] + Q[1]) / 2 - baixa * s * .2, ...Q); q.quadraticCurveTo(pd[0] + s * .06, (pd[1] + Q[1]) / 2 - baixa * s * .2, ...pd);
      q.moveTo(...pe); q.lineTo(pe[0] - s * .1, pe[1]); q.moveTo(...pd); q.lineTo(pd[0] + s * .1, pd[1]);
      q.moveTo(...Q); q.quadraticCurveTo(X(-.12), (Q[1] + O[1]) / 2, ...O); q.moveTo(...O); q.quadraticCurveTo((O[0] + L[0]) / 2 - s * .12, (O[1] + L[1]) / 2 + s * .12, ...L); q.moveTo(...O); q.quadraticCurveTo((O[0] + M[0]) / 2 + s * .05, (O[1] + M[1]) / 2 - s * .15, ...M); q.stroke();
      raquete(q, M, Math.atan2(M[1] - O[1], M[0] - O[0]), s, v.raquete, lw, v.rq); cabeca(q, C, s * .135, v, 1, [[C[0] - s * .1, C[1] + s * .02], [C[0] - s * .17, C[1] + s * .06], [C[0] - s * .25, C[1] + s * .07], [C[0] - s * .31, C[1] + s * .12]], lw);
    },
    golpe(l, g) { corpos[l].golpe = { ...g, t: 0 }; corpos[l].raq = []; if (g.nome === 'mega') corpos[l].salto = .6; },
    mega(e, l, txt = 'MEGA SMASH!') {
      const q = pr(e.x, e.y, e.z); this.tremer(3.4); zoom = calmo ? 0 : 5; this.piscar('#ffffff', 1);
      parts.push({ tipo: 'onda', q: [...q], t: .12, d: .7, cor: '#ff3b1f' });
      parts.push({ tipo: 'onda', q: [...q], t: 0, d: .5, cor: AMARELO }, { tipo: 'onda', q: [...q], t: -.08, d: .55, cor: TINTA });
      if (!calmo) parts.push({ tipo: 'linhas', q: [W / 2, H / 2], t: 0, d: .6, g: Array.from({ length: 48 }, () => Math.random() * 7) });
      parts.push({ tipo: 'raio', q, t: 0, d: .4, cor: AMARELO, n: 16, g: 0 });
      textos.push({ s: txt, t: 0, d: 1.6, tam: .72, cor: AMARELO, lado: l, ambos: true, g: -.08 });
    },
    fala(l, s, d = 1.9) { falas[l] = { s, t: 0, d }; },
    humor(l, h) { humores[l] = h; },
    rotulo(p, s, cor) { const q = pr(p.x, p.y, (p.z || 0) + .3); parts.push({ tipo: 'rotulo', q: [lim(q[0], S * .9, W - S * .9), q[1]], s, cor: cor || BRANCO, t: 0, d: .75 }); },
    impacto(p) {
      const q = pr(p.x, p.y); this.tremer(2.6); zoom = calmo ? 0 : 3.5; this.piscar('#ff3b1f', .75);
      if (!calmo) for (let i = 0; i < 18; i++) parts.push({ tipo: 'brasa', q: [...q], v: [(Math.random() - .5) * S * 5, -Math.random() * S * 3.5], t: 0, d: .5, cor: i % 2 ? AMARELO : '#ff3b1f' });
      parts.push({ tipo: 'onda', q: [...q], t: 0, d: .4, cor: '#ff3b1f' }, { tipo: 'raio', q: [...q], t: 0, d: .35, cor: AMARELO, n: 12, g: 0 });
      parts.push({ tipo: 'racha', q: [...q], t: 0, d: 1.2, r: Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 7 + Math.random(); return Array.from({ length: 4 }, () => [Math.cos(a + (Math.random() - .5) * .8) * S * .15, Math.sin(a + (Math.random() - .5) * .8) * S * .07]); }), d: 2 });
    },
    emocao(v, longa) { corpos[v].festa = longa ? 9 : 1.1; corpos[1 - v].triste = longa ? 9 : 1.1; },
    quique(p, cor) { parts.push({ tipo: 'anel', q: pr(p.x, p.y), t: 0, d: .35, cor }); },
    estalo(p, cor, n = 8) { parts.push({ tipo: 'raio', q: pr(p.x, p.y, p.z), t: 0, d: .28, cor, n, g: Math.random() * 3 }); },
    texto(s, o) { textos.push({ s, t: 0, d: .7, tam: .24, cor: BRANCO, lado: 0, g: (Math.random() - .5) * .14, ...o }); },
    tremer(k) { if (!calmo) { treme = Math.max(treme, k); zoom = Math.max(zoom, k); } }, piscar(cor, k = .8) { flash = calmo ? k * .3 : k; flashCor = cor; },
    desenhar(j, dt, o) {
      medir(o); c.save(); treme *= Math.exp(-dt * 11); zoom *= Math.exp(-dt * 9); flash = Math.max(0, flash - dt * 2.2);
      const z = 1 + zoom * .025; c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2 + (Math.random() - .5) * treme * 9, -H / 2 + (Math.random() - .5) * treme * 9);
      chao(j); vento(j); alvoSmash(j); const longe = vira ? 0 : 1, by = (j.b?.y ?? 0) * (vira ? -1 : 1), fb = by > Math.abs(j.p[longe].y) - .05;
      if (fb) bola(j); boneco(j, longe, dt); mesa(); itens(j); const atras = !fb && by > 0; if (atras) bola(j); rede();
      const fr = !fb && !atras, tras = by < -Math.abs(j.p[1 - longe].y) + .02; if (fr && !tras) bola(j); boneco(j, 1 - longe, dt); if (fr && tras) bola(j);
      chamas(j); avisoSmash(j); balao(j); efeitos(dt); c.restore();
    },
  };
}

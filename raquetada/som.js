let ac, saida, mudo = false, rb;
export function ligarSom() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); saida = ac.createGain(); saida.gain.value = mudo ? 0 : .8; saida.connect(ac.destination);
  rb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = rb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function silenciar(v) { mudo = v; if (saida) saida.gain.value = v ? 0 : .8; }
function tom(tipo, f0, f1, dur, vol, q = 0) {
  const t = ac.currentTime + q, o = ac.createOscillator(), g = ac.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(saida); o.start(t); o.stop(t + dur);
}
function sopro(f0, f1, dur, vol) {
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = rb; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(saida); s.start(t); s.stop(t + dur);
}
export const som = (nome, k = .5) => {
  if (!ac || ac.state !== 'running') return;
  ({
    toque: () => tom('triangle', 520, 700, .07, .12),
    quique: () => { tom('sine', 1250, 900, .05, .35); tom('triangle', 2400, 1800, .025, .12); },
    bate: () => { tom('triangle', 620 + k * 260, 300, .07, .5); sopro(1800, 700, .05, .3); },
    perfeito: () => { tom('triangle', 980, 380, .09, .6); tom('sine', 1960, 1900, .28, .14); sopro(3200, 900, .1, .5); },
    pronto: () => [0, .07, .14].forEach((q, i) => tom('triangle', [660, 880, 1320][i], [660, 880, 1320][i], .14, .2, q)),
    mega: () => { tom('sine', 220, 30, .7, 1); tom('triangle', 2400, 200, .18, .4); tom('square', 1400, 120, .22, .25); tom('sawtooth', 90, 40, .45, .25); sopro(6000, 300, .4, .9); },
    smash: () => { tom('sine', 240, 60, .2, .9); tom('square', 900, 200, .06, .2); sopro(4000, 500, .18, .7); },
    ar: () => sopro(900, 2600, .16, .3),
    passo: () => sopro(3000, 4200, .06, .1),
    rede: () => { tom('sine', 160, 90, .16, .5); sopro(500, 250, .2, .3); },
    ponto: () => [0, .09, .18].forEach((q, i) => tom('triangle', [520, 660, 880][i], [520, 660, 880][i] * .99, .16, .25, q)),
    perde: () => [0, .12].forEach((q, i) => tom('triangle', [330, 247][i], [320, 235][i], .2, .25, q)),
    fim: () => [0, .12, .24, .42].forEach((q, i) => tom('square', [523, 659, 784, 1047][i], [523, 659, 784, 1047][i] * .995, i > 2 ? .6 : .16, .14, q)),
  })[nome]?.();
};

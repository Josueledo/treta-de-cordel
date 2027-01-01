// Regras do jogo. Não toca na tela: recebe o estado S e uma ação, e muda S.
// Bandeiras (f): t=Provocar  c=Investida  s=Escudo  p=Veneno  l=Sede
// Alvos (g): any=qualquer um, am=qualquer lacaio, em=lacaio inimigo, fm=lacaio aliado
(function (root) {
  const HP = 25, MAXB = 5, MAXH = 8, MAXM = 10;
  const foes = (S, o) => S.p[1 - o].board.map(m => m.u);

  const CARDS = {
    caramelo: { n: 'Vira-lata Caramelo', k: 1, a: 1, h: 1, f: 'c', d: 'Investida.' },
    galinha: { n: 'Galinha Brava', k: 1, a: 1, h: 1, d: 'Último suspiro: deixa um Pintinho 1/1.', dr: (S, o) => summon(S, o, 'pinto') },
    chinelo: { n: 'Chinelo Voador', k: 1, s: 1, g: 'any', d: 'Causa 2 de dano.', e: (S, o, g) => hurt(S, g, 2) },
    saci: { n: 'Saci', k: 2, a: 2, h: 2, g: 'em', d: 'Grito: atordoa um lacaio inimigo.', e: (S, o, g) => stun(S, g) },
    jabuti: { n: 'Jabuti Teimoso', k: 2, a: 1, h: 4, f: 't', d: 'Provocar.' },
    jararaca: { n: 'Jararaca', k: 2, a: 1, h: 2, f: 'p', d: 'Veneno: mata qualquer lacaio que ferir.' },
    tia: { n: 'Tia do Café', k: 2, a: 2, h: 2, d: 'Grito: cura 3 do seu herói.', e: (S, o) => heal(S, 'h' + o, 3) },
    fofoqueira: { n: 'Fofoqueira', k: 2, a: 1, h: 3, d: 'No fim do seu turno, causa 1 no herói inimigo.', et: (S, o) => hurt(S, 'h' + (1 - o), 1) },
    marmita: { n: 'Marmita de Casa', k: 2, s: 1, g: 'fm', d: 'Dá +2/+3 a um lacaio seu.', e: (S, o, g) => buff(S, g, 2, 3) },
    xingao: { n: 'Xingão Bem Dado', k: 2, s: 1, g: 'em', d: 'Um lacaio inimigo perde 3 de ataque e fica atordoado.', e: (S, o, g) => { buff(S, g, -3, 0); stun(S, g); } },
    vaza: { n: 'Vaza Daqui!', k: 2, s: 1, g: 'am', d: 'Devolve um lacaio à mão do dono.', e: (S, o, g) => bounce(S, g) },
    curupira: { n: 'Curupira', k: 3, a: 2, h: 3, d: 'Grito: causa 1 a todos os lacaios inimigos.', e: (S, o) => foes(S, o).forEach(u => hurt(S, u, 1)) },
    boto: { n: 'Boto de Chapéu', k: 3, a: 2, h: 3, d: 'Grito: compra uma carta.', e: (S, o) => draw(S, o) },
    capivara: { n: 'Capivara Zen', k: 3, a: 2, h: 5, f: 't', d: 'Provocar.' },
    mico: { n: 'Mico Ladrão', k: 3, a: 3, h: 2, d: 'Grito: rouba uma carta do baralho inimigo.', e: (S, o) => { const c = S.p[1 - o].deck.pop(); if (c) give(S, o, c); } },
    fofoca: { n: 'Fofoca no Grupo', k: 3, s: 1, d: 'Compra 2 cartas.', e: (S, o) => { draw(S, o); draw(S, o); } },
    onca: { n: 'Onça-Pintada', k: 4, a: 4, h: 2, f: 'c', d: 'Investida.' },
    lobisomem: { n: 'Lobisomem', k: 4, a: 3, h: 4, f: 'l', d: 'Sede: o dano que causa cura seu herói.' },
    tatu: { n: 'Tatu-Bola', k: 4, a: 2, h: 4, f: 'ts', d: 'Provocar. Escudo.' },
    dono: { n: 'Dono do Boteco', k: 4, a: 3, h: 3, d: 'Grito: seus outros lacaios ganham +1/+1.', e: (S, o, g, me) => S.p[o].board.forEach(m => m !== me && buff(S, m.u, 1, 1)) },
    rojao: { n: 'Rojão', k: 4, s: 1, g: 'any', d: 'Causa 5 de dano.', e: (S, o, g) => hurt(S, g, 5) },
    iara: { n: 'Iara', k: 5, a: 3, h: 4, d: 'Grito: atordoa todos os lacaios inimigos.', e: (S, o) => foes(S, o).forEach(u => stun(S, u)) },
    mula: { n: 'Mula sem Cabeça', k: 5, a: 4, h: 3, g: 'any', d: 'Grito: causa 3 de dano.', e: (S, o, g) => hurt(S, g, 3) },
    praga: { n: 'Praga de Vó', k: 5, s: 1, g: 'em', d: 'Destrói um lacaio inimigo.', e: (S, o, g) => { const m = min(S, g); if (m) m.h = 0; } },
    boitata: { n: 'Boitatá', k: 6, a: 5, h: 5, d: 'Grito: causa 2 a todos os lacaios inimigos.', e: (S, o) => foes(S, o).forEach(u => hurt(S, u, 2)) },
    enchente: { n: 'Enchente', k: 6, s: 1, d: 'Causa 4 a todos os lacaios inimigos.', e: (S, o) => foes(S, o).forEach(u => hurt(S, u, 4)) },
    mapinguari: { n: 'Mapinguari', k: 7, a: 7, h: 7, f: 't', d: 'Provocar.' },
    cobra: { n: 'Cobra-Grande', k: 8, a: 7, h: 7, d: 'Último suspiro: deixa duas Jararacas.', dr: (S, o) => { summon(S, o, 'jararaca'); summon(S, o, 'jararaca'); } },
    // fichas: não entram no baralho
    pinto: { n: 'Pintinho', k: 1, a: 1, h: 1, x: 1, d: '' },
    capanga: { n: 'Capanga', k: 1, a: 1, h: 1, x: 1, d: '' },
    cafezinho: { n: 'Cafezinho', k: 0, s: 1, x: 1, d: 'Ganha 1 de fôlego neste turno.', e: (S, o) => { S.p[o].mana = Math.min(MAXM, S.p[o].mana + 1); } },
  };

  const HEROES = [
    { id: 'cida', n: 'Dona Cida', pw: 'Chinelada', d: 'Causa 1 de dano.', g: 'any', e: (S, o, g) => hurt(S, g, 1),
      deck: ['caramelo', 'chinelo', 'saci', 'jararaca', 'fofoqueira', 'curupira', 'mico', 'onca', 'rojao', 'mula', 'boitata', 'boto'] },
    { id: 'tonho', n: 'Seu Tonho', pw: 'Café coado', d: 'Cura 2.', g: 'any', e: (S, o, g) => heal(S, g, 2),
      deck: ['jabuti', 'tia', 'xingao', 'capivara', 'fofoca', 'lobisomem', 'tatu', 'iara', 'praga', 'enchente', 'mapinguari', 'cobra'] },
    { id: 'juca', n: 'Juca Trambique', pw: 'Chama a turma', d: 'Põe um Capanga 1/1 na mesa.', full: 1, e: (S, o) => summon(S, o, 'capanga'),
      deck: ['caramelo', 'galinha', 'marmita', 'vaza', 'saci', 'mico', 'boto', 'dono', 'onca', 'tatu', 'mula', 'boitata'] },
  ];

  const POOL = Object.keys(CARDS).filter(c => !CARDS[c].x);
  const ev = (S, t, o) => { S.ev.push(Object.assign({ n: ++S.en, t }, o)); if (S.ev.length > 26) S.ev.shift(); };
  const min = (S, u) => S.p[0].board.find(m => m.u === u) || S.p[1].board.find(m => m.u === u);
  const has = (m, x) => m.f.includes(x);

  function hurt(S, r, v, src) {
    if (v <= 0 || !r) return;
    if (r[0] === 'h') { S.p[+r[1]].hp -= v; ev(S, 'dmg', { r, v }); }
    else {
      const m = min(S, r); if (!m) return;
      if (has(m, 's')) { m.f = m.f.replace('s', ''); ev(S, 'pop', { r }); return; }
      m.h -= v; if (src && has(src, 'p')) m.h = Math.min(m.h, 0);
      ev(S, 'dmg', { r, v });
    }
    if (src && has(src, 'l')) heal(S, 'h' + src.o, v);
  }
  function heal(S, r, v) {
    const isH = r[0] === 'h', x = isH ? S.p[+r[1]] : min(S, r); if (!x) return;
    const cur = isH ? x.hp : x.h, max = isH ? HP : x.m, d = Math.min(v, max - cur);
    if (d <= 0) return;
    if (isH) x.hp += d; else x.h += d;
    ev(S, 'heal', { r, v: d });
  }
  function buff(S, r, a, h) { const m = min(S, r); if (!m) return; m.a = Math.max(0, m.a + a); m.h += h; m.m += h; ev(S, 'buff', { r, v: (a < 0 ? a : '+' + a) + (h ? '/+' + h : '') }); }
  function stun(S, r) { const m = min(S, r); if (m) { m.st = 1; ev(S, 'stun', { r }); } }
  function bounce(S, r) { const m = min(S, r); if (!m) return; S.p[m.o].board = S.p[m.o].board.filter(x => x !== m); if (!CARDS[m.c].x) give(S, m.o, m.c); }
  function give(S, o, c) { const P = S.p[o]; if (P.hand.length >= MAXH) { ev(S, 'burn', { o, c }); return; } P.hand.push({ u: 'c' + (++S.u), c }); }
  function draw(S, o) { const P = S.p[o], c = P.deck.pop(); if (c) give(S, o, c); else { P.fat++; ev(S, 'fat', { o }); hurt(S, 'h' + o, P.fat); } }
  function summon(S, o, c) {
    const P = S.p[o], C = CARDS[c]; if (P.board.length >= MAXB) return null;
    const m = { u: 'm' + (++S.u), c, o, a: C.a, h: C.h, m: C.h, f: C.f || '', z: 1, x: 0, st: 0 };
    P.board.push(m); ev(S, 'sum', { r: m.u }); return m;
  }
  function sweep(S) {
    for (let g = 0; g < 20; g++) {
      const dead = [];
      for (const P of S.p) { dead.push(...P.board.filter(m => m.h <= 0)); P.board = P.board.filter(m => m.h > 0); }
      if (!dead.length) break;
      dead.forEach(m => { ev(S, 'die', { r: m.u }); const f = CARDS[m.c].dr; if (f) f(S, m.o); });
    }
    const a = S.p[0].hp <= 0, b = S.p[1].hp <= 0;
    if (S.over == null && (a || b)) S.over = a && b ? 2 : a ? 1 : 0;
  }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const okDeck = d => Array.isArray(d) && d.length === 12 && new Set(d).size === 12 && d.every(c => POOL.includes(c));

  function newGame(pl) { // pl: [{name,hero,deck}, ...]
    const S = { id: Math.random().toString(36).slice(2, 8), seq: 1, u: 0, en: 0, ev: [], turn: Math.random() * 2 | 0, tn: 1, over: null,
      p: pl.map(x => { const hero = HEROES[x.hero] ? x.hero : 0, d = okDeck(x.deck) ? x.deck : HEROES[hero].deck;
        return { name: String(x.name || 'Jogador').slice(0, 16), hero, hp: HP, mana: 0, max: 0, hand: [], board: [], deck: shuffle([...d, ...d]), pw: 0, fat: 0 }; }) };
    for (let i = 0; i < 3; i++) { draw(S, 0); draw(S, 1); }
    draw(S, 1 - S.turn); give(S, 1 - S.turn, 'cafezinho');
    start(S); return S;
  }
  function start(S) {
    const P = S.p[S.turn]; P.max = Math.min(MAXM, P.max + 1); P.mana = P.max; P.pw = 0;
    P.board.forEach(m => { m.z = 0; m.x = 0; });
    ev(S, 'turn', { o: S.turn }); draw(S, S.turn); sweep(S);
  }
  function targets(S, o, g) {
    const mine = S.p[o].board.map(m => m.u), his = foes(S, o);
    return g === 'any' ? [...his, 'h' + (1 - o), ...mine, 'h' + o] : g === 'am' ? [...his, ...mine] : g === 'em' ? his : g === 'fm' ? mine : [];
  }
  const canAtk = (S, m) => S.over == null && S.turn === m.o && !m.x && !m.st && m.a > 0 && (!m.z || has(m, 'c'));
  function atkTargets(S, o) { const t = S.p[1 - o].board.filter(m => has(m, 't')); return t.length ? t.map(m => m.u) : [...foes(S, o), 'h' + (1 - o)]; }
  function canPlay(S, o, c) {
    const C = CARDS[c], P = S.p[o];
    if (S.over != null || S.turn !== o || C.k > P.mana) return false;
    return C.s ? !C.g || targets(S, o, C.g).length > 0 : P.board.length < MAXB;
  }
  const canPow = (S, o) => { const P = S.p[o]; return S.over == null && S.turn === o && !P.pw && P.mana >= 2 && !(HEROES[P.hero].full && P.board.length >= MAXB); };

  // Devolve true se a ação valeu.
  function act(S, o, a) {
    if (!a || S.over != null) return false;
    const P = S.p[o];
    if (a.t === 'quit') { S.over = 1 - o; S.quit = 1; S.seq++; return true; }
    if (S.turn !== o) return false;
    if (a.t === 'play') {
      const i = P.hand.findIndex(x => x.u === a.u); if (i < 0) return false;
      const c = P.hand[i].c, C = CARDS[c]; if (!canPlay(S, o, c)) return false;
      const T = C.g ? targets(S, o, C.g) : [];
      if (T.length && !T.includes(a.g)) return false;
      P.hand.splice(i, 1); P.mana -= C.k; ev(S, 'play', { o, c });
      if (C.s) C.e(S, o, a.g);
      else { const m = summon(S, o, c); if (C.e && (!C.g || T.length)) C.e(S, o, a.g, m); }
    } else if (a.t === 'atk') {
      const m = P.board.find(x => x.u === a.u);
      if (!m || !canAtk(S, m) || !atkTargets(S, o).includes(a.g)) return false;
      m.x = 1; ev(S, 'atk', { r: m.u, g: a.g });
      const d = min(S, a.g), back = d ? d.a : 0;
      hurt(S, a.g, m.a, m); if (d) hurt(S, m.u, back, d);
    } else if (a.t === 'pow') {
      const H = HEROES[P.hero]; if (!canPow(S, o)) return false;
      if (H.g && !targets(S, o, H.g).includes(a.g)) return false;
      P.mana -= 2; P.pw = 1; ev(S, 'pow', { o }); H.e(S, o, a.g);
    } else if (a.t === 'end') {
      P.board.slice().forEach(m => { const f = CARDS[m.c].et; if (f) f(S, o); });
      P.board.forEach(m => m.st = 0); sweep(S);
      if (S.over == null) { S.turn = 1 - o; S.tn++; start(S); }
    } else return false;
    sweep(S); S.seq++; return true;
  }

  // O que o jogador "o" pode ver: a mão do outro vira só um número.
  function view(S, o) {
    return { id: S.id, seq: S.seq, turn: S.turn, tn: S.tn, over: S.over, quit: S.quit, ev: S.ev,
      p: S.p.map((P, i) => ({ name: P.name, hero: P.hero, hp: P.hp, mana: P.mana, max: P.max, pw: P.pw, board: P.board, dk: P.deck.length ?? P.dk, nh: P.hand.length, hand: i === o ? P.hand : [] })) };
  }

  // Bot: testa cada jogada possível numa cópia e fica com a que deixa a mesa melhor.
  function legal(S, o) {
    const P = S.p[o], L = [];
    for (const h of P.hand) if (h.c !== 'cafezinho' && canPlay(S, o, h.c)) {
      const C = CARDS[h.c], T = C.g ? targets(S, o, C.g) : [];
      if (T.length) T.forEach(g => L.push({ t: 'play', u: h.u, g })); else L.push({ t: 'play', u: h.u });
    }
    P.board.forEach(m => { if (canAtk(S, m)) atkTargets(S, o).forEach(g => L.push({ t: 'atk', u: m.u, g })); });
    if (canPow(S, o)) { const H = HEROES[P.hero]; if (H.g) targets(S, o, H.g).forEach(g => L.push({ t: 'pow', g })); else L.push({ t: 'pow' }); }
    return L;
  }
  function score(S, o) {
    if (S.over != null) return S.over === o ? 1e6 : S.over === 2 ? -1e4 : -1e6;
    const side = P => P.board.reduce((s, m) => s + 1 + m.a * (m.st ? .7 : 1.2) + m.h + (has(m, 't') ? 1 : 0) + (has(m, 's') ? 1.5 : 0) + (has(m, 'p') ? 2 : 0) + (has(m, 'l') ? 1 : 0) + (CARDS[m.c].et ? 1.5 : 0), 0)
      + P.hp * (P.hp < 10 ? 1.1 : .55) - (P.hp < 10 ? 5.5 : 0) + Math.min(P.hand.length, 7) * 1.6;
    return side(S.p[o]) - side(S.p[1 - o]);
  }
  function bot(S, o) {
    const P = S.p[o], cf = P.hand.find(h => h.c === 'cafezinho');
    if (cf && P.hand.some(h => CARDS[h.c].k === P.mana + 1 && !CARDS[h.c].s)) return { t: 'play', u: cf.u };
    const base = score(S, o); let best = null, bs = base + .15;
    for (const a of legal(S, o)) { const C = JSON.parse(JSON.stringify(S)); if (!act(C, o, a)) continue; const s = score(C, o); if (s > bs) { bs = s; best = a; } }
    return best || { t: 'end' };
  }

  root.E = { HP, MAXB, MAXM, CARDS, HEROES, POOL, newGame, act, view, bot, targets, atkTargets, canAtk, canPlay, canPow, okDeck };
  if (typeof module !== 'undefined') module.exports = root.E;
})(typeof window !== 'undefined' ? window : globalThis);

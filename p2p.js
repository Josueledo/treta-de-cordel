// Online fora do Claude: conexão direta entre os aparelhos (PeerJS/WebRTC).
// Imita o pedaço da "room" que o jogo usa: join, presence, peers, onPeers, leave.
// Quem cria a sala ocupa o nome "treta-cordel-<código>"; quem entra se conecta a ele.
(function () {
  const PRE = 'treta-cordel-v1-';
  const q = new URLSearchParams(location.search).get('ps'); // só para teste local: ?ps=localhost:9000
  const OPT = q ? { host: q.split(':')[0], port: +q.split(':')[1], path: '/', secure: false, debug: 0 } : { debug: 0 };

  function join(name, role) {
    return new Promise((ok, fail) => {
      const id = PRE + name, remote = new Map(), hs = [];
      let mine = {}, peer = null, left = false, done = false, t = 0, tries = 0;
      const snap = () => [{ peer: 'eu', sameTab: true, isMe: true, kind: 'viewer', presence: mine },
        ...[...remote].filter(([, r]) => r.p).map(([k, r]) => ({ peer: k, sameTab: false, isMe: false, kind: 'viewer', presence: r.p }))];
      const fire = () => { clearTimeout(t); t = setTimeout(() => { const ps = snap(); hs.forEach(h => { try { h({ peers: ps }); } catch (e) { console.error(e); } }); }, 10); };
      const sendAll = () => remote.forEach(r => { if (r.c.open) try { r.c.send(mine); } catch {} });
      const room = {
        presence: async p => { mine = { ...mine, ...p }; for (const k in mine) if (mine[k] === null) delete mine[k]; sendAll(); fire(); },
        peers: snap,
        onPeers: (h, err) => { hs.push(h); fire(); room.err = err; return () => hs.splice(hs.indexOf(h), 1); },
        leave: async () => { left = true; hs.length = 0; try { peer && peer.destroy(); } catch {} },
      };
      const finish = () => { if (!done) { done = true; ok(room); } };
      function wire(c) {
        remote.set(c.peer, { c, p: null });
        c.on('open', () => { try { c.send(mine); } catch {} });
        c.on('data', d => { if (d && typeof d === 'object' && !Array.isArray(d)) { const r = remote.get(c.peer); if (r && r.c === c) { r.p = d; fire(); } } });
        const bye = () => { const r = remote.get(c.peer); if (r && r.c === c) { remote.delete(c.peer); fire(); } if (role === 'g' && !left) setTimeout(dial, 2000); };
        c.on('close', bye); c.on('error', bye);
      }
      function dial() { // convidado: liga para a sala (de novo, se cair)
        if (left || !peer || peer.destroyed) return;
        if ([...remote.values()].some(r => r.c.open)) return;
        remote.forEach(r => { try { r.c.close(); } catch {} }); remote.clear();
        const c = peer.connect(id, { reliable: true, serialization: 'json' }); wire(c);
        setTimeout(() => { if (!c.open && !left) { try { c.close(); } catch {} remote.delete(c.peer); dial(); } }, 7000);
      }
      function start() {
        if (left) return;
        peer = role === 'h' ? new Peer(id, OPT) : new Peer(OPT);
        peer.on('open', () => { finish(); if (role === 'g') dial(); });
        peer.on('connection', c => { if (role === 'h') wire(c); });
        peer.on('disconnected', () => { if (!left && !peer.destroyed) setTimeout(() => { try { peer.reconnect(); } catch {} }, 1500); });
        peer.on('error', e => {
          const k = e && e.type;
          if (k === 'peer-unavailable') return setTimeout(dial, 2500); // a sala ainda não abriu
          if (k === 'unavailable-id' && role === 'h' && ++tries < 12) { peer.destroy(); return setTimeout(start, 2500); } // o nome ainda está preso de antes
          if (k === 'unavailable-id') { peer.destroy(); if (!done) { done = true; fail(new Error('ocupado')); } return; }
          if (!done && ['network', 'server-error', 'socket-error', 'browser-incompatible'].includes(k)) { done = true; fail(e); }
        });
      }
      start();
      setTimeout(() => { if (!done) { done = true; left = true; try { peer.destroy(); } catch {} fail(new Error('tempo')); } }, 30000);
    });
  }
  const lobby = { presence: async () => {}, peers: () => [], onPeers: () => () => {}, join };
  window.P2P = { ready: () => window.Peer ? Promise.resolve(lobby) : Promise.reject(new Error('sem peerjs')) };
})();

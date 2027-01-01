// Conexão direta entre os dois aparelhos (WebRTC via PeerJS). Quem cria a sala ocupa o nome dela.
const PRE = 'raquetada-v1-';
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const ps = local && new URLSearchParams(location.search).get('ps');
const OPT = ps ? { host: ps.split(':')[0], port: +ps.split(':')[1], path: '/' } : {};

export function abrirSala({ codigo, dono, eu, aoReceber, aoStatus, aoErro }) {
  let peer, con = null, fim = false, visto = 0, tentativas = 0, parceiro = null, discando = 0;
  const vivo = () => !!con && con.open;
  const enviar = m => { if (vivo()) try { con.send({ ...m, pid: eu }); } catch {} };
  const caiu = c => { if (c && c !== con) return; const tinha = con; con = null; try { tinha && tinha.close(); } catch {} if (!fim) { aoStatus(false); if (!dono) agendar(1500); } };
  const agendar = ms => { clearTimeout(discando); discando = setTimeout(discar, ms); };

  function ligar(c) {
    c.on('data', m => {
      if (fim || !m || typeof m !== 'object') return;
      if (c !== con) {
        if (!dono || typeof m.pid !== 'string') return;
        // a sala é de dois: só troca de conexão se for o mesmo rival voltando
        if (parceiro && m.pid !== parceiro) { try { c.send({ t: 'cheia' }); } catch {} return setTimeout(() => c.close(), 400); }
        const velha = con; con = c; parceiro = m.pid; try { velha && velha.close(); } catch {}
        visto = Date.now(); aoStatus(true);
      }
      visto = Date.now();
      if (m.t === 'cheia') { fechar(); return aoErro('cheia'); }
      aoReceber(m);
    });
    c.on('open', () => { if (!dono && c === con) { visto = Date.now(); enviar({ t: 'oi' }); aoStatus(true); } });
    c.on('close', () => caiu(c)); c.on('error', () => caiu(c));
  }
  function discar() {
    if (fim || dono || vivo() || !peer) return;
    if (peer.destroyed) return iniciar();
    if (peer.disconnected) { try { peer.reconnect(); } catch {} return agendar(2000); }
    const c = con = peer.connect(PRE + codigo, { reliable: true, serialization: 'json' });
    if (!c) { con = null; return agendar(2000); }
    ligar(c);
    clearTimeout(discando);
    discando = setTimeout(() => { if (c === con && !c.open) caiu(c); }, 9000);
  }
  function iniciar() {
    if (fim) return;
    const p = peer = dono ? new Peer(PRE + codigo, OPT) : new Peer(OPT);
    p.on('open', () => { tentativas = 0; aoStatus(vivo(), true); discar(); });
    p.on('connection', c => dono ? ligar(c) : c.close());
    p.on('disconnected', () => setTimeout(() => { if (!fim && p === peer && !p.destroyed && p.disconnected) try { p.reconnect(); } catch {} }, 1500));
    p.on('error', e => {
      if (fim || p !== peer) return;
      if (e.type === 'peer-unavailable') { con = null; aoErro('procurando'); return agendar(2500); }
      if (e.type === 'browser-incompatible') return aoErro('navegador');
      if (vivo()) return;
      if (['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        if (++tentativas > 3) aoErro('rede');
        p.destroy(); setTimeout(() => { if (p === peer) iniciar(); }, 2500);
      }
    });
  }
  const pulso = setInterval(() => {
    enviar({ t: 'pulso' });
    if (vivo() && Date.now() - visto > 14000) caiu(con);
  }, 3000);
  const acordar = () => {
    if (document.hidden || fim) return;
    visto = Date.now(); // o relógio parou com a aba escondida
    if (peer.destroyed) iniciar(); else if (peer.disconnected) try { peer.reconnect(); } catch {}
    if (!vivo()) discar(); else enviar({ t: 'pulso' });
  };
  document.addEventListener('visibilitychange', acordar);
  function fechar() {
    if (fim) return; fim = true;
    clearInterval(pulso); clearTimeout(discando); document.removeEventListener('visibilitychange', acordar);
    setTimeout(() => { try { peer.destroy(); } catch {} }, 200);
  }
  iniciar();
  return { enviar, fechar, vivo };
}

// Browser-to-browser game rooms over PeerJS (WebRTC data channels).
// The host's browser is the hub: every guest sends its state to the host,
// and the host sends everyone the full list of players' states.
// Exposes window.TDNet.join(code, asHost) -> room {presence, onPeers, leave}.
(() => {
  const PREFIX = "trivia-duel-v1-";
  const opts = () => Object.assign({ debug: 0 }, window.TD_PEER_OPTS || {});
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function makeRoom() {
    const handlers = [];
    let list = [];
    return {
      handlers,
      set(l) { list = l; const snap = { peers: list }; setTimeout(() => handlers.forEach((h) => h(snap)), 0); },
      api: (extra) => Object.assign({
        onPeers(h) { handlers.push(h); setTimeout(() => h({ peers: list }), 0); return () => {}; },
        peers: () => list,
      }, extra),
    };
  }

  function host(code) {
    return new Promise((resolve, reject) => {
      const peer = new Peer(PREFIX + code, opts());
      const r = makeRoom();
      const guests = new Map(); // peerId -> {conn, presence}
      let mine = {};
      let done = false;
      const changed = () => {
        const all = [{ peer: peer.id, presence: mine }, ...[...guests].map(([id, g]) => ({ peer: id, presence: g.presence }))];
        r.set(all.map((p) => Object.freeze({ ...p, isMe: p.peer === peer.id, sameTab: p.peer === peer.id })));
        const msg = { t: "peers", list: clone(all) };
        for (const g of guests.values()) if (g.conn.open) try { g.conn.send(msg); } catch (e) {}
      };
      peer.on("connection", (conn) => {
        conn.on("open", () => { guests.set(conn.peer, { conn, presence: {} }); changed(); });
        conn.on("data", (d) => {
          const g = guests.get(conn.peer);
          if (g && d && d.t === "p" && d.p && typeof d.p === "object") { g.presence = d.p; changed(); }
        });
        const gone = () => { if (guests.delete(conn.peer)) changed(); };
        conn.on("close", gone);
        conn.on("error", gone);
      });
      peer.on("open", () => {
        done = true;
        resolve(r.api({
          presence(p) { mine = { ...mine, ...p }; for (const k in p) if (p[k] === null) delete mine[k]; changed(); return Promise.resolve(); },
          leave() { try { peer.destroy(); } catch (e) {} return Promise.resolve(); },
        }));
      });
      peer.on("disconnected", () => { try { peer.reconnect(); } catch (e) {} });
      peer.on("error", (e) => { if (!done) { try { peer.destroy(); } catch (x) {} reject(e); } });
    });
  }

  function guest(code) {
    return new Promise((resolve, reject) => {
      const peer = new Peer(opts());
      const r = makeRoom();
      let mine = {}, conn = null, done = false, closed = false;
      const fail = (e) => { if (!done) { done = true; try { peer.destroy(); } catch (x) {} reject(e); } };
      const timer = setTimeout(() => fail(new Error("timeout")), 12000);
      const connect = () => {
        conn = peer.connect(PREFIX + code, { reliable: true });
        conn.on("open", () => {
          conn.send({ t: "p", p: mine });
          if (!done) { done = true; clearTimeout(timer); resolve(api); }
        });
        conn.on("data", (d) => {
          if (!d || d.t !== "peers" || !Array.isArray(d.list)) return;
          r.set(d.list.map((p) => Object.freeze({ peer: p.peer, presence: p.presence || {}, isMe: p.peer === peer.id, sameTab: p.peer === peer.id })));
        });
        conn.on("close", () => {
          r.set([{ peer: peer.id, presence: mine, isMe: true, sameTab: true }]);
          if (!closed) setTimeout(() => { if (!closed && !peer.destroyed) connect(); }, 2000); // try to reach the host again
        });
      };
      const api = r.api({
        presence(p) {
          mine = { ...mine, ...p }; for (const k in p) if (p[k] === null) delete mine[k];
          if (conn && conn.open) try { conn.send({ t: "p", p: mine }); } catch (e) {}
          return Promise.resolve();
        },
        leave() { closed = true; try { peer.destroy(); } catch (e) {} return Promise.resolve(); },
      });
      peer.on("open", connect);
      peer.on("disconnected", () => { try { peer.reconnect(); } catch (e) {} });
      peer.on("error", (e) => { if (e && e.type === "peer-unavailable") fail(e); else if (!done) fail(e); });
    });
  }

  window.TDNet = { join: (code, asHost) => (asHost ? host(code) : guest(code)), ready: () => typeof Peer === "function" };
})();

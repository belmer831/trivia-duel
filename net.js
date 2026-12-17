// Online game rooms. The host's browser is the hub: guests send it their state,
// and it sends everyone the full list of players' states.
// Two ways to connect, used side by side:
//  1. Direct browser-to-browser (PeerJS / WebRTC). Fast, but some networks
//     (hotel Wi-Fi, some offices) block it.
//  2. A relay through public MQTT brokers over secure WebSockets. Works on
//     almost any network. Game data is not secret, so a public relay is fine.
// A guest tries both at once and keeps whichever reaches the host first.
// Exposes window.TDNet.join(code, asHost) -> room {presence, onPeers, peers, leave}.
(() => {
  const PREFIX = "trivia-duel-v1-";
  const BROKERS = (window.TD_BROKERS || [
    "wss://mqtt.eclipseprojects.io:443/mqtt",
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker.hivemq.com:8884/mqtt",
  ]);
  const peerOpts = () => Object.assign({ debug: 0 }, window.TD_PEER_OPTS || {});
  const hasPeer = () => typeof Peer === "function";
  const hasMqtt = () => typeof mqtt === "object" && typeof mqtt.connect === "function";
  const topic = (code, dir) => `trivia-duel-v1/${code}/${dir}`;
  const rid = () => Math.random().toString(36).slice(2, 12);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const merge = (mine, p) => { const m = { ...mine, ...p }; for (const k in p) if (p[k] === null) delete m[k]; return m; };
  const mq = (url) => mqtt.connect(url, { clientId: "td-" + rid(), clean: true, connectTimeout: 8000, reconnectPeriod: 3000, keepalive: 30 });

  function makeRoom(extra) {
    const handlers = [];
    let list = [];
    return {
      set(l) { list = l; const snap = { peers: list }; setTimeout(() => handlers.forEach((h) => h(snap)), 0); },
      api: Object.assign({
        onPeers(h) { handlers.push(h); setTimeout(() => h({ peers: list }), 0); return () => {}; },
        peers: () => list,
      }, extra),
    };
  }

  // ---------------- host ----------------
  function host(code) {
    return new Promise((resolve, reject) => {
      const me = "h-" + rid();
      const guests = new Map(); // id -> {presence, last, send|null (null = MQTT broadcast)}
      const clients = [];
      let mine = {}, peer = null, opened = 0, failed = 0, done = false, closed = false;
      const total = (hasPeer() ? 1 : 0) + (hasMqtt() ? BROKERS.length : 0);
      const room = makeRoom({
        presence(p) { mine = merge(mine, p); changed(); return Promise.resolve(); },
        leave() {
          closed = true; clearInterval(beat);
          try { peer && peer.destroy(); } catch (e) {}
          for (const c of clients) try { c.end(true); } catch (e) {}
          return Promise.resolve();
        },
      });
      const listMsg = () => ({ t: "peers", host: me, list: clone([{ peer: me, presence: mine }, ...[...guests].map(([id, g]) => ({ peer: id, presence: g.presence }))]) });
      const broadcast = () => {
        const msg = listMsg(), s = JSON.stringify(msg);
        for (const g of guests.values()) if (g.send) g.send(msg);
        for (const c of clients) if (c.connected) c.publish(topic(code, "down"), s);
      };
      const changed = () => {
        room.set([{ peer: me, presence: mine }, ...[...guests].map(([id, g]) => ({ peer: id, presence: g.presence }))]
          .map((p) => Object.freeze({ ...p, isMe: p.peer === me, sameTab: p.peer === me })));
        broadcast();
      };
      const up = () => { opened++; if (!done) { done = true; resolve(room.api); } };
      const down = (e) => { failed++; if (!done && failed >= total) { done = true; reject(e || new Error("offline")); } };
      if (!total) return reject(new Error("no transport"));

      // relay guests are dropped when they go quiet; everyone gets a heartbeat
      const beat = setInterval(() => {
        let gone = false;
        for (const [id, g] of guests) if (!g.send && Date.now() - g.last > 12000) { guests.delete(id); gone = true; }
        if (gone) changed(); else broadcast();
      }, 3000);

      if (hasPeer()) {
        peer = new Peer(PREFIX + code, peerOpts());
        peer.on("open", up);
        peer.on("connection", (conn) => {
          const id = "p-" + conn.peer;
          conn.on("open", () => { guests.set(id, { presence: {}, last: Date.now(), send: (m) => { if (conn.open) try { conn.send(m); } catch (e) {} } }); changed(); });
          conn.on("data", (d) => { const g = guests.get(id); if (g && d && d.t === "p" && d.p && typeof d.p === "object") { g.presence = d.p; g.last = Date.now(); changed(); } });
          const gone = () => { if (guests.delete(id)) changed(); };
          conn.on("close", gone); conn.on("error", gone);
        });
        peer.on("disconnected", () => { if (!closed) try { peer.reconnect(); } catch (e) {} });
        let peerFailed = false;
        peer.on("error", (e) => { if (!peerFailed && !peer.open) { peerFailed = true; down(e); } });
      }
      if (hasMqtt()) for (const url of BROKERS) {
        const c = mq(url); clients.push(c);
        let ok = false, bad = false;
        const giveUp = setTimeout(() => { if (!ok && !bad) { bad = true; down(); } }, 9000);
        c.on("connect", () => {
          c.subscribe(topic(code, "up"));
          if (!ok) { ok = true; clearTimeout(giveUp); up(); }
          broadcast();
        });
        c.on("message", (_t, buf) => {
          let d; try { d = JSON.parse(String(buf)); } catch (e) { return; }
          if (!d || typeof d.from !== "string" || d.from.length > 40) return;
          const id = "m-" + d.from;
          if (d.t === "bye") { if (guests.delete(id)) changed(); return; }
          if (d.t !== "p" || !d.p || typeof d.p !== "object") return;
          const g = guests.get(id);
          if (g) { g.last = Date.now(); if (JSON.stringify(g.presence) !== JSON.stringify(d.p)) { g.presence = d.p; changed(); } }
          else { guests.set(id, { presence: d.p, last: Date.now(), send: null }); changed(); }
        });
      }
    });
  }

  // ---------------- guest ----------------
  function guest(code) {
    return new Promise((resolve, reject) => {
      const room = makeRoom({});
      let mine = {}, winner = null, done = false, closed = false, hostSeen = 0;
      const routes = []; // {name, send(presence), close(), myId}
      const fail = (e) => { if (!done) { done = true; for (const r of routes) r.close(); reject(e); } };
      const timer = setTimeout(() => fail(new Error("timeout")), 15000);
      const got = (route, d) => {
        if (closed || !d || d.t !== "peers" || !Array.isArray(d.list)) return;
        if (!winner) {
          winner = route;
          for (const r of routes) if (r !== route) r.close();
          clearTimeout(timer);
          if (!done) { done = true; resolve(room.api); }
        }
        if (route !== winner) return;
        hostSeen = Date.now();
        room.set(d.list.map((p) => Object.freeze({ peer: p.peer, presence: p.presence || {}, isMe: p.peer === route.myId, sameTab: p.peer === route.myId })));
      };
      const alone = () => room.set([{ peer: winner ? winner.myId : "me", presence: mine, isMe: true, sameTab: true }]);
      const watch = setInterval(() => { if (winner && hostSeen && Date.now() - hostSeen > 12000) { hostSeen = 0; alone(); } }, 2000);

      Object.assign(room.api, {
        presence(p) { mine = merge(mine, p); for (const r of (winner ? [winner] : routes)) r.send(mine); return Promise.resolve(); },
        leave() { closed = true; clearInterval(watch); for (const r of routes) { r.bye && r.bye(); r.close(); } return Promise.resolve(); },
      });

      if (hasMqtt()) for (const url of BROKERS) {
        const myId = "m-" + rid(), from = myId.slice(2);
        const c = mq(url);
        const send = (p) => { if (c.connected) c.publish(topic(code, "up"), JSON.stringify({ t: "p", from, p })); };
        const beat = setInterval(() => send(mine), 3000);
        const r = {
          name: url, myId, send,
          bye: () => { if (c.connected) c.publish(topic(code, "up"), JSON.stringify({ t: "bye", from })); },
          close: () => { clearInterval(beat); r.bye(); setTimeout(() => { try { c.end(true); } catch (e) {} }, 300); },
        };
        routes.push(r);
        c.on("connect", () => { c.subscribe(topic(code, "down")); send(mine); });
        c.on("message", (_t, buf) => { let d; try { d = JSON.parse(String(buf)); } catch (e) { return; } got(r, d); });
      }
      if (hasPeer()) {
        const peer = new Peer(peerOpts());
        let conn = null;
        const r = {
          name: "direct", myId: null,
          send: (p) => { if (conn && conn.open) try { conn.send({ t: "p", p }); } catch (e) {} },
          close: () => { try { peer.destroy(); } catch (e) {} },
        };
        routes.push(r);
        const connect = () => {
          conn = peer.connect(PREFIX + code, { reliable: true });
          conn.on("open", () => conn.send({ t: "p", p: mine }));
          conn.on("data", (d) => got(r, d));
          conn.on("close", () => {
            if (winner !== r || closed) return;
            alone();
            setTimeout(() => { if (!closed && !peer.destroyed) connect(); }, 2000);
          });
        };
        peer.on("open", (id) => { r.myId = "p-" + id; connect(); });
        peer.on("disconnected", () => { if (!closed && !peer.destroyed) try { peer.reconnect(); } catch (e) {} });
        peer.on("error", () => {});
      }
      if (!routes.length) fail(new Error("no transport"));
    });
  }

  window.TDNet = { join: (code, asHost) => (asHost ? host(code) : guest(code)), ready: () => hasPeer() || hasMqtt() };
})();

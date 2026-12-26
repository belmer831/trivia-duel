// Online game rooms. The host's browser is the hub: guests send it their state,
// and it sends everyone the full list of players' states.
//
// Built for bad mobile networks. Every message goes over every path at once:
//  - a direct browser-to-browser link (PeerJS / WebRTC), when the networks allow it
//  - a relay through several public MQTT brokers over secure WebSockets
// Each side keeps resending its full current state on a short heartbeat, and the
// receiver keeps only the newest copy (by sequence number), so a slow or dropped
// path, or a relay outage, costs at most one heartbeat instead of losing data.
// Exposes window.TDNet.join(code, asHost) -> room {presence, onPeers, peers, connected, leave}.
(() => {
  const PREFIX = "trivia-duel-night2-";
  const BROKERS = (window.TD_BROKERS || [
    "wss://mqtt.eclipseprojects.io:443/mqtt",
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker.hivemq.com:8884/mqtt",
  ]);
  const HEARTBEAT = 1200, GUEST_GONE = 45000, HOST_GONE = 15000;
  const peerOpts = () => Object.assign({ debug: 0 }, window.TD_PEER_OPTS || {});
  const hasPeer = () => typeof Peer === "function";
  const hasMqtt = () => typeof mqtt === "object" && typeof mqtt.connect === "function";
  const topic = (code, dir) => `trivia-duel-night2/${code}/${dir}`;
  const rid = () => Math.random().toString(36).slice(2, 12);
  const merge = (mine, p) => { const m = { ...mine, ...p }; for (const k in p) if (p[k] === null) delete m[k]; return m; };
  const mq = (url) => mqtt.connect(url, { clientId: "td-" + rid(), clean: true, connectTimeout: 8000, reconnectPeriod: 2000, keepalive: 20 });
  const parse = (buf) => { try { return JSON.parse(String(buf)); } catch (e) { return null; } };

  function makeRoom(extra) {
    const handlers = [];
    let list = [], queued = false, departures = [];
    return {
      set(l, departure) {
        // Peer updates coalesce. Keep every deliberate exit until the host sees it.
        if (departure) departures.push(departure);
        list = l;
        if (queued) return; queued = true;
        setTimeout(() => { queued = false; const snap = { peers: list, departures }; departures = []; handlers.forEach((h) => h(snap)); }, 0);
      },
      api: Object.assign({
        onPeers(h) { handlers.push(h); setTimeout(() => h({ peers: list }), 0); return () => {}; },
        peers: () => list,
      }, extra),
    };
  }

  // ---------------- host ----------------
  function host(code) {
    return new Promise((resolve, reject) => {
      const me = "h" + rid();
      const closedPeers = new Set(); // Late copies from another route cannot resurrect a closed transport.
      const guests = new Map(); // guest net id -> {presence, v, last}
      const conns = new Set();  // open PeerJS data connections
      const clients = [];
      let mine = {}, seq = 0, peer = null, failed = 0, done = false, closed = false, sendT = null, lastSend = 0;
      const total = (hasPeer() ? 1 : 0) + (hasMqtt() ? BROKERS.length : 0);
      if (!total) return reject(new Error("no transport"));
      const list = () => [{ peer: me, presence: mine }, ...[...guests].map(([id, g]) => ({ peer: id, presence: g.presence }))];
      const room = makeRoom({
        presence(p) { mine = merge(mine, p); sendSoon(); return Promise.resolve(); },
        connected: () => clients.some((c) => c.connected) || conns.size > 0,
        leave() {
          closed = true; clearInterval(beat); clearTimeout(sendT);
          try { peer && peer.destroy(); } catch (e) {}
          for (const c of clients) try { c.end(true); } catch (e) {}
          return Promise.resolve();
        },
      });
      const send = () => {
        lastSend = Date.now(); seq++;
        const msg = { t: "peers", host: me, seq, list: [{peer:me,presence:mine}] }, s = JSON.stringify(msg);
        for (const c of conns) if (c.open) try { c.send(msg); } catch (e) {}
        for (const c of clients) if (c.connected) c.publish(topic(code, "down"), s);
      };
      const sendSoon = () => { // at most ~8 sends a second
        if (closed || sendT) return;
        sendT = setTimeout(() => { sendT = null; send(); }, Math.max(0, 120 - (Date.now() - lastSend)));
      };
      const changed = (departure) => {
        room.set(list().map((p) => Object.freeze({ ...p, isMe: p.peer === me, sameTab: p.peer === me })), departure);
        sendSoon();
      };
      const fromGuest = (d) => {
        if (closed || !d || typeof d.from !== "string" || d.from.length > 40) return;
        if (closedPeers.has(d.from)) return;
        if (d.t === "bye") {
          const last = guests.get(d.from)?.presence;
          if (!guests.delete(d.from)) return;
          closedPeers.add(d.from);
          const quit = d.quit && last?.want && last.nightId === d.quit.nightId
            ? { pid: last.pid, nightId: last.nightId, gid: d.quit.gid } : null;
          changed(quit);
          return;
        }
        if (d.t !== "p" || !d.p || typeof d.p !== "object") return;
        const v = +d.v || 0, g = guests.get(d.from);
        if (!g) { guests.set(d.from, { presence: d.p, v, last: Date.now() }); changed(); return; }
        g.last = Date.now();
        if (v > g.v) { g.v = v; g.presence = d.p; changed(); }
      };
      const up = () => { if (!done) { done = true; resolve(room.api); } };
      const down = (e) => { failed++; if (!done && failed >= total) { done = true; room.api.leave(); reject(e || new Error("offline")); } };

      const beat = setInterval(() => {
        let gone = false;
        for (const [id, g] of guests) if (Date.now() - g.last > GUEST_GONE) { guests.delete(id); gone = true; }
        if (gone) changed(); else send();
      }, HEARTBEAT);

      if (hasPeer()) {
        peer = new Peer(PREFIX + code, peerOpts());
        peer.on("open", up);
        peer.on("connection", (conn) => {
          conn.on("open", () => { conns.add(conn); send(); });
          conn.on("data", fromGuest);
          const gone = () => conns.delete(conn);
          conn.on("close", gone); conn.on("error", gone);
        });
        peer.on("disconnected", () => { if (!closed) try { peer.reconnect(); } catch (e) {} });
        let peerFailed = false;
        peer.on("error", (e) => { if (!peerFailed && !peer.open) { peerFailed = true; down(e); } });
      }
      if (hasMqtt()) for (const url of BROKERS) {
        const c = mq(url); clients.push(c);
        let ok = false, bad = false;
        const giveUp = setTimeout(() => { if (!ok && !bad) { bad = true; down(); } }, 20000);
        c.on("connect", () => {
          c.subscribe(topic(code, "up"));
          if (!ok) { ok = true; clearTimeout(giveUp); up(); }
          send();
        });
        c.on("message", (_t, buf) => fromGuest(parse(buf)));
      }
    });
  }

  // ---------------- guest ----------------
  function guest(code) {
    return new Promise((resolve, reject) => {
      const me = "g" + rid();
      let mine = {}, v = 0, done = false, closed = false, lastSeq = -1, hostId = null, hostSeen = 0;
      const routes = [];
      const room = makeRoom({
        presence(p) { mine = merge(mine, p); v++; sendAll(); return Promise.resolve(); },
        connected: () => Date.now() - hostSeen < HOST_GONE,
        leave(quit) {
          if (closed) return Promise.resolve();
          closed = true; clearInterval(beat);
          // A plain bye (reload, tab close or handoff) keeps the seat resumable.
          const bye = { t: "bye", from: me, quit };
          for (const r of routes) {
            r.send(bye);
            if (quit) setTimeout(() => r.send(bye), 140);
            setTimeout(() => r.close(), 300);
          }
          return Promise.resolve();
        },
      });
      const sendAll = () => { if(closed)return; const m = { t: "p", from: me, v, p: mine }; for (const r of routes) r.send(m); };
      const fail = (e) => { if (!done) { done = true; closed = true; clearInterval(beat); for (const r of routes) r.close(); reject(e); } };
      const timer = setTimeout(() => fail(new Error("timeout")), 45000);
      const got = (d) => {
        if (closed || !d || d.t !== "peers" || !Array.isArray(d.list) || typeof d.host !== "string") return;
        if (d.host !== hostId) { hostId = d.host; lastSeq = -1; } // host restarted: accept its new numbering
        if (!(d.seq > lastSeq)) return; // an older copy from a slower path
        lastSeq = d.seq; hostSeen = Date.now();
        if (!done) { done = true; clearTimeout(timer); resolve(room.api); }
        room.set(d.list.map((p) => Object.freeze({ peer: p.peer, presence: p.presence || {}, isMe: p.peer === me, sameTab: p.peer === me })));
      };
      const beat = setInterval(() => {
        sendAll();
        if (hostSeen && Date.now() - hostSeen > HOST_GONE) { hostSeen = 0; room.set([{ peer: me, presence: mine, isMe: true, sameTab: true }]); }
      }, HEARTBEAT);

      if (hasMqtt()) for (const url of BROKERS) {
        const c = mq(url);
        routes.push({
          send: (m) => { if (c.connected) c.publish(topic(code, "up"), JSON.stringify(m)); },
          close: () => { try { c.end(true); } catch (e) {} },
        });
        c.on("connect", () => { c.subscribe(topic(code, "down")); c.publish(topic(code, "up"), JSON.stringify({ t: "p", from: me, v, p: mine })); });
        c.on("message", (_t, buf) => got(parse(buf)));
      }
      if (hasPeer()) {
        const peer = new Peer(peerOpts());
        let conn = null,retry;
        const reconnect=()=>{clearTimeout(retry);if(!closed)retry=setTimeout(connect,2500)};
        routes.push({
          send: (m) => { if (conn && conn.open) try { conn.send(m); } catch (e) {} },
          close: () => { try { peer.destroy(); } catch (e) {} },
        });
        const connect = () => {
          if (closed || peer.destroyed) return;
          conn = peer.connect(PREFIX + code, { reliable: true });
          conn.on("open", () => conn.send({ t: "p", from: me, v, p: mine }));
          conn.on("data", got);
          conn.on("close", () => { reconnect(); });
          conn.on("error", () => {});
        };
        peer.on("open", connect);
        peer.on("disconnected", () => { if (!closed && !peer.destroyed) try { peer.reconnect(); } catch (e) {} });
        peer.on("error", () => {if(!conn?.open)reconnect()});
      }
      if (!routes.length) fail(new Error("no transport"));
    });
  }

  window.TDNet = { join: (code, asHost) => (asHost ? host(code) : guest(code)), ready: () => hasPeer() || hasMqtt() };
})();

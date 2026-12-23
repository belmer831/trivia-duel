// Shared leaderboard with no accounts or server of our own.
// Every finished game is saved on this device and published as a retained
// message on public MQTT brokers, so any phone that opens the page gets the
// full list. Devices merge what they hold with what the broker holds and
// republish the union, so a broker that forgets its copy is refilled by the
// next player who opens the page.
// Exposes window.TDLB = {games(), add(game), onChange(fn), sync()}.
(() => {
  const TOPIC = "trivia-duel-v1/lb/k8q3v7m2x9p4w1";
  const BROKERS = (window.TD_BROKERS || [
    "wss://mqtt.eclipseprojects.io:443/mqtt",
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker.hivemq.com:8884/mqtt",
  ]);
  const KEY = "td.games", MAX = 400;
  const listeners = [];
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 16);
  const num = (n) => (Number.isFinite(+n) ? Math.max(0, Math.min(1e6, Math.round(+n))) : 0);

  function valid(g) {
    if (!g || typeof g.id !== "string" || g.id.length > 40 || !Array.isArray(g.players) || !g.players.length || g.players.length > 4) return null;
    const mode = ["solo", "duel", "local", "word", "color", "csolo", "link", "lsolo"].includes(g.mode) ? g.mode : "duel";
    const players = g.players.map((p) => ({ name: clean(p && p.name) || "Player", score: num(p && p.score), ...(p && Number.isFinite(p.won) ? { won: Math.min(20, num(p.won)) } : {}) }));
    return { id: g.id, at: Number.isFinite(+g.at) && +g.at > 0 && +g.at < 4e12 ? Math.round(+g.at) : 0, mode, len: String(g.len || "").replace(/[^0-9x]/g, "").slice(0, 12), players };
  }
  // Rounds won decide a trivia game. Games saved before that rule, or relayed by an older page, lack them.
  const hasWon = (g) => !!g && Array.isArray(g.players) && g.players.some((p) => p && Number.isFinite(p.won));
  let games = [];
  try { games = (JSON.parse(localStorage.getItem(KEY)) || []).map(valid).filter(Boolean); } catch (e) {}

  function merge(list) {
    const have = new Map(games.map((g) => [g.id, g]));
    let added = 0;
    for (const raw of list || []) { const g = valid(raw); if (g && (!have.has(g.id) || (hasWon(g) && !hasWon(have.get(g.id))))) { have.set(g.id, g); added++; } }
    if (added) {
      games = [...have.values()].sort((a, b) => b.at - a.at).slice(0, MAX);
      try { localStorage.setItem(KEY, JSON.stringify(games)); } catch (e) {}
      listeners.forEach((f) => { try { f(games); } catch (e) {} });
    }
    return added;
  }

  const clients = [];
  let pubT = null;
  function publishSoon() {
    clearTimeout(pubT);
    pubT = setTimeout(() => {
      const s = JSON.stringify({ v: 1, games });
      for (const c of clients) if (c.connected) c.publish(TOPIC, s, { retain: true, qos: 1 });
    }, 1500);
  }
  function sync() {
    if (clients.length || typeof mqtt !== "object") return;
    for (const url of BROKERS) {
      const c = mqtt.connect(url, { clientId: "tdlb-" + Math.random().toString(36).slice(2, 10), clean: true, connectTimeout: 8000, reconnectPeriod: 5000 });
      clients.push(c);
      let got = false;
      c.on("connect", () => {
        c.subscribe(TOPIC, { qos: 1 });
        // if this broker holds nothing for us, give it our copy
        setTimeout(() => { if (!got && games.length) publishSoon(); }, 4000);
      });
      c.on("message", (_t, buf) => {
        got = true;
        let d; try { d = JSON.parse(String(buf)); } catch (e) { return; }
        if (!d || !Array.isArray(d.games)) return;
        merge(d.games);
        const theirs = new Map(d.games.map((g) => [g && g.id, g]));
        if (games.some((g) => !theirs.has(g.id) || (hasWon(g) && !hasWon(theirs.get(g.id))))) publishSoon(); // they're missing some of ours
      });
    }
  }

  window.TDLB = {
    games: () => games,
    add(g) { if (merge([g])) publishSoon(); sync(); },
    onChange(f) { listeners.push(f); },
    sync,
  };
})();

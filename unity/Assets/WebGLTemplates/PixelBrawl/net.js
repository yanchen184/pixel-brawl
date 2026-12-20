// Online 1v1 through the pixel-brawl relay (/api/relay/*, forwarded to the pixel-brawl Worker).
// The relay sends one frame per tick ({t:"f", k:[seat0, seat1], ai}); frames are queued in window.__pbNet.frames
// and the Unity Director runs them in order (PixelBrawl.jslib PB_Net*). Login uses the game.yanchen.app lobby SDK.
(function () {
  var FLUSH_MS = 33;
  var MAX_INPUTS_PER_MESSAGE = 16;
  var PING_MS = 2000;
  var RECONNECT_MS = 1000;
  var CLOSE_REPLACED = 4000;
  var CLOSE_REJECTED = 4003;
  var DEFAULT_DELAY = 3;

  var params = new URLSearchParams(location.search);
  var delay = clampInt(params.get("delay"), 0, 10, DEFAULT_DELAY);

  var sdk = null, gameId = "";
  var ws = null, code = "", leaving = false, reconnectTimer = 0;
  var seq = 1, pending = [], nextFrame = 0;

  var net = {
    frames: [],
    seat: -1,
    room: null,
    user: null,
    desyncs: 0,
    rtt: -1,
    status: "idle",
    delay: delay,
    input: function (k) { pending.push(k & 63); },
    hash: function (n, h) { sendMsg({ t: "hash", n: n, h: h }); },
    over: function (n, w) { if (w === 0 || w === 1) sendMsg({ t: "over", n: n, w: w }); },
  };
  window.__pbNet = net;

  function clampInt(text, lo, hi, fallback) {
    var n = parseInt(text, 10);
    return isNaN(n) ? fallback : Math.max(lo, Math.min(hi, n));
  }

  function emit() { window.dispatchEvent(new CustomEvent("pb-net", { detail: net })); }

  function setStatus(s) { net.status = s; emit(); }

  function sendMsg(msg) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }

  function flush() {
    if (!ws || ws.readyState !== WebSocket.OPEN || pending.length === 0) return;
    while (pending.length > 0) {
      var k = pending.splice(0, MAX_INPUTS_PER_MESSAGE);
      ws.send(JSON.stringify({ t: "in", s: seq, k: k }));
      seq += k.length;
    }
  }
  setInterval(flush, FLUSH_MS);
  setInterval(function () { sendMsg({ t: "ping", c: performance.now() }); }, PING_MS);

  function unity(method, arg) {
    if (window.unityInstance) window.unityInstance.SendMessage("Director", method, arg);
  }

  function startMatch(seed, chars) {
    unity("StartOnline", [net.seat, chars[0], chars[1], seed >>> 0, delay].join(","));
  }

  function pack(k0, k1, ai) { return (k0 & 255) | ((k1 & 255) << 8) | ((ai & 3) << 16); }

  function onGo(m) {
    net.frames.length = 0;
    nextFrame = 0;
    pending = [];
    startMatch(m.seed, m.chars);
    emit();
  }

  function onSync(m) {
    var bin = atob(m.log);
    net.frames.length = 0;
    for (var i = 0; i + 2 < bin.length; i += 3) net.frames.push(pack(bin.charCodeAt(i), bin.charCodeAt(i + 1), bin.charCodeAt(i + 2)));
    nextFrame = net.frames.length;
    pending = [];
    startMatch(m.seed, m.chars);
    emit();
  }

  function onFrame(m) {
    if (m.n < nextFrame) return;
    nextFrame = m.n + 1;
    net.frames.push(pack(m.k[0], m.k[1], m.ai));
  }

  function onMessage(e) {
    var m;
    try { m = JSON.parse(e.data); } catch (err) { return; }
    switch (m.t) {
      case "f": onFrame(m); return;
      case "welcome": net.seat = m.seat; net.room = m.room; net.error = ""; setStatus("room"); return;
      case "room": net.room = m.room; emit(); return;
      case "go": onGo(m); return;
      case "sync": onSync(m); return;
      case "desync": net.desyncs = m.count; emit(); return;
      case "pong": net.rtt = Math.round(performance.now() - m.c); return;
      case "error": net.error = m.message; emit(); return;
    }
  }

  async function ticket() {
    var t = await sdk.ticket(gameId);
    if (!t || typeof t.ticket !== "string" || !t.ticket) throw new Error("取不到登入票證");
    return t.ticket;
  }

  async function connect(roomCode) {
    code = roomCode;
    leaving = false;
    clearTimeout(reconnectTimer);
    var t;
    try {
      t = await ticket();
    } catch (err) {
      net.error = err.message;
      scheduleReconnect();
      return;
    }
    var proto = location.protocol === "https:" ? "wss:" : "ws:";
    var socket = new WebSocket(proto + "//" + location.host + "/api/relay/rooms/" + encodeURIComponent(code) + "/ws");
    ws = socket;
    seq = 1;
    pending = [];
    setStatus("connecting");
    socket.onopen = function () { socket.send(JSON.stringify({ t: "hello", ticket: t })); };
    socket.onmessage = onMessage;
    socket.onclose = function (e) {
      if (ws !== socket) return;
      ws = null;
      if (leaving) return;
      if (e.code === CLOSE_REPLACED || e.code === CLOSE_REJECTED) {
        net.error = e.reason || "無法加入房間";
        setStatus("closed");
        return;
      }
      scheduleReconnect();
    };
  }

  function scheduleReconnect() {
    setStatus("reconnecting");
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(function () { if (!leaving) connect(code); }, RECONNECT_MS);
  }

  function setRoomInUrl(roomCode) {
    var url = new URL(location.href);
    if (roomCode) url.searchParams.set("room", roomCode); else url.searchParams.delete("room");
    history.replaceState(null, "", url);
  }

  net.login = function () { location.href = sdk.loginUrl(location.href); };

  net.createRoom = async function () {
    net.error = "";
    setStatus("creating");
    var res = await fetch("/api/relay/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ticket: await ticket() }),
    });
    var body = await res.json().catch(function () { return {}; });
    if (!res.ok || typeof body.code !== "string") {
      net.error = typeof body.error === "string" ? body.error : "建立房間失敗";
      setStatus("ready");
      return;
    }
    setRoomInUrl(body.code);
    connect(body.code);
  };

  net.join = function (roomCode) {
    var c = String(roomCode || "").trim().toUpperCase();
    if (!/^[0-9A-HJKMNP-TV-Z]{10}$/.test(c)) { net.error = "房號是 10 碼英數字"; emit(); return; }
    net.error = "";
    setRoomInUrl(c);
    connect(c);
  };

  net.pick = function (charId) { sendMsg({ t: "pick", charId: charId }); };
  net.start = function () { sendMsg({ t: "start" }); };
  net.rematch = function () { sendMsg({ t: "rematch" }); };

  net.leave = function () {
    leaving = true;
    clearTimeout(reconnectTimer);
    if (ws) ws.close(1000, "leave");
    ws = null;
    net.room = null;
    net.seat = -1;
    net.frames.length = 0;
    setRoomInUrl("");
    unity("BackToMenu", "");
    setStatus("ready");
  };

  // Test hook: closes the socket without leaving, so the client reconnects as it would after a network drop.
  net.dropConnection = function () { if (ws) ws.close(); };

  net.init = async function () {
    setStatus("loading");
    try {
      var res = await fetch("/api/relay/config", { cache: "no-store" });
      if (!res.ok) throw new Error("連不上遊戲伺服器");
      var config = await res.json();
      gameId = config.gameId;
      sdk = await import(new URL(config.lobbyOrigin).origin + "/sdk/yc-game-auth.js");
      var session = await sdk.session();
      net.user = session && session.user ? { id: session.user.id, name: session.user.name } : null;
    } catch (err) {
      net.error = err.message || "連線失敗";
      setStatus("offline");
      return;
    }
    if (!net.user) { setStatus("login"); return; }
    setStatus("ready");
    var roomCode = params.get("room");
    if (roomCode) net.join(roomCode);
  };
})();

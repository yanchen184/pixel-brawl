// HTML overlay for the Unity build: menu, online room, HUD, result screen and touch controls.
// Unity publishes window.__pb every frame (PixelBrawl.jslib); the page calls Director methods via SendMessage.
// Online state lives in window.__pbNet (net.js).
(function () {
  var NAMES = { bram: "岩拳 布拉姆", suzu: "風鈴 小鈴" };
  var RUN_DEADZONE = 0.2;
  var STICK_RADIUS = 48;
  var touchMode = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  var pick = { p1: "bram", p2: "suzu", diff: "normal" };
  var onlineOpen = false;
  var net = window.__pbNet;
  var $ = function (id) { return document.getElementById(id); };

  window.__pbTouch = { axis: 0, jumpHeld: false, jumpPresses: 0, attackPresses: 0 };

  function send(method, arg) {
    if (!window.unityInstance) return;
    window.unityInstance.SendMessage("Director", method, arg === undefined ? "" : arg);
    var canvas = $("unity-canvas");
    if (canvas) canvas.focus();
  }

  function show(id, on) { $(id).classList.toggle("hidden", !on); }

  function bindChoices(group, onPick) {
    var buttons = document.querySelectorAll('[data-group="' + group + '"]');
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        buttons.forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        onPick(b.dataset.value);
      });
    });
  }

  function setBar(el, hp, max) {
    var pct = max > 0 ? Math.max(0, hp) / max : 0;
    el.style.width = (pct * 100).toFixed(1) + "%";
    el.classList.toggle("low", pct < 0.3);
  }

  function seatName(i) {
    var seat = net.room && net.room.seats[i];
    if (!seat) return "";
    return seat.connected || seat.ai ? seat.name : seat.name + "（斷線）";
  }

  function fighterLabels(s) {
    var c1 = NAMES[s.p[0].id] || s.p[0].id, c2 = NAMES[s.p[1].id] || s.p[1].id;
    if (s.seat < 0) return ["你　" + c1, c2 + "　電腦" + (s.difficulty === "easy" ? "・簡單" : "・普通")];
    var mine = function (i) { return s.seat === i ? "你　" : ""; };
    return [mine(0) + c1 + "・" + seatName(0), c2 + "・" + seatName(1) + (s.seat === 1 ? "　你" : "")];
  }

  // The opponent's seat is played by the server-side AI after a takeover.
  function opponentAi(s, i) {
    var seat = net.room && net.room.seats[i];
    return s.seat >= 0 && s.seat !== i && !!seat && !!seat.ai;
  }

  function resultTitle(s) {
    var me = s.seat < 0 ? 0 : s.seat;
    return s.winner === me ? "你贏了！" : "你輸了";
  }

  function render(s) {
    var inMatch = s.phase !== "menu";
    var online = s.seat >= 0;
    show("menu", !inMatch && !onlineOpen && !!window.unityInstance);
    show("online", !inMatch && onlineOpen);
    show("hud", inMatch);
    show("touch", inMatch && touchMode && s.phase !== "over");
    show("keys", inMatch && !touchMode && s.phase !== "over");
    show("result", s.phase === "over");
    if (!inMatch) { show("banner", false); return; }

    var labels = fighterLabels(s);
    $("name-1").textContent = labels[0];
    $("name-2").textContent = labels[1];
    show("ai-1", opponentAi(s, 0));
    show("ai-2", opponentAi(s, 1));
    setBar($("hp-1"), s.p[0].hp, s.p[0].maxHp);
    setBar($("hp-2"), s.p[1].hp, s.p[1].maxHp);
    $("timer").textContent = Math.floor(s.fightTicks / 60) + " 秒";
    show("net-info", online);
    if (online) $("net-info").textContent = "延遲 " + (net.rtt < 0 ? "—" : net.rtt + " ms") + "・不同步 " + net.desyncs;

    var banner = "";
    if (s.phase === "countdown") banner = String(s.countdown);
    else if (s.phase === "fight" && s.fightTicks < 50) banner = "開打！";
    else if (s.phase === "ko") banner = "K.O.";
    else if (online && net.status === "reconnecting") banner = "重新連線中…";
    $("banner").textContent = banner;
    show("banner", banner !== "");

    if (s.phase === "over") {
      $("result-title").textContent = resultTitle(s);
      var settled = !online || (net.room && net.room.phase === "result");
      $("again").disabled = !settled;
      $("again").textContent = settled ? "再來一場" : "等待結算…";
      $("change").textContent = online ? "離開房間" : "換角色";
    }
  }

  var STATUS_TEXT = {
    idle: "", loading: "連線中…", offline: "連不上伺服器", login: "線上對戰要先登入遊戲大廳帳號",
    ready: "建立房間，或輸入朋友給的房號", creating: "建立房間中…", connecting: "進入房間中…",
    room: "", reconnecting: "連線中斷，重新連線中…", closed: "已離開房間",
  };

  function renderOnline() {
    var st = net.status;
    var room = net.room;
    var inRoom = !!room && (st === "room" || st === "reconnecting");
    var text = STATUS_TEXT[st] || "";
    if (net.user && (st === "ready" || st === "room")) text = (text ? text + "・" : "") + "已登入：" + net.user.name;
    if (net.error) text = net.error;
    $("online-status").textContent = text;
    show("online-login", st === "login");
    show("online-entry", st === "ready" || st === "closed");
    show("online-room", inRoom);
    if (!inRoom) return;

    $("online-room-code").textContent = room.code;
    var seats = $("online-seats");
    seats.textContent = "";
    for (var i = 0; i < 2; i++) {
      var li = document.createElement("li");
      var seat = room.seats[i];
      li.textContent = (i === 0 ? "房主　" : "挑戰者　") + (seat ? seatName(i) + "・" + NAMES[seat.charId] : "等待加入…") + (i === net.seat ? "（你）" : "");
      seats.appendChild(li);
    }
    var mine = room.seats[net.seat];
    document.querySelectorAll('[data-group="net"]').forEach(function (b) {
      b.setAttribute("aria-pressed", mine && b.dataset.value === mine.charId ? "true" : "false");
    });
    var host = net.seat === 0;
    var ready = !!room.seats[1] && room.seats[1].connected;
    $("online-start").disabled = !host || !ready || room.phase !== "lobby";
    $("online-start").textContent = !host ? "等待房主開始" : ready ? "開始對戰" : "等待對手加入";
  }

  function setupTouch() {
    var t = window.__pbTouch;
    var zone = $("stick-zone"), stick = $("stick"), knob = $("knob");
    var stickId = null, originX = 0, originY = 0;

    // At rest the stick sits at the bottom-left corner (ui.css #stick); a touch moves it under the finger.
    function release() {
      stickId = null;
      t.axis = 0;
      stick.style.left = ""; stick.style.top = "";
      stick.classList.remove("active");
      knob.style.transform = "";
    }

    zone.addEventListener("pointerdown", function (e) {
      if (stickId !== null) return;
      stickId = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      originX = e.clientX; originY = e.clientY;
      var box = zone.getBoundingClientRect();
      stick.style.left = (originX - box.left) + "px"; stick.style.top = (originY - box.top) + "px";
      stick.classList.add("active");
      knob.style.transform = "";
      e.preventDefault();
    });
    zone.addEventListener("pointermove", function (e) {
      if (e.pointerId !== stickId) return;
      var dx = e.clientX - originX, dy = e.clientY - originY;
      var len = Math.hypot(dx, dy), k = len > STICK_RADIUS ? STICK_RADIUS / len : 1;
      knob.style.transform = "translate(" + dx * k + "px," + dy * k + "px)";
      var axis = Math.max(-1, Math.min(1, dx / STICK_RADIUS));
      t.axis = Math.abs(axis) < RUN_DEADZONE ? 0 : axis;
      e.preventDefault();
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (type) {
      zone.addEventListener(type, function (e) { if (e.pointerId === stickId) release(); });
    });

    function button(id, onDown, onUp) {
      var el = $(id), active = {};
      el.addEventListener("pointerdown", function (e) {
        active[e.pointerId] = true;
        el.setPointerCapture(e.pointerId);
        el.classList.add("down");
        onDown();
        e.preventDefault();
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (type) {
        el.addEventListener(type, function (e) {
          if (!active[e.pointerId]) return;
          delete active[e.pointerId];
          if (Object.keys(active).length === 0) { el.classList.remove("down"); onUp(); }
        });
      });
    }
    button("btn-attack", function () { t.attackPresses++; }, function () {});
    button("btn-jump", function () { t.jumpPresses++; t.jumpHeld = true; }, function () { t.jumpHeld = false; });
    release();
  }

  function rerender() { render(window.__pb || { phase: "menu", seat: -1 }); }

  bindChoices("p1", function (v) { pick.p1 = v; });
  bindChoices("p2", function (v) { pick.p2 = v; });
  bindChoices("diff", function (v) { pick.diff = v; });
  bindChoices("net", function (v) { net.pick(v); });
  $("start").addEventListener("click", function () { send("StartMatch", pick.p1 + "," + pick.p2 + "," + pick.diff); });
  $("again").addEventListener("click", function () {
    if (window.__pb && window.__pb.seat >= 0) net.rematch(); else send("Rematch");
  });
  $("change").addEventListener("click", function () {
    if (window.__pb && window.__pb.seat >= 0) { onlineOpen = true; net.leave(); } else send("BackToMenu");
  });
  $("online-open").addEventListener("click", function () { onlineOpen = true; rerender(); renderOnline(); });
  $("online-back").addEventListener("click", function () {
    if (net.room) net.leave();
    onlineOpen = false;
    rerender();
  });
  $("online-login").addEventListener("click", function () { net.login(); });
  $("online-create").addEventListener("click", function () { net.createRoom(); });
  $("online-join").addEventListener("click", function () { net.join($("online-code").value); });
  $("online-start").addEventListener("click", function () { net.start(); });
  $("online-copy").addEventListener("click", function () {
    if (navigator.clipboard) navigator.clipboard.writeText(location.href);
  });
  $("menu-hint").textContent = touchMode
    ? "左下搖桿移動・右下按鈕跳與攻擊"
    : "← → 或 A D 移動・K／空白 跳・J 攻擊";
  setupTouch();
  window.addEventListener("pb-state", function (e) { render(e.detail); });
  window.addEventListener("pb-net", function () { renderOnline(); });
  window.__pbReady = function () {
    var params = new URLSearchParams(location.search);
    onlineOpen = params.has("room") || params.has("online");
    rerender();
    renderOnline();
    if (onlineOpen) net.init();
    else $("online-open").addEventListener("click", function () { if (net.status === "idle") net.init(); }, { once: true });
  };
})();

// HTML overlay for the Unity build: menu, HUD, result screen and touch controls.
// Unity publishes window.__pb every frame (PixelBrawl.jslib); the page calls Director methods via SendMessage.
(function () {
  var NAMES = { bram: "岩拳 布拉姆", suzu: "風鈴 小鈴" };
  var RUN_DEADZONE = 0.2;
  var STICK_RADIUS = 48;
  var touchMode = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  var pick = { p1: "bram", p2: "suzu", diff: "normal" };
  var $ = function (id) { return document.getElementById(id); };

  window.__pbTouch = { axis: 0, jumpHeld: false, jumpPresses: 0, attackPresses: 0 };

  function send(method, arg) {
    if (!window.unityInstance) return;
    window.unityInstance.SendMessage("Director", method, arg === undefined ? "" : arg);
    var canvas = $("unity-canvas");
    if (canvas) canvas.focus();
  }

  function show(id, on) { $(id).classList.toggle("hidden", !on); }

  function bindChoices(group, key) {
    var buttons = document.querySelectorAll('[data-group="' + group + '"]');
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        pick[key] = b.dataset.value;
        buttons.forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
      });
    });
  }

  function start() {
    send("StartMatch", pick.p1 + "," + pick.p2 + "," + pick.diff);
  }

  function setBar(el, hp, max) {
    var pct = max > 0 ? Math.max(0, hp) / max : 0;
    el.style.width = (pct * 100).toFixed(1) + "%";
    el.classList.toggle("low", pct < 0.3);
  }

  function render(s) {
    var inMatch = s.phase !== "menu";
    show("menu", !inMatch && !!window.unityInstance);
    show("hud", inMatch);
    show("touch", inMatch && touchMode && s.phase !== "over");
    show("keys", inMatch && !touchMode && s.phase !== "over");
    show("result", s.phase === "over");
    if (!inMatch) { show("banner", false); return; }

    $("name-1").textContent = "你　" + (NAMES[s.p[0].id] || s.p[0].id);
    $("name-2").textContent = (NAMES[s.p[1].id] || s.p[1].id) + "　電腦" + (s.difficulty === "easy" ? "・簡單" : "・普通");
    setBar($("hp-1"), s.p[0].hp, s.p[0].maxHp);
    setBar($("hp-2"), s.p[1].hp, s.p[1].maxHp);
    $("timer").textContent = Math.floor(s.fightTicks / 60) + " 秒";

    var banner = "";
    if (s.phase === "countdown") banner = String(s.countdown);
    else if (s.phase === "fight" && s.fightTicks < 50) banner = "開打！";
    else if (s.phase === "ko") banner = "K.O.";
    $("banner").textContent = banner;
    show("banner", banner !== "");

    if (s.phase === "over") $("result-title").textContent = s.winner === 0 ? "你贏了！" : "你輸了";
  }

  function setupTouch() {
    var t = window.__pbTouch;
    var zone = $("stick-zone"), stick = $("stick"), knob = $("knob");
    var stickId = null, originX = 0, originY = 0;

    function release() {
      stickId = null;
      t.axis = 0;
      stick.classList.add("hidden");
    }

    zone.addEventListener("pointerdown", function (e) {
      if (stickId !== null) return;
      stickId = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      originX = e.clientX; originY = e.clientY;
      stick.style.left = originX + "px"; stick.style.top = originY + "px";
      knob.style.transform = "";
      stick.classList.remove("hidden");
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

  bindChoices("p1", "p1");
  bindChoices("p2", "p2");
  bindChoices("diff", "diff");
  $("start").addEventListener("click", start);
  $("again").addEventListener("click", function () { send("Rematch"); });
  $("change").addEventListener("click", function () { send("BackToMenu"); });
  $("menu-hint").textContent = touchMode
    ? "左半邊拖曳移動・右下按鈕跳與攻擊"
    : "← → 或 A D 移動・K／空白 跳・J 攻擊";
  setupTouch();
  window.addEventListener("pb-state", function (e) { render(e.detail); });
  window.__pbReady = function () { render(window.__pb || { phase: "menu" }); };
})();

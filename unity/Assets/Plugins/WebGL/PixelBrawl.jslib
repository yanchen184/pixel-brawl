mergeInto(LibraryManager.library, {
  PB_Publish: function (jsonPtr) {
    var state = JSON.parse(UTF8ToString(jsonPtr));
    window.__pb = state;
    window.dispatchEvent(new CustomEvent('pb-state', { detail: state }));
  },

  PB_Emit: function (namePtr, jsonPtr) {
    var detail = JSON.parse(UTF8ToString(jsonPtr));
    window.dispatchEvent(new CustomEvent('pb-' + UTF8ToString(namePtr), { detail: detail }));
  },

  PB_TouchAxis: function () {
    var t = window.__pbTouch;
    return t ? t.axis : 0;
  },

  PB_TouchJumpHeld: function () {
    var t = window.__pbTouch;
    return t && t.jumpHeld ? 1 : 0;
  },

  PB_TakeJumpPresses: function () {
    var t = window.__pbTouch;
    if (!t) return 0;
    var n = t.jumpPresses;
    t.jumpPresses = 0;
    return n;
  },

  PB_TakeAttackPresses: function () {
    var t = window.__pbTouch;
    if (!t) return 0;
    var n = t.attackPresses;
    t.attackPresses = 0;
    return n;
  },

  // window.__pbNet is set up by the page's net.js: frames holds packed relay frames not yet run.
  PB_NetFrameCount: function () {
    var n = window.__pbNet;
    return n ? n.frames.length : 0;
  },

  PB_NetFrame: function (index) {
    var n = window.__pbNet;
    return n && index < n.frames.length ? n.frames[index] : 0;
  },

  PB_NetDrop: function (count) {
    var n = window.__pbNet;
    if (n) n.frames.splice(0, count);
  },

  PB_NetSendInput: function (keys) {
    var n = window.__pbNet;
    if (n) n.input(keys);
  },

  PB_NetHash: function (tick, hash) {
    var n = window.__pbNet;
    if (n) n.hash(tick, hash >>> 0);
  },

  PB_NetOver: function (tick, winner) {
    var n = window.__pbNet;
    if (n) n.over(tick, winner);
  }
});

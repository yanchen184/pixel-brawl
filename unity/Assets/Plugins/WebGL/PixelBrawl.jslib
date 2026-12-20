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
  }
});

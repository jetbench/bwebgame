/* 입력: 키보드(e.code → 한글 입력 상태에서도 그대로) + pointer(터치·마우스) 하나로.
 * 운전: ↑/W 가속 · ↓/S 브레이크(후진) · ←→/AD 방향 · Shift 또는 Space 드리프트 · N 부스터 · R 코스 복귀 · Esc/P 일시정지 · M 소리.
 * 터치: 화면 단추(main 이 그 프레임의 단추 목록을 준다) — hold 단추는 손가락이 올라가 있는 동안 눌림(여러 손가락 동시). 터치로 달리면 자동 가속. */
(function () {
  'use strict';
  var G = window.G;
  var keys = {}, pressed = {}, pointers = {}, touchMode = false, lastPointer = null;
  function isTyping(e) { var t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); }
  function onKey(e, down) {
    if (isTyping(e)) return;
    var k = e.code || e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'].indexOf(k) >= 0) e.preventDefault();
    if (down) { if (!keys[k] && !e.repeat) pressed[k] = true; keys[k] = true; touchMode = false; G.audio.unlock(); if (!e.repeat && G.main) G.main.key(k); }
    else keys[k] = false;
  }
  function hitButton(x, y) {
    var bs = G.main ? G.main.buttons() : [];
    for (var i = bs.length - 1; i >= 0; i--) { var b = bs[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; }
    return null;
  }
  function pos(e) { return [e.clientX, e.clientY]; }
  function down(e) {
    G.audio.unlock();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') touchMode = true;
    else if (e.pointerType === 'mouse') touchMode = false;
    var q = pos(e), b = hitButton(q[0], q[1]);
    pointers[e.pointerId] = { id: e.pointerId, x: q[0], y: q[1], x0: q[0], y0: q[1], btn: b ? b.id : null, hold: b && b.hold, t0: performance.now() };
    lastPointer = pointers[e.pointerId];
    if (b && !b.hold && G.main) G.main.tap(b, q[0], q[1]);
    else if (!b && G.main) G.main.tapEmpty(q[0], q[1]);
  }
  function move(e) {
    var p = pointers[e.pointerId], q = pos(e);
    if (G.main) G.main.hover(q[0], q[1]);
    if (!p) return;
    p.x = q[0]; p.y = q[1];
    if (p.hold) {   // 손가락을 옆 단추로 미끄러뜨리면 그 단추로 (◀ ↔ ▶)
      var b = hitButton(q[0], q[1]);
      if (b && b.hold) p.btn = b.id;
      else if (!b) { var prev = G.main && G.main.buttons().filter(function (x) { return x.id === p.btn; })[0]; if (prev && (q[0] < prev.x - 30 || q[0] > prev.x + prev.w + 30 || q[1] < prev.y - 40 || q[1] > prev.y + prev.h + 40)) p.btn = null; }
    }
    if (G.main && G.main.drag) G.main.drag(p);
  }
  function up(e) { var p = pointers[e.pointerId]; delete pointers[e.pointerId]; if (p && G.main && G.main.release) G.main.release(p); }
  G.input = {
    attach: function (cv) {
      window.addEventListener('keydown', function (e) { onKey(e, true); });
      window.addEventListener('keyup', function (e) { onKey(e, false); });
      window.addEventListener('blur', function () { keys = {}; pointers = {}; });
      cv.addEventListener('pointerdown', function (e) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ } down(e); });
      cv.addEventListener('pointermove', function (e) { e.preventDefault(); move(e); });
      cv.addEventListener('pointerup', function (e) { e.preventDefault(); up(e); });
      cv.addEventListener('pointercancel', function (e) { up(e); });
      cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      cv.addEventListener('wheel', function (e) { if (G.main && G.main.wheel) G.main.wheel(e.deltaY); }, { passive: true });
    },
    /** 이번 프레임 운전 입력 */
    drive: function () {
      var held = {};
      for (var id in pointers) if (pointers[id].hold && pointers[id].btn) held[pointers[id].btn] = true;
      var L = keys.ArrowLeft || keys.KeyA || held.left, Rt = keys.ArrowRight || keys.KeyD || held.right;
      var gas = keys.ArrowUp || keys.KeyW || (touchMode && !held.brake), brake = keys.ArrowDown || keys.KeyS || held.brake;
      var drift = keys.ShiftLeft || keys.ShiftRight || keys.Space || held.drift;
      var boost = keys.KeyN || keys.KeyX || held.boost;
      return { steer: (Rt ? 1 : 0) - (L ? 1 : 0), gas: !!gas, brake: !!brake, drift: !!drift, boost: !!boost, reset: !!pressed.KeyR };
    },
    held: function (id) { for (var k in pointers) if (pointers[k].hold && pointers[k].btn === id) return true; return false; },
    endFrame: function () { pressed = {}; },
    touch: function () { return touchMode; },
    setTouch: function (v) { touchMode = !!v; },
    keys: function () { return keys; },
    clear: function () { keys = {}; pointers = {}; pressed = {}; }
  };
})();

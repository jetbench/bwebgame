/* 입력 (옛 1번 input.js 에서 가져와 고침): Pointer Events + 키보드.
 * 주 포인터(처음 누른 손가락)는 상대 드래그. 다른 손가락의 누름은 'down2' 로 따로 (드래그 중 폭탄 버튼).
 * 키: 방향키/WASD 이동, X/Space 폭탄, P/Esc 일시정지, Enter 확인. 이벤트는 큐에 쌓고 고정 스텝에서 소비. */
(function () {
  'use strict';
  var G = window.G;

  var primary = null, queue = [], initialized = false;
  var keys = { left: false, right: false, up: false, down: false };
  var drag = { dx: 0, dy: 0, lx: 0, ly: 0 };

  function push(type, x, y) {
    queue.push({ type: type, x: x, y: y });
    if (queue.length > 64) queue.splice(0, queue.length - 64);
  }
  function releaseAll() {
    if (primary !== null) { primary = null; push('up', drag.lx, drag.ly); }
    keys.left = keys.right = keys.up = keys.down = false;
  }

  function init(canvas) {
    if (initialized) return;
    initialized = true;
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      var p = pos(e);
      if (primary !== null) { push('down2', p.x, p.y); return; }
      primary = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      drag.lx = p.x; drag.ly = p.y;
      push('down', p.x, p.y);
    }, { passive: false });
    canvas.addEventListener('pointermove', function (e) {
      if (primary !== e.pointerId) return;
      var p = pos(e);
      drag.dx += p.x - drag.lx; drag.dy += p.y - drag.ly;
      drag.lx = p.x; drag.ly = p.y;
    });
    function lift(e) {
      if (primary !== e.pointerId) return;
      primary = null;
      var p = pos(e);
      push('up', p.x, p.y);
    }
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('lostpointercapture', lift);

    function key(e, down) {
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = down;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = down;
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.up = down;
      else if (k === 'ArrowDown' || k === 's' || k === 'S') keys.down = down;
      else if (down && !e.repeat && (k === 'x' || k === 'X' || k === ' ')) push('bomb', 0, 0);
      else if (down && !e.repeat && (k === 'p' || k === 'P' || k === 'Escape')) push('pause', 0, 0);
      else if (down && !e.repeat && k === 'Enter') push('enter', 0, 0);
      else if (down && !e.repeat) { push('key', 0, 0); push('k:' + k, 0, 0); return; }
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', function (e) { key(e, true); });
    window.addEventListener('keyup', function (e) { key(e, false); });
    window.addEventListener('blur', releaseAll);

    var block = function (e) { e.preventDefault(); };
    canvas.addEventListener('contextmenu', block);
    document.addEventListener('contextmenu', block);
    document.addEventListener('selectstart', block);
    document.addEventListener('dblclick', block, { passive: false });
    document.addEventListener('touchstart', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
    document.addEventListener('touchmove', block, { passive: false });
    document.addEventListener('gesturestart', block, { passive: false });
    document.addEventListener('gesturechange', block, { passive: false });
    document.addEventListener('wheel', function (e) { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  }

  G.input = {
    init: init,
    keys: keys,
    isHolding: function () { return primary !== null; },
    /** 마지막으로 꺼낸 뒤 손가락이 움직인 양 (화면 px) */
    takeDrag: function () { var o = { dx: drag.dx, dy: drag.dy }; drag.dx = drag.dy = 0; return o; },
    drain: function () { var q = queue; queue = []; return q; },
    releaseAll: releaseAll
  };
})();

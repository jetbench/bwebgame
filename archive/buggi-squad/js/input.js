/* 입력: Pointer Events(마우스/터치/펜 통합) + 방향키.
 * 멀티터치 안전: 처음 누른 손가락(주 포인터) 하나만 따라간다. 다른 손가락은 무시.
 * 이벤트는 큐에 쌓고, 게임이 고정 스텝에서 순서대로 소비한다.
 * 리스너는 init()에서 한 번만 등록한다 (재시작과 무관). 먹실 홉 input.js 에서 재사용·확장. */
(function () {
  'use strict';
  var G = window.G;

  var primary = null;     // 주 포인터 id
  var queue = [];
  var keys = { left: false, right: false };
  var initialized = false;
  var listenerCount = 0;
  var lastPos = { x: 0, y: 0, has: false };

  function push(type, x, y, pt) {
    // move 는 마지막 것만 남겨도 된다 (큐가 무한히 쌓이지 않게)
    if (type === 'move' || type === 'hover') {
      var last = queue[queue.length - 1];
      if (last && last.type === type) { last.x = x; last.y = y; return; }
    }
    queue.push({ type: type, x: x, y: y, pt: pt || '' });
    if (queue.length > 64) queue.splice(0, queue.length - 64);
  }

  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts || false);
    listenerCount++;
  }

  function releaseAll() {
    if (primary !== null) { primary = null; push('up', lastPos.x, lastPos.y); }
    keys.left = keys.right = false;
  }

  function init(canvas) {
    if (initialized) return;
    initialized = true;

    function pos(e) {
      var r = canvas.getBoundingClientRect();
      lastPos.x = e.clientX - r.left; lastPos.y = e.clientY - r.top; lastPos.has = true;
      return lastPos;
    }

    on(canvas, 'pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      if (primary !== null) return; // 두 번째 손가락은 무시
      primary = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      var p = pos(e);
      push('down', p.x, p.y, e.pointerType);
    }, { passive: false });

    on(canvas, 'pointermove', function (e) {
      if (primary === e.pointerId) { var p = pos(e); push('move', p.x, p.y); }
      else if (primary === null && e.pointerType === 'mouse') { var h = pos(e); push('hover', h.x, h.y); }
    });

    function lift(e) {
      if (primary !== e.pointerId) return;
      primary = null;
      var p = pos(e);
      push('up', p.x, p.y);
    }
    on(canvas, 'pointerup', lift);
    on(canvas, 'pointercancel', lift);
    on(canvas, 'lostpointercapture', lift);

    function key(e, down) {
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.left = down; e.preventDefault(); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.right = down; e.preventDefault(); }
      else if (down && !e.repeat && (k === ' ' || k === 'Enter')) { e.preventDefault(); push('key', 0, 0); }
    }
    on(window, 'keydown', function (e) { key(e, true); });
    on(window, 'keyup', function (e) { key(e, false); });

    // 창을 벗어나면 누름 상태를 모두 해제
    on(window, 'blur', releaseAll);

    // 스크롤·확대·길게 누름 메뉴·더블탭 확대·텍스트 선택 방지
    var block = function (e) { e.preventDefault(); };
    on(canvas, 'contextmenu', block);
    on(document, 'contextmenu', block);
    on(document, 'selectstart', block);
    on(document, 'dblclick', block, { passive: false });
    on(document, 'touchstart', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
    on(document, 'touchmove', block, { passive: false });
    on(document, 'gesturestart', block, { passive: false });   // iOS Safari 핀치
    on(document, 'gesturechange', block, { passive: false });
    on(document, 'wheel', function (e) { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  }

  G.input = {
    init: init,
    isHolding: function () { return primary !== null; },
    keys: keys,
    /** 쌓인 이벤트를 꺼내고 비운다 */
    drain: function () { var q = queue; queue = []; return q; },
    clear: function () { queue = []; },
    releaseAll: releaseAll,
    listenerCount: function () { return listenerCount; }
  };
})();

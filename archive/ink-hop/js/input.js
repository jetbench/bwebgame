/* 입력: Pointer Events(마우스/터치/펜 통합) + 스페이스바.
 * 손가락이 몇 개든 "누르고 있음"은 하나의 상태로 합친다.
 * 0 → 1 전환에서 'down', 1 → 0 전환에서 'up' 이벤트를 큐에 넣고, 게임이 고정 스텝에서 순서대로 소비한다.
 * 리스너는 init()에서 한 번만 등록한다 (재시작과 무관). */
(function () {
  'use strict';
  var G = window.G;

  var pointers = {};     // pointerId → true
  var pointerCount = 0;
  var spaceDown = false;
  var queue = [];
  var initialized = false;
  var listenerCount = 0;

  function isHolding() { return pointerCount > 0 || spaceDown; }

  function setHeld(fn) {
    var before = isHolding();
    fn();
    var after = isHolding();
    if (!before && after) push('down');
    else if (before && !after) push('up');
  }

  function push(type) {
    queue.push(type);
    if (queue.length > 32) queue.splice(0, queue.length - 32); // 비정상 연타에도 무한히 쌓이지 않게
  }

  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts || false);
    listenerCount++;
  }

  function releaseAll() {
    setHeld(function () { pointers = {}; pointerCount = 0; spaceDown = false; });
  }

  function init(canvas) {
    if (initialized) return;
    initialized = true;

    on(canvas, 'pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      if (pointers[e.pointerId]) return;
      setHeld(function () { pointers[e.pointerId] = true; pointerCount++; });
    }, { passive: false });

    function lift(e) {
      if (!pointers[e.pointerId]) return;
      setHeld(function () { delete pointers[e.pointerId]; pointerCount--; });
    }
    on(canvas, 'pointerup', lift);
    on(canvas, 'pointercancel', lift);
    on(canvas, 'lostpointercapture', lift);

    on(window, 'keydown', function (e) {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (e.repeat || spaceDown) return;
        setHeld(function () { spaceDown = true; });
      }
    });
    on(window, 'keyup', function (e) {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        setHeld(function () { spaceDown = false; });
      }
    });

    // 창을 벗어나면 누름 상태를 모두 해제 (키업/포인터업을 놓쳐도 끈적이지 않게)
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
    isHolding: isHolding,
    /** 쌓인 'down'/'up' 이벤트를 꺼내고 비운다 */
    drain: function () { var q = queue; queue = []; return q; },
    clear: function () { queue = []; },
    releaseAll: releaseAll,
    listenerCount: function () { return listenerCount; }
  };
})();

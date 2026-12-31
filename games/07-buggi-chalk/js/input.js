/* 입력: pointer 이벤트 하나로 터치·마우스 (touch-action:none). 손가락 하나만 받는다.
 * 긋기: 8px(논리) 이상 움직였을 때만 점을 보냄 → core 가 6px 간격으로 다시 나눠 누적 길이표를 만든다.
 * 손가락에 가리지 않게: 터치면 그리는 점(펜 끝) = 손가락보다 fingerLift(34px) 위. 마우스는 그 자리. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG;
  var P = null;
  function tipOf(x, y, touch) { return touch ? [x, y - C.fingerLift] : [x, y]; }
  function onDown(e) {
    var M = G.main, R = G.render;
    G.audio.unlock();
    if (P && P.id !== e.pointerId) return;
    var q = R.toLogical(e.clientX, e.clientY), touch = e.pointerType !== 'mouse';
    var me = P = { id: e.pointerId, x: q[0], y: q[1], lx: q[0], ly: q[1], touch: touch, kind: 'button' };
    if (M.tapButton(q[0], q[1])) return;   // (단추가 판을 새로 시작하면 P 가 비워질 수 있음 → me 로만 씀)
    var tip = tipOf(q[0], q[1], touch);
    me.kind = M.fieldDown(q[0], q[1], tip[0], tip[1], touch) || 'none';
  }
  function onMove(e) {
    var M = G.main, R = G.render;
    var q = R.toLogical(e.clientX, e.clientY), touch = e.pointerType !== 'mouse';
    M.hover(q[0], q[1], touch);
    if (!P || P.id !== e.pointerId) return;
    P.x = q[0]; P.y = q[1];
    var tip = tipOf(q[0], q[1], P.touch);
    if (P.kind === 'draw') {
      var dx = q[0] - P.lx, dy = q[1] - P.ly;
      if (dx * dx + dy * dy >= C.inputMin * C.inputMin) { P.lx = q[0]; P.ly = q[1]; if (M.drawTo(tip[0], tip[1], q[0], q[1]) === 'home') P.kind = 'none'; }
      else M.fingerAt(tip[0], tip[1], q[0], q[1]);
    } else if (P.kind === 'turret') M.ghostAt(tip[0], tip[1]);
  }
  function onUp(e) {
    if (!P || P.id !== e.pointerId) return;
    var M = G.main, R = G.render, q = R.toLogical(e.clientX, e.clientY), tip = tipOf(q[0], q[1], P.touch);
    if (P.kind === 'draw') { M.drawTo(tip[0], tip[1], q[0], q[1]); M.drawEnd(); }
    else if (P.kind === 'turret') M.placeAt(tip[0], tip[1]);
    P = null;
  }
  function onCancel() { if (P && P.kind === 'draw') G.main.drawEnd(); if (P && P.kind === 'turret') G.main.ghostAt(null); P = null; }
  G.input = {
    attach: function (cv) {
      cv.addEventListener('pointerdown', function (e) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ } onDown(e); });
      cv.addEventListener('pointermove', function (e) { e.preventDefault(); onMove(e); });
      cv.addEventListener('pointerup', function (e) { e.preventDefault(); onUp(e); });
      cv.addEventListener('pointercancel', onCancel);
      cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    },
    active: function () { return P; },
    cancel: onCancel
  };
})();

/* 출처: games/01-sky-raid/js/home.js 복사 → 바꾼 점 없음. 「게임랜드」 버튼 (회의 #14). 6번은 메뉴가 DOM 이라 버튼 자체는 index.html 의 <button> + ../../shared/home.svg 를 쓰고, 이 파일은 같은 눌림(0.92, 120ms) 규칙을 위해 둔다.
 * 아이콘만 44×44, 라벨이면 높이 44 · 너비 96 이상 · 15px 굵게 「게임랜드」. 누르면 scale 0.92 120ms 뒤 동작(저장 후 이동은 각 게임 그대로).
 * 그림을 못 읽은 첫 프레임엔 같은 모양을 캔버스로 그림. */
(function () {
  'use strict';
  var G = window.G = window.G || {};
  var INK = '#10151C', CREAM = '#FFF6E5', FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var img = new Image(), ok = false;
  img.onload = function () { ok = true; };
  img.src = '../../shared/home.svg';
  var t0 = -1e9, busy = false;
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function glyph(c, x, y) {   // home.svg 와 같은 모양 (그림 읽기 전)
    c.lineWidth = 2; c.strokeStyle = INK; c.lineJoin = 'round';
    rr(c, x + 1, y + 1, 42, 42, 12); c.fillStyle = CREAM; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x + 14, y + 21); c.lineTo(x + 14, y + 33); c.lineTo(x + 30, y + 33); c.lineTo(x + 30, y + 21); c.fillStyle = '#FFFFFF'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x + 9.5, y + 22.5); c.lineTo(x + 22, y + 11); c.lineTo(x + 34.5, y + 22.5); c.closePath(); c.fillStyle = '#00E07A'; c.fill(); c.stroke();
    rr(c, x + 19, y + 25, 6, 8, 1.5); c.fillStyle = '#FFF200'; c.fill(); c.stroke();
  }
  G.home = {
    /** 그리기. label 이 있으면 [아이콘 | 글자] 알약. 돌려주는 상자 = 눌림 판정 상자 */
    draw: function (c, x, y, label, w) {
      w = label ? Math.max(96, w || 0) : 44;
      var el = now() - t0, s = el >= 0 && el < 120 ? 0.92 : 1, cx = x + w / 2, cy = y + 22;
      c.save();
      if (s !== 1) { c.translate(cx, cy); c.scale(s, s); c.translate(-cx, -cy); }
      if (label) {
        rr(c, x + 1, y + 1, w - 2, 42, 12); c.fillStyle = CREAM; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
        c.fillStyle = INK; c.font = '900 15px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(label, x + 44 + (w - 44) / 2 - 2, y + 23);
      }
      if (ok) c.drawImage(img, x, y, 44, 44); else glyph(c, x, y);
      c.restore();
      var r = { x: x, y: y, w: w, h: 44, label: label || '' }; G.home.last = r; return r;
    },
    /** 눌림 → 0.92 로 120ms → fn (두 번 눌러도 한 번만) */
    press: function (fn) {
      if (busy) return;
      busy = true; t0 = now();
      setTimeout(function () { busy = false; fn(); }, 120);
    },
    pressing: function () { var el = now() - t0; return el >= 0 && el < 120; }
  };
})();

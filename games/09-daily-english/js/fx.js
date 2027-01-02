/* 9번 축하 꽃가루 (캔버스 한 장, 필요할 때만 돎). 움직임 줄이기 설정이면 안 뿌림. */
(function () {
  'use strict';
  var G = window.G = window.G || {};
  var cv = document.getElementById('fx'), c = cv && cv.getContext ? cv.getContext('2d') : null;
  var parts = [], running = false, last = 0;
  var COLORS = ['#00E07A', '#FFF200', '#F0443C', '#3D7FC2', '#FF9ED2', '#FFFFFF'];
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size() {
    if (!cv) return;
    var d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d);
    c.setTransform(d, 0, 0, d, 0, 0);
  }
  function loop(t) {
    var dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    c.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy += 900 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.life -= dt;
      if (p.life <= 0 || p.y > innerHeight + 30) { parts.splice(i, 1); continue; }
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.globalAlpha = Math.min(1, p.life * 2);
      c.fillStyle = p.col; c.strokeStyle = '#10151C'; c.lineWidth = 1;
      if (p.star) { c.beginPath(); for (var k = 0; k < 10; k++) { var a = k * Math.PI / 5, rr = k % 2 ? p.s * 0.45 : p.s; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); }
      else { c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.strokeRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
      c.restore();
    }
    if (parts.length) requestAnimationFrame(loop); else { running = false; c.clearRect(0, 0, innerWidth, innerHeight); }
  }
  G.fx = {
    /** x, y 에서 n 개 터뜨림 (기본: 화면 가운데 위) */
    /** (v0.2) pal = 색 배열 (별 수·금색 도장마다 다름). 없으면 기본 */
    burst: function (n, x, y, stars, pal) {
      G.fx.last = { n: n, stars: !!stars, pal: pal || COLORS };   // 검사용
      if (!c || reduce) return;
      if (!running) size();
      x = x == null ? innerWidth / 2 : x; y = y == null ? innerHeight * 0.35 : y;
      for (var i = 0; i < n; i++) {
        var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 250 + Math.random() * 420;
        parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
          s: 7 + Math.random() * 7, col: (pal || COLORS)[i % (pal || COLORS).length], life: 1.4 + Math.random() * 0.8, star: stars && i % 3 === 0 });
      }
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
    },
    count: function () { return parts.length; }
  };
  window.addEventListener('resize', function () { if (running) size(); });
})();

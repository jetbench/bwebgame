/* 연출: 파티클(고리 버퍼), 팝업 숫자, 날아가는 구슬, 흔들림(설정 상한), 섬광. 실제 시간(초)으로 움직인다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;
  var MAXP = 300;
  var parts = [], pi = 0;
  for (var i = 0; i < MAXP; i++) parts.push({ life: 0 });
  var pops = [], orbs = [], flashes = [];
  var shakeAmp = 0, shakePh = 0, shakeTau = 0.05;

  G.fx = {
    burst: function (x, y, color, n, speed, size) {
      for (var k = 0; k < n; k++) {
        var p = parts[pi]; pi = (pi + 1) % MAXP;
        var a = Math.random() * Math.PI * 2, s = (0.3 + Math.random()) * (speed || 120);
        p.x = x; p.y = y; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - 40;
        p.life = p.max = 0.4 + Math.random() * 0.4; p.color = color; p.size = (size || 4) * (0.6 + Math.random() * 0.6);
        p.rot = Math.random() * 6; p.vr = (Math.random() - 0.5) * 12;
      }
    },
    /** 팝업 숫자/글자 (텍스트로만 정보 전달 → 무음에서도 알 수 있게) */
    pop: function (x, y, text, color, size, delay) {
      pops.push({ x: x, y: y, text: text, color: color, size: size || 18, t: -(delay || 0), max: 1.0 });
    },
    /** 칸에서 몬스터/버기로 날아가는 구슬. done 은 도착할 때 한 번 */
    orb: function (x0, y0, x1, y1, color, delay, done) {
      orbs.push({ x0: x0, y0: y0, x1: x1, y1: y1, color: color, t: -(delay || 0), dur: 0.38, done: done, bend: (Math.random() - 0.5) * 120 });
    },
    flash: function (color, a, dur) { flashes.push({ color: color, a: a, t: 0, dur: dur || 0.25 }); },
    /** 흔들림: 설정(off/on) 상한 1px을 넘지 않는다. 겹치면 큰 값 + 작은 값의 30%, 부드러운 사인 오프셋이 지수 감쇠 */
    shake: function (k) {
      var cap = C.shake[G.settings.shake] || 0;
      if (!cap) return;
      var a = cap * Math.min(1, k || 1);
      shakeAmp = Math.min(cap, Math.max(shakeAmp, a) + 0.3 * Math.min(shakeAmp, a));
      shakeTau = C.shakeMs / 1000 * 0.4;
    },
    shakeOffset: function () {
      if (shakeAmp <= 0.03) return [0, 0];
      return [Math.sin(shakePh) * shakeAmp, Math.sin(shakePh * 1.37 + 1.3) * shakeAmp * 0.7];
    },
    maxShake: function () { return C.shake[G.settings.shake] || 0; },
    busy: function () { return orbs.length > 0; },
    update: function (dt) {
      if (shakeAmp > 0.03) { shakeAmp *= Math.exp(-dt / shakeTau); shakePh += dt * C.shakeFreq * Math.PI * 2; } else shakeAmp = 0;
      for (var i = 0; i < MAXP; i++) {
        var p = parts[i]; if (p.life <= 0) continue;
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.vx *= 0.98; p.rot += p.vr * dt;
      }
      for (var j = pops.length - 1; j >= 0; j--) { pops[j].t += dt; if (pops[j].t > pops[j].max) pops.splice(j, 1); }
      for (var k = orbs.length - 1; k >= 0; k--) {
        var o = orbs[k]; o.t += dt;
        if (o.t >= o.dur) { orbs.splice(k, 1); if (o.done) o.done(); }
      }
      for (var f = flashes.length - 1; f >= 0; f--) { flashes[f].t += dt; if (flashes[f].t > flashes[f].dur) flashes.splice(f, 1); }
    },
    draw: function (c) {
      var P = C.palette;
      for (var i = 0; i < MAXP; i++) {
        var p = parts[i]; if (p.life <= 0) continue;
        c.globalAlpha = Math.min(1, p.life / p.max * 1.5);
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        c.restore();
      }
      c.globalAlpha = 1;
      for (var k = 0; k < orbs.length; k++) {
        var o = orbs[k]; if (o.t < 0) continue;
        var u = o.t / o.dur, e = u * u * (3 - 2 * u);
        var x = o.x0 + (o.x1 - o.x0) * e, y = o.y0 + (o.y1 - o.y0) * e - Math.sin(u * Math.PI) * 60 + Math.sin(u * Math.PI) * o.bend * 0.3;
        c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fillStyle = o.color; c.globalAlpha = 0.25; c.fill();
        c.globalAlpha = 1; c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill();
        c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
      }
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (var j = 0; j < pops.length; j++) {
        var q = pops[j]; if (q.t < 0) continue;
        var a = q.t / q.max, sc = q.t < 0.12 ? 0.6 + q.t / 0.12 * 0.6 : 1.2 - Math.min(0.2, (q.t - 0.12));
        c.globalAlpha = a > 0.7 ? (1 - a) / 0.3 : 1;
        c.font = '900 ' + Math.round(q.size * sc) + 'px system-ui, sans-serif';
        c.lineWidth = 4; c.strokeStyle = P.ink; c.lineJoin = 'round';
        c.strokeText(q.text, q.x, q.y - a * 30);
        c.fillStyle = q.color; c.fillText(q.text, q.x, q.y - a * 30);
      }
      c.globalAlpha = 1;
    },
    drawFlash: function (c, w, h) {
      for (var f = 0; f < flashes.length; f++) {
        var fl = flashes[f];
        c.globalAlpha = fl.a * (1 - fl.t / fl.dur); c.fillStyle = fl.color; c.fillRect(0, 0, w, h);
      }
      c.globalAlpha = 1;
    },
    clear: function () { parts.forEach(function (p) { p.life = 0; }); pops.length = 0; orbs.length = 0; flashes.length = 0; shakeAmp = 0; }
  };
})();

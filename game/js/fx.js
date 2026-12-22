/* 손맛: 파티클(풀 상한), 팝업 글자, 화면 흔들림, 히트스톱. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;

  var fx = {
    particles: [],
    popups: [],
    shakeAmp: 0, shakeTime: 0, shakeMax: 0,
    hitStop: 0, hitStopCd: 0,
    flashScreen: 0, flashColor: '#fff',
    shakeX: 0, shakeY: 0
  };

  fx.reset = function () {
    fx.particles.length = 0; fx.popups.length = 0;
    fx.shakeAmp = fx.shakeTime = fx.shakeMax = 0;
    fx.hitStop = fx.hitStopCd = 0; fx.flashScreen = 0;
    fx.shakeX = fx.shakeY = 0;
  };

  /* kind: 'shard'(사각 파편, 회전+중력) | 'spark'(작은 원) | 'confetti' */
  fx.spawn = function (kind, x, y, vx, vy, size, life, color) {
    var ps = fx.particles;
    if (ps.length >= C.maxParticles) ps.shift();
    ps.push({ k: kind, x: x, y: y, vx: vx, vy: vy, s: size, life: life, max: life, c: color, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 18 });
  };

  fx.debris = function (x, y, color, w) {
    var n = C.debrisMin + Math.floor(Math.random() * (C.debrisMax - C.debrisMin + 1));
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 220;
      fx.spawn('shard', x + (Math.random() - 0.5) * w * 0.6, y + (Math.random() - 0.5) * w * 0.6,
        Math.cos(a) * sp, Math.sin(a) * sp - 120, 3 + Math.random() * 6, 0.45 + Math.random() * 0.35, i % 3 === 0 ? C.palette.ink : color);
    }
  };

  fx.sparks = function (x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 140;
      fx.spawn('spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 1.5 + Math.random() * 2, 0.18 + Math.random() * 0.15, color);
    }
  };

  fx.confetti = function (x, y, n) {
    var cols = [C.palette.accent, C.palette.coin, C.palette.xp, C.palette.yellow, '#fff'];
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, sp = 160 + Math.random() * 260;
      fx.spawn('confetti', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 3 + Math.random() * 3, 0.9 + Math.random() * 0.6, cols[i % cols.length]);
    }
  };

  /** 팝업: 1.0 → 1.3 으로 튀었다가 떠오르며 사라짐 */
  fx.popup = function (x, y, text, color, size) {
    var pp = fx.popups;
    if (pp.length >= C.maxPopups) pp.shift();
    var p = { x: x, y: y, t: text, c: color || C.palette.ink, s: size || 14, life: C.popupLife, max: C.popupLife };
    pp.push(p);
    return p;
  };

  fx.shake = function (amp, time) {
    if (amp <= 0) return;
    if (amp >= fx.shakeAmp * (fx.shakeTime / Math.max(fx.shakeMax, 0.001))) {
      fx.shakeAmp = amp; fx.shakeTime = time; fx.shakeMax = time;
    }
  };

  fx.stop = function (t) {
    if (fx.hitStopCd > 0 || t <= 0) return;
    fx.hitStop = Math.max(fx.hitStop, t);
    fx.hitStopCd = C.hitStopCooldown;
  };

  fx.flash = function (color, t) { fx.flashColor = color; fx.flashScreen = t; };

  /** 실제 시간으로 진행 (히트스톱 중에도 흔들림·팝업은 움직인다) */
  fx.updateReal = function (dt) {
    if (fx.hitStopCd > 0) fx.hitStopCd -= dt;
    if (fx.flashScreen > 0) fx.flashScreen -= dt;
    if (fx.shakeTime > 0) {
      fx.shakeTime -= dt;
      var k = Math.max(0, fx.shakeTime / fx.shakeMax) * fx.shakeAmp;
      fx.shakeX = (Math.random() * 2 - 1) * k; fx.shakeY = (Math.random() * 2 - 1) * k;
    } else { fx.shakeX = fx.shakeY = 0; fx.shakeAmp = 0; }
    var pp = fx.popups, keep = 0;
    for (var i = 0; i < pp.length; i++) {
      var p = pp[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      var age = p.max - p.life;
      if (age > 0.12) p.y -= 38 * dt;
      pp[keep++] = p;
    }
    pp.length = keep;
  };

  /** 게임 시간으로 진행 */
  fx.update = function (dt) {
    var ps = fx.particles, keep = 0;
    for (var i = 0; i < ps.length; i++) {
      var q = ps[i];
      q.life -= dt;
      if (q.life <= 0) continue;
      if (q.k === 'shard') { q.vy += 900 * dt; q.vx *= 0.99; }
      else if (q.k === 'confetti') { q.vy += 420 * dt; q.vx *= 0.97; q.vy *= 0.985; }
      else { q.vx *= 0.9; q.vy *= 0.9; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt;
      ps[keep++] = q;
    }
    ps.length = keep;
  };

  G.fx = fx;
})();

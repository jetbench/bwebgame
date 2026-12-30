/* 손맛 (옛 1번 fx.js 에서 가져와 고침): 파티클 고리 버퍼 200, 링, 팝업 글자, 흰 플래시, 히트스톱, 슬로모, 흔들림.
 * 흔들림: 켜기/끄기만. 상한 2px, 120ms 지수 감쇠, 부드러운 사인 (지터 없음). 보스 격파 때만 부른다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;

  var N = C.pool.particle, pool = [];
  for (var pi = 0; pi < N; pi++) pool.push({ k: 'spark', x: 0, y: 0, vx: 0, vy: 0, s: 1, life: 0, max: 1, c: '#fff', a: 0, va: 0 });

  var fx = {
    particles: pool, head: 0, alive: 0,
    rings: [], popups: [], flashes: [], stamps: [],
    shakeAmp: 0, shakePh: 0, shakeOn: 1, shakeX: 0, shakeY: 0,
    hitStop: 0, slowT: 0, slowK: 1, hurt: 0, flashScreen: 0, flashColor: '#fff'
  };

  fx.reset = function () {
    for (var i = 0; i < N; i++) pool[i].life = 0;
    fx.head = 0; fx.alive = 0;
    fx.rings.length = 0; fx.popups.length = 0; fx.flashes.length = 0; fx.stamps.length = 0;
    fx.shakeAmp = 0; fx.shakeX = fx.shakeY = 0;
    fx.hitStop = 0; fx.slowT = 0; fx.slowK = 1; fx.hurt = 0; fx.flashScreen = 0;
  };

  /* kind: 'gear'(톱니, 회전+중력) | 'spark' | 'puff'(구름) | 'confetti' | 'star' */
  fx.spawn = function (kind, x, y, vx, vy, size, life, color) {
    var q = pool[fx.head];
    fx.head = (fx.head + 1) % N;
    q.k = kind; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.s = size; q.life = life; q.max = life; q.c = color;
    q.a = Math.random() * 6.28; q.va = (Math.random() - 0.5) * 14;
  };
  fx.ring = function (x, y, r0, r1, life, color, lw) {
    if (fx.rings.length >= 30) fx.rings.shift();
    fx.rings.push({ x: x, y: y, r0: r0, r1: r1, life: life, max: life, c: color, lw: lw || 3 });
  };
  /** 흰 플래시: frames 프레임 동안 (졸개 격파 2프레임) */
  fx.whiteFlash = function (x, y, r, frames) {
    if (fx.flashes.length >= 30) fx.flashes.shift();
    fx.flashes.push({ x: x, y: y, r: r, f: frames || 2 });
  };
  fx.gears = function (x, y, n, color, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = (speed || 160) * (0.4 + Math.random() * 0.8);
      fx.spawn('gear', x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, 3 + Math.random() * 4, 0.5 + Math.random() * 0.4, i % 3 === 0 ? C.palette.metalDark : color);
    }
  };
  fx.sparks = function (x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 140;
      fx.spawn('spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 1.5 + Math.random() * 2, 0.16 + Math.random() * 0.14, color);
    }
  };
  fx.puffs = function (x, y, n, color) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 70;
      fx.spawn('puff', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 7 + Math.random() * 9, 0.5 + Math.random() * 0.4, color || '#fff');
    }
  };
  fx.confetti = function (x, y, n) {
    var cols = ['#FF3D7F', '#FFD23F', '#3FD97F', '#4FA8FF', '#fff', '#FF8A00'];
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, sp = 160 + Math.random() * 280;
      fx.spawn('confetti', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 3 + Math.random() * 3, 1 + Math.random() * 0.8, cols[i % cols.length]);
    }
  };
  fx.popup = function (x, y, text, color, size, life) {
    if (fx.popups.length >= 12) fx.popups.shift();
    fx.popups.push({ x: x, y: y, t: text, c: color || '#fff', s: size || 14, life: life || 0.9, max: life || 0.9 });
  };

  /** 「강탈!」 도장: 크게 떠 있다가 쾅 내려찍힌 뒤 흐려진다 (실제 시간, 히트스톱 중에도 움직임) */
  fx.stamp = function (x, y, life) {
    if (fx.stamps.length >= 4) fx.stamps.shift();
    var cx = Math.max(56, Math.min(C.W - 56, x)), cy = Math.max(110, Math.min(C.H - 160, y));
    fx.stamps.push({ x: cx, y: cy, t: 0, max: life || 0.85, rot: -0.18 + ((fx.stamps.length % 2) ? 0.1 : 0), landed: false });
  };
  fx.clearStamps = function () { fx.stamps.length = 0; };
  fx.shake = function (amp) {
    if (!fx.shakeOn || amp <= 0) return;
    fx.shakeAmp = Math.min(C.shakeCap, Math.max(fx.shakeAmp, amp));
  };
  fx.setShake = function (on) { fx.shakeOn = on ? 1 : 0; if (!on) { fx.shakeAmp = 0; fx.shakeX = fx.shakeY = 0; } };
  fx.stop = function (t) { fx.hitStop = Math.max(fx.hitStop, t); };
  fx.slow = function (k, t) { fx.slowK = Math.min(fx.slowT > 0 ? fx.slowK : 1, k); fx.slowT = Math.max(fx.slowT, t); };
  fx.timeScale = function () { return fx.slowT > 0 ? fx.slowK : 1; };
  fx.flash = function (color, t) { fx.flashColor = color; fx.flashScreen = t; };

  /** 실제 시간 (히트스톱 중에도 흔들림·팝업은 움직인다) */
  fx.updateReal = function (dt) {
    if (fx.flashScreen > 0) fx.flashScreen -= dt;
    if (fx.slowT > 0) { fx.slowT -= dt; if (fx.slowT <= 0) fx.slowK = 1; }
    if (fx.hurt > 0) fx.hurt -= dt;
    if (fx.shakeAmp > 0.05) {
      fx.shakeAmp *= Math.exp(-dt / C.shakeTau);
      fx.shakePh += dt * C.shakeFreq * Math.PI * 2;
      fx.shakeX = Math.sin(fx.shakePh) * fx.shakeAmp;
      fx.shakeY = Math.sin(fx.shakePh * 1.37 + 1.3) * fx.shakeAmp * 0.7;
    } else { fx.shakeX = fx.shakeY = 0; fx.shakeAmp = 0; }
    var st = fx.stamps, sk = 0;
    for (var si = 0; si < st.length; si++) { st[si].t += dt; if (st[si].t < st[si].max) st[sk++] = st[si]; }
    st.length = sk;
    var pp = fx.popups, keep = 0;
    for (var i = 0; i < pp.length; i++) {
      var p = pp[i]; p.life -= dt;
      if (p.life <= 0) continue;
      if (p.max - p.life > 0.12) p.y -= 34 * dt;
      pp[keep++] = p;
    }
    pp.length = keep;
  };
  /** 한 프레임 그린 뒤 (플래시 프레임 수 세기) */
  fx.afterFrame = function () {
    var fl = fx.flashes, keep = 0;
    for (var i = 0; i < fl.length; i++) { fl[i].f--; if (fl[i].f > 0) fl[keep++] = fl[i]; }
    fl.length = keep;
  };
  /** 게임 시간 */
  fx.update = function (dt) {
    var alive = 0;
    for (var i = 0; i < N; i++) {
      var q = pool[i];
      if (q.life <= 0) continue;
      q.life -= dt;
      if (q.life <= 0) continue;
      if (q.k === 'gear') { q.vy += 520 * dt; q.vx *= 0.99; }
      else if (q.k === 'confetti') { q.vy += 420 * dt; q.vx *= 0.97; q.vy *= 0.985; }
      else if (q.k === 'puff') { q.vx *= 0.94; q.vy = q.vy * 0.94 - 10 * dt; }
      else { q.vx *= 0.9; q.vy *= 0.9; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt;
      alive++;
    }
    fx.alive = alive;
    var rs = fx.rings, keep = 0;
    for (var j = 0; j < rs.length; j++) { rs[j].life -= dt; if (rs[j].life > 0) rs[keep++] = rs[j]; }
    rs.length = keep;
  };

  G.fx = fx;
})();

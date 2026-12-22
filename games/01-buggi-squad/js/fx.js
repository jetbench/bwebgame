/* 손맛: 파티클(고리 버퍼), 링, 팝업 글자, 화면 흔들림, 히트스톱, 슬로모, 피격 비네트.
 * v0.3 흔들림: 설정(끔/약하게/강하게) 배율 × 상한(cap) × 지수 감쇠 × 부드러운 사인 오프셋 (프레임마다 무작위 지터 없음). */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;

  // 파티클 = 미리 만든 객체 고리 버퍼. 가득 차면 가장 오래된 칸을 덮어쓴다 (shift 없음, 할당 없음).
  var N = C.maxParticles, pool = [];
  for (var pi = 0; pi < N; pi++) pool.push({ k: 'spark', x: 0, y: 0, vx: 0, vy: 0, s: 1, life: 0, max: 1, c: '#fff', a: 0, va: 0 });

  var fx = {
    particles: pool,       // 고정 길이. life <= 0 인 칸은 비어 있음
    head: 0, alive: 0,
    rings: [],
    popups: [],
    shakeAmp: 0, shakeTau: 0.05, shakePh: 0, shakeMode: 1, shakePeak: 0,
    hitStop: 0, hitStopCd: 0,
    flashScreen: 0, flashColor: '#fff',
    shakeX: 0, shakeY: 0,
    slowT: 0, slowK: 1,
    hurt: 0
  };

  fx.reset = function () {
    for (var i = 0; i < N; i++) pool[i].life = 0;
    fx.head = 0; fx.alive = 0;
    fx.rings.length = 0; fx.popups.length = 0;
    fx.shakeAmp = 0; fx.shakePeak = 0;
    fx.hurt = 0;
    fx.hitStop = fx.hitStopCd = 0; fx.flashScreen = 0;
    fx.shakeX = fx.shakeY = 0;
    fx.slowT = 0; fx.slowK = 1;
  };

  /* kind: 'shard'(사각 파편, 회전+중력) | 'spark'(작은 원) | 'confetti' */
  fx.spawn = function (kind, x, y, vx, vy, size, life, color) {
    var q = pool[fx.head];
    fx.head = (fx.head + 1) % N;
    q.k = kind; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.s = size; q.life = life; q.max = life; q.c = color;
    q.a = Math.random() * 6.28; q.va = (Math.random() - 0.5) * 18;
  };

  /** 퍼지는 링 (폭발 블록): r0 → r1 을 life 초 동안 */
  fx.ring = function (x, y, r0, r1, life, color) {
    if (fx.rings.length >= 40) fx.rings.shift();
    fx.rings.push({ x: x, y: y, r0: r0, r1: r1, life: life, max: life, c: color });
  };

  /** 슬로모: 세계 시간 배율 k 를 t 초(실제 시간) 동안 */
  fx.slow = function (k, t) { fx.slowK = Math.min(fx.slowT > 0 ? fx.slowK : 1, k); fx.slowT = Math.max(fx.slowT, t); };
  fx.timeScale = function () { return fx.slowT > 0 ? fx.slowK : 1; };
  /** 강제 히트스톱 (쿨다운 무시: 보스 격파 등) */
  fx.forceStop = function (t) { fx.hitStop = Math.max(fx.hitStop, t); };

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

  /** 흔들림 요청. amp = 예전 기준 px, time = 예전 지속(초). 설정 배율을 곱하고, 겹치면 큰 것 + 작은 것의 30% 를 더하되 상한을 넘지 않는다 */
  fx.shake = function (amp, time) {
    var m = C.shakeModes[fx.shakeMode] || 0;
    if (amp <= 0 || m <= 0) return;
    amp *= m;
    var cur = fx.shakeAmp;
    var next = Math.max(cur, amp) + Math.min(cur, amp) * 0.3;
    fx.shakeAmp = Math.min(next, C.shakeCap * m);
    if (fx.shakeAmp > fx.shakePeak) fx.shakePeak = fx.shakeAmp;
    var tau = Math.max(0.03, Math.min(0.16, (time || 0.12) * C.shakeTauMul));
    if (amp >= cur || tau > fx.shakeTau) fx.shakeTau = Math.max(tau, cur > 0.05 ? fx.shakeTau * 0.5 : 0);
  };
  fx.setShakeMode = function (m) { fx.shakeMode = Math.max(0, Math.min(2, m | 0)); if (!fx.shakeMode) { fx.shakeAmp = 0; fx.shakeX = fx.shakeY = 0; } };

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
    if (fx.slowT > 0) { fx.slowT -= dt; if (fx.slowT <= 0) fx.slowK = 1; }
    if (fx.hurt > 0) fx.hurt -= dt;
    if (fx.shakeAmp > 0.05) {
      fx.shakeAmp *= Math.exp(-dt / fx.shakeTau);  // 지수 감쇠
      fx.shakePh += dt * C.shakeFreq * Math.PI * 2;
      fx.shakeX = Math.sin(fx.shakePh) * fx.shakeAmp;  // 부드러운 오프셋 (두 축 위상·주기 다르게)
      fx.shakeY = Math.sin(fx.shakePh * 1.37 + 1.3) * fx.shakeAmp * 0.7;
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
    var alive = 0;
    for (var i = 0; i < N; i++) {
      var q = pool[i];
      if (q.life <= 0) continue;
      q.life -= dt;
      if (q.life <= 0) continue;
      if (q.k === 'shard') { q.vy += 900 * dt; q.vx *= 0.99; }
      else if (q.k === 'confetti') { q.vy += 420 * dt; q.vx *= 0.97; q.vy *= 0.985; }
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

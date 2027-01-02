/* 11번 종목 3 — 컬링 과녁 3투 (AI 대전 없음). 규칙·물리(init/step/result/bot)는 DOM 없이 node 에서 돈다.
 * 뒤로 당겼다 놓기(방향+세기) / PC ←→ 조준 + Space 꾹(세기). 미끄러지는 동안 화면 문지르기(PC Space 연타) = 스위핑(마찰↓ · 덜 휨).
 * 고정 스텝 1/120 안에서 세부 스텝(한 번에 반지름의 40% 넘게 안 움직임)으로 터널링 방지 · 돌은 20초 안에 멈춤(안전 상한).
 * 놓인 돌: 남색 가드(길막) + 분홍 목표 스톤(과녁 밖으로 쳐 내면 +2). */
(function (root) {
  'use strict';
  var G = root.G, C = G.CONFIG.cu, U = G.U;

  function ringPts(d) { for (var i = 0; i < C.rings.length; i++) if (d <= C.rings[i]) return C.pts[i]; return 0; }
  function dist(s) { var dx = s.x - C.house.x, dy = s.y - C.house.y; return Math.sqrt(dx * dx + dy * dy); }

  var EV = {
    id: 'cu', name: G.CONFIG.names.cu, medals: C.medals, better: 'high', unit: '점',
    /** opt: {mods:{mu, curl}, relay(스위핑 효율 +), ghost:[[x,y]…]} */
    init: function (seed, opt) {
      opt = opt || {};
      var m = opt.mods || {}, r = U.rng((seed ^ 0xC0C0) >>> 0), stones = [];
      // 가드 (과녁 앞) 1개 + 목표 스톤 (과녁 안) 1개 — 시드로 자리만 바뀜
      var gx = C.house.x + (r() - 0.5) * 70, gy = C.house.y + 110 + r() * 50;
      stones.push({ x: gx, y: gy, vx: 0, vy: 0, kind: 'guard', out: false });
      var ta = r() * Math.PI * 2, td = 18 + r() * 38;
      stones.push({ x: C.house.x + Math.cos(ta) * td, y: C.house.y + Math.sin(ta) * td * 0.8, vx: 0, vy: 0, kind: 'target', out: false });
      return { id: 'cu', seed: seed >>> 0, phase: 'aim', t: 0, pt: 0, n: 0, stones: stones, cur: null, aim: { ang: 0, power: 0.55, spin: 1 },
        mu: C.mu * (m.mu || 1), curlK: C.curl * (m.curl || 1), relay: opt.relay || 0, sweep: 0, rubAcc: 0, done: false, events: [], score: 0,
        targetOut: false, ghost: opt.ghost || null, hits: 0, maxSub: 0, tunnel: 0, overlap: 0, slideT: 0, thrown: [], started: false };
    },
    /** 던지기 (각 rad, 세기 0~1, 회전 ±1) */
    throwStone: function (st, ang, power, spin) {
      if (st.phase !== 'aim') return false;
      ang = U.clamp(ang, -C.angMax, C.angMax); power = U.clamp(power, 0.05, 1);
      var v = C.vmax * power, s = { x: C.hack.x, y: C.hack.y, vx: Math.sin(ang) * v, vy: -Math.cos(ang) * v, kind: 'mine', out: false, spin: spin >= 0 ? 1 : -1, no: st.n };
      st.stones.push(s); st.cur = s; st.phase = 'slide'; st.pt = 0; st.slideT = 0; st.sweep = 0; st.started = true;
      st.thrown.push({ ang: +ang.toFixed(4), power: +power.toFixed(4), spin: s.spin });
      st.events.push({ type: 'throw', power: power });
      return true;
    },
    step: function (st, dt, inp) {
      inp = inp || {};
      st.t += dt; st.pt += dt;
      if (st.done) return;
      if (st.phase === 'aim') {
        if (inp.aim) { st.aim.ang = U.clamp(inp.aim.ang, -C.angMax, C.angMax); st.aim.power = U.clamp(inp.aim.power, 0, 1); if (inp.aim.spin) st.aim.spin = inp.aim.spin; }
        if (inp.throwIt) EV.throwStone(st, st.aim.ang, st.aim.power, st.aim.spin);
        return;
      }
      if (st.phase === 'slide') {
        // 스위핑: 지난 문지른 거리 → 0~1 (0.2초 부드럽게)
        var rub = (inp.rub || 0) / dt, tgt = Math.min(1, rub / C.sweepFull) * (1 + st.relay);
        st.sweep += (Math.min(1.15, tgt) - st.sweep) * Math.min(1, dt / C.sweepTau);
        physics(st, dt);
        st.slideT += dt;
        var moving = st.stones.some(function (s) { return !s.out && (s.vx || s.vy); });
        if (!moving || st.slideT >= C.maxSec) {
          if (moving) st.stones.forEach(function (s) { s.vx = s.vy = 0; });
          st.n++; st.cur = null; st.sweep = 0;
          st.score = EV.scoreOf(st);
          st.events.push({ type: 'rest', n: st.n, score: st.score });
          if (st.n >= C.throws) { st.done = true; st.phase = 'end'; }
          else { st.phase = 'wait'; st.pt = 0; }
        }
        return;
      }
      if (st.phase === 'wait') { if (st.pt >= 0.6 || (inp.press && st.pt > 0.15)) { st.phase = 'aim'; st.pt = 0; } }
    },
    scoreOf: function (st) {
      var p = 0;
      st.stones.forEach(function (s) { if (s.kind === 'mine' && !s.out) p += ringPts(dist(s)); });
      if (st.targetOut) p += C.targetBonus;
      return p;
    },
    ringPts: ringPts, dist: dist,
    result: function (st) { return { score: st.score, unit: '점', better: 'high', text: st.score + '점' }; },
    fmt: function (v) { return v == null ? '—' : v + '점'; },
    gapText: function (d) { return Math.max(1, Math.round(d)) + '점'; },
    /** 예측 경로 (충돌·스위핑 없이) — 첫 투 가이드 점선과 봇 조준에 씀 */
    predict: function (st, ang, power, spin, every) {
      var v = C.vmax * U.clamp(power, 0.05, 1), s = { x: C.hack.x, y: C.hack.y, vx: Math.sin(ang) * v, vy: -Math.cos(ang) * v, spin: spin >= 0 ? 1 : -1 }, pts = [], dt = 1 / 60, n = 0;
      while ((s.vx || s.vy) && n < 60 * C.maxSec) {
        move1(st, s, dt, 0); n++;
        if (every && n % every === 0) pts.push([s.x, s.y]);
        if (s.y < C.top - 20 || s.x < C.x0 - 20 || s.x > C.x1 + 20) break;
      }
      pts.push([s.x, s.y]);
      return pts;
    },
    skill: function (s, rand) { if (rand) return { rand: true }; return { angSd: 0.056 - 0.044 * s, powSd: 0.082 - 0.063 * s, smart: s >= 0.5, sweepSkill: s }; },
    bot: function (st, sk, rnd) {
      if (st.phase === 'aim') {
        var a;
        if (sk.rand) a = { ang: (rnd() * 2 - 1) * C.angMax, power: 0.25 + rnd() * 0.75, spin: rnd() < 0.5 ? 1 : -1 };
        else {
          if (sk.smart) a = EV.bestShot(st);   // 잘하는 봇: 몇 군데 후보를 미리 굴려 보고 점수가 가장 큰 곳
          else a = EV.aimAt(st, C.house.x, C.house.y, 1, 1);
          a.ang += rnd.normal() * sk.angSd; a.power *= 1 + rnd.normal() * sk.powSd;
        }
        st.botT = a;
        return { aim: a, throwIt: true };
      }
      if (st.phase === 'slide' && st.cur && !sk.rand && st.botT) {
        // 스위핑: 지금 속도로 멈출 곳이 과녁 중심보다 짧으면 문지름 (잘하는 봇일수록 정확히)
        var s = st.cur, v = Math.sqrt(s.vx * s.vx + s.vy * s.vy), stopY = s.y - v * v / (2 * st.mu);
        var want = stopY > C.house.y + 6 * (1 - sk.sweepSkill) + 2;
        return { rub: want && rnd() < 0.4 + 0.6 * sk.sweepSkill ? C.sweepFull * (1 / 120) : 0 };
      }
      if (st.phase === 'wait') return { press: true };
      return {};
    },
    /** 던지기 하나를 끝까지 굴려 본 점수 (상태는 안 바뀜) */
    tryShot: function (st, a) {
      var c = { stones: st.stones.map(function (s) { return { x: s.x, y: s.y, vx: 0, vy: 0, kind: s.kind, out: s.out, spin: 0 }; }), phase: 'aim', n: st.n, mu: st.mu, curlK: st.curlK, relay: 0, sweep: 0,
        targetOut: st.targetOut, events: [], t: 0, pt: 0, hits: 0, maxSub: 0, tunnel: 0, overlap: 0, slideT: 0, thrown: [], aim: { ang: 0, power: 0, spin: 1 } };
      EV.throwStone(c, a.ang, a.power, a.spin);
      var k = 0; while (c.phase === 'slide' && k < 120 * C.maxSec) { EV.step(c, 1 / 120, {}); k++; }
      return EV.scoreOf(c);
    },
    bestShot: function (st) {
      var H = C.house, best = null, T = st.stones.filter(function (s) { return s.kind === 'target' && !s.out; })[0];
      var cand = [[0, 0], [-16, 0], [16, 0], [0, -14], [0, 14], [-26, 6], [26, 6], [-10, -22], [10, -22]].map(function (o) { return EV.aimAt(st, H.x + o[0], H.y + o[1], 1, 1); });
      if (T && !st.targetOut) { cand.push(EV.aimAt(st, T.x, T.y, 1.35, 1)); cand.push(EV.aimAt(st, T.x, T.y, 1.6, 1)); }
      cand.forEach(function (a) { var sc = EV.tryShot(st, a); if (!best || sc > best.sc) best = { sc: sc, a: a }; });
      return { ang: best.a.ang, power: best.a.power, spin: best.a.spin };
    },
    /** (x,y) 에 멈추는 각·세기 찾기 (휨 보정 포함, 몇 번 되풀이). k = 세기 배수(쳐 내기) */
    aimAt: function (st, x, y, k, spin) {
      var ang = Math.atan2(x - C.hack.x, C.hack.y - y), power = Math.sqrt(2 * st.mu * Math.max(10, C.hack.y - y)) / C.vmax;
      for (var it = 0; it < 4; it++) {
        var p = EV.predict(st, ang, power, spin), e = p[p.length - 1];
        var dy = (C.hack.y - y) - (C.hack.y - e[1]), dx = x - e[0];
        power *= Math.sqrt(Math.max(0.2, (C.hack.y - y) / Math.max(10, C.hack.y - e[1])));
        ang += dx / Math.max(60, C.hack.y - y) * 0.9;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) break;
      }
      return { ang: U.clamp(ang, -C.angMax, C.angMax), power: U.clamp(power * k, 0.05, 1), spin: spin };
    }
  };

  /** 한 돌 움직이기 (마찰·휨). sw = 스위핑 0~1 */
  function move1(st, s, dt, sw) {
    var v = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
    if (v < C.stopV) { s.vx = s.vy = 0; return; }
    var mu = st.mu * (1 - C.sweepMu * sw), dv = mu * dt;
    var ux = s.vx / v, uy = s.vy / v;
    // 휨: 진행 방향에 수직(회전 +1 = 위로 갈 때 오른쪽), 느릴수록 큼. 스위핑하면 덜 휨
    var curl = (s.spin || 0) * st.curlK * (1 - C.sweepCurl * sw) / (1 + v / C.curlV);
    var nv = v - dv;
    if (nv <= 0) { s.vx = s.vy = 0; return; }
    s.vx = ux * nv - uy * curl * dt; s.vy = uy * nv + ux * curl * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
  }
  function physics(st, dt) {
    var S = st.stones, i, j, a, b, maxV = 0;
    for (i = 0; i < S.length; i++) { a = S[i]; if (a.out) continue; var v = Math.sqrt(a.vx * a.vx + a.vy * a.vy); if (v > maxV) maxV = v; }
    var sub = Math.max(1, Math.ceil(maxV * dt / (C.r * 0.4)));
    if (sub > st.maxSub) st.maxSub = sub;
    var h = dt / sub;
    for (var k = 0; k < sub; k++) {
      var p0 = [];
      for (i = 0; i < S.length; i++) { a = S[i]; p0.push([a.x, a.y]); if (a.out) continue; move1(st, a, h, a === st.cur ? Math.min(1, st.sweep) : 0); }
      // 충돌 (같은 질량 원, 반발 rest) + 겹침 풀기
      for (i = 0; i < S.length; i++) for (j = i + 1; j < S.length; j++) {
        a = S[i]; b = S[j]; if (a.out || b.out) continue;
        var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, R2 = 2 * C.r;
        if (d2 < R2 * R2) {
          var d = Math.sqrt(d2) || 0.0001, nx = dx / d, ny = dy / d;
          var rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rv > 0) {
            var jimp = (1 + C.rest) / 2 * rv;
            a.vx -= jimp * nx; a.vy -= jimp * ny; b.vx += jimp * nx; b.vy += jimp * ny;
            if (!a.spin) a.spin = 0; if (!b.spin) b.spin = 0;
            st.hits++;
            st.events.push({ type: 'hit', power: rv, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, kinds: [a.kind, b.kind] });
          }
          var over = R2 - d;
          if (over > st.overlap) st.overlap = over;
          a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2;
        } else {
          // 터널링 감시: 세부 스텝 동안 가장 가까웠던 거리 (직선 이동 가정)
          var ax0 = p0[i][0], ay0 = p0[i][1], bx0 = p0[j][0], by0 = p0[j][1];
          var rx0 = bx0 - ax0, ry0 = by0 - ay0, mx = dx - rx0, my = dy - ry0, mm = mx * mx + my * my;
          if (mm > 0) { var tt = U.clamp(-(rx0 * mx + ry0 * my) / mm, 0, 1), cx = rx0 + mx * tt, cy = ry0 + my * tt; if (cx * cx + cy * cy < (R2 * 0.8) * (R2 * 0.8)) st.tunnel++; }
        }
      }
      // 판 밖 (옆선에 닿음 · 뒷선 넘어감 · 뒤로 나감) → 아웃
      for (i = 0; i < S.length; i++) {
        a = S[i]; if (a.out) continue;
        if (a.x - C.r < C.x0 || a.x + C.r > C.x1 || a.y < C.top || a.y > C.bottom + 20) {
          a.out = true; a.vx = a.vy = 0;
          st.events.push({ type: 'out', kind: a.kind });
          if (a.kind === 'target') { st.targetOut = true; st.events.push({ type: 'targetOut' }); }
        }
      }
      // 목표 스톤이 과녁 밖(판 안)으로 밀려나 멈춤 → 쳐 냄
      for (i = 0; i < S.length; i++) { a = S[i]; if (a.kind === 'target' && !a.out && !st.targetOut && !a.vx && !a.vy && dist(a) > C.rings[3] + C.r) { st.targetOut = true; st.events.push({ type: 'targetOut' }); } }
    }
  }
  EV.physics = physics;

  /* ───────── 그리기 ───────── */
  EV.draw = function (g, st, R, S) {
    var P = G.CONFIG.pal, H = C.house;
    // 얼음 판
    g.fillStyle = P.paper2; g.fillRect(0, 56, 360, 460);
    R.riso(g, function () { g.rect(C.x0, C.top, C.x1 - C.x0, C.bottom - C.top + 10); }, P.ice);
    // 과녁 (청록 · 흰 · 주황 · 흰)
    var cols = [P.orange, P.white, P.teal, P.white];
    for (var i = 3; i >= 0; i--) { g.beginPath(); g.arc(H.x + 1, H.y + 1, C.rings[i], 0, Math.PI * 2); g.fillStyle = i === 3 ? P.teal : i === 1 ? P.orange : P.white; g.fill(); }
    for (i = 3; i >= 0; i--) { g.beginPath(); g.arc(H.x, H.y, C.rings[i], 0, Math.PI * 2); g.strokeStyle = P.ink; g.lineWidth = 1.5; g.stroke(); }
    g.beginPath(); g.arc(H.x, H.y, C.rings[0] * 0.35, 0, Math.PI * 2); g.fillStyle = P.ink; g.fill();
    // 과녁 점수 글씨
    [4, 3, 2, 1].forEach(function (p, k) { R.label(g, String(p), H.x + C.rings[k] - 7, H.y - 3, 10, 'center', 0.7); });
    g.strokeStyle = P.ink; g.lineWidth = 1; g.beginPath(); g.moveTo(C.x0, H.y); g.lineTo(C.x1, H.y); g.moveTo(H.x, C.top); g.lineTo(H.x, C.bottom); g.stroke();
    g.fillStyle = P.ink; g.fillRect(C.x0, C.top - 2, C.x1 - C.x0, 3); g.fillRect(C.x0 - 2, C.top, 3, C.bottom - C.top + 10); g.fillRect(C.x1, C.top, 3, C.bottom - C.top + 10);
    g.fillRect(C.x0, 300, C.x1 - C.x0, 2);   // 호그 선 느낌 (장식)
    // 고스트 (내 최고 판의 돌 자리 30%)
    if (st.ghost && st.ghost.length) { g.save(); g.globalAlpha = 0.3; st.ghost.forEach(function (p) { R.stone(g, p[0], p[1], C.r, P.orange); }); g.restore(); }
    // 가이드 점선 (첫 투 · 조준 중)
    if (st.phase === 'aim') {
      var a = st.aim;
      if (st.n === 0 || S.guideAll) {
        var pts = EV.predict(st, a.ang, Math.max(0.05, a.power), a.spin, 6);
        g.save(); g.setLineDash([3, 5]); g.strokeStyle = P.ink; g.globalAlpha = 0.7; g.lineWidth = 2; g.beginPath(); g.moveTo(C.hack.x, C.hack.y);
        pts.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.stroke(); g.setLineDash([]);
        var e = pts[pts.length - 1]; g.beginPath(); g.arc(e[0], e[1], C.r, 0, Math.PI * 2); g.stroke(); g.restore();
      } else {
        g.save(); g.strokeStyle = P.ink; g.globalAlpha = 0.6; g.lineWidth = 2; g.beginPath(); g.moveTo(C.hack.x, C.hack.y); g.lineTo(C.hack.x + Math.sin(a.ang) * 80, C.hack.y - Math.cos(a.ang) * 80); g.stroke(); g.restore();
      }
    }
    // 돌
    st.stones.forEach(function (s) {
      if (s.out) return;
      var col = s.kind === 'guard' ? P.ink : s.kind === 'target' ? P.pink : P.orange;
      R.stone(g, s.x, s.y, C.r, col, s.kind === 'mine' && (s.vx || s.vy) ? st.t * (s.spin || 1) * 3 : 0);
    });
    // 던질 돌 + 버기 (조준 중: 당긴 만큼 뒤로)
    if (st.phase === 'aim' || st.phase === 'wait') {
      var pw = st.aim.power, bx = C.hack.x - Math.sin(st.aim.ang) * pw * 14, by = C.hack.y + Math.cos(st.aim.ang) * pw * 14;
      R.stone(g, bx, by, C.r, P.orange);
      R.buggi(g, 'green', bx, by + 24, 34, 0, R.POSE.push, 1);
    } else if (st.cur) {
      // 스위핑: 버기가 빗자루(손에 든 소품)로 돌 앞을 문지름
      var s = st.cur, sw = Math.min(1, st.sweep), wob = Math.sin(st.t * 30) * 6 * sw;
      R.buggi(g, 'green', s.x + 24, s.y + 12, 34, 0, R.POSE.sweep(st.t * 14 * (0.3 + sw)), 1);
      R.broom(g, s.x + 8 + wob, s.y - 16, sw);
      if (sw > 0.2) R.label(g, '스위핑!', s.x, s.y - 30, 12, 'center', 0.5 + sw * 0.5, P.teal);
    }
    // 점수·안내
    if (st.targetOut) R.label(g, '분홍 돌 쳐 냄 +' + C.targetBonus, 180, 256, 13, 'center', 1, P.ink, true);
    else if (st.n === 0 && st.phase === 'aim') R.label(g, '분홍 돌을 과녁 밖으로 쳐 내면 +' + C.targetBonus, 180, 256, 12, 'center', 0.8, P.ink, true);
  };
  EV.drawCtrl = function (g, st, R, S) {
    var P = G.CONFIG.pal, y0 = G.CONFIG.ctrlY + 10;
    if (st.phase === 'aim') {
      R.label(g, S.input.dragging ? '놓으면 던져요 · 세기 ' + Math.round(st.aim.power * 100) + '%' : '돌을 뒤로 당겼다 놓기', 180, y0 + 14, 15, 'center');
      R.label(g, 'PC: ←→ 조준 · Space 꾹 세기', 180, y0 + 34, 11, 'center', 0.6);
      R.btn(g, S, 'spin', 20, y0 + 50, 150, 52, st.aim.spin > 0 ? '↻ 오른쪽으로 휨' : '↺ 왼쪽으로 휨', P.teal);
      R.powerBar(g, 190, y0 + 60, 150, 30, st.aim.power);
    } else if (st.phase === 'slide') {
      R.bigPad(g, 20, y0 + 4, 320, 100, '문질러 스위핑! (PC: Space 연타)', st.sweep > 0.2, P.teal);
      g.fillStyle = P.orange; g.fillRect(30, y0 + 90, 300 * Math.min(1, st.sweep), 8);
    } else R.label(g, '탭 = 다음 돌', 180, y0 + 50, 16, 'center');
  };
  EV.hud = function (st) { return '돌 ' + Math.min(st.n + 1, C.throws) + '/' + C.throws + ' · ' + EV.scoreOf(st) + '점'; };
  G.EV.cu = EV;
})(typeof window !== 'undefined' ? window : globalThis);

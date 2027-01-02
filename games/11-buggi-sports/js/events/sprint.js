/* 11번 종목 2 — 달리기 100m. 규칙(init/step/result/bot)은 DOM 없이 node 에서 돈다.
 * 좌우 반 화면 번갈아 탭(←→ / A·D) 또는 「꾹 누르기 리듬」(누름·뗌이 한 발씩). 박자마다 한 발만 받는다(박자 칸):
 *   칸의 첫 발이 박자에 가까울수록 힘이 세고(±50ms = 퍼펙트 스텝), 같은 칸의 나머지 발은 헛발 → 마구 연타보다 박자가 확실히 빠름.
 * 입력 상한: 받은 입력끼리 1/12초보다 가까우면 무효(초당 12회 초과분) (isTrusted·멀티터치는 main.js 입력층에서).
 * 신호 전 입력 = 부정 출발 경고 1번(다시 출발), 그 뒤 신호 전 입력은 무시. */
(function (root) {
  'use strict';
  var G = root.G, C = G.CONFIG.sp, U = G.U;
  function period(st) { var ts = st.signalAt == null ? 0 : Math.max(0, st.t - st.signalAt), k = Math.min(1, ts / C.Pramp); return (C.P0 - (C.P0 - C.Pmin) * k) * st.pScale; }

  var EV = {
    id: 'sp', name: G.CONFIG.names.sp, medals: C.medals, better: 'low', unit: '초',
    /** opt: {mods:{wind,pScale}, relay(m/s), mode:'tap'|'hold', ghost:[거리…]} */
    init: function (seed, opt) {
      opt = opt || {};
      var m = opt.mods || {}, r = U.rng(seed ^ 0x5151);
      var st = { id: 'sp', seed: seed >>> 0, phase: 'set', t: 0, pt: 0, signalAt: null, warned: false, falseT: -9, x: 0, v: 0, D: 0,
        beat: null, accepted: false, lastSide: null, nStep: 0, perfect: 0, streak: 0, react: null, finish: null, done: false,
        acc: [], capped: 0, extra: 0, events: [], samples: [0], wind: m.wind || 0, pScale: m.pScale || 1, relayV: opt.relay || 0,
        mode: opt.mode === 'hold' ? 'hold' : 'tap', ghost: opt.ghost || null, judge: null, rr: r, started: false };
      arm(st);
      return st;
    },
    period: period,
    step: function (st, dt, inp) {
      inp = inp || {};
      st.t += dt; st.pt += dt;
      if (st.done) { st.x += st.v * dt; st.v *= Math.max(0, 1 - 1.5 * dt); return; }
      var steps = inp.steps || [], i;
      if (st.phase === 'set') {
        if (st.t >= st.signalAt) { st.phase = 'go'; st.events.push({ type: 'signal' }); }
        else if (steps.length) {
          st.started = true;
          if (!st.warned) { st.warned = true; st.falseT = st.t; st.events.push({ type: 'false' }); arm(st, true); }
          return;   // 경고 뒤 신호 전 입력은 무시
        }
      }
      if (st.phase === 'go' || st.phase === 'run') {
        if (st.phase === 'run') closeSlots(st);
        for (i = 0; i < steps.length; i++) stepIn(st, steps[i]);
        if (st.phase === 'run') {
          var vt = C.vBase + C.vGain * st.D + st.wind;
          st.v += (vt - st.v) * Math.min(1, C.accel * dt);
          var x0 = st.x; st.x += st.v * dt;
          var ts = st.t - st.signalAt;
          while (st.samples.length * 0.1 <= ts) st.samples.push(+st.x.toFixed(2));
          if (st.x >= C.dist) {
            var frac = (C.dist - x0) / Math.max(1e-6, st.x - x0);
            st.finish = +(ts - dt + frac * dt).toFixed(3); st.done = true; st.phase = 'finish'; st.pt = 0;
            st.events.push({ type: 'finish', time: st.finish });
          } else if (ts > C.maxSec) { st.finish = C.maxSec; st.done = true; st.phase = 'finish'; st.pt = 0; }
        }
      }
    },
    result: function (st) { return { score: st.finish || C.maxSec, unit: '초', better: 'low', text: (st.finish || C.maxSec).toFixed(2) + '초', react: st.react }; },
    fmt: function (v) { return v ? v.toFixed(2) + '초' : '—'; },
    gapText: function (d) { return Math.max(0.01, d).toFixed(2) + '초'; },
    /** 봇 능력치. s 0 처음 … 1 잘함 · rand 무작위 · mash = 초당 n회 마구 연타(박자 무시) */
    skill: function (s, rand, mash) {
      if (mash) return { mash: mash };
      if (rand) return { rand: true };
      return { sd: 0.075 - 0.05 * s, bias: 0.02 * (1 - s), miss: 0.08 * (1 - s), wrong: 0.025 * (1 - s), react: 0.29 - 0.11 * s, reactSd: 0.05 - 0.025 * s };
    },
    bot: function (st, sk, rnd) {
      var b = st.botPlan || (st.botPlan = { next: null, side: 0, slot: null });
      var sides = function () { if (st.mode === 'hold') return 'A'; b.side ^= 1; return b.side ? 'L' : 'R'; };
      if (st.phase === 'set') return {};
      if (sk.mash || sk.rand) {   // 마구 연타: 박자를 보지 않음
        var rate = sk.mash || 5 + rnd() * 6;
        if (b.next == null) b.next = st.signalAt + 0.18 + rnd() * 0.2;
        var out = [];
        while (st.t >= b.next) { out.push(sides()); b.next += (1 / rate) * (sk.rand ? 0.5 + rnd() : 1); }
        return { steps: out };
      }
      if (st.phase === 'go') {
        if (b.next == null) b.next = st.signalAt + Math.max(0.09, sk.react + rnd.normal() * sk.reactSd);
        return st.t >= b.next ? { steps: [sides()] } : {};
      }
      if (st.phase === 'run') {
        if (b.slot !== st.beat) {   // 새 박자 칸: 이번 발 시각을 정함
          b.slot = st.beat; b.fired = false;
          b.skip = rnd() < sk.miss;
          b.next = st.beat + sk.bias + rnd.normal() * sk.sd;
          b.wrong = rnd() < sk.wrong;
        }
        if (!b.fired && !b.skip && st.t >= b.next && !st.accepted) {
          b.fired = true;
          var s = sides(); if (b.wrong && st.mode === 'tap') { b.side ^= 1; s = b.side ? 'L' : 'R'; }
          return { steps: [s] };
        }
      }
      return {};
    }
  };
  function arm(st, again) {
    var r = st.rr;
    st.signalAt = st.t + C.setSec + C.holdMin + r() * (C.holdMax - C.holdMin);
    st.setAt = st.t; st.phase = 'set';
    if (again) st.events.push({ type: 'reset' });
  }
  /** 칸 닫기: 박자 + P/2 가 지났는데 발이 없으면 빈 칸(힘 0) */
  function closeSlots(st) {
    var P = period(st);
    while (st.t >= st.beat + P / 2) {
      if (!st.accepted) drive(st, 0, 'miss');
      st.beat += P; st.accepted = false; P = period(st);
    }
  }
  /** 입력 한 번 (상한 · 박자 칸 · 발 바꾸기) */
  function stepIn(st, side) {
    var t = st.t, a = st.acc;
    // 상한: 받은 입력 사이 간격 ≥ 1/12초 (= 초당 12회 넘는 분은 무효). 자동 연타 30회/초도 사람 한계 10회/초와 같은 수만 들어옴
    if (a.length && t - a[a.length - 1] < 1 / C.capPerSec - 1e-6) { st.capped++; return; }
    a.push(t); if (a.length > 16) a.shift();
    st.started = true;
    if (st.phase === 'go') {   // 첫 발 = 출발 반응
      st.react = +(t - st.signalAt).toFixed(3);
      var imp = st.react <= C.react.gold ? 1 : st.react <= C.react.good ? 0.8 : 0.55;
      st.phase = 'run'; st.v = st.relayV; st.beat = t + period(st); st.accepted = false; st.lastSide = side;
      drive(st, imp, 'start'); st.nStep++;
      st.events.push({ type: 'react', ms: Math.round(st.react * 1000), gold: st.react <= C.react.gold });
      return;
    }
    var P = period(st);
    if (st.accepted || t < st.beat - P / 2) { st.extra++; st.events.push({ type: 'extra' }); return; }   // 이 칸은 이미 한 발 받음 / 칸 사이 = 헛발
    st.accepted = true; st.nStep++;
    var e = t - st.beat, q = Math.max(0, 1 - Math.abs(e) / C.judge), wrong = st.mode === 'tap' && side === st.lastSide;
    st.lastSide = side;
    var perf = Math.abs(e) <= C.perfect, imp = perf ? C.impPerfect : C.impBase + C.impGood * q;
    if (wrong) { drive(st, imp * C.wrongMul, 'wrong', e); st.streak = 0; return; }   // 같은 발 두 번: 힘이 줄어듦 (퍼펙트 아님)
    if (perf) { st.perfect++; st.streak++; drive(st, imp, 'perfect', e); }
    else { st.streak = 0; drive(st, imp, q > 0 ? 'good' : 'off', e); }
  }
  function drive(st, imp, kind, e) {
    st.D += C.ema * (imp - st.D);
    st.judge = { kind: kind, t: st.t, e: e || 0 };
    if (kind !== 'miss') st.events.push({ type: 'step', kind: kind, streak: st.streak, side: st.lastSide });
    else st.streak = 0;
  }

  /* ───────── 그리기 ───────── */
  var PX = 24, PLAYER_X = 104;
  var LANES = [{ y: 262, h: 38 }, { y: 300, h: 41 }, { y: 341, h: 44 }, { y: 385, h: 47 }, { y: 432, h: 52 }];   // 먼 줄 → 가까운 줄 (내 줄 = 맨 앞)
  /** 라이벌 위치: 기록 T 초로 100m 를 달리는 곡선 (신호 0.2초 뒤 출발) */
  function rivalX(T, ts) {
    var tau = 0.9, r0 = 0.2, t = ts - r0; if (t <= 0) return 0;
    var Tr = Math.max(1, T - r0), vmax = C.dist / (Tr - tau * (1 - Math.exp(-Tr / tau)));
    return vmax * (t - tau * (1 - Math.exp(-t / tau)));
  }
  EV.rivalX = rivalX;
  EV.draw = function (g, st, R, S) {
    var P = G.CONFIG.pal, camX = st.x - PLAYER_X / PX, T = S.time, ts = st.signalAt != null && st.phase !== 'set' ? st.t - st.signalAt : 0;
    R.stands(g, 60, 190);
    // 트랙
    R.riso(g, function () { g.rect(0, 246, 360, 270); }, P.orange);
    g.strokeStyle = P.white; g.lineWidth = 2;
    LANES.forEach(function (L) { g.beginPath(); g.moveTo(0, L.y + 0.5); g.lineTo(360, L.y + 0.5); g.stroke(); });
    // 10m 표시 · 출발선 · 결승선
    for (var m = 0; m <= C.dist; m += 10) {
      var mx = (m - camX) * PX; if (mx < -30 || mx > 400) continue;
      g.fillStyle = m === C.dist ? P.ink : 'rgba(255,255,255,0.75)';
      if (m === C.dist) { for (var k = 0; k < 14; k++) { g.fillStyle = k % 2 ? P.ink : P.white; g.fillRect(mx - 4, 246 + k * 19, 8, 19); } }
      else g.fillRect(mx - 1, 250, 2, 262);
      if (m > 0 && m < C.dist) R.label(g, m + 'm', mx, 258, 11, 'center', 0.9, P.white);
    }
    // 고스트 (내 최고 30%)
    var ghostX = null;
    if (st.ghost && st.ghost.length > 1 && ts > 0) { var gi = Math.min(st.ghost.length - 1, ts / 0.1), g0 = st.ghost[Math.floor(gi)], g1 = st.ghost[Math.min(st.ghost.length - 1, Math.floor(gi) + 1)]; ghostX = g0 + (g1 - g0) * (gi - Math.floor(gi)); }
    // 라이벌 4명 (먼 줄부터) + 나
    var riv = S.rivalsSp || [];
    for (var l = 0; l < 4; l++) {
      var rv = riv[l]; if (!rv) continue;
      var rx = st.phase === 'set' ? 0 : rivalX(rv.T, ts), L2 = LANES[l];
      R.char(g, rv.look, (rx - camX) * PX, L2.y + L2.h - 4 - L2.h * 0.55, L2.h * 1.1, 0, R.POSE.run(rx * 2.4 + l), 1);
    }
    var Lp = LANES[4];
    var ph = Lp.h * 1.15, pcy = Lp.y + Lp.h - 4 - ph * 0.5;
    if (ghostX != null) { g.save(); g.globalAlpha = 0.3; R.buggi(g, 'green', (ghostX - camX) * PX, pcy, ph, 0, R.POSE.run(ghostX * 2.4), 1); g.restore(); R.label(g, '내 최고', (ghostX - camX) * PX, pcy - ph * 0.62, 10, 'center', 0.45); }
    var run = st.phase === 'run' || st.phase === 'finish';
    R.dust(g, PLAYER_X - 12, Lp.y + Lp.h - 6, run ? Math.min(1, st.v / 11) : 0, T);
    R.buggi(g, 'green', PLAYER_X, pcy - (run ? Math.abs(Math.sin(st.x * 2.4)) * 3 : 0), ph, run ? 0.08 : 0, run ? R.POSE.run(st.x * 2.4) : R.POSE.crouch, 1);
    // 글자
    if (st.phase === 'set') {
      var tt = st.t - st.setAt;
      R.label(g, tt < C.setSec ? '제자리에…' : '차렷…', 180, 140, 28, 'center', 1, P.ink, true);
      if (st.warned && st.t - st.falseT < 2.2) R.label(g, '부정 출발! 딱 한 번 봐줄게요', 180, 178, 16, 'center', 1, P.orange, true);
    } else if (st.phase === 'go' && ts < 1.2) R.label(g, '탁!', 180, 140, 40, 'center', 1, P.orange, true);
    if (st.react != null && ts < 2.6) R.label(g, '반응 ' + st.react.toFixed(3) + '초', 180, 184, 17, 'center', 1, st.react <= C.react.gold ? P.gold : P.ink, st.react <= C.react.gold);
    if (st.judge && st.t - st.judge.t < 0.45 && st.judge.kind !== 'start') {
      var jk = st.judge.kind, jt = jk === 'perfect' ? '퍼펙트 스텝!' + (st.streak > 1 ? ' ×' + st.streak : '') : jk === 'good' ? '좋아요' : jk === 'wrong' ? '같은 발!' : jk === 'miss' ? '박자 놓침' : '박자 밖';
      R.label(g, jt, 180, 214 - (st.t - st.judge.t) * 20, jk === 'perfect' ? 20 : 15, 'center', 1 - (st.t - st.judge.t) * 1.6, jk === 'perfect' ? P.orange : P.ink, true);
    }
    if (st.phase === 'finish') R.label(g, st.finish.toFixed(2) + '초', 180, 150, 34, 'center', 1, P.ink, true);
  };
  /** 아래 조작: 좌·우 발판 (또는 꾹 누르기 한 판) + 박자 링 */
  EV.drawCtrl = function (g, st, R, S) {
    var P = G.CONFIG.pal, y0 = G.CONFIG.ctrlY + 10, h = 104, per = period(st);
    var tb = st.phase === 'run' ? st.beat - st.t : st.phase === 'go' ? 0 : 1, ring = Math.max(0, Math.min(1, tb / per));
    if (st.mode === 'hold') {
      var held = S.input.hold;
      R.bigPad(g, 20, y0, 320, h, held ? '박자에 떼기' : '박자에 누르기', held, P.teal);
      if (st.phase === 'run' || st.phase === 'go') R.beatRing(g, 180, y0 + h / 2, ring, st.judge && st.t - st.judge.t < 0.15 && st.judge.kind === 'perfect');
      R.label(g, '꾹 누르기 리듬', 180, y0 - 4, 11, 'center', 0.7);
      return;
    }
    var next = st.lastSide === 'L' ? 'R' : st.lastSide === 'R' ? 'L' : null;
    [['L', 14, '왼발'], ['R', 186, '오른발']].forEach(function (a) {
      var on = S.input.flashSide === a[0] && S.time - S.input.flashAt < 0.1;
      R.bigPad(g, a[1], y0, 160, h, a[2], on, next === a[0] || next == null ? P.orange : P.paper2);
      if ((st.phase === 'run' && next === a[0]) || (st.phase === 'go' && !next)) R.beatRing(g, a[1] + 80, y0 + h / 2, ring, st.judge && st.t - st.judge.t < 0.15 && st.judge.kind === 'perfect');
    });
  };
  EV.hud = function (st) { var ts = st.signalAt != null && st.phase !== 'set' ? Math.max(0, (st.finish || st.t - st.signalAt)) : 0; return Math.min(100, st.x).toFixed(0) + 'm / 100m · ' + ts.toFixed(2) + '초'; };
  G.EV.sp = EV;
})(typeof window !== 'undefined' ? window : globalThis);

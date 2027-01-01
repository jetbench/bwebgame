/* 규칙·물리 (DOM 없음 → node 봇이 그대로 씀). 상태 = 객체 하나(st). 그림·소리는 st.events 를 읽어 낸다.
 * 차: 속도 방향이 차 방향을 따라가는 빠르기(접지)를 드리프트 때 낮춤 → 뒤가 미끄러지고, 반대로 꺾으면(카운터) 각이 줄어든다.
 * 벽: 코스 가장자리에서 밀어내고 바깥 방향 속도만 지움 + 차 머리를 코스 쪽으로 살짝 → 벽에 끼지 않음.
 * AI: 코스 위 거리 s 를 따라 달리는 차(곡률 → 한계 속도). 나와 너무 벌어지면 살짝 당기고 늦춤(±5%, 눈에 안 띄게).
 * 바퀴: 체크포인트 3개(1/4·2/4·3/4)를 순서대로 지나고 결승선을 앞으로 넘어야 인정 → 결승선 뒤로 넘었다 다시 넘는 꼼수 없음.
 * 드리프트 체인: 끝나고 1.2초 안에 다음 드리프트 → 배수 +1 (×1~×5), 못 들어가면 끊김. 끝날 때 게이지 1칸 이상이면 미니 터보 자동. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG, P = C.phys, D = C.drift, B = C.boost, AI = C.ai;
  var angDiff = G.track.angDiff, DEG = Math.PI / 180;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function carDef(id) { for (var i = 0; i < C.cars.length; i++) if (C.cars[i].id === id) return C.cars[i]; return C.cars[0]; }

  /** 새 판. mode: race | ta | drift. opt: {car, paint, seed, first(처음 하는 사람), ghost(타임어택 고스트 프레임)} */
  function newRace(T, mode, opt) {
    opt = opt || {};
    var R = G.track.rng(opt.seed || 1);
    var def = carDef(opt.car);
    var st = {
      T: T, mode: mode, t: 0, phase: 'count', count: C.countdown, over: false, events: [],
      laps: mode === 'drift' ? 0 : (opt.laps || (opt.first ? C.lapsFirst : C.laps)), first: !!opt.first,
      score: 0, bestCombo: 0, bestDrift: 0, drifts: 0, fails: 0, wallHits: 0, boosts: 0,
      lapTimes: [], lapStart: 0, finishT: 0, place: 0, firstDriftT: -1, firstBoostT: -1, firstDriftStartT: -1,
      tut: opt.first ? 'gas' : null, R: R, minis: 0, chainBreaks: 0, bestMult: 1
    };
    st.cps = []; for (var q = 1; q <= C.checkpoints; q++) st.cps.push(T.L * q / (C.checkpoints + 1));
    var grid = mode === 'race' ? 4 : 0;   // 나는 5대 중 4번째 칸 (앞차를 따라잡는 재미)
    var startS = 12;
    var me = makeCar(T, def, startS + (mode === 'race' ? 0 : 20), mode === 'race' ? -3 : 0);
    me.paint = opt.paint || C.paints[0]; me.isMe = true; me.name = '버기';
    st.me = me;
    st.ais = [];
    if (mode === 'race') {
      for (var k = 0; k < C.aiCount; k++) {
        var rowS = startS + 34 - k * 9 + (k >= 3 ? -18 : 0);
        var lane = (k % 2 ? 1 : -1) * 3.2;
        var sk = k / (C.aiCount - 1);
        st.ais.push({
          s: rowS, lap: 0, v: 0, off: lane, lane: lane, offT: lane, name: AI.names[k], paint: AI.colors[k], shape: ['gt', 'kart', 'wagon', 'rocket'][k % 4],
          top: AI.top[0] + (AI.top[1] - AI.top[0]) * (1 - sk) * (0.85 + R() * 0.3), lat: (AI.latAcc[0] + (AI.latAcc[1] - AI.latAcc[0]) * (1 - sk) * (0.8 + R() * 0.4)) * (T.city.aiK || 1),
          done: false, finishT: 0, x: 0, y: 0, a: 0, slip: 0, drift: 0, boostT: 0, boostCd: 4 + R() * 6, id: k, wob: R() * 6
        });
      }
      st.ais.forEach(function (a) { aiPlace(T, a); });
    }
    me.lapS0 = me.s;
    st.ghost = opt.ghost || null;
    st.rec = [];        // 고스트 기록 (10Hz [x, y, a])
    st.recT = 0;
    return st;
  }
  function makeCar(T, def, s, off) {
    var p = T.at(s);
    return {
      def: def, x: p.x + p.nx * off, y: p.y + p.ny * off, a: p.a, vx: 0, vy: 0, steer: 0, speed: 0, slip: 0,
      drifting: false, driftT: 0, rel: 0, pts: 0, maxSlip: 0, combo: 0, comboT: 0, gauge: 0, boostT: 0,
      idx: p.i, s: s, lap: 0, total: s, prevS: s, back: 0, stuck: 0, wrong: 0, wallT: 0, reset: 0, gasT: 0, failFlash: 0, cp: 0, mult: 1
    };
  }
  function aiPlace(T, a) {
    var p = T.at(a.s);
    a.x = p.x + p.nx * a.off; a.y = p.y + p.ny * a.off; a.a = p.a + a.slip; a.k = p.k; a.w = p.w;
  }
  function ev(st, type, data) { st.events.push({ type: type, t: st.t, d: data || null }); }

  // ───── 내 차 물리 ─────
  function stepCar(st, c, inp, dt) {
    var T = st.T, def = c.def;
    var dirx = Math.cos(c.a), diry = Math.sin(c.a);
    var speed = Math.hypot(c.vx, c.vy);
    var vf = c.vx * dirx + c.vy * diry;
    c.steer += (clamp(inp.steer || 0, -1, 1) - c.steer) * Math.min(1, dt * P.steerIn);
    var av = Math.abs(vf);
    var yawMax = P.yaw * clamp(av / P.yawLow, 0, 1) / (1 + av / P.yawFall);
    var yaw = c.steer * yawMax * (vf < -0.5 ? -1 : 1);
    var driftK = c.drifting ? 1 : c.rel > 0 ? c.rel / P.recover : 0;
    yaw *= 1 + (P.driftYaw * def.drift - 1) * driftK;
    // 드리프트 도우미: 각이 너무 커지면 돌리는 힘을 덜어 줌 (스핀 없음)
    var slipAbs = Math.abs(c.slip) / DEG;
    if (slipAbs > P.assistDeg && Math.sign(yaw) === Math.sign(-c.slip)) yaw *= clamp(1 - (slipAbs - P.assistDeg) / (P.maxSlipDeg - P.assistDeg), 0.05, 1);
    c.a += yaw * dt;

    // 드리프트 시작·끝
    if (!c.drifting && inp.drift && Math.abs(c.steer) > 0.25 && speed > P.driftMinSpeed && vf > 0) {
      c.drifting = true; c.driftT = 0; c.pts = 0; c.maxSlip = 0; c.rel = 0; c.dir = c.steer > 0 ? 1 : -1;
      c.a += c.dir * P.driftKick * def.drift;
      ev(st, 'driftStart', { dir: c.dir });
      if (st.firstDriftStartT < 0) st.firstDriftStartT = st.t;
      if (st.tut === 'drift') st.tut = 'drifting';
    }
    if (c.drifting) {
      c.driftT += dt;
      var end = speed < 8 || vf < 0 || (Math.abs(c.slip) < P.driftEndDeg * DEG && (!inp.drift || (c.driftT > 0.45 && Math.abs(c.steer) < 0.2)));
      if (!inp.drift && c.driftT > 0.15) { c.rel = P.recover; c.drifting = false; }
      else if (end && c.driftT > 0.25) { c.rel = 0; c.drifting = false; }
    }
    if (c.rel > 0) c.rel = Math.max(0, c.rel - dt);

    // 속도 방향이 차 방향을 따라감 (접지)
    var trac = c.drifting ? P.driftTrac / def.drift : def.grip - (def.grip - P.driftTrac) * (c.rel / P.recover) * 0.8;
    if (speed > 0.4) {
      var va = Math.atan2(c.vy, c.vx), target = vf >= -0.3 ? c.a : c.a + Math.PI;
      var d = angDiff(target, va), k = 1 - Math.exp(-trac * dt);
      // 미끄럼 각 상한
      var nd = d * (1 - k), lim = P.maxSlipDeg * DEG;
      if (nd > lim) nd = lim; else if (nd < -lim) nd = -lim;
      va = target - nd;
      var sl = Math.sin(nd);
      speed *= 1 - P.slipScrub * sl * sl * dt * (c.drifting ? 0.55 : 1);
      c.vx = Math.cos(va) * speed; c.vy = Math.sin(va) * speed;
    }
    c.slip = speed > 3 && vf > 0 ? angDiff(c.a, Math.atan2(c.vy, c.vx)) : 0;

    // 가속·감속·부스터
    var boosting = c.boostT > 0;
    var top = def.top * (boosting ? B.topK * (0.9 + 0.1 * def.boost) : 1);
    var thrust = 0;
    if (inp.gas) { var f = clamp(vf / top, 0, 1.2); thrust = def.acc * (1 - f * f) * (f > 1 ? -1 : 1); c.gasT += dt; }
    if (boosting) { thrust += B.acc * def.boost * (vf < top ? 1 : 0); c.boostT -= dt; if (c.boostT <= 0) ev(st, 'boostEnd'); }
    if (inp.brake) thrust += vf > 0.8 ? -P.brake : -def.acc * 0.6;
    if (c.drifting) thrust -= P.driftBrake;
    c.vx += dirx * thrust * dt; c.vy += diry * thrust * dt;
    if (vf < -P.reverseTop) { var sc = -P.reverseTop / vf; c.vx *= sc; c.vy *= sc; }
    // 굴림 저항 + 공기
    var sp2 = Math.hypot(c.vx, c.vy);
    if (sp2 > 0) {
      var loss = (P.roll + P.drag * sp2 * 0.12) * dt * (inp.gas || boosting ? 0.35 : 1);
      var ns = Math.max(0, sp2 - loss); c.vx *= ns / sp2; c.vy *= ns / sp2;
    }
    // 부스터 켜기 (누를 때 한 번)
    if (inp.boost && !c._boostHeld && c.gauge >= B.cell - 0.01 && c.boostT <= 0.2 && st.phase === 'run') {
      c.gauge -= B.cell; c.boostT = B.sec; st.boosts++; ev(st, 'boost');
      if (st.firstBoostT < 0) st.firstBoostT = st.t;
      if (st.tut === 'boost') st.tut = 'done';
    }
    c._boostHeld = !!inp.boost;

    c.x += c.vx * dt; c.y += c.vy * dt;
    c.speed = Math.hypot(c.vx, c.vy);

    // 벽 (코스 가장자리)
    var nr = T.nearest(c.x, c.y, c.idx);
    c.idx = nr.i;
    var limW = nr.w / 2 - P.carHalfW;
    if (Math.abs(nr.off) > limW) {
      var sg = nr.off > 0 ? 1 : -1, push = Math.abs(nr.off) - limW;
      c.x -= nr.nx * sg * push; c.y -= nr.ny * sg * push;
      var vn = (c.vx * nr.nx + c.vy * nr.ny) * sg;
      if (vn > 0) {
        c.vx -= nr.nx * sg * vn * (1 + P.wallBounce); c.vy -= nr.ny * sg * vn * (1 + P.wallBounce);
        var lossK = 1 - Math.min(P.wallLossMax, vn * P.wallLoss);
        c.vx *= lossK; c.vy *= lossK;
        if (vn > 1.5 && c.wallT <= 0) { ev(st, 'wall', { v: vn, x: c.x + nr.nx * sg * 1.1, y: c.y + nr.ny * sg * 1.1 }); st.wallHits++; c.wallT = 0.25; }
        if (c.drifting && vn > D.failImpact) failDrift(st, c);
      }
      // 차 머리를 코스 쪽으로 (끼임 방지)
      var hd = angDiff(nr.a, c.a);
      if (Math.abs(hd) > 0.35 && Math.abs(hd) < 2.6) c.a += hd * 0.04;
      c.speed = Math.hypot(c.vx, c.vy);
    }
    if (c.wallT > 0) c.wallT -= dt;

    // 진행 (바퀴)
    var sNow = nr.s, L = T.L, ds = sNow - c.prevS;
    // 체크포인트 (앞으로 지날 때만, 순서대로)
    if (c.cp < st.cps.length && ds > 0 && ds < L / 2 && c.prevS < st.cps[c.cp] && sNow >= st.cps[c.cp]) { c.cp++; ev(st, 'cp', { n: c.cp }); }
    if (ds < -L / 2 && c.cp >= st.cps.length) { c.lap++; c.cp = 0; lapCross(st, c); }
    c.prevS = sNow; c.s = sNow;
    c.total = c.lap * L + (c.cp === 0 && sNow > L * 0.75 ? sNow - L : sNow);
    // 역주행 · 멈춤 → 코스 위로 되돌림
    var travel = c.speed > 2 ? Math.atan2(c.vy, c.vx) : c.a;
    var wrong = Math.abs(angDiff(travel, nr.a)) > 2.0 && c.speed > 4;
    c.wrong = wrong ? c.wrong + dt : Math.max(0, c.wrong - dt * 2);
    var facing = Math.abs(angDiff(c.a, nr.a));
    if ((c.speed < 3 && (facing > 1.7 || (inp.gas && c.gasT > 1))) || c.wrong > 4) c.stuck += dt; else c.stuck = Math.max(0, c.stuck - dt);
    if (c.speed > 6) c.gasT = 0;
    if (c.stuck > P.stuckSec || inp.reset) resetCar(st, c, nr);

    // 드리프트 점수·게이지
    var sd = Math.abs(c.slip) / DEG;
    if ((c.drifting || c.pts > 0 || sd > 18) && sd > D.scoreDeg && c.speed > 12) {
      var kmh = c.speed * 3.6;
      c.pts += kmh * Math.pow(sd / 30, 1.15) * D.scoreK * dt;
      c.gauge = Math.min(100, c.gauge + (sd / 30) * D.gaugeK * def.boost * dt);
      c.maxSlip = Math.max(c.maxSlip, sd);
      c.comboT = D.comboSec;
    } else if (!c.drifting && c.pts > 0) {
      endDrift(st, c, false);
    }
    if (!c.drifting && c.pts <= 0 && c.comboT > 0) { c.comboT -= dt; if (c.comboT <= 0 && c.combo > 0) { ev(st, 'chainBreak', { combo: c.combo, mult: c.mult }); st.chainBreaks++; c.combo = 0; c.mult = 1; } }
    if (c.failFlash > 0) c.failFlash -= dt;
  }
  function endDrift(st, c, failed) {
    if (c.pts < 30) { c.pts = 0; return; }
    var mult = Math.min(D.multMax, 1 + c.combo);
    var bank = Math.round(c.pts * mult);
    st.score += bank; st.drifts++;
    st.bestDrift = Math.max(st.bestDrift, bank);
    c.combo++; st.bestCombo = Math.max(st.bestCombo, c.combo);
    c.comboT = D.comboSec;
    var next = Math.min(D.multMax, 1 + c.combo);
    if (next > c.mult) ev(st, 'multUp', { mult: next });
    c.mult = next; st.bestMult = Math.max(st.bestMult, mult);
    var grade = null; for (var g = 0; g < D.grades.length; g++) if (bank >= D.grades[g][0]) grade = D.grades[g][1];
    if (st.firstDriftT < 0) {
      st.firstDriftT = st.t;
      // 첫 드리프트 = 부스터 한 칸 보장 → 바로 「쾅」
      if (c.gauge < B.firstFill) c.gauge = B.firstFill;
      if (st.tut) st.tut = 'boost';
    }
    ev(st, 'driftEnd', { pts: bank, raw: Math.round(c.pts), mult: mult, combo: c.combo, grade: grade, slip: c.maxSlip });
    c.pts = 0; c.maxSlip = 0;
    // 미니 터보 자동 (게이지 1칸 이상)
    if (B.auto && c.gauge >= B.cell - 0.01 && c.boostT <= 0.2 && st.phase === 'run') {
      c.gauge -= B.cell; c.boostT = B.miniSec; st.boosts++; st.minis++; ev(st, 'boost', { mini: true });
      if (st.firstBoostT < 0) st.firstBoostT = st.t;
      if (st.tut === 'boost') st.tut = 'done';
    }
  }
  function failDrift(st, c) {
    // 처음 하는 사람의 첫 드리프트는 벽에 닿아도 인정 (첫 미니 터보를 꼭 보게)
    if (st.first && st.firstDriftT < 0 && c.pts > 0) { c.drifting = false; c.rel = P.recover; endDrift(st, c, false); return; }
    if (c.pts > 0) ev(st, 'driftFail', { pts: Math.round(c.pts), mult: c.mult });
    c.pts = 0; c.combo = 0; c.comboT = 0; c.mult = 1; c.drifting = false; c.rel = P.recover; st.fails++; c.failFlash = 0.6;
  }
  function resetCar(st, c, nr) {
    var p = st.T.at(nr.s + 4);
    c.x = p.x; c.y = p.y; c.a = p.a; c.vx = Math.cos(p.a) * 10; c.vy = Math.sin(p.a) * 10; c.stuck = 0; c.wrong = 0; c.drifting = false; c.pts = 0; c.idx = p.i; c.gasT = 0;
    c.reset++; ev(st, 'reset');
  }
  function lapCross(st, c) {
    if (st.mode === 'drift') return;
    if (c.lap < 1) return;
    var lt = st.t - st.lapStart; st.lapStart = st.t;
    st.lapTimes.push(lt);
    ev(st, 'lap', { lap: c.lap, t: lt });
    if (c.lap >= st.laps) finish(st);
  }
  function finish(st) {
    if (st.over) return;
    st.over = true; st.phase = 'done'; st.finishT = st.t;
    if (st.me.drifting || st.me.pts > 0) { st.me.drifting = false; endDrift(st, st.me, false); }
    if (st.mode === 'race') {
      // 못 들어온 AI 는 지금 빠르기로 남은 거리 계산
      var L = st.T.L, need = st.laps * L;
      st.ais.forEach(function (a) { if (!a.done) { var left = need - (a.lap * L + a.s); a.finishT = st.t + Math.max(0, left) / Math.max(20, a.v * 0.95); } });
      var times = st.ais.map(function (a) { return a.finishT; });
      st.place = 1 + times.filter(function (t) { return t < st.finishT; }).length;
    }
    ev(st, 'finish');
  }

  // ───── AI ─────
  function stepAI(st, a, dt) {
    var T = st.T, me = st.me, L = T.L;
    var ca = T.curvAhead(a.s + 4, 14 + a.v * 0.8);
    var vt = Math.min(a.top, T.limitSpeed(a.s + 2, a.lat, AI.brake * 0.7, 30 + a.v * 1.4));
    if (a.boostT > 0) { vt *= 1.12; a.boostT -= dt; }
    else { a.boostCd -= dt; if (a.boostCd <= 0 && ca.k < 0.01) { a.boostT = 1.2; a.boostCd = 7 + st.R() * 7; } }
    // 고무줄 (나와 거리)
    var total = a.lap * L + a.s, gap = total - me.total;
    if (st.mode === 'race' && !a.done) {
      if (gap > AI.rubberGap) vt *= 1 - AI.rubberK * Math.min(1, (gap - AI.rubberGap) / 80);
      else if (gap < -AI.rubberGap) vt *= 1 + AI.rubberK * Math.min(1, (-gap - AI.rubberGap) / 80);
    }
    if (st.first && st.mode === 'race') vt *= 0.93;   // 처음 하는 사람의 첫 판은 조금 느긋하게
    // 앞차 (같은 차선)
    var ahead = 1e9, aheadOff = 0;
    function check(s2, off2) { var d = s2 - total; if (d < -L / 2) d += L; if (d > 0 && d < 12 && Math.abs(off2 - a.off) < 2.8 && d < ahead) { ahead = d; aheadOff = off2; } }
    st.ais.forEach(function (b) { if (b !== a) check(b.lap * L + b.s, b.off); });
    check(me.total, nearestOff(st));
    var w = T.pts[Math.min(T.n - 1, T.at(a.s).i)].w, lim = w / 2 - 1.5;
    // 차선: 코너 안쪽으로 살짝, 앞차가 있으면 옆으로
    var inside = ca.sign * Math.min(1, ca.k * 22) * (lim * 0.55);
    a.offT = clamp(a.lane * 0.45 + inside, -lim, lim);
    if (ahead < 12) { a.offT = clamp(aheadOff + (a.off >= aheadOff ? 3.2 : -3.2), -lim, lim); if (ahead < 5) vt = Math.min(vt, a.v * 0.97); }
    a.off += clamp(a.offT - a.off, -4 * dt, 4 * dt);
    a.off = clamp(a.off, -lim, lim);
    var accel = a.v < vt ? AI.acc * (1 - a.v / (a.top * 1.3)) : -AI.brake;
    a.v = Math.max(0, a.v + accel * dt);
    if (a.v > vt && accel < 0) a.v = Math.max(vt, a.v);
    var ps = a.s;
    a.s += a.v * dt;
    if (a.s >= L) { a.s -= L; a.lap++; if (st.mode === 'race' && a.lap >= st.laps && !a.done) { a.done = true; a.finishT = st.t; ev(st, 'aiFinish', { id: a.id }); } }
    // 보이는 드리프트 각: 빡빡한 코너에서 꼬리가 바깥으로
    var here = T.at(a.s), lat = a.v * a.v * Math.abs(here.k);
    var sl = lat > 9 ? here.k > 0 ? 1 : -1 : 0;
    var tgt = sl * Math.min(0.5, (lat - 9) * 0.035);
    a.slip += (tgt - a.slip) * Math.min(1, dt * 4);
    a.drift = Math.abs(a.slip) > 0.12 ? 1 : 0;
    aiPlace(T, a);
  }
  function nearestOff(st) { var nr = st.T.nearest(st.me.x, st.me.y, st.me.idx); return nr.off; }

  /** 나 ↔ AI 부딪힘 (원 두 개) */
  function collide(st) {
    var me = st.me, R2 = P.carR * 2;
    st.ais.forEach(function (a) {
      var dx = me.x - a.x, dy = me.y - a.y, d = Math.hypot(dx, dy);
      if (d < R2 && d > 0.01) {
        var nx = dx / d, ny = dy / d, push = (R2 - d);
        me.x += nx * push * 0.6; me.y += ny * push * 0.6;
        var avx = Math.cos(a.a) * a.v, avy = Math.sin(a.a) * a.v;
        var rel = (me.vx - avx) * nx + (me.vy - avy) * ny;
        if (rel < 0) { me.vx -= nx * rel * 0.8; me.vy -= ny * rel * 0.8; a.v = Math.max(0, a.v + rel * 0.25); }
        // AI 는 옆으로 밀림
        var p = st.T.at(a.s); var side = -(nx * p.nx + ny * p.ny);
        a.off += side * push * 0.4;
        if (-rel > 2.5) ev(st, 'bump', { v: -rel, x: (me.x + a.x) / 2, y: (me.y + a.y) / 2 });
      }
    });
  }

  /** 한 칸 계산. inp = {steer, gas, brake, drift, boost, reset} */
  function step(st, inp, dt) {
    st.events.length = 0;
    if (st.phase === 'count') {
      st.count -= dt;
      var c0 = Math.ceil(st.count + dt), c1 = Math.ceil(st.count);
      if (c1 !== c0 && c1 > 0) ev(st, 'count', { n: c1 });
      if (st.count <= 0) { st.phase = 'run'; st.t = 0; st.lapStart = 0; ev(st, 'go'); if (st.tut === 'gas') st.tut = 'drift'; }
      return st;
    }
    if (st.phase === 'done') {
      // 결과 뒤에도 차는 굴러감 (AI 는 계속)
      stepCar(st, st.me, { steer: 0, gas: false, brake: true }, dt);
      st.ais.forEach(function (a) { stepAI(st, a, dt); });
      st.t += dt;
      return st;
    }
    st.t += dt;
    stepCar(st, st.me, inp, dt);
    for (var i = 0; i < st.ais.length; i++) stepAI(st, st.ais[i], dt);
    if (st.ais.length) collide(st);
    // 고스트 기록 10Hz
    st.recT -= dt;
    if (st.recT <= 0) { st.recT += 0.1; st.rec.push([Math.round(st.me.x * 10) / 10, Math.round(st.me.y * 10) / 10, Math.round(st.me.a * 100) / 100, Math.round(st.me.total * 10) / 10]); }
    if (st.mode === 'drift' && st.t >= C.driftSec) finish(st);
    // 순위
    if (st.mode === 'race') {
      var me = st.me, L = st.T.L, ahead = 0;
      st.ais.forEach(function (a) { if ((a.done && !st.over) || a.lap * L + a.s > me.total) ahead++; });
      st.pos = ahead + 1;
    }
    return st;
  }
  /** 고스트 그 시각 자리 (10Hz 보간) */
  function ghostAt(frames, t) {
    if (!frames || !frames.length) return null;
    var f = t / 0.1, i = Math.floor(f);
    if (i >= frames.length - 1) return null;
    if (i < 0) i = 0;
    var a = frames[i], b = frames[i + 1], k = f - i;
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, a: a[2] + angDiff(b[2], a[2]) * k };
  }
  /** 메달 (타임 어택 시간 · 드리프트 점수) → 'gold' | 'silver' | 'bronze' | null */
  function medal(city, mode, v) {
    var m = city.medals;
    if (mode === 'race') return v === 1 ? 'gold' : v === 2 ? 'silver' : v === 3 ? 'bronze' : null;
    if (mode === 'ta') { if (v <= m.ta[2]) return 'gold'; if (v <= m.ta[1]) return 'silver'; if (v <= m.ta[0]) return 'bronze'; return null; }
    if (mode === 'drift') { if (v >= m.drift[2]) return 'gold'; if (v >= m.drift[1]) return 'silver'; if (v >= m.drift[0]) return 'bronze'; return null; }
    return null;
  }
  function coinsFor(city, st) {
    if (st.mode === 'race') return C.coins.race[st.place - 1] || 0;
    var md = medal(city, st.mode, st.mode === 'ta' ? st.finishT : st.score);
    return C.coins[st.mode][md || 'none'];
  }

  /** 고스트가 거리 total 에 닿은 시각 (없으면 -1) → 나와 시간 차 */
  function ghostTimeAt(frames, total) {
    if (!frames || !frames.length || frames[0].length < 4) return -1;
    var lo = 0, hi = frames.length - 1;
    if (frames[hi][3] < total) return -1;
    while (lo < hi) { var m = (lo + hi) >> 1; if (frames[m][3] < total) lo = m + 1; else hi = m; }
    if (lo === 0) return 0;
    var a = frames[lo - 1], b = frames[lo], k = (total - a[3]) / Math.max(0.01, b[3] - a[3]);
    return (lo - 1 + k) * 0.1;
  }
  G.core = { ghostTimeAt: ghostTimeAt, newRace: newRace, step: step, carDef: carDef, ghostAt: ghostAt, medal: medal, coinsFor: coinsFor, clamp: clamp };
})(typeof window !== 'undefined' ? window : globalThis);

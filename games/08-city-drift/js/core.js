/* 규칙·물리 (DOM 없음 → node 봇이 그대로 씀). 상태 = 객체 하나(st). 그림·소리는 st.events 를 읽어 낸다.
 * 차: 속도 방향이 차 방향을 따라가는 빠르기(접지)를 드리프트 때 낮춤 → 뒤가 미끄러지고, 반대로 꺾으면(카운터) 각이 줄어든다.
 * 벽: 코스 가장자리에서 밀어내고 바깥 방향 속도만 지움 + 차 머리를 코스 쪽으로 살짝 → 벽에 끼지 않음.
 * AI: 코스 위 거리 s 를 따라 달리는 차(곡률 → 한계 속도). 나와 너무 벌어지면 살짝 당기고 늦춤(±5%, 눈에 안 띄게).
 * 바퀴: 체크포인트 3개(1/4·2/4·3/4)를 순서대로 지나고 결승선을 앞으로 넘어야 인정 → 결승선 뒤로 넘었다 다시 넘는 꼼수 없음.
 * v0.2 카트 손맛: 즉시 꺾임 · 짧은 미끄럼 · 드리프트 키 = 차체가 휙 돌고 좌우로 각 조절 · 떼면 바로 펴짐.
 * 게이지: 드리프트 중에만 참(짧은 드리프트도 덤) → 100 = 부스터 1개 저장(최대 2) → 부스터 키로 씀.
 * 순간 부스트: 드리프트를 뗀 뒤 창(키보드 0.2~0.4초 · 터치 0.3~0.5초) 안에 가속 키를 (다시) 누르면(터치: inp.kick) 짧게 확.
 * 드리프트 체인: 끝나고 1.2초 안에 다음 드리프트 → 배수 +1 (×1~×5), 못 들어가면 끊김.
 * v0.3 「번 부스트」: 드리프트 유지 시간(charge)으로 1단 → 2단 → 3단. 뗀 순간 순간 부스트 = 단계만큼 (3단 = 큰 부스트 + 저장 게이지 크게).
 *   드리프트는 키를 새로 눌러야 시작(누른 채로 방향만 넣는 첫 시작은 됨, 꾹 누른 채 다시 시작은 안 됨). 새 드리프트가 시작되면 순간 부스트 창은 닫힘.
 * 면허(mode 'lic'): licStep 이 목표·시간·실패(벽)를 본다 (node 봇도 같은 규칙).
 * v0.4 도시 기믹 (config gim, 켬/끔 = gim.on 하나 · 판마다 opt.gim 으로 바꿀 수 있음 — 봇 비교):
 *   hairpin(부산) 구간에서 한 드리프트 = 체인 점수 ×2 · 헤어핀 코너 0.5초 전 'hpCue' · wind(제주) 구간 = 옆으로 밀림(소리 'gimCue' 0.7초 뒤, 0.6초에 걸쳐 커짐) ·
 *   sand(두바이풍) 구간 = 접지·그립 한계↓(미끄러짐) + 드리프트 차지 ×1.5. 구간 들어가면 'gimEnter', 나오면 'gimExit'. AI 는 기믹 영향 없음(aiK 로 맞춤). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG, P = C.phys, D = C.drift, B = C.boost, AI = C.ai, KK = C.kick;
  var angDiff = G.track.angDiff, DEG = Math.PI / 180;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function carDef(id) { for (var i = 0; i < C.cars.length; i++) if (C.cars[i].id === id) return C.cars[i]; return C.cars[0]; }

  /** 새 판. mode: race | ta | drift | lic(면허). opt: {car, paint, seed, first(튜토리얼), laps, lic(면허 정의)} */
  function newRace(T, mode, opt) {
    opt = opt || {};
    var R = G.track.rng(opt.seed || 1);
    var def = carDef(opt.car);
    var st = {
      T: T, mode: mode, t: 0, phase: 'count', count: C.countdown, over: false, events: [],
      laps: mode === 'drift' ? 0 : mode === 'lic' ? ((opt.lic && opt.lic.laps) || 0) : (opt.laps || (opt.first ? C.lapsFirst : C.laps)), first: !!opt.first,
      score: 0, bestCombo: 0, bestDrift: 0, drifts: 0, fails: 0, wallHits: 0, boosts: 0,
      lapTimes: [], lapStart: 0, finishT: 0, place: 0, firstDriftT: -1, firstBoostT: -1, firstDriftStartT: -1,
      tut: opt.first ? 'gas' : null, R: R, chainBreaks: 0, bestMult: 1,
      kicks: 0, kickChances: 0, firstKickT: -1, gaugeFullT: -1, stockT: [], driftTime: 0, driftTimeAtStock: [],
      // v0.3 계측: 가장 긴 드리프트 · 큰 부스트 수 · 단계별 순간 부스트 기회/성공 · 2단 이상으로 뗀 수 · 부스트 켜진 시간
      longest: 0, bigKicks: 0, kickCh: [0, 0, 0], kickOk: [0, 0, 0], kickAny: 0, stageHits: [0, 0, 0, 0], stage2Ends: 0, boostTime: 0, itemT: [], dls: [],
      lic: mode === 'lic' ? opt.lic : null, licPass: false, licFail: null, licProg: 0, licDouble: false,
      gim: (opt.gim != null ? !!opt.gim : C.gim.on) && mode !== 'lic' ? (T.city.gimmick || null) : null, firstGimT: -1, gimN: 0, gimDrifts: 0, gimBonus: 0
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
          top: (AI.top[0] + (AI.top[1] - AI.top[0]) * (1 - sk) * (0.85 + R() * 0.3)) * (T.city.aiTop || 1), lat: (AI.latAcc[0] + (AI.latAcc[1] - AI.latAcc[0]) * (1 - sk) * (0.8 + R() * 0.4)) * (T.city.aiK || 1),
          done: false, finishT: 0, x: 0, y: 0, a: 0, slip: 0, drift: 0, boostT: 0, boostCd: 4 + R() * 6, id: k, wob: R() * 6
        });
      }
      st.ais.forEach(function (a) { aiPlace(T, a); });
    }
    me.lapS0 = me.s;
    if (st.lic && st.lic.gauge0) me.gauge = st.lic.gauge0;
    st.ghost = opt.ghost || null;
    st.rec = [];        // 고스트 기록 (10Hz [x, y, a])
    st.recT = 0;
    return st;
  }
  function makeCar(T, def, s, off) {
    var p = T.at(s);
    return {
      def: def, x: p.x + p.nx * off, y: p.y + p.ny * off, a: p.a, vx: 0, vy: 0, steer: 0, speed: 0, slip: 0,
      drifting: false, driftT: 0, rel: 0, pts: 0, maxSlip: 0, combo: 0, comboT: 0, gauge: 0, stock: 0, boostT: 0, boostKind: null, kickT: 0, snap: 0, dir: 1,
      charge: 0, stage: 0, kickLv: 0, kickAge: 0, kickWin: 0, kickMissed: false, boostLv: 0, boostT0: 0, touch: false,
      inGim: false, gimDrift: false, windK: 0, gimCued: false, lastHp: -1, wx: 0, wy: 0,
      idx: p.i, s: s, lap: 0, total: s, prevS: s, back: 0, stuck: 0, wrong: 0, wallT: 0, reset: 0, gasT: 0, failFlash: 0, cp: 0, mult: 1
    };
  }
  function aiPlace(T, a) {
    var p = T.at(a.s);
    a.x = p.x + p.nx * a.off; a.y = p.y + p.ny * a.off; a.a = p.a + a.slip; a.k = p.k; a.w = p.w;
  }
  function ev(st, type, data) { st.events.push({ type: type, t: st.t, d: data || null }); }

  // ───── 내 차 물리 (v0.2 카트 손맛) ─────
  // 그립: 차 머리가 곧장 돌고(steerIn 큼) 속도 방향이 빨리 따라옴(grip 큼) → 미끄럼 관성 짧음. 빠른 급코너는 gripLat 로 덜 돎.
  // 드리프트: 방향 + 드리프트 키 → 차체를 snap 만큼 휙 돌림. 그 뒤 진행 방향은 driftTurn 으로 돌고(좌우 = 더/덜),
  //   차체는 진행 방향 + 목표 각(좌우로 12~40°)을 따라감. 키를 떼면 차체가 진행 방향으로 곧 펴짐(straightK).
  function stepCar(st, c, inp, dt) {
    var T = st.T, def = c.def, GM = C.gim;
    var sand = st.gim === 'sand' && c.inGim, gripK = sand ? GM.sand.grip : 1, latK = sand ? GM.sand.lat : 1;
    var speed = Math.hypot(c.vx, c.vy);
    var dirx = Math.cos(c.a), diry = Math.sin(c.a);
    var vf = c.vx * dirx + c.vy * diry;
    var sIn = clamp(inp.steer || 0, -1, 1);
    c.steer += (sIn - c.steer) * Math.min(1, dt * P.steerIn);
    var gasEdge = !!inp.gas && !c._gasHeld; c._gasHeld = !!inp.gas;
    c._driftHeld = !!inp.drift;
    if (!inp.drift) c._driftUsed = false;   // 키를 떼야 다음 드리프트를 시작할 수 있음
    if (inp.touch != null) c.touch = !!inp.touch;
    var running = st.phase === 'run';

    // 드리프트 시작 (v0.3): 이번에 누른 키로 아직 드리프트를 안 했을 때만 (Shift 먼저 누르고 방향을 나중에 넣어도 됨).
    //   꾹 누른 채로 드리프트가 끝나면 다시 시작 안 됨 → 0.12초마다 재시작 · 순간 부스트 꼼수 없음
    if (!c.drifting && inp.drift && !c._driftUsed && Math.abs(sIn) > 0.2 && speed > P.driftMinSpeed && vf > 0) {
      c.drifting = true; c._driftUsed = true; c.driftT = 0; c.charge = 0; c.stage = 0; c.pts = 0; c.maxSlip = 0; c.rel = 0; c.dir = sIn > 0 ? 1 : -1; c.gimDrift = false;
      c.snap = P.driftSnap * def.drift;
      if (c.kickT > 0) { c.kickT = 0; c.kickLv = 0; }   // 새 드리프트 = 순간 부스트 창 닫힘
      ev(st, 'driftStart', { dir: c.dir });
      if (st.firstDriftStartT < 0) st.firstDriftStartT = st.t;
      if (st.tut === 'drift') st.tut = 'drifting';
    }
    if (c.drifting) {
      c.driftT += dt;
      // 끝: 키 뗌 · 너무 느림 · 반대쪽으로 한참 꺾음
      if (!inp.drift || speed < P.driftMinSpeed * 0.7 || vf < 0) endDriftMove(st, c);
    }

    if (c.drifting) {
      var va = Math.atan2(c.vy, c.vx), into = sIn * c.dir;   // into: +1 안쪽, −1 바깥
      va += c.dir * P.driftTurn * def.drift * (sand ? GM.sand.turn : 1) * (1 + P.driftSteerK * into) * dt;
      if (c.snap > 0) { var sn = Math.min(c.snap, P.driftSnap / P.snapSec * dt); c.a += c.dir * sn; c.snap -= sn; }
      else {
        var tgt = va + c.dir * (P.driftAngle + P.driftAngleSteer * into) * DEG;
        c.a += angDiff(tgt, c.a) * Math.min(1, dt * P.driftAngK);
      }
      var slipNow = angDiff(c.a, va);
      // 속도: 가속은 진행 방향으로 cos(각)만큼, 드리프트 감속 살짝
      var thr = inp.gas ? def.acc * Math.max(0, 1 - Math.pow(speed / def.top, 2)) * Math.cos(slipNow) : 0;
      if (inp.brake) thr -= P.brake * 0.6;
      speed = Math.max(0, speed + (thr - P.driftBrake) * dt);
      c.vx = Math.cos(va) * speed; c.vy = Math.sin(va) * speed;
    } else {
      var av = Math.abs(vf);
      var yawMax = P.yaw * clamp(av / P.yawLow, 0, 1) / (1 + av / P.yawFall);
      if (av > 1) yawMax = Math.min(yawMax, P.gripLat * latK / av);   // 빠를 때 급코너 = 덜 돎 (드리프트가 필요) · 모래 = 그립 한계 낮음
      var yaw = c.steer * yawMax * (vf < -0.5 ? -1 : 1);
      if (c.rel > 0 && speed > 3) {   // 막 뗌: 차체를 진행 방향으로 펴기
        var vaR = Math.atan2(c.vy, c.vx);
        c.a += angDiff(vaR, c.a) * Math.min(1, dt * P.straightK);
      }
      c.a += yaw * dt;
      if (speed > 0.4) {
        var va2 = Math.atan2(c.vy, c.vx), target = vf >= -0.3 ? c.a : c.a + Math.PI;
        var d = angDiff(target, va2), k = 1 - Math.exp(-def.grip * gripK * dt);
        var nd = d * (1 - k);
        va2 = target - nd;
        var sl = Math.sin(nd);
        speed *= 1 - 0.5 * sl * sl * dt;
        c.vx = Math.cos(va2) * speed; c.vy = Math.sin(va2) * speed;
      }
      dirx = Math.cos(c.a); diry = Math.sin(c.a); vf = c.vx * dirx + c.vy * diry;
      var thrust = 0;
      if (inp.gas) { var f = clamp(vf / def.top, 0, 1.2); thrust = def.acc * (1 - f * f) * (f > 1 ? -1 : 1); c.gasT += dt; }
      if (inp.brake) thrust += vf > 0.8 ? -P.brake : -def.acc * 0.6;
      c.vx += dirx * thrust * dt; c.vy += diry * thrust * dt;
      if (vf < -P.reverseTop) { var sc = -P.reverseTop / vf; c.vx *= sc; c.vy *= sc; }
    }
    if (c.rel > 0) c.rel = Math.max(0, c.rel - dt);
    speed = Math.hypot(c.vx, c.vy);
    c.slip = speed > 3 && (c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a)) > 0 ? angDiff(c.a, Math.atan2(c.vy, c.vx)) : 0;

    // 순간 부스트: 드리프트 뗀 뒤 창 안에 가속 키를 (다시) 누름 (터치: inp.kick = [드리프트] 한 번 더 톡). 세기 = 뗄 때 단계
    if (c.kickT > 0) {
      c.kickT -= dt; c.kickAge += dt;
      if (c.kickLv >= 2 && !c.kickMissed && c.kickAge > c.kickWin) { c.kickMissed = true; ev(st, 'kickMiss', { lv: c.kickLv }); }   // 2·3단 창을 놓침: 회색 연기만, 1단 작은 부스트는 아직 됨
      if ((gasEdge || inp.kick) && running) {
        var lv = c.kickAge <= c.kickWin ? (c.kickLv || 1) : 1;
        if (lv === c.kickLv) st.kickOk[lv - 1]++;
        st.kickAny++; c.kickT = 0; c.kickLv = 0; st.kicks++; if (lv === 3) st.bigKicks++;
        if (c.boostKind !== 'item' || c.boostT <= 0) { c.boostT = Math.max(c.boostT, KK.sec[lv - 1]); c.boostKind = 'kick'; c.boostLv = lv; c.boostT0 = st.t; }
        if (KK.gauge[lv - 1]) addGauge(st, c, KK.gauge[lv - 1] * def.boost);
        ev(st, 'boost', { kick: true, lv: lv });
        if (st.firstKickT < 0) st.firstKickT = st.t;
        if (st.tut === 'kick') st.tut = 'done';
      } else if (c.kickT <= 0) { c.kickT = 0; c.kickLv = 0; }
    }
    // 부스터 쓰기 (누를 때 한 번, 저장된 것 1개)
    var boostEdge = !!inp.boost && !c._boostHeld; c._boostHeld = !!inp.boost;
    if (boostEdge && c.stock > 0 && running && !(c.boostKind === 'item' && c.boostT > 0.3)) {
      c.stock--; c.boostT = B.sec; c.boostKind = 'item'; c.boostLv = 0; c.boostT0 = st.t; st.boosts++; ev(st, 'boost', { item: true, left: c.stock });
      var prevT = st.itemT.length ? st.itemT[st.itemT.length - 1] : -1e9; st.itemT.push(st.t);
      if (st.t - prevT <= C.licDouble) st.licDouble = true;   // 두 번 연속 (면허 ④)
      if (st.firstBoostT < 0) st.firstBoostT = st.t;
      if (st.tut === 'boost') st.tut = 'kick';
    }
    // 부스트 힘 (진행 방향)
    if (c.boostT > 0) {
      var item = c.boostKind === 'item', blv = Math.max(1, c.boostLv || 1), bTop = def.top * (item ? B.topK * (0.9 + 0.1 * def.boost) : KK.topK[blv - 1]);
      var bAcc = (item ? B.acc * def.boost : KK.acc[blv - 1]);
      if (speed < bTop && speed > 0.5) { var ns0 = Math.min(bTop, speed + bAcc * dt); c.vx *= ns0 / speed; c.vy *= ns0 / speed; }
      c.boostT -= dt; if (c.boostT <= 0) { c.boostT = 0; ev(st, 'boostEnd'); }
    }
    // 굴림 저항 + 공기
    var sp2 = Math.hypot(c.vx, c.vy);
    if (sp2 > 0) {
      var loss = (P.roll + P.drag * sp2 * 0.12) * dt * (inp.gas || c.boostT > 0 ? 0.35 : 1);
      var over = sp2 > def.top * 1.02 && c.boostT <= 0 ? (sp2 - def.top) * 1.5 * dt : 0;   // 부스트 끝나면 최고 속도로 천천히 돌아옴
      var ns = Math.max(0, sp2 - loss - over); c.vx *= ns / sp2; c.vy *= ns / sp2;
    }

    // (v0.4) 제주 옆바람: 구간 안에서 바람 방향으로 가로 가속 (0.6초에 걸쳐 커짐 · 돌풍 ±config.gim.wind.gust = ±45%)
    if (st.gim === 'wind') {
      c.windK = c.inGim && running ? Math.min(1, c.windK + dt / GM.wind.rampSec) : Math.max(0, c.windK - dt * 3);
      if (c.windK > 0 && c.speed > 2) {
        var wd = T.city.wind || [0, -1], wl = Math.hypot(wd[0], wd[1]) || 1, gust = 1 + GM.wind.gust * Math.sin(st.t * 1.9 + Math.sin(st.t * 0.7) * 2);
        var wa = GM.wind.acc * c.windK * gust;
        c.wx = wd[0] / wl * wa; c.wy = wd[1] / wl * wa;
        c.vx += c.wx * dt; c.vy += c.wy * dt;
      } else { c.wx = 0; c.wy = 0; }
    }
    c.x += c.vx * dt; c.y += c.vy * dt;
    c.speed = Math.hypot(c.vx, c.vy);

    // 벽: 튕겨 나옴 · 바깥 방향 속도만 반사(+일부 잃음) · 차 머리를 코스 쪽으로
    var nr = T.nearest(c.x, c.y, c.idx);
    c.idx = nr.i;
    if (st.gim) gimTrack(st, c, nr);
    var limW = nr.w / 2 - P.carHalfW;
    if (Math.abs(nr.off) > limW && !st.noWall) {   // noWall: 시험 도구 전용(G.debug)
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
      // (v0.4) 바람에 밀려 돌담에 긁힘 — (v0.4.1) 바람이 그 벽 쪽으로 밀 때만 (바람 반대쪽 벽에 닿은 건 긁힘 아님)
      if (c.windK > 0.3 && (c.wx * nr.nx + c.wy * nr.ny) * sg > 0) { var rub = Math.max(0, 1 - C.gim.wind.rub * dt); c.vx *= rub; c.vy *= rub; }
      var hd = angDiff(nr.a, c.a);
      if (Math.abs(hd) > 0.3 && Math.abs(hd) < 2.6) c.a += hd * 0.06;
      c.speed = Math.hypot(c.vx, c.vy);
    }
    if (c.wallT > 0) c.wallT -= dt;

    // 진행 (바퀴)
    var sNow = nr.s, L = T.L, ds = sNow - c.prevS;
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

    // 드리프트 점수 · 게이지 (드리프트 중에만 참)
    var sd = Math.abs(c.slip) / DEG;
    if (c.drifting && c.speed > 8) {
      if (sd > D.scoreDeg) {
        var kmh = c.speed * 3.6;
        c.pts += kmh * Math.pow(sd / 30, 1.15) * D.scoreK * dt;
        c.maxSlip = Math.max(c.maxSlip, sd);
      }
      addGauge(st, c, D.gaugeK * def.boost * clamp(c.speed / 35, 0.3, 1.2) * (0.6 + 0.4 * Math.min(1, sd / 30)) * dt);
      c.comboT = D.comboSec; st.driftTime += dt;
      // 단계형 차지: 미끄러지며 달린 시간 → 1단 · 2단 · 3단
      c.charge += dt * (sand ? GM.sand.charge : 1);
      if (c.inGim && st.gim === 'hairpin') c.gimDrift = true;
      var stg = c.charge >= D.stageSec[2] ? 3 : c.charge >= D.stageSec[1] ? 2 : c.charge >= D.stageSec[0] ? 1 : 0;
      if (stg > c.stage) { c.stage = stg; st.stageHits[stg]++; ev(st, 'stage', { n: stg }); }
    }
    if (!c.drifting && c.comboT > 0) { c.comboT -= dt; if (c.comboT <= 0 && c.combo > 0) { ev(st, 'chainBreak', { combo: c.combo, mult: c.mult }); st.chainBreaks++; c.combo = 0; c.mult = 1; } }
    if (c.failFlash > 0) c.failFlash -= dt;
  }
  /** (v0.4) 기믹 구간 들어감/나옴 · 들어가기 전 안내(cueSec 앞) · 부산 헤어핀 코너마다 0.5초 전 안내 */
  function gimTrack(st, c, nr) {
    var T = st.T, GM = C.gim, inz = !!T.pts[nr.i].gim && st.phase === 'run';
    if (inz && !c.inGim) { c.inGim = true; st.gimN++; if (st.firstGimT < 0) st.firstGimT = st.t; ev(st, 'gimEnter', { kind: st.gim, n: st.gimN }); }
    else if (!inz && c.inGim) { c.inGim = false; c.gimCued = false; ev(st, 'gimExit', { kind: st.gim }); }
    if (st.phase !== 'run') return;
    if (!c.inGim && !c.gimCued) { var ah = T.gimAhead(nr.s); if (ah < Math.max(8, c.speed * GM.cueSec)) { c.gimCued = true; ev(st, 'gimCue', { kind: st.gim, dist: ah }); } }
    if (st.gim === 'hairpin') {
      var hc = T.gimCorners, lead = c.speed * GM.hairpin.cueSec + 2;
      for (var q = 0; q < hc.length; q++) {
        var d = hc[q].s0 - nr.s; if (d < 0) d += T.L;
        if (d > 0 && d < lead && c.lastHp !== q) { c.lastHp = q; ev(st, 'hpCue', { sign: hc[q].sign, i: q }); break; }
      }
    }
  }
  /** 게이지 채우기 → 100 이면 부스터 1개 저장 (최대 2개, 꽉 차면 게이지는 100 에서 멈춤) */
  function addGauge(st, c, v) {
    c.gauge += v;
    while (c.gauge >= B.full) {
      if (c.stock >= B.stockMax) { c.gauge = B.full; break; }
      c.gauge -= B.full; c.stock++; ev(st, 'stock', { n: c.stock }); st.stockT.push(+st.t.toFixed(2)); st.driftTimeAtStock.push(+st.driftTime.toFixed(2));
      if (st.gaugeFullT < 0) st.gaugeFullT = st.t;
      if (st.tut === 'drifting' || st.tut === 'gauge') st.tut = 'boost';
    }
  }
  /** 드리프트 키를 뗌 (또는 느려짐): 점수 쌓기 + 차체 펴기 + 순간 부스트 창 열기 */
  function endDriftMove(st, c) {
    c.drifting = false; c.rel = P.recover; c.snap = 0;
    st.longest = Math.max(st.longest, c.driftT); if (st.dls.length < 400) st.dls.push(+c.driftT.toFixed(2));
    var lv = c.stage; c.stage = 0; c.charge = 0;
    if (lv >= 1 && st.phase === 'run') {   // 순간 부스트 창 열기 (1단 넓게, 2·3단 좁게 · 터치는 더 넓게)
      var wins = c.touch ? KK.winTouch : KK.win;
      c.kickT = wins[0]; c.kickAge = 0; c.kickWin = wins[lv - 1]; c.kickLv = lv; c.kickMissed = false; st.kickChances++; st.kickCh[lv - 1]++;   // 창 = 1단 넓이, 단계 창(kickWin) 넘으면 1단으로
      if (lv >= 2) st.stage2Ends++;
    }
    endDrift(st, c, false);
  }
  function endDrift(st, c, failed) {
    if (c.pts < 20) { c.pts = 0; if (st.firstDriftT < 0 && c.driftT >= 0.3) c.pts = 20; else return; }
    var mult = Math.min(D.multMax, 1 + c.combo);
    var gx = c.gimDrift && st.gim === 'hairpin' ? C.gim.hairpin.mult : 1;   // (v0.4) 부산 헤어핀 구간 드리프트 = 체인 점수 ×2
    var bank = Math.round(c.pts * mult * gx);
    if (gx > 1) { st.gimDrifts++; st.gimBonus += bank - Math.round(c.pts * mult); }
    c.gimDrift = false;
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
      // 첫 드리프트 = 부스터 1개 보장 → 바로 써 보게 (튜토리얼: 드리프트 → 게이지 → 부스터)
      if (B.firstGive && st.first && c.stock < 1) { c.stock = 1; c.gauge = 0; ev(st, 'stock', { n: 1, first: true }); if (st.gaugeFullT < 0) st.gaugeFullT = st.t; }
      if (st.tut) st.tut = 'boost';
    }
    ev(st, 'driftEnd', { pts: bank, raw: Math.round(c.pts), mult: mult, combo: c.combo, grade: grade, slip: c.maxSlip, gx: gx });
    c.pts = 0; c.maxSlip = 0;
  }
  function failDrift(st, c) {
    // 처음 하는 사람의 첫 드리프트는 벽에 닿아도 인정 (첫 미니 터보를 꼭 보게)
    if (st.first && st.firstDriftT < 0 && c.pts > 0) { endDriftMove(st, c); return; }
    if (c.pts > 0) ev(st, 'driftFail', { pts: Math.round(c.pts), mult: c.mult });
    st.longest = Math.max(st.longest, c.driftT);
    c.pts = 0; c.combo = 0; c.comboT = 0; c.mult = 1; c.drifting = false; c.rel = P.recover; c.snap = 0; c.stage = 0; c.charge = 0; st.fails++; c.failFlash = C.fx.failSec;
  }
  function resetCar(st, c, nr) {
    var p = st.T.at(nr.s + 4);
    c.x = p.x; c.y = p.y; c.a = p.a; c.vx = Math.cos(p.a) * 10; c.vy = Math.sin(p.a) * 10; c.stuck = 0; c.wrong = 0; c.drifting = false; c.pts = 0; c.snap = 0; c.kickT = 0; c.kickLv = 0; c.stage = 0; c.charge = 0; c.idx = p.i; c.gasT = 0;
    c.reset++; c.windK = 0; ev(st, 'reset');
  }
  function lapCross(st, c) {
    if (st.mode === 'drift') return;
    if (c.lap < 1) return;
    if (st.mode === 'lic') { ev(st, 'lap', { lap: c.lap, t: st.t - st.lapStart }); st.lapTimes.push(st.t - st.lapStart); st.lapStart = st.t; return; }   // 면허는 licStep 이 끝을 정함
    var lt = st.t - st.lapStart; st.lapStart = st.t;
    st.lapTimes.push(lt);
    ev(st, 'lap', { lap: c.lap, t: lt });
    if (c.lap >= st.laps) finish(st);
  }
  function finish(st) {
    if (st.over) return;
    st.over = true; st.phase = 'done'; st.finishT = st.t;
    if (st.me.drifting || st.me.pts > 0) { st.me.drifting = false; st.me.kickT = 0; endDrift(st, st.me, false); }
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
    if (st.me.boostT > 0) st.boostTime += dt;
    if (st.lic) licStep(st);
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
  /** 면허: 목표 진행(licProg) · 통과(licPass) · 실패(licFail = 'time' | 'wall') → 판 끝 */
  function licProgress(st) {
    var L = st.lic, id = L.id;
    return id === 1 ? st.kicks : id === 2 ? st.stage2Ends : id === 3 ? st.bigKicks : id === 4 ? (st.licDouble ? 2 : st.me.stock >= 2 ? 1 : 0) : st.me.lap;
  }
  function licStep(st) {
    var L = st.lic; if (st.over) return;
    st.licProg = licProgress(st);
    if (st.licProg >= L.need) { st.licPass = true; finish(st); }
    else if (L.id === 5 && st.wallHits > 0) { st.licFail = 'wall'; finish(st); }
    else if (st.t >= L.limit) { st.licFail = 'time'; finish(st); }
  }
  /** 면허 별 (통과 시간 → 1~3, 못 통과 0) */
  function licStars(L, pass, t) { if (!pass) return 0; return t <= L.stars[2] ? 3 : t <= L.stars[1] ? 2 : 1; }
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
    if (st.mode === 'lic') return 0;
    if (st.mode !== 'drift' && st.laps !== C.laps) return C.practiceCoins;   // 1바퀴 첫 판 = 연습 판 (메달 없음)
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
  G.core = { licStars: licStars, licProgress: licProgress, ghostTimeAt: ghostTimeAt, newRace: newRace, step: step, carDef: carDef, ghostAt: ghostAt, medal: medal, coinsFor: coinsFor, clamp: clamp };
})(typeof window !== 'undefined' ? window : globalThis);

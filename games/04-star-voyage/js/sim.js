/* 버기 별길 항해 — 규칙 (순수 로직, DOM 없음). 화면(ui.js)과 Node 봇(tools/bot-sim.js)이 같이 쓴다.
 * 상태는 JSON 으로 그대로 저장된다 (난수 상태 포함). */
(function () {
  'use strict';
  var SV = window.SV;
  var R = SV.RATES, KEYS = ['o2', 'water', 'food', 'power', 'hull', 'hp', 'mind'];

  function rnd(s) { // mulberry32, s.rng 에 상태 저장
    var t = (s.rng = (s.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function has(s, id) { return s.crew.indexOf(id) >= 0; }

  function newGame(seed) {
    var s = {
      v: 1, rng: (seed >>> 0) || 1, stop: 0, phase: 'orbit',
      res: { o2: 100, water: 100, food: 100, power: 100, hull: 100, hp: 100, mind: 100 },
      capsule: 100, medkit: 1, day: 0, crew: [], scanned: {}, quiz: {}, explored: {},
      work: 0, done: {}, travel: null, cause: null, lastCards: [], flags: {},
      stats: { events: 0, sleeps: 0, awakeDays: 0, sleepDays: 0, samples: 0, obs: 0 }, obs: {}
    };
    return s;
  }

  function stopAU(s) { return SV.STOPS[s.stop].au; }
  /** 지금 위치 (궤도 또는 항해 중) 의 태양 거리 AU */
  function curAU(s) {
    if (!s.travel) return stopAU(s);
    var a = SV.STOPS[s.travel.to - 1].au, b = SV.STOPS[s.travel.to].au;
    return a + (b - a) * clamp(s.travel.prog, 0, 1);
  }
  function solarPerDay(au) { return R.solar / (au * au); }

  /** 하루 변화량 (현재 상태 기준) */
  function dailyRates(s, asleep, au) {
    var d = {}, r = s.res;
    if (asleep) {
      var A = R.asleep;
      d.o2 = A.o2; d.water = A.water; d.food = A.food; d.mind = 0; d.hp = A.hp;
      d.power = A.power + R.rtg + solarPerDay(au);
    } else {
      var W = R.awake, powered = r.power > 5;
      d.o2 = W.o2 + (powered ? R.o2Gen : 0);
      d.water = W.water;
      d.food = W.food + (powered && r.water > 5 ? R.hydro : 0);
      d.power = W.power + R.rtg + solarPerDay(au);
      d.mind = W.mind * (has(s, 'muri') ? 0.5 : 1) * (has(s, 'nutri') ? 0.85 : 1);
      d.hp = 0;
    }
    d.hull = 0;
    if (r.o2 < 15 || r.water < 15 || r.food < 15) d.hp -= R.starveHp;
    return d;
  }

  function checkDeath(s) {
    for (var i = 0; i < KEYS.length; i++) {
      if (s.res[KEYS[i]] <= 0) { s.res[KEYS[i]] = 0; s.phase = 'over'; s.cause = KEYS[i]; return true; }
    }
    return false;
  }

  /** days 일 보내기. au0→au1 로 이동하며. 죽으면 멈춤. 반환: 실제 변화량 */
  function passDays(s, days, asleep, au0, au1) {
    var before = snapshot(s), n = Math.max(0, Math.round(days));
    for (var i = 0; i < n; i++) {
      var au = au0 + (au1 - au0) * ((i + 0.5) / Math.max(1, n));
      var d = dailyRates(s, asleep, au);
      for (var k in d) s.res[k] = clamp(s.res[k] + d[k], 0, 100);
      s.day++;
      if (asleep) s.stats.sleepDays++; else s.stats.awakeDays++;
      if (checkDeath(s)) break;
    }
    return diff(before, snapshot(s));
  }
  function snapshot(s) { var o = { capsule: s.capsule, medkit: s.medkit }; for (var k in s.res) o[k] = s.res[k]; return o; }
  function diff(a, b) { var o = {}; for (var k in a) { var v = b[k] - a[k]; if (Math.abs(v) >= 0.5) o[k] = Math.round(v); } return o; }

  /** 효과 적용 (fx 객체). 반환: 실제 변화량 */
  function applyFx(s, fx, mul) {
    var before = snapshot(s), m = mul === undefined ? 1 : mul;
    for (var k in fx) {
      var v = fx[k] * m;
      if (k === 'days') { if (v > 0.5) passDays(s, v, false, curAU(s), curAU(s)); continue; }
      if (k === 'capsule') { s.capsule = clamp(s.capsule + v, 0, 100); continue; }
      if (k === 'medkit') { s.medkit = Math.max(0, s.medkit + Math.round(v)); continue; }
      if (s.res[k] !== undefined) s.res[k] = clamp(s.res[k] + v, 0, 100);
    }
    checkDeath(s);
    var d = diff(before, snapshot(s));
    if (fx.days) d.days = Math.round(fx.days * m);
    return d;
  }

  /* ───────── 궤도 ───────── */
  function stopInfo(s) { return SV.STOPS[s.stop]; }
  function actionFx(s, id) {
    var a = SV.ACTIONS[id], fx = {};
    for (var k in a.fx) fx[k] = a.fx[k];
    if (a.robot && has(s, 'nutri')) { if (fx.capsule) fx.capsule = Math.round(fx.capsule * 1.5); if (fx.hull) fx.hull = Math.round(fx.hull * 1.5); }
    if (id === 'solar') fx.power = Math.round(3 + 22 / (stopAU(s) * stopAU(s)));
    return fx;
  }
  /** 궤도에서 할 수 있는 작업 목록 [{id, kind, ok, why}] */
  function orbitActions(s) {
    var st = stopInfo(s), out = [];
    if (s.phase !== 'orbit') return out;
    st.bodies.forEach(function (b) {
      if (!s.scanned[b]) out.push({ id: 'scan:' + b, kind: 'scan', body: b, ok: true, free: true });
    });
    if (s.stop === 0) return out; // 지구: 출발 준비만
    st.bodies.forEach(function (b) {
      var B = SV.BODIES[b];
      if (B.mode && !s.explored[b]) out.push({ id: 'explore:' + b, kind: 'explore', body: b, ok: s.work > 0, why: s.work > 0 ? '' : '작업 시간 없음' });
    });
    if (st.id === 'mars' && !has(s, 'nutri') && !s.flags.rescueGone) {
      out.push({ id: 'rescue', kind: 'rescue', ok: s.work > 0 && s.medkit > 0, why: s.medkit > 0 ? (s.work > 0 ? '' : '작업 시간 없음') : '구급 상자가 필요해요' });
    }
    ['capsule', 'hull', 'harvest', 'solar', 'msg', 'rest'].forEach(function (id) {
      var used = !!s.done[id];
      out.push({ id: id, kind: 'work', ok: !used && s.work > 0, used: used, fx: actionFx(s, id), why: used ? '이번 궤도에서 했어요' : (s.work > 0 ? '' : '작업 시간 없음') });
    });
    if (s.medkit > 0 && s.res.hp < 100) out.push({ id: 'medkit', kind: 'medkit', ok: true, free: true, fx: { hp: 25, medkit: -1 } });
    return out;
  }
  function doWork(s, id) {
    if (s.phase !== 'orbit' || s.work <= 0 || s.done[id] || !SV.ACTIONS[id]) return null;
    s.work--; s.done[id] = true;
    return applyFx(s, actionFx(s, id));
  }
  function useMedkit(s) {
    if (s.medkit <= 0) return null;
    return applyFx(s, { hp: 25, medkit: -1 });
  }
  function rescue(s) {
    if (s.work <= 0 || s.medkit <= 0 || has(s, 'nutri')) return null;
    s.work--; s.crew.push('nutri');
    return applyFx(s, { medkit: -1, power: -3 });
  }
  function scan(s, body) { s.scanned[body] = true; }
  function answerQuiz(s, body, correct) {
    if (s.quiz[body] !== undefined) return null;
    s.quiz[body] = !!correct;
    if (!correct) return {};
    // 맞히면 보너스 자원 조금 (실패 보상 아님)
    var low = lowestRes(s, ['o2', 'water', 'food', 'power']);
    var fx = {}; fx[low] = 5;
    return applyFx(s, fx);
  }
  function lowestRes(s, keys) {
    var best = keys[0];
    keys.forEach(function (k) { if (s.res[k] < s.res[best]) best = k; });
    return best;
  }
  /** 착륙 비용 (탐험 시작 때 우주선 자원에서 — 슈트 채우기) */
  function landCost(body) {
    var B = SV.BODIES[body], cold = B.temp < -150 ? 2 : B.temp < -80 ? 1 : 0;
    return { o2: -2, power: -(3 + cold) };
  }
  function startExplore(s, body) {
    if (s.work <= 0 || s.explored[body]) return null;
    s.work--; s.explored[body] = true;
    return applyFx(s, landCost(body));
  }
  /** 탐험 결과: 모은 표본 수 n, 신호 발견 여부 */
  function finishExplore(s, body, n, foundSignal) {
    var B = SV.BODIES[body], fx = {};
    for (var k in B.samples.fx) fx[k] = B.samples.fx[k] * n;
    s.stats.samples += n;
    var d = applyFx(s, fx);
    var joined = null;
    if (body === 'europa' && foundSignal && !has(s, 'muri')) { s.crew.push('muri'); joined = 'muri'; }
    return { delta: d, joined: joined };
  }

  /* ───────── 동면 조건·예상 ───────── */
  function sleepCheck(s) {
    var c = SV.SLEEP;
    return [
      { k: 'power', name: '전력', need: c.power, have: Math.round(s.res.power), ok: s.res.power >= c.power },
      { k: 'food', name: '식량 비축', need: c.food, have: Math.round(s.res.food), ok: s.res.food >= c.food },
      { k: 'capsule', name: '캡슐 정비도', need: c.capsule, have: Math.round(s.capsule), ok: s.capsule >= c.capsule }
    ];
  }
  function canSleep(s) {
    if (nextStop(s) <= 1) return false; // 달까지 3일은 동면할 필요 없음
    return sleepCheck(s).every(function (x) { return x.ok; });
  }
  function nextStop(s) { return s.travel ? s.travel.to : s.stop + 1; }
  /** 남은 길 예상 소모 (사건 빼고). asleep 이면 동면 */
  function forecast(s, asleep) {
    var to = nextStop(s); if (to >= SV.STOPS.length) return null;
    var st = SV.STOPS[to], prog = s.travel ? s.travel.prog : 0;
    var days = Math.round(st.legDays * (1 - prog)), a0 = curAU(s), a1 = st.au;
    var tmp = JSON.parse(JSON.stringify(s)); tmp.phase = 'travel';
    for (var k in tmp.res) tmp.res[k] = 100; // 줄어드는 양만 보려고 가득 찬 상태로 계산
    tmp.res.power = s.res.power > 5 ? 100 : 0;
    var d = passDays(tmp, days, asleep, a0, a1), out = { days: days, d: {} };
    KEYS.forEach(function (k) { out.d[k] = Math.round(d[k] || 0); });
    if (asleep) out.d.capsule = -(has(s, 'nutri') ? SV.SLEEP.wearRobot : SV.SLEEP.wear);
    out.short = KEYS.filter(function (k) { return s.res[k] + out.d[k] <= 0; });
    return out;
  }

  /* ───────── 항해 ───────── */
  function depart(s) {
    if (s.phase !== 'orbit' || s.stop >= SV.STOPS.length - 1) return false;
    var st = SV.STOPS[s.stop + 1];
    s.phase = 'travel';
    s.travel = { to: s.stop + 1, step: 0, steps: st.steps, prog: 0, nodes: null };
    rollNodes(s);
    return true;
  }
  function rollNodes(s) {
    var t = s.travel, keys = ['normal', 'normal', 'short', 'salvage', 'calm'];
    var a = keys[Math.floor(rnd(s) * keys.length)], b;
    do { b = keys[Math.floor(rnd(s) * keys.length)]; } while (b === a);
    if (t.to === 1) { a = 'normal'; b = 'calm'; }
    t.nodes = [a, b];
  }
  function stepDays(s, node) {
    var st = SV.STOPS[s.travel.to];
    return Math.max(1, Math.round(st.legDays / st.steps * SV.NODES[node].mult));
  }
  /** 깨어서 한 칸 가기. 반환 {delta, node, card(id|null), gain} */
  function chooseNode(s, i) {
    var t = s.travel; if (!t || s.phase !== 'travel') return null;
    var node = t.nodes[i], N = SV.NODES[node], days = stepDays(s, node);
    var a0 = curAU(s);
    t.step++; t.prog = t.step / t.steps;
    var a1 = curAU(s);
    var delta = passDays(s, days, false, a0, a1), gain = null;
    if (s.phase === 'over') return { delta: delta, node: node, days: days };
    var ob = obsAt(s, t.to, t.step);   // (v0.3) 깨어서 지나간 칸의 관측 순간 (난수를 쓰지 않음 → 사건 흐름 그대로)
    if (node === 'salvage') {
      var r = rnd(s), fx = r < 0.2 ? { medkit: 1, food: 4 } : r < 0.5 ? { food: 10 } : r < 0.75 ? { water: 10 } : { o2: 8, power: 6 };
      gain = applyFx(s, fx);
    } else if (node === 'calm') gain = applyFx(s, { mind: 8, hp: 4 });
    var card = rnd(s) < N.ev ? drawCard(s, SV.CARDS, t.to) : null;
    if (card) s.stats.events++;
    return { delta: delta, node: node, days: days, card: card, gain: gain, obs: ob };
  }
  /* ───────── 관측 순간 (v0.3) ───────── */
  function obsList(s) { if (!s.obs) s.obs = {}; return s.obs; }   // 옛 저장(v0.2)에는 obs 가 없음
  /** 이 구간(to)의 step 번째 칸에서 만나는, 이번 판에 아직 안 본 관측 순간 id */
  function obsAt(s, to, step) {
    var seen = obsList(s);
    for (var i = 0; i < SV.OBS.length; i++) { var o = SV.OBS[i]; if (o.to === to && o.step === step && !seen[o.id]) return o.id; }
    return null;
  }
  /** 동면으로 건너뛸 칸들(step 초과)에 있던, 아직 안 본 관측 순간 id 목록 */
  function obsAhead(s, to, afterStep) {
    var seen = obsList(s);
    return SV.OBS.filter(function (o) { return o.to === to && o.step > afterStep && !seen[o.id]; }).map(function (o) { return o.id; });
  }
  /** 관측 순간을 봄(탭) → 이번 판 기록. 자원은 그대로 (실패 보상 아님). 처음이면 true */
  function seeObs(s, id) {
    var seen = obsList(s); if (seen[id]) return false;
    seen[id] = s.day || 1; s.stats.obs = (s.stats.obs | 0) + 1; return true;
  }
  function obsCount(s) { return Object.keys(obsList(s)).length; }
  /** (v0.3) 위기 컷인: 자원이 20% 이하로 「처음」 떨어지면 그 자원 k 목록 (항해당 자원별 1번, s.flags.cut 에 기록) */
  function crisisNew(s) {
    var c = s.flags.cut || (s.flags.cut = {}), out = [];
    KEYS.forEach(function (k) { if (s.res[k] <= SV.CRISIS && s.res[k] > 0 && !c[k]) { c[k] = 1; out.push(k); } });
    return out;
  }
  function drawCard(s, list, to) {
    var pool = list.filter(function (c) { return (c.min === undefined || (to >= c.min && to <= c.max)) && s.lastCards.indexOf(c.id) < 0; });
    if (!pool.length) pool = list;
    var tot = 0; pool.forEach(function (c) { tot += c.w || 1; });
    var r = rnd(s) * tot;
    for (var i = 0; i < pool.length; i++) { r -= pool[i].w || 1; if (r <= 0) break; }
    var c = pool[Math.min(i, pool.length - 1)];
    s.lastCards.push(c.id); if (s.lastCards.length > 3) s.lastCards.shift();
    return c.id;
  }
  function findCard(id) {
    var all = SV.CARDS.concat(SV.SLEEP_CARDS);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function optEnabled(s, opt) {
    if (!opt.need) return true;
    for (var k in opt.need) if ((s.res[k] === undefined ? s[k] : s.res[k]) < opt.need[k]) return false;
    return true;
  }
  /** 선택 해결. score = 미니게임 점수 0~1 (미니게임 없으면 무시) */
  function resolve(s, cardId, optIdx, score) {
    var c = findCard(cardId), o = c.opts[optIdx];
    var fx = {}, k;
    for (k in o.fx) fx[k] = o.fx[k];
    if (o.fail) { var miss = 1 - clamp(score === undefined ? 0.5 : score, 0, 1); for (k in o.fail) fx[k] = (fx[k] || 0) + o.fail[k] * miss; }
    for (k in fx) if (k !== 'days' && k !== 'medkit') fx[k] = Math.round(fx[k]);
    return applyFx(s, fx);
  }
  /** 이 선택의 가장 나쁜 경우 (미니게임 0점) 효과 */
  function worstFx(o) {
    var fx = {}, k;
    for (k in o.fx) fx[k] = o.fx[k];
    if (o.fail) for (k in o.fail) fx[k] = (fx[k] || 0) + o.fail[k];
    return fx;
  }
  function afterStep(s) {
    if (s.phase !== 'travel') return;
    if (s.travel.step >= s.travel.steps) arrive(s); else rollNodes(s);
  }
  /** 남은 길 동면. 반환 {delta, days, wake:[cardId...]} */
  function sleep(s) {
    if (!canSleep(s)) return null;
    if (s.phase === 'orbit') depart(s);
    var t = s.travel, st = SV.STOPS[t.to];
    var days = Math.max(1, Math.round(st.legDays * (1 - t.prog)));
    var a0 = curAU(s);
    s.capsule = clamp(s.capsule - (has(s, 'nutri') ? SV.SLEEP.wearRobot : SV.SLEEP.wear), 0, 100);
    var missed = obsAhead(s, t.to, t.step);   // (v0.3) 자는 동안 지나친 관측 순간
    t.prog = 1; t.step = t.steps;
    var delta = passDays(s, days, true, a0, st.au);
    s.stats.sleeps++;
    var wake = [];
    if (s.phase !== 'over') {
      if (has(s, 'muri')) applyFx(s, { mind: 8 });
      else applyFx(s, { mind: -2 });
      var n = days > 400 ? 2 : 1;
      for (var i = 0; i < n; i++) wake.push(drawCard(s, SV.SLEEP_CARDS));
    }
    return { delta: delta, days: days, wake: wake, missed: missed };
  }
  function arrive(s) {
    s.stop = s.travel.to; s.travel = null;
    if (s.stop >= SV.STOPS.length - 1) { s.phase = 'end'; s.scanned.helio = true; return; }
    s.phase = 'orbit'; s.work = SV.WORK_PER_ORBIT; s.done = {};
    if (SV.STOPS[s.stop].id !== 'mars' && !has(s, 'nutri') && s.stop > 2) s.flags.rescueGone = true;
  }

  function distanceKm(au) { return au * 149.6e6; }
  /** 지구까지 빛(전파)이 가는 시간 (분), 대략 태양 거리 - 1 AU 로 */
  function lightMin(au) { return au - 1 < 0.01 ? 1.3 / 60 : (au - 1) * 8.317; }

  SV.Sim = {
    KEYS: KEYS, newGame: newGame, rnd: rnd, curAU: curAU, stopAU: stopAU, dailyRates: dailyRates, solarPerDay: solarPerDay,
    passDays: passDays, applyFx: applyFx, orbitActions: orbitActions, actionFx: actionFx, doWork: doWork, useMedkit: useMedkit,
    rescue: rescue, scan: scan, answerQuiz: answerQuiz, landCost: landCost, startExplore: startExplore, finishExplore: finishExplore,
    sleepCheck: sleepCheck, canSleep: canSleep, forecast: forecast, depart: depart, chooseNode: chooseNode, stepDays: stepDays,
    findCard: findCard, optEnabled: optEnabled, resolve: resolve, worstFx: worstFx, afterStep: afterStep, sleep: sleep,
    nextStop: nextStop, has: has, obsAt: obsAt, obsAhead: obsAhead, seeObs: seeObs, obsCount: obsCount, crisisNew: crisisNew, lightMin: lightMin, distanceKm: distanceKm, checkDeath: checkDeath
  };
})();

/* 8번 봇: node vm 에 config/cities/track/core 를 올려 도시 6곳(v0.4) × 모드 3개를 사람 흉내 운전자로 돌린다 (DOM 없음).
 * 운전자 = 코스 중앙선 앞 점 쫓기(pure pursuit) + 코너 한계 속도 + 코너에서 드리프트 키(솜씨 0~1 로 타이밍·각이 흔들림).
 * v0.2: 드리프트 키 → 게이지 100 = 부스터 1개 저장(최대 2) · 드리프트 뗀 뒤 0.3초 안 가속 키 = 순간 부스트 (kick 성공률 측정).
 * 확인: 완주(벽 끼임·되돌림 횟수) · AI 완주 시간 분포(AI 만 달리는 판 포함) · 드리프트 점수 분포 · 메달 목표 비율 · 첫 드리프트/부스터 시각.
 * v0.3 계측: 부스트 켜진 시간 비율 · 단계별 순간 부스트 성공(초보 0~0.33 / 숙련 0.67~1) · 판 끝 남은 부스터 · 가장 긴 드리프트 · 큰 부스트 수 ·
 *   버기 면허 5개 통과(솜씨별, 처음 사람 = 면허 ① 을 통과할 때까지 다시 한 누적 시간) · 오늘의 도시(3도시 × 타임어택 2바퀴, 시드 고정) 완주 · Shift 꾹 재시작 꼼수 검사.
 * 운전자의 부스터 쓰기: 초보는 직선에서 바로, 잘하는 사람일수록 2개 모일 때까지·마지막 바퀴까지 모아 둠(사람 흉내).
 * 실행: node games/08-city-drift/tools/bot-sim.js [--runs 40] [--json docs/bot/city-drift-bot.json] [--table] */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var RUNS = +arg('--runs', 30), OUT = arg('--json', null);
var ROOT = path.resolve(__dirname, '..');
var ctx = { console: console, Math: Math, Date: Date, JSON: JSON };
ctx.globalThis = ctx; vm.createContext(ctx);
['config.js', 'cities.js', 'track.js', 'core.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f }); });
var G = ctx.G, C = G.CONFIG, K = G.core, angDiff = G.track.angDiff;

/** 사람 흉내 운전자. skill 0(초보)~1(잘함). opt.noKick = 순간 부스트 안 씀, opt.noBoost = 저장 부스터 안 씀
 * 그립으로 못 도는 코너(v²·곡률 > 그립 한계)에서 방향 + 드리프트 키 → 코너가 끝나면 뗌 → 잠깐 가속 키를 떼었다 다시 누름(순간 부스트 시도, 솜씨만큼 빠름). */
function driver(skill, R, opt) {
  opt = opt || {};
  // (v0.4) 도시 기믹을 아는 운전자(기본) vs 모르는 운전자(naive = 기존 도시에서 익힌 라인 그대로):
  //   모래 = 코너 속도를 그립 한계 ×0.62 로 잡고 더 일찍 드리프트 · 바람 = 바람 반대쪽으로 미리 조향 · 헤어핀 = 구간 안 코너마다 드리프트하고 길게(3단·체인 유지)
  var aware = !opt.naive, GM = C.gim;
  var P = C.phys, B = C.boost, hold = 0, kickWait = -1, gasOff = 0, reactJ = (1 - skill) * 0.25, wasDrift = false, useHold = false;
  return function (st) {
    var c = st.me, T = st.T, dt = 1 / 60;
    var nr = T.nearest(c.x, c.y, c.idx);
    var look = 6 + c.speed * 0.36;
    var tp = T.at(nr.s + look);
    var want = Math.atan2(tp.y - c.y, tp.x - c.x);
    var va = c.speed > 3 ? Math.atan2(c.vy, c.vx) : c.a;
    var steer;
    if (c.drifting) {
      // 필요한 진행 방향 회전 빠르기 → 안쪽(+)/바깥(−) 입력
      var need = angDiff(want, va) * (2.2 + skill) * c.dir;
      var into = (need / (P.driftTurn * c.def.drift) - 1) / P.driftSteerK;
      steer = c.dir * Math.max(-1, Math.min(1, into + (R() - 0.5) * reactJ * 2));
    } else steer = Math.max(-1, Math.min(1, angDiff(want, c.a) * 2.4 + (R() - 0.5) * reactJ));
    var gz = st.gim && nr.gim, kind = st.gim;
    if (aware && kind === 'wind' && (c.windK > 0 || (T.gimAhead(nr.s) < c.speed * 0.5))) {   // 바람 반대로 살짝 (솜씨만큼 정확)
      var wd = T.city.wind || [0, -1], wn = (wd[0] * -Math.sin(c.a) + wd[1] * Math.cos(c.a));   // 바람의 오른쪽 성분
      steer = Math.max(-1, Math.min(1, steer - wn * (0.18 + 0.2 * skill) * Math.max(0.5, c.windK)));
    }
    var ca = T.curvAhead(nr.s + 1, 3 + c.speed * (0.22 + 0.08 * R()));
    var caFar = T.curvAhead(nr.s + 6, 14 + c.speed * 1.3);
    var latNeed = c.speed * c.speed * ca.k;
    var drift = false;
    var th = P.gripLat * (0.95 - 0.2 * skill);
    var sandNear = kind === 'sand' && (gz || T.gimAhead(nr.s) < c.speed * 0.6);
    if (aware && sandNear) th *= 0.5;
    if (aware && gz && kind === 'hairpin') th *= 0.6;
    if (st.first && st.firstDriftStartT < 0 && ca.k > 0.015) th = 0;   // 첫 판: 안내 화살표가 뜨는 첫 코너에서 드리프트
    if (!c.drifting && latNeed > th && c.speed > P.driftMinSpeed + 2 && Math.abs(nr.off) < nr.w / 2 - 2) {
      hold = 0.12 + skill * 0.1 + R() * 0.1; steer = ca.sign;
    }
    if (c.drifting && latNeed > th * 0.55) hold = Math.max(hold, 0.05);
    if (aware && c.drifting && gz && (kind === 'hairpin' || kind === 'sand') && c.stage < 3 && skill > 0.3) hold = Math.max(hold, 0.04);   // 헤어핀·모래 구간: 3단까지 끌기
    if (hold > 0) { drift = true; hold -= dt; }
    if (c.drifting && c.driftT > 0.15) {   // 코너가 풀리면(필요한 회전 < 카운터 최소 회전) 뗌
      var needR = angDiff(want, va) * (2.2 + skill) * c.dir, minR = P.driftTurn * c.def.drift * (1 - P.driftSteerK);
      if (needR < minR * (1.3 - skill * 0.3)) { drift = false; hold = 0; }
      // 잘하는 사람은 3단 직전이면 조금 더 끌어서 3단을 만든다 (솜씨만큼 0~0.3초)
      var SS = C.drift.stageSec;
      if (!drift && c.stage === 2 && c.charge > SS[2] - 0.3 * skill && skill > 0.3) { drift = true; hold = 0.02; }
    }
    if (c.drifting && Math.abs(nr.off) > nr.w / 2 - 1.6 && nr.off * c.dir < 0) drift = false;   // 바깥 벽 가까우면 뗌
    // 순간 부스트: 드리프트가 끝나면 가속 키를 잠깐 뗐다가 누름
    if (wasDrift && !c.drifting && !opt.noKick) { gasOff = 0.03; kickWait = 0.04 + (1 - skill) * 0.35 * R() + R() * 0.08; }
    wasDrift = c.drifting;
    var lat = 19 + skill * 8;
    var vt = Math.min(c.def.top * 1.4, T.limitSpeed(nr.s + 2, lat, 16 + skill * 8, 30 + c.speed * 1.6, aware && (kind === 'sand' || kind === 'hairpin') ? (kind === 'sand' ? 0.6 : 0.8) : 0) * (c.drifting ? 1.25 : 1));
    var gas = c.speed < vt + 1 || c.drifting, brake = !c.drifting && c.speed > vt + 6;
    if (kickWait >= 0) { kickWait -= dt; gas = kickWait <= 0; if (kickWait <= 0) kickWait = -1; }
    else if (gasOff > 0) { gasOff -= dt; gas = false; }
    // 부스터: 초보는 직선이면 바로 · 잘할수록 1개는 비상용으로 모아 둠 (2개 가득이면 1개 씀 · 벽에 박아 느려졌을 때 씀) · 면허 ④ 는 2개 모이면 연속
    var saver = skill > 0.45, slow = c.speed < c.def.top * 0.55 && st.t > 5;
    var wantUse = !saver || c.stock >= B.stockMax || slow || st.mode === 'drift';
    if (opt.double) wantUse = c.stock >= 2 || (c.boostKind === 'item' && c.boostT > 0 && c.boostT < 0.3);
    var boost = !opt.noBoost && c.stock > 0 && (caFar.k < 0.012 || opt.double) && wantUse && R() < 0.04 + skill * 0.2 + (opt.double ? 0.6 : 0);
    if (boost && useHold) boost = false;   // 한 번 누른 뒤 한 번 떼기
    useHold = boost;
    return { steer: steer, gas: gas, brake: brake, drift: drift, boost: boost };
  };
}

function runOne(cityId, mode, skill, seed, opt) {
  opt = opt || {};
  var T = tracks[cityId];
  var R = G.track.rng(seed * 7 + 3);
  var st = K.newRace(T, mode, { car: opt.car || 'kart', seed: seed, first: !!opt.first, laps: opt.laps, lic: opt.lic, gim: opt.gim });
  var drive = driver(skill, R, { noKick: opt.noKick, noBoost: opt.noBoost, double: opt.lic && opt.lic.id === 4, naive: opt.naive }), dt = C.dt, frame = 0, inp = { steer: 0 }, maxT = 400, prog = [], stuckMax = 0, lastTotal = -1e9, still = 0;
  while (!st.over && st.t < maxT) {
    if (frame % 2 === 0) inp = opt.noPlayer ? { steer: 0 } : drive(st);
    K.step(st, inp, dt); frame++;
    if (st.phase === 'run') {
      if (st.me.total > lastTotal + 0.5) { lastTotal = st.me.total; still = 0; } else still += dt;
      stuckMax = Math.max(stuckMax, still);
    }
    if (opt.noPlayer && st.ais.every(function (a) { return a.done; })) break;
  }
  return {
    city: cityId, mode: mode, skill: +skill.toFixed(2), done: st.over, t: +st.t.toFixed(2), finishT: +st.finishT.toFixed(2), place: st.place,
    score: st.score, bestCombo: st.bestCombo, bestMult: st.bestMult, kicks: st.kicks, kickChances: st.kickChances, gaugeFull: +st.gaugeFullT.toFixed(2), fillDrift: st.driftTimeAtStock.length > 1 ? +(st.driftTimeAtStock[1] - st.driftTimeAtStock[0]).toFixed(2) : -1, fillWall: st.stockT.length > 1 ? +(st.stockT[1] - st.stockT[0]).toFixed(2) : -1, stockLeft: st.me.stock, chainBreaks: st.chainBreaks, drifts: st.drifts, fails: st.fails, walls: st.wallHits, resets: st.me.reset, boosts: st.boosts,
    firstDrift: +st.firstDriftT.toFixed(1), firstDriftStart: +st.firstDriftStartT.toFixed(1), firstBoost: +st.firstBoostT.toFixed(1), stuckMax: +stuckMax.toFixed(2),
    lapTimes: st.lapTimes.map(function (x) { return +x.toFixed(2); }),
    boostPct: +(100 * st.boostTime / Math.max(1, mode === 'drift' ? C.driftSec : st.finishT || st.t)).toFixed(1), kickCh: st.kickCh.slice(), kickOk: st.kickOk.slice(), kickAny: st.kickAny, kickN: st.kickChances, big: st.bigKicks, longest: +st.longest.toFixed(2),
    licPass: st.licPass, licFail: st.licFail, stageHits: st.stageHits.slice(), dls: st.dls,
    firstGim: +st.firstGimT.toFixed(1), gimN: st.gimN, gimDrifts: st.gimDrifts, gimBonus: st.gimBonus,
    aiTimes: st.ais.map(function (a) { return +(a.done ? a.finishT : a.finishT).toFixed(2); })
  };
}
function pct(arr, p) { if (!arr.length) return null; var a = arr.slice().sort(function (x, y) { return x - y; }); return +a[Math.min(a.length - 1, Math.floor(p * (a.length - 1) + 0.5))].toFixed(1); }
function dist(arr) { return { n: arr.length, min: pct(arr, 0), p10: pct(arr, 0.1), p50: pct(arr, 0.5), p90: pct(arr, 0.9), max: pct(arr, 1) }; }

/** 역주행 꼼수 검사: 결승선 뒤로 넘었다 다시 넘기 · 체크포인트 건너뛰기 → 바퀴가 늘면 안 됨 */
function exploitTest(cityId) {
  var T = tracks[cityId], st = K.newRace(T, 'ta', { car: 'kart', seed: 1 }), out = {};
  st.phase = 'run';
  function put(sv) { var p = T.at(sv); st.me.x = p.x; st.me.y = p.y; st.me.a = p.a; st.me.vx = 0; st.me.vy = 0; K.step(st, { steer: 0 }, C.dt); }
  var L = T.L, s;
  for (s = 30; s > -20; s -= 1.5) put(s);        // 뒤로 결승선 넘기
  for (s = -20; s < 30; s += 1.5) put(s);        // 다시 앞으로
  out.backForth = st.me.lap;
  for (var r = 0; r < 3; r++) { for (s = 30; s > -20; s -= 1.5) put(s); for (s = -20; s < 30; s += 1.5) put(s); }
  out.backForth3 = st.me.lap;
  for (s = 30; s < L * 0.6; s += 2) put(s);      // 절반만 가고 되돌아와 넘기
  for (s = L * 0.6; s > -10; s -= 2) put(s); for (s = -10; s < 20; s += 2) put(s);
  out.halfBack = st.me.lap;
  for (s = 20; s < L + 20; s += 2) put(s);       // 정상 한 바퀴
  out.fullLap = st.me.lap; out.lapTimes = st.lapTimes.length;
  out.ok = out.backForth === 0 && out.backForth3 === 0 && out.halfBack === 0 && out.fullLap === 1;
  return out;
}
/** Shift 꾹 재시작 꼼수: 드리프트 키를 누른 채 좌우만 바꾸면 드리프트가 다시 시작되면 안 됨 (떼었다 눌러야) */
function holdExploit(cityId) {
  var T = tracks[cityId], st = K.newRace(T, 'ta', { car: 'kart', seed: 3 }), dt = C.dt, starts = 0, t = 0;
  st.phase = 'run';
  while (t < 3) { K.step(st, { gas: true, steer: 0 }, dt); t += dt; }            // 속도 내기
  var sgn = 1;
  for (var i = 0; i < 360; i++) {                                                  // 3초 동안 Shift 꾹 + 0.12초마다 좌우 바꾸기 (+ 떼지 않고 가속 톡)
    if (i % 14 === 0) sgn = -sgn;
    var wasD = st.me.drifting;
    K.step(st, { gas: i % 20 !== 0, steer: sgn, drift: true }, dt);
    if (!wasD && st.me.drifting) starts++;
  }
  return { starts: starts, kicks: st.kicks, ok: starts <= 1 && st.kicks === 0 };
}
var tracks = {};
G.CITIES.forEach(function (c) { tracks[c.id] = G.track.build(c); });
var out = { date: new Date().toISOString(), runs: RUNS, tracks: {}, cities: {} };
G.CITIES.forEach(function (city) {
  var T = tracks[city.id];
  out.tracks[city.id] = { length: +T.L.toFixed(1), points: T.n, buildings: T.scene.blds.length, lamps: T.scene.lamps.length, neons: T.scene.neons.length, trees: T.scene.trees.length };
  var res = { race: [], ta: [], drift: [], aiOnly: [] };
  for (var r = 0; r < RUNS; r++) {
    var skill = r / Math.max(1, RUNS - 1);
    res.race.push(runOne(city.id, 'race', skill, 100 + r));
    res.ta.push(runOne(city.id, 'ta', skill, 200 + r));
    res.drift.push(runOne(city.id, 'drift', skill, 300 + r));
    if (r < 10) res.aiOnly.push(runOne(city.id, 'race', 0.5, 400 + r, { noPlayer: true }));
  }
  var first = runOne(city.id, 'race', 0.3, 999, { first: true });
  var exploit = exploitTest(city.id);
  // 처음 하는 사람 흉내 20판 (1바퀴, 솜씨 0~0.6): 첫 드리프트 시작 시각 · 미니 터보 사용
  var firsts = []; for (var f = 0; f < 20; f++) firsts.push(runOne(city.id, 'race', f / 19 * 0.6, 700 + f, { first: true, noKick: f % 2 === 0 }));
  if (args.indexOf('--dbg') >= 0) firsts.forEach(function (x) { if (!x.boosts) console.log(city.id, 'no boost', x.skill, 'drifts', x.drifts, 'fails', x.fails, 'firstDrift', x.firstDrift, x.firstDriftStart); });
  function col(list, k) { return list.map(function (x) { return x[k]; }); }
  var aiAll = []; res.aiOnly.forEach(function (x) { aiAll = aiAll.concat(x.aiTimes); });
  var aiInRace = []; res.race.forEach(function (x) { aiInRace = aiInRace.concat(x.aiTimes); });
  var taT = col(res.ta, 'finishT'), dS = col(res.drift, 'score'); out.cities[city.id + '_raw'] = { taT: taT, dS: dS };
  var m = city.medals;
  out.cities[city.id] = {
    completion: {
      race: res.race.filter(function (x) { return x.done; }).length + '/' + RUNS, ta: res.ta.filter(function (x) { return x.done; }).length + '/' + RUNS, drift: res.drift.filter(function (x) { return x.done; }).length + '/' + RUNS,
      resets: dist(col(res.race, 'resets').concat(col(res.ta, 'resets'))), stuckMaxSec: Math.max.apply(null, col(res.race, 'stuckMax').concat(col(res.ta, 'stuckMax'), col(res.drift, 'stuckMax'))),
      walls: dist(col(res.ta, 'walls'))
    },
    raceTime: dist(col(res.race, 'finishT')), place: dist(col(res.race, 'place')),
    placeCount: [1, 2, 3, 4, 5].map(function (p) { return res.race.filter(function (x) { return x.place === p; }).length; }),
    aiOnlyTime: dist(aiAll), aiInRaceTime: dist(aiInRace),
    taTime: dist(taT), lap: dist([].concat.apply([], col(res.ta, 'lapTimes'))),
    taMedal: { bronze: taT.filter(function (t) { return t <= m.ta[0]; }).length, silver: taT.filter(function (t) { return t <= m.ta[1]; }).length, gold: taT.filter(function (t) { return t <= m.ta[2]; }).length },
    driftScore: dist(dS), driftCombo: dist(col(res.drift, 'bestCombo')),
    driftMedal: { bronze: dS.filter(function (t) { return t >= m.drift[0]; }).length, silver: dS.filter(function (t) { return t >= m.drift[1]; }).length, gold: dS.filter(function (t) { return t >= m.drift[2]; }).length },
    raceDriftScore: dist(col(res.race, 'score')),
    firstDriftSec: dist(col(res.race, 'firstDrift').filter(function (x) { return x >= 0; })), firstDriftStartSec: dist(col(res.race, 'firstDriftStart').filter(function (x) { return x >= 0; })), firstBoostSec: dist(col(res.race, 'firstBoost').filter(function (x) { return x >= 0; })),
    exploit: exploit, holdExploit: holdExploit(city.id),
    driftLen: [0, 1, 2].map(function (b) { var a = []; res.race.concat(res.ta).forEach(function (x) { var sb = x.skill < 0.34 ? 0 : x.skill < 0.67 ? 1 : 2; if (sb === b) a = a.concat(x.dls); }); return dist(a); }),
    boostPct: dist(col(res.race.concat(res.ta), 'boostPct')),
    stockLeftAvg: +(col(res.race.concat(res.ta), 'stockLeft').reduce(function (a, b) { return a + b; }, 0) / (res.race.length + res.ta.length)).toFixed(2),
    bigPerRace: dist(col(res.race.concat(res.ta), 'big')), longest: dist(col(res.race.concat(res.ta), 'longest')),
    kickStage: (function () {   // [초보, 중간, 숙련] × [1단, 2단, 3단] 성공률 · 기회 수
      var a = res.race.concat(res.ta, res.drift), out = {};
      ['novice', 'mid', 'expert'].forEach(function (nm, bI) {
        var ok = [0, 0, 0], ch = [0, 0, 0];
        a.forEach(function (x) { var sb = x.skill < 0.34 ? 0 : x.skill < 0.67 ? 1 : 2; if (sb !== bI) return; for (var q = 0; q < 3; q++) { ok[q] += x.kickOk[q]; ch[q] += x.kickCh[q]; } });
        out[nm] = ch.map(function (n, q) { return n ? +(ok[q] / n).toFixed(2) : null; }); out[nm + 'N'] = ch;
        var an = 0, aa = 0; a.forEach(function (x) { var sb = x.skill < 0.34 ? 0 : x.skill < 0.67 ? 1 : 2; if (sb === bI) { an += x.kickN; aa += x.kickAny; } }); out[nm + 'Any'] = +(aa / Math.max(1, an)).toFixed(2);
      });
      return out;
    })(),
    gaugeFullSec: dist(col(res.race.concat(res.ta), 'gaugeFull').filter(function (x) { return x >= 0; })),   // 출발 → 첫 부스터 저장 (첫 드리프트 보장 포함)
    kick: (function () { var a = res.race.concat(res.ta, res.drift), k = 0, n = 0; a.forEach(function (x) { k += x.kicks; n += x.kickChances; }); return { ok: k, chances: n, rate: +(k / Math.max(1, n)).toFixed(3), bySkill: [0, 1, 2].map(function (b) { var kk = 0, nn = 0; a.forEach(function (x) { var sb = x.skill < 0.34 ? 0 : x.skill < 0.67 ? 1 : 2; if (sb === b) { kk += x.kicks; nn += x.kickChances; } }); return +(kk / Math.max(1, nn)).toFixed(2); }) }; })(),
    boostsPerRace: dist(col(res.race, 'boosts')),
    fillDriftSec: dist(col(res.race.concat(res.ta), 'fillDrift').filter(function (x) { return x >= 0; })),   // 게이지 0→100 에 든 드리프트 시간 (보장 한 개 뒤 두 번째)
    fillWallSec: dist(col(res.race.concat(res.ta), 'fillWall').filter(function (x) { return x >= 0; })),     // 그 사이 실제 흐른 시간
    firstRuns: { n: firsts.length, driftStartLe5: firsts.filter(function (x) { return x.firstDriftStart >= 0 && x.firstDriftStart <= 5; }).length, turboUsed: firsts.filter(function (x) { return x.boosts > 0; }).length, firstBoost: dist(col(firsts, 'firstBoost').filter(function (x) { return x >= 0; })), driftStart: dist(col(firsts, 'firstDriftStart')), place: dist(col(firsts, 'place')), time: dist(col(firsts, 'finishT')) },
    firstTimer: { place: first.place, firstDrift: first.firstDrift, firstBoost: first.firstBoost, finishT: first.finishT }
  };
});
// ───── 버기 면허 5개 (솜씨 0~1 × 면허마다 RUNS 판) + 처음 사람의 면허 ① (통과할 때까지 다시 · 누적 시간) ─────
out.lic = C.lic.map(function (L) {
  var rs = [];
  for (var r = 0; r < RUNS; r++) rs.push(runOne(L.city, 'lic', r / Math.max(1, RUNS - 1), 900 + r * 13 + L.id, { lic: L }));
  var pass = rs.filter(function (x) { return x.licPass; }), nov = rs.filter(function (x) { return x.skill < 0.34; }), ex = rs.filter(function (x) { return x.skill >= 0.67; });
  var stars = pass.map(function (x) { return K.licStars(L, true, x.finishT); });
  return { id: L.id, name: L.name, pass: pass.length + '/' + rs.length, novicePass: nov.filter(function (x) { return x.licPass; }).length + '/' + nov.length, expertPass: ex.filter(function (x) { return x.licPass; }).length + '/' + ex.length,
    time: dist(pass.map(function (x) { return x.finishT; })), stars: [1, 2, 3].map(function (n) { return stars.filter(function (q) { return q === n; }).length; }), fails: rs.filter(function (x) { return !x.licPass; }).map(function (x) { return x.licFail; }) };
});
out.lic1First = (function () {   // 처음 하는 사람(솜씨 0~0.3) 20명: 면허 ① 을 통과할 때까지 다시 → 누적 시간(다시 하기 1초 포함)
  var tot = [];
  for (var f = 0; f < 20; f++) { var sum = 0, n = 0, x; do { x = runOne('seoul', 'lic', f / 19 * 0.3, 5000 + f * 31 + n, { lic: C.lic[0] }); sum += x.finishT + 1; n++; } while (!x.licPass && n < 5); tot.push({ t: +sum.toFixed(1), tries: n, pass: x.licPass }); }
  return { within90: tot.filter(function (q) { return q.pass && q.t <= 90; }).length + '/20', time: dist(tot.map(function (q) { return q.t; })), tries: dist(tot.map(function (q) { return q.tries; })) };
})();
// ───── 오늘의 도시: 6도시 × 타임어택 2바퀴(시드 = 그날) — 완주·시간 ─────
out.daily = G.CITIES.map(function (city) {
  var rs = []; for (var r = 0; r < 6; r++) rs.push(runOne(city.id, 'ta', r / 5, 6000 + r, { laps: C.laps }));
  return { city: city.id, done: rs.filter(function (x) { return x.done; }).length + '/' + rs.length, time: dist(rs.map(function (x) { return x.finishT; })) };
});
// ───── (v0.4) 새 도시 3개 + 도시 기믹 ─────
// 완주 = 2바퀴 타임 어택을 60초(한 판 목표) 안에 · 되돌림 0. 초보 = 솜씨 0~0.33 (RUNS 판) · 기믹 켬/끔 = 같은 시드로 gim 만 바꿈(솜씨 0~1) ·
// naive = 기존 도시에서 익힌 라인 그대로인 숙련 봇(솜씨 1, 기믹 모름) 6판 → 금메달 못 따야 함(부산: 드리프트 · 제주·두바이풍: 타임 어택) ·
// 첫 기믹 = 출발 뒤 처음 기믹 구간에 들어간 시각(도시 입장 10~30초 안 1회 이상)
out.v04 = {};
G.CITIES.forEach(function (city) {
  var id = city.id, nov = [], on = [], off = [], fg = [];
  for (var r = 0; r < RUNS; r++) {
    var sk = r / Math.max(1, RUNS - 1);
    nov.push(runOne(id, 'ta', sk * 0.33, 7100 + r));
    on.push(runOne(id, 'ta', sk, 7300 + r));
    off.push(runOne(id, 'ta', sk, 7300 + r, { gim: false }));
  }
  function fin(x) { return x.done && x.finishT <= 60 && x.resets === 0; }
  var m = city.medals, nT = [], nD = [];
  for (var q = 0; q < 6; q++) { nT.push(runOne(id, 'ta', 1, 800 + q, { naive: true }).finishT); nD.push(runOne(id, 'drift', 1, 810 + q, { naive: true }).score); }
  var o = out.v04[id] = {
    gimmick: city.gimmick || null,
    noviceFinish: +(nov.filter(fin).length / nov.length * 100).toFixed(1), noviceBronze: +(nov.filter(function (x) { return x.finishT <= m.ta[0]; }).length / nov.length * 100).toFixed(1),
    noviceTA: dist(nov.map(function (x) { return x.finishT; })), noviceWalls: dist(nov.map(function (x) { return x.walls; })),
    finishOn: +(on.filter(fin).length / on.length * 100).toFixed(1), finishOff: +(off.filter(fin).length / off.length * 100).toFixed(1),
    taOn: dist(on.map(function (x) { return x.finishT; })), taOff: dist(off.map(function (x) { return x.finishT; })),
    firstGim: dist(on.map(function (x) { return x.firstGim; }).filter(function (x) { return x >= 0; })), gimWithin30: on.filter(function (x) { return x.firstGim >= 0 && x.firstGim <= 30; }).length + '/' + on.length,
    gimPerRun: dist(on.map(function (x) { return x.gimN; })),
    naiveTA: nT.map(function (x) { return +x.toFixed(2); }), naiveDrift: nD, naiveGoldTA: nT.filter(function (t) { return t <= m.ta[2]; }).length + '/6', naiveGoldDrift: nD.filter(function (v) { return v >= m.drift[2]; }).length + '/6'
  };
  o.diffPP = +Math.abs(o.finishOn - o.finishOff).toFixed(1);
  console.log('v04', id, (city.gimmick || '-'), '| novice finish', o.noviceFinish + '%', 'bronze', o.noviceBronze + '%', 'TA p50', o.noviceTA.p50, '| finish on/off', o.finishOn + '/' + o.finishOff + ' (' + o.diffPP + 'pp)', 'TA p50 on/off', o.taOn.p50 + '/' + o.taOff.p50,
    '| firstGim p50/max', o.firstGim.p50 + '/' + o.firstGim.max, '≤30s', o.gimWithin30, '| naive gold ta', o.naiveGoldTA, 'drift', o.naiveGoldDrift, '(ta ' + o.naiveTA.join(',') + ' gold ' + m.ta[2] + ' · drift ' + nD.join(',') + ' gold ' + m.drift[2] + ')');
});
// ───── 표 (CHANGELOG 용) ─────
function table() {
  var ids = G.CITIES.map(function (c) { return c.id; }), L = [];
  function row(name, fn, goal, all) { L.push('| ' + name + ' | ' + ids.map(function (id) { return fn(out.cities[id]); }).join(' | ') + ' | ' + (all == null ? '-' : all) + ' | ' + goal + ' |'); }
  function pool(fn) { var a = 0, b = 0; ids.forEach(function (id) { var r = fn(out.cities[id]); a += r[0]; b += r[1]; }); return b ? a / b : 0; }
  var raws = {}; ids.forEach(function (id) { raws[id] = out.cities[id]; });
  function pctS(v) { return Math.round(v * 100) + '%'; }
  var allBoost = pool(function (o) { return [o.boostPct.p50, 1]; }).toFixed(1) + '%';
  var allAny = pctS(pool(function (o) { return [o.kickStage.noviceAny * o.kickStage.noviceN.reduce(function (p, q) { return p + q; }, 0), o.kickStage.noviceN.reduce(function (p, q) { return p + q; }, 0)]; }));
  var allBigN = pctS(pool(function (o) { return [(o.kickStage.novice[2] || 0) * o.kickStage.noviceN[2], o.kickStage.noviceN[2]]; }));
  var allBigE = pctS(pool(function (o) { return [(o.kickStage.expert[2] || 0) * o.kickStage.expertN[2], o.kickStage.expertN[2]]; }));
  var allLeft = pool(function (o) { return [o.stockLeftAvg, 1]; }).toFixed(2), allFirst = pctS(pool(function (o) { return [o.placeCount[0], RUNS]; }));
  L.push('| 지표 | ' + ids.join(' | ') + ' | 전체 | 목표 |'); L.push('|---|' + ids.map(function () { return '---'; }).join('|') + '|---|---|');
  row('부스트 켜진 시간 p50', function (o) { return o.boostPct.p50 + '%'; }, '15~20%', allBoost);
  row('작은 부스트(아무 단계) 초보 성공', function (o) { return Math.round(o.kickStage.noviceAny * 100) + '%'; }, '≥70%', allAny);
  row('큰 부스트(3단) 초보 성공', function (o) { return o.kickStage.novice[2] == null ? '-' : Math.round(o.kickStage.novice[2] * 100) + '% (' + o.kickStage.noviceN[2] + ')'; }, '≤35%', allBigN);
  row('큰 부스트(3단) 숙련 성공', function (o) { return o.kickStage.expert[2] == null ? '-' : Math.round(o.kickStage.expert[2] * 100) + '% (' + o.kickStage.expertN[2] + ')'; }, '≥65%', allBigE);
  row('판 끝 남은 부스터 평균', function (o) { return o.stockLeftAvg; }, '≥0.5', allLeft);
  row('레이스 1등', function (o) { return Math.round(o.placeCount[0] / RUNS * 100) + '%'; }, '25~40%', allFirst);
  row('판당 큰 부스트 p50', function (o) { return o.bigPerRace.p50; }, '-');
  row('Shift 꾹 재시작', function (o) { return o.holdExploit.ok ? '없음' : '있음 ' + o.holdExploit.starts; }, '없음');
  return L.join('\n');
}
if (args.indexOf('--full') >= 0) console.log(JSON.stringify(out, null, 1));
else Object.keys(out.cities).filter(function (id) { return id.indexOf('_raw') < 0; }).forEach(function (id) { var taT = out.cities[id + '_raw'].taT, dS = out.cities[id + '_raw'].dS; var o = out.cities[id]; console.log(id, 'len', out.tracks[id].length, 'bld', out.tracks[id].buildings, '| done', o.completion.race, o.completion.ta, o.completion.drift, 'resets max', o.completion.resets.max, 'stuck', o.completion.stuckMaxSec, 'walls p50', o.completion.walls.p50, '\n  race p50', o.raceTime.p50, 'places', o.placeCount.join('/'), 'aiOnly', o.aiOnlyTime.p10 + '~' + o.aiOnlyTime.p90, 'aiInRace', o.aiInRaceTime.p10 + '~' + o.aiInRaceTime.p90, '\n  ta', o.taTime.min + '/' + o.taTime.p50 + '/' + o.taTime.p90, 'lap p50', o.lap.p50, 'medal b/s/g', o.taMedal.bronze + '/' + o.taMedal.silver + '/' + o.taMedal.gold, '\n  drift', o.driftScore.min + '/' + o.driftScore.p50 + '/' + o.driftScore.max, 'combo p50', o.driftCombo.p50, 'medal', o.driftMedal.bronze + '/' + o.driftMedal.silver + '/' + o.driftMedal.gold, '| 1st drift start p50/p90', o.firstDriftStartSec.p50 + '/' + o.firstDriftStartSec.p90, 'bank', o.firstDriftSec.p50, 'boost', o.firstBoostSec.p50, '\n  first runs: drift start<=5s', o.firstRuns.driftStartLe5 + '/' + o.firstRuns.n, 'booster used', o.firstRuns.turboUsed + '/' + o.firstRuns.n, '\n  gauge→1st booster p50/p90', o.gaugeFullSec.p50 + '/' + o.gaugeFullSec.p90, 'kick', o.kick.ok + '/' + o.kick.chances + ' (' + o.kick.rate + ') by skill ' + o.kick.bySkill.join('/'), 'boosts/race p50', o.boostsPerRace.p50, '\n ', 'time p50', o.firstRuns.time.p50, '| medal thresholds (bot p80/p45/p15) ta', pct(taT, 0.8) + '/' + pct(taT, 0.45) + '/' + pct(taT, 0.15), 'drift', pct(dS, 0.2) + '/' + pct(dS, 0.55) + '/' + pct(dS, 0.85), '| 1st place', o.placeCount[0] + '/' + RUNS, '| exploit', JSON.stringify(o.exploit)); });
console.log('licenses', JSON.stringify(out.lic.map(function (l) { return [l.id, l.pass, 'nov ' + l.novicePass, 'exp ' + l.expertPass, 't ' + l.time.p10 + '/' + l.time.p50 + '/' + l.time.p90, 'stars ' + l.stars.join('/')]; })));
console.log('lic1 first-timer', JSON.stringify(out.lic1First), '\ndaily', JSON.stringify(out.daily.map(function (d) { return [d.city, d.done, d.time.p50]; })));
Object.keys(out.cities).filter(function (id) { return id.indexOf('_raw') < 0; }).forEach(function (id) { var o = out.cities[id]; console.log(id, 'boost%', o.boostPct.p50, 'kick nov', JSON.stringify(o.kickStage.novice), 'mid', JSON.stringify(o.kickStage.mid), 'exp', JSON.stringify(o.kickStage.expert), 'N', JSON.stringify(o.kickStage.noviceN), JSON.stringify(o.kickStage.expertN), 'left', o.stockLeftAvg, 'big p50', o.bigPerRace.p50, 'longest p50', o.longest.p50, 'hold', JSON.stringify(o.holdExploit), '\n   driftLen nov/mid/exp p50/p90', o.driftLen.map(function (d) { return d.p50 + '/' + d.p90; }).join(' ')); });
if (args.indexOf('--table') >= 0) console.log(table());
if (OUT) { fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); console.error('→ ' + OUT); }

/* 8번 봇: node vm 에 config/cities/track/core 를 올려 도시 3곳 × 모드 3개를 사람 흉내 운전자로 돌린다 (DOM 없음).
 * 운전자 = 코스 중앙선 앞 점 쫓기(pure pursuit) + 코너 한계 속도 + 코너에서 드리프트 키(솜씨 0~1 로 타이밍·각이 흔들림).
 * 확인: 완주(벽 끼임·되돌림 횟수) · AI 완주 시간 분포(AI 만 달리는 판 포함) · 드리프트 점수 분포 · 메달 목표 비율 · 첫 드리프트/부스터 시각.
 * 실행: node games/08-city-drift/tools/bot-sim.js [--runs 40] [--json docs/bot/city-drift-bot.json] */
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

/** 사람 흉내 운전자. skill 0(초보)~1(잘함) */
function driver(skill, R, noBoost) {
  var driftHold = 0, reactJ = (1 - skill) * 0.25;
  return function (st) {
    var c = st.me, T = st.T;
    var nr = T.nearest(c.x, c.y, c.idx);
    var look = 7 + c.speed * 0.42;
    var laneOff = -T.curvAhead(nr.s, 30).sign * Math.min(3, nr.w / 2 - 2.5) * 0.5;
    var tp = T.at(nr.s + look);
    var tx = tp.x + tp.nx * laneOff, ty = tp.y + tp.ny * laneOff;
    var want = Math.atan2(ty - c.y, tx - c.x);
    var err = angDiff(want, c.a);
    // 드리프트 중엔 차 머리가 안쪽 → 속도 방향 기준으로
    if (c.drifting || Math.abs(c.slip) > 0.15) err = angDiff(want, Math.atan2(c.vy, c.vx)) * 1.2 - c.slip * (0.55 + 0.3 * skill);
    var steer = Math.max(-1, Math.min(1, err * 2.6 + (R() - 0.5) * reactJ));
    var ca = T.curvAhead(nr.s + 6, 14 + c.speed * 1.3);
    var lat = 15 + skill * 6;
    var vt = Math.min(c.def.top * 1.3, T.limitSpeed(nr.s + 2, lat, 14 + skill * 8, 30 + c.speed * 1.6) * (c.drifting ? 1.1 : 1));
    var gas = c.speed < vt + 1, brake = c.speed > vt + 5;
    var corner = T.curvAhead(nr.s, 10 + c.speed * 0.35).k;
    var drift = false;
    if (corner > 0.019 && c.speed > 14) driftHold = 0.35 + skill * 0.5 + R() * 0.2;
    if (driftHold > 0) { drift = true; driftHold -= 1 / 60; }
    if (Math.abs(nr.off) > nr.w / 2 - 2.2) drift = false;
    var boost = !noBoost && c.gauge >= C.boost.cell && ca.k < 0.012 && R() < 0.05 + skill * 0.2;
    return { steer: steer, gas: gas, brake: brake, drift: drift, boost: boost };
  };
}

function runOne(cityId, mode, skill, seed, opt) {
  opt = opt || {};
  var T = tracks[cityId];
  var R = G.track.rng(seed * 7 + 3);
  var st = K.newRace(T, mode, { car: opt.car || 'kart', seed: seed, first: !!opt.first, laps: opt.laps });
  var drive = driver(skill, R, opt.touch), dt = C.dt, frame = 0, inp = { steer: 0 }, maxT = 400, prog = [], stuckMax = 0, lastTotal = -1e9, still = 0;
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
    score: st.score, bestCombo: st.bestCombo, bestMult: st.bestMult, minis: st.minis, chainBreaks: st.chainBreaks, drifts: st.drifts, fails: st.fails, walls: st.wallHits, resets: st.me.reset, boosts: st.boosts,
    firstDrift: +st.firstDriftT.toFixed(1), firstDriftStart: +st.firstDriftStartT.toFixed(1), firstBoost: +st.firstBoostT.toFixed(1), stuckMax: +stuckMax.toFixed(2),
    lapTimes: st.lapTimes.map(function (x) { return +x.toFixed(2); }),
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
  var firsts = []; for (var f = 0; f < 20; f++) firsts.push(runOne(city.id, 'race', f / 19 * 0.6, 700 + f, { first: true, touch: f % 2 === 0 }));
  if (args.indexOf('--dbg') >= 0) firsts.forEach(function (x) { if (!x.minis) console.log(city.id, 'no mini', x.skill, 'drifts', x.drifts, 'fails', x.fails, 'boosts', x.boosts, 'firstDrift', x.firstDrift, x.firstDriftStart); });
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
    exploit: exploit,
    firstRuns: { n: firsts.length, driftStartLe5: firsts.filter(function (x) { return x.firstDriftStart >= 0 && x.firstDriftStart <= 5; }).length, miniUsed: firsts.filter(function (x) { return x.minis > 0; }).length, turboUsed: firsts.filter(function (x) { return x.boosts > 0; }).length, touchMini: firsts.filter(function (x, i) { return i % 2 === 0 && x.minis > 0; }).length + '/' + Math.ceil(firsts.length / 2), driftStart: dist(col(firsts, 'firstDriftStart')), place: dist(col(firsts, 'place')), time: dist(col(firsts, 'finishT')) },
    firstTimer: { place: first.place, firstDrift: first.firstDrift, firstBoost: first.firstBoost, finishT: first.finishT }
  };
});
if (args.indexOf('--full') >= 0) console.log(JSON.stringify(out, null, 1));
else Object.keys(out.cities).filter(function (id) { return id.indexOf('_raw') < 0; }).forEach(function (id) { var taT = out.cities[id + '_raw'].taT, dS = out.cities[id + '_raw'].dS; var o = out.cities[id]; console.log(id, 'len', out.tracks[id].length, 'bld', out.tracks[id].buildings, '| done', o.completion.race, o.completion.ta, o.completion.drift, 'resets max', o.completion.resets.max, 'stuck', o.completion.stuckMaxSec, 'walls p50', o.completion.walls.p50, '\n  race p50', o.raceTime.p50, 'places', o.placeCount.join('/'), 'aiOnly', o.aiOnlyTime.p10 + '~' + o.aiOnlyTime.p90, 'aiInRace', o.aiInRaceTime.p10 + '~' + o.aiInRaceTime.p90, '\n  ta', o.taTime.min + '/' + o.taTime.p50 + '/' + o.taTime.p90, 'lap p50', o.lap.p50, 'medal b/s/g', o.taMedal.bronze + '/' + o.taMedal.silver + '/' + o.taMedal.gold, '\n  drift', o.driftScore.min + '/' + o.driftScore.p50 + '/' + o.driftScore.max, 'combo p50', o.driftCombo.p50, 'medal', o.driftMedal.bronze + '/' + o.driftMedal.silver + '/' + o.driftMedal.gold, '| 1st drift start p50/p90', o.firstDriftStartSec.p50 + '/' + o.firstDriftStartSec.p90, 'bank', o.firstDriftSec.p50, 'boost', o.firstBoostSec.p50, '\n  first runs: drift start<=5s', o.firstRuns.driftStartLe5 + '/' + o.firstRuns.n, 'turbo used', o.firstRuns.turboUsed + '/' + o.firstRuns.n, 'touch mini', o.firstRuns.touchMini, 'time p50', o.firstRuns.time.p50, '| medal thresholds (bot p80/p45/p15) ta', pct(taT, 0.8) + '/' + pct(taT, 0.45) + '/' + pct(taT, 0.15), 'drift', pct(dS, 0.2) + '/' + pct(dS, 0.55) + '/' + pct(dS, 0.85), '| 1st place', o.placeCount[0] + '/' + RUNS, '| exploit', JSON.stringify(o.exploit)); });
if (OUT) { fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); console.error('→ ' + OUT); }

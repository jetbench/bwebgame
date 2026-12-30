/* 버기 별길 항해 — 헤드리스 봇. 게임과 같은 js/data.js + js/sim.js 를 Node vm 에 올려 돌린다.
 * 사용: node games/04-star-voyage/tools/bot-sim.js [판수=1000] [--json 경로]
 * 봇 4종:
 *   awake  — 절대 동면 안 함 (나머지는 잘 함). 목표: 목성 전에 자원 부족
 *   smart  — 동면을 잘 씀. 목표: 끝까지 감
 *   avg    — 평균적인 사람: 예상 소모 표시를 보고 판단하지만 가끔 실수, 미니게임 점수 0.3~0.9
 *   kid    — 초등학생: 아무 선택이나 자주 고름, 동면은 50% 확률로만 씀, 미니게임 0.2~0.8
 * 고정 시드 → 같은 명령은 같은 결과. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var root = path.join(__dirname, '..');
var ctx = { window: {}, Math: Math, JSON: JSON, console: console };
ctx.window = ctx;
vm.createContext(ctx);
['js/data.js', 'js/sim.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }); });
var SV = ctx.SV, Sim = SV.Sim;

var N = parseInt(process.argv[2], 10) || 1000;
var jsonOut = process.argv.indexOf('--json') > 0 ? process.argv[process.argv.indexOf('--json') + 1] : null;

function mkRand(seed) { var st = { rng: seed >>> 0 }; return function () { return Sim.rnd(st); }; }

// 자원이 적을수록 더 아프게 느끼는 점수 (작을수록 좋음)
function badness(s, d) {
  var sc = 0;
  for (var k in d) {
    if (k === 'days') { sc += d[k] * 0.4; continue; }
    if (k === 'medkit') { sc -= d[k] * 8; continue; }
    var have = k === 'capsule' ? s.capsule : s.res[k];
    if (have === undefined) continue;
    var after = have + d[k];
    if (after <= 0 && k !== 'capsule') return 1e6;
    var w = k === 'capsule' ? 0.4 : 1 + 30 / Math.max(5, have);
    sc -= d[k] * w;
  }
  return sc;
}
function expFx(o, score) {
  var fx = {}, k;
  for (k in o.fx) fx[k] = o.fx[k];
  if (o.fail) for (k in o.fail) fx[k] = (fx[k] || 0) + o.fail[k] * (1 - score);
  return fx;
}

var POL = {
  awake: { sleep: 'never', err: 0.05, mg: [0.55, 0.9], explore: 1 },
  smart: { sleep: 'smart', err: 0.03, mg: [0.6, 0.95], explore: 1 },
  avg: { sleep: 'forecast', err: 0.25, mg: [0.3, 0.9], explore: 0.85, forecastMiss: 0.25 },
  kid: { sleep: 'coin', err: 0.5, mg: [0.2, 0.8], explore: 1 }
};

var survStats = { checks: 0, ok: 0, okHealthy: 0, healthy: 0, fails: {} };

function pickOption(s, card, p, R) {
  var c = Sim.findCard(card), best = -1, bestV = 1e9, en = [];
  // 생존 길 검사: 가장 나쁜 경우에도 살아남는 선택이 하나라도 있나
  var anyOk = false, healthy = Sim.KEYS.every(function (k) { return s.res[k] >= 15; });
  c.opts.forEach(function (o, i) {
    if (!Sim.optEnabled(s, o)) return;
    en.push(i);
    var w = Sim.worstFx(o), ok = true;
    for (var k in w) { if (k === 'days' || k === 'capsule' || k === 'medkit') continue; if (s.res[k] + w[k] <= 0) ok = false; }
    if (w.days) { var dr = Sim.dailyRates(s, false, Sim.curAU(s)); for (var k2 in dr) if (s.res[k2] + dr[k2] * w.days <= 0) ok = false; }
    if (ok) anyOk = true;
  });
  survStats.checks++; if (anyOk) survStats.ok++;
  if (healthy) { survStats.healthy++; if (anyOk) survStats.okHealthy++; else survStats.fails[card] = (survStats.fails[card] || 0) + 1; }
  if (R() < p.err) return en[Math.floor(R() * en.length)];
  en.forEach(function (i) {
    var o = c.opts[i], v = badness(s, expFx(o, o.game ? (p.mg[0] + p.mg[1]) / 2 : 1));
    if (v < bestV) { bestV = v; best = i; }
  });
  return best;
}

function orbitPlay(s, p, R, pol) {
  var st = SV.STOPS[s.stop];
  st.bodies.forEach(function (b) {
    if (!s.scanned[b]) { Sim.scan(s, b); Sim.answerQuiz(s, b, R() < (pol === 'kid' ? 0.6 : 0.8)); }
  });
  if (s.stop === 0) return;
  // 탐험
  st.bodies.forEach(function (b) {
    if (s.work > 0 && SV.BODIES[b].mode && !s.explored[b] && R() < p.explore) {
      Sim.startExplore(s, b);
      var n = 3 + Math.floor(R() * 3); if (R() < 0.15) n = 2; // 3~5개, 가끔 일찍 귀환
      Sim.finishExplore(s, b, n, b === 'europa' && n >= 3 && R() < 0.8);
    }
  });
  if (st.id === 'mars' && s.medkit > 0 && s.work > 0 && R() < (pol === 'kid' ? 0.5 : 0.75)) Sim.rescue(s);
  if (s.res.hp < 60 && s.medkit > 0) Sim.useMedkit(s);
  // 남은 작업: 가장 부족한 것 위주
  while (s.work > 0) {
    var acts = Sim.orbitActions(s).filter(function (a) { return a.kind === 'work' && a.ok; });
    if (!acts.length) break;
    var pick;
    if (R() < p.err) pick = acts[Math.floor(R() * acts.length)];
    else {
      var bestV = 1e9;
      acts.forEach(function (a) {
        var fx = a.fx, v = badness(s, fx);
        // 다음 길을 동면으로 갈 생각이면 캡슐 정비를 높이 친다
        if (a.id === 'capsule' && pol !== 'awake' && s.capsule < 70) v -= 25;
        if (v < bestV) { bestV = v; pick = a; }
      });
    }
    Sim.doWork(s, pick.id);
  }
}

function wantSleep(s, p, R, pol) {
  if (!Sim.canSleep(s)) return false;
  if (p.sleep === 'never') return false;
  if (p.sleep === 'coin') return R() < 0.5;
  var f = Sim.forecast(s, false);
  if (p.sleep === 'smart') return s.travel ? f.short.length > 0 || Sim.nextStop(s) >= 3 : Sim.nextStop(s) >= 3 || f.short.length > 0;
  // forecast: 예상 소모가 모자라면 동면 (가끔 놓침), 아니면 25% 확률로 그냥 동면
  if (f.short.length > 0 || Sim.KEYS.some(function (k) { return s.res[k] + f.d[k] < 20; })) return R() > p.forecastMiss;
  return R() < 0.25;
}

function playOne(seed, pol) {
  var p = POL[pol], R = mkRand(seed * 7919 + 13), s = Sim.newGame(seed), guard = 0;
  var reached = 0;
  while (s.phase !== 'over' && s.phase !== 'end' && guard++ < 500) {
    if (s.phase === 'orbit') {
      reached = Math.max(reached, s.stop);
      orbitPlay(s, p, R, pol);
      if (wantSleep(s, p, R, pol)) { var r = Sim.sleep(s); handleWake(s, r, p, R); if (s.phase === 'travel') Sim.afterStep(s); continue; }
      Sim.depart(s);
      continue;
    }
    if (s.phase === 'travel') {
      if (s.travel.step > 0 && wantSleep(s, p, R, pol)) { var r2 = Sim.sleep(s); handleWake(s, r2, p, R); if (s.phase === 'travel') Sim.afterStep(s); continue; }
      var t = s.travel, i;
      if (R() < p.err) i = R() < 0.5 ? 0 : 1;
      else { // 사람처럼: 부족하면 보급·고요, 아니면 지름길도
        var score = function (n) { var v = SV.NODES[n].mult * 10; if (n === 'salvage') v -= 3; if (n === 'calm') v -= (s.res.mind < 50 ? 5 : 1); if (n === 'short') v += 3; return v; };
        i = score(t.nodes[0]) <= score(t.nodes[1]) ? 0 : 1;
      }
      var res = Sim.chooseNode(s, i);
      if (s.phase === 'over') break;
      if (res.card) {
        var oi = pickOption(s, res.card, p, R), o = Sim.findCard(res.card).opts[oi];
        Sim.resolve(s, res.card, oi, o.game ? p.mg[0] + R() * (p.mg[1] - p.mg[0]) : 1);
      }
      if (s.phase === 'over') break;
      Sim.afterStep(s);
    }
  }
  if (s.phase === 'end') reached = SV.STOPS.length - 1;
  return { reached: reached, phase: s.phase, cause: s.cause, day: s.day, crew: s.crew.slice(), sleeps: s.stats.sleeps, events: s.stats.events };
}
function handleWake(s, r, p, R) {
  if (!r) return;
  r.wake.forEach(function (id) {
    if (s.phase === 'over') return;
    var oi = pickOption(s, id, p, R), o = Sim.findCard(id).opts[oi];
    Sim.resolve(s, id, oi, o.game ? p.mg[0] + R() * (p.mg[1] - p.mg[0]) : 1);
  });
}

var out = {};
Object.keys(POL).forEach(function (pol) {
  var reach = new Array(SV.STOPS.length).fill(0), causes = {}, days = 0, ends = 0, crewN = { nutri: 0, muri: 0 }, sleeps = 0, events = 0, diedAt = {};
  for (var i = 0; i < N; i++) {
    var r = playOne(1000 + i, pol);
    for (var k = 0; k <= r.reached; k++) reach[k]++;
    if (r.phase === 'over') { causes[r.cause] = (causes[r.cause] || 0) + 1; var nm = SV.STOPS[Math.min(r.reached + 1, 9)].name; diedAt[nm] = (diedAt[nm] || 0) + 1; }
    if (r.phase === 'end') { ends++; days += r.day; }
    r.crew.forEach(function (c) { crewN[c]++; });
    sleeps += r.sleeps; events += r.events;
  }
  out[pol] = {
    n: N,
    reach: SV.STOPS.map(function (st, k) { return st.name + ' ' + (reach[k] / N * 100).toFixed(1) + '%'; }),
    saturn: +(reach[5] / N * 100).toFixed(1), jupiter: +(reach[4] / N * 100).toFixed(1), end: +(ends / N * 100).toFixed(1),
    avgEndDays: ends ? Math.round(days / ends) : 0, causes: causes, diedBefore: diedAt,
    crew: { nutri: +(crewN.nutri / N * 100).toFixed(1), muri: +(crewN.muri / N * 100).toFixed(1) },
    sleepsPerRun: +(sleeps / N).toFixed(2), eventsPerRun: +(events / N).toFixed(2)
  };
});
out.survival = {
  cardsSeen: survStats.checks,
  anyOptionSurvivesWorstCase: +(survStats.ok / survStats.checks * 100).toFixed(2),
  whenAllResAtLeast15: +(survStats.okHealthy / Math.max(1, survStats.healthy) * 100).toFixed(2),
  failsWhenHealthy: survStats.fails
};
console.log(JSON.stringify(out, null, 1));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));

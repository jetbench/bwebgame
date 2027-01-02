/* 버기 별길 항해 — 헤드리스 봇. 게임과 같은 js/data.js + js/sim.js 를 Node vm 에 올려 돌린다.
 * 사용: node games/04-star-voyage/tools/bot-sim.js [판수=1000] [--json 경로]
 * 봇 4종:
 *   awake  — 절대 동면 안 함 (나머지는 잘 함). 목표: 목성 전에 자원 부족
 *   smart  — 동면을 잘 씀. 목표: 끝까지 감
 *   avg    — 평균적인 사람: 예상 소모 표시를 보고 판단하지만 가끔 실수, 미니게임 점수 0.3~0.9
 *   kid    — 초등학생: 아무 선택이나 자주 고름, 동면은 50% 확률로만 씀, 미니게임 0.2~0.8, 관측 순간 90%만 탭
 *   mixed  — (v0.3) 섞어 쓰기: smart + 관측 칸이 안전하면 그 칸만 깨어서 (스티커 판당 ≥2 목표)
 * 고정 시드 → 같은 명령은 같은 결과.
 * 저장 안전장치 재현 테스트: node games/04-star-voyage/tools/bot-sim.js --save-test  (실패하면 종료 코드 1)
 *   1) 옛 방식(저장 그대로 다시 불러오기)은 같은 사건 흐름이 되풀이되고 다시하기가 끝없음 → 재현
 *   2) SV.Save: 불러올 때 rng 재섞기 → 다른 사건 흐름, 같은 저장 다시하기 3번 뒤 삭제, 막다른 도착이면 이전 궤도 저장 보존 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var root = path.join(__dirname, '..');
var ctx = { window: {}, Math: Math, JSON: JSON, console: console };
ctx.window = ctx;
vm.createContext(ctx);
['js/data.js', 'js/sim.js', 'js/saveslot.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }); });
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
  kid: { sleep: 'coin', err: 0.5, mg: [0.2, 0.8], explore: 1, tap: 0.9 },
  // (v0.3) 섞어 쓰기: smart 처럼 동면을 잘 쓰되, 다음 칸에 관측 순간이 있고 깨어서 한 칸 가도 동면 조건·자원 여유가 남으면 그 칸만 깨어서 간다
  mixed: { sleep: 'smart', err: 0.03, mg: [0.6, 0.95], explore: 1, obs: true }
};
/** (v0.3) 관측 칸을 깨어서 가도 괜찮나: 다음 칸(보통 항로 + 사건 몫 10일)을 지나도 모든 자원 ≥40 이고 동면 조건에 여유(전력 +25·식량 +10·캡슐 그대로)가 남음 */
var OBS_M = { all: 40, pw: 25, food: 10 };   // 봇으로 고른 여유 (docs/star-voyage-bot-report.md §7)
function safeObsStep(s) {
  var t = JSON.parse(JSON.stringify(s));
  if (t.phase === 'orbit') Sim.depart(t);
  var st = SV.STOPS[t.travel.to], days = Sim.stepDays(t, 'normal'), a0 = Sim.curAU(t);
  t.travel.step++; t.travel.prog = t.travel.step / t.travel.steps;
  Sim.passDays(t, days + 10, false, a0, Sim.curAU(t));   // 사건 몫으로 10일 더
  if (t.phase === 'over') return false;
  var M = OBS_M;
  if (!Sim.KEYS.every(function (k) { return t.res[k] >= M.all; })) return false;
  if (t.travel.step >= t.travel.steps) return true;   // 구간 끝이면 도착
  return t.res.power >= SV.SLEEP.power + M.pw && t.res.food >= SV.SLEEP.food + M.food && t.capsule >= SV.SLEEP.capsule;
}
function obsNext(s) { var to = s.travel ? s.travel.to : s.stop + 1, step = s.travel ? s.travel.step + 1 : 1; return Sim.obsAt(s, to, step); }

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
  if (p.obs && obsNext(s) && safeObsStep(s)) return false;   // (v0.3) 관측 칸은 깨어서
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
      if (res.obs && (p.tap === undefined || R() < p.tap)) Sim.seeObs(s, res.obs);   // tap 없는 봇은 난수를 쓰지 않음 (v0.2 결과 그대로)   // (v0.3) 관측 순간: 탭하면 스티커
      if (res.card) {
        var oi = pickOption(s, res.card, p, R), o = Sim.findCard(res.card).opts[oi];
        Sim.resolve(s, res.card, oi, o.game ? p.mg[0] + R() * (p.mg[1] - p.mg[0]) : 1);
      }
      if (s.phase === 'over') break;
      Sim.afterStep(s);
    }
  }
  if (s.phase === 'end') reached = SV.STOPS.length - 1;
  return { reached: reached, phase: s.phase, cause: s.cause, day: s.day, crew: s.crew.slice(), sleeps: s.stats.sleeps, events: s.stats.events, obs: Sim.obsCount(s), obsIds: Object.keys(s.obs || {}), missed: s.stats.missed | 0 };
}
function handleWake(s, r, p, R) {
  if (!r) return;
  s.stats.missed = (s.stats.missed | 0) + (r.missed ? r.missed.length : 0);
  r.wake.forEach(function (id) {
    if (s.phase === 'over') return;
    var oi = pickOption(s, id, p, R), o = Sim.findCard(id).opts[oi];
    Sim.resolve(s, id, oi, o.game ? p.mg[0] + R() * (p.mg[1] - p.mg[0]) : 1);
  });
}

if (process.argv.indexOf('--save-test') > 0) process.exit(saveTest() ? 0 : 1);
var out = {};
Object.keys(POL).forEach(function (pol) {
  var reach = new Array(SV.STOPS.length).fill(0), causes = {}, days = 0, ends = 0, crewN = { nutri: 0, muri: 0 }, sleeps = 0, events = 0, diedAt = {}, obsN = 0, obsMax = 0, obsBy = {}, missedN = 0, obs2 = 0;
  for (var i = 0; i < N; i++) {
    var r = playOne(1000 + i, pol);
    for (var k = 0; k <= r.reached; k++) reach[k]++;
    if (r.phase === 'over') { causes[r.cause] = (causes[r.cause] || 0) + 1; var nm = SV.STOPS[Math.min(r.reached + 1, 9)].name; diedAt[nm] = (diedAt[nm] || 0) + 1; }
    if (r.phase === 'end') { ends++; days += r.day; }
    r.crew.forEach(function (c) { crewN[c]++; });
    sleeps += r.sleeps; events += r.events; obsN += r.obs; obsMax = Math.max(obsMax, r.obs); missedN += r.missed; if (r.obs >= 2) obs2++;
    r.obsIds.forEach(function (id) { obsBy[id] = (obsBy[id] || 0) + 1; });
  }
  out[pol] = {
    n: N,
    reach: SV.STOPS.map(function (st, k) { return st.name + ' ' + (reach[k] / N * 100).toFixed(1) + '%'; }),
    saturn: +(reach[5] / N * 100).toFixed(1), jupiter: +(reach[4] / N * 100).toFixed(1), end: +(ends / N * 100).toFixed(1),
    avgEndDays: ends ? Math.round(days / ends) : 0, causes: causes, diedBefore: diedAt,
    crew: { nutri: +(crewN.nutri / N * 100).toFixed(1), muri: +(crewN.muri / N * 100).toFixed(1) },
    sleepsPerRun: +(sleeps / N).toFixed(2), eventsPerRun: +(events / N).toFixed(2),
    stickersPerRun: +(obsN / N).toFixed(2), stickersMax: obsMax, stickers2plus: +(obs2 / N * 100).toFixed(1), missedPerRun: +(missedN / N).toFixed(2),
    stickerRate: SV.OBS.reduce(function (o, x) { o[x.id] = +((obsBy[x.id] || 0) / N * 100).toFixed(1); return o; }, {})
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

/* ───────── 저장 안전장치 재현 테스트 ───────── */
function saveTest() {
  var K = SV.KEYS, ok = true;
  function memStore() { var m = {}; return { m: m, get: function (k) { return m[k] ? JSON.parse(m[k]) : null; }, set: function (k, o) { m[k] = JSON.stringify(o); }, del: function (k) { delete m[k]; } }; }
  function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) ok = false; }
  // 화성 궤도까지 smart 봇으로 간 상태 하나
  function toStop(seed, stop) {
    var p = POL.smart, R = mkRand(seed * 7919 + 13), s = Sim.newGame(seed), g = 0;
    while (g++ < 300) {
      if (s.phase === 'orbit' && s.stop === stop) return s;
      if (s.phase === 'over' || s.phase === 'end') return null;
      if (s.phase === 'orbit') { Sim.depart(s); continue; }
      var res = Sim.chooseNode(s, 0);
      if (s.phase === 'over') return null;
      if (res.card) { var oi = pickOption(s, res.card, p, R); Sim.resolve(s, res.card, oi, 1); }
      if (s.phase === 'over') return null;
      Sim.afterStep(s);
    }
    return null;
  }
  // 다음 구간을 깨어서 가며 만난 사건 id 순서 (같은 고르기)
  function flow(s0) {
    var s = JSON.parse(JSON.stringify(s0)), ids = [];
    Sim.depart(s);
    while (s.phase === 'travel') {
      var r = Sim.chooseNode(s, 0); ids.push(r.node + (r.card ? ':' + r.card : ''));
      if (s.phase !== 'travel') break;
      if (r.card) Sim.resolve(s, r.card, 0, 1);
      if (s.phase !== 'travel') break;
      Sim.afterStep(s);
    }
    return ids.join(',');
  }
  var base = null, seed = 1;
  while (!base && seed < 200) base = toStop(seed++, 2);
  check('준비: 화성 궤도 상태 만들기', !!base, 'seed ' + (seed - 1));
  if (!base) return false;

  // 1) 재현 — 옛 방식: 저장 JSON 을 그대로 다시 불러옴 (ui.js v0.1 arrived()/over() 의 getSave)
  var legacy = JSON.stringify(base), a = flow(JSON.parse(legacy)), b = flow(JSON.parse(legacy));
  check('재현(옛 방식): 다시 불러오면 사건 흐름이 똑같이 되풀이됨', a === b, a);
  var legacyRetries = 0; for (var i = 0; i < 50; i++) { if (JSON.parse(legacy)) legacyRetries++; }
  check('재현(옛 방식): 다시하기 횟수 제한 없음 (50번 모두 가능)', legacyRetries === 50);

  // 2-a) 불러올 때 rng 재섞기 → 다른 흐름
  var st = memStore(); SV.Save.onArrive(st, base);
  var flows = {};
  for (var k = 0; k < 6; k++) { var L = SV.Save.load(st, 'save', (k + 1) * 0x9E3779B1); flows[flow(L)] = 1; }
  check('수정: 같은 저장을 6번 불러오면 사건 흐름이 서로 다름', Object.keys(flows).length >= 4, Object.keys(flows).length + '/6 가지');
  check('수정: 불러온 상태의 자원·일수는 그대로', JSON.stringify(SV.Save.load(st, 'save', 7).res) === JSON.stringify(base.res));

  // 2-b) 죽음 → 다시하기 최대 3번 → 그 뒤 삭제
  st = memStore(); SV.Save.onArrive(st, base);
  var retries = 0, guard = 0;
  while (guard++ < 20) {
    var d = SV.Save.onDeath(st);            // 죽음
    if (!d.save) break;
    SV.Save.load(st, 'save', guard);         // 다시하기
    retries++;
  }
  check('수정: 같은 저장 다시하기는 3번까지, 4번째 죽음에서 저장 삭제', retries === SV.Save.MAX_RETRY && !st.get(K.save), '다시하기 ' + retries + '번, 저장 ' + (st.get(K.save) ? '남음' : '지움'));
  // 다시하기 없이 이어하기만(죽지 않음)은 세지 않음
  st = memStore(); SV.Save.onArrive(st, base);
  SV.Save.load(st, 'save', 1);
  check('수정: 도착 저장을 처음 이어하기는 횟수를 쓰지 않음', SV.Save.info(st).save.left === SV.Save.MAX_RETRY && SV.Save.info(st).save.live);
  // 2-b2) v0.2.1 진행 중 표시: 불러온 뒤 새로고침해서 다시 불러오면 1번 차감 → 재섞기로 3번 제한 우회 불가
  SV.Save.load(st, 'save', 2);
  check('수정(v0.2.1): 새로고침 뒤 다시 불러오면 다시하기 1번 차감', SV.Save.info(st).save.left === SV.Save.MAX_RETRY - 1);
  for (var j = 0; j < 5; j++) SV.Save.load(st, 'save', 3 + j);
  check('수정(v0.2.1): 새로고침을 거듭해도 0번 아래로 안 내려감', SV.Save.info(st).save.left === 0);
  var dd = SV.Save.onDeath(st);
  check('수정(v0.2.1): 다 쓴 칸은 다음 죽음에서 삭제', !dd.save && !st.get(K.save));
  st = memStore(); SV.Save.onArrive(st, base); SV.Save.markLive(st);
  SV.Save.load(st, 'save', 4);
  check('수정(v0.2.1): 출발(진행 중) 뒤 새로고침해서 이어하기도 1번 차감', SV.Save.info(st).save.left === SV.Save.MAX_RETRY - 1);

  // 2-c) 막다른 도착: 다음 구간을 못 버티는 궤도 → 경고 + 이전 궤도 저장 보존
  st = memStore(); SV.Save.onArrive(st, base);
  var doomed = toStop(seed - 1, 3) || JSON.parse(JSON.stringify(base));
  doomed = JSON.parse(JSON.stringify(doomed));
  doomed.stop = Math.max(3, base.stop + 1); doomed.res.food = 3; doomed.res.water = 4; doomed.capsule = 0; doomed.res.power = 20; doomed.work = 3; doomed.done = {};
  var r1 = SV.Save.onArrive(st, doomed);
  check('수정: 막다른 도착이면 경고(ok=false)', r1.ok === false, '모자람 ' + r1.short.join(','));
  check('수정: 이전 궤도 저장 1개 보존', !!r1.prev && r1.prev.stop === base.stop);
  var back = SV.Save.load(st, 'prev', 99);
  check('수정: 이전 궤도로 돌아가기', back && back.stop === base.stop && !st.get(K.prev));
  var r2 = SV.Save.onArrive(st, base);
  check('수정: 버틸 수 있는 도착이면 경고 없음·이전 저장 지움', r2.ok && !st.get(K.prev));
  console.log(ok ? 'ALL PASS' : 'SOME FAILED');
  return ok;
}

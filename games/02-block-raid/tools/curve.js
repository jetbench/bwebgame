/* (v0.5.1 스프린트 #22) 곡선 확인: bot-sim.js --stages 를 시드 여러 개로 동시에 돌려 평균을 낸다.
 * 사용: node games/02-block-raid/tools/curve.js [판 수=1000] [--seeds 1,4242,9001,7] [--json 파일] [--set a.b=값 ...] [--mon id.x=값 ...] [--daily 30]
 * 기준 (회의 #24): 처음 봇 평균 정복률 스테이지 1→6 단조 감소, 인접 차 ≥2pp · 잘하는 봇 얼음 ≤82% · 잘하는 봇 전 스테이지 ≥50%.
 * --daily N : 「오늘의 던전」 N일치 (KST 날짜 시드 → 스테이지·시드) 처음 봇 정복률 — 최고-최저 편차 ≤15pp 확인.
 *   데일리 하루 = 그날 스테이지에서 그날 시드로 판 여러 개 (봇 난수만 다름). */
'use strict';
var path = require('path'), fs = require('fs'), cp = require('child_process'), os = require('os');
var args = process.argv.slice(2);
function arg(k) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }
var GAMES = parseInt(args[0], 10) || 1000;
var SEEDS = (arg('--seeds') || '1,4242,9001,7').split(',').map(Number);
var SIM = path.join(__dirname, 'bot-sim.js');
var pass = [];
args.forEach(function (a, i) { if (a === '--set' || a === '--mon') pass.push(a, args[i + 1]); });
var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'br-curve-'));

function run(extra) {
  return new Promise(function (res, rej) {
    var out = path.join(tmp, Math.random().toString(36).slice(2) + '.json');
    cp.execFile(process.execPath, [SIM].concat(extra, ['--json', out], pass), { maxBuffer: 1 << 24 }, function (err) {
      if (err) return rej(err);
      var j = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); res(j);
    });
  });
}

(async function () {
  var DAILY = arg('--daily');
  if (DAILY) {
    var days = parseInt(DAILY, 10) || 30, rows = [];
    var jobs = [];
    for (var d = 0; d < days; d++) jobs.push(d);
    // 동시에 CPU 수만큼
    var cpu = Math.max(2, os.cpus().length - 1), k = 0;
    async function worker() { while (k < jobs.length) { var dd = jobs[k++]; var j = await run([String(GAMES), '--daily-day', String(dd)]); rows[dd] = j; } }
    var ws = []; for (var w = 0; w < cpu; w++) ws.push(worker()); await Promise.all(ws);
    var nv = rows.map(function (r) { return r.novice; });
    var mx = Math.max.apply(null, nv), mn = Math.min.apply(null, nv);
    rows.forEach(function (r, i) { console.log('day ' + String(i).padStart(2) + ' ' + r.date + ' 스테이지 ' + r.stage + ' 시드 ' + r.seed + ' | 처음 ' + r.novice + '% · 잘함 ' + r.expert + '%'); });
    var okD = mx - mn <= 15;
    console.log((okD ? 'PASS' : 'FAIL') + ' 30일 처음 봇 정복률 편차 ' + (mx - mn).toFixed(1) + 'pp (최고 ' + mx + ' · 최저 ' + mn + ', 기준 ≤15pp)');
    var o = arg('--json'); if (o) fs.writeFileSync(o, JSON.stringify({ days: days, games: GAMES, rows: rows, spreadPp: +(mx - mn).toFixed(1) }, null, 2));
    fs.rmSync(tmp, { recursive: true, force: true });
    process.exit(okD ? 0 : 1);
  }
  var tabs = await Promise.all(SEEDS.map(function (s) { return run([String(GAMES), '--stages', '--seed0', String(s)]); }));
  var n = tabs[0].stages.length, avgN = [], avgE = [], avgR = [];
  console.log('시드별 처음 봇 정복률 (' + GAMES + '판씩)');
  tabs.forEach(function (t, i) { console.log('  seed0 ' + String(SEEDS[i]).padStart(5) + ' | 처음 ' + t.stages.map(function (r) { return String(r.novice.clearPct).padStart(5); }).join(' ') + ' | 잘함 ' + t.stages.map(function (r) { return String(r.expert.clearPct).padStart(5); }).join(' ')); });
  for (var i = 0; i < n; i++) {
    avgN.push(+(tabs.reduce(function (a, t) { return a + t.stages[i].novice.clearPct; }, 0) / tabs.length).toFixed(1));
    avgE.push(+(tabs.reduce(function (a, t) { return a + t.stages[i].expert.clearPct; }, 0) / tabs.length).toFixed(1));
    avgR.push(+(tabs.reduce(function (a, t) { return a + t.stages[i].random.clearPct; }, 0) / tabs.length).toFixed(1));
  }
  console.log('평균 처음 ' + avgN.join(' / ') + ' | 잘함 ' + avgE.join(' / ') + ' | 무작위 ' + avgR.join(' / '));
  var gaps = avgN.slice(1).map(function (v, i) { return +(avgN[i] - v).toFixed(1); });
  var ok1 = gaps.every(function (g) { return g >= 2; });
  var ok2 = avgE[1] <= 82, ok3 = avgE.every(function (v) { return v >= 50; });
  console.log((ok1 ? 'PASS' : 'FAIL') + ' 처음 봇 단조 감소 · 인접 차 ≥2pp (' + gaps.join(', ') + ')');
  console.log((ok2 ? 'PASS' : 'FAIL') + ' 잘하는 봇 얼음 ≤82% (' + avgE[1] + ')');
  console.log((ok3 ? 'PASS' : 'FAIL') + ' 잘하는 봇 전 스테이지 ≥50% (' + avgE.join(', ') + ')');
  var o2 = arg('--json');
  if (o2) fs.writeFileSync(o2, JSON.stringify({ games: GAMES, seeds: SEEDS, novice: avgN, expert: avgE, random: avgR, gaps: gaps, perSeed: tabs.map(function (t, i) { return { seed0: SEEDS[i], novice: t.stages.map(function (r) { return r.novice.clearPct; }), expert: t.stages.map(function (r) { return r.expert.clearPct; }) }; }), pass: ok1 && ok2 && ok3 }, null, 2));
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(ok1 && ok2 && ok3 ? 0 : 1);
})().catch(function (e) { console.error(e); process.exit(1); });

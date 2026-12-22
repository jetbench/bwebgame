/* 헤드리스 봇 시뮬레이터 (node). 게임 js 를 그대로 vm 에 올려 돌린다.
 * 사용: node tools/bot-sim.js [판 수=200] [스테이지=1] [--all] [--json out.json]
 *  --all : 스테이지 1~12 각각, 강한 상태(무기 Lv4·하트 5)로 tier 3 봇이 깰 수 있는지 확인 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..', 'js');
var ctx = { window: {}, Math: Math, console: console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
['config.js', 'stages.js', 'bosses.js', 'world.js', 'bot.js'].forEach(function (f) {
  vm.runInContext('(function(window){' + fs.readFileSync(path.join(ROOT, f), 'utf8') + '\n})(window);', ctx, { filename: f });
});
var G = ctx.window.G;
var args = process.argv.slice(2);
var N = parseInt(args[0], 10) || 200;
var STAGE = parseInt(args[1], 10) || 1;
var ALL = args.indexOf('--all') >= 0;
var ji = args.indexOf('--json'), JSON_OUT = ji >= 0 ? args[ji + 1] : null;
var DT = G.CONFIG.dt;

function run(stage, tier, seed, carry) {
  var w = new G.World(seed);
  var bot = new G.Bot(tier, seed);
  w.startStage(stage, carry);
  var steps = 0, max = 60 * 60 * 8;
  var leak = false;
  while (w.state !== 'over' && w.state !== 'done' && steps < max) {
    w.step(DT, bot.decide(w));
    steps++;
    if ((steps & 255) === 0) {
      var pc = w.poolCheck();
      for (var k in pc) if (pc[k].n !== pc[k].count) leak = true;
    }
  }
  var pc2 = w.poolCheck(), stats = w.stats, state = w.state, time = w.time, hits = w.player.hits;
  // 재시작 후 풀이 비는지 (누수 점검)
  w.startStage(stage, null);
  var after = w.poolCheck(), leakAfter = false;
  for (var k2 in after) if (after[k2].n !== 0 || after[k2].count !== 0) leakAfter = true;
  return { s: stats, state: state, t: time, hits: hits, pool: pc2, leak: leak || leakAfter, timeout: steps >= max };
}

function pct(a, n) { return Math.round(a / n * 1000) / 10; }

function tierRun(stage, tier, n, carryFn) {
  var r = { tier: tier, n: n, mid: 0, boss: 0, clear: 0, noHit: 0, causes: {}, hitTotal: 0, youngSpawnHits: 0, youngBulletHits: 0,
    ebulPeak: 0, ebulDrop: 0, leaks: 0, spawnViol: 0, midT: [], bossT: [], clearT: [], firstKill: [], firstPower: [], timeouts: 0, salmon: 0, bombs: 0 };
  for (var i = 0; i < n; i++) {
    var o = run(stage, tier, 1000 + i * 7 + tier * 100003, carryFn ? carryFn() : null);
    var s = o.s;
    if (s.reachMid >= 0) { r.mid++; r.midT.push(s.midT); }
    if (s.reachBoss >= 0) { r.boss++; r.bossT.push(s.bossT); }
    if (o.state === 'done') { r.clear++; r.clearT.push(s.clearT); if (o.hits === 0) r.noHit++; }
    if (s.firstKill >= 0) r.firstKill.push(s.firstKill);
    if (s.firstPower >= 0) r.firstPower.push(s.firstPower);
    for (var c in s.hits) { r.causes[c] = (r.causes[c] || 0) + s.hits[c]; r.hitTotal += s.hits[c]; }
    r.youngSpawnHits += s.newSpawnHits; r.youngBulletHits += s.youngBulletHits;
    r.ebulPeak = Math.max(r.ebulPeak, s.ebulPeak); r.ebulDrop += s.ebulDrop;
    r.spawnViol += s.spawnViolations; r.salmon += s.salmon; r.bombs += s.bombs;
    if (o.leak) r.leaks++;
    if (o.timeout) r.timeouts++;
  }
  return r;
}
function med(a) { if (!a.length) return -1; a = a.slice().sort(function (x, y) { return x - y; }); return Math.round(a[a.length >> 1] * 10) / 10; }
function rng(a) { if (!a.length) return '-'; a = a.slice().sort(function (x, y) { return x - y; }); return Math.round(a[Math.floor(a.length * 0.1)]) + '~' + Math.round(a[Math.floor(a.length * 0.9)]); }
function fmt(t) { if (t < 0) return '-'; var m = Math.floor(t / 60), s = Math.round(t % 60); return m + ':' + (s < 10 ? '0' : '') + s; }

var out = { when: new Date().toISOString(), n: N, stage: STAGE, tiers: [] };
var t0 = Date.now();
if (!ALL) {
  var names = { 1: '무작위', 2: '회피 (처음 하는 사람 기준)', 3: '회피+파워업' };
  for (var tier = 1; tier <= 3; tier++) {
    var r = tierRun(STAGE, tier, N);
    var causes = Object.keys(r.causes).map(function (k) { return [k, r.causes[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var top = causes.length ? causes[0] : ['-', 0];
    var row = {
      tier: tier, name: names[tier], n: N,
      midPct: pct(r.mid, N), bossPct: pct(r.boss, N), clearPct: pct(r.clear, N), noHitPct: pct(r.noHit, N),
      midT: fmt(med(r.midT)) + ' (' + rng(r.midT) + 's)', bossT: fmt(med(r.bossT)) + ' (' + rng(r.bossT) + 's)', clearT: fmt(med(r.clearT)),
      firstKill: med(r.firstKill), firstPower: med(r.firstPower),
      topCause: top[0], topCausePct: r.hitTotal ? pct(top[1], r.hitTotal) : 0,
      causes: causes.slice(0, 8).map(function (c) { return c[0] + ' ' + pct(c[1], r.hitTotal) + '%'; }),
      youngSpawnHits: r.youngSpawnHits, youngBulletHits: r.youngBulletHits, spawnViolations: r.spawnViol,
      ebulPeak: r.ebulPeak, ebulDropped: r.ebulDrop, leaks: r.leaks, timeouts: r.timeouts,
      salmonPerRun: Math.round(r.salmon / N * 10) / 10, bombsPerRun: Math.round(r.bombs / N * 10) / 10
    };
    out.tiers.push(row);
    console.log(JSON.stringify(row));
  }
} else {
  out.all = [];
  for (var st = 1; st <= 12; st++) {
    var rr = tierRun(st, 3, N, function () { return { hearts: 5, bombs: 3, wcol: 'red', wlv: 4, score: 0 }; });
    var fr = tierRun(st, 3, N, null);
    var line = { stage: st, name: G.STAGES[st - 1].name, strongClearPct: pct(rr.clear, N), freshMidPct: pct(fr.mid, N), freshBossPct: pct(fr.boss, N), freshClearPct: pct(fr.clear, N), clearT: fmt(med(rr.clearT)), ebulPeak: Math.max(rr.ebulPeak, fr.ebulPeak), ebulDropped: rr.ebulDrop + fr.ebulDrop, leaks: rr.leaks + fr.leaks, timeouts: rr.timeouts + fr.timeouts };
    out.all.push(line);
    console.log(JSON.stringify(line));
  }
}
console.log('elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's');
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));

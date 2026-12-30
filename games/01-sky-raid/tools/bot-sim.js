/* 헤드리스 봇 시뮬레이터 (node). 게임 js 를 그대로 vm 에 올려 돌린다.
 * 사용: node tools/bot-sim.js [판 수=200] [스테이지=1] [--json out.json]
 *        → 스테이지 하나를 tier 1~3 봇으로 (기본 장비 = 스테이지 시작 값)
 *       node tools/bot-sim.js [판 수] --curve [--stages 1-12] [--json out.json]
 *        → 스테이지마다: tier 2 기본 장비 (무기 Lv=min(4,1+floor((N-1)/3)), 하트 3, 폭탄 2) 와
 *          tier 3 강한 상태 (무기 Lv4·하트 5·폭탄 3). 스테이지별로 CPU 코어에 나눠 돌린다.
 *  (옛 --all 은 --curve 와 같다) */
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

var CURVE = ALL || args.indexOf('--curve') >= 0;
var si = args.indexOf('--stages'), SR = si >= 0 ? args[si + 1].split('-').map(Number) : [1, 12];
if (!SR[1]) SR[1] = SR[0];
var CHILD = args.indexOf('--child') >= 0;
var sn = args.indexOf('--strongN'), SN = sn >= 0 ? parseInt(args[sn + 1], 10) : N;   // 강한 상태 판 수 (기본 = N)

function summary(r, n) {
  var causes = Object.keys(r.causes).map(function (k) { return [k, r.causes[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  var top = causes.length ? causes[0] : ['-', 0];
  return {
    tier: r.tier, n: n,
    midPct: pct(r.mid, n), bossPct: pct(r.boss, n), clearPct: pct(r.clear, n), noHitPct: pct(r.noHit, n),
    midT: fmt(med(r.midT)), midRange: rng(r.midT), bossT: fmt(med(r.bossT)), bossRange: rng(r.bossT), clearT: fmt(med(r.clearT)), clearMax: r.clearT.length ? fmt(Math.max.apply(null, r.clearT)) : '-', clearP90: r.clearT.length ? fmt(r.clearT.slice().sort(function (x, y) { return x - y; })[Math.floor(r.clearT.length * 0.9)]) : '-',
    firstKill: med(r.firstKill), firstPower: med(r.firstPower), firstPowerP90: rng(r.firstPower),
    topCause: top[0], topCausePct: r.hitTotal ? pct(top[1], r.hitTotal) : 0,
    causes: causes.slice(0, 6).map(function (c) { return c[0] + ' ' + pct(c[1], r.hitTotal) + '%'; }),
    youngSpawnHits: r.youngSpawnHits, youngBulletHits: r.youngBulletHits, spawnViolations: r.spawnViol,
    ebulPeak: r.ebulPeak, ebulDropped: r.ebulDrop, leaks: r.leaks, timeouts: r.timeouts,
    salmonPerRun: Math.round(r.salmon / n * 100) / 100, bombsPerRun: Math.round(r.bombs / n * 10) / 10
  };
}
function strongCarry() { return { hearts: 5, bombs: 3, wcol: 'red', wlv: 4, score: 0 }; }

var out = { when: new Date().toISOString(), n: N, strongN: SN };
var t0 = Date.now();
if (!CURVE) {
  out.stage = STAGE; out.tiers = [];
  var names = { 1: '무작위', 2: '회피 (처음 하는 사람 기준)', 3: '회피+파워업' };
  for (var tier = 1; tier <= 3; tier++) {
    var row = summary(tierRun(STAGE, tier, N), N);
    row.name = names[tier];
    out.tiers.push(row);
    console.log(JSON.stringify(row));
  }
} else if (CHILD || SR[0] === SR[1]) {
  out.curve = [];
  for (var st = SR[0]; st <= SR[1]; st++) {
    var fr = summary(tierRun(st, 2, N, null), N);
    var sr = summary(tierRun(st, 3, SN, strongCarry), SN);
    var d = G.World.stageDefaults(st);
    var line = { stage: st, name: G.STAGES[st - 1].name, gear: d.wcol + ' Lv' + d.wlv, fresh: fr, strong: sr };
    out.curve.push(line);
    if (!CHILD) console.log(JSON.stringify(line));
  }
  if (CHILD) process.stdout.write(JSON.stringify(out.curve));
} else {
  // 스테이지마다 자식 프로세스
  var cp = require('child_process');
  var jobs = [], done = 0;
  out.curve = [];
  for (var s2 = SR[0]; s2 <= SR[1]; s2++) jobs.push(s2);
  jobs.forEach(function (st) {
    var ch = cp.spawn(process.execPath, [__filename, String(N), '--curve', '--child', '--strongN', String(SN), '--stages', st + '-' + st]);
    var buf = '';
    ch.stdout.on('data', function (d) { buf += d; });
    ch.stderr.on('data', function (d) { process.stderr.write(d); });
    ch.on('close', function () {
      out.curve = out.curve.concat(JSON.parse(buf));
      if (++done === jobs.length) finish();
    });
  });
}
function finish() {
  if (out.curve) {
    out.curve.sort(function (a, b) { return a.stage - b.stage; });
    console.log('st  장비     | 기본(t2) 중보% 최보% 클리어% 클리어시간(p90) 연어/판 | 강함(t3) 클리어% 시간 | 탄피크 버림');
    out.curve.forEach(function (l) {
      var f = l.fresh, s = l.strong;
      console.log([pad(l.stage, 2), pad(l.gear, 8), '|', pad(f.midPct, 5), pad(f.bossPct, 5), pad(f.clearPct, 5), pad(f.clearT, 5) + '(' + f.clearP90 + ')', pad(f.salmonPerRun, 4), '|', pad(s.clearPct, 5), pad(s.clearT, 5), '|', pad(Math.max(f.ebulPeak, s.ebulPeak), 4), f.ebulDropped + s.ebulDropped, 'leak' + (f.leaks + s.leaks), 'to' + (f.timeouts + s.timeouts)].join(' '));
    });
  }
  console.log('elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
}
function pad(v, n) { v = String(v); while (v.length < n) v = ' ' + v; return v; }
if (!CHILD && (!CURVE || SR[0] === SR[1])) finish();

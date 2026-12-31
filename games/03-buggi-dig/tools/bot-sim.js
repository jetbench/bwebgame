/* 헤드리스 봇 시뮬레이터 (node). 게임의 js/config.js + js/core.js 를 그대로 vm 에 올려 돌린다 (DOM 없음).
 * 사용: node games/03-buggi-dig/tools/bot-sim.js [판 수=1000] [--json docs/bot/dig.json]
 *  봇 3종 × 강화 Lv0 / Lv3 (산소통·곡괭이·헬멧 모두 Lv3):
 *   random  — 아무 방향이나 (보석 1개 이상 들고 지상에 닿으면 귀환 성공)
 *   novice  — 처음 하는 사람: 빨간 예고 칸은 피하고, 가까운 보석을 파고, 산소가 절반 남으면 집으로 (가장 싼 길)
 *   diver   — 깊이 도전 (곧장 아래, 귀환 필요+3 에서 돌아옴): 수정층에 닿는지
 *   expert  — 잘하는 사람: 「귀환 필요 N」 + 여유를 보고 돌아감, 바위 바로 밑은 되도록 안 팜, 세트가 되는 보석 먼저
 *  확인: 예고 없이 맞은 횟수(unwarned)는 0 이어야 한다.
 * 오늘의 지층 검증 (v0.2): node games/03-buggi-dig/tools/bot-sim.js --daily [일수=30] [--from YYYY-MM-DD] [--write]
 *   기준 = 처음 하는 봇(novice, Lv0, 실수 조금)의 일반 모드 귀환율(무작위 지층 N판).
 *   날마다 그날 지층 하나를 봇 200번(봇 난수만 다름)으로 돌려 귀환율을 재고, 기준 ±band(15%p) 밖이면 후보 #1, #2 … 로 바꿔 본다.
 *   --write 면 js/daily.js 의 FIX 표와 docs/dig-daily-table.md · docs/bot/dig-daily.json 을 고쳐 쓴다. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..', 'js');
var ctx = { Math: Math, console: console };
ctx.globalThis = ctx;
vm.createContext(ctx);
['config.js', 'core.js', 'daily.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
});
var G = ctx.G, K = G.core, C = G.CONFIG;
// --set a.b.c=값 (튜닝용, 여러 번 가능). 설정을 바꾼 뒤 core 를 다시 올린다 (core 가 시작할 때 CONFIG 를 읽음)
process.argv.forEach(function (a, i) {
  if (a !== '--set') return;
  var kv = process.argv[i + 1].split('='), ks = kv[0].split('.'), o = C;
  for (var k = 0; k < ks.length - 1; k++) o = o[ks[k]];
  o[ks[ks.length - 1]] = JSON.parse(kv[1]);
  console.log('set', kv[0], '=', kv[1]);
});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'core.js'), 'utf8'), ctx, { filename: 'core.js' });
K = G.core;
var COLS = K.COLS, ROWS = K.ROWS;
var args = process.argv.slice(2);
var N = parseInt(args[0], 10) || 1000;
var ji = args.indexOf('--json'), JSON_OUT = ji >= 0 ? args[ji + 1] : null;
var NOVICE_REACH = 5, NOVICE_DETOUR = 2;   // 처음 하는 사람은 가까운(5걸음 안) 보석만 본다
var DIRS = ['up', 'down', 'left', 'right'];
var DV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function nb(run, i, dir) {
  var x = i % COLS, y = (i / COLS) | 0, d = DV[dir], nx = x + d[0], ny = y + d[1];
  if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return -1;
  if (ny === 0 && (d[1] === 0 || nx !== C.startX)) return -1;
  return ny * COLS + nx;
}
function enterCost(run, j, dir) {
  var y = (j / COLS) | 0, type = j === run.py * COLS + run.px ? 0 : run.t[j];
  var h = type === 0 ? 1 : K.hitsFor(run, type, y);
  return h - 1 + (dir === 'up' ? C.climbCost : 1);
}
/** 위로 떨어질 수 있는 바위 바로 밑 칸인가 (파면 바위가 받침을 잃음) */
function underRock(run, j) { var a = j - COLS; return a >= COLS && run.t[a] === 3; }

/** 앞으로 다익스트라: 플레이어에서 각 칸까지 비용과 첫 걸음 */
function reach(run, pen) {
  var n = COLS * ROWS, dist = new Array(n), first = new Array(n), INF = 1e9;
  for (var i = 0; i < n; i++) { dist[i] = INF; first[i] = null; }
  var s = run.py * COLS + run.px; dist[s] = 0;
  var buckets = [[s]];
  for (var c = 0; c < buckets.length && c < 60; c++) {
    var bk = buckets[c]; if (!bk) continue;
    for (var q = 0; q < bk.length; q++) {
      var j = bk[q]; if (dist[j] !== c) continue;
      for (var k = 0; k < 4; k++) {
        var dir = DIRS[k], t = nb(run, j, dir);
        if (t < COLS) continue;   // 탐험 중엔 지상으로 안 감
        var cost = enterCost(run, t, dir) + (pen ? pen(t) : 0), nd = c + cost;
        if (nd < dist[t]) { dist[t] = nd; first[t] = j === s ? dir : first[j]; (buckets[nd] = buckets[nd] || []).push(t); }
      }
    }
  }
  return { dist: dist, first: first };
}

function homeStep(run, home, avoid) {
  var pi = run.py * COLS + run.px, best = null, bv = 1e9;
  DIRS.forEach(function (dir) {
    var j = nb(run, pi, dir); if (j < 0) return;
    var v = enterCost(run, j, dir) + (j < COLS ? 0 : home[j]);
    if (avoid && j >= COLS && K.danger(run, j)) v += 50;
    if (v < bv) { bv = v; best = dir; }
  });
  return best;
}
function escape(run, home) {
  // 지금 칸 위 바위가 예고/낙하 중 → 안전한 옆칸으로 (흙·빈칸 우선)
  var pi = run.py * COLS + run.px, best = null, bv = 1e9;
  DIRS.forEach(function (dir) {
    var j = nb(run, pi, dir); if (j < 0) return;
    if (dir === 'up' && j >= COLS && run.t[j] === 3) return;
    var cost = enterCost(run, j, dir);
    if (cost > 1 && dir !== 'up') cost += 5;   // 한 번에 못 들어가면 맞는다
    var v = cost * 10 + (j < COLS ? 0 : home[j]) * 0.1 + (j >= COLS && K.danger(run, j) ? 100 : 0) + (dir === 'down' ? 30 : 0);
    if (v < bv) { bv = v; best = dir; }
  });
  return best;
}

function firstTimeMistake(run, rnd, dir) {
  if (run.phase !== 'dig' || rnd() >= 0.08) return dir;
  var pi = run.py * COLS + run.px, o = DIRS.filter(function (d) { var j = nb(run, pi, d); return j >= COLS && run.t[j] !== 3 && !K.danger(run, j); });
  return o.length ? o[Math.floor(rnd() * o.length)] : dir;
}
var bots = {
  random: function (run, rnd) { return DIRS[Math.floor(rnd() * 4)]; },
  novice: function (run, rnd, mem) {
    if (run.phase === 'camp') return 'down';
    var pi = run.py * COLS + run.px;
    var home = K.homeCost(run, { avoid: 30 });
    if (K.danger(run, pi)) return escape(run, home);
    var r = reach(run, function (t) { return K.danger(run, t) ? 30 : 0; });
    if (mem.home || run.o2 <= run.o2max / 2) {
      mem.home = true;
      // 돌아가는 길에도 바로 옆(2걸음 안) 보석은 줍는다
      for (var h = COLS; h < r.dist.length; h++) if (run.gem[h] && r.dist[h] <= NOVICE_DETOUR) return r.first[h];
      return homeStep(run, home, true);
    }
    var best = -1, bc = 1e9;
    for (var i = COLS; i < r.dist.length; i++) if (run.gem[i] && r.dist[i] <= mem.reachMax && r.dist[i] < bc) { bc = r.dist[i]; best = i; }
    if (best >= 0) return r.first[best];
    // 보석이 안 보이면 아래로 (막혔으면 옆)
    var down = nb(run, pi, 'down');
    if (down >= 0 && run.t[down] !== 3 && !K.danger(run, down)) return 'down';
    var opts = ['left', 'right'].filter(function (d) { var j = nb(run, pi, d); return j >= 0 && run.t[j] !== 3 && !K.danger(run, j); });
    if (opts.length) return opts[Math.floor(rnd() * opts.length)];
    return 'down';
  },
  /** 깊이 도전: 곧장 아래로 (바위면 옆), 귀환 필요 + 3 에서 돌아옴. 수정층·도감 끝 칸이 닿는지 확인용 */
  diver: function (run, rnd, mem) {
    if (run.phase === 'camp') return 'down';
    var pi = run.py * COLS + run.px, home = K.homeCost(run, { avoid: 30 });
    if (K.danger(run, pi)) return escape(run, home);
    if (mem.home || run.o2 <= home[pi] + 3) { mem.home = true; return homeStep(run, home, true); }
    var down = nb(run, pi, 'down');
    if (down >= 0 && run.t[down] === 3) return run.px < 3 ? 'right' : 'left';
    return 'down';
  },
  firstTime: function (run, rnd, mem) { return bots.novice(run, rnd, mem); },
  expert: function (run, rnd, mem) {
    if (run.phase === 'camp') return 'down';
    var pi = run.py * COLS + run.px;
    var home = K.homeCost(run, { avoid: 30 });
    if (K.danger(run, pi)) return escape(run, home);
    var need = home[pi], margin = 4 + Math.ceil(need * 0.12) + (run.hearts <= 1 ? 3 : 0);
    if (mem.home || run.o2 <= need + margin) { mem.home = true; return homeStep(run, home, true); }
    var r = reach(run, function (t) { return (K.danger(run, t) ? 40 : 0) + (underRock(run, t) ? 4 : 0); });
    var best = -1, bs = 0;
    for (var i = COLS; i < r.dist.length; i++) {
      var g = run.gem[i]; if (!g || r.dist[i] > 14) continue;
      var c = K.gemColor(g), v = K.gemValue(g, (i / COLS) | 0);
      if (run.o2 - r.dist[i] - home[i] < margin + 2) continue;
      var bonus = run.cnt[c] % 3 === 2 ? 2.5 : run.cnt[c] % 3 === 1 ? 1.4 : 1;
      var sc = v * bonus / (r.dist[i] + 2);
      if (sc > bs) { bs = sc; best = i; }
    }
    if (best >= 0) return r.first[best];
    var down = nb(run, pi, 'down');
    if (down >= 0 && run.o2 - home[pi] > margin + 6 && run.t[down] !== 3 && !K.danger(run, down) && !(underRock(run, down) && false)) return 'down';
    mem.home = true; return homeStep(run, home, true);
  }
};

function play(kind, seed, upg, botSeed) {
  var run = K.newRun(seed, upg), rnd = K.mulberry(botSeed === undefined ? seed * 31 + 7 : botSeed), mem = { reachMax: NOVICE_REACH };
  var steps = 0;
  while ((run.phase === 'camp' || run.phase === 'dig') && steps < 600) {
    var dir = bots[kind](run, rnd, mem) || DIRS[Math.floor(rnd() * 4)];
    // 처음 하는 사람 (오늘의 지층 검증): 가끔(8%) 다른 방향을 누름. 단 빨간 예고 칸·바위로는 안 감
    if (kind === 'firstTime') dir = firstTimeMistake(run, rnd, dir);
    var ev = K.act(run, dir);
    if (!ev) { var tries = 0; while (!ev && tries++ < 8) ev = K.act(run, DIRS[Math.floor(rnd() * 4)]); }
    steps++;
  }
  var r = run.result || {};
  return {
    ok: run.phase === 'done' && run.bag.length >= 3, anyReturn: run.phase === 'done', empty: run.phase === 'done' && run.bag.length < 3,
    fail: run.phase === 'fail' ? run.cause : null, coins: r.coins || 0, turns: run.turn, depth: run.maxDepth,
    sets: run.sets, firstSetTurn: mem.firstSet, hits: run.stats.hits, blocked: run.stats.blocked, unwarned: run.stats.unwarned,
    warns: run.stats.warns, gems: run.bag.length
  };
}

function summarize(kind, upgLabel, upg) {
  var acc = { n: 0, ok: 0, any: 0, crystal: 0, empty: 0, o2: 0, heart: 0, coins: 0, turns: 0, depth: 0, sets: 0, hits: 0, blocked: 0, unwarned: 0, warns: 0, gems: 0, maxTurns: 0 };
  for (var s = 1; s <= N; s++) {
    var r = play(kind, s * 2654435761 >>> 0, upg);
    acc.n++; if (r.ok) acc.ok++; if (r.depth >= 4 * C.zoneRows + 1) acc.crystal++; if (r.anyReturn) acc.any++; if (r.empty) acc.empty++;
    if (r.fail === 'o2') acc.o2++; if (r.fail === 'heart') acc.heart++;
    acc.coins += r.coins; acc.turns += r.turns; acc.depth += r.depth; acc.sets += r.sets; acc.hits += r.hits; acc.blocked += r.blocked;
    acc.unwarned += r.unwarned; acc.warns += r.warns; acc.gems += r.gems; acc.maxTurns = Math.max(acc.maxTurns, r.turns);
  }
  var pct = function (v) { return Math.round(v / acc.n * 1000) / 10; };
  var avg = function (v) { return Math.round(v / acc.n * 10) / 10; };
  return {
    bot: kind, upgrades: upgLabel, runs: acc.n, returnPct: pct(acc.ok), anyReturnPct: pct(acc.any), emptyReturnPct: pct(acc.empty), failO2Pct: pct(acc.o2), failHeartPct: pct(acc.heart),
    avgCoinsAll: avg(acc.coins), avgTurns: avg(acc.turns), maxTurns: acc.maxTurns, avgDepth: avg(acc.depth), reachCrystalPct: pct(acc.crystal), avgSets: avg(acc.sets), avgGems: avg(acc.gems),
    avgHits: avg(acc.hits), avgBlocked: avg(acc.blocked), avgWarns: avg(acc.warns), unwarnedHits: acc.unwarned
  };
}

// 첫 세트까지 몇 턴? (가운데로 파 내려가는 사람 기준: 아래·아래·아래·아래·옆)
function firstSetCheck() {
  var worst = 0, fails = 0;
  for (var s = 1; s <= 200; s++) {
    var run = K.newRun(s * 977, null), got = 0;
    var side = null;
    for (var x = 0; x < COLS; x++) if (run.t[3 * COLS + x] === 3) side = x;   // 옆 보석 위 바위 (첫 무너짐 연습)
    var seq = ['down', 'down', 'down', 'down', side < 3 ? 'left' : 'right'];
    for (var k = 0; k < seq.length; k++) { var ev = K.act(run, seq[k]); if (ev && ev.set) { got = k + 1; break; } }
    if (!got) fails++; else worst = Math.max(worst, got);
  }
  return { seeds: 200, setByTurnMax: worst, noSet: fails };
}

var L0 = { o2: 0, pick: 0, helm: 0 }, L3 = { o2: 3, pick: 3, helm: 3 };
if (args.indexOf('--daily') >= 0) { dailyCheck(); process.exit(0); }
var t0 = Date.now();
var out = {
  game: 'buggi-dig', version: C.version, runsPerBot: N, climbCost: C.climbCost, o2Base: C.o2Base,
  firstSet: firstSetCheck(),
  results: [
    summarize('random', 'Lv0', L0), summarize('novice', 'Lv0', L0), summarize('expert', 'Lv0', L0),
    summarize('novice', 'Lv3', L3), summarize('expert', 'Lv3', L3),
    summarize('diver', 'Lv3', L3),
    summarize('novice', 'o2 Lv1', { o2: 1, pick: 0, helm: 0 }), summarize('novice', 'all Lv1', { o2: 1, pick: 1, helm: 1 })
  ]
};
out.ms = Date.now() - t0;
console.log(JSON.stringify(out.firstSet));
out.results.forEach(function (r) {
  console.log((r.bot + '       ').slice(0, 7), (r.upgrades + '       ').slice(0, 8), 'return', r.returnPct + '%', '(any ' + r.anyReturnPct + '%)', 'o2fail', r.failO2Pct + '%', 'heartfail', r.failHeartPct + '%',
    'coins', r.avgCoinsAll, 'turns', r.avgTurns, '(max ' + r.maxTurns + ')', 'depth', r.avgDepth, 'crystal', r.reachCrystalPct + '%', 'sets', r.avgSets, 'hits', r.avgHits, 'warns', r.avgWarns, 'unwarned', r.unwarnedHits);
});
if (JSON_OUT) { fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2)); console.log('wrote', JSON_OUT); }

/* ───────── 오늘의 지층 30일 검증 ───────── */
function dailyCheck() {
  var di = args.indexOf('--daily'), days = parseInt(args[di + 1], 10) || 30, DAYS0 = days;
  var fi = args.indexOf('--from'), from = fi >= 0 ? args[fi + 1] : G.daily.today();
  var WRITE = args.indexOf('--write') >= 0, BAND = C.daily.band, TRIES = 200, MAXCAND = 12;
  // 기준: 일반 모드 (무작위 지층) 에서 처음 하는 봇
  var base = 0, NB = 2000;
  for (var s = 1; s <= NB; s++) if (play('firstTime', s * 2654435761 >>> 0, L0).ok) base++;
  base = base / NB * 100;
  var noviceNormal = summarize('novice', 'Lv0', L0).returnPct;
  function rateOf(seed) {
    var ok = 0, depth = 0, sets = 0, heart = 0;
    for (var b = 0; b < TRIES; b++) { var r = play('firstTime', seed, L0, (b + 1) * 2246822519 >>> 0); if (r.ok) ok++; depth += r.depth; sets += r.sets; if (r.fail === 'heart') heart++; }
    return { ret: ok / TRIES * 100, depth: depth / TRIES, sets: sets / TRIES, heart: heart / TRIES * 100 };
  }
  var rows = [], fix = {}, d0 = Date.parse(from + 'T00:00:00Z');
  for (var d = 0; d < days; d++) {
    var date = new Date(d0 + d * 86400000).toISOString().slice(0, 10), cand = 0, first = rateOf(G.daily.candidate(date, 0)), cur = first;
    var bestC = 0, bestR = first;   // (회의 #13) 범위 안 후보가 없으면 기준에 가장 가까운 후보
    while (Math.abs(cur.ret - base) > BAND && cand < MAXCAND) {
      cand++; cur = rateOf(G.daily.candidate(date, cand));
      if (Math.abs(cur.ret - base) < Math.abs(bestR.ret - base)) { bestC = cand; bestR = cur; }
    }
    if (Math.abs(cur.ret - base) > BAND) { cand = bestC; cur = bestR; }
    if (cand > 0) fix[date] = cand;
    rows.push({ date: date, cand0: +first.ret.toFixed(1), used: cand, ret: +cur.ret.toFixed(1), depth: +cur.depth.toFixed(1), sets: +cur.sets.toFixed(2), heartFail: +cur.heart.toFixed(1), ok: Math.abs(cur.ret - base) <= BAND });
  }
  var out = { game: 'buggi-dig', mode: 'daily', from: from, days: days, triesPerDay: TRIES, band: BAND, baseFirstTimeNormalPct: +base.toFixed(1), noviceNormalPct: noviceNormal, replaced: Object.keys(fix).length, allInBand: rows.every(function (r) { return r.ok; }), rows: rows, fix: fix };
  console.log('기준(일반 모드, 처음 하는 봇) 귀환 ' + out.baseFirstTimeNormalPct + '% · 허용 ±' + BAND + '%p · 교체 ' + out.replaced + '일 · 모두 범위 안: ' + out.allInBand);
  rows.forEach(function (r) { console.log(r.date, '후보0', r.cand0 + '%', r.used ? '→ #' + r.used + ' ' + r.ret + '%' : '', r.ok ? '' : '(범위 밖)'); });
  if (!WRITE) return;
  var root = path.join(__dirname, '..'), dj = path.join(root, 'js', 'daily.js');
  var docs = path.join(root, '..', '..', 'docs'), jp = path.join(docs, 'bot', 'dig-daily.json');
  // (회의 #13) 이어 쓰기: 이번 범위 밖의 옛 표·행은 그대로 두고 합친다 (지난 날짜의 시드가 바뀌면 안 됨)
  var lastDate = rows[rows.length - 1].date, inRange = function (dt) { return dt >= from && dt <= lastDate; };
  var allFix = {};
  Object.keys(G.daily.FIX).forEach(function (k) { if (!inRange(k)) allFix[k] = G.daily.FIX[k]; });
  Object.keys(fix).forEach(function (k) { allFix[k] = fix[k]; });
  var sorted = {}; Object.keys(allFix).sort().forEach(function (k) { sorted[k] = allFix[k]; });
  var oldRows = []; try { oldRows = JSON.parse(fs.readFileSync(jp, 'utf8')).rows || []; } catch (e) { /* 없음 */ }
  rows = oldRows.filter(function (r) { return !inRange(r.date); }).concat(rows).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  var end = rows[rows.length - 1].date;   // 표 끝 = 합친 행의 마지막 날
  out.rows = rows; out.fix = sorted; out.tableEnd = end; out.from = rows[0].date; out.days = rows.length; out.replaced = Object.keys(sorted).length;
  out.allInBand = rows.every(function (r) { return r.ok; });
  var src = fs.readFileSync(dj, 'utf8').replace(/(\/\* @@DAILY_FIX@@[^\n]*\n)[\s\S]*?(\s*\/\* @@END@@ \*\/)/, '$1  var FIX = ' + JSON.stringify(sorted).replace(/,/g, ', ') + ';$2');
  src = src.replace(/var FIX_END = '[^']*';/, "var FIX_END = '" + end + "';");
  fs.writeFileSync(dj, src);
  fs.writeFileSync(jp, JSON.stringify(out, null, 2));
  days = rows.length;
  var md = '# 버기 땅굴 탐험대 · 오늘의 지층 시드 검증 (' + out.from + ' ~ ' + end + ', ' + days + '일)\n\n' +
    '**표 끝 날짜: ' + end + '** (`js/daily.js` `FIX_END`). 그 14일 전부터 개발 주소에서만 콘솔 경고. 마지막으로 `node games/03-buggi-dig/tools/bot-sim.js --daily ' + DAYS0 + ' --from ' + from + ' --write` (' + G.daily.today() + ' KST) — 범위 밖 옛 행은 그대로 합침.\n\n' +
    '- 봇: 처음 하는 사람(novice: 빨간 예고 칸 피함, 5걸음 안 보석, 산소 절반에 귀환) + 8% 실수, 강화 Lv0 (오늘의 지층 조건과 같음)\n' +
    '- 기준 = 일반 모드(무작위 지층 ' + NB + '판) 귀환율 **' + out.baseFirstTimeNormalPct + '%** (실수 없는 novice Lv0 는 ' + noviceNormal + '%)\n' +
    '- 그날 지층 하나를 봇 난수만 바꿔 ' + TRIES + '번 돌린 귀환율이 기준 ±' + BAND + '%p 밖이면 후보 시드 #1, #2 … 로 교체 → `js/daily.js` FIX 표\n' +
    '- 귀환 = 보석 3개 이상 들고 캠프로 (봇 보고서의 returnPct 와 같은 뜻)\n\n' +
    '| 날짜(KST) | 후보 0 귀환율 | 쓴 후보 | 쓴 지층 귀환율 | 평균 깊이 | 평균 세트 | 낙석 실패 | 범위 |\n|---|---|---|---|---|---|---|---|\n' +
    rows.map(function (r) { return '| ' + r.date + ' | ' + r.cand0 + '% | ' + (r.used ? '#' + r.used : '0') + ' | ' + r.ret + '% | ' + r.depth + ' | ' + r.sets + ' | ' + r.heartFail + '% | ' + (r.ok ? '✅' : '❌') + ' |'; }).join('\n') +
    '\n\n교체 ' + out.replaced + '일 / ' + days + '일. 범위 안 후보가 12개 안에 없는 날은 기준에 가장 가까운 후보(❌ 표시). 표 끝 뒤 날짜는 후보 0(검증 안 됨) — 끝나기 전에 `--from <다음 날> --write` 로 늘린다.\n';
  fs.writeFileSync(path.join(docs, 'dig-daily-table.md'), md);
  console.log('wrote js/daily.js FIX, docs/dig-daily-table.md, docs/bot/dig-daily.json');
}

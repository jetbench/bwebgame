/* 5번 봇: 사람처럼 푸는 흉내 + 시간 모델. node vm 에 config/core/daily 를 올려 게임 규칙 그대로 쓴다.
 * 푸는 법: 가장 막힌 빈 칸(이웃 빈 칸이 가장 적은 칸)을 고르고, 그 칸을 덮을 수 있는 트레이 조각·방향을 찾아 놓는다.
 *          1칸 고립을 만드는 자리는 피한다(사람 눈에 보임). 막히면 막힌 칸 근처 조각 하나를 다시 집는다(최근 것 먼저, 같은 자리 반복 안 함).
 * 시간 모델(초): 놓기 1번 = 생각 thinkS + 끌기 dragS + 돌리기 탭 × turnS, 트레이 조각 훑기 = 조각마다 scanS, 다시 집기 = undoS.
 *   novice(처음 하는 초딩) / casual(보통) 두 가지. 실제 손 속도는 실기기에서 다시 재야 한다.
 * 실행: node games/05-block-jigsaw/tools/bot-sim.js [--runs 40] [--json docs/bot/jigsaw-bot.json] */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var DIR = path.resolve(__dirname, '..');
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var RUNS = +arg('--runs', 40), JSON_OUT = arg('--json', null);
var ctx = { console: console, Math: Math, Date: Date, JSON: JSON }; ctx.globalThis = ctx; vm.createContext(ctx);
['config.js', 'core.js', 'daily.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(DIR, 'js', f), 'utf8'), ctx, { filename: f }); });
var G = ctx.G, C = G.CONFIG, K = G.core;

var PROFILES = {
  // recog[난이도] = 트레이 조각에 보이는 그림 조각 색으로 제자리를 알아보는 확률 (config.tint) · board = 막혔을 때 판 위 그림이 어긋난 조각을 알아보는 확률
  novice: { thinkS: 3.0, dragS: 1.8, turnS: 0.6, scanS: 0.35, undoS: 2.0, wrongP: 0.25, recog: [0.5, 0.25, 0.1], board: 0.45, hintAfter: 3 },
  casual: { thinkS: 1.8, dragS: 1.2, turnS: 0.4, scanS: 0.2, undoS: 1.4, wrongP: 0.10, recog: [0.7, 0.4, 0.2], board: 0.65, hintAfter: 6 }
};

function solve(pid, seed, prof, R, noHint) {
  var run = K.newRun(pid, seed), pz = K.puzzle(run), pic = K.picture(pid), W = pz.w, H = pz.h, recog = prof.recog[pic.diff], stuck = 0, hinted = false;
  function isSol(i, r, x, y) { var a = K.rot(pz.pieces[i].cells, r).map(function (c) { return (y + c[1]) * W + x + c[0]; }).sort().join(), p = pz.pieces[i]; return a === p.cells.map(function (c) { return (p.sol[1] + c[1]) * W + p.sol[0] + c[0]; }).sort().join(); }
  var t = 0, places = 0, undos = 0, turns = 0, LIMIT = 1800;
  function emptyCells(g) { var out = []; for (var i = 0; i < g.length; i++) if (g[i] === -1) out.push(i); return out; }
  function nbEmpty(g, j) { var x = j % W, y = (j / W) | 0, n = 0; if (x > 0 && g[j - 1] === -1) n++; if (x < W - 1 && g[j + 1] === -1) n++; if (y > 0 && g[j - W] === -1) n++; if (y < H - 1 && g[j + W] === -1) n++; return n; }
  function singles(g) { for (var j = 0; j < g.length; j++) if (g[j] === -1 && nbEmpty(g, j) === 0) return true; return false; }
  function candidates(g, target) {
    var tx = target % W, ty = (target / W) | 0, out = [];
    for (var i = 0; i < pz.pieces.length; i++) {
      if (run.place[i]) continue;
      for (var r = 0; r < 4; r++) {
        var cs = K.rot(pz.pieces[i].cells, r), seen = {};
        for (var k = 0; k < cs.length; k++) {
          var x = tx - cs[k][0], y = ty - cs[k][1], key = x + ',' + y;
          if (seen[key]) continue; seen[key] = 1;
          if (!K.canPlace(run, i, r, x, y, g)) continue;
          // 1칸 고립 검사
          var g2 = g.slice(); cs.forEach(function (c) { g2[(y + c[1]) * W + x + c[0]] = i; });
          if (singles(g2)) continue;
          // 꼭 맞는 정도 = 둘레 중 벽·다른 조각에 닿는 변 수 (사람은 꼭 맞는 걸 먼저 본다)
          var snug = 0;
          cs.forEach(function (c) { var X = x + c[0], Y = y + c[1]; [[X - 1, Y], [X + 1, Y], [X, Y - 1], [X, Y + 1]].forEach(function (q) { if (q[0] < 0 || q[1] < 0 || q[0] >= W || q[1] >= H || g2[q[1] * W + q[0]] !== -1) snug++; }); });
          out.push({ i: i, r: r, x: x, y: y, s: snug + R() * 3 + (isSol(i, r, x, y) && R() < recog ? 10 : 0) });
        }
      }
    }
    out.sort(function (a, b) { return b.s - a.s; });
    return out;
  }
  // 사람 흉내: 꼭 맞는 자리부터 놓고, 막히면 막힌 칸 옆 조각 하나를 다시 집는다 (최근에 놓은 것 먼저). 방금 뺀 자리는 한동안 다시 안 씀(같은 실수 반복 안 함)
  var tabu = {}, step = 0, order = [];
  while (!run.done && t < LIMIT) {
    step++;
    var g = K.occ(run), em = emptyCells(g);
    var target = em[0], best = 9;
    em.forEach(function (j) { var n = nbEmpty(g, j); if (n < best) { best = n; target = j; } });
    var tray = run.place.filter(function (p) { return !p; }).length;
    t += prof.scanS * Math.min(tray, 10);
    var cand = candidates(g, target).filter(function (cd) { var e = tabu[cd.i + ':' + cd.r + ':' + cd.x + ':' + cd.y]; return !(e > step); });
    if (cand.length) {
      var cd = cand[0];
      if (R() < prof.wrongP) t += prof.dragS;   // 헛손질 한 번
      var need = ((cd.r - run.rot[cd.i]) % 4 + 4) % 4;
      turns += need; t += prof.thinkS + prof.dragS + need * prof.turnS;
      K.place(run, cd.i, cd.r, cd.x, cd.y); places++; order.push(cd.i);
      continue;
    }
    // 막힘이 여러 번이면 힌트 1회: 힌트 조각을 해답 자리에 (막는 조각은 트레이로)
    stuck++;
    if (!noHint && !hinted && stuck >= prof.hintAfter) {
      hinted = true; run.hintUsed = true;
      var hi = K.hintFor(run), hp = pz.pieces[hi], og = K.occ(run, hi), rm = {};
      hp.cells.forEach(function (c) { var o = og[(hp.sol[1] + c[1]) * W + hp.sol[0] + c[0]]; if (o >= 0) rm[o] = 1; });
      Object.keys(rm).forEach(function (o) { K.unplace(run, +o); order.splice(order.lastIndexOf(+o), 1); t += prof.undoS; });
      if (run.place[hi]) { K.unplace(run, hi); order.splice(order.lastIndexOf(hi), 1); }
      t += 3 + prof.dragS + 2 * prof.turnS;
      K.place(run, hi, 0, hp.sol[0], hp.sol[1]); order.push(hi); places++;
      tabu = {};
      continue;
    }
    // 막힘: 목표 칸 이웃(2칸 안)의 조각 중 하나를 다시 집는다 (판 위 조각은 그림 색이 비쳐서, 그림이 어긋난 조각을 먼저 알아봄)
    var tx = target % W, ty = (target / W) | 0, near = {};
    for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
      var X = tx + dx, Y = ty + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      var o = g[Y * W + X]; if (o >= 0) near[o] = 1;
    }
    var ns = Object.keys(near).map(Number);
    if (!ns.length) ns = order.slice(-1);
    if (!ns.length) break;
    ns.sort(function (a2, b2) { return order.lastIndexOf(b2) - order.lastIndexOf(a2); });
    // 판 위 조각은 제 그림 조각을 보여 주므로(최소 peekAlpha), 그림이 어긋난 조각은 판 어디서든 눈에 띈다 (board 확률)
    var wrong = ns.filter(function (q) { return !K.atSolution(run, q); });
    if (!wrong.length && R() < prof.board) wrong = order.filter(function (q) { return !K.atSolution(run, q); }).reverse();
    var seeWrong = R() < prof.board && wrong.length;
    var pickI = seeWrong ? wrong[0] : R() < 0.6 ? ns[0] : ns[Math.floor(R() * ns.length)], pl = run.place[pickI];
    tabu[pickI + ':' + pl.r + ':' + pl.x + ':' + pl.y] = step + 6 + Math.floor(R() * 6);
    K.unplace(run, pickI); order.splice(order.lastIndexOf(pickI), 1); undos++; t += prof.undoS;
  }
  return { done: run.done, t: t, places: places, undos: undos, turns: turns, pieces: pz.pieces.length, hint: hinted };
}

function pct(a, p) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
var out = { date: new Date().toISOString(), runs: RUNS, profiles: PROFILES, pictures: [] };
console.log('그림별 (시드 ' + RUNS + '개, 시간 = 중간/90%, 초) · 목표 시간 · 별③ 받는 비율');
C.pictures.forEach(function (P, pid) {
  var row = { id: P.id, name: P.name, diff: C.diffs[P.diff].name, target: C.diffs[P.diff].target };
  Object.keys(PROFILES).forEach(function (name) {
    var ts = [], und = [], ok = 0, under = 0, hints = 0;
    for (var k = 0; k < RUNS; k++) {
      var seed = k === 0 ? K.baseSeed(pid) : (k * 2654435761) >>> 0;
      var r = solve(pid, seed, PROFILES[name], K.rng(k * 31 + pid + (name === 'novice' ? 7 : 0)));
      if (r.done) ok++;
      ts.push(r.t); und.push(r.undos); if (r.hint) hints++; if (r.done && r.t <= row.target) under++;
    }
    row[name] = { solved: ok / RUNS, med: Math.round(pct(ts, 0.5)), p90: Math.round(pct(ts, 0.9)), undosMed: pct(und, 0.5), star3: under / RUNS, hintRate: hints / RUNS };
  });
  out.pictures.push(row);
  console.log('  ' + row.diff.padEnd(4) + ' ' + P.name.padEnd(10) + ' 목표 ' + String(row.target).padStart(3) + ' | 처음: ' + row.novice.med + '/' + row.novice.p90 + 's 되돌림 ' + row.novice.undosMed + ' 힌트 ' + Math.round(row.novice.hintRate * 100) + '% 별③ ' + Math.round(row.novice.star3 * 100) + '% | 보통: ' + row.casual.med + '/' + row.casual.p90 + 's 별③ ' + Math.round(row.casual.star3 * 100) + '%' + (row.novice.solved < 1 || row.casual.solved < 1 ? ' ⚠ 못 푼 판' : ''));
});
// 쉬움 첫 판 (첫 화면 「시작!」 = 반짝 별 기본 시드) — 처음 하는 봇이 2분 안에
var first = [];
var firstNoHint = [];
for (var k = 0; k < 200; k++) { first.push(solve(0, K.baseSeed(0), PROFILES.novice, K.rng(9000 + k)).t); firstNoHint.push(solve(0, K.baseSeed(0), PROFILES.novice, K.rng(9000 + k), true).t); }
out.firstEasy = { pid: 0, seed: K.baseSeed(0), runs: 200, med: Math.round(pct(first, 0.5)), p90: Math.round(pct(first, 0.9)), max: Math.round(pct(first, 1)), under120: first.filter(function (x) { return x <= 120; }).length / 200 };
out.firstEasy.noHint = { med: Math.round(pct(firstNoHint, 0.5)), p90: Math.round(pct(firstNoHint, 0.9)), max: Math.round(pct(firstNoHint, 1)), under120: firstNoHint.filter(function (x) { return x <= 120; }).length / 200 };
console.log('쉬움 첫 판(반짝 별 기본 판) 처음 하는 봇 200번: 중간 ' + out.firstEasy.med + 's · 90% ' + out.firstEasy.p90 + 's · 최대 ' + out.firstEasy.max + 's · 2분 안 ' + Math.round(out.firstEasy.under120 * 100) + '%');
console.log('  힌트 안 쓰는 봇: 중간 ' + out.firstEasy.noHint.med + 's · 90% ' + out.firstEasy.noHint.p90 + 's · 최대 ' + out.firstEasy.noHint.max + 's · 2분 안 ' + Math.round(out.firstEasy.noHint.under120 * 100) + '%');
if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(out, null, 2)); }
var pass = out.firstEasy.p90 <= 120;
console.log(pass ? '통과: 쉬움 첫 판 90% 가 2분 안' : '실패: 쉬움 첫 판이 2분을 넘김');
process.exit(pass ? 0 : 1);

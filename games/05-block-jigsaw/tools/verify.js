/* 해답 검증: 그림 12장 × 시드 N개 + 오늘의 그림 365일. 모든 퍼즐에 해답이 있고(조각을 해답 자리에 놓으면 틀이 빈틈없이 다 참),
 * 조각이 2~5칸·상하좌우로 이어진 모양인지, 그림 격자 크기가 난이도 범위(쉬움 6~7, 보통 8, 어려움 9~10)인지 확인.
 * 실행: node games/05-block-jigsaw/tools/verify.js [--seeds 300] [--days 365] [--json docs/bot/jigsaw-verify.json] */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var DIR = path.resolve(__dirname, '..');
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var SEEDS = +arg('--seeds', 300), DAYS = +arg('--days', 365), JSON_OUT = arg('--json', null);

var ctx = { console: console, Math: Math, Date: Date, JSON: JSON };
ctx.globalThis = ctx; vm.createContext(ctx);
['config.js', 'core.js', 'daily.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(DIR, 'js', f), 'utf8'), ctx, { filename: f }); });
var G = ctx.G, C = G.CONFIG, K = G.core;
var RANGE = [[6, 7], [8, 8], [9, 10]];
var errs = [];
function err(s) { errs.push(s); if (errs.length < 40) console.log('  ✗ ' + s); }

// 1) 그림 모양
C.pictures.forEach(function (P, pid) {
  var w = P.rows[0].length;
  P.rows.forEach(function (r, y) { if (r.length !== w) err(P.id + ' ' + y + '줄 길이 ' + r.length + ' ≠ ' + w); for (var x = 0; x < r.length; x++) { var ch = r[x]; if (ch !== '.' && !C.pal[ch]) err(P.id + ' 팔레트에 없는 글자 ' + ch); } });
  var pic = K.picture(pid), rg = RANGE[P.diff];
  if (pic.w < rg[0] || pic.w > rg[1] || pic.h < rg[0] || pic.h > rg[1]) err(P.id + ' 격자 ' + pic.w + 'x' + pic.h + ' 가 난이도 범위 밖');
  // 연결
  var seen = {}, first = pic.mask.indexOf(true), st = [first], n = 0; seen[first] = 1;
  while (st.length) { var j = st.pop(); n++; var x = j % pic.w, y = (j / pic.w) | 0;
    [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(function (q) { if (q[0] < 0 || q[1] < 0 || q[0] >= pic.w || q[1] >= pic.h) return; var t = q[1] * pic.w + q[0]; if (pic.mask[t] && !seen[t]) { seen[t] = 1; st.push(t); } }); }
  if (n !== pic.count) err(P.id + ' 틀이 ' + n + '/' + pic.count + ' 칸만 이어짐');
});

// 2) 퍼즐 하나 검사
function check(pid, seed, tag) {
  var pz = K.generate(pid, seed), run = K.newRun(pid, seed), pic = K.picture(pid), cells = 0;
  pz.pieces.forEach(function (p, i) {
    var n = p.cells.length; cells += n;
    if (n < 2 || n > 5) err(tag + ' 조각 ' + i + ' 크기 ' + n);
    var set = {}; p.cells.forEach(function (c) { set[c] = 1; });
    var seen = {}, st = [p.cells[0]], m = 0; seen[p.cells[0]] = 1;
    while (st.length) { var c = st.pop(); m++; [[c[0] - 1, c[1]], [c[0] + 1, c[1]], [c[0], c[1] - 1], [c[0], c[1] + 1]].forEach(function (q) { if (set[q] && !seen[q]) { seen[q] = 1; st.push(q); } }); }
    if (m !== n) err(tag + ' 조각 ' + i + ' 이 끊김');
  });
  if (cells !== pic.count) err(tag + ' 조각 칸 합 ' + cells + ' ≠ 틀 ' + pic.count);
  // 시작 방향 그대로는 안 맞는 조각이 있어야(돌려야 함) — 정보용
  pz.pieces.forEach(function (p, i) { if (!K.place(run, i, 0, p.sol[0], p.sol[1])) err(tag + ' 해답 자리에 조각 ' + i + ' 못 놓음'); });
  if (!run.done || !K.isComplete(run)) err(tag + ' 해답대로 다 놓아도 완성 아님');
  return pz.pieces.length;
}

var stat = [];
C.pictures.forEach(function (P, pid) {
  var counts = [];
  counts.push(check(pid, K.baseSeed(pid), P.id + '#base'));
  for (var s = 1; s <= SEEDS; s++) counts.push(check(pid, (s * 2654435761) >>> 0, P.id + '#' + s));
  counts.sort(function (a, b) { return a - b; });
  var pic = K.picture(pid);
  stat.push({ id: P.id, name: P.name, diff: C.diffs[P.diff].name, grid: pic.w + 'x' + pic.h, cells: pic.count, basePieces: K.generate(pid, K.baseSeed(pid)).pieces.length, piecesMin: counts[0], piecesMed: counts[counts.length >> 1], piecesMax: counts[counts.length - 1] });
});
var dayPics = {}, start = Date.parse('2026-12-31T12:00:00+09:00'), dailyList = [];
for (var d = 0; d < DAYS; d++) {
  var date = G.daily.kstDate(start + d * 86400000), dz = G.daily.puzzleFor(date);
  check(dz.pid, dz.seed, 'daily ' + date);
  dayPics[dz.pid] = (dayPics[dz.pid] || 0) + 1;
  if (d < 7) dailyList.push(date + ' ' + C.pictures[dz.pid].name);
  if (d > 0 && G.daily.puzzleFor(G.daily.kstDate(start + (d - 1) * 86400000)).pid === dz.pid) err('daily ' + date + ' 어제와 같은 그림');
}

console.log('그림별 (기본 판 조각 수 · 시드 ' + SEEDS + '개 조각 수 최소/중간/최대):');
stat.forEach(function (s) { console.log('  ' + s.diff.padEnd(4) + ' ' + s.name.padEnd(10) + ' ' + s.grid + ' 칸 ' + s.cells + ' · 기본 ' + s.basePieces + '조각 · ' + s.piecesMin + '/' + s.piecesMed + '/' + s.piecesMax); });
console.log('오늘의 그림 ' + DAYS + '일: 그림별 횟수 ' + JSON.stringify(dayPics));
console.log('  처음 7일: ' + dailyList.join(' · '));
var total = C.pictures.length * (SEEDS + 1) + DAYS;
console.log(errs.length ? '실패 ' + errs.length + '건' : '모두 통과: 퍼즐 ' + total + '개 해답 있음');
if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify({ date: new Date().toISOString(), seeds: SEEDS, days: DAYS, puzzles: total, errors: errs.length, pictures: stat, dailyPictureCounts: dayPics }, null, 2)); }
process.exit(errs.length ? 1 : 0);

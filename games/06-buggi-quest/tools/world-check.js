/* 월드맵 자동 확인 (node): 모든 지역 사이 경로 존재(BFS), 막다른 섬 없음, 지역 넓이.
 * 사용: node games/06-buggi-quest/tools/world-check.js [--ascii]  (실패하면 종료 코드 1) */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..', 'js');
var ctx = { Math: Math, console: console }; ctx.globalThis = ctx; vm.createContext(ctx);
['config.js', 'lore.js', 'world.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }); });
var G = ctx.G, C = G.CONFIG, Wl = G.world;
var t0 = Date.now(), Wd = Wl.gen(C), ms = Date.now() - t0, fail = 0;
function check(name, ok, info) { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
var N = Wd.cols * Wd.rows, walk = 0, perR = {}, i;
for (i = 0; i < N; i++) { var r = Wd.R[i]; perR[r] = perR[r] || { all: 0, walk: 0 }; perR[r].all++; if (Wd.T[i] < 10) { walk++; perR[r].walk++; } }
check('만들기 시간', ms < 400, ms + 'ms');
// 1) 마을에서 BFS → 걸을 수 있는 모든 칸에 닿음 (섬 없음)
var D = Wl.bfs(Wd, Wd.town.x, Wd.town.y), reach = 0;
for (i = 0; i < N; i++) if (Wd.T[i] < 10 && D[i] >= 0) reach++;
check('마을에서 걸을 수 있는 모든 칸에 닿음 (막다른 섬 없음)', reach === walk, reach + '/' + walk + ' 칸 (메운 섬 ' + Wd.filled + '칸)');
// 2) 모든 지역 사이 경로: 지역 가운데·쉼터끼리 서로 BFS
var pts = [{ n: '마을', x: Wd.town.x, y: Wd.town.y }].concat(C.regions.map(function (rg) { return { n: rg.name, x: rg.seed[0], y: rg.seed[1] }; }))
  .concat(Wd.camps.slice(1).map(function (c) { return { n: c.name, x: c.x, y: c.y }; })).concat([{ n: '도전의 돌', x: Wd.stone[0], y: Wd.stone[1] }]);
var steps = [];
pts.forEach(function (a, ai) {
  var Da = Wl.bfs(Wd, a.x, a.y);
  pts.forEach(function (b, bi) {
    if (bi <= ai) return;
    var d = Da[b.y * Wd.cols + b.x];
    if (d < 0) check('경로 ' + a.n + ' → ' + b.n, false, '길 없음');
    else if (ai === 0) steps.push(b.n + ' ' + d);
  });
});
check('모든 지역·쉼터 사이 경로 존재 (' + pts.length + '곳, ' + (pts.length * (pts.length - 1) / 2) + '쌍)', fail === 0, '마을에서 걸음 수: ' + steps.join(', '));
// 3) 지역 가운데는 그 지역 땅 + 지역마다 걸을 땅이 충분
C.regions.forEach(function (rg, ri) {
  var p = perR[ri];
  check(rg.name + ' 넓이', p && p.walk > 600, p ? p.walk + ' 칸 걸을 수 있음 / ' + p.all + ' (' + Math.round(p.walk / p.all * 100) + '%)' : '없음');
  check(rg.name + ' 가운데·쉼터가 제 지역', Wd.R[rg.seed[1] * Wd.cols + rg.seed[0]] === ri && Wd.R[rg.camp[1] * Wd.cols + rg.camp[0]] === ri);
});
// 4) 마을에서의 거리 순서 = 레벨 순서 (가까운 곳이 쉬운 곳)
var order = C.regions.map(function (rg, ri) { return { n: rg.name, d: D[rg.seed[1] * Wd.cols + rg.seed[0]], lv: rg.lv[0] }; });
var sorted = order.slice().sort(function (a, b) { return a.d - b.d; });
check('멀수록 권장 레벨이 높음', sorted.every(function (o, k) { return k === 0 || o.lv >= sorted[k - 1].lv; }), sorted.map(function (o) { return o.n + '(' + o.d + '걸음 Lv' + o.lv + ')'; }).join(' → '));
if (process.argv.indexOf('--ascii') >= 0) {
  var CH = { 0: '.', 1: '=', 2: '#', 3: '~', 4: '+', 10: 'w', 11: 'T', 12: 'R', 13: ' ' };
  for (var y = 0; y < Wd.rows; y += 2) { var s = ''; for (var x = 0; x < Wd.cols; x += 2) { var j = y * Wd.cols + x, tt = Wd.T[j]; s += tt < 10 && tt !== 1 && tt !== 2 && tt !== 4 ? '0123456M'[Wd.R[j]] : CH[tt]; } console.log(s); }
}
console.log(fail ? fail + '개 실패' : '모두 통과');
process.exit(fail ? 1 : 0);

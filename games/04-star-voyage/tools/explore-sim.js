/* 탐험 봇: 각 천체에서 가장 가까운 표본으로 가서(위에 있으면 점프·추진) 모은 뒤 착륙선으로 귀환. 다 모으는 데 걸린 시간·슈트 잔량을 잰다.
 * 사용: node games/04-star-voyage/tools/explore-sim.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var root = path.join(__dirname, '..');
var ctx = { Math: Math, JSON: JSON, console: console, setTimeout: function (f) { f(); } };
ctx.window = ctx; vm.createContext(ctx);
['js/data.js', 'js/sim.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx); });
ctx.SV.after = function (s, f) { f(); };   // 게임 시계 타이머 (main.js) 대신 바로
ctx.SV.art = { hash: function (n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); } };
vm.runInContext(fs.readFileSync(path.join(root, 'js/explore.js'), 'utf8'), ctx);
var SV = ctx.SV, rows = [];
Object.keys(SV.BODIES).forEach(function (id) {
  var B = SV.BODIES[id]; if (!B.mode) return;
  var res = null;
  SV.explore.start(id, true, function (n, met, why) { res = { n: n, met: met, why: why }; });
  var E = SV.explore.cur(), t = 0, dt = 1 / 60;
  while (!res && t < 200) {
    var tgt = E.samples.filter(function (s) { return !s.got; }).sort(function (a, b) { return Math.abs(a.x - E.x) - Math.abs(b.x - E.x); })[0];
    var inp = {};
    if (tgt) { inp.right = tgt.x > E.x + 10; inp.left = tgt.x < E.x - 10; inp.up = tgt.y > E.y + 22 + 8; }
    else if (E.signal && !E.met) { inp.right = true; }
    else { inp.left = true; inp.up = B.gas ? E.y < 140 : false; }
    SV.explore.update(dt, inp); t += dt;
  }
  rows.push({ body: id, mode: B.mode, g: B.g, jumpX: B.gas ? '-' : (1 / B.g).toFixed(1), samples: res ? res.n : '-', signal: res ? res.met : '-', sec: Math.round(t), suitO2: Math.round(E.o2), suitPw: Math.round(E.pw), end: res ? res.why : 'timeout' });
});
console.table(rows);

/* 「오늘의 버기 그림」 표 만들기: 날짜마다 그림 pv(최대 8장) × 분대 후보 v(8개) 중 처음 봇 실패율이 35% 에 가장 가깝고 풀이 봇이 푸는 판을 골라
 * js/daily-table.js 에 [pv, v, 처음 봇 실패율] 로 적는다 (정밀 보정 1000판). 게임은 표에 있는 날은 바로, 없는 날은 같은 규칙의 가벼운 검색으로 만든다.
 * 실행: node games/10-color-flow/tools/daily-table.js [시작 2027-01-01] [일수 365] */
'use strict';
var path = require('path'), fs = require('fs');
var G = require('./load.js')();
var S = G.stages, B = G.bots;
var from = process.argv[2] || '2027-01-01', days = +(process.argv[3] || 365);
var OUT = path.join(__dirname, '../js/daily-table.js');
var T = {};
try { var old = fs.readFileSync(OUT, 'utf8'); var m = /G\.DAILY_TABLE = (\{[\s\S]*?\});/.exec(old); if (m) T = JSON.parse(m[1]); } catch (e) { /* 새로 */ }
function write() {
  var keys = Object.keys(T).sort(), body = keys.map(function (k) { return '  "' + k + '": ' + JSON.stringify(T[k]); }).join(',\n');
  fs.writeFileSync(OUT, '/* 오늘의 버기 그림 표 (tools/daily-table.js 가 만듦): 날짜 → [그림 pv, 분대 후보 v, 처음 봇 실패율 % (1000판)].\n' +
    ' * 표의 판은 모두 풀이 봇(깊이 제한 탐색)이 푼 판. 표에 없는 날은 stages.search 로 같은 규칙의 판을 만든다. */\n' +
    '(function (root) {\n  \'use strict\';\n  var G = root.G = root.G || {};\n  G.DAILY_TABLE = {\n' + body + '\n};\n})(typeof window !== \'undefined\' ? window : globalThis);\n');
}
var base = Date.parse(from + 'T00:00:00Z');
for (var k = 0; k < days; k++) {
  var date = new Date(base + k * 86400000).toISOString().slice(0, 10);
  if (T[date]) continue;
  var t0 = Date.now(), d = S.search(date, { pics: 8, n1: 150, n2: 1000, ok: 2 });
  if (!d) { console.log(date + ' 못 만듦'); continue; }
  var sol = B.solve(d, { budget: 20000 });
  if (!sol.ok) { console.log(date + ' 풀이 실패'); continue; }
  T[date] = [d.pv, d.v, d.calib];
  console.log(date + ' pv' + d.pv + ' v' + d.v + ' ' + d.calib + '% (' + (Date.now() - t0) + 'ms)');
  if (k % 5 === 4) write();
}
write();

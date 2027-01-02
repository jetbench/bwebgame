#!/usr/bin/env node
/* (v0.2) 오늘의 버기 그림 = v0.1 규칙 그대로인지 증명: 날짜마다 판(그림·분대·열쇠) 지문 + 처음 봇 5판 결과 + 풀이 수순 다시 돌린 해시.
 *  node games/10-color-flow/tools/daily-same.js --write [js 폴더]   → docs/bot/color-flow-daily-v01.json (v0.1 코드로 한 번 만든 기준)
 *  node games/10-color-flow/tools/daily-same.js                    → 지금 코드가 기준과 같은지 (다르면 exit 1)
 * 날짜: 표(js/daily-table.js) 2027-01-01 ~ 2027-12-31 전부 + 표 밖(검색으로 만드는 날) 2026-12-30 · 2026-12-31 · 2028-01-01 ~ 2028-01-03 */
'use strict';
var path = require('path'), fs = require('fs'), vm = require('vm');
var args = process.argv.slice(2), WRITE = args.indexOf('--write') >= 0;
var dir = args.filter(function (a) { return a[0] !== '-'; })[0] || path.join(__dirname, '..', 'js');
var OUT = path.join(__dirname, '../../../docs/bot/color-flow-daily-v01.json');
function load(d) {
  var ctx = { console: console }; ctx.globalThis = ctx; vm.createContext(ctx);
  ['config', 'core', 'bots', 'levels', 'daily-table', 'stages'].forEach(function (f) { var p = path.join(d, f + '.js'); if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p }); });
  return ctx.G;
}
var G = load(dir), K = G.core, B = G.bots, S = G.stages;
var dates = [];
for (var t = Date.UTC(2027, 0, 1); t <= Date.UTC(2027, 11, 31); t += 86400000) dates.push(new Date(t).toISOString().slice(0, 10));
var extra = ['2026-12-30', '2026-12-31', '2028-01-01', '2028-01-02', '2028-01-03'];
dates = dates.concat(extra);
var out = {};
dates.forEach(function (date) {
  var d = S.daily(date);
  if (!d) { out[date] = null; return; }
  var fp = K.fnv(d.cells.join('') + '|' + d.hid.join('') + '|' + d.key.join('') + '|' + K.colsText(d.cols) + '|' + d.pv + ':' + d.v);
  var plays = [];
  for (var i = 0; i < 5; i++) { var g = B.play(d, 'novice', 11 + i * 7919); plays.push((g.win ? 'W' : 'L') + g.taps + '/' + g.ticks + '/' + g.merges); }
  var sol = d.sol || (extra.indexOf(date) >= 0 ? null : B.solve(d, { budget: 4000 }).moves);
  out[date] = { fp: fp, plays: plays.join(' '), sol: sol ? B.replay(d, sol).hash : 0, chain: !!d.chain };
});
if (WRITE) { fs.writeFileSync(OUT, JSON.stringify(out)); console.log('기준 씀: ' + dates.length + '일 → ' + OUT); process.exit(0); }
var ref = JSON.parse(fs.readFileSync(OUT, 'utf8')), bad = [];
dates.forEach(function (date) { if (JSON.stringify(ref[date]) !== JSON.stringify(out[date])) bad.push(date); });
var chainOn = dates.filter(function (d) { return out[d] && out[d].chain; });
console.log((bad.length || chainOn.length ? 'FAIL' : 'PASS') + ' 오늘의 버기 그림 ' + dates.length + '일 (표 365일 + 표 밖 ' + extra.length + '일): 판 지문·처음 봇 5판·풀이 해시 v0.1 과 같음 · 연쇄 없음' + (bad.length ? '  — 다름 ' + bad.slice(0, 5).join(',') : '') + (chainOn.length ? '  — 연쇄 켜짐 ' + chainOn[0] : ''));
process.exit(bad.length || chainOn.length ? 1 : 0);

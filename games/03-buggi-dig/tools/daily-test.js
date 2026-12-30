/* 오늘의 지층 시드 단위 테스트 (node). 사용: node games/03-buggi-dig/tools/daily-test.js  (실패하면 종료 코드 1)
 * 같은 날 = 같은 시드·같은 지층, 다음 날 = 다른 지층, KST 자정 경계, 공유 글에 칸 위치(경로) 없음. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..', 'js'), ctx = { Math: Math, console: console, Date: Date, JSON: JSON };
ctx.globalThis = ctx; vm.createContext(ctx);
['config.js', 'core.js', 'daily.js', 'share.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }); });
var G = ctx.G, K = G.core, D = G.daily, ok = true;
function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) ok = false; }
function mapKey(seed) { var r = K.newRun(seed, { o2: 0, pick: 0, helm: 0 }); return r.t.join('') + '|' + r.gem.join(','); }

check('KST 자정 직전(UTC 14:59) = 그날', D.kstDate(Date.UTC(2026, 11, 31, 14, 59)) === '2026-12-31');
check('KST 자정(UTC 15:00) = 다음 날', D.kstDate(Date.UTC(2026, 11, 31, 15, 0)) === '2027-01-01');
check('같은 날 아침·밤 = 같은 날짜', D.kstDate(Date.UTC(2026, 11, 30, 15, 0)) === D.kstDate(Date.UTC(2026, 11, 31, 14, 59, 59)));
var a = D.seedFor('2026-12-31'), b = D.seedFor('2026-12-31');
check('같은 날 두 번 = 같은 시드', a === b, String(a));
check('같은 날 두 번 = 같은 지층 (generate 결정적)', mapKey(a) === mapKey(b));
var seen = {}, dup = 0, d0 = Date.UTC(2026, 11, 31);
for (var i = 0; i < 60; i++) { var dt = D.kstDate(d0 + i * 86400000 - 9 * 3600000 + 3600000), k = mapKey(D.seedFor(dt)); if (seen[k]) dup++; seen[k] = dt; }
check('60일 연속: 날마다 다른 지층', dup === 0, '겹침 ' + dup);
check('다음 날 = 다른 지층', mapKey(D.seedFor('2026-12-31')) !== mapKey(D.seedFor('2027-01-01')));
check('FIX 교체 후보 반영', D.seedFor('2026-12-31') === D.candidate('2026-12-31', D.FIX['2026-12-31'] || 0));
// 공유 글: 한 판 돌리고 글에 좌표·방향·숫자 칸 위치가 없는지
var run = K.newRun(a, { o2: 0, pick: 0, helm: 0 }), seq = ['down', 'down', 'down', 'down', 'left', 'right', 'right', 'up', 'up', 'up', 'up', 'up', 'up', 'up'];
seq.forEach(function (d) { K.act(run, d); });
var txt = G.share.text(run, '2026-12-31'), lines = txt.split('\n');
check('공유 글: 날짜·주소 포함', txt.indexOf('2026. 12. 31.') >= 0 && txt.indexOf(G.CONFIG.daily.url) >= 0);
check('공유 글: 격자 5줄 × 7칸', lines.slice(1, 6).every(function (l) { return Array.from(l).length === 7; }));
check('공유 글: 방향·좌표 없음', !/[↑↓←→]|\(\d+,\s*\d+\)|x\s*\d|열/.test(txt));
console.log(txt);
console.log(ok ? 'ALL PASS' : 'SOME FAILED');
process.exit(ok ? 0 : 1);

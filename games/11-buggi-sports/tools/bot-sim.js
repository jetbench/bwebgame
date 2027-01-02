/* 11번 버기 스포츠 대회 봇 시험 (node, 브라우저 없음). config·종목·대회·데일리 규칙을 vm 에 올려 그대로 돌린다.
 * 실행: node games/11-buggi-sports/tools/bot-sim.js [판 수=1000] [--json docs/bot/buggi-sports.json]
 * 확인 (하나라도 어긋나면 종료 코드 1):
 *  - 종목별 봇 3종(무작위·처음·잘함): 처음 봇 동메달 이상 60~75% · 잘함 봇 금 35~70%
 *  - 달리기: 자동 클릭(초당 30회) 기록 = 사람 한계(초당 10회) 기록 (상한 작동, 차 ≤0.05초) · 박자 맞춘 처음 봇이 마구 연타(10회)보다 빠름
 *  - 달리기 「꾹 누르기 리듬」 모드와 좌우 탭 모드 메달 차 ≤10pp (처음·잘함)
 *  - 컬링 1만 샷: 터널링 0 · 모든 돌 20초 안 정지
 *  - 대회 한 판(3종목 + 결과 화면) ≤3분 · 재시작(종목 init) ≤1초 · 봇 세션당 재시도 평균 ≥3
 *  - 데일리: 같은 날 = 같은 조건·같은 시드·같은 라이벌 기록, 30일 동안 조건이 여러 가지 */
'use strict';
var vm = require('vm'), fs = require('fs'), path = require('path');
var ROOT = path.resolve(__dirname, '..'), JS = path.join(ROOT, 'js');
var args = process.argv.slice(2), N = parseInt(args[0], 10) || 1000;
function arg(k) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }
function load() {
  var ctx = { console: console, Math: Math }; ctx.globalThis = ctx; vm.createContext(ctx);
  ['config.js', 'events/highjump.js', 'events/sprint.js', 'events/curling.js', 'meet.js', 'daily.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f }); });
  return ctx.G;
}
var G = load(), CF = G.CONFIG, M = G.MEET, U = G.U;
var out = { n: N, events: {}, checks: [] }, bad = 0;
function check(name, ok, info) { out.checks.push({ name: name, ok: !!ok, info: info }); if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function pct(a) { return Math.round(a * 1000) / 10; }
function play(id, sk, seed, opt) { return M.simulate(id, seed, sk, opt || {}); }
function medals(id, sk, n, opt, seed0) {
  var c = { gold: 0, silver: 0, bronze: 0, none: 0 }, sum = 0, arr = [];
  for (var i = 0; i < n; i++) { var r = play(id, sk, (seed0 || 1) + i * 7919, opt).res.score, m = M.medal(id, r) || 'none'; c[m]++; sum += r; arr.push(r); }
  arr.sort(function (a, b) { return a - b; });
  return { gold: pct(c.gold / n), silverUp: pct((c.gold + c.silver) / n), bronzeUp: pct((n - c.none) / n), mean: +(sum / n).toFixed(3), median: arr[n >> 1] };
}

// ── 1. 종목별 봇 3종 ──
var BOTS = { rand: function (E) { return E.skill(0, true); }, novice: function (E) { return E.skill(0.1); }, good: function (E) { return E.skill(0.9); } };
CF.order.forEach(function (id) {
  var E = G.EV[id], r = {};
  Object.keys(BOTS).forEach(function (b) { r[b] = medals(id, BOTS[b](E), id === 'cu' ? Math.min(N, 600) : N, { mode: 'tap' }); });
  out.events[id] = r;
  console.log('     ' + id + '  무작위 동+ ' + r.rand.bronzeUp + '% · 처음 동+ ' + r.novice.bronzeUp + '% (중앙 ' + r.novice.median + ') · 잘함 금 ' + r.good.gold + '% (중앙 ' + r.good.median + ')');
  check(id + ' 처음 봇 동메달 이상 60~75%', r.novice.bronzeUp >= 60 && r.novice.bronzeUp <= 75, r.novice.bronzeUp + '%');
  check(id + ' 잘함 봇 금 35~70%', r.good.gold >= 35 && r.good.gold <= 70, r.good.gold + '%');
  check(id + ' 무작위 봇 < 처음 봇 < 잘함 봇 (평균)', E.better === 'high' ? r.rand.mean < r.novice.mean && r.novice.mean < r.good.mean : r.rand.mean > r.novice.mean && r.novice.mean > r.good.mean, [r.rand.mean, r.novice.mean, r.good.mean].join(' / '));
});

// ── 2. 달리기 입력 상한 · 연타 vs 박자 ──
var SP = G.EV.sp, mash = {};
[10, 12, 30, 60].forEach(function (rate) { var m = medals('sp', SP.skill(0, false, rate), 300, { mode: 'tap' }); mash[rate] = m.mean; });
out.mash = mash;
check('달리기 자동 클릭(초당 30회) 기록 = 사람 한계(초당 10회) 기록 (차 ≤0.05초) · 초당 60회도 더 빠르지 않음 (상한 작동)', Math.abs(mash[30] - mash[10]) <= 0.05 && mash[60] >= mash[10] - 0.05, '10회 ' + mash[10] + '초 · 12회 ' + mash[12] + ' · 30회 ' + mash[30] + ' · 60회 ' + mash[60]);
check('달리기 박자 맞춘 처음 봇이 마구 연타(10회/초)보다 0.8초 넘게 빠름', mash[10] - out.events.sp.novice.mean > 0.8, '처음 ' + out.events.sp.novice.mean + '초 vs 연타 ' + mash[10] + '초');
var capSt = play('sp', SP.skill(0, false, 30), 5).st;
check('달리기 상한: 초당 30회 입력 중 받은 입력 간격 ≥ 1/12초', capSt.capped > 0, '무효 ' + capSt.capped + '회');
// 꾹 누르기 리듬 vs 좌우 탭
var alt = {};
['novice', 'good'].forEach(function (b) {
  var t = medals('sp', BOTS[b](SP), N, { mode: 'tap' }), h = medals('sp', BOTS[b](SP), N, { mode: 'hold' });
  alt[b] = { tap: t, hold: h, diffBronze: +Math.abs(t.bronzeUp - h.bronzeUp).toFixed(1), diffGold: +Math.abs(t.gold - h.gold).toFixed(1) };
  check('달리기 꾹 누르기 리듬 vs 좌우 탭 메달 차 ≤10pp (' + b + ')', alt[b].diffBronze <= 10 && alt[b].diffGold <= 10, '동+ ' + t.bronzeUp + ' / ' + h.bronzeUp + ' · 금 ' + t.gold + ' / ' + h.gold);
});
out.alt = alt;
// 부정 출발: 신호 전 입력 → 경고 1번 후 다시 출발, 그 뒤엔 무시
var fs1 = SP.init(3, {}); SP.step(fs1, CF.dt, { steps: ['L'] }); var w1 = fs1.warned, sig1 = fs1.signalAt; SP.step(fs1, CF.dt, { steps: ['R'] });
check('달리기 신호 전 입력 = 부정 출발 경고 1번 (다시 출발) · 두 번째는 무시', w1 && fs1.signalAt === sig1 && fs1.phase === 'set', JSON.stringify({ warned: w1, phase: fs1.phase }));

// ── 3. 컬링 1만 샷: 터널링 · 정지 ──
var CU = G.EV.cu, shots = 0, tunnel = 0, maxSlide = 0, maxOverlap = 0, maxSub = 0, r10 = U.rng(99), hits = 0;
while (shots < 10000) {
  var st = CU.init((shots * 131 + 7) >>> 0, { mods: shots % 3 === 0 ? { mu: 0.85, curl: 1.5 } : {} });
  for (var k = 0; k < CF.cu.throws && shots < 10000; k++) {
    var fast = r10() < 0.4;
    CU.throwStone(st, (r10() * 2 - 1) * CF.cu.angMax, fast ? 0.8 + r10() * 0.2 : 0.3 + r10() * 0.7, r10() < 0.5 ? 1 : -1);
    var n = 0; while (st.phase === 'slide') { CU.step(st, CF.dt, { rub: r10() < 0.3 ? 8 : 0 }); st.events.length = 0; n++; }
    maxSlide = Math.max(maxSlide, n * CF.dt); shots++;
    if (st.phase === 'wait') { st.phase = 'aim'; }
  }
  tunnel += st.tunnel; maxOverlap = Math.max(maxOverlap, st.overlap); maxSub = Math.max(maxSub, st.maxSub); hits += st.hits;
}
out.curling = { shots: shots, tunnel: tunnel, maxSlideSec: +maxSlide.toFixed(2), maxOverlapPx: +maxOverlap.toFixed(2), maxSub: maxSub, hits: hits };
check('컬링 1만 샷 터널링 0 (세부 스텝, 충돌 ' + hits + '번)', tunnel === 0, '터널 ' + tunnel + ' · 최대 세부 스텝 ' + maxSub + ' · 최대 겹침 ' + maxOverlap.toFixed(2) + 'px');
check('컬링 모든 돌 20초 안 정지', maxSlide < CF.cu.maxSec, '최대 ' + maxSlide.toFixed(2) + '초');

// ── 4. 대회 한 판 시간 · 재시작 · 재시도 세션 ──
var RESULT_SEC = 4, PODIUM_SEC = 8, meetSec = [];
for (var i = 0; i < 40; i++) {
  var meet = M.create({ date: '2027-01-03', official: true, seed: 1000 + i, mod: CF.daily.mods[i % CF.daily.mods.length] }), sec = PODIUM_SEC;
  CF.order.forEach(function (id) { var E = G.EV[id], rr = M.simulate(id, meet.seed + i, E.skill(0.1), M.optsFor(meet, id, { mode: 'tap' })); M.record(meet, id, rr.res); sec += rr.steps * CF.dt + RESULT_SEC + (id === 'cu' ? CF.cu.throws * 2.5 : 0); });
  meetSec.push(sec);
}
meetSec.sort(function (a, b) { return a - b; });
out.meetSec = { median: +meetSec[20].toFixed(1), max: +meetSec[39].toFixed(1) };
check('대회 한 판 ≤3분 (처음 봇, 결과 화면 4초·조준 2.5초씩 더함)', meetSec[39] <= 180, '중앙 ' + meetSec[20].toFixed(1) + '초 · 최대 ' + meetSec[39].toFixed(1) + '초');
var t0 = process.hrtime(), reps = 200; for (i = 0; i < reps; i++) CF.order.forEach(function (id) { G.EV[id].init(i, {}); });
var initMs = (process.hrtime(t0)[0] * 1e3 + process.hrtime(t0)[1] / 1e6) / (reps * 3);
out.restartMs = +initMs.toFixed(3);
check('재시작(종목 init) ≤1초 (node 평균)', initMs < 1000, initMs.toFixed(3) + 'ms');
// 재시도 세션 모형: 처음 봇 사람이 종목마다 「다시」를 누름 — 다음 메달까지 차이가 작으면(아깝다) 85%, 아니면 45%, 금이면 그만, 한 종목 최대 8번
var NEAR = { hj: 0.06, sp: 0.5, cu: 2 }, sess = [], rs = U.rng(4242);
for (i = 0; i < 300; i++) {
  var retries = 0, sk = 0.1 + rs() * 0.3;
  CF.order.forEach(function (id, k) {
    var E = G.EV[id], best = null;
    for (var tr = 0; tr < 9; tr++) {
      var sc = M.simulate(id, (i * 977 + k * 31 + tr * 13) >>> 0, E.skill(Math.min(1, sk + tr * 0.02)), { mode: 'tap' }).res.score;
      if (best == null || M.better(id, sc, best)) best = sc;
      var gp = M.gap(id, best); if (!gp.next) break;
      if (tr === 8) break;
      if (rs() < (gp.d <= NEAR[id] ? 0.85 : 0.45)) retries++; else break;
    }
  });
  sess.push(retries);
}
var avgRetry = sess.reduce(function (a, b) { return a + b; }, 0) / sess.length;
out.retryAvg = +avgRetry.toFixed(2);
check('봇 세션당 재시도 평균 ≥3 (아깝게 놓친 순간 루프 모형)', avgRetry >= 3, avgRetry.toFixed(2) + '번');

// ── 5. 데일리 ──
var D = G.daily, same = true, kinds = {}, day = Date.UTC(2027, 0, 1);
for (i = 0; i < 30; i++) {
  var dt = new Date(day + i * 86400000), ds = dt.getUTCFullYear() + '-' + ('0' + (dt.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + dt.getUTCDate()).slice(-2);
  var a = D.modFor(ds), b = D.modFor(ds); if (a.id !== b.id || D.seedFor(ds) !== D.seedFor(ds)) same = false; kinds[a.id] = (kinds[a.id] || 0) + 1;
  if (i < 3) { var r1 = M.rivals(D.seedFor(ds), a), r2 = M.rivals(D.seedFor(ds), a); if (JSON.stringify(r1) !== JSON.stringify(r2)) same = false; }
}
out.daily = kinds;
check('데일리 같은 날 = 같은 조건·시드·라이벌 기록', same);
check('데일리 30일 조건 ≥4가지 (하루 하나만 바뀜)', Object.keys(kinds).length >= 4, JSON.stringify(kinds));
var share = D.shareText('2027-01-03', { hj: { score: 1.57 }, sp: { score: 11.2 }, cu: { score: 4 } });
check('이모지 한 줄 공유 형식', share === '버기 컵 1/3 🦘1.57m🥇 🏃11.20🥈 🥌4점🥉', share);
// KST: UTC 15:00 = KST 다음 날 0시
check('KST 날짜 (UTC 14:59 → 같은 날 · 15:00 → 다음 날)', D.kstDate(Date.UTC(2027, 0, 2, 14, 59)) === '2027-01-02' && D.kstDate(Date.UTC(2027, 0, 2, 15, 0)) === '2027-01-03');

// ── 6. 상표 금지어 0건 (게임 폴더 글·코드). 이 파일 안에도 그 낱말이 없게 유니코드로 씀 ──
var TM = new RegExp(['\uC62C\uB9BC\uD53D', '\uC62C\uB9BC\uD53C\uC544\uB4DC', 'oly' + 'mpi'].join('|'), 'i');
var hitsTm = [];
(function walk(d) { fs.readdirSync(d).forEach(function (f) { var p = path.join(d, f); if (fs.statSync(p).isDirectory()) return walk(p); if (!/\.(js|html|svg|md)$/.test(f)) return; var s = fs.readFileSync(p, 'utf8'); if (TM.test(s)) hitsTm.push(path.relative(ROOT, p)); }); })(ROOT);
check('상표 금지어(대회 상표 낱말 3가지) 0건', hitsTm.length === 0, hitsTm.join(', '));

var jp = arg('--json');
if (jp) { fs.mkdirSync(path.dirname(path.resolve(jp)), { recursive: true }); fs.writeFileSync(path.resolve(jp), JSON.stringify(out, null, 1)); }
console.log((bad ? '실패 ' + bad : '모두 통과') + ' / ' + out.checks.length);
process.exit(bad ? 1 : 0);

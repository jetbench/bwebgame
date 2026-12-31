/* 회의 #13 ① 완료 기준 자동 확인 (file://, 375×667 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint13-check.js [--shots docs/sprint13-shots]
 *  (1) 3번 오늘의 지층을 열고 한 칸도 안 파고 나감(허브 버튼·탭 닫기) → 다시 #daily → 공식 판 (연습 아님)
 *  (2) 허브: 시작만 한 판은 「도전함/했음」 아님, 도장 없음. 끝난 판(best)이 있어야 「✓」·도장 (1번과 같은 원칙)
 *  (3) 옛 버그 상태(plays 1, 기록·이어하기 없음) → 공식 판으로 회복
 *  (4) ?devnow 12/31 23:59 공식 판 진행 → 1/1 00:01 열면 12/31 「귀환 못 함」 0점, 1/1 새 판은 공식 판
 *      12/31 23:59 캠프 단계(한 턴도 안 함) → 1/1 00:01: 12/31 기록 없이 지우기만
 *  (5) 다른 탭 경합: 날짜 넘김 0점(stale) 기록을 귀환 점수가 덮어씀, 진짜 기록은 안 덮음
 *  (6) 일시정지 문구 = 실제 동작 (같은 날 이어하기 / 자정 지나면 0점), 연습 판 문구 따로
 *  (7) 공식 판이 끝난 뒤 다시 하기 = 연습 판
 *  (8) 2번 v0.3.1 부적 카드: 짝 줄 표시, 설명 글이 카드 안 */
'use strict';
var path = require('path'), fs = require('fs');
function loadPw() { var t = [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean); for (var i = 0; i < t.length; i++) { try { return require(t[i]); } catch (e) { /* 다음 */ } } console.error('playwright-core 없음 (PW_CORE)'); process.exit(2); }
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try { var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse(); for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; } } catch (e) { /* 없음 */ }
  return undefined;
}
var args = process.argv.slice(2), si = args.indexOf('--shots'), SHOTS = si >= 0 ? args[si + 1] : null;
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
async function shot(page, n) { if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot({ path: path.resolve(ROOT, SHOTS, n + '.png') }); } }

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function fresh() {
    var ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.addInitScript(function () {   // 캔버스 글자 기록 (문구 확인용)
      var f = CanvasRenderingContext2D.prototype.fillText;
      window.__txt = [];
      CanvasRenderingContext2D.prototype.fillText = function (s) { if (window.__txt.length > 4000) window.__txt.splice(0, 2000); window.__txt.push(String(s)); return f.apply(this, arguments); };
    });
    var page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
    page.errs = errs; page.ctx = ctx;
    return page;
  }
  var DIG = BASE + 'games/03-buggi-dig/index.html', HUB = BASE + 'index.html';
  async function open(p, url) { await p.goto('about:blank'); await p.goto(url); await p.waitForTimeout(450); }
  async function hub3(p, dev) { await open(p, HUB + '?devnow=' + dev); return p.evaluate(function () { return { t: document.querySelectorAll('#today a.dly')[1].textContent, cls: document.querySelectorAll('#today a.dly')[1].className, stamp: localStorage.getItem('buggi_hub_stamp') }; }); }
  function info() { var S = G.debug.S; return { screen: S.screen, phase: S.run && S.run.phase, turn: S.run && S.run.turn, practice: S.run && S.run.practice, daily: S.run && S.run.daily, dr: !!localStorage.getItem('buggi3_daily_run'), rec: JSON.parse(localStorage.getItem('buggi3_daily') || 'null') }; }
  async function dig(p, n) {
    return p.evaluate(async function (n) {
      var D = G.debug, S = D.S;
      for (var i = 0; i < n && S.run.phase !== 'done' && S.run.phase !== 'fail'; i++) { D.act(['down', 'down', 'left', 'down', 'right'][i % 5]); await new Promise(function (r) { setTimeout(r, 240); }); }
      return S.run.turn;
    }, n);
  }

  var p = await fresh();
  // ── (1) 시작 직후 이탈 (허브 버튼) ──
  await p.goto(DIG + '?devnow=2026-12-31T10:00');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi3_onboard', '1'); });
  await open(p, DIG + '?devnow=2026-12-31T10:00#daily');
  var a = await p.evaluate(info);
  check('(1a) 오늘의 지층 시작 = 공식 판, 캠프 단계부터 저장', a.screen === 'dive' && a.phase === 'camp' && !a.practice && a.dr && a.rec.plays === 1, JSON.stringify(a));
  await shot(p, 'dig-daily-start-camp');
  // 허브 버튼 → 이동 (주소가 바뀌므로 이동만 기다림)
  await Promise.all([p.waitForNavigation().catch(function () {}), p.evaluate(function () { G.debug.press('hub'); })]);
  var h = await hub3(p, '2026-12-31T10:01');
  check('(2a) 허브: 시작만 한 판 → 「지금 시작」(도전함·했음 아님), 도장 없음', /지금 시작/.test(h.t) && !/done/.test(h.cls) && !h.stamp, JSON.stringify(h));
  await open(p, DIG + '?devnow=2026-12-31T10:02#daily');
  var b = await p.evaluate(info);
  check('(1b) 다시 #daily → 공식 판 (연습 아님, plays 1 그대로)', b.screen === 'dive' && !b.practice && b.daily === '2026-12-31' && b.rec.plays === 1, JSON.stringify(b));
  // 탭 닫기(pagehide) 이탈 → 캠프 버튼으로 다시
  await p.evaluate(function () { window.dispatchEvent(new Event('pagehide')); });
  await open(p, DIG + '?devnow=2026-12-31T10:03');
  await p.evaluate(function () { G.debug.press('daily'); });
  var b2 = await p.evaluate(info);
  check('(1c) 탭 닫고 캠프 「오늘의 지층」 → 공식 판', b2.screen === 'dive' && !b2.practice && b2.rec.plays === 1, JSON.stringify(b2));
  // (6) 일시정지 문구
  await p.evaluate(function () { G.debug.press('pause'); window.__txt = []; });
  await p.waitForTimeout(150);
  var tx = await p.evaluate(function () { return window.__txt.join('|'); });
  await shot(p, 'dig-daily-pause');
  check('(6a) 공식 판 일시정지: 「오늘 안에 다시 오면 이어서」「자정이 지나면 0점」, 옛 문구 없음', /오늘 안에 다시 오면 이 판을 이어서 해요/.test(tx) && /자정이 지나면 「귀환 못 함」 0점/.test(tx) && !/저장 안 돼요|이어하기가 없어요/.test(tx));
  await p.evaluate(function () { G.debug.press('resume'); });
  // 몇 칸 파고 허브 → 「이어하기」
  var tn = await dig(p, 6);
  await p.evaluate(function () { window.dispatchEvent(new Event('pagehide')); });
  h = await hub3(p, '2026-12-31T10:05');
  check('(2b) 허브: 진행한 첫 판(턴 ' + tn + ') → 「이어하기」, 도장 없음', /이어하기/.test(h.t) && !/done/.test(h.cls) && !h.stamp, JSON.stringify(h));
  // (7) 끝내기 (포기 = 귀환 못 함 기록) → 다시 하기 = 연습
  await open(p, DIG + '?devnow=2026-12-31T10:06#daily');
  await p.evaluate(function () { G.debug.press('pause'); G.debug.press('giveup'); G.debug.press('giveup'); });
  var g = await p.evaluate(info);
  check('(7a) 공식 판 포기 → 오늘 기록 「귀환 못 함」, 이어하기 삭제', g.screen === 'fail' && g.rec.best && g.rec.best.ok === false && !g.rec.best.stale && !g.dr, JSON.stringify(g.rec));
  await p.evaluate(function () { G.debug.press('again'); });
  var pr = await p.evaluate(info);
  check('(7b) 끝난 뒤 다시 하기 = 연습 판 (저장 안 함)', pr.practice === true && !pr.dr, JSON.stringify(pr));
  await p.evaluate(function () { G.debug.press('pause'); window.__txt = []; });
  await p.waitForTimeout(150);
  tx = await p.evaluate(function () { return window.__txt.join('|'); });
  check('(6b) 연습 판 일시정지: 「연습 판은 저장 안 돼요」', /연습 판은 저장 안 돼요/.test(tx));
  h = await hub3(p, '2026-12-31T10:08');
  check('(2c) 허브: 끝난 판 → 「✓ 귀환 못 함」(했음)', /✓ 귀환 못 함/.test(h.t) && /done/.test(h.cls), JSON.stringify(h));
  check('콘솔 에러 0 (1·2·6·7)', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (3) 옛 버그 상태 회복 ──
  p = await fresh();
  await p.goto(DIG + '?devnow=2026-12-31T20:00');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi3_onboard', '1'); localStorage.setItem('buggi3_daily', JSON.stringify({ date: '2026-12-31', plays: 1, best: null })); });
  h = await hub3(p, '2026-12-31T20:00');
  check('(3a) 옛 버그 상태(plays 1·기록 없음) 허브 → 「지금 시작」', /지금 시작/.test(h.t) && !h.stamp, JSON.stringify(h));
  await open(p, DIG + '?devnow=2026-12-31T20:01');
  var camp = await p.evaluate(function () { window.__txt = []; return new Promise(function (r) { setTimeout(function () { r(window.__txt.join('|')); }, 120); }); });
  check('(3b) 캠프 안내 「하루 첫 판이 오늘 기록」(「도전함」 아님)', /하루 첫 판이 오늘 기록/.test(camp) && !/오늘 도전함/.test(camp));
  await shot(p, 'dig-camp-pyo-cream');
  await p.evaluate(function () { G.debug.press('daily'); });
  var c3 = await p.evaluate(info);
  check('(3c) 옛 버그 상태 → 공식 판으로 시작', !c3.practice && c3.dr, JSON.stringify(c3));
  await p.ctx.close();

  // ── (4) 12/31 23:59 → 1/1 00:01 ──
  p = await fresh();
  await p.goto(DIG + '?devnow=2026-12-31T23:59');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi3_onboard', '1'); });
  await open(p, DIG + '?devnow=2026-12-31T23:59#daily');
  var t4 = await dig(p, 5);
  await p.evaluate(function () { window.dispatchEvent(new Event('pagehide')); });
  await open(p, DIG + '?devnow=2027-01-01T00:01');
  var d4 = await p.evaluate(info);
  check('(4a) 12/31 23:59 진행(턴 ' + t4 + ') → 1/1 00:01 열기: 12/31 「귀환 못 함」 0점, 이어하기 삭제', !d4.dr && d4.rec.date === '2026-12-31' && d4.rec.best && d4.rec.best.score === 0 && d4.rec.best.ok === false, JSON.stringify(d4.rec));
  await p.evaluate(function () { G.debug.press('daily'); });
  var e4 = await p.evaluate(info);
  check('(4b) 1/1 새해 첫 지층 = 공식 판', e4.daily === '2027-01-01' && !e4.practice && e4.rec.date === '2027-01-01' && e4.rec.plays === 1, JSON.stringify(e4));
  h = await hub3(p, '2027-01-01T00:02');
  check('(4c) 1/1 허브: 시작만 → 「지금 시작」, 새해 도장 없음', /지금 시작/.test(h.t) && !h.stamp, JSON.stringify(h));
  // 캠프 단계로 자정 넘김
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi3_onboard', '1'); });
  await open(p, DIG + '?devnow=2026-12-31T23:59#daily');
  await p.evaluate(function () { window.dispatchEvent(new Event('pagehide')); });
  await open(p, DIG + '?devnow=2027-01-01T00:01');
  var f4 = await p.evaluate(info);
  check('(4d) 12/31 캠프 단계(한 턴도 안 함) → 1/1: 이어하기만 지움, 0점 기록 안 남김', !f4.dr && !(f4.rec && f4.rec.best), JSON.stringify(f4.rec));
  check('콘솔 에러 0 (3·4)', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (5) 다른 탭 경합 ──
  p = await fresh();
  await p.goto(DIG + '?devnow=2026-12-31T23:58');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi3_onboard', '1'); });
  await open(p, DIG + '?devnow=2026-12-31T23:58#daily');
  await dig(p, 4);
  var pB = await p.ctx.newPage();   // 같은 저장소의 다른 탭
  await pB.goto(DIG + '?devnow=2027-01-01T00:01');
  await pB.waitForTimeout(400);
  var bRec = await pB.evaluate(function () { return JSON.parse(localStorage.getItem('buggi3_daily')); });
  check('(5a) 탭 B 캠프(1/1)가 12/31 판을 0점(stale)으로 먼저 적음', bRec.date === '2026-12-31' && bRec.best && bRec.best.stale === true, JSON.stringify(bRec));
  await pB.close();
  var r5 = await p.evaluate(function () { var r = G.debug.recordDaily(G.debug.S.run, { score: 777, depth: 9, sets: 1, gems: 3, ok: true }); return { r: !!r, rec: JSON.parse(localStorage.getItem('buggi3_daily')) }; });
  check('(5b) 탭 A 귀환 777점이 0점 기록보다 우선', r5.r && r5.rec.best.score === 777 && r5.rec.best.ok === true && !r5.rec.best.stale, JSON.stringify(r5.rec));
  var r5b = await p.evaluate(function () { var r = G.debug.recordDaily(G.debug.S.run, { score: 0, ok: false, stale: true, depth: 0, sets: 0, gems: 0 }); return { r: !!r, rec: JSON.parse(localStorage.getItem('buggi3_daily')) }; });
  check('(5c) 진짜 기록은 stale 0점이 못 덮음', !r5b.r && r5b.rec.best.score === 777, JSON.stringify(r5b.rec));
  check('콘솔 에러 0 (5)', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (8) 2번 부적 카드: 짝 줄 표시 + 설명 글이 카드 안 (v0.3.1) ──
  p = await fresh();
  await p.goto(BASE + 'games/02-block-raid/index.html');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); localStorage.setItem('buggi2_onboard', '1'); });
  await p.goto(BASE + 'games/02-block-raid/index.html');
  await p.waitForTimeout(400);
  var sets = [['thorn', 'fire', 'broom'], ['wall', 'sprout', 'lantern']];
  for (var q = 0; q < sets.length; q++) {
    var w8 = await p.evaluate(function (ids) {
      G.debug.newGame(); var S = G.debug.S; S.run.phase = 'reward'; S.run.reward = ids; S.screen = 'reward'; S.screenT = 5; window.__txt = [];
      return new Promise(function (r) { setTimeout(function () {
        var cv = document.createElement('canvas').getContext('2d'), K = G.core, out = [];
        ids.forEach(function (id) { cv.font = '700 12px ' + getComputedStyle(document.body).fontFamily; out.push([id, Math.round(cv.measureText(K.CHARMS[id].desc).width), K.CHARMS[id].desc, K.CHARMS[id].pair]); });
        r({ w: out, txt: window.__txt.join('|') });
      }, 300); });
    }, sets[q]);
    await shot(p, 'block-charm-cards-' + (q + 1));
    var fitOk = w8.w.every(function (x) { return x[1] <= 214; }), tagOk = w8.w.every(function (x) { return x[3]; }) && /빨강 줄|파랑 줄|회색|모든 줄/.test(w8.txt);
    check('(8) 2번 부적 카드 ' + sets[q].join('·') + ': 설명 글 카드 안(≤214px), 짝 줄 표시', fitOk && tagOk, JSON.stringify(w8.w));
  }
  check('2번 콘솔 에러 0 (8)', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (9) 데일리 표 끝 경고: 개발 주소에서만, 끝나기 14일 전부터 ──
  var games9 = [['01-sky-raid', '오늘의 비행'], ['03-buggi-dig', '오늘의 지층']];
  for (var g9 = 0; g9 < games9.length; g9++) {
    var res9 = [];
    for (var dv of ['2027-01-15', '2027-04-15', '2027-04-16']) {
      p = await fresh();
      var warns = [];
      p.on('console', function (m) { if (m.type() === 'warning') warns.push(m.text()); });
      await p.goto(BASE + 'games/' + games9[g9][0] + '/index.html?devnow=' + dv);
      await p.waitForTimeout(300);
      var end9 = await p.evaluate(function () { return [G.daily.FIX_END, G.daily.tableDaysLeft()]; });
      res9.push([dv, warns.filter(function (w) { return /데일리 시드표/.test(w); }).length, end9[0], end9[1]]);
      if (p.errs.length) res9.push('ERR ' + p.errs.join(' | '));
      await p.ctx.close();
    }
    check('(9) ' + games9[g9][1] + ' 표 끝 ' + res9[0][2] + ': 1/15 경고 없음, 끝나기 14일 전부터 경고', res9[0][1] === 0 && res9[2][1] === 1 && res9[0][2] >= '2027-04-29' && res9.length === 3, JSON.stringify(res9));
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' 통과');
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

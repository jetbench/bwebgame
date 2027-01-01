/* 스프린트 #19 (7번 v0.3) 완료 기준 자동 확인 (file://, 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint19-check.js [--shots docs/chalk-shots] [--only chalk,daily,keys,hub] [--prod https://jetbench.github.io/bwebgame/]
 * chalk ① 3택1 카드 112×168·간격 8·3축 1장씩·375/360/320 안에 들어감 (스샷 s19-cards-*) ② 진짜 터치로 고름 → 동그라미 → 위 칸으로 → 적용
 *       ③ 비 지우는 순간 (스샷 s19-rain) — 빗방울·번짐·얼룩·가루 ④ v0.3 표기 · 점수 = 처치 + ♥×5 + 분필 절약
 * daily ⑤ 첫 판 = 공식(live) → 결과 「오늘의 첫 판」 도장(스샷 s19-result) · done/best/off ⑥ 두 번째 판 「연습」, 기록 그대로, 공유 글 = 첫 판
 *       ⑦ 공식 판 중간에 나감(첫 화면 / 창 새로 고침) → 0점 공식 판
 * keys  ⑧ Enter·Space 2초 눌러도(반복 keydown) 그리기 단계 유지
 * hub   ⑨ 첫 주 기록 창 10번 열고 ✕·바깥 톡으로 닫아도 keydown 리스너 1개(열림)·0개(닫힘)
 * 모든 페이지 콘솔 오류 0. --prod: 운영 주소 200 · G.debug === undefined · v0.3 */
'use strict';
var path = require('path'), fs = require('fs');
function loadPw() { var t = [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean); for (var i = 0; i < t.length; i++) { try { return require(t[i]); } catch (e) { /* 다음 */ } } console.error('playwright-core 없음 (PW_CORE)'); process.exit(2); }
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try { var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse(); for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; } } catch (e) { /* 없음 */ }
  return undefined;
}
var args = process.argv.slice(2);
function arg(k) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var SHOTS = path.resolve(ROOT, arg('--shots') || 'docs/chalk-shots'), ONLY = arg('--only') ? arg('--only').split(',') : null, PROD = arg('--prod');
var HUB = BASE + 'index.html', CHALK = BASE + 'games/07-buggi-chalk/index.html';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
fs.mkdirSync(SHOTS, { recursive: true });

async function open(browser, url, vw, vh, init) {
  var ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  if (init) await ctx.addInitScript(init);
  var page = await ctx.newPage(), errs = [];
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(function () { try { localStorage.clear(); } catch (e) { /* 무시 */ } });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  return { ctx: ctx, page: page, errs: errs };
}
async function tapL(page, x, y) { var p = await page.evaluate(function (a) { return G.debug.toScreen(a[0], a[1]); }, [x, y]); await page.touchscreen.tap(p[0], p[1]); await page.waitForTimeout(60); }
async function tapBtn(page, id) { var b = await page.evaluate(function (id) { var b = G.S.buttons.filter(function (b) { return b.id === id; })[0]; return b && [b.x + b.w / 2, b.y + b.h / 2]; }, id); if (!b) return false; await tapL(page, b[0], b[1]); return true; }
/** 판 안에서 길을 집까지 곧게 잇고 별을 붙임 (테스트용) */
function prepRun() {   // 스샷용으로 넉넉한 판: 물결 길 + 별 6장 + 빠른 연사 (테스트에서만)
  var st = G.S.st, K = G.core, CF = G.CONFIG, e = K.endPoint(st);
  if (!st.complete && K.strokeBegin(st, e.x, e.y, st.wave >= 2 ? 'r' : 'w')) { for (var s = 1; s <= 60; s++) if (K.strokeAdd(st, e.x + (330 - e.x) * s / 60, 317 + Math.sin(s / 60 * Math.PI * 2) * 60 * (1 - (e.x - 30) / 300)) === 'home') break; if (st.stroke) K.strokeEnd(st); }
  if (!st.prepped) { st.prepped = 1; st.tokens += 5; st.mods.rate *= 0.55; }
  var spots = [[70, 250], [120, 330], [170, 250], [220, 400], [270, 250], [250, 330], [110, 390]];
  spots.forEach(function (p) { if (st.tokens > 0) K.placeTurret(st, p[0], p[1], 'basic'); });
  return CF;
}

async function chalkCards(browser, vw, vh) {
  var o = await open(browser, CHALK, vw, vh), page = o.page;
  var ver = await page.evaluate(function () { return G.CONFIG.version; });
  if (vw === 375) check('v0.3 표기', /^v0\.3(\.\d+)?$/.test(ver), ver);   // 스프린트 #20: v0.3.1 패치 허용
  await page.evaluate(function () {
    G.debug.start(false);
    var st = G.S.st; st.wave = 3; st.phase = 'pick'; st.pick = { after: 2, cards: G.core.pickCards(st, 2) };
    G.S.pickUi = { t: 0, chosen: -1, ct: 0 }; G.S.toast = null;
  });
  await page.waitForTimeout(700);
  var info = await page.evaluate(function () {
    var b = G.S.buttons.filter(function (x) { return /^pick/.test(x.id); }), st = G.S.st;
    return { n: b.length, w: b.map(function (x) { return x.w; }), h: b.map(function (x) { return x.h; }), x0: b.length && b[0].x, x2: b.length && b[2].x + b[2].w, gap: b.length > 1 ? b[1].x - (b[0].x + b[0].w) : 0, axes: st.pick.cards.map(function (c) { return c.axis; }).sort().join(), over: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  check(vw + 'px 카드 3장 112×168 · 간격 8 · 화면 안 · 축 1장씩', info.n === 3 && info.w.every(function (w) { return w === 112; }) && info.h.every(function (h) { return h === 168; }) && info.gap === 8 && info.x0 >= 0 && info.x2 <= 360 && info.axes === 'atk,path,rain' && !info.over, JSON.stringify(info));
  await page.screenshot({ path: path.join(SHOTS, 's19-cards-' + vw + '.png') });
  if (vw === 375) {
    var b1 = await page.evaluate(function () { var b = G.S.buttons.filter(function (x) { return x.id === 'pick1'; })[0]; return [b.x + b.w / 2, b.y + b.h / 2]; });
    var want1 = await page.evaluate(function () { return G.S.st.pick.cards[1].id; });
    await tapL(page, b1[0], b1[1]);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOTS, 's19-cards-pick-375.png') });
    await page.waitForTimeout(700);
    var got = await page.evaluate(function () { return { picks: G.S.st.picks, phase: G.S.st.phase }; });
    check('진짜 터치로 카드 고름 → 동그라미·날아감 뒤 적용', got.picks[0] === want1 && got.phase === 'draw', JSON.stringify(got));
    // 점수 공식
    var sc = await page.evaluate(new Function('G.debug.start(false); (' + prepRun.toString() + ')(); var st = G.S.st; G.debug.ff(400); for (var i = 0; i < 4 && st.phase === "pick"; i++) { G.debug.pick(0); G.debug.ff(400); } return { over: st.over, win: st.win, wave: st.wave, score: st.score, kills: st.kills, hp: st.hp, bonus: st.chalkBonus, saved: G.core.savedPct(st) };'));
    check('점수 = 처치 + ♥×5 + 분필 절약(남은 분필 % × 0.5, 진 판은 × 지킨 웨이브/6)', sc.over && sc.score === sc.kills + sc.hp * 5 + sc.bonus && sc.bonus === Math.round(sc.saved * 0.5 * (sc.win ? 1 : (sc.wave - 1) / 6)), JSON.stringify(sc));
  }
  check(vw + 'px 콘솔 오류 0', o.errs.length === 0, o.errs.slice(0, 3).join(' | '));
  await o.ctx.close();
}

async function chalkRain(browser) {
  var o = await open(browser, CHALK, 375, 667), page = o.page;
  var r = await page.evaluate(function () {
    G.debug.start(false);
    var st = G.S.st, K = G.core; st.wave = 2; st.rainFrom = 2; st.t = 0; st.chalk = 900; st.chalkMax = 900;
    var o = K.rainFor(st, 2)[0];
    K.strokeBegin(st, 30, 317, 'r');
    function line(x0, y0, x1, y1) { for (var k = 1; k <= 30; k++) K.strokeAdd(st, x0 + (x1 - x0) * k / 30, y0 + (y1 - y0) * k / 30); }
    line(30, 317, o.x - o.r - 10, o.y); line(o.x - o.r - 10, o.y, o.x + o.r + 10, o.y); line(o.x + o.r + 10, o.y, 330, 317);
    if (st.stroke) K.strokeEnd(st);
    st.chalkMax = 576; st.chalk = 100; G.S.toast = null;
    K.go(st); G.debug.ff(3.02);
    return { rains: st.rainLog.length, erased: st.rainLog.length ? st.rainLog[0].erased.length : 0, fx: G.S.eraseFx.length, stains: st.stains.length };
  });
  check('비: 지운 칸 · 지우기 연출 · 얼룩', r.rains === 1 && r.erased > 0 && r.fx === 1 && r.stains === r.erased, JSON.stringify(r));
  await page.waitForTimeout(820);
  await page.evaluate(function () { G.S.paused = true; });
  var mid = await page.evaluate(function () { var f = G.S.eraseFx[0]; return { t: f && f.t, parts: G.S.parts.length }; });
  check('지우는 순간 (0.6~1.1초 번짐, 가루 있음)', mid.t > 0.6 && mid.t < 1.2 && mid.parts > 0, JSON.stringify(mid));
  await page.screenshot({ path: path.join(SHOTS, 's19-rain.png') });
  await page.evaluate(function () { G.S.paused = false; });
  await page.waitForTimeout(1200);
  var after = await page.evaluate(function () { var st = G.S.st; return { fx: G.S.eraseFx.length, stains: st.stains.length, parts: G.S.parts.length }; });
  check('연출 끝 → 얼룩은 남음 (다음 웨이브 끝까지) · 파티클 상한 ' + 240, after.fx === 0 && after.stains > 0 && after.parts <= 240, JSON.stringify(after));
  await page.screenshot({ path: path.join(SHOTS, 's19-rain-after.png') });
  check('비 장면 콘솔 오류 0', o.errs.length === 0, o.errs.slice(0, 3).join(' | '));
  await o.ctx.close();
}

async function daily(browser) {
  var o = await open(browser, CHALK, 375, 667, function () { window.__clip = []; try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (s) { window.__clip.push(s); return Promise.resolve(); } } }); } catch (e) { /* 무시 */ } }), page = o.page;
  await page.evaluate(function () { G.shareNoNative = true; });
  await tapBtn(page, 'daily');
  var s1 = await page.evaluate(function () { var d = JSON.parse(localStorage.getItem('buggi7_daily')); return { official: G.S.official, off: d.off, done: d.done }; });
  check('데일리 첫 판 = 공식 (live 표시)', s1.official && s1.off && s1.off.live === true && !s1.done, JSON.stringify(s1));
  await page.screenshot({ path: path.join(SHOTS, 's19-daily-live.png') });
  var f1 = await page.evaluate(new Function('(' + prepRun.toString() + ')(); var st = G.S.st; G.debug.ff(400); for (var i = 0; i < 4 && st.phase === "pick"; i++) { G.debug.pick(0); (' + prepRun.toString() + ')(); G.debug.ff(400); } var d = JSON.parse(localStorage.getItem("buggi7_daily")); return { over: st.over, score: st.score, win: st.win, res: !!G.S.result, official: G.S.result && G.S.result.official, d: d };'));
  check('첫 판 끝 → done · best = 첫 판 점수 · off 고정', f1.over && f1.official && f1.d.done === true && f1.d.best === f1.score && f1.d.off.live === false && f1.d.off.score === f1.score && f1.d.win === f1.win, JSON.stringify({ score: f1.score, win: f1.win, d: { done: f1.d.done, best: f1.d.best, off: f1.d.off } }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(SHOTS, 's19-result.png') });
  var stamp = await page.evaluate(function () { return !!(G.S.result && G.S.result.stamped); });
  check('결과 화면 「오늘의 첫 판」 도장 쾅', stamp);
  await tapBtn(page, 'share'); await page.waitForTimeout(200);
  var share1 = await page.evaluate(function () { return window.__clip[window.__clip.length - 1] || ''; });
  check('공유 글: 🟩/🟥 격자 · 💧× · 남은 분필 % · 점수 · 분필 절약 (비 자리 없음)', /[🟩🟥⬜]{6}/u.test(share1) && /💧×\d+/.test(share1) && /남은 분필 \d+%/.test(share1) && share1.indexOf('점수 ' + f1.score) >= 0 && /분필 절약 \+\d+/.test(share1) && !/🌧️|⛈️/.test(share1), JSON.stringify(share1));
  // 두 번째 판 = 연습
  await tapBtn(page, 'restart'); await page.waitForTimeout(150);
  var s2 = await page.evaluate(function () { var d = JSON.parse(localStorage.getItem('buggi7_daily')); return { official: G.S.official, daily: G.S.isDaily, tries: d.tries }; });
  check('두 번째 판 → 「연습」 (공식 아님)', s2.daily && !s2.official && s2.tries === 2, JSON.stringify(s2));
  await page.screenshot({ path: path.join(SHOTS, 's19-daily-practice.png') });
  var f2 = await page.evaluate(function () {
    var st = G.S.st; G.debug.ff(400); for (var i = 0; i < 4 && st.phase === 'pick'; i++) { G.debug.pick(0); G.debug.ff(400); }
    var d = JSON.parse(localStorage.getItem('buggi7_daily')); return { over: st.over, score: st.score, official: G.S.result && G.S.result.official, d: d };
  });
  check('연습 판 끝 → 오늘 기록 그대로 (첫 판 기준)', f2.over && !f2.official && f2.d.best === f1.score && f2.d.off.score === f1.score, JSON.stringify({ practice: f2.score, best: f2.d.best }));
  await tapBtn(page, 'share'); await page.waitForTimeout(200);
  var share2 = await page.evaluate(function () { return window.__clip[window.__clip.length - 1] || ''; });
  check('연습 판 결과에서 공유 = 첫 판 글', share2 === share1, share2 === share1 ? '' : share2);
  check('데일리 콘솔 오류 0', o.errs.length === 0, o.errs.slice(0, 3).join(' | '));
  await o.ctx.close();
  // 중간에 나감 → 0점 공식 판
  var q = await open(browser, CHALK, 375, 667), qp = q.page;
  await tapBtn(qp, 'daily'); await qp.evaluate(function () { G.debug.ff(12); });
  await tapBtn(qp, 'pause'); await qp.waitForTimeout(80); await tapBtn(qp, 'title'); await qp.waitForTimeout(80);
  var qd = await qp.evaluate(function () { return JSON.parse(localStorage.getItem('buggi7_daily')); });
  check('공식 판 중 「첫 화면으로」 → 0점 공식 판 (done, best 0)', qd.done === true && qd.best === 0 && qd.off.quit === true && qd.off.live === false, JSON.stringify(qd.off));
  await qp.evaluate(function () { localStorage.clear(); });
  await tapBtn(qp, 'daily'); await qp.evaluate(function () { G.debug.ff(8); });
  await qp.reload({ waitUntil: 'load' }); await qp.waitForTimeout(300);
  var qd2 = await qp.evaluate(function () { return JSON.parse(localStorage.getItem('buggi7_daily')); });
  check('공식 판 중 창 새로 고침(나감) → 0점 공식 판', qd2.done === true && qd2.best === 0 && qd2.off.live === false, JSON.stringify(qd2.off));
  await tapBtn(qp, 'daily'); await qp.waitForTimeout(80);
  check('그 뒤 판은 연습', await qp.evaluate(function () { return G.S.isDaily && !G.S.official; }));
  check('나감 확인 콘솔 오류 0', q.errs.length === 0, q.errs.slice(0, 3).join(' | '));
  await q.ctx.close();
}

async function keys(browser) {
  var names = [['Enter', 'Enter'], [' ', 'Space']];
  for (var i = 0; i < names.length; i++) {
    var o = await open(browser, CHALK, 375, 667), page = o.page;
    var r = await page.evaluate(function (k) {
      return new Promise(function (done) {
        function fire(rep) { window.dispatchEvent(new KeyboardEvent('keydown', { key: k[0], code: k[1], repeat: rep, bubbles: true, cancelable: true })); }
        fire(false);   // 첫 화면에서 시작
        var n = 0, iv = setInterval(function () { fire(true); if (++n >= 60) { clearInterval(iv); window.dispatchEvent(new KeyboardEvent('keyup', { key: k[0], code: k[1] })); done({ screen: G.S.screen, phase: G.S.st && G.S.st.phase, wave: G.S.st && G.S.st.wave }); } }, 33);   // 2초 동안 반복 keydown
      });
    }, names[i]);
    check(names[i][1] + ' 2초 눌러도 그리기 단계 유지', r.screen === 'play' && r.phase === 'draw' && r.wave === 1, JSON.stringify(r));
    check(names[i][1] + ' 확인 콘솔 오류 0', o.errs.length === 0, o.errs.slice(0, 3).join(' | '));
    await o.ctx.close();
  }
}

async function hub(browser) {
  var init = function () {
    window.__kd = 0;
    var add = document.addEventListener, rem = document.removeEventListener, live = new Set();
    document.addEventListener = function (t, f, o) { if (t === 'keydown' && !live.has(f)) { live.add(f); window.__kd = live.size; } return add.call(this, t, f, o); };
    document.removeEventListener = function (t, f, o) { if (t === 'keydown') { live.delete(f); window.__kd = live.size; } return rem.call(this, t, f, o); };
  };
  var o = await open(browser, HUB + '?devnow=2027-01-09', 375, 667, init), page = o.page;
  await page.evaluate(function () { localStorage.setItem('buggi_hub_stamp', JSON.stringify(['2027-01-01', '2027-01-02'])); localStorage.setItem('buggi_hub_week1', '1'); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(500);
  var base = await page.evaluate(function () { return window.__kd; }), counts = [];
  for (var i = 0; i < 10; i++) {
    await page.click('.today button.wk'); await page.waitForTimeout(80);
    var openN = await page.evaluate(function () { return window.__kd; });
    if (i % 2 === 0) await page.click('.wk1 .x'); else await page.mouse.click(5, 5);
    await page.waitForTimeout(60);
    var closed = await page.evaluate(function () { return { n: window.__kd, box: !!document.querySelector('.wk1') }; });
    counts.push(openN - base + '/' + (closed.n - base) + (closed.box ? '!' : ''));
  }
  check('허브 첫 주 창 10번 열고 닫기(✕·바깥) → 열림 리스너 1 · 닫힘 0', counts.every(function (c) { return c === '1/0'; }), counts.join(' '));
  check('허브 콘솔 오류 0', o.errs.length === 0, o.errs.slice(0, 3).join(' | '));
  await o.ctx.close();
}

async function prod(browser) {
  var base = PROD.replace(/\/?$/, '/');
  var ctx = await browser.newContext({ viewport: { width: 375, height: 667 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  var resp = await page.goto(base + 'games/07-buggi-chalk/?v=' + Date.now(), { waitUntil: 'load' });
  await page.waitForTimeout(800);
  var r = await page.evaluate(function () { return { debug: typeof (window.G && G.debug), ver: window.G && G.CONFIG.version }; });
  check('운영 7번 200 · G.debug undefined · ' + r.ver, resp && resp.status() === 200 && r.debug === 'undefined' && r.ver === 'v0.3', 'status ' + (resp && resp.status()) + ' debug ' + r.debug);
  var resp2 = await page.goto(base + '?v=' + Date.now(), { waitUntil: 'load' });
  check('운영 허브 200', resp2 && resp2.status() === 200);
  check('운영 콘솔 오류 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

(async function () {
  var pw = loadPw(), browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  if (PROD) await prod(browser);
  else {
    if (want('chalk')) { await chalkCards(browser, 375, 667); await chalkCards(browser, 360, 640); await chalkCards(browser, 320, 568); await chalkRain(browser); }
    if (want('daily')) await daily(browser);
    if (want('keys')) await keys(browser);
    if (want('hub')) await hub(browser);
  }
  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log(bad.length ? bad.length + '개 실패' : '모두 통과 (' + results.length + ')');
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

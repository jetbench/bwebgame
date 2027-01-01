/* 7번 실제 입력 확인 (Playwright, 출처: games/05-block-jigsaw/tools/play-check.js 의 준비·좌표 변환 방식).
 * 375×667 · 360×640 · 320×568 터치: 콘솔 에러 0 · 가로 넘침 없음 · 진짜 터치 끌기(CDP touch)로 분필 길 긋기(펜 끝 = 손가락 34px 위) ·
 * 별 붙이기 · 10웨이브 진행(첫 판 6 + 톡 재시작 1초 안 + 4) · 예고 원 = 실제 비 원 · buggi7_daily 기록 · 탭 숨김 자동 일시정지 · fps.
 * 허브 320px 에서 7번 카드. 스크린샷: docs/chalk-shots/ (버기+소품 확대 buggi-chalk.png · buggi-umbrella.png 포함).
 * 실행: node games/07-buggi-chalk/tools/play-check.js [--url <게임 주소>] [--shots docs/chalk-shots]
 * 준비: tools/smoke.js 와 같음 (PW_CORE, CHROME). */
'use strict';
var path = require('path'), fs = require('fs');
function loadPw() {
  var tries = [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean);
  for (var i = 0; i < tries.length; i++) { try { return require(tries[i]); } catch (e) { /* 다음 */ } }
  console.error('playwright-core 를 못 찾음 (PW_CORE)'); process.exit(2);
}
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try {
    var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse();
    for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; }
  } catch (e) { /* 없음 */ }
  return undefined;
}
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var ROOT = path.resolve(__dirname, '../../..');
var URL = arg('--url', 'file:///' + ROOT.replace(/\\/g, '/') + '/games/07-buggi-chalk/index.html');
var HUB = 'file:///' + ROOT.replace(/\\/g, '/') + '/index.html';
var SHOTS = path.resolve(ROOT, arg('--shots', 'docs/chalk-shots'));
var fails = 0;
function ok(cond, msg) { console.log((cond ? 'OK   ' : 'FAIL ') + msg); if (!cond) fails++; }
fs.mkdirSync(SHOTS, { recursive: true });

async function run(browser, vw, vh, full) {
  console.log('── ' + vw + '×' + vh);
  var ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  var page = await ctx.newPage(), errs = [];
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.evaluate(function () { try { localStorage.clear(); } catch (e) { /* 무시 */ } });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(500);
  var hasDebug = await page.evaluate(function () { return !!(window.G && G.debug); });
  ok(hasDebug, 'G.debug (로컬 주소)');
  if (!hasDebug) { await ctx.close(); return; }
  ok(!(await page.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; })), vw + 'px 가로 넘침 없음');
  if (full) await page.screenshot({ path: path.join(SHOTS, 'title-' + vw + '.png') });
  var cdp = await ctx.newCDPSession(page);
  async function scr(x, y) { return page.evaluate(function (a) { return G.debug.toScreen(a[0], a[1]); }, [x, y]); }
  async function tap(x, y) { var p = await scr(x, y); await page.touchscreen.tap(p[0], p[1]); await page.waitForTimeout(60); }
  async function tapBtn(id) { var b = await page.evaluate(function (id) { var b = G.S.buttons.filter(function (b) { return b.id === id; })[0]; return b && [b.x + b.w / 2, b.y + b.h / 2]; }, id); if (!b) return false; await tap(b[0], b[1]); return true; }
  /** 진짜 터치 끌기 (논리 좌표 손가락 위치 목록) */
  async function drag(list) {
    var p = await scr(list[0][0], list[0][1]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1], id: 1 }] });
    for (var i = 1; i < list.length; i++) { p = await scr(list[i][0], list[i][1]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p[0], y: p[1], id: 1 }] }); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(80);
  }
  var LIFT = await page.evaluate(function () { return G.CONFIG.fingerLift; });

  // 「오늘의 비 예보」 시작
  ok(await tapBtn('daily'), '「오늘의 비 예보」 버튼');
  await page.waitForTimeout(150);
  var s0 = await page.evaluate(function () { return { screen: G.S.screen, daily: G.S.isDaily, wave: G.S.st && G.S.st.wave }; });
  ok(s0.screen === 'play' && s0.daily && s0.wave === 1, '시작 → 웨이브 1 (오늘의 비 예보)');
  await page.evaluate(function () { G.S.paused = true; });   // 긋는 동안 시간이 흐르지 않게 (긋기는 일시정지와 상관없이 core 가 받음 → 아래에서 풀고 긋는다)
  await page.evaluate(function () { G.S.paused = false; G.S.st.t = -60; });   // 그리기 단계를 넉넉히

  // 손가락 길: 굴뚝(펜 끝) → 집. 손가락은 펜 끝보다 LIFT 아래
  var fin = [];
  var wp = [[30, 317], [100, 250], [170, 380], [240, 250], [300, 340], [330, 317]];
  for (var k = 0; k < wp.length - 1; k++) for (var q = 0; q < 12; q++) { var f = q / 12; fin.push([wp[k][0] + (wp[k + 1][0] - wp[k][0]) * f, wp[k][1] + (wp[k + 1][1] - wp[k][1]) * f + LIFT]); }
  fin.push([330, 317 + LIFT]);
  await drag(fin.slice(0, 30));
  var a1 = await page.evaluate(function () { var st = G.S.st, p = st.path.pts; return { n: p.length, last: p[p.length - 1], len: G.core.aliveLen(st), chalk: st.chalk, max: st.chalkMax, b: st.b }; });
  ok(a1.n > 10 && a1.len > 100, '터치 끌기로 분필 길 (점 ' + a1.n + ', 길이 ' + Math.round(a1.len) + ')');
  var fLast = fin[29];
  ok(Math.abs(a1.last.y - (fLast[1] - LIFT)) < 8 && Math.abs(a1.last.x - fLast[0]) < 8, '펜 끝 = 손가락보다 ' + LIFT + 'px 위 (손가락에 안 가림)');
  ok(Math.abs((a1.max - a1.chalk) - a1.len) < 0.01, '쓴 분필 = 그은 길이');
  // 이어 긋기: 분필 끝 ●에서 집까지
  var e = a1.last, rest = [[e.x, e.y + LIFT]].concat(fin.slice(30));
  await drag(rest);
  var a2 = await page.evaluate(function () { return { complete: G.S.st.complete, len: G.core.runLen(G.S.st) }; });
  ok(a2.complete, '분필 끝에서 이어 그어 집까지 (길 ' + Math.round(a2.len) + ')');
  // 되돌리기 1회 → 다시 긋기
  await tapBtn('undo');
  var u = await page.evaluate(function () { return { complete: G.S.st.complete, used: G.S.st.undoUsed }; });
  ok(!u.complete && u.used, '되돌리기 (마지막 획 취소)');
  await drag(rest);
  ok(await page.evaluate(function () { return G.S.st.complete; }), '다시 그어 집까지');
  // 별 붙이기
  await tapBtn('modeTurret');
  var nT = await page.evaluate(function () { return G.S.st.turrets.length; });
  await tap(170, 380 + 26 + LIFT);
  var nT2 = await page.evaluate(function () { return G.S.st.turrets.length; });
  var why = await page.evaluate(function (y) { return G.core.turretCheck(G.S.st, 170, y) + ' tokens ' + G.S.st.tokens + ' mode ' + G.S.mode + ' toast ' + (G.S.toast && G.S.toast.msg); }, 380 + 26);
  ok(nT2 === nT + 1, '별 스티커 붙이기 (' + nT + '→' + nT2 + (nT2 === nT + 1 ? '' : ', ' + why) + ')');
  await tapBtn('modeDraw');
  if (full) await page.screenshot({ path: path.join(SHOTS, 'play-draw-' + vw + '.png') });
  else await page.screenshot({ path: path.join(SHOTS, 'play-' + vw + '.png') });
  ok(!(await page.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; })), '플레이 중 가로 넘침 없음');

  // 첫 처치 5초 안 (그리기 3초 + 진격)
  // (v0.3: 공식 첫 판 중 새 판을 열면 0점 공식 판이 되므로, 잠깐 데일리 표시를 끄고 연습 판으로 잰 뒤 되돌림)
  var fk = await page.evaluate(function () { var keep = G.S.st, off = G.S.official; G.S.isDaily = false; G.debug.start(false); var st = G.S.st; G.debug.ff(5); var r = st.firstKillAt; G.S.st = keep; G.S.isDaily = true; G.S.dailyDate = keep.daily; G.S.official = off; keep.t = 0; return r; });
  ok(fk > 0 && fk <= 5, '새 판 첫 처치 ' + fk.toFixed(2) + '초 (5초 안, 아무것도 안 해도)');

  // fps (실제 rAF 2초)
  if (full) {
    await page.evaluate(function () { G.S.st.t = 0; });
    await page.waitForTimeout(2200);
    var fps = await page.evaluate(function () { return G.debug.fps(); });
    ok(fps >= 50, 'fps ' + fps.toFixed(1) + ' (50 이상)');
  }

  // 10웨이브 진행: 예고 = 실제, 반환 정확, 비 장면 스샷
  var chk = await page.evaluate(function () {
    var st = G.S.st, K = G.core, fc = {}, bad = [], shots = 0, picks = 0;
    for (var i = 0; i < 60 * 400 && !st.over; i++) {
      var f = K.forecast(st); if (f.list.length) { var key = JSON.stringify(f.list); if (fc[f.wave] && fc[f.wave] !== key) bad.push('예고 바뀜 w' + f.wave); fc[f.wave] = key; }
      var nr = st.rainLog.length;
      if (st.phase === 'pick') { picks++; K.choose(st, picks % 3); continue; }
      K.step(st, 1 / 60);
      if (st.phase === 'draw' && st.t > 0.5 && !st.complete && st.chalk > 5) {   // 비가 끊으면 사람처럼 다시 잇기: 끝 → 집 직선
        var e = K.endPoint(st);
        if (K.strokeBegin(st, e.x, e.y, st.wave >= 4 ? 'b' : 'r')) { for (var s = 1; s <= 40; s++) { if (K.strokeAdd(st, e.x + (G.CONFIG.home.x - e.x) * s / 40, e.y + (G.CONFIG.home.y - e.y) * s / 40) === 'home') break; } if (st.stroke) K.strokeEnd(st); }
      }
      if (st.rainLog.length > nr) {
        var L = st.rainLog[st.rainLog.length - 1];
        if (fc[L.wave] !== JSON.stringify(L.list)) bad.push('예고≠실제 w' + L.wave);
        var sum = L.erased.reduce(function (a, x) { return a + x.paid; }, 0);
        if (Math.abs(L.chalkAfter - L.chalkBefore - sum) > 1e-6) bad.push('반환 틀림');
        shots++;
      }
      if (st.phase === 'draw' && st.t > 0.6 && st.t < 0.62 && st.tokens > 0) { var e2 = K.endPoint(st); K.placeTurret(st, 150 + st.wave * 20, 290 + (st.wave % 2) * 60, st.wave % 2 ? 'big' : 'basic'); }
      if (st.events.length) G.S.st.events.forEach(function () {});
    }
    return { over: st.over, win: st.win, wave: st.wave, rains: st.rainLog.length, bad: bad, score: st.score, picks: picks };
  });
  await page.waitForTimeout(250);
  ok(chk.over, '첫 판 끝 (웨이브 ' + chk.wave + ', ' + (chk.win ? '지킴' : '젖음') + ', 점수 ' + chk.score + ', 비 ' + chk.rains + '번)');
  ok(chk.bad.length === 0, '예고 원 = 실제 비 원 · 반환 정확 ' + (chk.bad.length ? chk.bad.join(',') : ''));
  var res = await page.evaluate(function () { return !!G.S.result; });
  ok(res, '결과 화면');
  if (full) await page.screenshot({ path: path.join(SHOTS, 'result-' + vw + '.png') });
  var wavesDone = await page.evaluate(function () { return G.S.st.wave; });   // 시작한 웨이브(턴) 수
  // v0.2: 결과 화면 빈 곳 톡은 재시작하지 않음 (오늘 판 수 그대로) → 「↻ 다시」 단추로 1초 안 재시작
  await page.waitForTimeout(400);
  var tr0 = await page.evaluate(function () { return JSON.parse(localStorage.getItem('buggi7_daily') || '{}').tries; });
  await tap(180, 600); await page.waitForTimeout(150);
  var still = await page.evaluate(function () { return { res: !!G.S.result, tries: JSON.parse(localStorage.getItem('buggi7_daily') || '{}').tries }; });
  ok(still.res && still.tries === tr0, '결과 화면 빈 곳 톡 → 그대로 (tries ' + tr0 + ' → ' + still.tries + ')');
  var t0 = Date.now();
  await tapBtn('restart');
  var restarted = false;
  while (Date.now() - t0 < 1000) { restarted = await page.evaluate(function () { return G.S.screen === 'play' && !G.S.result && G.S.st.wave === 1 && !G.S.st.over; }); if (restarted) break; await page.waitForTimeout(30); }
  ok(restarted, '결과에서 「↻ 다시」 → ' + (Date.now() - t0) + 'ms 안 재시작 (1초 안)');
  // 웨이브 더 (합계 10턴): 지면 바로 다시 (오늘의 비 예보 한 판 더 = tries+1)
  var more = await page.evaluate(function (done) {
    var K = G.core, turns = 0;
    function fresh() { var st = G.S.st, e = K.endPoint(st); K.strokeBegin(st, e.x, e.y, 'w'); for (var s = 1; s <= 60; s++) if (K.strokeAdd(st, 30 + s * 5, 317 + Math.sin(s / 8) * 50) === 'home') break; if (st.stroke) K.strokeEnd(st); }
    fresh(); var w0 = 0;
    for (var i = 0; i < 60 * 900 && done + turns < 10; i++) {
      var st = G.S.st;
      if (st.over) { G.debug.start(true); fresh(); w0 = 0; continue; }
      if (st.phase === 'pick') { K.choose(st, 1); continue; }
      if (st.wave !== w0) { w0 = st.wave; turns++; if (st.tokens > 0) K.placeTurret(st, 100 + st.wave * 30, 317 + (st.wave % 2 ? 40 : -40), 'basic'); }
      K.step(st, 1 / 60); st.events.length = 0;
    }
    if (G.S.st.over) { G.debug.start(true); fresh(); }
    return turns;
  }, wavesDone);
  ok(wavesDone + more >= 10, '웨이브(턴) 진행 합계 ' + (wavesDone + more) + ' (10 이상)');
  var dly = await page.evaluate(function () { try { return JSON.parse(localStorage.getItem('buggi7_daily')); } catch (e) { return null; } });
  ok(dly && dly.done === true && dly.tries >= 2 && dly.date === (await page.evaluate(function () { return G.daily.today(); })), 'buggi7_daily 기록 ' + JSON.stringify(dly && { date: dly.date, done: dly.done, best: dly.best, tries: dly.tries }));

  // 탭 숨김 → 자동 일시정지 (시간 멈춤)
  var ap = await page.evaluate(function () {
    Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return true; } });
    document.dispatchEvent(new Event('visibilitychange'));
    var t = G.S.st.time; return { menu: G.S.menu, paused: G.S.paused, t: t };
  });
  await page.waitForTimeout(300);
  var t2 = await page.evaluate(function () { Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return false; } }); return G.S.st.time; });
  ok(ap.menu && ap.paused && Math.abs(t2 - ap.t) < 1e-9, '탭 숨김 → 자동 일시정지 (시간 멈춤)');
  if (full) { await page.waitForTimeout(100); await page.screenshot({ path: path.join(SHOTS, 'pause-' + vw + '.png') }); }
  await tapBtn('resume');

  if (full) {
    // 비 예고 + 크레용 섞임 장면: 웨이브 4 로 맞춰 놓고 빨강 × 파랑 교차
    await page.evaluate(function () {
      G.debug.start(false);
      var st = G.S.st, K = G.core;
      st.wave = 4; st.t = 0; st.rainFrom = 2;
      st.chalk = 2000; st.chalkMax = 2000;
      function line(x0, y0, x1, y1) { for (var k = 1; k <= 30; k++) K.strokeAdd(st, x0 + (x1 - x0) * k / 30, y0 + (y1 - y0) * k / 30); }
      K.strokeBegin(st, 30, 317, 'r'); line(30, 317, 120, 300); line(120, 300, 200, 317); K.strokeEnd(st);
      K.strokeBegin(st, 200, 317, 'b'); line(200, 317, 200, 240); line(200, 240, 150, 240); line(150, 240, 150, 400); line(150, 400, 290, 400); line(290, 400, 330, 317); K.strokeEnd(st);
      st.chalkMax = 576; st.chalk = 300;
      K.placeTurret(st, 120, 300, 'basic'); K.placeTurret(st, 220, 360, 'big');
      G.S.toast = null;
    });
    await page.waitForTimeout(400);
    var mix = await page.evaluate(function () { var st = G.S.st; return { mixes: st.mixes.length, purple: st.path.seg.filter(function (g) { return g.color === 'p'; }).length }; });
    ok(mix.mixes >= 1 && mix.purple > 0, '빨강 × 파랑 교차 → 보라 (교차점 ' + mix.mixes + ', 보라 칸 ' + mix.purple + ')');
    await page.screenshot({ path: path.join(SHOTS, 'mix-forecast-' + vw + '.png') });
    // 버기 + 소품 확대 (주인 확인용): 분필 / 우산 — 게임과 같은 그리기 함수(render.buggi + chalkProp/umbrellaProp)를 크게
    var keepSt = await page.evaluate(function () { G.S.paused = true; return true; });
    var box = await page.evaluate(function () { var a = G.debug.toScreen(10, 30), b = G.debug.toScreen(350, 590); return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; });
    await page.evaluate(function () { G.debug.buggiShot('chalk'); }); await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(SHOTS, 'buggi-chalk.png'), clip: { x: box[0], y: box[1], width: box[2], height: box[3] } });
    await page.evaluate(function () { G.debug.buggiShot('umbrella'); }); await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(SHOTS, 'buggi-umbrella.png'), clip: { x: box[0], y: box[1], width: box[2], height: box[3] } });
    await page.evaluate(function () { G.S.screen = 'play'; });
    // 비 내리는 순간
    await page.evaluate(function () {
      G.S.paused = false; G.S.rainFx.length = 0;
      var st = G.S.st; G.core.go(st); G.debug.ff(3.05);
    });
    await page.waitForTimeout(200);
    await page.evaluate(function () { G.S.paused = true; });
    await page.screenshot({ path: path.join(SHOTS, 'rain-' + vw + '.png') });
  }
  ok(errs.length === 0, '콘솔 에러 0' + (errs.length ? ' → ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  await run(browser, 375, 667, true);
  await run(browser, 360, 640, false);
  await run(browser, 320, 568, false);
  // 허브 카드 320px
  var ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  var page = await ctx.newPage(), errs = [];
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.goto(HUB, { waitUntil: 'load' }); await page.waitForTimeout(800);
  var hub = await page.evaluate(function () {
    var over = document.documentElement.scrollWidth > window.innerWidth + 1;
    var a = Array.prototype.slice.call(document.querySelectorAll('a')).filter(function (x) { return /07-buggi-chalk/.test(x.getAttribute('href') || ''); })[0];
    var card = a && (a.closest('article, li, .card, div') || a), r = card && card.getBoundingClientRect();
    if (a) a.scrollIntoView({ block: 'center' });
    return { over: over, found: !!a, w: r && r.width, right: r && r.right };
  });
  ok(hub.found && !hub.over && hub.right <= 321, '허브 320px: 7번 카드 (' + (hub.found ? Math.round(hub.w) + 'px' : '없음') + ', 가로 넘침 ' + hub.over + ')');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, 'hub-card-320.png') });
  ok(errs.length === 0, '허브 콘솔 에러 0');
  await ctx.close();
  await browser.close();
  console.log(fails ? fails + '개 실패' : '모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

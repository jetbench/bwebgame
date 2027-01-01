/* 스프린트 #20 (8번 v0.3 + 7번 v0.3.1) 실제 화면 확인 — Playwright (준비는 play-check.js 와 같음: PW_CORE, CHROME).
 * 테스터 체크리스트 9항목:
 *  1 Ctrl 조합키로 탭이 닫히는 길 없음 (부스터 키에 Ctrl 없음, X·Z·Space 는 부스터)
 *  2 타임어택 첫 판(1바퀴) = 연습 판: 메달 없음 · 코인 20 (90 아님)
 *  3 모든 모드 첫 판 튜토리얼 · 중간에 나가면 완료 저장 안 함 · 「튜토리얼 다시 보기」
 *  4 터치 순간 부스트: 한 번 더 톡 때 드리프트 다시 시작 안 함(차체 휙 없음) · 자동 가속 유지
 *  5 Shift 꾹 재시작 꼼수 없음 (떼었다 눌러야 다시 시작)
 *  6 단계형 부스트 (1·2·3단, 3단 큰 부스트 연출 · 회색 연기) — 봇 지표 표는 bot-sim.js --table
 *  7 면허 5개 자동 운전으로 통과 · 면허 ①② → 도쿄 열림 · 오늘의 도시 첫 판만 공식 · 중간 이탈 = 공식 판 소모 · 두 탭 · 자정 넘김(?devnow) · 공유 글 · 허브 띠 8번 칸
 *  8 7번 버그 3건 (두 탭 공식 판 · 일시정지 중 빈 곳 톡 · 카드 단계 일시정지)
 *  9 file:// + Pages 경로(로컬 서버 /bwebgame/) 콘솔 에러 0 · 360×640 · 390×844 · 1280×800 · 재시작 ≤1초
 * 실행: node games/08-city-drift/tools/v03-check.js [--shots docs/city-drift-shots] [--json docs/bot/city-drift-v03-check.json] */
'use strict';
var path = require('path'), fs = require('fs'), http = require('http');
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
var FILE = 'file:///' + ROOT.replace(/\\/g, '/');
var GAME = FILE + '/games/08-city-drift/index.html', HUB = FILE + '/index.html', G7 = FILE + '/games/07-buggi-chalk/index.html';
var SHOTS = path.resolve(ROOT, arg('--shots', 'docs/city-drift-shots'));
var JSON_OUT = arg('--json', null);
var fails = 0, report = { items: [] };
function ok(cond, msg) { console.log((cond ? 'OK   ' : 'FAIL ') + msg); report.items.push({ ok: !!cond, msg: msg }); if (!cond) fails++; }
fs.mkdirSync(SHOTS, { recursive: true });

/** GitHub Pages 흉내: http://127.0.0.1:PORT/bwebgame/... → 저장소 (localhost 라 G.debug 켜짐) */
function pagesServer() {
  var TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
  var srv = http.createServer(function (req, res) {
    var u = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    if (u.indexOf('/bwebgame/') !== 0) { res.writeHead(404); res.end(); return; }
    var f = path.join(ROOT, u.slice('/bwebgame/'.length) || 'index.html');
    if (f.indexOf(ROOT) !== 0) { res.writeHead(403); res.end(); return; }
    fs.readFile(f, function (err, data) { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(data); });
  });
  return new Promise(function (r) { srv.listen(0, '127.0.0.1', function () { r(srv); }); });
}
async function waitFor(page, fn, arg2, ms) {
  var t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg2)) return true; await page.waitForTimeout(50); }
  return false;
}
async function fresh(ctx, url, vp) {
  var page = await ctx.newPage(), errs = [];
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
  if (vp) await page.setViewportSize(vp);
  await page.goto(url, { waitUntil: 'load' });
  page.errs = errs;
  return page;
}
async function clearAll(page) { await page.evaluate(function () { try { localStorage.clear(); } catch (e) { /* 무시 */ } }); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(400); }
function st(page) { return page.evaluate(function () { var s = G.debug.state(); if (!s) return null; var m = s.me; return { t: s.t, phase: s.phase, mode: s.mode, laps: s.laps, first: s.first, tut: s.tut, drifting: m.drifting, stage: m.stage, charge: m.charge, slip: m.slip * 57.3, spd: m.speed, kickT: m.kickT, bk: m.boostKind, lv: m.boostLv, bt: m.boostT, stock: m.stock, kicks: s.kicks, big: s.bigKicks, boosts: s.boosts, over: s.over }; }); }
async function toRun(page, noWall) { await page.evaluate(function (nw) { G.debug.skip(); if (nw) G.debug.state().noWall = true; }, !!noWall); await page.waitForTimeout(120); }   // noWall: 짧은 직선에서 드리프트 시험할 때 벽에 막히지 않게
async function finishAuto(page, ms) { await page.evaluate(function () { G.debug.autoOn = true; }); var f = await waitFor(page, function () { return !!G.debug.result(); }, null, ms || 90000); await page.evaluate(function () { G.debug.autoOn = false; }); return f; }

// ───── 1 · 2 · 3 · 5 · 6 키보드 (1280×800) ─────
async function keyboard(ctx) {
  console.log('── 1280×800 키보드');
  var page = await fresh(ctx, GAME, { width: 1280, height: 800 });
  await clearAll(page);
  // 2 타임어택 첫 판 = 연습 (메달·90코인 없음) + 3 튜토리얼
  await page.keyboard.press('Digit2'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  var s0 = await st(page);
  ok(s0.mode === 'ta' && s0.laps === 1 && s0.first && s0.tut === 'gas', '타임어택 첫 판: 1바퀴 + 튜토리얼 ' + JSON.stringify({ mode: s0.mode, laps: s0.laps, first: s0.first, tut: s0.tut }));
  var fin = await finishAuto(page, 80000);
  var r = await page.evaluate(function () { var r = G.debug.result(); return { medal: r.medal, practice: r.practice, coins: r.coins, time: r.time, stored: +localStorage.getItem('buggi8_coins'), best: JSON.parse(localStorage.getItem('buggi8_best') || '{}') }; });
  ok(fin && r.practice && r.medal === null && r.coins === 20 && r.stored === 20 && !(r.best.seoul && r.best.seoul.ta), '타임어택 첫 판 결과 = 연습 판 · 메달 없음 · 코인 20 (' + JSON.stringify({ t: r.time && +r.time.toFixed(1), coins: r.coins, medal: r.medal }) + ')');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS, 'v03-01-ta-first-practice.png') });
  // 재시작 ≤1초
  var t0 = Date.now(); await page.keyboard.press('Enter');
  var rs = await waitFor(page, function () { var s = G.debug.state(); return s && s.phase === 'count' && !G.debug.result(); }, null, 1000);
  ok(rs && Date.now() - t0 <= 1000, '결과 → 「한 판 더」 재시작 ' + (Date.now() - t0) + 'ms (≤1000)');
  var s1 = await st(page);
  ok(s1.laps === 2 && !s1.first, '둘째 판부터 2바퀴 · 튜토리얼 없음 ' + JSON.stringify({ laps: s1.laps, first: s1.first }));

  // 3 튜토리얼: 드리프트 모드 첫 판도 · 중간에 나가면 완료 저장 안 함 · 다시 보기
  await clearAll(page);
  await page.keyboard.press('Digit3'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  var sd = await st(page);
  ok(sd.mode === 'drift' && sd.first && sd.tut === 'gas', '드리프트 모드 첫 판도 튜토리얼 ' + JSON.stringify({ mode: sd.mode, first: sd.first, tut: sd.tut }));
  await page.keyboard.press('Escape'); await page.waitForTimeout(100); await page.keyboard.press('KeyQ'); await page.waitForTimeout(150);
  ok(await page.evaluate(function () { return localStorage.getItem('buggi8_onboard') !== '1'; }), '튜토리얼 중간에 나가면 완료 저장 안 함');
  await page.keyboard.press('Digit1'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok((await st(page)).first, '다음 레이스 첫 판도 다시 튜토리얼');
  await page.evaluate(function () { localStorage.setItem('buggi8_onboard', '1'); G.debug.setOnboarded(); });
  await page.evaluate(function () { G.debug.start('seoul', 'race'); }); await page.waitForTimeout(100);
  ok(!(await st(page)).first, '튜토리얼 본 뒤엔 없음');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  var tb = await page.evaluate(function () { return G.debug.S.buttons.filter(function (b) { return b.id === 'tutorial'; }).length; });
  await page.screenshot({ path: path.join(SHOTS, 'v03-02-pause-tutorial.png') });
  await page.evaluate(function () { G.debug.press('tutorial'); }); await page.waitForTimeout(150);
  ok(tb === 1 && (await st(page)).first, '일시정지 「📖 튜토리얼 다시 보기」 → 튜토리얼 판으로 다시');

  // 1 Ctrl 은 부스터 아님 · X/Z/Space 는 부스터
  await page.evaluate(function () { localStorage.setItem('buggi8_onboard', '1'); G.debug.setOnboarded(); G.debug.start('seoul', 'ta'); });
  await toRun(page);
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1500);
  await page.evaluate(function () { G.debug.state().me.stock = 2; });
  await page.keyboard.press('Control'); await page.keyboard.down('ControlLeft'); await page.waitForTimeout(120); await page.keyboard.up('ControlLeft');
  var c1 = await st(page);
  ok(c1.stock === 2 && c1.boosts === 0, 'Ctrl 눌러도 부스터 안 씀 (남은 ' + c1.stock + ') → Ctrl+W 조합이 생길 일 없음');
  var srcOk = await page.evaluate(function () { return G.input.drive.toString().indexOf('Control') < 0; });
  ok(srcOk, '입력 코드에 Control 키 없음');
  await page.keyboard.press('KeyZ'); await page.waitForTimeout(80);
  var c2 = await st(page);
  ok(c2.bk === 'item' && c2.stock === 1, 'Z → 부스터 (남은 ' + c2.stock + ')');
  await page.waitForTimeout(1400);
  await page.keyboard.press('Space'); await page.waitForTimeout(80);
  var c3 = await st(page);
  ok(c3.bk === 'item' && c3.stock === 0, 'Space → 부스터 (남은 ' + c3.stock + ')');
  await page.keyboard.up('ArrowUp');

  // 5 Shift 꾹 재시작 없음 + 6 단계 · 큰 부스트
  await page.evaluate(function () { G.debug.start('seoul', 'ta'); }); await toRun(page, true);
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2300);
  await page.keyboard.down('Shift'); await page.waitForTimeout(80);
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(80);
  var h1 = await st(page);
  ok(h1.drifting, 'Shift 먼저 누르고 방향 넣어도 드리프트 시작');
  await page.evaluate(function () { var m = G.debug.state().me; m.vx *= 0.1; m.vy *= 0.1; });   // 느려져 드리프트가 끝남 (Shift 는 꾹)
  await page.waitForTimeout(200);
  var h2 = await st(page);
  var restarts = 0, prevD = h2.drifting;
  for (var i = 0; i < 10; i++) { await page.keyboard.up(i % 2 ? 'ArrowRight' : 'ArrowLeft'); await page.keyboard.down(i % 2 ? 'ArrowLeft' : 'ArrowRight'); await page.waitForTimeout(110); var h = await st(page); if (h.drifting && !prevD) restarts++; prevD = h.drifting; }
  ok(!h2.drifting && restarts === 0, 'Shift 꾹 + 좌우만 바꿔서는 드리프트 다시 시작 안 됨 (재시작 ' + restarts + '번) ' + JSON.stringify({ d: h2.drifting, spd: +h2.spd.toFixed(1) }));
  await page.keyboard.up('Shift'); await page.waitForTimeout(50); await page.keyboard.down('Shift'); await page.waitForTimeout(100);
  ok((await st(page)).drifting, 'Shift 떼었다 다시 누르면 드리프트');
  await page.keyboard.up('Shift'); await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowRight');
  // 3단 큰 부스트: 큰 부스트 연출(FOV 펀치 · 흔들림 · 분홍 불꽃) 스샷
  await page.evaluate(function () { G.debug.start('seoul', 'ta'); }); await toRun(page, true);
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2300);
  await page.keyboard.down('ArrowLeft'); await page.keyboard.down('Shift');
  await page.waitForTimeout(300); var sg1 = (await st(page)).stage;
  await page.waitForTimeout(450); var sg2 = (await st(page)).stage;
  await page.waitForTimeout(500); var sg3 = await st(page);
  await page.screenshot({ path: path.join(SHOTS, 'v03-03-stage3-charge.png') });
  ok(sg1 === 1 && sg2 === 2 && sg3.stage === 3, '차지 단계 0.3초 1단 · 0.75초 2단 · 1.25초 3단 (' + [sg1, sg2, sg3.stage].join('/') + ')');
  await page.keyboard.up('Shift'); await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp'); await page.waitForTimeout(60); await page.keyboard.down('ArrowUp'); await page.waitForTimeout(60);
  var bg = await page.evaluate(function () { var s = G.debug.state(); return { lv: s.me.boostLv, bk: s.me.boostKind, big: s.bigKicks, fovT: G.debug.S.fovT, shakeT: G.debug.S.shakeT }; });
  await page.screenshot({ path: path.join(SHOTS, 'v03-04-big-boost.png') });
  ok(bg.bk === 'kick' && bg.lv === 3 && bg.big === 1 && bg.fovT != null, '3단에서 떼고 0.06초 안 ↑ → 큰 부스트 + FOV 펀치 ' + JSON.stringify(bg));
  await page.keyboard.up('ArrowUp');
  // 2단 늦게 누름 → 회색 연기 + 1단 작은 부스트
  await page.evaluate(function () { G.debug.start('seoul', 'ta'); }); await toRun(page, true);
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2300);
  await page.keyboard.down('ArrowLeft'); await page.keyboard.down('Shift'); await page.waitForTimeout(750);
  await page.keyboard.up('Shift'); await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp'); await page.waitForTimeout(290);
  var grey = await page.evaluate(function () { return G.debug.S.fx.smoke.filter(function (p) { return p.grey; }).length; });
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(50);
  var late = await st(page);
  ok(grey > 0 && late.bk === 'kick' && late.lv === 1, '2단 창(0.2초) 놓침 → 회색 연기 · 0.4초 안이면 1단 작은 부스트 ' + JSON.stringify({ grey: grey, lv: late.lv }));
  await page.keyboard.up('ArrowUp');
  // reduce-motion: 흔들림 끔이면 FOV 펀치 없음
  await page.evaluate(function () { G.debug.S.shake = 'off'; G.debug.start('seoul', 'ta'); }); await toRun(page, true);
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2300); await page.keyboard.down('ArrowLeft'); await page.keyboard.down('Shift'); await page.waitForTimeout(1250);
  await page.keyboard.up('Shift'); await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp'); await page.waitForTimeout(60); await page.keyboard.down('ArrowUp'); await page.waitForTimeout(60);
  var nm = await page.evaluate(function () { return { lv: G.debug.state().me.boostLv, fovT: G.debug.S.fovT, shakeT: G.debug.S.shakeT }; });
  ok(nm.lv === 3 && nm.fovT == null && !(nm.shakeT > 0), '흔들림 끔(움직임 줄이기) → 큰 부스트에도 FOV 펀치·흔들림 없음 ' + JSON.stringify(nm));
  await page.keyboard.up('ArrowUp');
  await page.evaluate(function () { G.debug.S.shake = 'on'; });
  ok(page.errs.length === 0, '콘솔 에러 0 (1280×800 file://)' + (page.errs.length ? ': ' + page.errs.slice(0, 3).join(' | ') : ''));
  report.errors1280 = page.errs.length;
  await page.close();
}

// ───── 4 터치 순간 부스트 (390×844) ─────
async function touch(browser) {
  console.log('── 390×844 터치');
  var ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  var page = await fresh(ctx, GAME);
  await clearAll(page);
  await page.evaluate(function () { localStorage.setItem('buggi8_onboard', '1'); G.debug.setOnboarded(); });
  await page.screenshot({ path: path.join(SHOTS, 'v03-05-mobile-title.png') });
  var over = await page.evaluate(function () { return G.debug.S.buttons.filter(function (b) { return b.x < 0 || b.y < 0 || b.x + b.w > innerWidth + 0.5 || b.y + b.h > innerHeight + 0.5; }).map(function (b) { return b.id; }); });
  ok(over.length === 0, '390×844 첫 화면 단추 잘림 없음' + (over.length ? ' ' + over.join(',') : ''));
  var b = await page.evaluate(function () { var b = G.debug.S.buttons.filter(function (x) { return x.id === 'start'; })[0]; return [b.x + b.w / 2, b.y + b.h / 2]; });
  await page.touchscreen.tap(b[0], b[1]); await page.waitForTimeout(300); await toRun(page, true);
  var cdp = await ctx.newCDPSession(page);
  async function multi(pts, type) { await cdp.send('Input.dispatchTouchEvent', { type: type, touchPoints: pts }); }
  await page.waitForTimeout(1800);
  var dB = await page.evaluate(function () { var b = G.debug.S.buttons.filter(function (x) { return x.id === 'drift'; })[0]; return [b.x + b.w / 2, b.y + b.h / 2]; });
  await multi([{ x: 150, y: 470, id: 1 }], 'touchStart');
  for (var i = 1; i <= 4; i++) { await multi([{ x: 150 - i * 12, y: 470, id: 1 }], 'touchMove'); await page.waitForTimeout(16); }
  await multi([{ x: 102, y: 470, id: 1 }, { x: dB[0], y: dB[1], id: 2 }], 'touchStart');
  await page.waitForTimeout(700);
  var d0 = await st(page);
  await multi([{ x: dB[0], y: dB[1], id: 2 }], 'touchEnd');   // 드리프트 손가락만 뗌 (CDP: touchEnd 에 뗀 손가락) — 끌기(id 1) 유지
  await page.waitForTimeout(120);
  var a0 = await page.evaluate(function () { var m = G.debug.state().me; return { a: m.a, gas: G.debug.S.lastInp.gas, kickT: m.kickT }; });
  await multi([{ x: 102, y: 470, id: 1 }, { x: dB[0], y: dB[1], id: 3 }], 'touchStart');
  await page.waitForTimeout(150);
  var k1 = await page.evaluate(function () { var s = G.debug.state(), m = s.me; return { drifting: m.drifting, kicks: s.kicks, lv: m.boostLv, bk: m.boostKind, gas: G.debug.S.lastInp.gas, slip: +(m.slip * 57.3).toFixed(1), da: +((m.a - 0) * 1).toFixed(3) }; });
  await multi([{ x: dB[0], y: dB[1], id: 3 }], 'touchEnd'); await page.waitForTimeout(60);
  ok(d0.drifting && d0.stage >= 2, '[드리프트] 꾹 0.7초 → 2단 ' + JSON.stringify({ stage: d0.stage }));
  ok(a0.gas === true && a0.kickT > 0, '순간 부스트 창 동안 자동 가속 유지 (gas ' + a0.gas + ')');
  ok(k1.kicks >= 1 && k1.bk === 'kick' && !k1.drifting && Math.abs(k1.slip) < 12 && k1.gas, '한 번 더 톡 → 순간 부스트 · 드리프트 다시 시작 안 함(차체 휙 없음, 각 ' + k1.slip + '°) · 가속 유지 ' + JSON.stringify({ kicks: k1.kicks, lv: k1.lv, drifting: k1.drifting }));
  await multi([{ x: 102, y: 470, id: 1 }], 'touchEnd');
  await page.screenshot({ path: path.join(SHOTS, 'v03-06-mobile-kick.png') });
  ok(page.errs.length === 0, '콘솔 에러 0 (390×844)' + (page.errs.length ? ': ' + page.errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}

// ───── 7 면허 · 데일리 · 공유 · 허브 ─────
async function licenses(ctx) {
  console.log('── 면허 5개 (자동 운전, 1280×800)');
  var page = await fresh(ctx, GAME, { width: 1280, height: 800 });
  await clearAll(page);
  await page.evaluate(function () { localStorage.setItem('buggi8_onboard', '1'); G.debug.setOnboarded(); });
  ok(await page.evaluate(function () { return !G.debug.unlocked('tokyo'); }), '처음엔 도쿄 잠김');
  await page.keyboard.press('Digit4'); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, 'v03-07-license-select.png') });
  var res = [];
  for (var n = 1; n <= 5; n++) {
    var pass = false, tries = 0, t = 0;
    while (!pass && tries < 4) {
      tries++;
      await page.evaluate(function (n) { G.debug.lic(n); }, n); await toRun(page);
      await finishAuto(page, 70000);
      var r = await page.evaluate(function () { var r = G.debug.result(); return { pass: r.pass, time: r.time, stars: r.stars, fail: r.fail }; });
      pass = r.pass; t = r.time;
      if (n === 2 && tries === 1) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOTS, 'v03-08-license-result.png') }); }
    }
    res.push({ n: n, pass: pass, tries: tries, time: t && +t.toFixed(1) });
    if (n === 2) ok(await page.evaluate(function () { return G.debug.unlocked('tokyo') && !G.debug.unlocked('newyork'); }), '면허 ①② 통과 → 도쿄 열림 (뉴욕은 아직)');
  }
  report.licenses = res;
  ok(res.every(function (x) { return x.pass; }), '면허 5개 모두 통과 (자동 운전 솜씨 0.7) ' + JSON.stringify(res));
  ok(await page.evaluate(function () { return G.debug.unlocked('newyork'); }), '면허 ③④ 통과 → 뉴욕 열림');
  // 기존 저장(동메달) 사용자는 그대로 열림
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi8_best', JSON.stringify({ seoul: { race: 3 }, tokyo: { race: 3 } })); G.debug.S.best = { seoul: { race: 3 }, tokyo: { race: 3 } }; });   // 새로 고침 때 pagehide 가 메모리 기록을 다시 씀
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
  ok(await page.evaluate(function () { return G.debug.unlocked('tokyo') && G.debug.unlocked('newyork'); }), '옛 저장(동메달)으로 연 도시는 면허 없이도 그대로 열림');
  ok(page.errs.length === 0, '콘솔 에러 0 (면허)' + (page.errs.length ? ': ' + page.errs.slice(0, 3).join(' | ') : ''));
  await page.close();
}

async function daily(ctx, base, tag) {
  console.log('── 오늘의 도시 (' + tag + ')');
  var page = await fresh(ctx, base + '/games/08-city-drift/index.html?devnow=2027-01-01T23:58', { width: 360, height: 640 });
  await clearAll(page);
  await page.evaluate(function () { localStorage.setItem('buggi8_onboard', '1'); G.debug.setOnboarded(); });
  await page.screenshot({ path: path.join(SHOTS, 'v03-09-title-360-daily.png') });
  var over = await page.evaluate(function () { return G.debug.S.buttons.filter(function (b) { return b.x < 0 || b.y < 0 || b.x + b.w > innerWidth + 0.5 || b.y + b.h > innerHeight + 0.5; }).map(function (b) { return b.id; }); });
  ok(over.length === 0, '360×640 첫 화면 단추 잘림 없음' + (over.length ? ' ' + over.join(',') : ''));
  var exp = await page.evaluate(function () { return { date: G.daily.today(), city: G.daily.cityFor(G.daily.today()).id }; });
  // 중간 이탈 = 공식 판 소모
  await page.evaluate(function () { G.debug.daily(); }); await page.waitForTimeout(150);
  var a = await page.evaluate(function () { var d = JSON.parse(localStorage.getItem('buggi8_daily')); return { official: G.debug.S.official, live: d.off && d.off.live, city: G.debug.state().T.city.id, mode: G.debug.state().mode, laps: G.debug.state().laps }; });
  ok(a.official && a.live && a.city === exp.city && a.mode === 'ta' && a.laps === 2, '오늘의 도시 = ' + exp.date + ' ' + exp.city + ' 타임어택 2바퀴 · 첫 판 공식(live) ' + JSON.stringify(a));
  await page.keyboard.press('Escape'); await page.waitForTimeout(80); await page.keyboard.press('KeyQ'); await page.waitForTimeout(100);
  var q = await page.evaluate(function () { return JSON.parse(localStorage.getItem('buggi8_daily')); });
  ok(q.done === true && q.best === 0 && q.off && !q.off.live && q.off.quit, '공식 판 중간에 나감 → 공식 판 소모 (done, 기록 0)');
  await page.evaluate(function () { G.debug.daily(); }); await page.waitForTimeout(100);
  ok(!(await page.evaluate(function () { return G.debug.S.official; })), '두 번째 판 = 연습');
  // 새로: 공식 판 완주 + 자정 넘김 (판 도중 시계가 1/2 00:00 으로) → 1/1 기록
  await page.evaluate(function () { localStorage.removeItem('buggi8_daily'); G.debug.daily(); }); await toRun(page);
  await page.waitForTimeout(1500);
  await page.evaluate(function () { G.daily.setDevNow('2027-01-02T00:00'); });
  var fin = await finishAuto(page, 90000);
  var d = await page.evaluate(function () { var r = G.debug.result(); return { res: { official: r.official, medal: r.medal, big: r.big, time: r.time }, d: JSON.parse(localStorage.getItem('buggi8_daily')), today: G.daily.today() }; });
  ok(fin && d.res.official && d.d.date === '2027-01-01' && d.d.done === true && d.d.best > 0 && d.today === '2027-01-02', '자정 넘김: 1/1 23:58 시작 → 1/2 에 끝나도 1/1 공식 기록 ' + JSON.stringify({ date: d.d.date, best: d.d.best, medal: d.d.medal, big: d.d.big, today: d.today }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS, 'v03-10-daily-result-360.png') });
  var rb = await page.evaluate(function () { return G.debug.S.buttons.filter(function (b) { return b.x < 0 || b.x + b.w > innerWidth + 0.5 || b.y + b.h > innerHeight + 0.5; }).map(function (b) { return b.id; }).concat(G.debug.S.buttons.some(function (b) { return b.id === 'share'; }) ? [] : ['(share 없음)']); });
  ok(rb.length === 0, '360×640 결과 화면: 단추 잘림 없음 · 「📋 공유 글 복사」 있음' + (rb.length ? ' ' + rb.join(',') : ''));
  await page.evaluate(function () { G.debug.press('share'); }); await page.waitForTimeout(200);
  var sh = await page.evaluate(function () { var s = G.debug.lastCopy || ''; var cv = document.createElement('canvas').getContext('2d'); cv.font = '15px system-ui, "Malgun Gothic", sans-serif'; return { text: s, maxW: Math.max.apply(null, s.split('\n').filter(function (l) { return !/^https?:/.test(l); }).map(function (l) { return cv.measureText(l).width; })) }; });
  ok(/오늘의 도시/.test(sh.text) && /⏱ \d:\d\d\.\d\d/.test(sh.text) && /큰 부스트 ×\d/.test(sh.text) && sh.maxW < 335, '공유 글 (도시·기록·메달·큰 부스트) · 한 줄 최대 ' + sh.maxW.toFixed(0) + 'px (<335, 375 화면 잘림 없음)\n' + sh.text);
  report.shareText = sh.text;
  // 날이 바뀐 첫 화면: 새 도시 · 아직 안 함
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  var nd = await page.evaluate(function () { var d = G.daily.today(); return { date: d, city: G.daily.cityFor(d).id, done: JSON.parse(localStorage.getItem('buggi8_daily')).date === d }; });
  ok(nd.date === '2027-01-02' && nd.city !== exp.city && !nd.done, '1/2 첫 화면 = 새 도시(' + nd.city + ') · 오늘 기록 없음');
  ok(page.errs.length === 0, '콘솔 에러 0 (' + tag + ' 360×640)' + (page.errs.length ? ': ' + page.errs.slice(0, 3).join(' | ') : ''));
  report['errorsDaily_' + tag] = page.errs.length;
  await page.close();
}

async function twoTabs(ctx) {
  console.log('── 두 탭 (8번 · 7번)');
  var A = await fresh(ctx, GAME + '?devnow=2027-01-03', { width: 1280, height: 800 });
  await clearAll(A);
  await A.evaluate(function () { localStorage.setItem('buggi8_onboard', '1'); G.debug.setOnboarded(); G.debug.daily(); });
  var B = await fresh(ctx, GAME + '?devnow=2027-01-03', { width: 1280, height: 800 });
  await B.waitForTimeout(300);
  await B.evaluate(function () { G.debug.daily(); }); await B.waitForTimeout(100);
  var bOff = await B.evaluate(function () { return G.debug.S.official; });
  await toRun(A);
  var fin = await finishAuto(A, 90000);
  var ra = await A.evaluate(function () { var r = G.debug.result(); return { official: r.official, d: JSON.parse(localStorage.getItem('buggi8_daily')) }; });
  ok(!bOff && fin && !ra.official && ra.d.best === 0, '8번: 탭 A 공식 판 중 탭 B 가 시작 → A 의 공식 판 소모(연습으로 끝남), B 도 연습 ' + JSON.stringify({ bOfficial: bOff, aOfficial: ra.official, best: ra.d.best }));
  await A.close(); await B.close();
  // 7번
  var P = await fresh(ctx, G7 + '?devnow=2027-01-03', { width: 390, height: 844 });
  await clearAll(P);
  await P.evaluate(function () { G.debug.start(true); });
  var Q = await fresh(ctx, G7 + '?devnow=2027-01-03', { width: 390, height: 844 });
  await Q.waitForTimeout(300);
  await Q.evaluate(function () { G.debug.start(true); }); await Q.waitForTimeout(100);
  var qOff = await Q.evaluate(function () { return G.debug.S.official; });
  // 탭 P 판 끝내기 (길 없이 빨리 감기 → 짐)
  await P.evaluate(function () { var s = G.debug.S.st; for (var i = 0; i < 40 && !s.over; i++) { G.debug.press('go'); G.debug.ff(20); if (s.phase === 'pick') G.debug.pick(0); } });
  await P.waitForTimeout(200);
  var rp = await P.evaluate(function () { var r = G.debug.S.result; return { over: G.debug.S.st.over, official: r && r.official, d: JSON.parse(localStorage.getItem('buggi7_daily')) }; });
  ok(!qOff && rp.over && rp.official === false && rp.d.best === 0 && rp.d.off && rp.d.off.quit, '7번: 탭 A 공식 판 중 탭 B 시작 → live 다시 확인, A 는 연습으로 끝남(공식 미리보기 없음) ' + JSON.stringify({ qOfficial: qOff, aOfficial: rp.official, best: rp.d.best }));
  await Q.close();
  // 7번 일시정지 빈 곳 톡 · 카드 단계 일시정지
  await P.evaluate(function () { G.debug.start(false); }); await P.waitForTimeout(200);
  await P.evaluate(function () { G.debug.press('pause'); }); await P.waitForTimeout(100);
  var sc = await P.evaluate(function () { return G.debug.toScreen(180, 590); });
  await P.mouse.click(sc[0], sc[1]); await P.waitForTimeout(150);
  ok(await P.evaluate(function () { return G.debug.S.menu && G.debug.S.paused; }), '7번: 일시정지 중 빈 곳 톡 → 그대로 일시정지');
  var rsm = await P.evaluate(function () { var b = G.debug.S.buttons.filter(function (x) { return x.id === 'resume'; })[0]; return G.debug.toScreen(b.x + b.w / 2, b.y + b.h / 2); });
  await P.mouse.click(rsm[0], rsm[1]); await P.waitForTimeout(120);
  ok(await P.evaluate(function () { return !G.debug.S.menu && !G.debug.S.paused; }), '7번: 「▶ 계속하기」 로 재개');
  await P.evaluate(function () { var s = G.debug.S.st; s.phase = 'pick'; s.pick = { after: 2, cards: G.debug.K.pickCards(s, 2) }; s.events.push({ type: 'pick', after: 2 }); });
  await P.waitForTimeout(500);
  var pb = await P.evaluate(function () { return G.debug.S.buttons.filter(function (x) { return x.id === 'pause'; }).length; });
  await P.keyboard.press('Escape'); await P.waitForTimeout(120);
  var m1 = await P.evaluate(function () { return G.debug.S.menu; });
  await P.screenshot({ path: path.join(SHOTS, 'v03-11-chalk-pick-pause.png') });
  await P.keyboard.press('Escape'); await P.waitForTimeout(120);
  var m2 = await P.evaluate(function () { return { menu: G.debug.S.menu, phase: G.debug.S.st.phase, pickUi: !!G.debug.S.pickUi }; });
  ok(pb === 1 && m1 && !m2.menu && m2.phase === 'pick' && m2.pickUi, '7번: 카드 단계에도 Ⅱ 단추 · Esc 로 일시정지 열고 닫기 → 카드로 돌아옴 ' + JSON.stringify({ pauseBtn: pb, opened: m1, after: m2 }));
  var v7 = await P.evaluate(function () { return G.CONFIG.version; });
  ok(/^v0\.3\.[1-9]$/.test(v7), '7번 버전 ' + v7 + ' (v0.3.1 이상)');
  ok(P.errs.length === 0, '콘솔 에러 0 (7번)' + (P.errs.length ? ': ' + P.errs.slice(0, 3).join(' | ') : ''));
  await P.close();
}

async function hub(ctx) {
  console.log('── 허브 「오늘의 버기」 8번 칸');
  var sizes = [[375, 667], [360, 640], [1280, 800]];
  for (var i = 0; i < sizes.length; i++) {
    var page = await fresh(ctx, HUB + '?devnow=2027-01-01T23:58', { width: sizes[i][0], height: sizes[i][1] });
    if (i === 0) { await page.evaluate(function () { localStorage.setItem('buggi8_daily', JSON.stringify({ date: '2027-01-01', city: 'seoul', tries: 1, done: true, best: 101.23, medal: 'silver', big: 3, laps: [52.1, 49.13], off: { live: false } })); }); await page.reload({ waitUntil: 'load' }); }
    await page.waitForTimeout(300);
    var c = await page.evaluate(function () {
      var a = document.querySelector('#today a.d8'); if (!a) return null; var r = a.getBoundingClientRect(), nav = document.getElementById('today').getBoundingClientRect();
      var clipped = [].slice.call(document.querySelectorAll('#today a.dly')).filter(function (x) { return x.scrollWidth > x.clientWidth + 1; }).length;
      return { text: a.textContent, done: a.classList.contains('done'), inside: r.left >= nav.left - 0.5 && r.right <= nav.right + 0.5, clipped: clipped, wide: document.documentElement.scrollWidth > innerWidth + 1, copy: window.BUGGI_TODAY && window.BUGGI_TODAY.shareText(window.BUGGI_TODAY.state()) };
    });
    ok(!!c && c.done && /1:41\.23/.test(c.text) && c.inside && c.clipped === 0 && !c.wide, '허브 ' + sizes[i].join('×') + ' 8번 칸 ✓ 기록 · 잘림 없음 ' + JSON.stringify(c && { text: c.text, clipped: c.clipped }));
    if (i === 0) { ok(/🏎️ 1:41\.23 🥈/.test(c.copy), '허브 복사 글에 8번 줄 (' + (c.copy || '').split('\n').filter(function (l) { return /🏎️/.test(l); })[0] + ')'); await page.screenshot({ path: path.join(SHOTS, 'v03-12-hub-today-375.png') }); }
    ok(page.errs.length === 0, '콘솔 에러 0 (허브 ' + sizes[i].join('×') + ')' + (page.errs.length ? ': ' + page.errs.slice(0, 3).join(' | ') : ''));
    await page.close();
  }
}

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  var srv = await pagesServer(), PAGES = 'http://127.0.0.1:' + srv.address().port + '/bwebgame';
  try {
    var ctx = await browser.newContext();
    await keyboard(ctx);
    await touch(browser);
    await licenses(ctx);
    await daily(ctx, FILE, 'file://');
    var ctx2 = await browser.newContext();
    await daily(ctx2, PAGES, 'Pages 경로');
    await twoTabs(await browser.newContext());
    await hub(await browser.newContext());
  } catch (e) { console.log('FAIL 예외 ' + (e && e.stack || e)); fails++; }
  await browser.close(); srv.close();
  report.fails = fails;
  if (JSON_OUT) fs.writeFileSync(path.resolve(ROOT, JSON_OUT), JSON.stringify(report, null, 1));
  console.log(fails ? '실패 ' + fails : '전부 통과');
  process.exit(fails ? 1 : 0);
})();

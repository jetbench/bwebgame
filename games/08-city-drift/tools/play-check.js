/* 8번 실제 화면 확인 (Playwright, 준비는 tools/smoke.js 와 같음: PW_CORE, CHROME).
 * 1920×1080(키보드) · 375×667(터치): 콘솔 에러 0 · 가로 넘침 없음 · 첫 화면(세계 지도) · 잠금(서울 → 도쿄 → 뉴욕) ·
 * 첫 판(1바퀴, 튜토리얼) 끝까지 · 결과 「한 판 더」 1초 안 재시작 · 코인 한 번만 · 자동 운전 20초 평균 프레임 ·
 * v0.2 키보드 손맛: 방향 즉시 · Shift 드리프트 snap · 떼면 바로 펴짐 · 뗀 뒤 ↑ 톡 = 순간 부스트 · X 부스터(v0.3: Ctrl 없음 · X/Z/Space) · 벽 튕김(속도 일부만 잃음).
 * v0.3 새 항목(단계형 부스트·면허·데일리·버그 핫픽스)은 tools/v03-check.js.
 * 진짜 터치(CDP 두 손가락): 끌기 조향 + [드리프트] 꾹 → 드리프트, 떼고 한 번 더 톡 → 순간 부스트, [부스터] 톡, 아래로 쓸기 → 브레이크 · 탭 숨김 자동 일시정지 · 허브 8번 카드.
 * 스크린샷: docs/city-drift-shots/ (도시 선택 · 서울 밤 드리프트 · 부스터 · 레이스 결과 · 버기카 정지 확대 · 도쿄 · 뉴욕 · 모바일).
 * 실행: node games/08-city-drift/tools/play-check.js [--url <게임 주소>] [--shots docs/city-drift-shots] [--json docs/bot/city-drift-play.json] */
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
var URL = arg('--url', 'file:///' + ROOT.replace(/\\/g, '/') + '/games/08-city-drift/index.html');
var HUB = 'file:///' + ROOT.replace(/\\/g, '/') + '/index.html';
var SHOTS = path.resolve(ROOT, arg('--shots', 'docs/city-drift-shots'));
var JSON_OUT = arg('--json', null);
var fails = 0, report = {};
function G_N(a) { return a.length === 6; }   // (v0.4) 6도시
function ok(cond, msg) { console.log((cond ? 'OK   ' : 'FAIL ') + msg); if (!cond) fails++; }
fs.mkdirSync(SHOTS, { recursive: true });

async function fps(page, sec) {
  return page.evaluate(function (sec) {
    return new Promise(function (res) {
      var n = 0, t0 = performance.now(), worst = 0, last = t0, ms = [];
      function f(t) { n++; var d = t - last; last = t; ms.push(d); if (d > worst) worst = d; if (t - t0 < sec * 1000) requestAnimationFrame(f); else { ms.sort(function (a, b) { return a - b; }); res({ fps: n / ((t - t0) / 1000), avgMs: (t - t0) / n, p95Ms: ms[Math.floor(ms.length * 0.95)], worstMs: worst, scale: G.render.scale() }); } }
      requestAnimationFrame(f);
    });
  }, sec);
}
async function waitFor(page, fn, arg2, ms) {
  var t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg2)) return true; await page.waitForTimeout(50); }
  return false;
}
async function shotCar(page, file, w, h) {
  var p = await page.evaluate(function () { return G.debug.carScreen(); });
  var vp = page.viewportSize();
  if (!p) return page.screenshot({ path: file });
  var x = Math.max(0, Math.min(vp.width - w, p[0] - w / 2)), y = Math.max(0, Math.min(vp.height - h, p[1] - h * 0.55));
  return page.screenshot({ path: file, clip: { x: x, y: y, width: w, height: h } });
}

/** 키보드 손맛: 서울 타임어택 첫 직선에서 실제 키 누르기 (Playwright keyboard) */
async function keyFeel(page, rep) {
  await page.evaluate(function () { G.debug.autoOn = false; G.debug.start('seoul', 'ta'); G.debug.skip(); });
  function me() { return page.evaluate(function () { var s = G.debug.state(), m = s.me; return { t: s.t, phase: s.phase, steer: m.steer, a: m.a, slip: m.slip * 57.3, drifting: m.drifting, spd: m.speed, kick: m.kickT, bk: m.boostKind, bt: m.boostT, stock: m.stock, gauge: m.gauge, kicks: s.kicks }; }); }
  await page.waitForTimeout(150);
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2200);
  var m0 = await me();
  ok(m0.spd > 25, '키보드 ↑ 가속 ' + (m0.spd * 3.6).toFixed(0) + 'km/h');
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(90);
  var m1 = await me();
  ok(m1.steer < -0.85, '← 누르고 0.09초 → 조향 ' + m1.steer.toFixed(2) + ' (즉시)');
  await page.keyboard.down('Shift'); await page.waitForTimeout(120);
  var m2 = await me();
  ok(m2.drifting && Math.abs(m2.slip) > 15, 'Shift → 차체 휙 (각 ' + m2.slip.toFixed(0) + '°)');
  await page.waitForTimeout(500);
  var g1 = await page.evaluate(function () { var m = G.debug.state().me; return { stage: m.stage, charge: m.charge }; });
  ok(g1.stage >= 2, '드리프트 0.62초 → 차지 2단 (v0.3 단계형, ' + JSON.stringify(g1) + ')');
  await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp'); await page.keyboard.up('Shift'); await page.waitForTimeout(140);
  var m3 = await me();
  ok(!m3.drifting && Math.abs(m3.slip) < 6, 'Shift 떼면 0.14초 안에 바로 펴짐 (각 ' + m3.slip.toFixed(1) + '°)');
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(80);
  var m4 = await me();
  ok(m4.bk === 'kick' && m4.kicks >= 1, '뗀 뒤 ↑ 다시 톡 → 순간 부스트 ' + JSON.stringify({ bk: m4.bk, kicks: m4.kicks }));
  await page.waitForTimeout(700);
  await page.evaluate(function () { G.debug.state().me.stock = 1; });
  await page.keyboard.press('KeyX'); await page.waitForTimeout(60);
  var m5 = await me();
  ok(m5.bk === 'item' && m5.stock === 0 && m5.bt > 1, 'X → 저장 부스터 사용 (남은 ' + m5.stock + ')');
  // 벽: 옆으로 꺾어 박기 → 멈추지 않음
  await page.waitForTimeout(900);
  await page.keyboard.down('ArrowRight'); 
  var wall = await page.evaluate(function () { return new Promise(function (res) { var s = G.debug.state(), v0 = s.me.speed, n = s.wallHits, t0 = performance.now(); (function f() { if (s.wallHits > n) { setTimeout(function () { res({ v0: v0, v1: s.me.speed, hit: true }); }, 50); return; } if (performance.now() - t0 > 4000) { res({ hit: false, v1: s.me.speed }); return; } v0 = s.me.speed; requestAnimationFrame(f); })(); }); });
  await page.keyboard.up('ArrowRight'); await page.keyboard.up('ArrowUp');
  ok(wall.hit && wall.v1 > wall.v0 * 0.6, '벽에 박아도 튕겨 나가며 속도 일부만 잃음 ' + (wall.hit ? (wall.v0 * 3.6).toFixed(0) + '→' + (wall.v1 * 3.6).toFixed(0) + 'km/h' : '(벽 못 닿음)'));
  rep.keyFeel = { steer90ms: +m1.steer.toFixed(2), snapDeg: +m2.slip.toFixed(1), afterRelease140msDeg: +m3.slip.toFixed(1), kick: m4.bk === 'kick', wall: wall };
}

async function desktop(browser) {
  console.log('── 1920×1080 키보드');
  var ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  var page = await ctx.newPage(), errs = [];
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.evaluate(function () { try { localStorage.clear(); } catch (e) { /* 무시 */ } });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(700);
  ok(await page.evaluate(function () { return !!(window.G && G.debug); }), 'G.debug (로컬 주소)');
  ok(!(await page.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; })), '가로 넘침 없음');
  var lock = await page.evaluate(function () { return G.CITIES.map(function (c) { return G.debug.unlocked(c.id); }); });
  ok(G_N(lock) && lock[0] && lock.slice(1).every(function (x) { return !x; }), '처음엔 서울만 열림 (6도시 ' + JSON.stringify(lock) + ')');
  await page.screenshot({ path: path.join(SHOTS, '01-city-select.png') });
  // 첫 판: Enter → 서울 레이스 1바퀴 (튜토리얼), 키보드로 직접 출발 후 자동 운전
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  var st0 = await page.evaluate(function () { var s = G.debug.state(); return { laps: s.laps, first: s.first, mode: s.mode, city: s.T.city.id, tut: s.tut }; });
  ok(st0.laps === 1 && st0.first && st0.mode === 'race' && st0.city === 'seoul', '첫 판 = 서울 레이스 1바퀴 + 튜토리얼 ' + JSON.stringify(st0));
  await page.evaluate(function () { G.debug.autoOn = true; });
  // 드리프트 순간 (서울 밤)
  var drifted = await waitFor(page, function () { var s = G.debug.state(); return s.me.drifting && Math.abs(s.me.slip) > 0.35; }, null, 15000);
  ok(drifted, '자동 운전 드리프트 들어감');
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOTS, '02-seoul-night-drift.png') });
  var boosted = await waitFor(page, function () { var s = G.debug.state(); return s.me.boostKind === 'item' && s.me.boostT > 1.0; }, null, 20000);
  ok(boosted, '부스터 (저장한 것 쓰기)');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOTS, '03-boost.png') });
  var kicked = await waitFor(page, function () { var s = G.debug.state(); return s.me.boostKind === 'kick' && s.me.boostT > 0.3; }, null, 20000);
  ok(kicked, '순간 부스트 (드리프트 뗀 뒤 가속 톡)');
  await page.waitForTimeout(60);
  await page.screenshot({ path: path.join(SHOTS, '03b-instant-boost.png') });
  var first = await page.evaluate(function () { var s = G.debug.state(); return { fd: s.firstDriftStartT, fb: s.firstBoostT, kicks: s.kicks, kickChances: s.kickChances, tut: s.tut, gaugeFull: s.gaugeFullT }; });
  report.firstRun = first;
  ok(first.fd >= 0 && first.fd <= 5, '첫 드리프트 시작 ' + first.fd.toFixed(1) + '초 (≤5)');
  // 끝까지
  var fin = await waitFor(page, function () { return !!G.debug.result(); }, null, 90000);
  ok(fin, '첫 판 완주 (결과 화면)');
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(SHOTS, '04-race-result.png') });
  var r1 = await page.evaluate(function () { return { res: G.debug.result(), coins: G.debug.coins(), stored: +localStorage.getItem('buggi8_coins') }; });
  report.firstResult = { place: r1.res.place, time: r1.res.time, coins: r1.res.coins };
  await page.waitForTimeout(1500);
  var r2 = await page.evaluate(function () { return { coins: G.debug.coins(), stored: +localStorage.getItem('buggi8_coins') }; });
  ok(r1.res.coins > 0 && r2.coins === r1.coins && r2.stored === r1.coins, '코인 한 번만 지급 (+' + r1.res.coins + ', 모은 ' + r2.coins + ')');
  // 한 판 더 → 1초 안
  var t0 = Date.now();
  await page.keyboard.press('Enter');
  var restarted = await waitFor(page, function () { var s = G.debug.state(); return s && s.phase === 'count' && !G.debug.result(); }, null, 1000);
  var dtR = Date.now() - t0;
  ok(restarted && dtR < 1000, '「한 판 더」 재시작 ' + dtR + 'ms (<1000)');
  // 버기카 정지 (카운트다운 중): 가까운 확인 카메라 + 보통 추적 시점 잘라내기
  await page.evaluate(function () { G.debug.closeup(true); });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOTS, '05-buggi-car-stopped.png') });
  await page.evaluate(function () { G.debug.closeup(false); });
  await page.waitForTimeout(150);
  await shotCar(page, path.join(SHOTS, '05b-buggi-car-stopped-chase.png'), 560, 400);
  var laps2 = await page.evaluate(function () { return G.debug.state().laps; });
  ok(laps2 === 2, '두 번째 판부터 2바퀴 (' + laps2 + ')');
  // 20초 평균 프레임 (자동 운전, 1080p)
  await page.waitForTimeout(3200);
  var f = await fps(page, 20);
  report.fps1080 = f;
  ok(f.fps >= 50, '1920×1080 20초 평균 ' + f.fps.toFixed(1) + 'fps · 평균 ' + f.avgMs.toFixed(1) + 'ms · p95 ' + f.p95Ms.toFixed(1) + 'ms · 배율 ' + f.scale);
  await keyFeel(page, report);
  // 탭 숨김 자동 일시정지
  await page.evaluate(function () { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await page.evaluate(function () { return G.debug.S.paused; }), '탭 숨김 → 자동 일시정지');
  var tp = await page.evaluate(function () { return G.debug.state().t; }); await page.waitForTimeout(500);
  ok(Math.abs((await page.evaluate(function () { return G.debug.state().t; })) - tp) < 1e-6, '일시정지 동안 시간 멈춤');
  await page.screenshot({ path: path.join(SHOTS, '06-pause.png') });
  await page.evaluate(function () { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); G.debug.S.paused = false; });
  // 해금 (서울 동메달 → 도쿄)
  await page.evaluate(function () { G.debug.S.best.seoul = { race: 3 }; });
  ok(await page.evaluate(function () { return G.debug.unlocked('tokyo') && !G.debug.unlocked('newyork'); }), '서울 동메달 → 도쿄 열림 (뉴욕은 아직)');
  // 도쿄 비 · 뉴욕 낮
  await page.evaluate(function () { G.debug.unlockAll(); G.debug.start('tokyo', 'race'); });
  await page.waitForTimeout(3500 + 6000);
  await page.screenshot({ path: path.join(SHOTS, '07-tokyo-rain.png') });
  await page.evaluate(function () { G.debug.start('newyork', 'ta'); });
  await page.waitForTimeout(3500 + 7000);
  await page.screenshot({ path: path.join(SHOTS, '08-newyork-day.png') });
  await page.evaluate(function () { G.debug.start('seoul', 'drift'); });
  await page.waitForTimeout(3500 + 9000);
  await page.screenshot({ path: path.join(SHOTS, '09-seoul-drift-challenge.png') });
  // (v0.4) 새 도시 3개: 부산 노을 · 제주 아침 · 두바이풍 한낮 (기믹 구간 안 찍기)
  var NEW = [['busan', '09b-busan-dusk.png'], ['jeju', '09c-jeju-morning.png'], ['dubai', '09d-dubai-desert.png']];
  for (var ni = 0; ni < NEW.length; ni++) {
    await page.evaluate(function (id) { G.debug.start(id, 'ta'); G.debug.skip(); G.debug.autoOn = true; }, NEW[ni][0]);
    var inz = await waitFor(page, function () { var s = G.debug.state(); return s.me.inGim && s.t > 1; }, null, 30000);
    ok(inz, NEW[ni][0] + ' 기믹 구간 들어감 (' + (await page.evaluate(function () { return G.debug.state().firstGimT.toFixed(1); })) + '초)');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(SHOTS, NEW[ni][1]) });
  }
  await page.evaluate(function () { G.debug.autoOn = false; });
  ok(errs.length === 0, '콘솔 에러 0 (1080p)' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  report.errors1080 = errs.length;
  await ctx.close();
}

async function mobile(browser) {
  console.log('── 375×667 터치');
  var ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  var page = await ctx.newPage(), errs = [];
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.evaluate(function () { try { localStorage.clear(); } catch (e) { /* 무시 */ } });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(700);
  ok(!(await page.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; })), '375px 가로 넘침 없음');
  await page.screenshot({ path: path.join(SHOTS, '10-mobile-city-select.png') });
  // 출발 단추 톡
  var b = await page.evaluate(function () { var b = G.debug.S.buttons.filter(function (x) { return x.id === 'start'; })[0]; return b && [b.x + b.w / 2, b.y + b.h / 2]; });
  await page.touchscreen.tap(b[0], b[1]);
  await page.waitForTimeout(400);
  ok(await page.evaluate(function () { return G.debug.state() && G.debug.state().phase === 'count'; }), '출발 단추 톡 → 카운트다운');
  await page.waitForTimeout(3300);
  // 진짜 터치 끌기
  var cdp = await ctx.newCDPSession(page);
  async function touch(type, x, y) { await cdp.send('Input.dispatchTouchEvent', { type: type, touchPoints: type === 'touchEnd' ? [] : [{ x: x, y: y, id: 1 }] }); }
  await page.waitForTimeout(1500);   // 자동 가속으로 속도
  var spd = await page.evaluate(function () { return G.debug.state().me.speed; });
  ok(spd > 14, '터치: 자동 가속 (' + (spd * 3.6).toFixed(0) + 'km/h)');
  function btn(id) { return page.evaluate(function (id) { var b = G.debug.S.buttons.filter(function (x) { return x.id === id; })[0]; return b && [b.x + b.w / 2, b.y + b.h / 2]; }, id); }
  async function multi(pts, type) { await cdp.send('Input.dispatchTouchEvent', { type: type || 'touchMove', touchPoints: pts }); }
  var dB = await btn('drift'), bB = await btn('boost');
  ok(!!dB && !!bB, '터치 단추 [드리프트]·[부스터] 보임 ' + JSON.stringify({ drift: dB, boost: bB }));
  await touch('touchStart', 140, 420);
  for (var i = 1; i <= 6; i++) { await touch('touchMove', 140 - i * 15, 420); await page.waitForTimeout(16); }
  var steer = await page.evaluate(function () { return G.debug.S.dragSteer; });
  ok(steer < -0.9, '끌기 80px → 조향 ' + steer.toFixed(2));
  await touch('touchMove', 110, 420); await page.waitForTimeout(30);   // 살짝만 (벽에 안 박게)
  // 두 번째 손가락: [드리프트] 꾹
  await multi([{ x: 110, y: 420, id: 1 }, { x: dB[0], y: dB[1], id: 2 }], 'touchStart');
  await page.waitForTimeout(180);
  var dr = await page.evaluate(function () { var s = G.debug.state(); return { drifting: s.me.drifting, slip: +(s.me.slip * 57.3).toFixed(1), steer: +G.debug.S.dragSteer.toFixed(2) }; });
  ok(dr.drifting && Math.abs(dr.slip) > 12 && dr.steer < -0.2, '[드리프트] 꾹 → 드리프트 (끌기 조향 유지) ' + JSON.stringify(dr));
  await page.screenshot({ path: path.join(SHOTS, '11-mobile-drift-button.png') });
  await page.waitForTimeout(120);
  // 떼고 0.1초 뒤 한 번 더 톡 → 순간 부스트
  await multi([{ x: dB[0], y: dB[1], id: 2 }], 'touchEnd');
  await page.waitForTimeout(100);
  await multi([{ x: 110, y: 420, id: 1 }, { x: dB[0], y: dB[1], id: 3 }], 'touchStart');
  await page.waitForTimeout(50);
  await multi([{ x: dB[0], y: dB[1], id: 3 }], 'touchEnd');
  await page.waitForTimeout(40);
  var kk = await page.evaluate(function () { var s = G.debug.state(); return { bk: s.me.boostKind, kicks: s.kicks, bt: s.me.boostT }; });
  ok(kk.kicks >= 1, '[드리프트] 떼고 한 번 더 톡 → 순간 부스트 ' + JSON.stringify(kk));
  // [부스터] 톡
  await page.evaluate(function () { G.debug.state().me.stock = 1; });
  await page.waitForTimeout(600);
  await multi([{ x: 110, y: 420, id: 1 }, { x: bB[0], y: bB[1], id: 4 }], 'touchStart'); await page.waitForTimeout(50);
  await multi([{ x: bB[0], y: bB[1], id: 4 }], 'touchEnd'); await page.waitForTimeout(40);
  var bb = await page.evaluate(function () { var s = G.debug.state(); return { bk: s.me.boostKind, stock: s.me.stock, bt: +s.me.boostT.toFixed(2) }; });
  ok(bb.bk === 'item' && bb.stock === 0, '[부스터] 톡 → 부스터 ' + JSON.stringify(bb));
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOTS, '11b-mobile-boost.png') });
  await touch('touchMove', 140, 420); await page.waitForTimeout(30);
  await touch('touchMove', 143, 480); await page.waitForTimeout(80);
  var br = await page.evaluate(function () { return G.debug.S.drag && G.debug.S.drag.brake; });
  ok(br, '아래로 쓸기 → 브레이크');
  await touch('touchEnd'); await page.waitForTimeout(80);
  ok(!(await page.evaluate(function () { return G.debug.S.drag; })), '손 떼면 끌기 끝');
  // pointercancel
  await touch('touchStart', 187, 420); await touch('touchMove', 280, 420);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await page.waitForTimeout(60);
  ok(!(await page.evaluate(function () { return G.debug.S.drag; })), 'pointercancel → 끌기 끝');
  // 20초 평균 프레임 (375, 자동 운전)
  await page.evaluate(function () { G.debug.autoOn = true; });
  var f = await fps(page, 20);
  report.fps375 = f;
  ok(f.fps >= 50, '375×667 20초 평균 ' + f.fps.toFixed(1) + 'fps · 평균 ' + f.avgMs.toFixed(1) + 'ms · p95 ' + f.p95Ms.toFixed(1) + 'ms · 배율 ' + f.scale);
  await page.screenshot({ path: path.join(SHOTS, '12-mobile-race.png') });
  ok(errs.length === 0, '콘솔 에러 0 (375)' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  report.errors375 = errs.length;
  // 허브 8번 카드
  await page.goto(HUB, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  var card = await page.evaluate(function () { var a = [].slice.call(document.querySelectorAll('a')).filter(function (x) { return /08-city-drift/.test(x.getAttribute('href') || ''); })[0]; if (!a) return null; a.scrollIntoView(); var r = a.getBoundingClientRect(); return { w: r.width, text: a.textContent.slice(0, 40) }; });
  ok(!!card, '허브 8번 카드 ' + (card ? JSON.stringify(card) : ''));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, '13-hub-card.png') });
  await ctx.close();
}

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  try { await desktop(browser); await mobile(browser); } catch (e) { console.log('FAIL 예외 ' + (e && e.stack || e)); fails++; }
  await browser.close();
  report.fails = fails;
  if (JSON_OUT) fs.writeFileSync(path.resolve(ROOT, JSON_OUT), JSON.stringify(report, null, 1));
  console.log(fails ? '실패 ' + fails : '전부 통과');
  process.exit(fails ? 1 : 0);
})();

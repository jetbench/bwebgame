/* 5번 실제 입력 확인 (Playwright, 375×667 터치 + 1280×800 마우스): 콘솔 에러 0 · 가로 넘침 없음 · 진짜 끌기로 조각 놓기 ·
 * 탭 회전 · 힌트 · 완성 공개 · 도감 · 오늘의 그림 공유 글 · 이어하기. 스크린샷 3장(퍼즐 중·완성 공개·도감).
 * 실행: node games/05-block-jigsaw/tools/play-check.js [--url <게임 주소>] [--shots docs/jigsaw-shots]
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
var URL = arg('--url', 'file:///' + ROOT.replace(/\\/g, '/') + '/games/05-block-jigsaw/index.html');
var SHOTS = arg('--shots', null);
var fails = 0;
function ok(cond, msg) { console.log((cond ? 'OK   ' : 'FAIL ') + msg); if (!cond) fails++; }

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  var ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  var page = await ctx.newPage(), errs = [];
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.evaluate(function () { try { localStorage.clear(); } catch (e) { /* 무시 */ } });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(600);
  var hasDebug = await page.evaluate(function () { return !!(window.G && G.debug); });
  ok(hasDebug, 'G.debug (로컬 주소)');
  if (!hasDebug) { await browser.close(); process.exit(1); }
  var over = await page.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; });
  ok(!over, '375px 가로 넘침 없음');
  if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot({ path: path.resolve(ROOT, SHOTS, '0-title.png') }); }

  // 논리 좌표 → 화면 좌표
  async function toScreen(x, y) { return page.evaluate(function (a) { var s = Math.min(innerWidth / 360, innerHeight / 640), ox = (innerWidth - 360 * s) / 2, oy = (innerHeight - 640 * s) / 2; return [ox + a[0] * s, oy + a[1] * s]; }, [x, y]); }
  async function tap(x, y) { var p = await toScreen(x, y); await page.touchscreen.tap(p[0], p[1]); await page.waitForTimeout(80); }
  // 첫 화면 「시작!」 → 쉬움 첫 판 (반짝 별)
  var startBtn = await page.evaluate(function () { var b = G.S.buttons.filter(function (b) { return b.id === 'start'; })[0]; return b && [b.x + b.w / 2, b.y + b.h / 2]; });
  await tap(startBtn[0], startBtn[1]);
  await page.waitForTimeout(200);
  var st = await page.evaluate(function () { return { screen: G.S.screen, pid: G.S.run && G.S.run.pid, n: G.S.run && G.S.run.place.length }; });
  ok(st.screen === 'play' && st.pid === 0, '시작! → 쉬움 첫 판 (pid 0, 조각 ' + st.n + ')');

  // 진짜 끌기: 트레이 첫 조각을 해답 방향으로 돌리고(탭) 해답 자리로 끌어 놓기 — 마우스 이벤트 대신 CDP 터치를 흉내 내는 pointer 이벤트
  async function dragPiece(i) {
    var info = await page.evaluate(function (i) {
      var S = G.S, K = G.core, run = S.run, list = G.debug.trayList(), k = list.indexOf(i), pz = K.puzzle(run);
      S.trayPage = Math.floor(k / 10);
      var r = G.debug.slotRect(k % 10), L = G.debug.layout();
      return { slot: [r.x + r.w / 2, r.y + r.h / 2], rot: run.rot[i], sol: pz.pieces[i].sol, cells: pz.pieces[i].cells, L: L };
    }, i);
    for (var t = 0; t < (4 - info.rot) % 4; t++) await tap(info.slot[0], info.slot[1]);
    var rotNow = await page.evaluate(function (i) { return G.S.run.rot[i]; }, i);
    // 끄는 지점: 조각 가운데 (트레이에서 집으면 가운데를 잡음) → 놓을 자리 가운데 + 손가락 띄움 높이
    var bw = 0, bh = 0; info.cells.forEach(function (c) { bw = Math.max(bw, c[0] + 1); bh = Math.max(bh, c[1] + 1); });
    var tx = info.L.x + (info.sol[0] + bw / 2) * info.L.cs, ty = info.L.y + (info.sol[1] + bh / 2) * info.L.cs + 56;
    var a = await toScreen(info.slot[0], info.slot[1]), b = await toScreen(tx, ty);
    await page.evaluate(function (q) {
      var cv = document.getElementById('game');
      function ev(type, x, y) { cv.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', bubbles: true, cancelable: true, isPrimary: true })); }
      ev('pointerdown', q.a[0], q.a[1]);
      return new Promise(function (res) {
        var k = 0, steps = 12;
        (function step() {
          k++; var x = q.a[0] + (q.b[0] - q.a[0]) * k / steps, y = q.a[1] + (q.b[1] - q.a[1]) * k / steps;
          ev('pointermove', x, y);
          if (k < steps) requestAnimationFrame(step); else setTimeout(function () { ev('pointerup', q.b[0], q.b[1]); res(); }, 160);
        })();
      });
    }, { a: a, b: b });
    await page.waitForTimeout(120);
    return { rot: rotNow, placed: await page.evaluate(function (i) { return !!G.S.run.place[i] && G.core.atSolution(G.S.run, i); }, i) };
  }
  var d0 = await dragPiece(0);
  ok(d0.rot === 0, '탭 회전으로 해답 방향 맞춤');
  ok(d0.placed, '진짜 끌기로 조각 1개를 해답 자리에 놓음');
  var d1 = await dragPiece(1);
  ok(d1.placed, '진짜 끌기로 조각 2개째');
  // 놓은 조각을 다시 집어 트레이로
  var back = await page.evaluate(function () {
    var S = G.S, run = S.run, L = G.debug.layout(), pl = run.place[1], c = G.core.rot(G.core.puzzle(run).pieces[1].cells, pl.r)[0];
    return [L.x + (pl.x + c[0] + 0.5) * L.cs, L.y + (pl.y + c[1] + 0.5) * L.cs];
  });
  var a = await toScreen(back[0], back[1]), b = await toScreen(180, 500);
  await page.evaluate(function (q) {
    var cv = document.getElementById('game');
    function ev(type, x, y) { cv.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 8, pointerType: 'touch', bubbles: true, cancelable: true, isPrimary: true })); }
    ev('pointerdown', q.a[0], q.a[1]); ev('pointermove', q.a[0], q.a[1] + 20); ev('pointermove', q.b[0], q.b[1]); ev('pointerup', q.b[0], q.b[1]);
  }, { a: a, b: b });
  await page.waitForTimeout(100);
  ok(await page.evaluate(function () { return !G.S.run.place[1]; }), '놓은 조각을 다시 집어 트레이로 돌려놓기');
  // 겹침 불가: 조각 1 을 조각 0 자리에 놓기 시도
  ok(await page.evaluate(function () {
    var K = G.core, run = G.S.run, p0 = run.place[0], c0 = K.rot(K.puzzle(run).pieces[0].cells, p0.r)[0], ax = p0.x + c0[0], ay = p0.y + c0[1], bad = 0, tried = 0;
    for (var r = 0; r < 4; r++) K.rot(K.puzzle(run).pieces[1].cells, r).forEach(function (c) { tried++; if (K.canPlace(run, 1, r, ax - c[0], ay - c[1])) bad++; });
    return tried > 0 && bad === 0 && !K.canPlace(run, 1, 0, -1, 0) && !K.canPlace(run, 1, 0, 50, 50);
  }), '겹침·틀 밖 놓기 불가 (조각 0 칸을 덮는 모든 자리·방향)');
  // 힌트
  await page.evaluate(function () { G.debug.useHint(); });
  ok(await page.evaluate(function () { return G.S.run.hintUsed && G.S.hint && G.S.hint.i >= 0; }), '힌트 1회 (조각 자리 깜빡)');
  await page.waitForTimeout(300);
  if (SHOTS) await page.screenshot({ path: path.resolve(ROOT, SHOTS, '1-puzzle.png') });
  // 이어하기: 새로고침 후 같은 판
  var before = await page.evaluate(function () { return JSON.stringify(G.S.run.place); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(400);
  var saved = await page.evaluate(function () { return G.S.saved && JSON.stringify(G.S.saved.place); });
  ok(saved === before, '새로고침 → 이어하기 같은 판');
  await page.evaluate(function () { G.debug.press('continue'); });
  // 나머지 해답대로 → 완성 공개
  await page.evaluate(function () { G.debug.solve(); });
  await page.waitForTimeout(1500);
  ok(await page.evaluate(function () { return G.S.run.done && !!G.S.result; }), '완성 → 공개');
  await page.waitForTimeout(1300);
  if (SHOTS) await page.screenshot({ path: path.resolve(ROOT, SHOTS, '2-reveal.png') });
  var res = await page.evaluate(function () { return { stars: G.S.result.stars, dex: G.S.dex[0], card: G.S.result.firstCard, saved: G.S.saved }; });
  ok(res.dex && res.card, '도감 카드 1장 (반짝 별)');
  ok(res.stars[0] && !res.stars[1], '별: 완성 ✓ · 힌트 썼으니 힌트 없이 ✗');
  ok(!res.saved, '끝난 판은 이어하기에서 지움');
  // 도감 화면
  await page.evaluate(function () { G.debug.startPic(4); G.debug.solve(); });
  await page.waitForTimeout(200);
  await page.evaluate(function () { G.debug.startPic(8); G.debug.solve(); G.S.screen = 'dex'; });
  await page.waitForTimeout(400);
  if (SHOTS) await page.screenshot({ path: path.resolve(ROOT, SHOTS, '3-dex.png') });
  ok(await page.evaluate(function () { return G.S.dex.filter(Boolean).length === 3; }), '도감 3/12');
  // 오늘의 그림 + 공유 글
  await page.evaluate(function () { G.shareNoNative = true; G.S.screen = 'title'; G.debug.startDaily(); G.debug.solve(); });
  await page.waitForTimeout(200);
  var txt = await page.evaluate(function () { var r = G.S.run, rec = G.storage.getDaily(r.daily); return { done: rec.done, text: G.share.text(rec, r.daily) }; });
  ok(txt.done && /오늘의 그림/.test(txt.text) && /⭐/.test(txt.text), '오늘의 그림 기록 + 공유 글');
  console.log('     ' + txt.text.split('\n').join('\n     '));
  // 그림 고르기 화면 잘림 (375px)
  await page.evaluate(function () { G.S.screen = 'select'; });
  await page.waitForTimeout(200);
  if (SHOTS) await page.screenshot({ path: path.resolve(ROOT, SHOTS, '4-select.png') });
  var maxY = await page.evaluate(function () { return Math.max.apply(null, G.S.buttons.map(function (b) { return b.y + b.h; })); });
  ok(maxY <= 640, '그림 고르기 버튼이 화면 안 (맨 아래 ' + Math.round(maxY) + ' ≤ 640)');
  // fps
  var fps = await page.evaluate(function () { return new Promise(function (r) { var f0 = G.debug.frames, t0 = performance.now(); setTimeout(function () { r((G.debug.frames - f0) / ((performance.now() - t0) / 1000)); }, 1000); }); });
  ok(fps > 50, '프레임 ' + fps.toFixed(0) + 'fps (헤드리스)');
  ok(errs.length === 0, '콘솔 에러 ' + errs.length + (errs.length ? ': ' + errs.join(' | ') : ''));

  // PC 마우스: 1280×800 에서 마우스로 끌어 놓기
  var ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  var p2 = await ctx2.newPage(), errs2 = [];
  p2.on('pageerror', function (e) { errs2.push(e.message); }); p2.on('console', function (m) { if (m.type() === 'error') errs2.push(m.text()); });
  await p2.goto(URL, { waitUntil: 'load' }); await p2.evaluate(function () { localStorage.clear(); G.debug.startPic(0, 1000); });
  await p2.waitForTimeout(200);
  var m = await p2.evaluate(function () {
    var S = G.S, K = G.core, run = S.run, pz = K.puzzle(run), i = G.debug.trayList()[0], k = 0, r = G.debug.slotRect(k), L = G.debug.layout();
    run.rot[i] = 0;
    var cs = pz.pieces[i].cells, bw = 0, bh = 0; cs.forEach(function (c) { bw = Math.max(bw, c[0] + 1); bh = Math.max(bh, c[1] + 1); });
    var s = Math.min(innerWidth / 360, innerHeight / 640), ox = (innerWidth - 360 * s) / 2, oy = (innerHeight - 640 * s) / 2;
    function sc(x, y) { return [ox + x * s, oy + y * s]; }
    return { i: i, a: sc(r.x + r.w / 2, r.y + r.h / 2), b: sc(L.x + (pz.pieces[i].sol[0] + bw / 2) * L.cs, L.y + (pz.pieces[i].sol[1] + bh / 2) * L.cs) };
  });
  await p2.mouse.move(m.a[0], m.a[1]); await p2.mouse.down(); await p2.mouse.move(m.b[0], m.b[1], { steps: 10 }); await p2.mouse.up();
  await p2.waitForTimeout(100);
  ok(await p2.evaluate(function (i) { return G.core.atSolution(G.S.run, i); }, m.i), 'PC 마우스 끌어 놓기 (띄움 없음)');
  ok(errs2.length === 0, 'PC 콘솔 에러 ' + errs2.length);
  await browser.close();
  console.log(fails ? fails + '개 실패' : '모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

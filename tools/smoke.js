/* 스모크: 375×667 헤드리스 Chromium 으로 허브 + 게임들을 file:// 로 열어 콘솔 에러 0 확인 (회의 #12).
 * 실행: node tools/smoke.js [--url https://jetbench.github.io/bwebgame/] [--shots docs/sprint12-shots]
 * 준비: playwright-core (npm i playwright-core, 아무 폴더나 → PW_CORE=그 폴더/node_modules/playwright-core) +
 *       Chromium (CHROME=실행 파일 경로, 없으면 %LOCALAPPDATA%/ms-playwright/chromium-NNNN/chrome-win64/chrome.exe 를 찾음).
 * 회귀 체크리스트는 docs/regression-checklist.md. */
'use strict';
var path = require('path'), fs = require('fs');
function loadPw() {
  var tries = [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean);
  for (var i = 0; i < tries.length; i++) { try { return require(tries[i]); } catch (e) { /* 다음 */ } }
  console.error('playwright-core 를 못 찾음: PW_CORE=.../node_modules/playwright-core 로 알려 주세요'); process.exit(2);
}
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try {
    var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse();
    for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; }
  } catch (e) { /* 없음 */ }
  return undefined;   // playwright 기본값
}
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var ROOT = path.resolve(__dirname, '..');
var BASE = arg('--url', 'file:///' + ROOT.replace(/\\/g, '/') + '/');
var SHOTS = arg('--shots', null);
var PAGES = [
  ['hub', 'index.html'],
  ['01-sky-raid', 'games/01-sky-raid/index.html'],
  ['02-block-raid', 'games/02-block-raid/index.html'],
  ['03-buggi-dig', 'games/03-buggi-dig/index.html'],
  ['04-star-voyage', 'games/04-star-voyage/index.html'],
  ['05-block-jigsaw', 'games/05-block-jigsaw/index.html'],
  ['06-buggi-quest', 'games/06-buggi-quest/index.html'],
  ['07-buggi-chalk', 'games/07-buggi-chalk/index.html'],
  ['08-city-drift', 'games/08-city-drift/index.html'],
  ['09-daily-english', 'games/09-daily-english/index.html']
];
(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  var ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  var fail = 0;
  for (var i = 0; i < PAGES.length; i++) {
    var name = PAGES[i][0], url = BASE + PAGES[i][1], errs = [];
    var page = await ctx.newPage();
    page.on('console', function (m) { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
    var res = await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    var status = res ? res.status() : 0;   // file:// 는 0
    var overflow = await page.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; });
    if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot({ path: path.resolve(ROOT, SHOTS, 'smoke-' + name + '.png') }); }
    var ok = errs.length === 0 && !overflow && (status === 0 || status === 200);
    if (!ok) fail++;
    console.log((ok ? 'OK   ' : 'FAIL ') + name.padEnd(16) + ' status=' + status + ' consoleErrors=' + errs.length + (overflow ? ' 가로넘침' : ''));
    errs.forEach(function (e) { console.log('     ' + e); });
    await page.close();
  }
  await browser.close();
  console.log(fail ? fail + '개 실패' : '모두 통과 (콘솔 에러 0)');
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

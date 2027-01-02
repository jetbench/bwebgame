/* 스프린트 #25 확인 — 8번 v0.4.1 + 9번 v0.1.1 (10번 v0.2 항목은 2027-01-03 게임 종료로 뺌)
 * 실행: node tools/sprint25-check.js [--only g8,g9] [--shots docs/sprint25-shots]
 * 준비: tools/check-all.js 와 같음 (PW_CORE=.../node_modules/playwright-core, 크롬은 %LOCALAPPDATA%/ms-playwright 자동) */
'use strict';
var path = require('path'), fs = require('fs'), cp = require('child_process');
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
var ONLY = arg('--only') ? arg('--only').split(',') : null;
var SHOTS = arg('--shots') ? path.resolve(ROOT, arg('--shots')) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
var DRIFT = BASE + 'games/08-city-drift/index.html';

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function open(url, vw, vh, init, opt) {
    opt = opt || {};
    var ctx = await browser.newContext({ viewport: { width: vw || 375, height: vh || 667 }, deviceScaleFactor: opt.dpr || 2, hasTouch: opt.touch !== false, isMobile: opt.touch !== false });
    if (init) await ctx.addInitScript(init);
    var p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); });
    p.on('pageerror', function (e) { p.errs.push(e.message); });
    p.on('dialog', function (dd) { dd.dismiss().catch(function () {}); });
    await p.goto(url); await p.waitForTimeout(opt.wait || 700);
    return p;
  }
  async function shot(p, name) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); }
  async function waitFor(p, fn, a, ms) { try { await p.waitForFunction(fn, a, { timeout: ms, polling: 100 }); return true; } catch (e) { return false; } }
  /** 저장을 주어진 값으로 (세션마다 한 번) */
  function seed(tag, saves) {
    return new Function('try { if (!sessionStorage.getItem("' + tag + '")) { localStorage.clear(); var o = ' + JSON.stringify(saves || {}) + '; for (var k in o) localStorage.setItem(k, typeof o[k] === "string" ? o[k] : JSON.stringify(o[k])); sessionStorage.setItem("' + tag + '", "1"); } } catch (e) { /* 무시 */ }');
  }

  // ───────── 8번 v0.4.1 ─────────
  if (want('g8')) {
    var p8 = await open(DRIFT + '?devnow=2027-01-03T10:00', 375, 667, seed('j', { buggi8_onboard: '1' }), { wait: 900 });
    var d0 = await p8.evaluate(function () { var D = G.debug, out = { city: G.daily.cityFor('2027-01-03').id, jan2: G.daily.cityFor('2027-01-02').id, week: [] }; for (var k = 3; k <= 9; k++) out.week.push(G.daily.cityFor('2027-01-0' + k).id); out.lockTokyo = D.unlocked('tokyo'); out.stamps = D.stampCount(); D.daily(); D.skip(); D.autoOn = true; return out; });
    check('g8 2027-01-03 오늘의 도시 = 도쿄 (1/2 서울 다음 · 부산은 1/8) · 첫 주 이틀 연속 없음', d0.city === 'tokyo' && d0.jan2 === 'seoul' && d0.week[5] === 'busan' && d0.week.every(function (c, i) { return i === 0 || c !== d0.week[i - 1]; }), d0.week.join(','));
    var fin = await waitFor(p8, function () { return !!G.debug.result(); }, null, 180000);
    var d1 = await p8.evaluate(function () { var D = G.debug, r = D.result(); return { fin: !!r, kind: r && r.kind, medal: r && r.medal, official: r && r.official, best: JSON.parse(localStorage.getItem('buggi8_best') || '{}'), pass: JSON.parse(localStorage.getItem('buggi8_passport') || '{}'), daily: JSON.parse(localStorage.getItem('buggi8_daily') || '{}'), lockTokyo: D.unlocked('tokyo'), stamps: D.stampCount(), unlock: r && r.unlock, stamp: r && r.stamp }; });
    check('g8 새 저장 · 오늘의 도시(도쿄) 공식 판 끝 → 데일리 기록만 (도시 기록·해금·여권 도장 없음)', fin && d1.official && d1.daily.done && d1.daily.best > 0 && !Object.keys(d1.best.tokyo || {}).length && !d1.pass.tokyo && d1.lockTokyo === false && d1.stamps === 0 && !d1.stamp && (!d1.unlock || !d1.unlock.length), JSON.stringify({ medal: d1.medal, best: d1.best, pass: d1.pass, lock: d1.lockTokyo, dd: d1.daily.best }));
    await shot(p8, 'g8-daily-tokyo-result-375');
    check('g8 콘솔 에러 0', p8.errs.length === 0, p8.errs.join(' | '));
    await p8.ctx.close();
    // 이미 딴 해금·도장은 그대로
    var pk8 = await open(DRIFT + '?devnow=2027-01-03T10:00', 375, 667, seed('k', { buggi8_onboard: '1', buggi8_best: { seoul: { race: 2 }, tokyo: { ta: 50 } }, buggi8_passport: { seoul: '2027-01-01', tokyo: '2027-01-02' } }), { wait: 900 });
    var kp = await pk8.evaluate(function () { var D = G.debug; return { tokyo: D.unlocked('tokyo'), n: D.stampCount(), best: JSON.parse(localStorage.getItem('buggi8_best')) }; });
    check('g8 이미 딴 해금·도장 그대로 (도쿄 열림 · 🛂 2)', kp.tokyo && kp.n === 2 && kp.best.tokyo.ta === 50, JSON.stringify(kp));
    await pk8.ctx.close();
    var src = fs.readFileSync(path.join(ROOT, 'games/08-city-drift/js/core.js'), 'utf8');
    check('g8 (하) 바람 긁힘: 바람이 그 벽 쪽으로 밀 때만 · 주석 ±45% = config gust 0.45', /windK > 0\.3 && \(c\.wx \* nr\.nx \+ c\.wy \* nr\.ny\) \* sg > 0/.test(src) && /±45%/.test(src) && !/±35%/.test(src));
  }

  // ───────── 9번 v0.1.1 ─────────
  if (want('g9')) {
    var u = cp.spawnSync(process.execPath, [path.join(ROOT, 'games/09-daily-english/tools/unit-test.js')], { encoding: 'utf8' });
    check('g9 단위 시험 (KST 날짜 · 장면 순환 발표일 고정 · 장면 추가해도 불변)', u.status === 0 && /KST 00:00:00/.test(u.stdout) && /끝에 붙여도/.test(u.stdout), (u.stdout.split('\n').filter(function (l) { return /통과|FAIL/.test(l); }).join(' ')));
    var p9 = await open(BASE + 'games/09-daily-english/index.html', 375, 667, null, { wait: 900 });
    var g9 = await p9.evaluate(function () {
      var src = String(G.rec.start);   // 이전 인식기 = _stale → 늦은 콜백 무시 (speech.js 가 SR 을 처음에 잡아 두어 가짜 인식기로 바꿔 끼우기 어려움 → 코드로 확인)
      return { stale: /_stale = true/.test(src) && /if \(r\._stale\) return;/.test(src), today: G.core.dateKey(new Date(Date.UTC(2027, 0, 1, 15, 0))) };
    });
    check('g9 마이크 두 번: 이전 인식기(_stale)의 onresult/onerror/onend 무시 · 날짜 KST', g9.stale && g9.today === '2027-01-02', JSON.stringify(g9));
    check('g9 콘솔 에러 0', p9.errs.length === 0, p9.errs.join(' | '));
    await p9.ctx.close();
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log((bad.length ? '실패 ' + bad.length + ' / ' : '모두 통과 ') + (results.length - bad.length) + '/' + results.length);
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

/** 줄 팝: popRun 의 시작 음(k0) ≥ 0 */
function G_popOk(ch) { return ch.runs.every(function (r) { return r[1] >= 0; }); }

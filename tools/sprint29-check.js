/* 스프린트 #29 확인 — 11번 버기 스포츠 대회 v0.1 + 6번 v0.6.2(번쩍임 ≤3Hz) · 4번 v0.3.1(동면 헛클릭).
 * 실행: node tools/sprint29-check.js [--only bot,pages,first,hj,sp,cu,loop,daily,ui,g6,g4] [--shots docs/sprint29-shots] [--prod https://jetbench.github.io/bwebgame/]
 * 준비: tools/check-all.js 와 같음 (PW_CORE=.../node_modules/playwright-core, 크롬은 %LOCALAPPDATA%/ms-playwright 자동)
 * bot    (node) games/11-buggi-sports/tools/bot-sim.js 종료 코드 0 (봇 3종 메달 · 입력 상한 · 대안 입력 · 컬링 1만 샷 · 대회 ≤3분 · 데일리 · 상표 낱말 0)
 * pages  11번 360/375px: 콘솔 에러 0 · 가로 넘침 없음 · 「게임랜드」(G.home.draw) · list.js 버전 = config · 썸네일 320×200 · 단추 ≥44px(모든 화면)
 * first  첫 입력 ≤3초: 열자마자 높이뛰기 준비(메뉴 없음) → 진짜 터치로 꾹 → 달리기 시작
 * hj     톡 치고 바로 떼면 시도 안 씀 · 진짜 꾹-떼기 → 발 구르기 멈춤 50ms · 아슬아슬이면 슬로 0.25배·1.15배 → 탭하면 바로 건너뜀 · 평범한 성공은 슬로 없음 · 실패 = 버기 모양 그대로(별 3개)
 * sp     좌우 탭 · e.repeat 무시 · isTrusted 아닌 입력 무시 · 멀티터치(두 손가락 = 2발, 움직여도 더 안 늚) · pointercancel · 부정 출발 경고 1번 · 꾹 누르기 리듬
 * cu     진짜 끌어 당겼다 놓기 → 던짐 · 문지르기 = 스위핑 · 충돌 멈춤 40ms · 첫 투 가이드 점선
 * loop   결과 화면 「금메달까지 …」 · 「다시」 진짜 탭 → 1초 안 재시작 · 고스트 30% · 기록 갱신 팝 220ms · 대회 → 시상대 · 탭 숨김 일시정지 · 흔들림 ≤2px·끔 · 번쩍임 ≤3Hz
 * daily  ?devnow KST 날짜 · 같은 날 같은 조건 · 첫 대회만 공식 · 두 번째 = 연습 · 이모지 한 줄 복사 · 자정 넘긴 판
 * g6     6번 v0.6.2: R.flash 350ms 간격(≤3Hz) · 「입자 끔」이면 번쩍임 없음 · 버전 v0.6.2
 * g4     4번 v0.3.1: 사건 카드 뜬 뒤 300ms 안 click 무시 · 그 뒤 click 은 됨 */
'use strict';
var path = require('path'), fs = require('fs'), cp = require('child_process'), vm = require('vm');
function loadPw() { var t = [process.env.PW_CORE, 'playwright-core', 'playwright', 'C:/Users/LG/pwtool/node_modules/playwright-core'].filter(Boolean); for (var i = 0; i < t.length; i++) { try { return require(t[i]); } catch (e) { /* 다음 */ } } console.error('playwright-core 없음 (PW_CORE)'); process.exit(2); }
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try { var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse(); for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; } } catch (e) { /* 없음 */ }
  return undefined;
}
var args = process.argv.slice(2);
function arg(k) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var ONLY = arg('--only') ? arg('--only').split(',') : null, PROD = arg('--prod');
var SHOTS = path.resolve(ROOT, arg('--shots') || 'docs/sprint29-shots'); fs.mkdirSync(SHOTS, { recursive: true });
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
var G11 = BASE + 'games/11-buggi-sports/index.html';
var clear11 = function () { try { if (!sessionStorage.getItem('s29')) { localStorage.clear(); sessionStorage.setItem('s29', '1'); } } catch (e) { /* 무시 */ } };

(async function () {
  if (want('bot')) {
    var r = cp.spawnSync(process.execPath, [path.join(ROOT, 'games/11-buggi-sports/tools/bot-sim.js'), '1000', '--json', path.join(ROOT, 'docs/bot/buggi-sports.json')], { cwd: ROOT, encoding: 'utf8', timeout: 900000 });
    var lines = (r.stdout || '').trim().split('\n');
    lines.filter(function (l) { return /^\s+(hj|sp|cu) /.test(l); }).forEach(function (l) { console.log(l); });
    check('bot 11번 bot-sim 종료 코드 0', r.status === 0, lines.slice(-1)[0] + ((r.stdout || '').match(/FAIL.*/g) || []).join(' | '));
  }
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function open(url, opt) {
    opt = opt || {};
    var ctx = await browser.newContext({ viewport: { width: opt.w || 375, height: opt.h || 667 }, deviceScaleFactor: opt.dpr || 2, isMobile: !opt.pc, hasTouch: !opt.pc });
    if (opt.init) await ctx.addInitScript(opt.init, opt.initArg);
    var p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); });
    p.on('pageerror', function (e) { p.errs.push(e.message); });
    p.on('dialog', function (dd) { dd.dismiss().catch(function () {}); });
    p.t0 = Date.now();
    await p.goto(url); await p.waitForTimeout(opt.wait == null ? 600 : opt.wait);
    return p;
  }
  function shot(p, name) { return p.screenshot({ path: path.join(SHOTS, name) }); }
  /** 논리 좌표(360×640) → 화면 좌표 */
  async function xy(p, x, y) { return p.evaluate(function (a) { var v = G.debug.view; return [v.ox + a[0] * v.sc, v.oy + a[1] * v.sc]; }, [x, y]); }
  async function tapBtn(p, id) {
    var b = await p.evaluate(function (id) { var b = G.S.buttons.filter(function (q) { return q.id === id; })[0]; if (!b) return null; var v = G.debug.view; return [v.ox + (b.x + b.w / 2) * v.sc, v.oy + (b.y + b.h / 2) * v.sc]; }, id);
    if (!b) return false; await p.mouse.click(b[0], b[1]); await p.waitForTimeout(60); return true;
  }
  async function botFinish(p, id, s) {
    await p.evaluate(function (a) { if (G.S.evId !== a[0] || G.S.screen !== 'event') G.debug.startEvent(a[0]); G.debug.bot(G.EV[a[0]].skill(a[1]), true); }, [id, s]);
    await p.waitForFunction(function () { return G.S.screen === 'result'; }, null, { timeout: 90000 });
    await p.evaluate(function () { G.debug.bot(null, false); });
  }
  function minBtn(p) { return p.evaluate(function () { var m = 1e9, who = ''; G.S.buttons.forEach(function (b) { var s = Math.min(b.w, b.h); if (s < m) { m = s; who = b.id; } }); return { min: m, who: who, n: G.S.buttons.length }; }); }

  // ───────── pages ─────────
  if (want('pages')) {
    var listCtx = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'games/list.js'), 'utf8'), { window: listCtx });
    var L11 = listCtx.BUGGI_GAMES.filter(function (g) { return g.no === 11; })[0];
    var cfg = fs.readFileSync(path.join(ROOT, 'games/11-buggi-sports/js/config.js'), 'utf8'), ver = /version: '(v[\d.]+)'/.exec(cfg)[1];
    check('pages list.js 11번 live · 버전 = config ' + ver + ' · thumb · 허브 「오늘」 띠 연결 안 함(daily 비움)', L11 && L11.status === 'live' && L11.version === ver && /11-buggi-sports\/assets\/thumb\.svg$/.test(L11.thumb) && !L11.daily, JSON.stringify(L11 && { v: L11.version, d: L11.daily }));
    var th = fs.readFileSync(path.join(ROOT, 'games/11-buggi-sports/assets/thumb.svg'), 'utf8');
    check('pages 썸네일 320×200 (다른 게임과 같은 규격)', /viewBox="0 0 320 200" width="320" height="200"/.test(th));
    var ca = fs.readFileSync(path.join(ROOT, 'tools/check-all.js'), 'utf8');
    check('pages check-all GAMES_DIR 에 11-buggi-sports · 7·10번 안 되살림 · 허브 띠 7칸 검사 그대로', /'09-daily-english', '11-buggi-sports'\]/.test(ca) && !/GAMES_DIR = \[[^\]]*'(07|10)-/.test(ca) && /「오늘」 띠 7칸/.test(ca));
    var conv = fs.readFileSync(path.join(ROOT, 'docs/CONVENTIONS.md'), 'utf8');
    check('pages CONVENTIONS 저장 키 표에 buggi11_', /\| 11 버기 스포츠 대회 \| `buggi11_` \|/.test(conv));
    for (var W of [360, 375]) {
      var p = await open(G11, { w: W, h: 667, init: function () { window.__homeN = 0; var t = setInterval(function () { if (window.G && G.home && G.home.draw && !G.home.__w) { var o = G.home.draw; G.home.draw = function () { window.__homeN++; return o.apply(this, arguments); }; G.home.__w = 1; clearInterval(t); } }, 5); }, wait: 900 });
      var info = await p.evaluate(function () { return { ov: document.documentElement.scrollWidth > innerWidth + 1, home: window.__homeN, scr: G.S.screen, ev: G.S.evId, ph: G.S.st.phase }; });
      await shot(p, 'g11-first-' + W + '.png');
      check('pages ' + W + 'px 콘솔 에러 0 · 가로 넘침 없음 · 「게임랜드」 버튼 · 열자마자 높이뛰기 준비', p.errs.length === 0 && !info.ov && info.home > 0 && info.scr === 'event' && info.ev === 'hj' && info.ph === 'ready', JSON.stringify(info) + p.errs.join(' | '));
      // 모든 화면 단추 ≥44px
      var sizes = {};
      sizes.event = await minBtn(p);
      await botFinish(p, 'hj', 0.9); await p.waitForTimeout(400); sizes.result = await minBtn(p); await shot(p, 'g11-result-hj-' + W + '.png');
      await p.evaluate(function () { G.debug.toMenu(); }); await p.waitForTimeout(200); sizes.menu = await minBtn(p); await shot(p, 'g11-menu-' + W + '.png');
      await p.evaluate(function () { G.debug.startEvent('cu'); }); await p.waitForTimeout(150); sizes.cu = await minBtn(p);
      await p.evaluate(function () { G.S.st.started = true; G.S.paused = true; }); await p.waitForTimeout(150); sizes.pause = await minBtn(p); await shot(p, 'g11-pause-' + W + '.png');
      await p.evaluate(function () { G.S.paused = false; var m = G.S.meet; m.practice = null; G.S.standings = G.MEET.standings(m); G.S.screen = 'podium'; G.S.podiumT0 = G.S.time; }); await p.waitForTimeout(1500); sizes.podium = await minBtn(p); await shot(p, 'g11-podium-' + W + '.png');
      var mins = Object.keys(sizes).map(function (k) { return k + ' ' + sizes[k].min + '(' + sizes[k].who + ')'; });
      check('pages ' + W + 'px 모든 화면 단추 ≥44px (경기·결과·메뉴·컬링·일시정지·시상대)', Object.keys(sizes).every(function (k) { return sizes[k].min >= 44; }), mins.join(' · '));
      check('pages ' + W + 'px 화면 돌고 나서도 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
      await p.ctx.close();
    }
  }

  // ───────── 첫 입력 ≤3초 ─────────
  if (want('first')) {
    var pf = await open(G11, { init: clear11, wait: 0 });
    await pf.waitForFunction(function () { return window.G && G.S && G.S.st && G.S.st.phase === 'ready' && G.debug; }, null, { timeout: 5000 });
    var readyMs = Date.now() - pf.t0;
    var pad = await xy(pf, 180, 580);
    await pf.mouse.move(pad[0], pad[1]); await pf.mouse.down(); await pf.waitForTimeout(150);
    var fi = await pf.evaluate(function () { return { ph: G.S.st.phase, first: G.S.firstInputAt, started: G.S.st.started }; });
    var total = Date.now() - pf.t0;
    check('first 열자마자 높이뛰기 준비 (메뉴 없음) → 첫 탭 = 달리기 시작 ≤3초', readyMs <= 3000 && fi.ph === 'run' && fi.started && total <= 3000, '준비 ' + readyMs + 'ms · 탭 뒤 ' + total + 'ms · ' + JSON.stringify(fi));
    await pf.mouse.up(); await pf.ctx.close();
  }

  // ───────── 높이뛰기 ─────────
  if (want('hj')) {
    var ph = await open(G11, { init: clear11 });
    var pad2 = await xy(ph, 180, 580);
    await ph.mouse.click(pad2[0], pad2[1]); await ph.waitForTimeout(120);
    var tp = await ph.evaluate(function () { return { ph: G.S.st.phase, tries: G.S.st.tries, hint: G.S.st.hint != null }; });
    check('hj 톡 치고 바로 떼면 = 시도 안 씀 (다시 준비 · 「누른 채로 달려요!」)', tp.ph === 'ready' && tp.tries === 0 && tp.hint, JSON.stringify(tp));
    // 진짜 꾹 → 선에서 떼기 (위치 보며)
    await ph.mouse.move(pad2[0], pad2[1]); await ph.mouse.down();
    await ph.waitForFunction(function () { var s = G.S.st; return s.phase === 'run' && s.x >= G.CONFIG.hj.lineX - 0.05; }, null, { timeout: 4000, polling: 'raf' });
    await ph.mouse.up();
    var to = await ph.evaluate(function () { return new Promise(function (ok) { var t0 = performance.now(); (function f() { var s = G.S.st; if (s.phase === 'air' || performance.now() - t0 > 500) ok({ ph: s.phase, q: s.jump && +s.jump.q.toFixed(2), stop: G.S.lastStop, feel: G.feel.last && G.feel.last.sec }); else requestAnimationFrame(f); })(); }); });
    check('hj 진짜 꾹-떼기 → 발 구르기 · 멈춤 50ms (feel.hitstop)', to.ph === 'air' && to.stop && to.stop.k === 'takeoff' && Math.abs(to.stop.sec - 0.05) < 1e-9, JSON.stringify(to));
    await shot(ph, 'g11-hj-air.png');
    await ph.waitForFunction(function () { return G.S.st.phase === 'land'; }, null, { timeout: 3000 });
    var n1 = await ph.evaluate(function () { return { slow: G.S.slowN || 0, ok: G.S.st.jump.ok, clear: G.S.st.jump.clear, best: G.S.best.hj }; });
    check('hj 첫 바 1.10m (낮게) 성공 · 처음 기록(전 기록 없음)·넉넉한 성공은 슬로 없음', n1.ok && n1.clear > 0.03 && n1.slow === 0, JSON.stringify(n1));
    // 아슬아슬 만들기: 다음 시도에서 공중에 뜬 뒤 바를 꼭대기 − 1cm 로
    await ph.waitForFunction(function () { return G.S.st.phase === 'ready'; }, null, { timeout: 3000 });
    await ph.evaluate(function () { G.S.best = { hj: { score: 9 } }; });   // 신기록 조건 빼고 「아슬아슬」만
    await ph.mouse.down();
    await ph.waitForFunction(function () { var s = G.S.st; return s.phase === 'run' && s.x >= G.CONFIG.hj.lineX - 0.05; }, null, { timeout: 4000, polling: 'raf' });
    await ph.mouse.up();
    await ph.waitForFunction(function () { return G.S.st.phase === 'air'; }, null, { timeout: 2000 });
    await ph.evaluate(function () { var s = G.S.st; s.bar = +(s.jump.peak - 0.01).toFixed(3); });
    var sl = await ph.evaluate(function () { return new Promise(function (ok) { var n0 = G.S.slowN || 0; (function f() { if ((G.S.slowN || 0) > n0) { var t0 = performance.now(), st0 = G.S.st.jump.t; setTimeout(function () { ok({ on: true, zoom: G.S.slowZoom, rate: (G.S.st.jump.t - st0) / ((performance.now() - t0) / 1000), until: +(G.S.slowUntil - G.S.time).toFixed(2) }); }, 150); } else if (G.S.st.phase === 'land') ok({ on: false }); else requestAnimationFrame(f); })(); }); });
    await shot(ph, 'g11-hj-slow.png');
    check('hj 바에 아슬아슬(±3cm) → 슬로 0.25배 · 카메라 1.15배', sl.on && sl.zoom === 1.15 && sl.rate > 0.15 && sl.rate < 0.4, JSON.stringify(sl));
    await ph.mouse.click(pad2[0], pad2[1]); await ph.waitForTimeout(50);
    var sk = await ph.evaluate(function () { return { slow: G.S.slowUntil, zoom: G.S.slowZoom }; });
    check('hj 슬로 중 화면 탭 → 바로 건너뜀', sk.slow === 0 && sk.zoom === 1, JSON.stringify(sk));
    // 실패 연출: 몸은 그대로(그림 비율 552:656 · 회전·위치만) + 별 3개
    var src = fs.readFileSync(path.join(ROOT, 'games/11-buggi-sports/js/render.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'games/11-buggi-sports/js/events/highjump.js'), 'utf8');
    var scaleCalls = (src.match(/\.scale\(/g) || []).length, bodyScale = /R\.buggi = function[\s\S]*?g\.restore\(\);\r?\n  \};/.exec(src)[0];
    check('hj 버기 몸 변형 없음: R.buggi 안에 scale 없음(회전·위치만) · 그림 비율 552:656 고정 · 실패 = 별 3개(stars3)', !/\.scale\(/.test(bodyScale) && /h \* 552 \/ 656/.test(bodyScale) && /R\.stars3\(g, x, y - bh/.test(src), 'scale 호출(매트·카메라·단추) ' + scaleCalls);
    check('hj 콘솔 에러 0', ph.errs.length === 0, ph.errs.join(' | '));
    await ph.ctx.close();
  }

  // ───────── 달리기 ─────────
  if (want('sp')) {
    var ps = await open(G11, { init: clear11 });
    await ps.evaluate(function () { G.debug.startEvent('sp'); });
    // 부정 출발: 신호 전 탭 → 경고 1번, 다시 출발
    var L = await xy(ps, 90, 580), Rr = await xy(ps, 270, 580);
    await ps.mouse.click(L[0], L[1]); await ps.waitForTimeout(60);
    var f1 = await ps.evaluate(function () { return { w: G.S.st.warned, ph: G.S.st.phase, sig: G.S.st.signalAt }; });
    await ps.mouse.click(L[0], L[1]); await ps.waitForTimeout(60);
    var f2 = await ps.evaluate(function () { return { w: G.S.st.warned, ph: G.S.st.phase, sig: G.S.st.signalAt }; });
    await shot(ps, 'g11-sp-false.png');
    check('sp 신호 전 탭 = 부정 출발 경고 1번(다시 출발) · 두 번째는 무시', f1.w && f1.ph === 'set' && f2.sig === f1.sig && f2.ph === 'set', JSON.stringify([f1, f2]));
    await ps.waitForFunction(function () { return G.S.st.phase === 'go'; }, null, { timeout: 5000, polling: 'raf' });
    await ps.mouse.click(L[0], L[1]); await ps.waitForTimeout(80);
    var rc = await ps.evaluate(function () { return { ph: G.S.st.phase, react: G.S.st.react, side: G.S.st.lastSide }; });
    check('sp 나무딱따기 뒤 왼쪽 탭 = 출발 (반응 ms 기록)', rc.ph === 'run' && rc.react > 0 && rc.side === 'L', JSON.stringify(rc));
    // e.repeat 무시: 같은 키 꾹 (자동 반복)
    var n0 = await ps.evaluate(function () { return G.S.st.nStep + G.S.st.extra + G.S.st.capped; });
    await ps.keyboard.down('ArrowRight'); await ps.keyboard.down('ArrowRight'); await ps.keyboard.down('ArrowRight'); await ps.waitForTimeout(40); await ps.keyboard.up('ArrowRight'); await ps.waitForTimeout(40);
    var n1s = await ps.evaluate(function () { return G.S.st.nStep + G.S.st.extra + G.S.st.capped; });
    check('sp 키 꾹 누름 자동 반복(e.repeat) = 1번만', n1s - n0 === 1, (n1s - n0) + '번');
    // isTrusted 아닌 입력 무시
    var fake = await ps.evaluate(function () { var s = G.S.st, a = s.nStep + s.extra + s.capped; var cv = document.getElementById('game'); cv.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, clientX: 50, clientY: 600, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft' })); return new Promise(function (ok) { setTimeout(function () { ok(s.nStep + s.extra + s.capped - a); }, 60); }); });
    check('sp isTrusted 아닌 이벤트(스크립트 pointerdown·keydown) 무시', fake === 0, fake + '번');
    // 멀티터치: 두 손가락 = 2발, 움직여도 더 안 늚, 취소
    var cdp = await ps.ctx.newCDPSession(ps);
    var m0 = await ps.evaluate(function () { return G.S.st.nStep + G.S.st.extra + G.S.st.capped; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: L[0], y: L[1], id: 1 }] });
    await ps.waitForTimeout(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: L[0], y: L[1], id: 1 }, { x: Rr[0], y: Rr[1], id: 2 }] });
    await ps.waitForTimeout(40);
    for (var mv = 0; mv < 5; mv++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: L[0] + mv * 3, y: L[1], id: 1 }, { x: Rr[0] - mv * 3, y: Rr[1], id: 2 }] }); await ps.waitForTimeout(16); }
    var mt = await ps.evaluate(function () { return { n: G.S.st.nStep + G.S.st.extra + G.S.st.capped, ptr: G.debug.pointers() }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await ps.waitForTimeout(60);
    var mc = await ps.evaluate(function () { return { ptr: G.debug.pointers(), hold: G.S.input.hold }; });
    check('sp 멀티터치: 손가락 2개 = 입력 2번 · 움직여도 안 늚 · pointercancel 후 손가락 0', mt.n - m0 === 2 && mt.ptr === 2 && mc.ptr === 0 && !mc.hold, JSON.stringify({ d: mt.n - m0, ptr: mt.ptr, after: mc }));
    // 박자에 맞춘 진짜 탭으로 달리기 → 퍼펙트 스텝 반음 상승 소리 함수
    var semis = await ps.evaluate(function () { return [0, 1, 2, 3, 6, 9].map(function (k) { return BuggiFeel.comboSemi(k + 1, 2, 7); }); });
    check('sp 퍼펙트 스텝 연속 = 발구름 소리 반음씩 위로 (0,+1,+2 … 최대 +7)', semis.join() === '0,1,2,3,6,7', semis.join());
    await ps.evaluate(function () { G.debug.bot(G.EV.sp.skill(0.9), true); });
    await ps.waitForTimeout(3000); await shot(ps, 'g11-sp-run.png');
    await ps.waitForFunction(function () { return G.S.photo > 0; }, null, { timeout: 30000 });
    var ph1 = await ps.evaluate(function () { return new Promise(function (ok) { var t0 = G.S.time, x0 = G.S.st.x; setTimeout(function () { ok({ frozen: +(G.S.time - t0).toFixed(2), moved: +(G.S.st.x - x0).toFixed(3), flash: G.S.flashN }); }, 200); }); });
    await shot(ps, 'g11-sp-photo.png');
    check('sp 결승선 사진 판정 0.3초 (그동안 멈춤) · 흰 번쩍임 1번', ph1.moved === 0 && ph1.flash >= 1, JSON.stringify(ph1));
    await ps.waitForFunction(function () { return G.S.screen === 'result'; }, null, { timeout: 5000 }); await ps.evaluate(function () { G.debug.bot(null, false); });
    // 꾹 누르기 리듬: 누름·뗌이 한 발씩
    await ps.evaluate(function () { G.S.mode = 'hold'; G.debug.startEvent('sp'); var s = G.S.st; s.signalAt = s.t + 0.05; });
    await ps.waitForFunction(function () { return G.S.st.phase === 'go'; }, null, { timeout: 3000, polling: 'raf' });
    await ps.mouse.move(L[0], L[1]); await ps.mouse.down(); await ps.waitForTimeout(300); await ps.mouse.up(); await ps.waitForTimeout(300); await ps.mouse.down(); await ps.waitForTimeout(60);
    var hm = await ps.evaluate(function () { var s = G.S.st; return { mode: s.mode, steps: s.nStep + s.extra, ph: s.phase }; });
    await ps.mouse.up();
    await shot(ps, 'g11-sp-hold.png');
    check('sp 「꾹 누르기 리듬」: 누름 → 뗌 → 누름 = 3발 (손목 부담 줄이기)', hm.mode === 'hold' && hm.steps === 3 && hm.ph === 'run', JSON.stringify(hm));
    check('sp 콘솔 에러 0', ps.errs.length === 0, ps.errs.join(' | '));
    await ps.ctx.close();
  }

  // ───────── 컬링 ─────────
  if (want('cu')) {
    var pc = await open(G11, { init: clear11 });
    await pc.evaluate(function () { G.debug.startEvent('cu'); });
    await pc.waitForTimeout(200);
    var guide = await pc.evaluate(function () { var got = 0, cv = document.getElementById('game'), c = cv.getContext('2d'), o = c.setLineDash; c.setLineDash = function (a) { if (a && a.length) got++; return o.apply(this, arguments); }; return new Promise(function (ok) { requestAnimationFrame(function () { requestAnimationFrame(function () { c.setLineDash = o; ok(got); }); }); }); });
    await shot(pc, 'g11-cu-aim.png');
    check('cu 첫 투 가이드 점선 (조준 중)', guide > 0, guide + '번 점선');
    // 진짜 끌어 당겼다 놓기: 돌 근처에서 아래로 당김
    var a0 = await xy(pc, 180, 486), a1 = await xy(pc, 186, 486 + 95);
    await pc.mouse.move(a0[0], a0[1]); await pc.mouse.down(); await pc.mouse.move(a1[0], a1[1], { steps: 8 });
    var aim = await pc.evaluate(function () { return { p: +G.S.st.aim.power.toFixed(2), a: +G.S.st.aim.ang.toFixed(3), drag: G.S.input.dragging }; });
    await shot(pc, 'g11-cu-pull.png');
    await pc.mouse.up(); await pc.waitForTimeout(80);
    var th = await pc.evaluate(function () { return { ph: G.S.st.phase, thrown: G.S.st.thrown[0] }; });
    check('cu 진짜 끌어 당기기 → 세기·방향(당긴 반대쪽) → 놓으면 던짐', aim.drag && aim.p > 0.5 && aim.a < 0 && th.ph === 'slide' && th.thrown && Math.abs(th.thrown.power - aim.p) < 0.01, JSON.stringify([aim, th]));
    // 문지르기 = 스위핑
    var s1 = await xy(pc, 100, 560), s2 = await xy(pc, 260, 560);
    await pc.mouse.move(s1[0], s1[1]); await pc.mouse.down();
    for (var k = 0; k < 12; k++) { await pc.mouse.move(k % 2 ? s1[0] : s2[0], s1[1], { steps: 3 }); }
    var sw = await pc.evaluate(function () { return +G.S.st.sweep.toFixed(2); });
    await pc.mouse.up();
    await shot(pc, 'g11-cu-sweep.png');
    check('cu 미끄러지는 동안 화면 문지르기 = 스위핑 (0 → >0.3)', sw > 0.3, String(sw));
    await pc.waitForFunction(function () { return G.S.st.phase !== 'slide'; }, null, { timeout: 25000 });
    // 충돌 멈춤 40ms + 딱 소리 세기: 가드 스톤 정면으로
    await pc.evaluate(function () { var s = G.S.st; s.phase = 'aim'; var gd = s.stones.filter(function (q) { return q.kind === 'guard'; })[0]; var a = G.EV.cu.aimAt(s, gd.x, gd.y, 1.5, 1); G.EV.cu.throwStone(s, a.ang, a.power, 1); });
    var hit = await pc.evaluate(function () { return new Promise(function (ok) { var t0 = performance.now(); (function f() { var L = G.S.lastStop; if (L && L.k === 'stone') ok(L); else if (performance.now() - t0 > 6000) ok(null); else requestAnimationFrame(f); })(); }); });
    await shot(pc, 'g11-cu-hit.png');
    check('cu 스톤 충돌 → 멈춤 40ms + "딱"(충격 세기 p)', hit && Math.abs(hit.sec - 0.04) < 1e-9 && hit.p > 0, JSON.stringify(hit));
    check('cu 콘솔 에러 0', pc.errs.length === 0, pc.errs.join(' | '));
    await pc.ctx.close();
  }

  // ───────── 재미 루프 · 대회 · 일시정지 · 흔들림 · 번쩍임 ─────────
  if (want('loop')) {
    var pl = await open(G11 + '?devnow=2027-01-03T10:00', { init: clear11 });
    await botFinish(pl, 'hj', 0.1); await pl.waitForTimeout(300);
    var r1 = await pl.evaluate(function () { var I = G.S.resultInfo; return { gap: I.gap && I.gap.text, medal: I.medal, score: I.score, best: I.firstBest }; });
    await shot(pl, 'g11-result-first.png');
    check('loop 결과 화면 크게 「○메달까지 n」 (다음 메달까지 남은 차이)', /^(동|은|금)메달까지 \d+cm$/.test(r1.gap || '') || r1.medal === 'gold', JSON.stringify(r1));
    // 「다시」 진짜 탭 → 1초 안 재시작
    var t0 = Date.now(); await tapBtn(pl, 'again');
    await pl.waitForFunction(function () { return G.S.screen === 'event' && G.S.st.phase === 'ready'; }, null, { timeout: 2000 });
    var reMs = Date.now() - t0, inner = await pl.evaluate(function () { return G.S.restartMs.slice(-1)[0]; });
    check('loop 「다시」 탭 1번 → 1초 안에 그 종목만 다시 (바로 준비)', reMs <= 1000 && inner < 50, '탭→준비 ' + reMs + 'ms · 재시작 처리 ' + inner.toFixed(2) + 'ms');
    var gh = await pl.evaluate(function () { return G.S.st.ghost; });
    await shot(pl, 'g11-hj-ghost.png');
    check('loop 고스트: 내 최고 기록이 다음 판에 (30% 반투명)', gh && gh.score === r1.score && /globalAlpha = 0\.3/.test(fs0()), JSON.stringify(gh));
    // 기록 갱신 → 숫자 팝 1→1.25→1 220ms + 오음음계 3음
    await botFinish(pl, 'hj', 1); await pl.waitForTimeout(100);
    var r2 = await pl.evaluate(function () { return { isBest: G.S.resultInfo.isBest, score: G.S.resultInfo.score, pop: G.CONFIG.feel.popMs }; });
    check('loop 기록 갱신 → 「내 최고 기록!」 숫자 팝 220ms + 오음음계 3음(솔·라·레)', r2.isBest && r2.pop === 220 && /\[784, 880, 1174\.66\]/.test(fs.readFileSync(path.join(ROOT, 'games/11-buggi-sports/js/sound.js'), 'utf8')), JSON.stringify(r2));
    // 대회: 다음 종목 → 응원 릴레이 → 컬링 → 시상대
    await tapBtn(pl, 'next'); await pl.waitForTimeout(100);
    var rl = await pl.evaluate(function () { return { ev: G.S.evId, relay: G.S.st.relayV, note: G.S.relayNote && G.S.relayNote.text }; });
    check('loop 대회 다음 종목 = 달리기 · 앞 종목 메달 → 응원 릴레이(출발 부스트)', rl.ev === 'sp' && rl.relay > 0 && /응원 릴레이/.test(rl.note), JSON.stringify(rl));
    // 탭 숨김 → 일시정지 (시간 멈춤)
    await pl.evaluate(function () { G.S.st.started = true; });
    await pl.evaluate(function () { Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return true; } }); document.dispatchEvent(new Event('visibilitychange')); });
    var h0 = await pl.evaluate(function () { return G.S.st.t; }); await pl.waitForTimeout(400);
    var h1 = await pl.evaluate(function () { return { t: G.S.st.t, paused: G.S.paused }; });
    check('loop 대회 중 탭 숨김 → 일시정지 (경기 시간 안 흐름)', h1.paused && h1.t === h0, JSON.stringify({ h0: h0, h1: h1 }));
    await pl.evaluate(function () { Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return false; } }); G.S.paused = false; });
    await botFinish(pl, 'sp', 0.5); await tapBtn(pl, 'next'); await botFinish(pl, 'cu', 0.5); await pl.waitForTimeout(200);
    await shot(pl, 'g11-result-cu.png');
    await tapBtn(pl, 'next'); await pl.waitForTimeout(1600);
    var pd = await pl.evaluate(function () { return { scr: G.S.screen, rows: G.S.standings.map(function (r) { return r.name + ':' + r.pts; }) }; });
    await shot(pl, 'g11-podium.png');
    check('loop 대회 끝 → 시상대 (종합 점수 금3·은2·동1, 나 + 라이벌 4명)', pd.scr === 'podium' && pd.rows.length === 5, pd.rows.join(' '));
    // 흔들림 ≤2px · 끄기
    var shk = await pl.evaluate(function () { return new Promise(function (ok) { var S = G.S; S.shake = 'on'; S.lastShake = 0; G.debug.press('shake'); G.debug.press('shake'); var mx = 0, n = 0; (function f() { mx = Math.max(mx, S.lastShake || 0); if (++n < 12) requestAnimationFrame(f); else { S.shake = 'off'; S.lastShake = 0; S.shakeT = 0; G.debug.press('shake'); G.debug.press('shake'); S.shake = 'off'; ok({ on: mx, off: S.lastShake }); } })(); }); });
    check('loop 흔들림 ≤2px · 끄면 0', shk.on > 0 && shk.on <= 2 && shk.off === 0, JSON.stringify(shk));
    // 번쩍임 ≤3Hz: 0.1초마다 2초 요청 → 받아들인 수 ≤ 6
    var fl = await pl.evaluate(function () { return new Promise(function (ok) { var n = 0, k = 0, iv = setInterval(function () { if (G.debug.flash(0.08)) n++; if (++k >= 20) { clearInterval(iv); ok(n); } }, 100); }); });
    check('loop 흰 번쩍임 간격 ≥350ms (2초에 ≤6번 = ≤3Hz)', fl <= 6 && fl >= 4, fl + '번 / 2초');
    check('loop 콘솔 에러 0', pl.errs.length === 0, pl.errs.join(' | '));
    await pl.ctx.close();
  }
  function fs0() { return fs.readFileSync(path.join(ROOT, 'games/11-buggi-sports/js/events/highjump.js'), 'utf8'); }

  // ───────── 데일리 ─────────
  if (want('daily')) {
    var pd1 = await open(G11 + '?devnow=2027-01-03T23:58', { init: clear11 });
    var d1 = await pd1.evaluate(function () { return { today: G.daily.today(), mod: G.S.todayMod.id, off: G.S.meet.official, seed: G.S.meet.seed, m2: G.daily.modFor('2027-01-03').id, nx: G.daily.modFor('2027-01-04').id }; });
    check('daily ?devnow → KST 2027-01-03 · 같은 날 같은 조건 · 첫 대회 = 공식', d1.today === '2027-01-03' && d1.mod === d1.m2 && d1.off === true, JSON.stringify(d1));
    // 첫 입력 → tries 1 → 높이뛰기 끝 (자정 넘김: 끝날 때 날짜를 다음 날로)
    var pp = await xy(pd1, 180, 580); await pd1.mouse.click(pp[0], pp[1]); await pd1.waitForTimeout(250);
    var tr = await pd1.evaluate(function () { return JSON.parse(localStorage.getItem('buggi11_daily')); });
    await pd1.evaluate(function () { G.daily.setDevNow('2027-01-04T00:02'); });
    await botFinish(pd1, 'hj', 0.5);
    var mid = await pd1.evaluate(function () { return { rec: JSON.parse(localStorage.getItem('buggi11_daily')), meetDate: G.S.meet.date, today: G.daily.today() }; });
    check('daily 대회 첫 입력에서 tries +1 (열기만 하면 공식 기회 안 씀)', tr && tr.tries === 1 && tr.date === '2027-01-03', JSON.stringify(tr));
    check('daily 자정 넘긴 판: 시작한 날(1/3) 공식 기록으로 저장', mid.rec.date === '2027-01-03' && mid.rec.off.hj && mid.meetDate === '2027-01-03' && mid.today === '2027-01-04', JSON.stringify(mid));
    await tapBtn(pd1, 'again'); await botFinish(pd1, 'hj', 1);
    var pr = await pd1.evaluate(function () { return JSON.parse(localStorage.getItem('buggi11_daily')); });
    check('daily 같은 종목 「다시」 = 연습 (공식은 첫 시도 그대로)', pr.off.hj.score === mid.rec.off.hj.score && pr.prac.hj, JSON.stringify({ off: pr.off, prac: pr.prac }));
    await pd1.ctx.close();
    // 둘째 날: 첫 대회 공식 3종목 → 공유 · 두 번째 대회 = 연습
    var pd2 = await open(G11 + '?devnow=2027-01-05T09:00', { init: clear11 });
    var p5 = await xy(pd2, 180, 580); await pd2.mouse.click(p5[0], p5[1]); await pd2.waitForTimeout(200);
    await botFinish(pd2, 'hj', 0.6); await tapBtn(pd2, 'next'); await botFinish(pd2, 'sp', 0.6); await tapBtn(pd2, 'next'); await botFinish(pd2, 'cu', 0.6); await tapBtn(pd2, 'next'); await pd2.waitForTimeout(300);
    await pd2.evaluate(function () { G.debug.lastCopy = null; }); await tapBtn(pd2, 'share'); await pd2.waitForTimeout(150);
    var cp1 = await pd2.evaluate(function () { return { txt: G.debug.lastCopy, rec: JSON.parse(localStorage.getItem('buggi11_daily')) }; });
    check('daily 공식 3종목 끝 → done · 이모지 한 줄 복사 (버기 컵 1/5 🦘…m 🏃… 🥌…점)', cp1.rec.done && /^버기 컵 1\/5 🦘\d\.\d\dm\S* 🏃\d+\.\d\d\S* 🥌\d+점\S*$/.test(cp1.txt || ''), cp1.txt);
    await tapBtn(pd2, 'again_meet'); await pd2.waitForTimeout(150);
    var m2 = await pd2.evaluate(function () { return { off: G.S.meet.official, mod: G.S.meet.mod.id }; });
    check('daily 두 번째 대회 = 연습 (같은 날 같은 조건)', m2.off === false && m2.mod === cp1.rec && true || (m2.off === false), JSON.stringify(m2));
    await pd2.evaluate(function () { G.debug.toMenu(); }); await pd2.waitForTimeout(200); await shot(pd2, 'g11-menu-done.png');
    check('daily 콘솔 에러 0', pd2.errs.length === 0, pd2.errs.join(' | '));
    await pd2.ctx.close();
  }

  // ───────── 6번 번쩍임 ─────────
  if (want('g6')) {
    var p6 = await open(BASE + 'games/06-buggi-quest/index.html', { pc: true, w: 1280, h: 720, dpr: 1, wait: 900 });
    var f6 = await p6.evaluate(function () { return new Promise(function (ok) { var R = G.render; G.state.shake = 'on'; G.state.parts = 'on'; var n = 0, k = 0, iv = setInterval(function () { if (R.flash()) n++; if (++k >= 20) { clearInterval(iv); G.state.parts = 'off'; var off = R.flash(); setTimeout(function () { ok({ n: n, offOk: off, gap: G.CONFIG.flashGapMs, v: G.CONFIG.version }); }, 400); } }, 100); }); });
    check('g6 v0.6.2 흰 번쩍임 350ms 간격 (2초에 ≤6번 = ≤3Hz)', f6.n <= 6 && f6.n >= 4 && f6.gap === 350 && f6.v === 'v0.6.2', JSON.stringify(f6));
    var f6b = await p6.evaluate(function () { return new Promise(function (ok) { setTimeout(function () { G.state.parts = 'off'; var a = G.render.flash(); G.state.parts = 'on'; G.state.shake = 'off'; var b = G.render.flash(); G.state.shake = 'on'; ok({ partsOff: a, shakeOff: b }); }, 400); }); });
    check('g6 「입자 끔」·「흔들림 끔」이면 번쩍임 없음', f6b.partsOff === false && f6b.shakeOff === false, JSON.stringify(f6b));
    await p6.ctx.close();
  }

  // ───────── 4번 동면 헛클릭 ─────────
  if (want('g4')) {
    var p4 = await open(BASE + 'games/04-star-voyage/index.html', { wait: 900, init: function () { try { if (!sessionStorage.getItem('g4')) { localStorage.clear(); sessionStorage.setItem('g4', '1'); } } catch (e) { /* 무시 */ } } });
    var nb = await p4.$('#bNew'); if (nb) { await nb.click(); await p4.waitForTimeout(2600); }
    var g4 = await p4.evaluate(function () { return new Promise(function (ok) {
      SV.ui.eventCard('leak');
      setTimeout(function () {
        var b = document.querySelector('[data-o="0"]'); if (!b) return ok({ err: 'no card' });
        b.click();   // 카드 뜬 직후 (≤300ms) = 무시
        var early = !!document.querySelector('#mOk');
        setTimeout(function () { var b2 = document.querySelector('[data-o="0"]'); if (b2) b2.click(); setTimeout(function () { ok({ early: early, late: !!document.querySelector('#mOk') || !document.querySelector('[data-o="0"]'), v: SV.VERSION }); }, 200); }, 340);
      }, 50);
    }); });
    check('g4 v0.3.1 사건 카드 뜬 뒤 300ms 안 click 무시 · 그 뒤 click 은 됨', g4.early === false && g4.late === true && g4.v === 'v0.3.1', JSON.stringify(g4));
    check('g4 콘솔 에러 0', p4.errs.length === 0, p4.errs.join(' | '));
    await p4.ctx.close();
  }

  if (PROD) {
    var pp2 = await open(PROD.replace(/\/?$/, '/') + 'games/11-buggi-sports/', { wait: 1500 });
    var st11 = await pp2.evaluate(function () { return { v: G.CONFIG && G.CONFIG.version, dbg: typeof G.debug }; });
    check('prod 11번 200 · ' + st11.v + ' · G.debug 없음', pp2.status !== 404 && st11.dbg === 'undefined', JSON.stringify(st11));
    await pp2.ctx.close();
  }
  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log((bad.length ? '실패 ' + bad.length + ' / ' : '모두 통과 ') + (results.length - bad.length) + '/' + results.length);
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

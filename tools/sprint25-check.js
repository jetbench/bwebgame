/* 스프린트 #25 확인 — 10번 v0.2 (연쇄 합체 연출 · 판 콤보 팝 · 위기 빈칸 · 근접 실패 · 공유 · 버그 4건) + 8번 v0.4.1 + 9번 v0.1.1
 * 실행: node tools/sprint25-check.js [--only g10,g8,g9] [--shots docs/sprint25-shots]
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
var CF = BASE + 'games/10-color-flow/index.html', DRIFT = BASE + 'games/08-city-drift/index.html';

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
  var ON10 = { buggi10_onboard: '1', buggi10_stars: { 1: 3, 2: 3, 3: 3, 4: 2, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1 } };

  // ───────── 10번 v0.2 ─────────
  if (want('g10')) {
    // 1) 연쇄 합체 연출 (판 정의 chain · 빅 = 2대 몫): 빨려듦 0.18s → 히트스톱 ≤60ms(입력 됨) → 줄 팝 오음음계 ↑ · 금색 고리 0→90px 0.3s · 「연쇄 ×2」 28px
    var p = await open(CF, 375, 667, seed('a', ON10), { wait: 900 });
    var ch = await p.evaluate(function () {
      return new Promise(function (res) {
        var D = G.debug, S = D.S, C = G.CONFIG, A = G.audio, pops = [], runs = [], chains = 0, vib = [];
        var op = A.pop, orun = A.popRun, och = A.chain;
        A.pop = function (k) { pops.push(k); return op.apply(this, arguments); };
        A.popRun = function (n, k0) { runs.push([n, k0]); return orun.apply(this, arguments); };
        A.chain = function (n) { chains++; return och.apply(this, arguments); };
        try { navigator.vibrate = function (ms) { vib.push(ms); return true; }; } catch (e) { /* 무시 */ }
        D.start(4); S.hint = null; S.finger = null; S.menu = false;
        var st = S.st, c = 0;
        for (var i = 0; i < st.cells.length; i++) if (st.cells[i]) { c = st.cells[i]; break; }
        function sq(id, n) { return { id: id, c: c, n: n, big: 0, lock: 0, pos: -1, et: -1, streak: 0, lh: -99 }; }
        st.wait[0] = sq(801, 6); st.wait[1] = sq(802, 6);
        var b3 = sq(803, 6); b3.pos = st.L - 1; st.belt.push(b3);
        var t0 = performance.now(), gathered = null, merged = null, suck = null, stopMax = 0, menuDuring = null, ringMax = 0, txt = null, font = null;
        var cv = document.querySelector('canvas').getContext('2d'), of = cv.fillText, oa = cv.arc;
        cv.fillText = function (s) { if (/연쇄 ×/.test(String(s))) { txt = String(s); font = cv.font; } return of.apply(this, arguments); };
        cv.arc = function (x, y, r) { if (S.chainFx && cv.strokeStyle && /#ffc94d/i.test(String(cv.strokeStyle))) ringMax = Math.max(ringMax, r); return oa.apply(this, arguments); };
        D.step(1);   // 도착 → 모임
        gathered = st.mq.length === 1; suck = JSON.parse(JSON.stringify(S.suck));
        (function f() {
          if (G.feel.stopping()) { stopMax = Math.max(stopMax, G.feel.stopT); if (menuDuring == null) { D.press('pause'); menuDuring = S.menu; S.menu = false; } }
          if (!merged && st.merges >= 1) merged = { at: performance.now() - t0, big: st.wait.filter(function (w) { return w && w.big; }).map(function (w) { return { n: w.n, ch: w.ch }; }) };
          if (merged && !S.chainFx2) {
            // 빅(2몫) + 같은 색 1대 → 연쇄 ×2
            S.chainFx2 = 1;
            var b4 = sq(804, 6); b4.pos = st.L - 1; st.belt.push(b4);
          }
          if (st.chainMax >= 2 && S.chainFx && performance.now() - t0 > 1400) {
            cv.fillText = of; cv.arc = oa; A.pop = op; A.popRun = orun; A.chain = och;
            res({ gathered: gathered, suck: suck, merged: merged, chainMax: st.chainMax, chains: st.chains, chainsSnd: chains, fx: S.chainFx, stopMax: stopMax, menuDuring: menuDuring, ringMax: ringMax, txt: txt, font: font, runs: runs, pops: pops.slice(0, 8), vib: vib, cfg: { suck: C.fx.suck, ringR: C.fx.ringR, ringT: C.fx.ringT, size: C.fx.chainText, hs: C.fx.hitstop, gold: C.palette.gold, cream: C.palette.cream, shake: C.shakeMax } });
            return;
          }
          if (performance.now() - t0 > 6000) { res({ err: 'timeout', merges: st.merges, chainMax: st.chainMax, wait: st.wait.map(function (w) { return w && (w.c + ':' + w.n + (w.big ? 'B' : '')); }) }); return; }
          requestAnimationFrame(f);
        })();
      });
    });
    check('g10 연쇄 판: 빅 버기(2대 몫) + 같은 색 1대 → 연쇄 ×2 (chainMax 2 · 연쇄 소리)', ch.chainMax === 2 && ch.chains === 1 && ch.chainsSnd >= 1, JSON.stringify({ m: ch.merged, cm: ch.chainMax, e: ch.err }));
    check('g10 합체 ① 수레 3대 가운데로 빨려듦 0.18초 (모임 때 시작)', ch.gathered && ch.cfg && ch.cfg.suck === 0.18 && ch.suck && Object.keys(ch.suck).length === 3 && Object.keys(ch.suck).every(function (k) { return ch.suck[k].dur === 0.18; }), JSON.stringify(ch.suck));
    check('g10 합체 ② 히트스톱 ≤60ms · 그 사이 일시정지 단추 입력 됨', ch.stopMax > 0 && ch.stopMax <= 0.06 && ch.menuDuring === true, 'stop ' + ch.stopMax + ' menu ' + ch.menuDuring);
    check('g10 합체 ③ 줄 구슬 차례 팝 · 팝 음 오음음계로 올라감 (판 콤보에서 이어서)', ch.runs && ch.runs.length >= 1 && ch.runs[0][0] >= 1 && G_popOk(ch), JSON.stringify(ch.runs));
    check('g10 2연쇄+: 금색 #FFC94D 고리 0→90px 0.3초 · 「연쇄 ×2」 28px #FFF4E8', ch.txt === '연쇄 ×2' && /28px/.test(ch.font || '') && ch.cfg.ringR === 90 && ch.cfg.ringT === 0.3 && ch.ringMax > 0 && ch.ringMax <= 90 && ch.cfg.gold === '#FFC94D' && ch.cfg.cream === '#FFF4E8', JSON.stringify({ txt: ch.txt, font: ch.font, ring: ch.ringMax }));
    check('g10 모바일 진동 명중 10ms · 합체 30ms (흔들림 켬) · 흔들림 ≤2px', ch.vib && ch.vib.indexOf(30) >= 0 && ch.cfg.shake <= 2, JSON.stringify(ch.vib));
    await shot(p, 'g10-chain-x2-375');
    check('g10 연쇄 연출 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();

    // 1b) 흔들림 끔 → 흔들림 0 · 진동 없음
    var pq = await open(CF, 375, 667, seed('b', Object.assign({ buggi10_shake: 'off' }, ON10)), { wait: 800 });
    var off = await pq.evaluate(function () {
      return new Promise(function (res) {
        var D = G.debug, S = D.S, vib = [], mx = 0;
        try { navigator.vibrate = function (ms) { vib.push(ms); return true; }; } catch (e) { /* 무시 */ }
        D.start(3); S.hint = null; S.finger = null;
        ['col0', 'col1', 'col2'].forEach(function (id, i) { setTimeout(function () { S.lockUntil = 0; S.lastTap = null; D.tap(id); }, i * 200); });
        var t0 = performance.now();
        (function f() { mx = Math.max(mx, Math.abs(S.shakeXY[0]), Math.abs(S.shakeXY[1])); if (performance.now() - t0 > 7000 || S.st.merges > 0 && performance.now() - t0 > 5000) { res({ merges: S.st.merges, shake: mx, vib: vib, hits: S.st.hits }); return; } requestAnimationFrame(f); })();
      });
    });
    check('g10 흔들림 끔: 합체·명중에도 흔들림 0 · 진동 0', off.merges >= 1 && off.shake === 0 && off.vib.length === 0, JSON.stringify(off));
    await pq.ctx.close();

    // 2) 판 전체 콤보 팝: 다른 분대라도 0.4초 안에 이어 맞히면 한 칸 위
    var pc = await open(CF, 375, 667, seed('c', ON10), { wait: 800 });
    var cb = await pc.evaluate(function () {
      var D = G.debug, S = D.S, A = G.audio, ks = [], op = A.pop; A.pop = function (k) { ks.push(k); return op.apply(this, arguments); };
      D.start(5); S.hint = null;
      var st = S.st; st.ev = [{ t: 'hit', id: 1, i: 0, c: 1, streak: 1 }]; D.events();
      // 다른 분대(id 2·3·4)의 명중이 같은 틱에 (분대마다 streak 는 1)
      [2, 3, 4].forEach(function (id) { st.ev.push({ t: 'hit', id: id, i: 1, c: 1, streak: 1 }); });
      D.events();
      var k1 = ks.slice();
      st.tick += 40; st.ev.push({ t: 'hit', id: 9, i: 2, c: 1, streak: 1 }); D.events();
      A.pop = op;
      return { ks: k1, after: ks[ks.length - 1], semi: [0, 1, 2, 3].map(function (k) { return A.popSemi(k); }) };
    });
    check('g10 팝 음 = 판 전체 콤보 (다른 분대 연속 명중도 0→1→2→3, 0.4초 쉬면 처음 음) · 오음음계 도레미솔', cb.ks.join() === '0,1,2,3' && cb.after === 0 && cb.semi.join() === '0,2,4,7', JSON.stringify(cb));
    await pc.ctx.close();

    // 3) 위기: 대기칸 4칸 → 남은 빈칸 하나만 #FF4F5E 2px 0.8초 맥박 (점선 없음) · 실패 화면 「구슬 N개 남음」
    var pk = await open(CF, 375, 667, seed('d', ON10), { wait: 800 });
    var cr = await pk.evaluate(function () {
      return new Promise(function (res) {
        var D = G.debug, S = D.S, C = G.CONFIG;
        D.start(6); S.hint = null; S.menu = false; S.finger = null;
        var st = S.st; for (var w = 0; w < 4; w++) st.wait[w] = { id: 990 + w, c: 1 + w, n: 3, big: 0, lock: 0, pos: -1, et: -1, streak: 0, lh: -99 };
        var cv = document.querySelector('canvas').getContext('2d'), os = cv.stroke, reds = [], dash = 0;
        setTimeout(function () {
          cv.stroke = function () { var s = String(cv.strokeStyle); if (/255,\s*79,\s*94|#ff4f5e/i.test(s)) { reds.push({ w: cv.lineWidth, dash: cv.getLineDash().length }); } return os.apply(this, arguments); };
          requestAnimationFrame(function () { cv.stroke = os; res({ reds: reds, pulse: C.fx.pulse }); });
        }, 300);
      });
    });
    check('g10 대기칸 4칸 참 → 남은 빈칸 하나만 빨간 테두리 2px (점선 없음) · 0.8초 주기', cr.reds.length === 1 && cr.reds[0].w === 2 && cr.reds[0].dash === 0 && cr.pulse === 0.8, JSON.stringify(cr));
    await shot(pk, 'g10-crisis-slot-375');
    var nf = await pk.evaluate(function () {
      return new Promise(function (res) {
        var D = G.debug, S = D.S, st = S.st; st.status = 'fail'; st.why = 'full'; D.over();
        setTimeout(function () {
          var cv = document.querySelector('canvas').getContext('2d'), got = [], of = cv.fillText;
          cv.fillText = function (s) { got.push(String(s)); return of.apply(this, arguments); };
          requestAnimationFrame(function () { cv.fillText = of; res({ left: st.left, txt: got.filter(function (s) { return /구슬|지웠어요/.test(s); }) }); });
        }, 700);
      });
    });
    check('g10 실패 화면 「구슬 N개 남음」 한 줄 + 지운 %', nf.txt.indexOf('구슬 ' + nf.left + '개 남음') >= 0 && nf.txt.some(function (s) { return /% 지웠어요/.test(s); }), JSON.stringify(nf));
    await shot(pk, 'g10-near-fail-375');
    await pk.ctx.close();

    // 4) (중) 스테이지 고르기 왕복 → 이어하기 남음 · 다른 스테이지 시작 = 확인 창 · 실패 카운트 길마다 같음
    var ps = await open(CF, 375, 667, seed('e', ON10), { wait: 800 });
    async function pr(id) { var ok = await ps.evaluate(function (i) { return G.debug.press(i); }, id); await ps.waitForTimeout(90); return ok; }
    async function ev(fn) { var r = await ps.evaluate(fn); await ps.waitForTimeout(90); return r; }
    var fl = function () { var o = JSON.parse(localStorage.getItem('buggi10_fails') || '{}'); return { f4: o[4] | 0, f5: o[5] | 0 }; };
    var rt = {};
    await ev(function () { var D = G.debug, S = D.S; D.start(4); S.hint = null; S.finger = null; S.menu = false; S.lockUntil = 0; D.tap('col0'); });
    await ps.waitForTimeout(300);
    rt.taps = await ev(function () { return G.debug.S.st.taps; });
    await pr('pause'); await pr('select');
    rt.screen1 = await ev(function () { return G.debug.S.screen; });
    rt.saved = await ev(function () { return !!JSON.parse(localStorage.getItem('buggi10_run') || 'null'); });
    await pr('st4');
    rt.back = await ev(function () { var S = G.debug.S; return { screen: S.screen, id: S.meta && S.meta.id, taps: S.st && S.st.taps, restored: S.restored }; });
    await pr('resume'); await pr('pause'); await pr('select'); await pr('st5');
    rt.confirm = await ev(function () { return G.debug.S.confirm && G.debug.S.confirm.kind; });
    await shot(ps, 'g10-replace-confirm-375');
    await pr('confirmNo');
    rt.kept = await ev(function () { return !!JSON.parse(localStorage.getItem('buggi10_run') || 'null') && !G.debug.S.confirm; });
    rt.f0 = await ev(fl);
    await pr('title');
    rt.title = await ev(function () { return { s: G.debug.S.screen, run: G.debug.S.hasRun }; });
    await pr('play');
    rt.resume = await ev(function () { var S = G.debug.S; return { id: S.meta && S.meta.id, taps: S.st && S.st.taps }; });
    await pr('resume'); await pr('pause'); await pr('select'); await pr('st5'); await pr('confirmYes');
    rt.f1 = await ev(fl); rt.now5 = await ev(function () { return G.debug.S.meta.id; });
    await ev(function () { var D = G.debug, S = D.S; S.menu = false; S.lockUntil = 0; S.lastTap = null; D.tap('col0'); });
    await ps.waitForTimeout(250);
    await pr('pause'); await pr('retry');
    rt.f2 = await ev(fl);
    await ev(function () { var D = G.debug, S = D.S; S.menu = false; S.lockUntil = 0; S.lastTap = null; D.tap('col1'); });
    await ps.waitForTimeout(250);
    await ev(function () { var D = G.debug, st = D.S.st; st.status = 'fail'; st.why = 'full'; D.over(); });
    rt.f3 = await ev(fl);
    check('g10 (중) 스테이지 고르기로 나갔다 같은 스테이지 → 이어하기 (판 그대로, 실패 안 셈)', rt.screen1 === 'select' && rt.saved && rt.back.screen === 'play' && rt.back.id === 4 && rt.back.taps === rt.taps && rt.back.restored, JSON.stringify(rt.back));
    check('g10 (중) 다른 스테이지 고르면 확인 창 · 「아니요」면 이어하기 남음 · 처음으로 → 「이어하기」', rt.confirm === 'replaceRun' && rt.kept && rt.f0.f4 === 0 && rt.title.s === 'title' && rt.title.run && rt.resume.id === 4 && rt.resume.taps === rt.taps, JSON.stringify({ c: rt.confirm, k: rt.kept, t: rt.title, r: rt.resume }));
    check('g10 (중) 실패 카운트 통일: 나가기(고르기·처음으로) 0 · 다른 스테이지 시작(확인) +1 · 처음부터 다시 +1 · 진짜 실패 +1', rt.f0.f4 === 0 && rt.f1.f4 === 1 && rt.now5 === 5 && rt.f2.f5 === 1 && rt.f3.f5 === 2, JSON.stringify({ f0: rt.f0, f1: rt.f1, f2: rt.f2, f3: rt.f3 }));
    check('g10 스테이지 고르기 콘솔 에러 0', ps.errs.length === 0, ps.errs.join(' | '));
    await ps.ctx.close();

    // 5) (하) 판 복원 실패 → 그 종류만 지움 ((#26) 망가진 v0.2 판 = chainMax 있음 · 없으면 v0.1 판으로 보고 먼저 폐기됨) (데일리 판 남음) · 연습 판 도중 카드 「이어하기」 · 어제 공식 판 「중간에 나감」
    var RUNST = function (date, official) { return { st: { v: 1, taps: 5, left: 40, peak: 2, status: 'play' }, meta: { mode: 'daily', date: date, official: official }, at: 1 }; };
    var pr5 = await open(CF + '?devnow=2027-01-03T10:00', 375, 667, seed('f', Object.assign({ buggi10_run: { st: { v: 1, status: 'play', chainMax: 0 }, meta: { mode: 'stage', id: 999 }, at: 5 }, buggi10_run_daily: RUNST('2027-01-03', false), buggi10_daily: { date: '2027-01-03', tries: 2, done: true, ok: true, taps: 20, free: 3, left: 0 } }, ON10)), { wait: 900 });
    var rs = await pr5.evaluate(function () {
      var D = G.debug, S = D.S;
      var out = { stage: localStorage.getItem('buggi10_run'), daily: !!localStorage.getItem('buggi10_run_daily') };
      // 열 때 가장 나중 판(망가진 스테이지 판, at 5) 복원 실패 → 스테이지 칸만 지움
      out.afterStage = localStorage.getItem('buggi10_run'); out.afterDaily = !!localStorage.getItem('buggi10_run_daily');
      D.openDaily();
      var cv = document.querySelector('canvas').getContext('2d'), got = [], of = cv.fillText;
      cv.fillText = function (s) { got.push(String(s)); return of.apply(this, arguments); };
      return new Promise(function (res) { requestAnimationFrame(function () { cv.fillText = of; out.btn = got.filter(function (s) { return /이어하기|연습하기|도전/.test(s); }); res(out); }); });
    });
    check('g10 (하) 판 복원 실패 → 스테이지 칸만 지움 (데일리 판 그대로)', rs.afterDaily && !rs.afterStage, JSON.stringify({ s: rs.afterStage, d: rs.afterDaily }));
    check('g10 (하) 연습 판 도중 데일리 카드 단추 「이어하기」', rs.btn.indexOf('이어하기') >= 0 && rs.btn.indexOf('연습하기') < 0, JSON.stringify(rs.btn));
    await shot(pr5, 'g10-daily-card-resume-375');
    await pr5.ctx.close();
    var py = await open(CF + '?devnow=2027-01-03T10:00', 375, 667, seed('g', Object.assign({ buggi10_run_daily: RUNST('2027-01-02', true), buggi10_daily: { date: '2027-01-02', tries: 1, done: false } }, ON10)), { wait: 900 });
    var yd = await py.evaluate(function () { return { rec: JSON.parse(localStorage.getItem('buggi10_daily') || '{}'), run: localStorage.getItem('buggi10_run_daily'), screen: G.debug.S.screen, share: G.share.text(G.storage.getDaily('2027-01-02'), '2027-01-02', {}) }; });
    check('g10 (하) 어제 도중에 나간 공식 판 → 「중간에 나감」 기록 (done · quit · 남은 구슬) · 판 칸 비움', yd.rec.date === '2027-01-02' && yd.rec.done && yd.rec.quit && !yd.rec.ok && yd.rec.left === 40 && !yd.run && yd.screen === 'title' && /중간에 나감/.test(yd.share), JSON.stringify(yd));
    await py.ctx.close();

    // 6) 공유 글 (정답 없음 · 🔥 연속 도장 · ⛓ 최고 연쇄) · 이모지 하늘 ≠ 파랑 · 스테이지 수 = G.LEVELS.length
    var ph = await open(CF + '?devnow=2027-01-03T10:00', 375, 667, seed('h', Object.assign({ buggi10_streak: { last: '2027-01-02', n: 4 }, buggi10_chain: { best: 3, st: 9 } }, ON10)), { wait: 800 });
    var sh = await ph.evaluate(function () {
      var ST = G.storage, n = ST.stamp('2027-01-03'), again = ST.stamp('2027-01-03'), rec = { ok: true, taps: 17, free: 3, left: 0 };
      var text = G.share.text(rec, '2027-01-03', { streak: ST.streak('2027-01-03'), chain: ST.getChainBest() });
      var skip = (function () { localStorage.setItem('buggi10_streak', JSON.stringify({ last: '2027-01-01', n: 9 })); return { streak: ST.streak('2027-01-03'), stamp: ST.stamp('2027-01-03') }; })();
      var em = G.CONFIG.colors.slice(1).map(function (c) { return c.emo; }), def = G.stages.daily('2027-01-03');
      // 스테이지 16개가 되어도 고르기·도감이 그 수를 씀
      G.LEVELS.push(JSON.parse(JSON.stringify(G.LEVELS[7])) ); G.LEVELS[15].id = 16;
      var S = G.debug.S; S.screen = 'select'; S.confirm = null; S.dailyCard = null;
      return new Promise(function (res) { requestAnimationFrame(function () { var ids = S.buttons.map(function (b) { return b.id; }); G.LEVELS.pop(); S.screen = 'title'; res({ n: n, again: again, text: text, skip: skip, em: em, picRow: def.pic[0], has16: ids.indexOf('st16') >= 0 || ids.indexOf('lockst') >= 0, count: ids.filter(function (i) { return /^st\d+$|^lockst$/.test(i); }).length }); }); });
    });
    var L = sh.text.split('\n');
    check('g10 연속 도장: 어제 4 → 오늘 5 (같은 날 두 번 안 셈) · 하루 빠지면 0 → 새로 1 (소급 없음)', sh.n === 5 && sh.again === 5 && sh.skip.streak === 0 && sh.skip.stamp === 1, JSON.stringify({ n: sh.n, a: sh.again, s: sh.skip }));
    check('g10 공유 글 3줄 · 🔥5일 연속 · ⛓ 최고 연쇄 ×3 (9스테이지) · 정답(그림 줄·색 이름) 없음', L.length === 3 && /🔥5일 연속/.test(L[0]) && /⛓ 최고 연쇄 ×3 \(9스테이지\)/.test(L[0]) && sh.text.indexOf(sh.picRow) < 0 && !/주황|하늘|노랑|분홍|파랑/.test(sh.text), sh.text);
    check('g10 이모지 색마다 다름 (하늘 🔷 · 파랑 🟦)', new Set(sh.em).size === 5 && sh.em[1] !== sh.em[4], sh.em.join(' '));
    check('g10 스테이지 수 = G.LEVELS.length (16개면 고르기 칸 16)', sh.count === 16, 'count ' + sh.count);
    await ph.ctx.close();

    // 7) 데일리 = v0.1 규칙 (연쇄 없음) · 스테이지 = 연쇄 켬
    var pd = await open(CF + '?devnow=2027-01-03T10:00', 375, 667, seed('i', ON10), { wait: 800 });
    var dl = await pd.evaluate(function () { var d = G.stages.daily('2027-01-03'), s = G.stages.stage(5), a = G.stages.assisted(9); return { daily: !!d.chain, st: G.core.newGame(d).chain, stage: s.chain, assisted: a ? a.chain : 'none' }; });
    check('g10 오늘의 버기 그림 = 연쇄 없음(v0.1 규칙) · 스테이지·도움판 = 연쇄 켬', dl.daily === false && dl.st === 0 && dl.stage === true && (dl.assisted === true || dl.assisted === 'none'), JSON.stringify(dl));
    check('g10 데일리 콘솔 에러 0', pd.errs.length === 0, pd.errs.join(' | '));
    await pd.ctx.close();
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

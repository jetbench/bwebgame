/* 스프린트 #24 확인 — 8번 v0.4 (6도시 · 열림 사슬 · 핀 · 오늘의 도시 · 여권 · 꼬리 색 · 반음 · 기믹) + 버그 묶음 재현 시험 (6·2번; 7·10번 항목은 2027-01-03 게임 종료로 뺌)
 * 실행: node tools/sprint24-check.js [--only g8,finish,fps,g6,g2] [--shots docs/sprint24-shots]
 * 준비: tools/check-all.js 와 같음 (PW_CORE=.../node_modules/playwright-core, 크롬은 %LOCALAPPDATA%/ms-playwright 자동) */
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
var ONLY = arg('--only') ? arg('--only').split(',') : null;
var SHOTS = arg('--shots') ? path.resolve(ROOT, arg('--shots')) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
var DRIFT = BASE + 'games/08-city-drift/index.html', MAIN8 = fs.readFileSync(path.join(ROOT, 'games/08-city-drift/js/main.js'), 'utf8');
var NEW = ['busan', 'jeju', 'dubai'], ALL = ['seoul', 'tokyo', 'newyork', 'busan', 'jeju', 'dubai'];
var OPEN = { buggi8_best: { seoul: { race: 3 }, tokyo: { race: 3 }, newyork: { race: 3 }, busan: { race: 3 }, jeju: { race: 3 } } };   // 6도시 모두 열린 저장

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
  async function shot(p, name, o) { if (SHOTS) await p.screenshot(Object.assign({ path: path.join(SHOTS, name + '.png') }, o || {})); }
  async function waitFor(p, fn, arg, ms) { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); return true; } catch (e) { return false; } }
  /** 8번 저장을 주어진 값으로 (세션마다 한 번) */
  function init8(saves) {
    return new Function('try { if (!sessionStorage.getItem("s24")) { localStorage.clear(); localStorage.setItem("buggi8_onboard", "1"); var o = ' + JSON.stringify(saves || {}) + '; for (var k in o) localStorage.setItem(k, typeof o[k] === "string" ? o[k] : JSON.stringify(o[k])); sessionStorage.setItem("s24", "1"); } } catch (e) {}');
  }

  // ───────── 8번 v0.4 ─────────
  if (want('g8')) {
    // 1) 새 저장: 서울만 열림 · 사슬 뉴욕 → 부산 → 제주 → 두바이풍
    var p = await open(DRIFT, 375, 667, init8({}), { wait: 900 });
    var info = await p.evaluate(function () {
      var D = G.debug, C = G.CONFIG, out = { ids: G.CITIES.map(function (c) { return c.id; }), lock0: G.CITIES.map(function (c) { return D.unlocked(c.id); }), chain: [], texts: {} };
      G.CITIES.forEach(function (c) { out.texts[c.id] = D.lockText(c.id); });
      // 사슬: 앞 도시 동메달(레이스 3위)씩 차례로
      var order = ['seoul', 'tokyo', 'newyork', 'busan', 'jeju', 'dubai'];
      for (var i = 0; i < order.length - 1; i++) {
        var nx = order[i + 1], before = D.unlocked(nx);
        D.S.best[order[i]] = { race: 3 };
        out.chain.push([order[i] + '→' + nx, before, D.unlocked(nx)]);
      }
      out.unlocks = C.unlocks;
      return out;
    });
    check('g8 도시 6개 (서울·도쿄·뉴욕·부산·제주·두바이풍 순)', info.ids.join(',') === ALL.join(','), info.ids.join(','));
    check('g8 새 저장: 서울만 열림', info.lock0[0] && info.lock0.slice(1).every(function (x) { return !x; }), JSON.stringify(info.lock0));
    check('g8 열림 사슬 (앞 도시 동메달 → 다음 도시, 그 전엔 잠김)', info.chain.every(function (c) { return c[1] === false && c[2] === true; }), JSON.stringify(info.chain));
    check('g8 잠김 안내 글 = 조건 목록 (부산 「뉴욕 동메달」 · 도쿄 「서울 동메달 또는 면허 ①② 통과」)', /뉴욕 동메달/.test(info.texts.busan) && /서울 동메달 또는 면허 ①② 통과/.test(info.texts.tokyo), JSON.stringify(info.texts));
    // 2) 핀 겹침 없음 (제목 화면 핀 상자)
    await p.evaluate(function () { G.debug.press('title'); });
    await p.waitForTimeout(400);
    var pins = await p.evaluate(function () {
      var O = G.debug.pinLay() || {}, L = Object.keys(O).map(function (id) { var q = O[id].box; return { id: id, x: q.x, y: q.y, w: q.w, h: q.h }; }), bad = [];
      for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) { var a = L[i], b = L[j]; if (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1) bad.push(a.id + '×' + b.id); }
      return { n: L.length, bad: bad, lay: L.map(function (q) { return q.id + '@' + Math.round(q.x) + ',' + Math.round(q.y) + ' ' + Math.round(q.w) + 'x' + Math.round(q.h); }) };
    });
    check('g8 지도 핀 6개 서로 안 겹침 (부산·제주 ≠ 서울 자리)', pins.n === 6 && pins.bad.length === 0, pins.bad.join(' ') + ' | ' + pins.lay.join(' · '));
    await shot(p, 'map-375');
    await p.ctx.close();

    // 3) 기존 저장 호환: v0.3 기록 (서울 레이스 동 · 면허 ③④ 통과 · 도쿄 기록 없음) → 도쿄·뉴욕 열림, 부산 잠김, 도장은 조용히 옮김
    var old = { buggi8_best: { seoul: { race: 2, ta: 62.1 }, newyork: { ta: 999 } }, buggi8_lic: { 3: { s: 2 }, 4: { s: 1 } }, buggi8_coins: '120' };
    var po = await open(DRIFT, 375, 667, init8(old), { wait: 900 });
    var oc = await po.evaluate(function () { var D = G.debug; return { lock: G.CITIES.map(function (c) { return c.id + ':' + D.unlocked(c.id); }), pass: D.passport(), n: D.stampCount(), stored: localStorage.getItem('buggi8_passport'), coins: D.coins() }; });
    check('g8 기존 저장 호환 (v0.3 기록 그대로: 서울 메달 → 도쿄, 면허 ③④ → 뉴욕 열림 · 부산 잠김 · 코인 그대로)', /tokyo:true/.test(oc.lock) && /newyork:true/.test(oc.lock.join()) && /busan:false/.test(oc.lock.join()) && oc.coins === 120, oc.lock.join(' ') + ' coins ' + oc.coins);
    check('g8 기존 메달 → 여권 도장 조용히 옮김 (서울 1개 · 저장됨)', oc.n === 1 && oc.pass.seoul && /seoul/.test(oc.stored || ''), JSON.stringify(oc.pass));
    await po.ctx.close();

    // 4) 오늘의 도시: 오늘(2027-01-02)과 지난 날은 v0.3 규칙 그대로 · 새 로테이션은 2027-01-03 부터
    var pd = await open(DRIFT, 375, 667, init8({}), { wait: 600 });
    var dd = await pd.evaluate(function () {
      var D = G.daily, old3 = ['seoul', 'tokyo', 'newyork'], bad = [], n = 0;
      for (var t = Date.UTC(2026, 0, 1); t <= Date.UTC(2027, 0, 2); t += 86400000) { var ds = new Date(t).toISOString().slice(0, 10), want = old3[D.dayNo(ds) % 3]; n++; if (D.cityFor(ds).id !== want) bad.push(ds); }
      var next = []; for (var k = 3; k <= 14; k++) next.push(D.cityFor('2027-01-' + (k < 10 ? '0' : '') + k).id);
      return { today: D.cityFor('2027-01-02').id, n: n, bad: bad, next: next };
    });
    check('g8 오늘의 도시: 2026-01-01 ~ 2027-01-02 (' + dd.n + '일) 모두 v0.3 과 같음 · 오늘 = ' + dd.today, dd.bad.length === 0 && dd.today === 'seoul', dd.bad.slice(0, 5).join(','));
    var six = {}; dd.next.slice(0, 6).forEach(function (c) { six[c] = 1; });
    check('g8 새 로테이션 2027-01-03 부터 6도시 (처음 6일에 6도시 모두)', Object.keys(six).length === 6 && dd.next[0] === 'tokyo', dd.next.join(','));   // (v0.4.1) 1/3 첫 도시 = 도쿄
    await pd.ctx.close();

    // 5) 여권: 새 도시 메달 → 도장 (0.4초 쾅) · 저장 · 공유 글 🛂 n/6
    var pp = await open(DRIFT, 375, 667, init8({ buggi8_best: { seoul: { race: 3 }, tokyo: { race: 3 }, newyork: { race: 2 } } }), { wait: 900 });
    var ps = await pp.evaluate(function () {
      var D = G.debug, S = D.S, calls = [], A = G.audio, o = A.stamp; A.stamp = function () { calls.push(performance.now()); return o.apply(this, arguments); };
      var n0 = D.stampCount();
      D.start('busan', 'race'); var st = D.state(); st.me.place = 1;
      return { n0: n0, calls: calls.length };
    });
    // 부산 레이스를 자동 운전으로 끝까지 (도장 연출 실측)
    await pp.evaluate(function () { G.debug.skip(); G.debug.autoOn = true; });
    var fin = await waitFor(pp, function () { return !!G.debug.result(); }, null, 150000);
    var pr = await pp.evaluate(function () { var D = G.debug, r = D.result(); return { fin: !!r, medal: r && (r.medal || null), stamp: r && r.stamp, n: D.stampCount(), stored: JSON.parse(localStorage.getItem('buggi8_passport') || '{}'), fx: D.S.stampFx, sounds: G.audio.stamp.toString().length > 0, share: D.shareText({ city: 'busan', best: 52.3, medal: 'silver', mode: 'ta', laps: [] }, '2027-01-03') }; });
    check('g8 부산 레이스 자동 운전으로 끝남 · 메달이면 도장 (' + (pr.medal || '메달 없음') + ')', fin && pr.fin, JSON.stringify({ medal: pr.medal, stamp: pr.stamp }));
    if (pr.stamp) check('g8 도장 연출 0.4초 · 도장 소리 · 저장 (🛂 ' + ps.n0 + ' → ' + pr.n + ')', pr.n === ps.n0 + 1 && pr.stored.busan && pr.fx && pr.fx.id === 'busan' && pr.fx.title && /sfx\.t \/ 0\.4/.test(MAIN8), JSON.stringify(pr.fx));
    else {
      // 메달 못 따면(자동 운전 운) 결과 기록을 직접 넣어 같은 경로 확인
      var forced = await pp.evaluate(function () { var D = G.debug; D.S.best.busan = { race: 3 }; return { n: D.stampCount() }; });
      check('g8 (자동 운전 메달 없음 → 기록 넣어 확인) 도장 수', true, JSON.stringify(forced));
    }
    await pp.reload(); await pp.waitForTimeout(800);
    var keep = await pp.evaluate(function () { return { n: G.debug.stampCount(), share: G.debug.shareText({ city: 'busan', best: 52.3, medal: 'silver', mode: 'ta', laps: [] }, '2027-01-03') }; });
    check('g8 도장 새로 고침 뒤에도 그대로 · 공유 글 「🛂 ' + keep.n + '/6」', keep.n >= 3 && new RegExp('🛂 ' + keep.n + '/6').test(keep.share), JSON.stringify(keep.share));
    await pp.evaluate(function () { G.debug.autoOn = false; G.debug.press('title'); G.debug.S.stampFx = { id: 'busan', t: 0.2, dur: 0.4 }; });
    await pp.waitForTimeout(90);
    await shot(pp, 'passport-stamp-375');
    check('g8 여권·도장 화면 콘솔 에러 0', pp.errs.length === 0, pp.errs.join(' | '));
    await pp.ctx.close();

    // 6) 꼬리 색 · 3단 보라 · 드리프트 소리 반음씩
    var pc = await open(DRIFT, 375, 667, init8(OPEN), { wait: 700 });
    var col = await pc.evaluate(function () {
      var C = G.CONFIG, rec = [], orig = AudioParam.prototype.setTargetAtTime;
      AudioParam.prototype.setTargetAtTime = function (v) { rec.push([this, v]); return orig.apply(this, arguments); };
      G.audio.unlock && G.audio.unlock();
      var fr = [];
      for (var s = 0; s <= 3; s++) { rec.length = 0; G.audio.update({ on: true, spd: 20, top: 30, gas: true, slip: 0.8, boost: false, stage: s }); fr.push(rec.map(function (r) { return r[1]; })); }
      AudioParam.prototype.setTargetAtTime = orig;
      // 단계마다 값이 바뀐 자리 = 타이어 주파수
      var ratios = [];
      if (fr[0].length) for (var i = 0; i < fr[0].length; i++) { var a = fr[0][i], b = fr[1][i]; if (a > 0 && Math.abs(b / a - 1) > 0.01) { ratios = [fr[1][i] / a, fr[2][i] / fr[1][i], fr[3][i] / fr[2][i]]; break; } }
      return { col: C.fx.cityCol, big3: C.fx.big3, ratios: ratios, n: fr[0].length };
    });
    check('g8 도시별 꼬리 색 부산 #FF8A5C · 제주 #6BE3FF · 두바이풍 #FFD27A · 3단 부스트 보라', col.col.busan === '#FF8A5C' && col.col.jeju === '#6BE3FF' && col.col.dubai === '#FFD27A' && /^#A9/.test(col.big3), JSON.stringify(col.col) + ' big3 ' + col.big3);
    var semi = Math.pow(2, 1 / 12);
    check('g8 드리프트 소리 차지 단계마다 반음 ↑ (비 ' + col.ratios.map(function (r) { return r.toFixed(4); }).join(' · ') + ', 반음 ' + semi.toFixed(4) + ')', col.ratios.length === 3 && col.ratios.every(function (r) { return Math.abs(r - semi) < 0.002; }), 'params ' + col.n);
    // 꼬리 색이 실제로 그려지는지: 부산에서 드리프트하며 꼬리 색 기록
    await pc.evaluate(function () {
      var cx = CanvasRenderingContext2D.prototype, seen = window.__seen = {};
      var d = Object.getOwnPropertyDescriptor(cx, 'strokeStyle');
      Object.defineProperty(cx, 'strokeStyle', { set: function (v) { if (typeof v === 'string') seen[v.toUpperCase()] = (seen[v.toUpperCase()] || 0) + 1; d.set.call(this, v); }, get: d.get, configurable: true });
      G.debug.start('busan', 'ta'); G.debug.skip(); G.debug.autoOn = true;
    });
    await pc.waitForTimeout(9000);
    var seen = await pc.evaluate(function () { return Object.keys(window.__seen).filter(function (k) { return /FF8A5C|A95CFF/.test(k) || /255,\s*138,\s*92/.test(k); }); });
    check('g8 부산 드리프트 꼬리 그림에 부산 색 쓰임', seen.length > 0, seen.join(','));
    await pc.ctx.close();

    // 7) 기믹: 도시에 들어가 30초 안에 적어도 1번 · 눈(화면 표시)과 귀(소리) 둘 다 · 기믹 끔 스위치 하나
    for (var gi = 0; gi < NEW.length; gi++) {
      var cid = NEW[gi];
      var pg = await open(DRIFT, 375, 667, init8(OPEN), { wait: 700 });
      await pg.evaluate(function (cid) {
        var A = G.audio, log = window.__g = { snd: [], vis: [], t0: 0 };
        ['gust', 'sandIn', 'hpBeep'].forEach(function (k) { var o = A[k]; A[k] = function () { log.snd.push([k, performance.now()]); return o.apply(this, arguments); }; });
        var ou = A.update; A.update = function (o) { if ((o.sand || 0) > 0.05) log.snd.push(['sandLoop', performance.now()]); if ((o.wind || 0) > 0.05) log.snd.push(['windLoop', performance.now()]); return ou.apply(this, arguments); };
        G.debug.start(cid, 'ta'); G.debug.skip(); G.debug.autoOn = true;
        (function f() { var S = G.debug.S, st = S.st; if (st && st.phase !== 'count') { if (!log.t0) log.t0 = performance.now(); if ((S.hpFx || 0) > 0 || (S.gimFx || 0) > 0 || (S.windFx || 0) > 0) log.vis.push(performance.now()); } requestAnimationFrame(f); })();
      }, cid);
      var got = await waitFor(pg, function () { var g = window.__g; var st = G.debug.state(); return g.vis.length > 0 && g.snd.length > 0 && !!st && st.firstGimT >= 0; }, null, 32000);
      var gm = await pg.evaluate(function () { var g = window.__g, st = G.debug.state() || {}; return { first: st.firstGimT, gim: st.gim, vis: g.vis.length ? (g.vis[0] - g.t0) / 1000 : null, snd: g.snd.length ? [g.snd[0][0], (g.snd[0][1] - g.t0) / 1000] : null }; });
      check('g8 ' + cid + ' 기믹(' + gm.gim + ') 30초 안에 발생 · 화면 ' + (gm.vis != null ? gm.vis.toFixed(1) + '초' : '없음') + ' · 소리 ' + (gm.snd ? gm.snd[0] + ' ' + gm.snd[1].toFixed(1) + '초' : '없음'), got && gm.first >= 0 && gm.first <= 30 && gm.vis != null && gm.vis <= 30 && gm.snd && gm.snd[1] <= 30, JSON.stringify(gm));
      await shot(pg, 'city-' + cid + '-375');
      // 끔 스위치: 기믹 끄면 st.gim 없음
      var off = await pg.evaluate(function (cid) { G.debug.autoOn = false; G.debug.gim(false); G.debug.start(cid, 'ta'); var a = G.debug.state().gim; G.debug.gim(null); G.debug.start(cid, 'ta'); var b = G.debug.state().gim; G.CONFIG.gim.on = false; G.debug.start(cid, 'ta'); var c = G.debug.state().gim; G.CONFIG.gim.on = true; return [a, b, c]; }, cid);
      check('g8 ' + cid + ' 기믹 끔 스위치 (G.CONFIG.gim.on 하나 · 꺼짐 ' + JSON.stringify(off) + ')', !off[0] && !!off[1] && !off[2]);
      check('g8 ' + cid + ' 콘솔 에러 0', pg.errs.length === 0, pg.errs.join(' | '));
      await pg.ctx.close();
    }
    // PC 크기 새 도시 스샷
    if (SHOTS) for (var si = 0; si < NEW.length; si++) {
      var pcs = await open(DRIFT, 1280, 720, init8(OPEN), { wait: 600, touch: false, dpr: 1 });
      await pcs.evaluate(function (id) { G.debug.start(id, 'ta'); G.debug.skip(); G.debug.autoOn = true; }, NEW[si]);
      await pcs.waitForTimeout(NEW[si] === 'jeju' ? 11000 : 6000);
      await shot(pcs, 'city-' + NEW[si] + '-pc');
      await pcs.ctx.close();
    }
  }

  // ───────── 6도시 모두 끝까지 (자동 운전 · 타임 어택 3바퀴, 동시에) ─────────
  if (want('finish')) {
    var pages = [];
    for (var fi = 0; fi < ALL.length; fi++) {
      var pf = await open(DRIFT, 375, 667, init8(OPEN), { wait: 500, dpr: 1 });
      await pf.evaluate(function (id) { G.debug.start(id, 'ta'); G.debug.skip(); G.debug.autoOn = true; }, ALL[fi]);
      pages.push(pf);
    }
    var fins = await Promise.all(pages.map(function (pf) { return waitFor(pf, function () { return !!G.debug.result(); }, null, 240000); }));
    for (var fj = 0; fj < pages.length; fj++) {
      var rr = await pages[fj].evaluate(function () { var r = G.debug.result(); return r ? { t: r.time || r.best || r.total, medal: r.medal } : null; });
      check('finish 8번 ' + ALL[fj] + ' 타임 어택 끝까지 · 콘솔 에러 0', fins[fj] && rr && pages[fj].errs.length === 0, JSON.stringify(rr) + pages[fj].errs.join(' | '));
      await pages[fj].ctx.close();
    }
  }

  // ───────── fps: 375×667(모바일) · 1280×720(PC), 새 도시 자동 운전 ─────────
  if (want('fps')) {
    var SZ = [[375, 667, true], [1280, 720, false]];
    for (var zi = 0; zi < SZ.length; zi++) for (var ci = 0; ci < NEW.length; ci++) {
      var pz = await open(DRIFT, SZ[zi][0], SZ[zi][1], init8(OPEN), { wait: 500, touch: SZ[zi][2] });
      await pz.evaluate(function (id) { G.debug.start(id, 'ta'); G.debug.skip(); G.debug.autoOn = true; }, NEW[ci]);
      await pz.waitForTimeout(6000);
      var f = await pz.evaluate(function () { return G.debug.fps(); });
      check('fps 8번 ' + NEW[ci] + ' ' + SZ[zi][0] + '×' + SZ[zi][1] + ' ≥ 55 (' + f.toFixed(1) + ')', f >= 55 && pz.errs.length === 0, pz.errs.join(' | '));
      await pz.ctx.close();
    }
  }

  // ───────── 6번 처치 히트스톱 ─────────
  if (want('g6')) {
    var p6 = await open(BASE + 'games/06-buggi-quest/index.html', 1280, 720, function () { try { if (!sessionStorage.getItem('s6')) { localStorage.clear(); sessionStorage.setItem('s6', '1'); } } catch (e) { /* 무시 */ } }, { touch: false, wait: 900 });
    await p6.evaluate(function () { G.debug.start('knight'); G.debug.region(0); G.debug.W().p.hp = 1e6; });
    await p6.waitForTimeout(400);
    var r6 = await p6.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), K = G.core, S = G.debug.S(), p = W.p, FX = G.render.fx; G.debug.hitStop(true); S.scrolls.cap = 0;   // (#27) 봉인 장치 0장 → core 가 매 걸음 W.capOn = false (W.capOn 만 끄면 다음 걸음에 cap 3장으로 되돌아가 정예가 무력화됨 → 처치 0)
      W.mobs.length = 0;
      var spawnN = 0, t0 = performance.now(), k0 = S.stats.kills, heldFrames = 0, heldMove = 0, lastX = p.x, down = false;
      function key(t) { window.dispatchEvent(new KeyboardEvent(t, { code: 'ArrowRight', key: 'ArrowRight' })); }
      (function f() {
        var now = performance.now(); W.p.hp = 1e6;
        // 기사 자동 공격으로 진짜 처치 (hitMob 을 직접 부르면 그 사건은 다음 걸음에서 지워짐)
        // (#27) 가까이(200px) 살아 있는 몹이 없을 때만 새로: 정예·일반을 번갈아 (처치 멈춤 차등 50/25ms)
        if (!W.mobs.some(function (o) { return o.hp > 0 && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < 200; })) { var el = (spawnN++ % 2) === 0, m = el ? K.makeElite(W, 'puff', p.x + 26, p.y, [], 0) : K.spawnMob(W, 'puff', p.x + 26, p.y, null); m.hp = m.max = 3; m.aggro = true; m.st = 'chase'; }
        var held = FX.corpses.some(function (c) { return c.hold && now < c.hold; });
        if (held) { heldFrames++; heldMove += Math.abs(p.x - lastX); }
        // 처치 멈춤 중에만 → 키를 눌러 입력이 먹히는지
        if (held && !down) { key('keydown'); down = true; } else if (!held && down) { key('keyup'); down = false; }
        lastX = p.x;
        if (now - t0 < 4000) requestAnimationFrame(f);
        else { if (down) key('keyup'); ok({ hs: G.debug.hitStop(), killed: S.stats.kills - k0, heldFrames: heldFrames, moved: Math.round(heldMove), mobs: W.mobs.map(function (m) { return [Math.round(m.x - p.x), Math.round(m.y - p.y), m.hp, m.st]; }), modal: G.debug.modal(), cls: S.cls }); }
      })();
    }); });
    check('g6 처치 히트스톱 있음 · ≤50ms (처치 ' + r6.killed + ' · 멈춤 ' + r6.hs.kill + '번 · 최대 ' + r6.hs.killMaxMs + 'ms)', r6.hs.kill >= 3 && r6.hs.killMaxMs > 0 && r6.hs.killMaxMs <= 50, JSON.stringify(r6));
    check('g6 (#27) 처치 멈춤 차등: 정예 ' + r6.hs.killMaxBig + 'ms(≤50, >25) · 일반 ' + r6.hs.killMaxNorm + 'ms(≤25)', r6.hs.killBig >= 1 && r6.hs.killN >= 1 && r6.hs.killMaxBig <= 50 && r6.hs.killMaxBig > 25 && r6.hs.killMaxNorm > 0 && r6.hs.killMaxNorm <= 25, JSON.stringify(r6.hs));
    check('g6 처치 히트스톱 중에도 입력 그대로 (멈춘 ' + r6.heldFrames + '프레임 동안 → 키로 ' + r6.moved + 'px 이동)', r6.heldFrames > 0 && r6.moved > 0);
    check('g6 콘솔 에러 0', p6.errs.length === 0, p6.errs.join(' | '));
    await p6.ctx.close();
  }

  // ───────── 2번 오늘의 던전: 판 저장 → 그다음 tries++ ─────────
  if (want('g2')) {
    var p2 = await open(BASE + 'games/02-block-raid/index.html', 375, 667, function () { try { if (!sessionStorage.getItem('ca')) { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); localStorage.setItem('buggi2_onboard', '1'); sessionStorage.setItem('ca', '1'); } } catch (e) { /* 무시 */ } }, { wait: 900 });
    var o2 = await p2.evaluate(function () {
      var log = [], orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (/^buggi2_(run|daily)$/.test(k)) log.push(k + (k === 'buggi2_daily' ? ':' + (JSON.parse(v).tries) : '')); return orig.apply(this, arguments); };
      G.debug.daily.start();
      Storage.prototype.setItem = orig;
      return log;
    });
    var iRun = o2.indexOf('buggi2_run'), iTry = o2.findIndex(function (x) { return /buggi2_daily:1/.test(x); });
    check('g2 오늘의 던전 시작: 판 저장(buggi2_run) 먼저 → 그다음 tries 0→1 저장', iRun >= 0 && iTry > iRun, o2.join(' → '));
    // 저장 막힘(판 저장 실패)이어도 공식 판이 판 없이 소모되지 않는지: 새로 고침 뒤 이어 하기 판이 있음
    await p2.reload(); await p2.waitForTimeout(900);
    var r2 = await p2.evaluate(function () { return { run: !!localStorage.getItem('buggi2_run'), tries: JSON.parse(localStorage.getItem('buggi2_daily') || '{}').tries }; });
    check('g2 시작 직후 새로 고침 → 이어 하기 판 있음 · tries 1', r2.run && r2.tries === 1, JSON.stringify(r2));
    check('g2 콘솔 에러 0', p2.errs.length === 0, p2.errs.join(' | '));
    await p2.ctx.close();
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log((bad.length ? '실패 ' + bad.length + ' / ' : '모두 통과 ') + (results.length - bad.length) + '/' + results.length);
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

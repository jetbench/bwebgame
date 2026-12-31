/* 회의 #16 (스프린트 #15) 완료 기준 자동 확인 (file://, 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint15-check.js [--shots docs/sprint15-shots] [--only 1,2,...]
 * ① 허브 띠 3칸 375·360 잘림 없음, 5번 칸 → games/05-block-jigsaw/#daily (devnow 전달)
 * ② 5번 ✓·도장은 buggi5_daily.done === true 일 때만 (진행 중 = 이어하기, 연습 판 제외)
 * ③ 1/1 23:58 시작 → 1/2 00:03 완성 = 1/1 도장 / 12/31 시작 → 1/1 완성 = 1/1 도장 없음
 * ④ storage 감시(다른 탭에서 buggi5_* 바뀌면 다시 그림) · 복사 글 🧩 줄
 * ⑤ 힌트 쓰고 처음부터 → 「힌트 다 씀」·시간 유지, 「힌트 없이」 별 안 열림 / 공식 데일리는 다른 그림을 하고 와도 같은 판·힌트·시간
 * ⑥ 확인 창 「이어하던 그림이 있어요」: 이어하기 → 새로고침해도 원래 판, 배경 탭 = 취소, 새로 시작 = 새 판, 허브 #daily 진입은 일반 판을 안 지움
 * ⑦ 트레이 미니 칸 ≥ 판 칸 70% (긴 막대 예외는 수치 기록), 슬롯 ≥ 44px, 쪽 넘기기, 360×640 겹침 없음, 일시정지 44px 원
 * ⑧ 1·3번 칸 기존 동작 (done 만 ✓, 3번 이어하기) */
'use strict';
var path = require('path'), fs = require('fs');
function loadPw() { var t = [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean); for (var i = 0; i < t.length; i++) { try { return require(t[i]); } catch (e) { /* 다음 */ } } console.error('playwright-core 없음 (PW_CORE)'); process.exit(2); }
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try { var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse(); for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; } } catch (e) { /* 없음 */ }
  return undefined;
}
var args = process.argv.slice(2), si = args.indexOf('--shots'), SHOTS = si >= 0 ? args[si + 1] : null;
var ONLY = (function () { var i = args.indexOf('--only'); return i >= 0 ? args[i + 1].split(',') : null; })();
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var HUB = BASE + 'index.html', JIG = BASE + 'games/05-block-jigsaw/index.html';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
async function shot(page, n, full) { if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot({ path: path.resolve(ROOT, SHOTS, n + '.png'), fullPage: !!full }); } }
function run(n) { return !ONLY || ONLY.indexOf(String(n)) >= 0; }

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function fresh(w, h) {
    var ctx = await browser.newContext({ viewport: { width: w || 375, height: h || 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.addInitScript(function () {
      var f = CanvasRenderingContext2D.prototype.fillText;
      window.__txt = [];
      CanvasRenderingContext2D.prototype.fillText = function (s) { if (window.__txt.length > 4000) window.__txt.splice(0, 2000); window.__txt.push(String(s)); return f.apply(this, arguments); };
    });
    var page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
    page.errs = errs; page.ctx = ctx;
    return page;
  }
  async function open(p, url, w) { await p.goto('about:blank'); await p.goto(url); await p.waitForTimeout(w == null ? 450 : w); }
  async function setLS(p, kv) { await p.evaluate(function (kv) { Object.keys(kv).forEach(function (k) { if (kv[k] === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof kv[k] === 'string' ? kv[k] : JSON.stringify(kv[k])); }); }, kv); }
  function hubInfo() {
    var a = [].slice.call(document.querySelectorAll('#today a.dly')), nav = document.getElementById('today');
    var nr = nav.getBoundingClientRect();
    return {
      tiles: a.map(function (e) {
        var r = e.getBoundingClientRect(), inner = [].slice.call(e.querySelectorAll('.t, .s'));
        var clip = e.scrollWidth > e.clientWidth + 1 || inner.some(function (s) { var q = s.getBoundingClientRect(); return q.right > r.right - 1 || q.left < r.left; });
        return { href: e.getAttribute('href'), t: e.querySelector('.t').innerText, s: e.querySelector('.s').innerText, cls: e.className, clip: clip, w: Math.round(r.width), top: Math.round(r.top), right: Math.round(r.right) };
      }),
      navRight: Math.round(nr.right), vw: window.innerWidth, docW: document.documentElement.scrollWidth,
      cp: [].slice.call(document.querySelectorAll('#today button.cp')).filter(function (b) { return b.offsetParent; }).map(function (b) { var r = b.getBoundingClientRect(); return { cls: b.className, w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) }; }),
      stamps: [].map.call(document.querySelectorAll('#today .stamps > span'), function (s) { return s.className.replace(' now', '').trim() || '-'; }),
      share: window.BUGGI_TODAY && window.BUGGI_TODAY.shareText(window.BUGGI_TODAY.state())
    };
  }
  async function hub(p, dev, ls) {
    if (ls) { await open(p, HUB + '?devnow=' + dev, 50); await setLS(p, ls); }
    await open(p, HUB + '?devnow=' + dev);
    return p.evaluate(hubInfo);
  }
  function txt(p) { return p.evaluate(function () { var t = window.__txt.slice(-300); window.__txt.length = 0; return t; }); }
  async function frame(p, n) { await p.waitForTimeout((n || 3) * 40); }
  var p, h, r;
  var DONE5 = { date: '2027-01-01', plays: 1, done: true, stars: [true, true, false], time: 92, hint: false, pieces: 9, diff: 0 };

  // ── ① 띠 3칸 375·360 + #daily·devnow ──
  if (run(1)) {
    for (var wi = 0; wi < 3; wi++) {
      var W = [375, 360, 320][wi];
      p = await fresh(W, 667);
      h = await hub(p, '2027-01-01T09:00', { buggi1_daily: { date: '2027-01-01', best: 12340, done: 1 }, buggi3_daily: { date: '2027-01-01', best: { ok: false, score: 0, gems: 3 } }, buggi5_daily: DONE5, buggi_hub_stamp: null });
      // 회의 #18 (스프린트 #17): 7번 칸이 붙어 4칸 → 420px 이하는 2×2 (줄 수 대신 잘림·넘침만 봄)
      var clip = h.tiles.filter(function (t) { return t.clip; }).length, oneRow = h.tiles.length === 4 && h.tiles[0].top === h.tiles[1].top && h.tiles[2].top === h.tiles[3].top;
      check('(①' + W + ') 띠 4칸(2×2)·잘림 없음·가로 넘침 없음 (가장 긴 글: 12,340점 · 귀환 못 함 · ⭐2 1:32)', h.tiles.length === 4 && !clip && oneRow && h.docW <= h.vw && h.tiles[3].right <= h.navRight,
        h.tiles.map(function (t) { return t.t + '|' + t.s + ' w' + t.w; }).join(' / ') + ' docW ' + h.docW);
      check('(①' + W + ') 복사 버튼은 머리글에 (34px 이상)', h.cp.length === 1 && /hdcp/.test(h.cp[0].cls) && h.cp[0].h >= 34, JSON.stringify(h.cp));
      await shot(p, 'hub-' + W + '-done');
      if (W === 375) {
        h = await hub(p, '2027-01-01T09:00', { buggi1_daily: null, buggi3_daily: null, buggi5_daily: null, buggi3_daily_run: null, buggi5_run_daily: null });
        await shot(p, 'hub-375-empty');
        var t5 = h.tiles[2];
        check('(①c) 5번 칸 href = games/05-block-jigsaw/index.html?devnow=…#daily, 1/1 이름 「새해 첫 그림」', /^games\/05-block-jigsaw\/index\.html\?devnow=2027-01-01T09%3A00#daily$/.test(t5.href) && /🧩/.test(t5.t) && t5.s === '▶ 시작',
          t5.href + ' ' + t5.t + ' ' + t5.s);
        await p.click('#today a.dly >> nth=2'); await p.waitForTimeout(700);
        r = await p.evaluate(function () { return { url: location.href, scr: G.S.screen, daily: G.S.run && G.S.run.daily, today: G.daily.today() }; });
        check('(①d) 탭 → 5번 오늘의 그림 바로 시작, devnow 이어짐', r.scr === 'play' && r.daily === '2027-01-01' && r.today === '2027-01-01', JSON.stringify(r));
      }
      await p.ctx.close();
    }
    p = await fresh(800, 800);
    h = await hub(p, '2027-01-01T09:00', { buggi5_daily: DONE5 });
    check('(①e) 넓은 화면(800px): 4칸 + 복사 버튼 한 줄, 긴 제목 「새해 첫 그림」', h.tiles.length === 4 && h.tiles.every(function (t) { return t.top === h.tiles[0].top; }) && h.cp.length === 1 && /rowcp/.test(h.cp[0].cls) && /새해 첫 그림/.test(h.tiles[2].t) && !h.tiles.some(function (t) { return t.clip; }), h.tiles.map(function (t) { return t.t; }).join(' / '));
    h = await hub(p, '2027-01-05T09:00', {});
    check('(①f) 1/1 아닌 날 이름 「오늘의 그림」', /오늘의 그림/.test(h.tiles[2].t), h.tiles[2].t);
    await shot(p, 'hub-800');
    await p.ctx.close();
  }

  // ── ② done 만 ✓·도장 ──
  if (run(2)) {
    p = await fresh();
    var base = { buggi1_daily: null, buggi3_daily: null, buggi3_daily_run: null, buggi_hub_stamp: null };
    h = await hub(p, '2027-01-02T10:00', Object.assign({}, base, { buggi5_daily: { date: '2027-01-02', plays: 1, done: false }, buggi5_run_daily: null }));
    check('(②a) 시작만(plays 1, done false, 이어하기 판 없음) → 「▶ 시작」, 도장 없음', h.tiles[2].s === '▶ 시작' && h.stamps.indexOf('on') < 0, h.tiles[2].s + ' ' + h.stamps.join(','));
    // 실제 게임으로 공식 판 진행 → 이어하기
    await open(p, JIG + '?devnow=2027-01-02T10:00#daily', 600);
    await p.evaluate(function () { G.debug.solve(2); }); await p.waitForTimeout(200);
    h = await hub(p, '2027-01-02T10:01');
    check('(②b) 오늘 공식 판 진행 중 → 「▶ 이어하기」(노랑), 도장 없음', h.tiles[2].s === '▶ 이어하기' && /mid/.test(h.tiles[2].cls) && h.stamps.indexOf('on') < 0, h.tiles[2].s + ' ' + h.stamps.join(','));
    h = await hub(p, '2027-01-02T10:01', { buggi5_run_daily: { pid: 0, seed: 1, daily: '2027-01-02', practice: true, t: 30, rot: [], place: [1] }, buggi5_daily: Object.assign({}, DONE5, { date: '2027-01-02', done: false }) });
    check('(②c) 연습 판(practice)은 이어하기로 안 셈', h.tiles[2].s === '▶ 시작', h.tiles[2].s);
    h = await hub(p, '2027-01-02T10:01', { buggi5_daily: Object.assign({}, DONE5, { date: '2027-01-01' }), buggi5_run_daily: null });
    check('(②d) 어제(1/1) done 기록 → 오늘 칸은 ✓ 아님, 1/1 칸은 소급 도장', h.tiles[2].s === '▶ 시작' && h.stamps[0] === 'on' && h.stamps[1] !== 'on', h.tiles[2].s + ' ' + h.stamps.join(','));
    h = await hub(p, '2027-01-02T10:01', { buggi5_daily: Object.assign({}, DONE5, { date: '2027-01-02', done: 1 }), buggi_hub_stamp: null });
    check('(②e) done 이 true 가 아니면(1 등) ✓·도장 없음', h.tiles[2].s === '▶ 시작' && h.stamps.indexOf('on') < 0, h.tiles[2].s + ' ' + h.stamps.join(','));
    h = await hub(p, '2027-01-02T10:01', { buggi5_daily: Object.assign({}, DONE5, { date: '2027-01-02' }), buggi_hub_stamp: null });
    check('(②f) done === true → 「✓ ⭐2 1:32」 + 오늘 도장', h.tiles[2].s === '✓ ⭐2 1:32' && /done/.test(h.tiles[2].cls) && h.stamps[1] === 'on', h.tiles[2].t + ' ' + h.tiles[2].s + ' ' + h.stamps.join(','));
    await shot(p, 'hub-375-5done');
    await p.ctx.close();
  }

  // ── ③ 자정 넘김 ──
  if (run(3)) {
    async function across(startAt, endAt, hubAt) {
      var q = await fresh();
      await open(q, HUB, 50); await setLS(q, { buggi_hub_stamp: null, buggi5_daily: null, buggi5_run_daily: null });
      await open(q, JIG + '?devnow=' + startAt + '#daily', 600);
      await q.evaluate(function (e) { G.debug.solve(2); G.daily.setDevNow(e); }, endAt);
      await q.waitForTimeout(150);
      await q.evaluate(function () { G.debug.solve(); }); await q.waitForTimeout(200);
      var rec = await q.evaluate(function () { return JSON.parse(localStorage.getItem('buggi5_daily')); });
      var hh = await hub(q, hubAt);
      await q.ctx.close();
      return { rec: rec, h: hh };
    }
    r = await across('2027-01-01T23:58', '2027-01-02T00:03', '2027-01-02T00:05');
    check('(③a) 1/1 23:58 시작 → 1/2 00:03 완성 = 기록 date 1/1, 1/1 칸 도장, 1/2 칸 빈칸·5번 오늘 칸 ✓ 아님', r.rec && r.rec.date === '2027-01-01' && r.rec.done === true && r.h.stamps[0] === 'on' && r.h.stamps[1] !== 'on' && r.h.tiles[2].s === '▶ 시작',
      JSON.stringify(r.rec && { date: r.rec.date, done: r.rec.done }) + ' ' + r.h.stamps.join(',') + ' ' + r.h.tiles[2].s);
    r = await across('2026-12-31T23:58', '2027-01-01T00:03', '2027-01-01T00:05');
    check('(③b) 12/31 23:58 시작 → 1/1 00:03 완성 = 1/1 도장 없음, 1/1 칸 「▶ 시작」', r.rec && r.rec.date === '2026-12-31' && r.h.stamps.indexOf('on') < 0 && r.h.tiles[2].s === '▶ 시작',
      JSON.stringify(r.rec && { date: r.rec.date, done: r.rec.done }) + ' ' + r.h.stamps.join(',') + ' ' + r.h.tiles[2].s);
  }

  // ── ④ storage 감시 · 복사 글 ──
  if (run(4)) {
    p = await fresh();
    h = await hub(p, '2027-01-03T10:00', { buggi1_daily: null, buggi3_daily: null, buggi5_daily: null, buggi5_run_daily: null, buggi5_run: null });
    var src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    check('(④a) storage 감시 정규식에 buggi5_daily · buggi5_run(_daily)', /5_daily\|5_run\(_daily\)\?/.test(src));
    var p2 = await p.ctx.newPage();
    await p2.goto(HUB + '?devnow=2027-01-03T10:00'); await p2.waitForTimeout(200);
    await setLS(p2, { buggi5_run_daily: { pid: 0, seed: 1, daily: '2027-01-03', t: 12, rot: [], place: [{ x: 0, y: 0, r: 0 }] } });
    await p.waitForTimeout(250);
    var s1 = await p.evaluate(function () { return document.querySelectorAll('#today a.dly')[2].querySelector('.s').innerText; });
    await setLS(p2, { buggi5_daily: Object.assign({}, DONE5, { date: '2027-01-03' }) });
    await p.waitForTimeout(250);
    var s2 = await p.evaluate(function () { return document.querySelectorAll('#today a.dly')[2].querySelector('.s').innerText; });
    check('(④b) 다른 탭에서 buggi5_run_daily → 이어하기, buggi5_daily → ✓ (새로고침 없이)', s1 === '▶ 이어하기' && s2 === '✓ ⭐2 1:32', s1 + ' → ' + s2);
    await p.click('#today button.cp.hdcp'); await p.waitForTimeout(200);
    var cp = await p.evaluate(function () { return window.BUGGI_TODAY.lastCopy; });
    check('(④c) 복사 글에 🧩 줄 (했음 ⭐N m:ss / 아직)', /\n🧩 ⭐2 1:32\n/.test(cp || ''), JSON.stringify(cp));
    await setLS(p2, { buggi5_daily: null });
    await p.waitForTimeout(250);
    cp = await p.evaluate(function () { return window.BUGGI_TODAY.shareText(window.BUGGI_TODAY.state()); });
    check('(④d) 안 했으면 「🧩 아직」', /\n🧩 아직\n/.test(cp), JSON.stringify(cp));
    await p.ctx.close();
  }

  // ── ⑤ 처음부터·공식 데일리 이어하기 ──
  if (run(5)) {
    p = await fresh();
    await open(p, JIG, 50); await setLS(p, { buggi5_run: null, buggi5_run_daily: null, buggi5_daily: null, buggi5_stars: null, buggi5_onboard: '1' });
    await open(p, JIG + '?devnow=2027-01-03T10:00', 500);
    await p.evaluate(function () { G.debug.startPic(1); G.debug.useHint(); G.debug.solve(2); G.S.run.t = 40; });
    await p.evaluate(function () { G.debug.press('pause'); G.debug.press('restart'); G.debug.press('yes'); });
    await frame(p, 4); await txt(p); await frame(p, 3);
    var tx = await txt(p);
    r = await p.evaluate(function () { return { hint: G.S.run.hintUsed, hp: G.S.run.hintPiece, t: G.S.run.t, placed: G.S.run.place.filter(Boolean).length }; });
    check('(⑤a) 힌트 쓰고 처음부터 → hintUsed·hintPiece·시간 유지, 조각만 트레이로, 힌트 버튼 「다 씀」 그대로', r.hint && r.t >= 40 && r.placed === 0 && tx.some(function (s) { return /^힌트 (0|다 씀)$/.test(s); }), JSON.stringify(r));
    await shot(p, 'jig-restart-hint');
    await p.evaluate(function () { G.debug.solve(); }); await p.waitForTimeout(150);
    r = await p.evaluate(function () { return G.S.result && G.S.result.stars; });
    check('(⑤b) 그 판을 끝내도 「힌트 없이」 별 안 열림', r && r[0] === true && r[1] === false, JSON.stringify(r));
    // 공식 데일리 → 다른 그림 → 다시 오늘의 그림
    await open(p, JIG + '?devnow=2027-01-03T10:00#daily', 600);
    await p.evaluate(function () { G.debug.useHint(); G.debug.solve(3); G.S.run.t = 55; G.debug.press('pause'); G.debug.press('toSelect'); });
    var d0 = await p.evaluate(function () { return { seed: G.S.savedDaily.seed, pid: G.S.savedDaily.pid, place: JSON.stringify(G.S.savedDaily.place) }; });
    await p.evaluate(function () { G.debug.startPic(4); G.debug.solve(1); G.debug.press('pause'); G.debug.press('toSelect'); G.debug.press('back'); });
    await open(p, JIG + '?devnow=2027-01-03T11:00', 500);
    await p.evaluate(function () { G.debug.press('daily'); });
    r = await p.evaluate(function () { var x = G.S.run; return { seed: x.seed, pid: x.pid, place: JSON.stringify(x.place), hint: x.hintUsed, t: x.t, practice: !!x.practice, plays: JSON.parse(localStorage.getItem('buggi5_daily')).plays, normal: G.S.saved && G.S.saved.pid }; });
    check('(⑤c) 다른 그림을 하고 새로고침 뒤 다시 오늘의 그림 → 같은 판·같은 힌트·시간 이어서, 공식(연습 아님), plays 1, 일반 판도 남음',
      r.seed === d0.seed && r.pid === d0.pid && r.place === d0.place && r.hint && r.t >= 55 && !r.practice && r.plays === 1 && r.normal === 4, JSON.stringify({ seed: r.seed, hint: r.hint, t: r.t, plays: r.plays, normal: r.normal }));
    await p.evaluate(function () { G.debug.press('pause'); G.debug.press('restart'); G.debug.press('yes'); G.debug.solve(); });
    await p.waitForTimeout(150);
    r = await p.evaluate(function () { return JSON.parse(localStorage.getItem('buggi5_daily')); });
    check('(⑤d) 공식 데일리 처음부터 → 끝 = 기록 hint true·「힌트 없이」 별 없음·시간 이어짐', r.done === true && r.hint === true && r.stars[1] === false && r.time >= 55, JSON.stringify(r));
    await p.ctx.close();
  }

  // ── ⑥ 확인 창 ──
  if (run(6)) {
    p = await fresh(360, 640);
    await open(p, JIG, 50); await setLS(p, { buggi5_run: null, buggi5_run_daily: null, buggi5_daily: null, buggi5_stars: '[1,1,1,0,0,0,0,0,0,0,0,0]', buggi5_onboard: '1' });
    await open(p, JIG + '?devnow=2027-01-03T10:00', 500);
    await p.evaluate(function () { G.debug.startPic(0); G.debug.solve(3); G.S.run.t = 92; G.debug.press('pause'); G.debug.press('toSelect'); });
    var keep = await p.evaluate(function () { return JSON.stringify(G.S.saved.place); });
    await p.evaluate(function () { G.debug.startPic(3); }); await frame(p, 3); await txt(p); await frame(p, 3);
    tx = await txt(p);
    r = await p.evaluate(function () { return { ask: G.debug.ask, scr: G.S.screen, confirmFn: typeof window.__confirmUsed }; });
    check('(⑥a) 일반 판 있는데 다른 그림 → 캔버스 확인 창 (제목·「이름 · 난이도 · n/m칸 · 1:32」·경고·이어하기·새로 시작·×)',
      r.ask && r.scr === 'select' && /^.+ · .+ · \d+\/\d+칸 · 1:32$/.test(r.ask.info) && ['이어하던 그림이 있어요', '새로 시작하면 이어하던 판은 사라져요', '이어하기', '새로 시작', '×'].every(function (s) { return tx.indexOf(s) >= 0; }),
      r.ask && r.ask.info);
    await shot(p, 'jig-ask-360');
    // 배경 탭 = 취소 (실제 탭)
    async function tapL(x, y) { var b = await p.evaluate(function (q) { var r = document.getElementById('game').getBoundingClientRect(); return [r.left + q[0] * r.width / 360, r.top + q[1] * r.height / 640]; }, [x, y]); await p.mouse.click(b[0], b[1]); await p.waitForTimeout(120); }
    await tapL(180, 90);
    r = await p.evaluate(function () { return { ask: !!G.S.ask, scr: G.S.screen }; });
    check('(⑥b) 배경 탭 = 취소 (그림 고르기 그대로)', !r.ask && r.scr === 'select', JSON.stringify(r));
    await p.evaluate(function () { G.debug.startPic(3); }); await frame(p, 2);
    await tapL(180, 300);   // 카드 글자 자리 → 그대로
    var still = await p.evaluate(function () { return !!G.S.ask; });
    await tapL(180, 350);   // 이어하기 (y0 180 + 146 + 24)
    r = await p.evaluate(function () { return { ask: !!G.S.ask, scr: G.S.screen, pid: G.S.run && G.S.run.pid, place: JSON.stringify(G.S.run.place) }; });
    check('(⑥c) 카드 몸통 탭은 그대로, 「이어하기」 탭 → 원래 판(0번) 그대로', still && !r.ask && r.scr === 'play' && r.pid === 0 && r.place === keep, JSON.stringify({ still: still, scr: r.scr, pid: r.pid }));
    await open(p, JIG + '?devnow=2027-01-03T10:05', 500);
    r = await p.evaluate(function () { return { pid: G.S.saved && G.S.saved.pid, place: G.S.saved && JSON.stringify(G.S.saved.place) }; });
    check('(⑥d) 새로고침해도 원래 판(이어하기 = 0번, 놓은 조각 같음)', r.pid === 0 && r.place === keep, JSON.stringify(r.pid));
    await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    await p.evaluate(function () { G.debug.press('pause'); G.debug.press('toSelect'); G.debug.startPic(3); });
    await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    r = await p.evaluate(function () { return { ask: !!G.S.ask, pid: G.S.run.pid }; });
    check('(⑥e) 기본 포커스 = 이어하기 (Enter)', !r.ask && r.pid === 0, JSON.stringify(r));
    await p.evaluate(function () { G.debug.press('pause'); G.debug.press('toSelect'); G.debug.startPic(3); }); await frame(p, 2);
    await tapL(180, 410);   // 새로 시작 (y0 180 + 208 + 22)
    r = await p.evaluate(function () { return { ask: !!G.S.ask, pid: G.S.run.pid, saved: G.S.saved && G.S.saved.pid }; });
    check('(⑥f) 「새로 시작」 → 새 그림(3번), 이어하기 칸도 새 판', !r.ask && r.pid === 3 && r.saved === 3, JSON.stringify(r));
    await p.evaluate(function () { G.debug.solve(1); G.debug.press('pause'); G.debug.press('toSelect'); G.debug.startPic(5); }); await frame(p, 2);
    await tapL(306, 206);   // ×
    r = await p.evaluate(function () { return { ask: !!G.S.ask, scr: G.S.screen }; });
    var noProg = await p.evaluate(function () { G.debug.startPic(5); G.debug.press('askNew'); G.debug.press('pause'); G.debug.press('toSelect'); G.debug.startPic(6); return { ask: !!G.S.ask, pid: G.S.run.pid }; });
    check('(⑥g) × = 취소 · 놓은 조각 없는 판은 확인 없이 바로', !r.ask && r.scr === 'select' && !noProg.ask && noProg.pid === 6, JSON.stringify([r, noProg]));
    // 허브 #daily 진입은 일반 판을 안 지움
    await p.evaluate(function () { G.debug.solve(2); G.debug.press('pause'); G.debug.press('toSelect'); });
    await open(p, JIG + '?devnow=2027-01-03T10:10#daily', 600);
    r = await p.evaluate(function () { return { scr: G.S.screen, daily: G.S.run.daily, normal: JSON.parse(localStorage.getItem('buggi5_run') || 'null'), ask: !!G.S.ask }; });
    check('(⑥h) 허브 #daily 진입 → 오늘의 그림 시작, 일반 판(buggi5_run 6번) 그대로', r.scr === 'play' && r.daily === '2027-01-03' && r.normal && r.normal.pid === 6 && !r.ask, JSON.stringify({ scr: r.scr, normal: r.normal && r.normal.pid }));
    var src5 = fs.readdirSync(path.join(ROOT, 'games/05-block-jigsaw/js')).map(function (f) { return fs.readFileSync(path.join(ROOT, 'games/05-block-jigsaw/js', f), 'utf8'); }).join('\n');
    check('(⑥i) 브라우저 confirm() 안 씀', !/\bconfirm\s*\(/.test(src5));
    // 옛 저장 옮기기
    await setLS(p, { buggi5_run: JSON.parse(JSON.stringify(await p.evaluate(function () { return localStorage.getItem('buggi5_run_daily'); }))), buggi5_run_daily: null });
    await open(p, JIG + '?devnow=2027-01-03T10:12', 400);
    r = await p.evaluate(function () { return { n: localStorage.getItem('buggi5_run'), d: JSON.parse(localStorage.getItem('buggi5_run_daily') || 'null') }; });
    check('(⑥j) 옛 저장(오늘의 그림이 buggi5_run 에) → buggi5_run_daily 로 옮김', r.n === null && r.d && r.d.daily === '2027-01-03', JSON.stringify({ n: r.n, d: r.d && r.d.daily }));
    if (errs5(p)) check('(⑥k) 콘솔 에러 0', false, p.errs.join(' | ')); else check('(⑥k) 콘솔 에러 0', true);
    await p.ctx.close();
  }
  function errs5(q) { return q.errs.length > 0; }

  // ── ⑦ 트레이 ──
  if (run(7)) {
    p = await fresh(360, 640);
    await open(p, JIG, 50); await setLS(p, { buggi5_run: null, buggi5_run_daily: null, buggi5_onboard: '1' });
    await open(p, JIG + '?devnow=2027-01-03T10:00', 500);
    var all = [];
    for (var pid = 0; pid < 12; pid++) {
      r = await p.evaluate(function (pid) {
        G.debug.startPic(pid, 7); G.S.ask = null;
        var l = G.debug.layout(), t = G.debug.tray(), pz = G.core.puzzle(G.S.run);
        return { pid: pid, cs: l.cs, board: [l.x, l.y, l.w, l.h], slot: G.debug.slotRect(0), per: t.per, tray: t.rect, pages: t.pages, minis: pz.pieces.map(function (pc, i) { var b = G.core.bbox(pc.cells); return { i: i, ms: Math.min(t.mini(pc.cells), t.mini(G.core.rot(pc.cells, 1))), long: Math.max(b.w, b.h) }; }) };
      }, pid);
      all.push(r);
    }
    var worst = 1, lowLong = [], fail = [];
    all.forEach(function (a) {
      a.minis.forEach(function (m) {
        var k = m.ms / a.cs;
        if (m.long >= 4) lowLong.push(a.pid + ':' + m.long + '칸 ' + Math.round(k * 100) + '%');
        else { worst = Math.min(worst, k); if (k < 0.7) fail.push(a.pid + ':' + m.i + ' ' + m.ms + '/' + a.cs); }
      });
    });
    check('(⑦a) 트레이 미니 칸 ≥ 판 칸 70% (긴 4~5칸 막대 제외, 12그림 전부)', !fail.length, '최저 ' + Math.round(worst * 100) + '% ' + fail.slice(0, 5).join(', '));
    console.log('     긴 막대 예외: ' + (lowLong.length ? lowLong.join(', ') : '없음'));
    var s0 = all[0].slot;
    check('(⑦b) 트레이 슬롯 ≥ 44×44', s0.w >= 44 && s0.h >= 44, s0.w.toFixed(1) + '×' + s0.h.toFixed(1) + ' (한 쪽 ' + all[0].per + '칸)');
    var ov = all.filter(function (a) { return a.board[1] + a.board[3] > a.tray[1] || a.tray[1] + a.tray[3] > 588; });
    check('(⑦c) 360×640 판·트레이·아래 줄 겹침 없음 (12그림)', !ov.length, 'tray ' + JSON.stringify(all[0].tray) + ' ' + ov.map(function (a) { return a.pid; }).join(','));
    // 쪽 넘기기
    var mp = all.reduce(function (m, a) { return a.pages > m.pages ? a : m; }, all[0]);
    r = await p.evaluate(function (pid) {
      G.debug.startPic(pid, 7); G.S.ask = null;
      var a = G.debug.trayList().slice(0, 1)[0]; G.debug.press('next');
      var pg = G.S.trayPage; G.debug.press('prev');
      return { np: G.debug.tray().pages, after: pg, back: G.S.trayPage };
    }, mp.pid);
    check('(⑦d) 쪽 넘기기 ‹ › 동작', mp.pages === 1 || (r.after === 1 && r.back === 0), JSON.stringify(r) + ' pid ' + mp.pid);
    await p.evaluate(function () { G.debug.startPic(11, 7); G.S.ask = null; });
    await frame(p, 3); await shot(p, 'jig-tray-360');
    r = await p.evaluate(function () { var b = G.S.buttons.filter(function (x) { return x.id === 'pause' || x.id === 'hint'; }); return b.map(function (x) { return [x.id, x.w, x.h, x.round || 0]; }); });
    check('(⑦e) 일시정지 버튼 44px 원', r.some(function (x) { return x[0] === 'pause' && x[1] === 44 && x[2] === 44 && x[3]; }), JSON.stringify(r));
    await p.evaluate(function () { G.debug.useHint(); }); await frame(p, 3); await txt(p); await frame(p, 2);
    tx = await txt(p);
    check('(⑦f) 힌트 쓴 뒤 「힌트 다 씀」 (흐리게 아님)', tx.indexOf('힌트 다 씀') >= 0 && tx.indexOf('힌트 0') < 0);
    await frame(p, 20); await shot(p, 'jig-hint-used-360');
    await p.ctx.close();
  }

  // ── ⑧ 1·3번 기존 동작 ──
  if (run(8)) {
    p = await fresh();
    h = await hub(p, '2027-01-04T10:00', { buggi1_daily: { date: '2027-01-04', best: 500, done: 0 }, buggi3_daily: { date: '2027-01-04', plays: 1 }, buggi3_daily_run: { daily: '2027-01-04', turn: 3 }, buggi5_daily: null, buggi5_run_daily: null, buggi_hub_stamp: null });
    check('(⑧a) 1번 done 0 → 「▶ 지금 시작」, 3번 판 끊김 → 「▶ 이어하기」, 도장 없음', h.tiles[0].s === '▶ 지금 시작' && h.tiles[1].s === '▶ 이어하기' && h.stamps.indexOf('on') < 0, h.tiles.map(function (t) { return t.s; }).join(' / '));
    h = await hub(p, '2027-01-04T10:00', { buggi1_daily: { date: '2027-01-04', best: 500, done: 1 }, buggi3_daily: { date: '2027-01-04', best: { ok: true, score: 900, gems: 2 } } });
    check('(⑧b) 1번·3번 done → ✓ 점수, 1/4 도장, 링크 01-sky-raid/03-buggi-dig #daily', h.tiles[0].s === '✓ 500점' && h.tiles[1].s === '✓ 900점' && h.stamps[3] === 'on' && /01-sky-raid\/index\.html\?devnow=.*#daily$/.test(h.tiles[0].href) && /03-buggi-dig\/index\.html\?devnow=.*#daily$/.test(h.tiles[1].href),
      h.tiles.map(function (t) { return t.s; }).join(' / ') + ' ' + h.stamps.join(','));
    check('(⑧c) 복사 글 1·3번 줄 그대로', /\n🛩️ 500점\n⛏️ 900점 💎2\n🧩 아직\n/.test(h.share), JSON.stringify(h.share));
    check('(⑧d) 허브 콘솔 에러 0', !p.errs.length, p.errs.join(' | '));
    await p.ctx.close();
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log('\n' + (results.length - bad.length) + ' / ' + results.length + ' 통과');
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

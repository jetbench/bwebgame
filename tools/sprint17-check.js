/* 회의 #18 (스프린트 #17) 완료 기준 자동 확인 (file://, 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint17-check.js [--shots docs/sprint17-shots] [--only week,jig] [--prod https://jetbench.github.io/bwebgame/]
 * week  ④ 첫 주 기록 카드: ?devnow 1/7 23:58(안 뜸) · 1/8 00:01(뜸, 1회) · 1/9(새 방문 뜸 / 본 뒤 다시 보기) · 1/15(안 뜸) · 도장 0개(안 뜸) · 7칸 배지 · PNG 1080×1350 · 글 복사 · 탓하는 문구 없음
 * jig   ⑨ 5번 hasProgress(회전·시간) ⑩ 힌트 다 씀 → 다시 반짝 + 토스트 + 소리 ⑪ v0.1.1
 * (스프린트 #22) hub·chalk 는 tools/check-all.js 가 대신함. (2027-01-03) 7번 게임 종료 → hub·chalk 검사는 지움, 첫 주 카드에 ✏️ 줄 없음 확인.
 * --prod: 운영 주소에서 모든 게임 G.debug === undefined, 페이지 200 */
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
var SHOTS = arg('--shots'), ONLY = arg('--only') ? arg('--only').split(',') : ['week', 'jig'], PROD = arg('--prod');
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var HUB = BASE + 'index.html', JIG = BASE + 'games/05-block-jigsaw/index.html';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function run(n) { return !ONLY || ONLY.indexOf(n) >= 0; }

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
  async function shot(page, n, opt) { if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot(Object.assign({ path: path.resolve(ROOT, SHOTS, n + '.png') }, opt || {})); } }
  async function open(p, url, w) { await p.goto('about:blank'); await p.goto(url); await p.waitForTimeout(w == null ? 450 : w); }
  async function setLS(p, kv) { await p.evaluate(function (kv) { Object.keys(kv).forEach(function (k) { if (kv[k] === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof kv[k] === 'string' ? kv[k] : JSON.stringify(kv[k])); }); }, kv); }
  async function clearLS(p) { await p.evaluate(function () { localStorage.clear(); }); }
  function hubInfo() {
    var a = [].slice.call(document.querySelectorAll('#today a.dly'));
    return {
      tiles: a.map(function (e) {
        var r = e.getBoundingClientRect(), inner = [].slice.call(e.querySelectorAll('.t, .s'));
        var clip = e.scrollWidth > e.clientWidth + 1 || inner.some(function (s) { var q = s.getBoundingClientRect(); return q.right > r.right - 1 || q.left < r.left || s.scrollWidth > s.clientWidth + 1; });
        return { href: e.getAttribute('href'), t: e.querySelector('.t').innerText, s: e.querySelector('.s').innerText, clip: clip, w: Math.round(r.width), right: Math.round(r.right) };
      }),
      vw: window.innerWidth, docW: document.documentElement.scrollWidth,
      stamps: [].map.call(document.querySelectorAll('#today .stamps > span'), function (s) { return s.className.replace(' now', '').trim() || '-'; }),
      share: window.BUGGI_TODAY && window.BUGGI_TODAY.shareText(window.BUGGI_TODAY.state()),
      wk1: !!document.querySelector('.wk1'), wkBtn: !!document.querySelector('#today button.wk')
    };
  }
  async function hub(p, dev, ls, wait) {
    if (ls) { await open(p, HUB + '?devnow=' + dev, 50); await clearLS(p); await setLS(p, ls); }
    await open(p, HUB + '?devnow=' + dev, wait);
    return p.evaluate(hubInfo);
  }

  // ── week ④ ──
  if (run('week')) {
    var w = await fresh(375, 760);
    var base = { buggi_hub_stamp: ['2027-01-01', '2027-01-02', '2027-01-04'], buggisky_best: '12340', buggi7_best: '83', buggi5_best: JSON.stringify([0, 95, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) };
    var a = await hub(w, '2027-01-07T23:58', base);
    check('(④a) 1/7 23:58: 카드 안 뜸 · 다시 보기 없음 · 도장판 그대로', !a.wk1 && !a.wkBtn && a.stamps.filter(function (s) { return s === 'on'; }).length === 3, a.stamps.join(','));
    var b = await hub(w, '2027-01-08T00:01', null, 900);
    var card = await w.evaluate(function () {
      var c = document.querySelector('.wk1'); if (!c) return null;
      var cells = [].map.call(c.querySelectorAll('.row7 span'), function (s) { var st = getComputedStyle(s); return { cls: s.className, dash: st.borderTopStyle, op: +st.opacity }; });
      return { cells: cells, lines: [].map.call(c.querySelectorAll('li'), function (l) { return l.innerText.replace(/\s+/g, ' '); }), text: c.innerText, badge: !!c.querySelector('.badge'), bg: getComputedStyle(c.querySelector('.cd')).backgroundColor, seen: localStorage.getItem('buggi_hub_week1'), rect: c.querySelector('.cd').getBoundingClientRect().width };
    });
    check('(④b) 1/8 00:01: 첫 방문에 카드 뜸 (buggi_hub_week1 = 1)', b.wk1 && card && card.seen === '1');
    check('(④c) 7칸 도장판 · 빈 날 점선 · 도장 120ms 순차 연출 끝남', card && card.cells.length === 7 && card.cells.filter(function (c) { return /pop/.test(c.cls); }).length === 4 && card.cells.filter(function (c) { return c.cls === ''; }).every(function (c) { return c.dash === 'dashed'; }),
      card && card.cells.map(function (c) { return c.cls || c.dash; }).join(','));
    check('(④d) 게임별 최고 한 줄씩 (기록 있는 게임만: 1·5 — 종료된 7번 buggi7_best 는 안 나옴)', card && card.lines.length === 2 && /12,340점/.test(card.lines[0]) && /1:35/.test(card.lines[1]), card && card.lines.join(' / '));
    check('(④e) 남색 바탕 · 탓하는 문구 없음 · 7칸 아니면 배지 없음', card && card.bg === 'rgb(16, 21, 28)' && !/놓쳤|못 했|빠졌|아쉽|실패/.test(card.text) && !card.badge, card && card.bg);
    await shot(w, 'week-card-375');
    await w.evaluate(function () { document.querySelector('.wk1 .png').click(); });
    await w.waitForTimeout(400);
    var png = await w.evaluate(function () { return window.BUGGI_TODAY.lastPng; });
    check('(④f) 이미지 저장 PNG 1080×1350', png && png.w === 1080 && png.h === 1350 && png.len > 20000, JSON.stringify(png));
    await w.evaluate(function () { document.querySelector('.wk1 .txt').click(); });
    await w.waitForTimeout(200);
    var txt = await w.evaluate(function () { return window.BUGGI_TODAY.lastCopy; });
    check('(④g) 이모지 텍스트 복사', /첫 주 기록/.test(txt) && /🟧🟧🟪🟧⬜⬜⬜ 3\/7/.test(txt) && !/✏️|분필길/.test(txt), JSON.stringify(txt));
    await w.evaluate(function () { var b = document.querySelector('.today-box button'); if (b) b.click(); document.querySelector('.wk1 .x').click(); });
    var c2 = await hub(w, '2027-01-08T00:05');
    check('(④h) 다시 와도 또 안 뜸 · 머리글 「📅 첫 주」로 다시 보기', !c2.wk1 && c2.wkBtn);
    await w.evaluate(function () { document.querySelector('#today button.wk').click(); });
    await w.waitForTimeout(200);
    check('(④i) 다시 보기 → 카드', await w.evaluate(function () { return !!document.querySelector('.wk1'); }));
    await shot(w, 'week-band-375', { clip: { x: 0, y: 0, width: 375, height: 300 } });
    var d9 = await hub(w, '2027-01-09T12:00', base, 700);
    check('(④j) 1/9 처음 오는 사람(도장 있음) → 뜸', d9.wk1);
    var d9b = await hub(w, '2027-01-09T12:00', { buggi_hub_stamp: [] }, 500);
    check('(④k) 도장 0개 → 안 뜸 · 다시 보기 없음', !d9b.wk1 && !d9b.wkBtn);
    var d15 = await hub(w, '2027-01-15T09:00', base, 500);
    check('(④l) 1/15 → 안 뜸 · 다시 보기 없음', !d15.wk1 && !d15.wkBtn);
    var full = await hub(w, '2027-01-10T09:00', Object.assign({}, base, { buggi_hub_stamp: ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'] }), 1200);
    var badge = await w.evaluate(function () { var b = document.querySelector('.wk1 .badge'); return b && b.querySelector('img') && b.innerText; });
    check('(④m) 7칸 → 표하슬핑 배지', full.wk1 && !!badge, badge);
    await shot(w, 'week-card-full-375');
    await w.evaluate(function () { document.querySelector('.wk1 .png').click(); });
    await w.waitForTimeout(600);
    var png2 = await w.evaluate(function () { return window.BUGGI_TODAY.lastPng; });
    check('(④n) 7칸 PNG 도 1080×1350 (file:// 은 그림 없이 다시 그림)', png2 && png2.w === 1080 && png2.h === 1350, JSON.stringify(png2));
    // PNG 실제 모양 저장 (스샷용)
    if (SHOTS) {
      var dl = await w.evaluate(function () { return new Promise(function (res) { var a = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { HTMLAnchorElement.prototype.click = a; res(this.href); }; document.querySelector('.wk1 .png').click(); }); });
      fs.writeFileSync(path.resolve(ROOT, SHOTS, 'week-card-1080x1350.png'), Buffer.from(dl.split(',')[1], 'base64'));
    }
    for (var wi = 0; wi < 2; wi++) {
      var WW = [360, 320][wi], p2 = await fresh(WW, 640);
      await hub(p2, '2027-01-08T00:01', base, 900);
      var fit = await p2.evaluate(function () { var c = document.querySelector('.wk1 .cd'); var r = c.getBoundingClientRect(); return { ok: r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth, w: Math.round(r.width), btn: [].every.call(document.querySelectorAll('.wk1 button'), function (b) { var q = b.getBoundingClientRect(); return q.height >= 44 && q.width >= 44; }) }; });
      check('(④o' + WW + ') 카드 화면 안 · 단추 44px+', fit.ok && fit.btn, JSON.stringify(fit));
      if (WW === 320) await shot(p2, 'week-card-320');
      await p2.ctx.close();
    }
    check('(④) 콘솔 에러 0', w.errs.length === 0, w.errs.join(' | '));
    await w.ctx.close();
  }

  // ── jig ⑨~⑪ ──
  if (run('jig')) {
    var j = await fresh(375, 667);
    await open(j, JIG + '?devnow=2027-01-05T10:00', 400); await clearLS(j); await open(j, JIG + '?devnow=2027-01-05T10:00', 500);
    check('(⑪) 5번 버전 v0.1.1', await j.evaluate(function () { return G.CONFIG.version === 'v0.1.1' && window.__txt.some(function (s) { return /v0\.1\.1/.test(s); }); }));
    var r9 = await j.evaluate(function () {
      var D = G.debug, S = D.S, K = G.core, out = {};
      D.startPic(0); var run = S.run;
      run.t = 0; var pz = K.puzzle(run); run.rot[0] = (pz.pieces[0].start + 1) % 4;
      D.press('pause'); D.press('menuTitle'); S.screen = 'title';
      S.saved = run; S.run = null;
      D.startPic(1); out.rot = !!S.ask; S.ask = null;
      run.rot[0] = pz.pieces[0].start; run.t = 2.5; S.saved = run;
      D.startPic(1); out.time = !!S.ask; S.ask = null;
      run.t = 0; S.saved = run;
      D.startPic(1); out.none = !S.ask && S.run && S.run.pid === 1;
      return out;
    });
    check('(⑨) hasProgress: 회전 → 확인 창 · 시간 > 0 → 확인 창 · 아무것도 안 함 → 바로 시작', r9.rot && r9.time && r9.none, JSON.stringify(r9));
    var r10 = await j.evaluate(function () {
      var D = G.debug, S = D.S;
      D.startPic(2); S.ask = null;
      D.useHint(); var first = S.hint && S.hint.i, used = S.run.hintUsed;
      S.hint.t = 0; S.toast = null;
      D.useHint();
      return { used: used, again: S.hint && S.hint.i === first && S.hint.t > 0, toast: S.toast && S.toast.msg, snd: D.hintNo || 0 };
    });
    await j.waitForTimeout(120);
    check('(⑩) 「힌트 다 씀」 → 같은 힌트 칸 다시 반짝 + 「오늘 힌트는 다 썼어요」 + 소리', r10.used && r10.again && r10.toast === '오늘 힌트는 다 썼어요' && r10.snd === 1, JSON.stringify(r10));
    await shot(j, 'jig-hint-used-again-375');
    check('(⑨~⑪) 콘솔 에러 0', j.errs.length === 0, j.errs.join(' | '));
    await j.ctx.close();
  }

  // ── 운영 주소 ──
  if (PROD) {
    var pages = ['', 'games/01-sky-raid/', 'games/02-block-raid/', 'games/03-buggi-dig/', 'games/04-star-voyage/', 'games/05-block-jigsaw/', 'games/06-buggi-quest/'];
    var pp = await fresh(375, 667);
    for (var k = 0; k < pages.length; k++) {
      var resp = await pp.goto(PROD + pages[k] + '?bot=1&devnow=2027-01-08'); await pp.waitForTimeout(700);
      var dbg = await pp.evaluate(function () { return { g: !!window.G, debug: window.G ? typeof window.G.debug : 'nog', today: typeof window.BUGGI_TODAY }; });
      check('(prod) ' + (pages[k] || 'hub') + ' 200 · G.debug undefined', resp && resp.status() === 200 && dbg.debug !== 'object' && dbg.today === 'undefined', (resp && resp.status()) + ' ' + JSON.stringify(dbg));
    }
    var ver = await pp.evaluate(function () { return null; });
    await pp.ctx.close();
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log(bad.length ? bad.length + '개 실패' : '모두 통과 (' + results.length + '개)');
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

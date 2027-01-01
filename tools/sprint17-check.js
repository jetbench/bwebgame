/* 회의 #18 (스프린트 #17) 완료 기준 자동 확인 (file://, 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint17-check.js [--shots docs/sprint17-shots] [--only hub,week,chalk,jig] [--prod https://jetbench.github.io/bwebgame/]
 * hub   ① 띠 4칸(7번 칸 → games/07-buggi-chalk/#daily, devnow 전달) 375·360·320 잘림·가로 넘침 없음 ② 7번 ✓·도장은 buggi7_daily.done 만, date 로 소급 ③ 복사 글 ✏️ 줄
 * week  ④ 첫 주 기록 카드: ?devnow 1/7 23:58(안 뜸) · 1/8 00:01(뜸, 1회) · 1/9(새 방문 뜸 / 본 뒤 다시 보기) · 1/15(안 뜸) · 도장 0개(안 뜸) · 7칸 배지 · PNG 1080×1350 · 글 복사 · 탓하는 문구 없음
 * chalk ⑤ 3택1(웨이브 2·4 끝, 3축, 시드 같음, 카드 30vw·44px+, 1.2초 안) ⑥ 지난 몹은 길 유지 · 다시 이으면 복귀 ⑦ 비 금지 구역 365일 0건
 *       ⑧ 진 웨이브 💧 · 분필 100%+ · 비 뒤 취소 문구 · 낮은 점수 승리 win · 결과 빈 곳 톡 tries 그대로 · 흔들림 기본 약하게
 * jig   ⑨ 5번 hasProgress(회전·시간) ⑩ 힌트 다 씀 → 다시 반짝 + 토스트 + 소리 ⑪ v0.1.1
 * (스프린트 #22) hub·chalk 는 tools/check-all.js 가 대신함 (띠가 8칸으로 바뀜). 인자 없이 돌리면 week,jig 만. 옛 검사는 --only hub,chalk 로 일부러 돌릴 때만.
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
var HUB = BASE + 'index.html', CHALK = BASE + 'games/07-buggi-chalk/index.html', JIG = BASE + 'games/05-block-jigsaw/index.html';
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

  // ── hub ①②③ ──
  if (run('hub')) {
    for (var vi = 0; vi < 3; vi++) {
      var W = [375, 360, 320][vi], p = await fresh(W, 740);
      var h = await hub(p, '2027-01-03T10:00', { buggi7_daily: { date: '2027-01-03', done: true, best: 81, tries: 2, win: true }, buggisky_best: '0', buggi1_daily: { date: '2027-01-03', best: 12340, tries: 1, done: 1 } });
      var t7 = h.tiles[3] || {};
      check('(①' + W + ') 띠 4칸 잘림 없음 · 가로 넘침 없음', h.tiles.length === 4 && h.tiles.every(function (t) { return !t.clip && t.right <= W; }) && h.docW <= h.vw,
        h.tiles.map(function (t) { return t.t.replace(/\n/g, ' ') + '|' + t.s + '|' + t.w + (t.clip ? ' CLIP' : ''); }).join(' / '));
      if (W === 375) {
        check('(①b) 7번 칸 href = 07-buggi-chalk/index.html?devnow=…#daily, ✓ 81점', /^games\/07-buggi-chalk\/index\.html\?devnow=2027-01-03T10%3A00#daily$/.test(t7.href) && t7.s === '✓ 81점', t7.href + ' ' + t7.s);
        check('(③) 복사 글 ✏️ 줄', /\n✏️ 81점 🏠\n/.test(h.share), JSON.stringify(h.share));
      }
      await p.evaluate(function () { window.scrollTo(0, 0); });
      await shot(p, 'hub-band-' + W, { clip: { x: 0, y: 0, width: W, height: 330 } });
      check('(①' + W + ') 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
      await p.ctx.close();
    }
    var q = await fresh(375, 740);
    var h1 = await hub(q, '2027-01-01T10:00', { buggi7_daily: { date: '2027-01-01', done: false, best: 0, tries: 1 } });
    check('(①c) 1/1 「새해 첫 비 예보」, 안 끝난 판 = ▶ 시작 · 도장 없음', /비 예보/.test(h1.tiles[3].t) && h1.tiles[3].s === '▶ 시작' && h1.stamps[0] !== 'on', h1.tiles[3].t + ' ' + h1.tiles[3].s + ' ' + h1.stamps.join(','));
    await shot(q, 'hub-ny-375', { clip: { x: 0, y: 0, width: 375, height: 380 } });
    var h2 = await hub(q, '2027-01-04T09:00', { buggi7_daily: { date: '2027-01-02', done: true, best: 40, tries: 1 } });
    check('(②) 7번 소급 도장: 1/2 에 끝낸 판 → 1/4 허브에서 1/2 칸 도장, 오늘 칸은 ▶ 시작', h2.stamps[1] === 'on' && h2.stamps[3] !== 'on' && h2.tiles[3].s === '▶ 시작', h2.stamps.join(','));
    var h3 = await hub(q, '2027-01-02T23:59', { buggi7_daily: { date: '2027-01-02', done: true, best: 22, tries: 1 } });
    var h3b = await hub(q, '2027-01-03T00:01');
    check('(②b) 1/2 23:59 기록 → 1/3 00:01 에도 1/2 도장 유지 · 1/3 칸은 비어 있음', h3.stamps[1] === 'on' && h3b.stamps[1] === 'on' && h3b.stamps[2] !== 'on', h3b.stamps.join(','));
    await q.ctx.close();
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
    check('(④d) 게임별 최고 한 줄씩 (기록 있는 게임만: 1·5·7)', card && card.lines.length === 3 && /12,340점/.test(card.lines[0]) && /1:35/.test(card.lines[1]) && /83점/.test(card.lines[2]), card && card.lines.join(' / '));
    check('(④e) 남색 바탕 · 탓하는 문구 없음 · 7칸 아니면 배지 없음', card && card.bg === 'rgb(16, 21, 28)' && !/놓쳤|못 했|빠졌|아쉽|실패/.test(card.text) && !card.badge, card && card.bg);
    await shot(w, 'week-card-375');
    await w.evaluate(function () { document.querySelector('.wk1 .png').click(); });
    await w.waitForTimeout(400);
    var png = await w.evaluate(function () { return window.BUGGI_TODAY.lastPng; });
    check('(④f) 이미지 저장 PNG 1080×1350', png && png.w === 1080 && png.h === 1350 && png.len > 20000, JSON.stringify(png));
    await w.evaluate(function () { document.querySelector('.wk1 .txt').click(); });
    await w.waitForTimeout(200);
    var txt = await w.evaluate(function () { return window.BUGGI_TODAY.lastCopy; });
    check('(④g) 이모지 텍스트 복사', /첫 주 기록/.test(txt) && /🟧🟧🟪🟧⬜⬜⬜ 3\/7/.test(txt) && /✏️ 분필길 수비대 83점/.test(txt), JSON.stringify(txt));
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

  // ── chalk ⑤~⑧ ──
  if (run('chalk')) {
    var c = await fresh(375, 667);
    await open(c, CHALK + '?devnow=2027-01-05T10:00', 400);
    await clearLS(c); await open(c, CHALK + '?devnow=2027-01-05T10:00', 400);
    check('(⑧a) 흔들림 기본 「약하게」 (on, 1px)', await c.evaluate(function () { return G.S.shake === 'on' && G.CONFIG.shakeMax === 1 && window.__txt.indexOf('흔들 약') >= 0; }));
    var r5 = await c.evaluate(function () {
      G.debug.start(true);
      var st = G.S.st, K = G.core, C = G.CONFIG;
      function road() { var e = K.endPoint(st); if (!K.strokeBegin(st, e.x, e.y, 'w')) return; for (var s = 1; s <= 80; s++) if (K.strokeAdd(st, 30 + s * 4, 317 + Math.sin(s / 10) * 60) === 'home') break; if (st.stroke) K.strokeEnd(st); }
      road(); st.hp = 99;   // 웨이브 2 끝까지 가도록 (지는 판은 ⑧b 에서 따로)
      for (var i = 0; i < 60 * 300 && st.phase !== 'pick' && !st.over; i++) { K.step(st, 1 / 60); if (st.phase === 'draw' && !st.complete) road(); }
      var a = st.pick && st.pick.cards, same = JSON.stringify(a) === JSON.stringify(K.pickCards(K.newGame(st.seed), st.pick.after));
      return { phase: st.phase, after: st.pick && st.pick.after, axes: a && a.map(function (q) { return q.axis; }).join(','), same: same, wave: st.wave };
    });
    check('(⑤a) 웨이브 2 끝 → pick 단계 · 카드 3장 공격/길/비 · 같은 시드 같은 카드', r5.phase === 'pick' && r5.after === 2 && r5.axes === 'atk,path,rain' && r5.same, JSON.stringify(r5));
    for (var wt = 0; wt < 60; wt++) { if (await c.evaluate(function () { return G.S.pickUi && G.S.pickUi.t > 0.5; })) break; await c.waitForTimeout(50); }   // 느린 헤드리스 프레임 (dt 상한 0.1초)
    var cardsOk = await c.evaluate(function () { return { shown: !!G.S.pickUi, btn: G.S.buttons.filter(function (b) { return /^pick/.test(b.id); }).map(function (b) { return [b.w, b.h]; }) }; });
    await shot(c, 'chalk-pick-375');
    check('(⑤b) 카드 3장 108×141(30vw) · 터치 44px+', cardsOk.shown && cardsOk.btn.length === 3 && cardsOk.btn.every(function (b) { return b[0] === 108 && b[1] === 141; }), JSON.stringify(cardsOk));
    var before = await c.evaluate(function () { var st = G.S.st; return { r: st.mods.rainR, rate: st.mods.rate, red: st.mods.red, range: st.mods.range, max: st.chalkMax, undoN: st.mods.undoN, rec: st.mods.recharge, ref: st.mods.refund, pud: st.mods.puddle }; });
    var bx = await c.evaluate(function () { var b = G.S.buttons.filter(function (b) { return b.id === 'pick2'; })[0]; return G.debug.toScreen(b.x + b.w / 2, b.y + b.h / 2); });
    var tp = Date.now();
    await c.touchscreen.tap(bx[0], bx[1]);
    await c.waitForTimeout(140);
    await shot(c, 'chalk-pick-chosen-375');
    var back = false; while (Date.now() - tp < 1500) { back = await c.evaluate(function () { return G.S.st.phase === 'draw'; }); if (back) break; await c.waitForTimeout(30); }
    var dtp = Date.now() - tp;
    var after = await c.evaluate(function () { var st = G.S.st; return { picks: st.picks.slice(), r: st.mods.rainR, ref: st.mods.refund, pud: st.mods.puddle, fc: G.core.forecast(st), plan: st.plan.rain[st.wave] }; });
    check('(⑤c) 고르면 크레용 동그라미 → 1.2초 안에 그리기로 (' + dtp + 'ms)', back && dtp <= 1200);
    check('(⑤d) 비 대응 카드 효과가 바로 (다음 웨이브 예고/수치)', after.picks.length === 1 && (after.r < 1 ? after.fc.list[0].r < after.plan[0].r : after.ref > 1 || after.pud > 0), JSON.stringify(after.picks) + ' r ' + after.r + ' ref ' + after.ref);
    await c.waitForTimeout(400);
    await shot(c, 'chalk-after-pick-375');
    var r5e = await c.evaluate(function () {
      var st = G.S.st, K = G.core;
      function road() { var e = K.endPoint(st); if (!K.strokeBegin(st, e.x, e.y, 'w')) return; for (var s = 1; s <= 80; s++) if (K.strokeAdd(st, 30 + s * 4, 317 + Math.sin(s / 10) * 60) === 'home') break; if (st.stroke) K.strokeEnd(st); }
      var n = 0;
      for (var i = 0; i < 60 * 400 && !st.over; i++) { if (st.phase === 'pick') { n++; G.debug.pick(0); continue; } K.step(st, 1 / 60); if (st.phase === 'draw' && !st.complete) road(); }
      return { n: n, picks: st.picks, over: st.over, log: st.waveLog.length, wave: st.wave, win: st.win };
    });
    check('(⑤e) 판당 3택1 2회 (웨이브 2·4)', r5e.picks.length === (r5e.wave > 4 || r5e.win ? 2 : 1), JSON.stringify(r5e));
    check('(⑤f) core.js 에 Math.random 없음 (데일리 같은 카드)', !/Math\.random/.test(fs.readFileSync(path.join(ROOT, 'games/07-buggi-chalk/js/core.js'), 'utf8')));

    // ⑥ 지난 몹 / 복귀
    var r6 = await c.evaluate(function () {
      G.debug.start(false);
      var st = G.S.st, K = G.core, C = G.CONFIG;
      st.chalk = st.chalkMax = 3000;
      K.strokeBegin(st, C.spawn.x, C.spawn.y, 'w'); for (var k = 1; k <= 60; k++) if (K.strokeAdd(st, 30 + k * 5, 317) === 'home') break; if (st.stroke) K.strokeEnd(st);
      K.go(st); st.rained = true;
      st.plan.mobs[0] = []; st.spawnIdx = 0;
      // 몹 A: x≈250 (구멍 뒤), 몹 B: x≈90 (구멍 앞)
      st.mobs.length = 0;
      function mk(x) { var i = Math.round((x - 30) / 6), g = st.path.seg[i]; var m = { id: st.nextId++, kind: 'round', hp: 999, max: 999, s: st.runAll[i], si: i, k: 0, g: g, x: st.path.pts[i].x, y: 317, mode: 'path', slow: 0, hurt: 0, age: 0 }; st.mobs.push(m); return m; }
      var A = mk(250), B = mk(90);
      // 구멍: x 150~200 칸을 지움 (비와 같은 방식)
      st.path.seg.forEach(function (g, i) { var mx = (st.path.pts[i].x + st.path.pts[i + 1].x) / 2; if (mx > 150 && mx < 200) g.alive = false; });
      K.recompute(st);
      var a0 = A.mode, b0 = B.mode;
      st.turrets.length = 0;
      for (var i = 0; i < 60 * 3; i++) K.step(st, 1 / 60);
      var aPath = A.mode, aOnRoad = Math.abs(A.y - 317) < 0.5, bMode = B.mode, bx = B.x;
      // 길을 다시 이음: 분필 끝(구멍 앞)에서 구멍 뒤 남은 길까지
      var e = K.endPoint(st);
      K.strokeBegin(st, e.x, e.y, 'w'); for (var q = 1; q <= 12; q++) K.strokeAdd(st, e.x + q * 5, 300); K.strokeAdd(st, 205, 317); var how = K.strokeEnd(st);
      var bAfter = B.mode;
      for (i = 0; i < 60 * 2; i++) K.step(st, 1 / 60);
      return { a0: a0, b0: b0, aPath: aPath, aOnRoad: aOnRoad, aArrived: !!A.arrived, bMode: bMode, bx: Math.round(bx), how: how, bAfter: bAfter, bLater: B.mode, complete: st.complete };
    });
    check('(⑥a) 비 구멍을 이미 지난 몹은 길을 계속 따라감 · 구멍 앞 몹만 구멍에서 직진', r6.a0 === 'path' && r6.b0 === 'path' && (r6.aPath === 'path' && r6.aOnRoad || r6.aArrived) && r6.bMode === 'direct', JSON.stringify(r6));
    check('(⑥b) 길을 다시 이으면 직진 몹이 가까운 길 점으로 복귀 (seek → path)', r6.how === 'join' && r6.complete && (r6.bAfter === 'seek' || r6.bAfter === 'path') && r6.bLater === 'path', JSON.stringify(r6));
    // ⑦ 금지 구역
    var r7 = await c.evaluate(function () {
      var K = G.core, C = G.CONFIG, D = G.daily, hit = 0, n = 0;
      for (var i = 0; i < 365; i++) { var d = D.kstDate(Date.UTC(2027, 0, 1, 3) + i * 86400000); K.plan(D.seedFor(d)).rain.forEach(function (l) { l.forEach(function (o) { n++; if (Math.hypot(o.x - C.spawn.x, o.y - C.spawn.y) < o.r + 20 || Math.hypot(o.x - C.home.x, o.y - C.home.y) < o.r + 24) hit++; }); }); }
      return { hit: hit, n: n };
    });
    check('(⑦) 365일 시드 비 원 ' + r7.n + '개 — 굴뚝 입구·집 문 덮음 0건', r7.hit === 0, JSON.stringify(r7));
    // ⑧ 진 웨이브 💧 · 100%+ · 비 뒤 취소 문구 · 낮은 점수 승리
    var r8 = await c.evaluate(function () {
      G.debug.start(false);
      var st = G.S.st, K = G.core;
      st.turrets.length = 0;
      for (var i = 0; i < 60 * 200 && !st.over; i++) { if (st.phase === 'pick') { G.debug.pick(0); continue; } K.step(st, 1 / 60); }
      var last = st.waveLog[st.waveLog.length - 1];
      var rec = { waves: st.waveLog.map(function (g) { return { hit: g.hit }; }), weather: [0, 0, 0, 0, 0, 0] };
      var grid = G.share.grid(rec).split('\n')[1];
      return { over: st.over, win: st.win, wave: st.wave, last: last, cell: Array.from(grid)[st.wave - 1] };
    });
    check('(⑧b) 진 웨이브도 waveLog → 공유 글 💧', r8.over && !r8.win && r8.last && r8.last.wave === r8.wave && r8.cell === '💧', JSON.stringify(r8));
    await c.evaluate(function () { G.debug.start(false); var st = G.S.st; st.chalk = st.chalkMax * 1.35; window.__txt.length = 0; G.S.toast = null; });
    await c.waitForTimeout(200);
    check('(⑧c) 분필 통보다 많으면 「100%+」', await c.evaluate(function () { return window.__txt.indexOf('100%+') >= 0 && G.core.chalkPct(G.S.st) === 135; }));
    await shot(c, 'chalk-gauge-over-375');
    var r8d = await c.evaluate(function () {
      G.debug.start(false);
      var st = G.S.st, K = G.core, C = G.CONFIG;
      st.wave = 2; st.rainFrom = 2;
      var o = K.rainFor(st, 2)[0];
      K.strokeBegin(st, C.spawn.x, C.spawn.y, 'w'); for (var k = 1; k <= 30; k++) K.strokeAdd(st, C.spawn.x + (o.x - C.spawn.x) * k / 30, C.spawn.y + (o.y - C.spawn.y) * k / 30); K.strokeEnd(st);
      var had = !!st.undo;
      K.go(st); for (var i = 0; i < 60 * 3.2; i++) K.step(st, 1 / 60);
      G.debug.press('undo');
      return { had: had, rained: st.rained, toast: G.S.toast && G.S.toast.msg };
    });
    check('(⑧d) 비 뒤 취소 → 「비가 지운 획은 되돌릴 수 없어요」', r8d.had && r8d.rained && r8d.toast === '비가 지운 획은 되돌릴 수 없어요', JSON.stringify(r8d));
    await c.waitForTimeout(150);
    await shot(c, 'chalk-undo-rain-375');
    var r8e = await c.evaluate(function () {
      var date = G.daily.today();
      localStorage.setItem('buggi7_daily', JSON.stringify({ date: date, done: true, best: 90, tries: 3, win: false }));
      G.debug.start(true);
      var st = G.S.st, K = G.core;
      st.wave = 6; K.go(st); st.rained = true; st.spawnIdx = st.plan.mobs[5].length; st.mobs.length = 0;
      K.step(st, 1 / 60); G.S.st.events.length && null;
      return { win: st.win, score: st.score };
    });
    await c.waitForTimeout(200);
    var d8 = await c.evaluate(function () { return JSON.parse(localStorage.getItem('buggi7_daily')); });
    check('(⑧e) 이긴 판이 낮은 점수(' + r8e.score + ' < 90)여도 win 기록 · best 90 그대로', r8e.win && d8.win === true && d8.best === 90 && d8.done, JSON.stringify(d8));
    await c.waitForTimeout(400);
    var tr = d8.tries;
    var p0 = await c.evaluate(function () { return G.debug.toScreen(180, 600); });
    await c.touchscreen.tap(p0[0], p0[1]); await c.waitForTimeout(150);
    var tr2 = await c.evaluate(function () { return { res: !!G.S.result, tries: JSON.parse(localStorage.getItem('buggi7_daily')).tries }; });
    check('(⑧f) 결과 화면 빈 곳 톡 → 재시작 안 함 · tries 그대로', tr2.res && tr2.tries === tr, JSON.stringify(tr2) + ' was ' + tr);
    await shot(c, 'chalk-result-375');
    check('(⑤~⑧) 콘솔 에러 0', c.errs.length === 0, c.errs.join(' | '));
    await c.ctx.close();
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
    var pages = ['', 'games/01-sky-raid/', 'games/02-block-raid/', 'games/03-buggi-dig/', 'games/04-star-voyage/', 'games/05-block-jigsaw/', 'games/06-buggi-quest/', 'games/07-buggi-chalk/'];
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

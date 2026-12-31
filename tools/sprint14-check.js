/* 회의 #14 완료 기준 자동 확인 (file://, 375×667 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint14-check.js [--shots docs/sprint14-shots]
 * ① 새해 도장판 보강 + 자정 리허설 (?devnow)
 *  (A) 2026-12-31T23:58 허브를 켜 둠 → 1분 안에(0시 지나 첫 1분 타이머) 새해 배지·꽃가루 1회·도장판 켜짐 (가짜 시계로 3분 흘림)
 *  (B) 2027-01-01T00:00 새 시드(1·3번) = 운영 표(docs/bot/*.json), 공유 글 「2027 첫 기록」 (허브·3번)
 *  (C) 2027-01-01T23:58 3번 공식 판 시작 → 2027-01-02T00:03 일시정지 경고 → 끝 → 허브 1/1 칸 도장 (소급), 결과 문구 「1/1 기록」
 *  (D) 2027-01-03: 1/2 빈 날 → 지켜줌 / 2027-01-05: 1/2 지켜줌 + 1/4 빈칸, 「지켜주기 사용함」
 *  (E) 7칸 = 도장 + 지켜줌 → 표하슬핑 축하 배지 (표시만)
 *  (F) 2027-01-02 새해 문구 꺼짐 · 도장판은 켜짐 / (G) 2027-01-08 도장판 꺼짐
 *  (H) 375px 잘림 없음, 글자 대비 4.5:1 이상
 * ② 「게임랜드」 버튼 1~4번 (shared/home.svg, 44×44 / 라벨 96×44 15px, 왼쪽 위 12px, 일시정지 맨 아래 줄 「게임랜드로」) */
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
var ONLY = (function () { var i = args.indexOf('--only'); return i >= 0 ? args[i + 1] : null; })();
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
async function shot(page, n, full) { if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot({ path: path.resolve(ROOT, SHOTS, n + '.png'), fullPage: !!full }); } }
function kstMs(s) { var p = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(s); return Date.UTC(+p[1], +p[2] - 1, +p[3], +p[4], +p[5]) - 540 * 60000; }
var SKY_T = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/bot/sky-raid-daily.json'), 'utf8'));
var DIG_T = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/bot/dig-daily.json'), 'utf8'));

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function fresh(opt) {
    var ctx = await browser.newContext(Object.assign({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, opt || {}));
    await ctx.addInitScript(function () {
      var f = CanvasRenderingContext2D.prototype.fillText;
      window.__txt = [];
      CanvasRenderingContext2D.prototype.fillText = function (s) { if (window.__txt.length > 4000) window.__txt.splice(0, 2000); window.__txt.push(String(s)); return f.apply(this, arguments); };
      var d = CanvasRenderingContext2D.prototype.drawImage;
      window.__img = [];
      CanvasRenderingContext2D.prototype.drawImage = function (im) {
        if (im && im.src && /home\.svg/.test(im.src)) { if (window.__img.length > 400) window.__img.splice(0, 200); window.__img.push([arguments[1], arguments[2], arguments[3], arguments[4]].map(Math.round).join(',') + '|' + this.getTransform().a.toFixed(3)); }
        return d.apply(this, arguments);
      };
      window.__conf = 0;
      new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.className === 'confetti') window.__conf++; }); }); })
        .observe(document, { childList: true, subtree: true });
    });
    var page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
    page.errs = errs; page.ctx = ctx;
    return page;
  }
  var HUB = BASE + 'index.html', DIG = BASE + 'games/03-buggi-dig/index.html', SKY = BASE + 'games/01-sky-raid/index.html';
  async function open(p, url, w) { await p.goto('about:blank'); await p.goto(url); await p.waitForTimeout(w == null ? 450 : w); }
  function hubInfo() {
    var st = document.querySelector('#today .stamps');
    return {
      ny: document.body.classList.contains('ny'), week: document.body.classList.contains('nyweek'),
      badge: getComputedStyle(document.querySelector('.nybadge')).display, tag: document.getElementById('tagline').textContent,
      stamps: !!st && getComputedStyle(st).display !== 'none',
      cells: st ? [].map.call(st.querySelectorAll(':scope > span'), function (s) { return s.className.replace(' now', '').trim() || '-'; }) : [],
      kp: st && st.querySelector('.kp') ? st.querySelector('.kp').textContent : null,
      done: !!(st && st.querySelector('.stdone')), stored: localStorage.getItem('buggi_hub_stamp'), conf: window.__conf,
      share: window.BUGGI_TODAY && window.BUGGI_TODAY.shareText(window.BUGGI_TODAY.state())
    };
  }
  async function hub(p, dev, stamp) {
    if (stamp !== undefined) { await open(p, HUB + '?devnow=' + dev, 50); await p.evaluate(function (s) { if (s === null) localStorage.removeItem('buggi_hub_stamp'); else localStorage.setItem('buggi_hub_stamp', JSON.stringify(s)); }, stamp); }
    await open(p, HUB + '?devnow=' + dev);
    return p.evaluate(hubInfo);
  }
  function run(name) { return !ONLY || ONLY.indexOf(name) >= 0; }
  var p, h;

  // ── (A) 12/31 23:58 → 켜 둔 채 새해 ──
  if (run('A')) {
    p = await fresh();
    await p.clock.install({ time: new Date(kstMs('2026-12-31T23:58')) });
    await p.goto(HUB + '?devnow=2026-12-31T23:58');
    await p.evaluate(function () { localStorage.clear(); });
    await p.goto(HUB + '?devnow=2026-12-31T23:58');
    await p.clock.runFor(1000);
    var a0 = await p.evaluate(hubInfo);
    check('(A0) 12/31 23:58: 새해 꾸밈·도장판 꺼짐', !a0.ny && !a0.week && a0.badge === 'none' && !a0.stamps && a0.conf === 0, JSON.stringify(a0).slice(0, 200));
    await p.clock.runFor(119000);   // → 00:00:00
    await p.clock.runFor(60000);    // 0시 뒤 첫 1분 타이머
    var a1 = await p.evaluate(hubInfo);
    check('(A1) 0시 지나 1분 안에: 새해 배지·꽃가루 1회·도장판 켜짐, 「새해 첫」 문구', a1.ny && a1.week && a1.badge !== 'none' && a1.stamps && a1.conf === 1 && /2027 첫 판/.test(a1.tag), JSON.stringify(a1).slice(0, 220));
    await p.clock.runFor(180000);
    var a2 = await p.evaluate(hubInfo);
    check('(A2) 3분 더 켜 둬도 꽃가루는 1회 그대로', a2.conf === 1, 'conf=' + a2.conf);
    check('(A3) 공유 글 = 「🎉 2027 첫 기록 · 버기 게임랜드 1/1」', /^🎉 2027 첫 기록 · 버기 게임랜드 1\/1\n/.test(a1.share), JSON.stringify(a1.share));
    check('콘솔 에러 0 (A)', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  // ── (B) 1/1 00:00 새 시드 = 운영 표 ──
  if (run('B')) {
    p = await fresh();
    var sky = [], dig = [];
    for (var dd of ['2027-01-01', '2027-01-02']) {
      await open(p, SKY + '?devnow=' + dd + 'T00:00', 300);
      var s1 = await p.evaluate(function (d) { return { today: G.daily.today(), seed: G.daily.seedFor(d), prev: G.daily.seedFor('2026-12-31'), fix: G.daily.FIX[d] || 0 }; }, dd);
      var row = SKY_T.daily.filter(function (r) { return r.date === dd; })[0], pick = row && row.tried.filter(function (t) { return t.cand === row.pick; })[0];
      sky.push([dd, s1.today === dd, s1.seed, pick && pick.seed, s1.fix === (row && row.pick), s1.seed !== s1.prev]);
      await open(p, DIG + '?devnow=' + dd + 'T00:00', 300);
      var s3 = await p.evaluate(function (d) { return { today: G.daily.today(), seed: G.daily.seedFor(d), prev: G.daily.seedFor('2026-12-31'), fix: G.daily.FIX[d] || 0, ny: G.daily.isNewYear(), share: G.share.text({ daily: d, result: { coins: 120, depth: 9, gems: 3 }, bag: [], sets: 1, maxDepth: 9 }, d) }; }, dd);
      var drow = DIG_T.rows.filter(function (r) { return r.date === dd; })[0];
      dig.push([dd, s3.today === dd, s3.fix, drow && drow.used, s3.seed !== s3.prev, s3.ny, /2027 첫 기록/.test(s3.share)]);
    }
    check('(B1) 1번 오늘의 비행 1/1·1/2 시드 = 운영 표 sky-raid-daily.json (12/31 과 다름)', sky.every(function (x) { return x[1] && x[2] === x[3] && x[4] && x[5]; }), JSON.stringify(sky));
    check('(B2) 3번 오늘의 지층 1/1·1/2 후보 번호 = 운영 표 dig-daily.json (12/31 과 다름)', dig.every(function (x) { return x[1] && x[2] === x[3] && x[4]; }), JSON.stringify(dig));
    check('(B3) 3번 공유 글 「2027 첫 기록」은 1/1 만', dig[0][5] && dig[0][6] && !dig[1][5] && !dig[1][6], JSON.stringify(dig.map(function (x) { return x.slice(5); })));
    h = await hub(p, '2027-01-01T00:00', null);
    check('(B4) 허브 1/1 00:00: 새해 + 공유 「2027 첫 기록」', h.ny && /^🎉 2027 첫 기록/.test(h.share), JSON.stringify(h.share));
    check('콘솔 에러 0 (B)', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  // ── (C) 1/1 23:58 시작 → 1/2 00:03 끝 → 1/1 도장 ──
  if (run('C')) {
    p = await fresh();
    await p.goto(DIG + '?devnow=2027-01-01T23:58');
    await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi3_onboard', '1'); });
    await open(p, DIG + '?devnow=2027-01-01T23:58#daily');
    var c0 = await p.evaluate(function () { var S = G.debug.S; return { daily: S.run.daily, practice: S.run.practice }; });
    check('(C0) 1/1 23:58 오늘의 지층 = 1/1 공식 판', c0.daily === '2027-01-01' && !c0.practice, JSON.stringify(c0));
    // 같은 날 일시정지 문구 = 기존
    await p.evaluate(function () { G.debug.press('pause'); window.__txt = []; });
    await p.waitForTimeout(150);
    var tx = await p.evaluate(function () { return window.__txt.join('|'); });
    check('(C1) 같은 날 일시정지: 기존 문구 「오늘 안에 다시 오면 이어서」', /오늘 안에 다시 오면 이 판을 이어서 해요/.test(tx) && !/날짜가 바뀌었어요/.test(tx));
    await p.evaluate(function () { G.debug.press('resume'); });
    // 두 칸 파고 → 시각을 1/2 00:03 으로
    await p.evaluate(async function () { for (var i = 0; i < 2; i++) { G.debug.act('down'); await new Promise(function (r) { setTimeout(r, 300); }); } G.daily.setDevNow('2027-01-02T00:03'); });
    await p.evaluate(function () { G.debug.press('pause'); window.__txt = []; });
    await p.waitForTimeout(150);
    tx = await p.evaluate(function () { return window.__txt.join('|'); });
    await shot(p, 'dig-pause-midnight');
    check('(C2) 날짜 바뀐 뒤 일시정지: 「날짜가 바뀌었어요. 나가면 이 판은 「귀환 못 함」」', /날짜가 바뀌었어요/.test(tx) && /「귀환 못 함」이 돼요/.test(tx) && !/오늘 안에 다시 오면/.test(tx), tx.split('|').filter(function (s) { return /날짜|귀환|오늘 안/.test(s); }).join(' / '));
    await p.evaluate(function () { G.debug.press('resume'); });
    // 위로 올라가 귀환
    var c3 = await p.evaluate(async function () {
      var S = G.debug.S;
      for (var i = 0; i < 12 && S.screen === 'dive' && S.run.phase !== 'done'; i++) { G.debug.act('up'); await new Promise(function (r) { setTimeout(r, 320); }); }
      await new Promise(function (r) { setTimeout(r, 600); });
      return { screen: S.screen, phase: S.run.phase, notes: S.settleNotes, rec: JSON.parse(localStorage.getItem('buggi3_daily') || 'null') };
    });
    await shot(p, 'dig-settle-after-midnight');
    check('(C3) 1/2 00:03 귀환 → 기록 날짜 1/1, 결과 문구 「1/1 기록 N점! (시작한 날)」(「오늘 기록」 아님)', c3.rec && c3.rec.date === '2027-01-01' && c3.rec.best && c3.rec.best.ok === true && (c3.notes || []).some(function (n) { return /^1\/1 기록 \d+점! \(시작한 날\)$/.test(n); }) && !(c3.notes || []).some(function (n) { return /오늘 기록/.test(n); }), JSON.stringify(c3));
    h = await hub(p, '2027-01-02T00:04');
    check('(C4) 허브 1/2 00:04: 1/1 칸 도장 (소급), 오늘(1/2)은 빈칸', h.cells[0] === 'on' && h.cells[1] === '-' && JSON.parse(h.stored).indexOf('2027-01-01') >= 0, JSON.stringify(h.cells) + ' ' + h.stored);
    // 기록이 적히지 않은 귀환 (다른 탭이 더 늦은 날 기록) → 「기록 안 됨」
    await p.goto(DIG + '?devnow=2027-01-02T10:00');
    await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi3_onboard', '1'); });
    await open(p, DIG + '?devnow=2027-01-02T10:00#daily');
    var c5 = await p.evaluate(async function () {
      var S = G.debug.S;
      for (var i = 0; i < 2; i++) { G.debug.act('down'); await new Promise(function (r) { setTimeout(r, 300); }); }
      localStorage.setItem('buggi3_daily', JSON.stringify({ date: '2027-01-03', plays: 1, best: null }));   // 다른 탭이 다음 날로 넘어감
      for (var j = 0; j < 12 && S.screen === 'dive' && S.run.phase !== 'done'; j++) { G.debug.act('up'); await new Promise(function (r) { setTimeout(r, 320); }); }
      await new Promise(function (r) { setTimeout(r, 600); });
      return { screen: S.screen, notes: S.settleNotes };
    });
    check('(C5) recordDaily 가 null(기록 안 됨) → 「오늘 기록 N점!」 대신 「기록 안 됨 · 연습 판이에요」', (c5.notes || []).some(function (n) { return /기록 안 됨/.test(n); }) && !(c5.notes || []).some(function (n) { return /오늘 기록/.test(n); }), JSON.stringify(c5));
    // 1번 기록도 소급 (1/1 끝난 판 → 1/2 허브)
    await open(p, HUB + '?devnow=2027-01-02T09:00', 50);
    await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi1_daily', JSON.stringify({ date: '2027-01-01', best: 1200, tries: 1, done: 1 })); localStorage.setItem('buggi3_daily', JSON.stringify({ date: '2027-01-01', plays: 1, best: null })); });
    h = await hub(p, '2027-01-02T09:00');
    check('(C6) 1번 1/1 끝난 판(done 1) 기록 → 1/2 허브에서 1/1 도장, 3번 시작만(best 없음)은 도장 아님', h.cells[0] === 'on' && h.stored === '["2027-01-01"]', h.stored);
    await p.evaluate(function () { localStorage.setItem('buggi1_daily', JSON.stringify({ date: '2027-01-02', best: 0, tries: 1, done: 0 })); localStorage.setItem('buggi_hub_stamp', '[]'); });
    h = await hub(p, '2027-01-02T09:10');
    check('(C7) 시작만 한 1번 판(done 0)은 도장 없음', h.stored === '[]' && h.cells[1] === '-', h.stored);
    check('콘솔 에러 0 (C)', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  // ── (D)(E)(F)(G) 지켜주기·축하·문구 ──
  if (run('D')) {
    p = await fresh();
    await open(p, HUB + '?devnow=2027-01-03T09:00', 50);
    await p.evaluate(function () { localStorage.clear(); });
    h = await hub(p, '2027-01-03T09:00', ['2027-01-01']);
    check('(D1) 1/3: 1/2 빈 날 → 「버기가 지켜줌」, 오늘·미래는 대상 아님, 「지켜주기 사용함」', JSON.stringify(h.cells) === '["on","keep","-","-","-","-","-"]' && /사용함/.test(h.kp), JSON.stringify(h.cells) + ' ' + h.kp);
    await shot(p, 'hub-stamps-keep');
    h = await hub(p, '2027-01-05T09:00', ['2027-01-01', '2027-01-03']);
    check('(D2) 1/5: 1/2 지켜줌 1개, 1/4 두 번째 빈 날 → 빈칸', JSON.stringify(h.cells) === '["on","keep","on","-","-","-","-"]', JSON.stringify(h.cells));
    h = await hub(p, '2027-01-02T09:00', ['2027-01-01']);
    check('(D3) 빈 날 없음 → 「지켜주기 1장」 남음', JSON.stringify(h.cells) === '["on","-","-","-","-","-","-"]' && /지켜주기 1장/.test(h.kp), JSON.stringify(h.cells) + ' ' + h.kp);
    h = await hub(p, '2027-01-01T12:00', []);
    check('(D4) 1/1 첫날: 지켜줌 없음, 「지켜주기 1장」', JSON.stringify(h.cells) === '["-","-","-","-","-","-","-"]' && /지켜주기 1장/.test(h.kp), JSON.stringify(h.cells));
    await shot(p, 'hub-stamps-ny');
    // (E) 축하
    h = await hub(p, '2027-01-07T20:00', ['2027-01-01', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06']);
    check('(E1) 1/7 오늘 칸이 비어 있으면 축하 없음 (6/7)', !h.done, JSON.stringify(h.cells));
    h = await hub(p, '2027-01-07T20:00', ['2027-01-01', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']);
    var im = await p.evaluate(function () { var i = document.querySelector('.stdone img'); return i ? { src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 } : null; });
    check('(E2) 7칸 = 도장 6 + 지켜줌 1 → 표하슬핑 축하(05-congrats) 배지', h.done && im && /05-congrats\.png$/.test(im.src) && im.ok && JSON.stringify(h.cells) === '["on","keep","on","on","on","on","on"]', JSON.stringify(h.cells) + JSON.stringify(im));
    await shot(p, 'hub-stamps-congrats');
    // (F) 1/2 새해 문구 꺼짐
    h = await hub(p, '2027-01-02T00:00', ['2027-01-01']);
    check('(F) 1/2 00:00: 새해 배지·문구·꽃가루 꺼짐, 공유 글 「2027 첫 기록」 없음, 도장판은 켜짐', !h.ny && h.badge === 'none' && !/2027 첫/.test(h.tag) && h.conf === 0 && !/첫 기록/.test(h.share) && h.week && h.stamps, JSON.stringify(h).slice(0, 220));
    // (G) 1/8 도장판 꺼짐
    h = await hub(p, '2027-01-08T00:00', ['2027-01-01']);
    check('(G) 1/8: 도장판 꺼짐', !h.week && !h.stamps, JSON.stringify(h).slice(0, 160));
    h = await hub(p, '2027-01-07T23:59', ['2027-01-01']);
    check('(G2) 1/7 23:59 까지는 도장판 켜짐', h.week && h.stamps);
    // (H) 375px 잘림·대비
    var lay = [];
    for (var cs of [['2027-01-03T09:00', ['2027-01-01']], ['2027-01-07T20:00', ['2027-01-01', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']], ['2027-01-01T09:00', []]]) {
      await hub(p, cs[0], cs[1]);
      lay.push(await p.evaluate(function () {
        function lum(c) { var m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2]].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
        function bg(el) { while (el) { var b = getComputedStyle(el).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && !/, 0\)$/.test(b)) return b; el = el.parentElement; } return 'rgb(255,255,255)'; }
        var st = document.querySelector('#today .stamps'), worst = 99, clip = [];
        st.querySelectorAll('span, b, .stdone').forEach(function (el) {
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') clip.push(el.textContent);
          var r = el.getBoundingClientRect(); if (r.right > window.innerWidth + 0.5 || r.left < -0.5) clip.push('밖:' + el.textContent);
          if (!el.childNodes.length || !el.textContent.trim()) return;
          var a = lum(getComputedStyle(el).color), b = lum(bg(el)), cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); worst = Math.min(worst, cr);
        });
        // 줄 넘침 (글자 한 줄 넘게 감겼는지: kp·도장칸)
        st.querySelectorAll('.kp, span.on, span.keep').forEach(function (el) { if (el.getBoundingClientRect().height > 30) clip.push('감김:' + el.textContent); });
        return { over: document.documentElement.scrollWidth > window.innerWidth + 1, clip: clip, worst: +worst.toFixed(2) };
      }));
    }
    check('(H) 375px 도장판 잘림·가로 넘침 없음, 글자 대비 4.5:1 이상 (지켜줌·축하·첫날)', lay.every(function (l) { return !l.over && !l.clip.length && l.worst >= 4.5; }), JSON.stringify(lay));
    check('콘솔 에러 0 (D~H)', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  // ── ② 게임랜드 버튼 ──
  if (run('B2') && fs.existsSync(path.join(ROOT, 'shared/home.svg'))) {
    var svg = fs.readFileSync(path.join(ROOT, 'shared/home.svg'), 'utf8');
    check('(②0) shared/home.svg: 지붕 #00E07A · 문 #FFF200 · 바탕 #FFF6E5 · 외곽선 #10151C 2px · 모서리 12', /#00E07A/i.test(svg) && /#FFF200/i.test(svg) && /#FFF6E5/i.test(svg) && /#10151C/i.test(svg) && /stroke-width="2"/.test(svg) && /rx="12"/.test(svg));
    // 캔버스 게임: 타이틀(라벨) → 일시정지 메뉴 맨 아래 줄 「게임랜드로」 → 누르면 0.92 → 120ms 뒤 허브로 (저장 후)
    var GAMES = [
      ['01-sky-raid', '1번', async function (p) { await p.evaluate(function () { G.debug.startStage(1); }); await p.waitForTimeout(400); await p.evaluate(function () { G.game.paused = true; }); },
        function () { var r = JSON.parse(localStorage.getItem('buggisky_best') || '0'); return r; }],
      ['02-block-raid', '2번', async function (p) { await p.evaluate(function () { G.debug.newGame(); }); await p.waitForTimeout(300); await p.evaluate(function () { G.debug.press('settings'); }); },
        function () { return !!localStorage.getItem('buggi2_run'); }],
      ['03-buggi-dig', '3번', async function (p) { await p.evaluate(function () { G.debug.press('start'); }); await p.waitForTimeout(300); await p.evaluate(async function () { G.debug.act('down'); await new Promise(function (r) { setTimeout(r, 300); }); G.debug.press('pause'); }); },
        function () { return !!localStorage.getItem('buggi3_run'); }]
    ];
    for (var gi = 0; gi < GAMES.length; gi++) {
      p = await fresh();
      var gurl = BASE + 'games/' + GAMES[gi][0] + '/index.html';
      await p.goto(gurl);
      await p.evaluate(function () { localStorage.clear(); ['buggi2_tut2', 'buggi2_onboard', 'buggi3_onboard', 'buggisky_onboard'].forEach(function (k) { localStorage.setItem(k, '1'); }); });
      await open(p, gurl, 700);
      var tt = await p.evaluate(function () { window.__img = []; window.__txt = []; return new Promise(function (r) { setTimeout(function () { r({ img: window.__img.slice(-2), txt: window.__txt.join('|'), hb: G.home.last }); }, 200); }); });
      await shot(p, 'home-' + GAMES[gi][0] + '-title');
      var hb = tt.hb;
      check('(②' + (gi + 1) + 'a) ' + GAMES[gi][1] + ' 타이틀: 왼쪽 위(12,12) 「게임랜드」 라벨 높이 44·너비 ≥96, home.svg 그림', hb && hb.x === 12 && hb.y === 12 && hb.h === 44 && hb.w >= 96 && hb.label === '게임랜드' && /게임랜드/.test(tt.txt) && tt.img.length > 0, JSON.stringify(hb) + ' ' + tt.img.join(' '));
      var dbg = await p.evaluate(function () { return G.debug ? Object.keys(G.debug).join(',') : ''; });
      if (gi === 0) {   // 1번 결과(격추) 화면 왼쪽 위 아이콘
        await p.evaluate(function () { G.debug.startStage(1); var w = G.game.world; w.player.hearts = 0; w.state = 'over'; G.game.screen = 'over'; G.game.over = null; G.game.overT = 1; });
        await p.waitForTimeout(300);
        var ov = await p.evaluate(function () { return G.home.last; });
        await shot(p, 'home-01-sky-raid-over');
        check('(②1o) 1번 결과(격추) 화면 왼쪽 위 아이콘 44×44', ov && ov.x === 12 && ov.y === 12 && ov.w === 44 && ov.h === 44 && !ov.label, JSON.stringify(ov));
        await p.evaluate(function () { G.game.screen = 'title'; G.game.world = null; });
      }
      try { await GAMES[gi][2](p); } catch (e) { check('(②' + (gi + 1) + 'b) ' + GAMES[gi][1] + ' 일시정지 열기', false, e.message + ' / debug=' + dbg); await p.ctx.close(); continue; }
      await p.waitForTimeout(250);
      var pz = await p.evaluate(function () { return G.home.last; });
      await shot(p, 'home-' + GAMES[gi][0] + '-pause');
      check('(②' + (gi + 1) + 'b) ' + GAMES[gi][1] + ' 플레이 중 메뉴 맨 아래 줄 「게임랜드로」 (높이 44)', pz && /^게임랜드로/.test(pz.label) && pz.h === 44 && pz.w >= 200, JSON.stringify(pz));
      // 누르기 → 0.92 로 그려짐 → 이동
      var cx = pz.x + pz.w / 2, cy = pz.y + 22;
      var scl = await p.evaluate(function (pt) {
        var cv = document.querySelector('canvas'), rc = cv.getBoundingClientRect(), k = Math.min(rc.width / 360, rc.height / 640), ox = (rc.width - 360 * k) / 2, oy = (rc.height - 640 * k) / 2;
        var x = rc.left + ox + pt[0] * k, y = rc.top + oy + pt[1] * k;
        ['pointerdown', 'pointerup'].forEach(function (t) { cv.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true })); });
        return new Promise(function (r) { setTimeout(function () { r({ pressing: G.home.pressing(), url: location.href }); }, 50); });
      }, [cx, cy]).catch(function (e) { return { err: e.message }; });
      await p.waitForTimeout(400);
      var after = await p.evaluate(function () { return location.pathname; }).catch(function () { return 'nav'; });
      var saved = /\/index\.html$/.test(after) && !/games/.test(after) ? await p.evaluate(GAMES[gi][3]).catch(function () { return null; }) : null;
      check('(②' + (gi + 1) + 'c) ' + GAMES[gi][1] + ' 「게임랜드로」 누르면 0.92 눌림 → 120ms 뒤 허브, 판 저장 유지', scl.pressing === true && /\/index\.html$/.test(after) && !/games/.test(after) && (gi === 0 || saved), JSON.stringify(scl) + ' → ' + after + ' saved=' + JSON.stringify(saved));
      check('콘솔 에러 0 (②' + (gi + 1) + ')', p.errs.length === 0, p.errs.join(' | '));
      await p.ctx.close();
    }
    // 4번 (DOM)
    p = await fresh();
    var SVU = BASE + 'games/04-star-voyage/index.html';
    await p.goto(SVU); await p.evaluate(function () { localStorage.clear(); }); await open(p, SVU, 900);
    var t4 = await p.evaluate(function () {
      function box(el) { if (!el) return null; var r = el.getBoundingClientRect(), im = el.querySelector('img'); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), txt: el.textContent.trim(), fs: getComputedStyle(el).fontSize, fw: getComputedStyle(el).fontWeight, img: im ? im.getAttribute('src') : null, ok: im ? im.complete && im.naturalWidth > 0 : false }; }
      return box(document.getElementById('bHub'));
    });
    await shot(p, 'home-04-star-voyage-title');
    check('(②4a) 4번 타이틀: 왼쪽 위(12,12) 「게임랜드」 44 높이·96+ 너비·15px 굵게, shared/home.svg 보임', t4 && t4.x === 12 && t4.y === 12 && t4.h === 44 && t4.w >= 96 && t4.fs === '15px' && +t4.fw >= 800 && /shared\/home\.svg$/.test(t4.img) && t4.ok && t4.txt === '게임랜드', JSON.stringify(t4));
    await p.click('#bNew').catch(function () {});
    await p.waitForTimeout(800);
    var h4 = await p.evaluate(function () { var b = document.getElementById('hHome'); if (!b) return null; var r = b.getBoundingClientRect(), im = b.querySelector('img'); return { w: Math.round(r.width), h: Math.round(r.height), img: im && im.getAttribute('src'), ok: im && im.complete && im.naturalWidth > 0, txt: b.textContent }; });
    check('(②4b) 4번 항해 HUD: ⌂ 글자 → home.svg 44×44', h4 && h4.w === 44 && h4.h === 44 && h4.ok && h4.txt === '', JSON.stringify(h4));
    await p.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); });
    await p.waitForTimeout(300);
    var pz4 = await p.evaluate(function () { var b = document.getElementById('pzHub'); if (!b) return null; var r = b.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), txt: b.textContent.trim(), last: !b.nextElementSibling }; });
    await shot(p, 'home-04-star-voyage-pause');
    check('(②4c) 4번 일시정지 맨 아래 줄 「게임랜드로」 (높이 44)', pz4 && pz4.h === 44 && pz4.txt === '게임랜드로' && pz4.last, JSON.stringify(pz4));
    if (pz4) {
      await p.evaluate(function () { document.getElementById('pzHub').click(); });
      var tf = await p.evaluate(function () { var b = document.getElementById('pzHub'); return b ? b.className + ' / :active·.press → ' + [].filter.call(document.styleSheets[0].cssRules, function (r) { return r.selectorText === '.glh:active, .glh.press'; }).map(function (r) { return r.style.transform; }).join('') : 'gone'; }).catch(function () { return 'nav'; });
      await p.waitForTimeout(400);
      var u4 = await p.evaluate(function () { return location.pathname; }).catch(function () { return 'nav'; });
      check('(②4d) 4번 「게임랜드로」 누르면 scale 0.92 → 허브', /press/.test(tf) && /scale\(0\.92\)/.test(tf) && /\/index\.html$/.test(u4) && !/games/.test(u4), tf + ' → ' + u4);
    }
    check('콘솔 에러 0 (②4)', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' 통과');
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

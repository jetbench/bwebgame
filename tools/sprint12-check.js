/* 회의 #12 ① 완료 기준 자동 확인 (file://, 375×667 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint12-check.js [--shots docs/sprint12-shots]
 *  (1) 3번 오늘의 지층 첫 판 중간 이탈 → 다시 #daily → 같은 판 이어짐(턴·위치 그대로, plays 1), 공식 기록 판
 *  (2) ?devnow 로 다음 날 열면 → 그 판 「귀환 못 함」 0점 기록 + 이어하기 삭제, 일반 이어하기는 그대로
 *  (3) 1번 오늘의 비행을 시작만 하고 나오면 허브 「안 했음」, 끝난 판(done) 이 있어야 「했음」
 *  (4) 허브를 켠 채 ?devnow=2026-12-31T23:59 → 1분 뒤 새해 문구, 복사 글 날짜 = 화면 날짜
 *  (5) v0.1 저장(buggi2_onboard=1)이 있어도 2번 새 판에서 튜토리얼이 보임
 *  (6) 375px 띠 글자 한 줄, 잘림 없음 (제목 14px·안내 12px) + 1/1 새해 허브 모양·다크 모드 대비 */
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
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
async function shot(page, n) { if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot({ path: path.resolve(ROOT, SHOTS, n + '.png') }); } }

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function fresh(opts) {
    var ctx = await browser.newContext(Object.assign({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, opts || {}));
    var page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
    page.errs = errs; page.ctx = ctx;
    return page;
  }
  var DIG = BASE + 'games/03-buggi-dig/index.html';

  // ── (1)(2) 3번 오늘의 지층 이어하기 ──
  var p = await fresh();
  await p.goto(DIG + '?devnow=2026-12-31T10:00');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi3_onboard', '1'); localStorage.setItem('buggi3_run', '{"keep":1}'); });
  await p.goto('about:blank');   // 같은 주소 + 해시만 바꾸면 새로 읽지 않으므로
  await p.goto(DIG + '?devnow=2026-12-31T10:00#daily');
  await p.waitForTimeout(400);
  var a = await p.evaluate(async function () {
    var D = G.debug, S = D.S;
    // 몇 칸 파 내려가기 (막히면 옆으로)
    for (var i = 0; i < 12 && S.run.phase !== 'done' && S.run.phase !== 'fail'; i++) { D.act(['down', 'down', 'left', 'down', 'right'][i % 5]); await new Promise(function (r) { setTimeout(r, 260); }); }
    window.dispatchEvent(new Event('pagehide'));
    return { turn: S.run.turn, px: S.run.px, py: S.run.py, phase: S.run.phase, practice: S.run.practice, saved: !!localStorage.getItem('buggi3_daily_run'), rec: JSON.parse(localStorage.getItem('buggi3_daily')) };
  });
  check('(1a) 공식 판 진행 중 저장 buggi3_daily_run', a.saved && a.phase === 'dig' && !a.practice && a.rec.plays === 1, 'turn ' + a.turn + ' py ' + a.py);
  await p.goto(BASE + 'index.html?devnow=2026-12-31T10:05');
  var hubMid = await p.evaluate(function () { return document.querySelectorAll('#today a.dly')[1].textContent; });
  check('(1b) 허브: 끊긴 첫 판 = 「이어하기」(했음 아님)', /이어하기/.test(hubMid), hubMid);
  await p.goto(DIG + '?devnow=2026-12-31T10:10#daily');
  await p.waitForTimeout(400);
  var b = await p.evaluate(function () { var S = G.debug.S; return { screen: S.screen, turn: S.run.turn, px: S.run.px, py: S.run.py, practice: S.run.practice, daily: S.run.daily, rec: JSON.parse(localStorage.getItem('buggi3_daily')) }; });
  check('(1c) 다시 #daily → 같은 판 이어짐 (공식 판, plays 그대로 1)', b.screen === 'dive' && b.turn === a.turn && b.px === a.px && b.py === a.py && !b.practice && b.rec.plays === 1, JSON.stringify(b).slice(0, 120));
  await shot(p, 'check1-dig-resume');
  await p.evaluate(function () { window.dispatchEvent(new Event('pagehide')); });
  // 캠프로 나가서 캠프 버튼 문구
  await p.goto(DIG + '?devnow=2026-12-31T10:12');
  await p.waitForTimeout(500);
  await shot(p, 'check1-dig-camp-resume');
  // (2) 다음 날 열기
  await p.goto(DIG + '?devnow=2027-01-01T08:00');
  await p.waitForTimeout(400);
  var c = await p.evaluate(function () { return { dr: localStorage.getItem('buggi3_daily_run'), rec: JSON.parse(localStorage.getItem('buggi3_daily')), run: localStorage.getItem('buggi3_run'), today: G.debug.dailyInfo() }; });
  check('(2) 날짜 넘긴 뒤 열면 그 판 「귀환 못 함」 0점 + 저장 삭제', !c.dr && c.rec.date === '2026-12-31' && c.rec.best && c.rec.best.ok === false && c.rec.best.score === 0, JSON.stringify(c.rec));
  check('(2b) 일반 이어하기(buggi3_run) 보존', c.run === '{"keep":1}');
  check('(2c) 새 날 오늘 기록은 빈 칸', c.today.date === '2027-01-01' && c.today.plays === 0);
  // 캠프 자정 넘김: 23:59 캠프 → 1분 뒤 새해 버튼
  await p.goto(DIG + '?devnow=2026-12-31T23:59');
  await p.waitForTimeout(300);
  var d0 = await p.evaluate(function () { return G.debug.S.dailyRec.date; });
  await p.waitForTimeout(61500);
  var d1 = await p.evaluate(function () { return G.debug.S.dailyRec.date; });
  check('(2d) 3번 캠프에 머문 채 자정 → 1분 안에 새 날', d0 === '2026-12-31' && d1 === '2027-01-01', d0 + ' → ' + d1);
  check('3번 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (3) 1번 시작만 → 허브 안 했음 ──
  p = await fresh();
  await p.goto(BASE + 'games/01-sky-raid/index.html?devnow=2026-12-31T10:00');
  await p.evaluate(function () { localStorage.clear(); });
  await p.goto('about:blank');
  await p.goto(BASE + 'games/01-sky-raid/index.html?devnow=2026-12-31T10:00#daily');
  await p.waitForTimeout(1500);
  var s1 = await p.evaluate(function () { window.dispatchEvent(new Event('blur')); return { screen: G.game.screen, mode: G.game.mode, rec: JSON.parse(localStorage.getItem('buggi1_daily')) }; });
  await p.goto(BASE + 'index.html?devnow=2026-12-31T10:01');
  var h1 = await p.evaluate(function () { return document.querySelectorAll('#today a.dly')[0].textContent; });
  check('(3a) 1번 시작만 하고 나옴 → 허브 「지금 시작」(안 했음)', s1.mode === 'daily' && s1.rec.tries >= 1 && (s1.rec.done | 0) === 0 && /지금 시작/.test(h1), JSON.stringify(s1.rec) + ' / ' + h1);
  await p.evaluate(function () { localStorage.setItem('buggi1_daily', JSON.stringify({ date: '2026-12-31', best: 1240, tries: 2, done: 1 })); BUGGI_TODAY.render(); });
  var h2 = await p.evaluate(function () { return document.querySelectorAll('#today a.dly')[0].textContent; });
  check('(3b) 끝난 판(done 1) → 「✓ 1,240점」', /✓ 1,240점/.test(h2), h2);
  check('1번·허브 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (4) 허브 켠 채 자정 ──
  p = await fresh();
  await p.goto(BASE + 'index.html?devnow=2026-12-31T23:59');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi_hub_fx', 'off'); });
  await p.goto(BASE + 'index.html?devnow=2026-12-31T23:59');
  var n0 = await p.evaluate(function () { return { t: document.querySelector('#today').textContent, ny: document.body.classList.contains('ny') }; });
  await p.waitForTimeout(61500);
  var n1 = await p.evaluate(function () { document.querySelector('#today button.cp').click(); return { t: document.querySelector('#today').textContent, ny: document.body.classList.contains('ny'), copy: BUGGI_TODAY.lastCopy, tag: document.getElementById('tagline').textContent }; });
  check('(4a) 23:59 → 1분 뒤 새해 문구', !n0.ny && n1.ny && /새해 첫 버기/.test(n1.t) && /새해 첫 비행/.test(n1.t) && /2027 첫 판, 버기랑 같이 열어요/.test(n1.tag), n1.t.slice(0, 40));
  check('(4b) 복사 글 날짜 = 화면 날짜 (1/1, 새해 머리말)', /^🎉 2027 첫 기록 · 버기 게임랜드 1\/1\n/.test(n1.copy || ''), JSON.stringify(n1.copy));
  await p.ctx.close();

  // ── (5) 2번 v0.1 유저 튜토리얼 ──
  p = await fresh();
  await p.goto(BASE + 'games/02-block-raid/index.html');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi2_onboard', '1'); localStorage.setItem('buggi2_best_floor', '3'); });
  await p.goto(BASE + 'games/02-block-raid/index.html');
  await p.waitForTimeout(500);
  var t5 = await p.evaluate(function () { G.debug.newGame(); return { tut: !!G.debug.S.tut, hp: G.debug.S.run.monster.hp, max: G.debug.S.run.monster.maxHp }; });
  await p.waitForTimeout(600);
  await shot(p, 'check5-block-tutorial-v01-user');
  check('(5) v0.1 저장이 있어도 튜토리얼 보임 (박쥐 HP +12 유지)', t5.tut, JSON.stringify(t5));
  var t5b = await p.evaluate(function () { G.debug.press('tutSkip'); return { tut: !!G.debug.S.tut, key: localStorage.getItem('buggi2_tut2') }; });
  check('(5b) 건너뛰면 buggi2_tut2=1, 다음 판은 튜토리얼 없음', !t5b.tut && t5b.key === '1');
  check('2번 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (6) 375px 띠 잘림 + 새해 허브 ──
  async function band(page) {
    return page.evaluate(function () {
      var out = { clip: [], h: 0 };
      document.querySelectorAll('#today .t, #today .s, #today .lbl, #today button.fx').forEach(function (el) {
        var r = el.getBoundingClientRect(), pr = el.parentElement.getBoundingClientRect();
        var oneLine = el.tagName === 'BUTTON' || r.height < parseFloat(getComputedStyle(el).fontSize) * 1.9;
        if (el.scrollWidth > el.clientWidth + 1 || r.right > pr.right + 0.5 || !oneLine) out.clip.push(el.textContent);
      });
      out.h = document.getElementById('today').getBoundingClientRect().height;
      out.fs = [getComputedStyle(document.querySelector('#today .t')).fontSize, getComputedStyle(document.querySelector('#today .s')).fontSize];
      out.play = [].map.call(document.querySelectorAll('.play'), function (e) { return e.getBoundingClientRect().height; });
      out.overflow = document.documentElement.scrollWidth > innerWidth + 1;
      return out;
    });
  }
  function lum(hex) { var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  var cases = [
    ['안 했음 12/31', '2026-12-31T12:00', null],
    ['했음 12/31', '2026-12-31T12:00', function () { localStorage.setItem('buggi1_daily', JSON.stringify({ date: '2026-12-31', best: 1240, tries: 1, done: 1 })); localStorage.setItem('buggi3_daily', JSON.stringify({ date: '2026-12-31', plays: 1, best: { score: 12345, depth: 30, sets: 2, gems: 9, ok: true } })); }],
    ['새해 안 했음 1/1', '2027-01-01T09:00', null],
    ['새해 했음 1/1', '2027-01-01T09:00', function () { localStorage.setItem('buggi1_daily', JSON.stringify({ date: '2027-01-01', best: 23450, tries: 1, done: 1 })); localStorage.setItem('buggi3_daily', JSON.stringify({ date: '2027-01-01', plays: 1, best: { score: 0, depth: 30, sets: 2, gems: 9, ok: false } })); }]
  ];
  for (var k = 0; k < cases.length; k++) {
    for (var dark = 0; dark < 2; dark++) {
      p = await fresh({ colorScheme: dark ? 'dark' : 'light', reducedMotion: 'no-preference' });
      await p.goto(BASE + 'index.html?devnow=' + cases[k][1]);
      await p.evaluate(function () { localStorage.clear(); });
      if (cases[k][2]) await p.evaluate(cases[k][2]);
      await p.goto(BASE + 'index.html?devnow=' + cases[k][1]);
      await p.waitForTimeout(250);
      var r6 = await band(p);
      check('(6) 375px 띠 한 줄·잘림 없음 · ' + cases[k][0] + (dark ? ' (다크)' : ''), r6.clip.length === 0 && !r6.overflow && r6.fs[0] === '14px' && r6.fs[1] === '12px', 'clip=' + JSON.stringify(r6.clip) + ' 띠 높이 ' + Math.round(r6.h) + 'px 플레이 버튼 높이 ' + r6.play.map(Math.round).join('/'));
      if (/1\/1/.test(cases[k][0])) {
        var ny = await p.evaluate(function () {
          var b = document.querySelector('.nybadge'), pyo = document.querySelector('.pyo-ny'), cs = getComputedStyle(b);
          return { badge: cs.display !== 'none' && b.textContent, fsz: cs.fontSize, pyo: pyo.getBoundingClientRect().width, conf: document.querySelectorAll('.confetti i').length, bg: getComputedStyle(document.querySelector('header.hero')).backgroundImage, fx: (document.querySelector('#today button.fx') || {}).textContent };
        });
        check('(③) 새해 허브 배지·표하슬핑 72px·꽃가루 14장·✨ 토글 · ' + cases[k][0] + (dark ? ' (다크)' : ''), ny.badge === '2027' && ny.fsz === '18px' && Math.round(ny.pyo) === 72 && ny.conf === 14 && /255, 227, 184/.test(ny.bg) && ny.fx === '✨ 끔', JSON.stringify(ny).slice(0, 160));
        if (k === 2 && !dark) { await p.waitForTimeout(450); await shot(p, 'ny-hub-confetti'); }
        await p.waitForTimeout(1400);
        var gone = await p.evaluate(function () { return document.querySelectorAll('.confetti').length; });
        check('(③) 꽃가루 1.2초 뒤 사라짐', gone === 0);
      }
      await shot(p, 'band-' + k + (dark ? '-dark' : ''));
      check('허브 콘솔 에러 0 · ' + cases[k][0] + (dark ? ' (다크)' : ''), p.errs.length === 0, p.errs.join(' | '));
      await p.ctx.close();
    }
  }
  // 새해 글자 대비 (사이트는 밝은 테마 고정 → 다크 모드에서도 같은 색)
  var pairs = [['배지 2027', '#10151c', '#FFB547'], ['문구 (카드 밝은 끝)', '#4a5262', '#FFF6E5'], ['문구 (카드 진한 끝)', '#4a5262', '#FFE3B8'], ['제목', '#10151c', '#FFE3B8'], ['띠 안 했음', '#10151c', '#FF4F9A'], ['띠 했음', '#10151c', '#00BD7C'], ['띠 이어하기', '#10151c', '#FFD23F'], ['도장', '#10151c', '#FFB547']];
  pairs.forEach(function (q) { var r = ratio(q[1], q[2]); check('대비 ' + q[0] + ' ' + r.toFixed(2) + ':1 ≥ 4.5', r >= 4.5); });
  // reduced-motion: 꽃가루 없음
  p = await fresh({ reducedMotion: 'reduce' });
  await p.goto(BASE + 'index.html?devnow=2027-01-01T09:00');
  await p.evaluate(function () { localStorage.clear(); });
  await p.goto(BASE + 'index.html?devnow=2027-01-01T09:00');
  var rm = await p.evaluate(function () { return document.querySelectorAll('.confetti i').length; });
  check('(③) prefers-reduced-motion → 꽃가루 없음', rm === 0);
  // 끔 토글
  p = await fresh();
  await p.goto(BASE + 'index.html?devnow=2027-01-01T09:00');
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi_hub_fx', 'off'); });
  await p.goto(BASE + 'index.html?devnow=2027-01-01T09:00');
  var off = await p.evaluate(function () { return { n: document.querySelectorAll('.confetti i').length, t: document.querySelector('#today button.fx').textContent }; });
  check('(③) buggi_hub_fx=off → 꽃가루 없음, 토글 「✨ 켬」', off.n === 0 && off.t === '✨ 켬');
  // 도장판
  await p.evaluate(function () { localStorage.setItem('buggi_hub_stamp', JSON.stringify(['2027-01-01'])); localStorage.setItem('buggi3_daily', JSON.stringify({ date: '2027-01-03', plays: 1, best: { score: 50, depth: 9, sets: 0, gems: 2, ok: true } })); });
  await p.goto(BASE + 'index.html?devnow=2027-01-03T09:00');
  var st = await p.evaluate(function () { return { on: document.querySelectorAll('.stamps > span.on').length, cells: document.querySelectorAll('.stamps > span').length, saved: localStorage.getItem('buggi_hub_stamp') }; });
  await shot(p, 'ny-week-stamps');
  check('(③+) 새해 도장판 1/3: 7칸, 1/1·1/3 도장', st.cells === 7 && st.on === 2, JSON.stringify(st));
  await p.goto(BASE + 'index.html?devnow=2027-01-08T09:00');
  var st8 = await p.evaluate(function () { return document.querySelectorAll('.stamps').length; });
  check('(③+) 1/8 부터 도장판 안 보임', st8 === 0);
  await p.ctx.close();

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' 통과');
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

/* 한 번에 모두 확인 (스프린트 #22·#23·#24) — 허브 + 01~09 게임 (7·10번은 2027-01-03 종료 → 안내 페이지만 확인).
 * 실행: node tools/check-all.js [--only pages,hub,raid,daily,feel,bot,regress] [--shots docs/sprint22-shots] [--games 1000] [--prod https://jetbench.github.io/bwebgame/]
 * 준비: tools/smoke.js 와 같음 (PW_CORE=.../node_modules/playwright-core, CHROME 은 %LOCALAPPDATA%/ms-playwright 자동).
 * pages   허브 + 01~09(7 제외) 와 7·10번 종료 안내 페이지를 file:// 375×667 로 열어: 콘솔 에러 0 · 가로 넘침 없음 · 「게임랜드」 버튼(DOM 글자/aria 또는 캔버스 G.home.draw) · games/list.js 버전 = 게임 실제 버전
 *         · list.js 6번 설명 80자 이하
 * hub     「오늘」 띠 7칸(1·2·3·5·6·8·9, list.js daily 이름 · 7·10번 링크·이름·공유 줄 없음) · 320/360/375/420px 칸 안 글자 잘림·가로 넘침 없음 · 2·6·9 ✓ 연결 · 공유 글에 🧱·⚔️·💬 줄 · 6번 #daily (모바일 PC 안내 / PC 도전의 돌)
 * raid    2번 v0.5.1: 보스 전조 중 조각 놓기 잠금(진짜 터치 끌기) · 일시정지 중 전조·심장박동 멈춤 · 3층 공명 화면에 「+별사탕」·다음 보스 미리보기 ·
 *         floorHpMult 4층 ≥ 3층 · 콤보 2부터 반음(2 → +1 … 최대 +7) · sprint21 손맛 수치 그대로(번쩍임 80ms · 히트스톱 50/90ms · 입력 안 막음 · 흔들림 ≤2px)
 * daily   2번 「오늘의 던전」: KST 날짜 시드(스테이지·부적 제시 고정) · 첫 판만 공식, 두 번째는 연습 · 저장 불가 경고 · 공유 글 3줄 이내·스포일러 없음·복사 ·
 *         결과 카드 PNG 360×480(내보내기 됨) · 0.4초 튀어 오름 · 허브 2번 칸 ✓
 * feel    shared/feel.js: 8번 부스트 발동 같은 프레임 번쩍임 · 1·2·3단 음 서로 다름 · 히트스톱 없음 · 흔들림 ≤2px · 흔들림 끔 존중
 * bot     2번 곡선(시드 1·4242·9001·7 평균: 처음 봇 단조·인접 ≥2pp · 잘하는 봇 얼음 ≤82% · 전 스테이지 ≥50%) · 오늘의 던전 30일 처음 봇 편차 ≤15pp
 * regress 8번 기존 검사(play-check · v03-check, 8번은 v0.4 6도시) · 봇(bot-sim) · tools/sprint24-check.js(8번 v0.4 · 6·2번 버그 재현) ·
 *         (#25) tools/sprint25-check.js · (#26) tools/sprint26-check.js · (#27) tools/sprint27-check.js · (#28) tools/sprint28-check.js · (#29) tools/sprint29-check.js · 11번 bot-sim · 9번 play-check · 9번 unit-test · bot-sim 종료 코드 0
 * --prod: 운영 허브·2·8번 200 · G.debug 없음 */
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
var ONLY = arg('--only') ? arg('--only').split(',') : null, PROD = arg('--prod'), GAMES = parseInt(arg('--games'), 10) || 1000;
var SHOTS = arg('--shots') ? path.resolve(ROOT, arg('--shots')) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
var GAMES_DIR = ['01-sky-raid', '02-block-raid', '03-buggi-dig', '04-star-voyage', '05-block-jigsaw', '06-buggi-quest', '08-city-drift', '09-daily-english', '11-buggi-sports'];   // 7·10번은 2027-01-03 종료 (빈 번호) · 11번 = 스프린트 #29 (허브 「오늘」 띠는 아직 7칸)

/** games/list.js 를 node 에서 읽기 */
function listJs() { var ctx = {}; require('vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'games/list.js'), 'utf8'), { window: ctx }); return ctx.BUGGI_GAMES; }
/** 게임 실제 버전: js 의 version: 'vX' / VERSION = 'vX' (config 가 먼저), 없으면 index.html <meta name="game-version"> */
function gameVersion(dir) {
  var d = path.join(ROOT, 'games', dir), js = path.join(d, 'js'), files = [];
  try { files = fs.readdirSync(js).filter(function (f) { return /\.js$/.test(f); }).sort(function (a, b) { return (b === 'config.js') - (a === 'config.js'); }); } catch (e) { /* 없음 */ }
  for (var i = 0; i < files.length; i++) { var m = /\b(?:version|VERSION)\s*[:=]\s*['"](v[\d.]+)['"]/.exec(fs.readFileSync(path.join(js, files[i]), 'utf8')); if (m) return m[1]; }
  var h = /<meta name="game-version" content="(v[\d.]+)">/.exec(fs.readFileSync(path.join(d, 'index.html'), 'utf8'));
  return h ? h[1] : null;
}
function runNode(file, a, timeout) {
  var r = cp.spawnSync(process.execPath, [path.join(ROOT, file)].concat(a || []), { cwd: ROOT, encoding: 'utf8', timeout: timeout || 900000, maxBuffer: 1 << 26, env: process.env });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

(async function () {
  var LIST = listJs();
  // ───────── 봇 (브라우저 없음) ─────────
  if (want('bot')) {
    var tmp = path.join(ROOT, 'docs/bot/block-raid-curve-v051.json');
    var r = runNode('games/02-block-raid/tools/curve.js', [String(GAMES), '--json', tmp]);
    var j = JSON.parse(fs.readFileSync(tmp, 'utf8'));
    j.perSeed.forEach(function (s) { console.log('     seed0 ' + String(s.seed0).padStart(5) + ' 처음 ' + s.novice.join(' / ') + ' | 잘함 ' + s.expert.join(' / ')); });
    check('bot 2번 처음 봇 평균 정복률 스테이지 1→6 단조 · 인접 차 ≥2pp (시드 ' + j.seeds.join('·') + ')', j.gaps.every(function (g) { return g >= 2; }), j.novice.join(' / ') + ' (차 ' + j.gaps.join(', ') + ')');
    check('bot 2번 잘하는 봇 얼음 ≤82%', j.expert[1] <= 82, String(j.expert[1]));
    check('bot 2번 잘하는 봇 전 스테이지 ≥50%', j.expert.every(function (v) { return v >= 50; }), j.expert.join(' / '));
    check('bot 2번 곡선 도구 종료 코드 0', r.code === 0);
    var dj = path.join(ROOT, 'docs/bot/block-raid-daily30.json');
    var r2 = runNode('games/02-block-raid/tools/curve.js', [String(GAMES), '--daily', '30', '--json', dj]);
    var d = JSON.parse(fs.readFileSync(dj, 'utf8'));
    var nv = d.rows.map(function (x) { return x.novice; });
    check('bot 2번 오늘의 던전 30일 처음 봇 정복률 편차 ≤15pp', d.spreadPp <= 15 && r2.code === 0, d.spreadPp + 'pp (최저 ' + Math.min.apply(null, nv) + ' · 최고 ' + Math.max.apply(null, nv) + ')');
  }

  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function open(url, vw, vh, init, opt) {
    opt = opt || {};
    var ctx = await browser.newContext({ viewport: { width: vw || 375, height: vh || 667 }, deviceScaleFactor: 2, hasTouch: opt.touch !== false, isMobile: opt.touch !== false });
    if (init) await ctx.addInitScript(init);
    var p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); });
    p.on('pageerror', function (e) { p.errs.push(e.message); });
    p.on('dialog', function (dd) { dd.dismiss().catch(function () {}); });
    var res = await p.goto(url); p.status = res ? res.status() : 0;
    await p.waitForTimeout(opt.wait || 700);
    return p;
  }
  async function shot(p, name, o) { if (SHOTS) await p.screenshot(Object.assign({ path: path.join(SHOTS, name + '.png') }, o || {})); }
  /** 캔버스 게임 버튼(논리 360×640)을 진짜 클릭 */
  async function clickBtn(p, id) {
    var xy = await p.evaluate(function (id) {
      var S = G.debug.S, b = S.buttons.filter(function (q) { return q.id === id; })[0]; if (!b) return null;
      var w = innerWidth, h = innerHeight, sc = Math.min(w / 360, h / 640), ox = (w - 360 * sc) / 2, oy = (h - 640 * sc) / 2;
      return [ox + (b.x + b.w / 2) * sc, oy + (b.y + b.h / 2) * sc];
    }, id);
    if (!xy) return false;
    await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(80); return true;
  }
  var RAID = BASE + 'games/02-block-raid/index.html';
  var initRaid = function () { try { if (!sessionStorage.getItem('ca')) { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); localStorage.setItem('buggi2_onboard', '1'); sessionStorage.setItem('ca', '1'); } } catch (e) { /* 무시 */ } };

  // ───────── 페이지 (허브 + 01~09) ─────────
  if (want('pages')) {
    var pages = [['hub', 'index.html']].concat(GAMES_DIR.map(function (g) { return [g, 'games/' + g + '/index.html']; }));
    for (var i = 0; i < pages.length; i++) {
      var nm = pages[i][0];
      var p = await open(BASE + pages[i][1], 375, 667, function () {
        // 캔버스 게임: G.home.draw 가 불리면 「게임랜드」 버튼이 그려진 것
        window.__homeDrawn = 0;
        var t = setInterval(function () { if (window.G && G.home && G.home.draw && !G.home.__w) { var o = G.home.draw; G.home.draw = function () { window.__homeDrawn++; return o.apply(this, arguments); }; G.home.__w = 1; clearInterval(t); } }, 5);
      }, { wait: 1500 });
      var info = await p.evaluate(function () {
        var dom = [].some.call(document.querySelectorAll('a,button'), function (e) { var s = (e.getAttribute('aria-label') || '') + ' ' + e.textContent; var r = e.getBoundingClientRect(); return /게임랜드/.test(s) && r.width > 0 && r.height > 0; });
        return { overflow: document.documentElement.scrollWidth > innerWidth + 1, dom: dom, canvas: window.__homeDrawn || 0 };
      });
      await shot(p, 'all-' + nm + '-375');
      var okErr = p.errs.length === 0;
      if (nm === 'hub') check('pages 허브 콘솔 에러 0 · 가로 넘침 없음', okErr && !info.overflow, p.errs.join(' | '));
      else {
        var ver = gameVersion(nm), L = LIST.filter(function (g) { return g.href.indexOf(nm) >= 0; })[0];
        check('pages ' + nm + ' 콘솔 에러 0 · 가로 넘침 없음', okErr && !info.overflow, p.errs.join(' | ') + (info.overflow ? ' 가로 넘침' : ''));
        check('pages ' + nm + ' 게임랜드 버튼', info.dom || info.canvas > 0, info.dom ? 'DOM' : 'canvas ' + info.canvas + '번 그림');
        check('pages ' + nm + ' list.js 버전 = 게임 버전', L && ver && L.version === ver, (L && L.version) + ' / 게임 ' + ver);
      }
      await p.ctx.close();
    }
    // 7·10번 종료 안내 페이지: 「종료됐어요」 + 게임랜드 버튼, 콘솔 에러 0, list.js 에 없음
    var CLOSED = [['07-buggi-chalk', 7], ['10-color-flow', 10]];
    for (var ci = 0; ci < CLOSED.length; ci++) {
      var pc = await open(BASE + 'games/' + CLOSED[ci][0] + '/index.html', 375, 667, null, { wait: 300 });
      var ci2 = await pc.evaluate(function () { var a = document.querySelector('a[href="../../index.html"]'); var r = a && a.getBoundingClientRect(); return { txt: document.body.textContent, home: !!a && /게임랜드/.test(a.textContent) && r.height >= 44, overflow: document.documentElement.scrollWidth > innerWidth + 1 }; });
      check('pages ' + CLOSED[ci][0] + ' 종료 안내(「종료됐어요」 + 게임랜드 버튼) · 콘솔 에러 0 · list.js 에 없음', /종료됐어요/.test(ci2.txt) && ci2.home && !ci2.overflow && pc.errs.length === 0 && !LIST.some(function (g) { return g.no === CLOSED[ci][1]; }), pc.errs.join(' | '));
      await pc.ctx.close();
    }
    var six = LIST.filter(function (g) { return g.no === 6; })[0];
    check('pages list.js 6번 설명 80자 이하', six.desc.length <= 80, six.desc.length + '자');
    var two = LIST.filter(function (g) { return g.no === 2; })[0];
    check('pages list.js 2번 v0.5.2 · 6스테이지 · 3층 공명 · 오늘의 던전', two.version === 'v0.5.2' && /6스테이지/.test(two.desc) && /3층/.test(two.desc) && /공명/.test(two.desc) && two.daily === '오늘의 던전');
  }

  // ───────── 허브 「오늘」 띠 ─────────
  if (want('hub')) {
    var seed = function () {
      try {
        if (sessionStorage.getItem('hubseed')) return; sessionStorage.setItem('hubseed', '1'); localStorage.clear();
        var d = '2027-01-03';
        localStorage.setItem('buggi2_daily', JSON.stringify({ v: 1, date: d, tries: 2, done: true, off: { stage: 3, floor: 4, win: false, reso: ['fire', 'broom'], stars: 0, combo: 6 } }));
        localStorage.setItem('buggi6_daily', JSON.stringify({ date: d, tries: 1, cleared: true, best: 91 }));
        localStorage.setItem('buggi9_stamps', JSON.stringify(['2027-01-02', d]));
        localStorage.setItem('buggi7_daily', JSON.stringify({ date: d, done: true, best: 81, tries: 1, win: true }));   // 종료된 7번 키가 남아 있어도 띠에 안 나옴
        localStorage.setItem('buggi10_daily', JSON.stringify({ date: d, tries: 1, done: true, ok: true, taps: 14 }));
        localStorage.setItem('buggi1_daily', JSON.stringify({ date: d, best: 12340, tries: 1, done: 1 }));
      } catch (e) { /* 무시 */ }
    };
    var WIDTHS = [320, 360, 375, 420];
    for (var w = 0; w < WIDTHS.length; w++) {
      var W = WIDTHS[w];
      var hp = await open(BASE + 'index.html?devnow=2027-01-03T10:00', W, 740, seed, { wait: 900 });
      var hi = await hp.evaluate(function () {
        var nav = document.getElementById('today'), cells = [].slice.call(nav.querySelectorAll('a.dly'));
        var clip = [];
        cells.forEach(function (a) { [a.querySelector('.t'), a.querySelector('.s')].forEach(function (e) { if (e && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > a.getBoundingClientRect().right + 1)) clip.push(a.className + ':' + e.textContent); }); });
        var nr = nav.getBoundingClientRect();
        return {
          n: cells.length, href: cells.map(function (a) { return a.getAttribute('href'); }), labels: cells.map(function (a) { return a.getAttribute('aria-label'); }),
          done: cells.filter(function (a) { return /done/.test(a.className); }).map(function (a) { return a.className.replace(/.*\bd(\d+)\b.*/, '$1'); }),
          clip: clip, overflow: document.documentElement.scrollWidth > innerWidth + 1 || nr.right > innerWidth + 1, h: Math.round(nr.height)
        };
      });
      check('hub ' + W + 'px 「오늘」 띠 7칸 (1·2·3·5·6·8·9, 7·10번 종료)', hi.n === 7 && ['01', '02', '03', '05', '06', '08', '09'].every(function (g, k) { return hi.href[k].indexOf('games/' + g) === 0 && /#daily$/.test(hi.href[k]); }), hi.href.join(' '));
      check('hub ' + W + 'px 글자 잘림·가로 넘침 없음', hi.clip.length === 0 && !hi.overflow, JSON.stringify(hi.clip) + ' 띠 높이 ' + hi.h + 'px');
      if (W === 375) {
        check('hub 2·6·9번 칸 ✓ (buggi2_daily.done · buggi6_daily.tries · buggi9_stamps 오늘)', ['2', '6', '9'].every(function (k) { return hi.done.indexOf(k) >= 0; }), hi.done.join(','));
        check('hub 칸 이름 = list.js daily (오늘의 던전·오늘의 보스·오늘의 상황)', /오늘의 던전/.test(hi.labels[1]) && /오늘의 보스/.test(hi.labels[4]) && /오늘의 상황/.test(hi.labels[6]), hi.labels.join(' | '));
        await hp.evaluate(function () { document.querySelector('#today button.cp').click(); });
        await hp.waitForTimeout(200);
        var txt = await hp.evaluate(function () { return (window.BUGGI_TODAY && window.BUGGI_TODAY.lastCopy) || ''; });
        check('hub 공유 글에 2·6·9번 줄 (🧱 4층 · ⚔️ 보스 처치 · 💬 출석)', /🧱 4층/.test(txt) && /⚔️ 보스 처치/.test(txt) && /💬 출석 ✓/.test(txt), txt.replace(/\n/g, ' / '));
        check('hub 공유 글에 종료된 7·10번 줄 없음 (✏️ · 🍬)', !/✏️|🍬/.test(txt), txt.replace(/\n/g, ' / '));
        var gone = await hp.evaluate(function () { return [].slice.call(document.querySelectorAll('a')).filter(function (a) { return /07-buggi-chalk|10-color-flow/.test(a.getAttribute('href') || ''); }).length + (/분필길|컬러 플로우/.test(document.body.innerText) ? 100 : 0); });
        check('hub 어디에도 7·10번 링크·이름 없음 (카드·띠)', gone === 0, String(gone));
      }
      await shot(hp, 'hub-today-' + W, { clip: { x: 0, y: 0, width: W, height: 420 } });
      check('hub ' + W + 'px 콘솔 에러 0', hp.errs.length === 0, hp.errs.join(' | '));
      await hp.ctx.close();
    }
  }

  // ───────── 2번 v0.5.1 버그 + 손맛 회귀 ─────────
  if (want('raid')) {
    var p2 = await open(RAID, 375, 667, initRaid);
    // (a) 전조 중 진짜 터치 끌기로 놓기 → 안 놓임
    var o0 = await p2.evaluate(function () { var S = G.debug.S; G.debug.jump(1, 5); return { omen: !!S.omen, turns: S.run.stats.turns, tray: S.run.tray.map(function (t) { return t && t.s; }) }; });
    var trayXY = await p2.evaluate(function () { var w = innerWidth, h = innerHeight, sc = Math.min(w / 360, h / 640), ox = (w - 360 * sc) / 2, oy = (h - 640 * sc) / 2; return { a: [ox + 66 * sc, oy + (556 + 40) * sc], b: [ox + 180 * sc, oy + 380 * sc] }; });
    await p2.mouse.move(trayXY.a[0], trayXY.a[1]); await p2.mouse.down(); await p2.mouse.move(trayXY.b[0], trayXY.b[1], { steps: 6 }); await p2.mouse.up();
    var o1 = await p2.evaluate(function () { var S = G.debug.S; return { omen: !!S.omen, turns: S.run.stats.turns, drag: !!S.drag, dbg: G.debug.place(0, 0, 0) }; });
    check('raid (a) 보스 전조 1.5초 중 진짜 끌어 놓기 → 안 놓임 (수 그대로)', o0.omen && o1.omen && o1.turns === o0.turns && !o1.drag && o1.dbg === null, JSON.stringify([o0, o1]));
    // (b) 일시정지(설정) 중 전조·심장박동 멈춤
    var b0 = await p2.evaluate(function () { var S = G.debug.S; G.debug.jump(1, 5); window.__hb = 0; var o = G.audio.heartbeat; G.audio.heartbeat = function () { window.__hb++; o(); }; S.settingsOpen = true; return { t: S.omen.t }; });
    await p2.waitForTimeout(1000);
    var b1 = await p2.evaluate(function () { var S = G.debug.S; return { omen: !!S.omen, t: S.omen && S.omen.t, hb: window.__hb, banner: !!S.banner }; });
    await p2.evaluate(function () { G.debug.S.settingsOpen = false; });
    await p2.waitForTimeout(1800);
    var b2 = await p2.evaluate(function () { var S = G.debug.S; return { omen: !!S.omen, hb: window.__hb, banner: S.banner && S.banner.text }; });
    check('raid (b) 일시정지 1초 동안 전조 시간·심장박동 0 (멈춤)', b1.omen && Math.abs(b1.t - b0.t) < 0.02 && b1.hb === 0 && !b1.banner, JSON.stringify([b0, b1]));
    check('raid (b) 일시정지 풀면 전조 이어서 → 심장박동 2번 → 보스 이름 띠', !b2.omen && b2.hb === 2 && /종이용/.test(b2.banner || ''), JSON.stringify(b2));
    // (c) 3층 공명 화면: +별사탕 · 다음 보스 미리보기 (그리는 글자 가로채기)
    await p2.evaluate(function () {
      var S = G.debug.S; G.debug.jump(1, 3); S.run.charms = ['fire']; S.omen = null;
      var r = S.run; for (var i = 0; i < 64; i++) { r.board[i] = 0; r.ice[i] = 0; r.mark[i] = 0; } for (var x = 1; x < 8; x++) r.board[56 + x] = 1; r.tray = [{ s: 0, c: 1 }, null, null];
      r.monster.hp = 1; r.monster.block = 0; S.banner = null; G.debug.place(0, 0, 7);
    });
    await p2.waitForTimeout(2700);
    var c3 = await p2.evaluate(function () {
      var cv = document.getElementById('game').getContext('2d'), got = [], of = cv.fillText;
      cv.fillText = function (s) { got.push(String(s)); return of.apply(this, arguments); };
      G.render.frame(G.debug.S); cv.fillText = of;
      var S = G.debug.S; return { scr: S.screen, kind: S.run.rewardKind, stars: S.lastStars, texts: got.filter(function (s) { return /별사탕|다음 /.test(s); }) };
    });
    await shot(p2, 'raid-reso-375');
    check('raid (c) 3층 공명 3택1 화면에 「+별사탕」 · 다음 보스 미리보기', c3.scr === 'reward' && c3.kind === 'reso' && c3.stars > 0 && c3.texts.some(function (s) { return /\+\d+ 별사탕/.test(s); }) && c3.texts.some(function (s) { return /^다음 압정 기사/.test(s); }), JSON.stringify(c3.texts));
    // (d) (e)
    var de = await p2.evaluate(function () { var C = G.CONFIG, A = G.audio; return { hp: C.floorHpMult, semis: [1, 2, 3, 4, 5, 8, 9, 12].map(function (c) { return A.comboSemi(c); }), v: C.version, feel: !!window.BuggiFeel && G.feel && typeof G.feel.hitstop === 'function' }; });
    check('raid (d) floorHpMult 4층 ≥ 3층', de.hp[3] >= de.hp[2], JSON.stringify(de.hp));
    check('raid (e) 콤보 음 2부터 상승: 1 → 0, 2 → +1, 3 → +2, 5 → +4, 8 → +7, 최대 +7', de.semis.join(',') === '0,1,2,3,4,7,7,7', de.semis.join(','));
    check('raid 2번 버전 v0.5.2 · 공용 feel.js 사용', de.v === 'v0.5.2' && de.feel, JSON.stringify({ v: de.v, feel: de.feel }));
    // sprint21 손맛 수치 그대로
    var SETUP = function (hp) { var S = G.debug.S, r = S.run; for (var i = 0; i < 64; i++) { r.board[i] = 0; r.ice[i] = 0; r.mark[i] = 0; } for (var x = 1; x < 8; x++) r.board[56 + x] = 1; r.tray = [{ s: 0, c: 1 }, { s: 0, c: 2 }, { s: 0, c: 3 }]; if (hp != null) { r.monster.hp = hp; r.monster.block = 0; } S.omen = null; S.banner = null; S.ruleCard = null; };
    var h = await p2.evaluate(function (SETUPs) {
      var SETUP = eval('(' + SETUPs + ')'), S = G.debug.S;
      G.debug.jump(1, 2); SETUP(999); for (var x = 1; x < 8; x++) S.run.board[56 + x] = 2;
      var t0 = performance.now(), ev = G.debug.place(1, 0, 7);
      var out = { flash: S.anim.monFlash, stop: S.hitstop, tgt: S.tgt.mon, hp: S.run.monster.hp, dmg: ev.dmg, ms: performance.now() - t0 };
      SETUP(999); for (var k = 0; k < 7; k++) S.run.board[k * 8 + 7] = 2; S.run.board[63] = 0; S.run.board[56] = 1; S.run.board[63] = 0;
      var ev2 = G.debug.place(0, 7, 7); out.lines2 = ev2.lines; out.stop2 = S.hitstop;
      var placed = false; for (var y = 0; y < 8 && !placed; y++) for (var xx = 0; xx < 8 && !placed; xx++) if (G.core.fits(S.run.board, S.run.tray[1].s, xx, y)) placed = !!G.debug.place(1, xx, y);
      out.placedDuringStop = placed && S.hitstop > 0;
      G.settings.shake = 'off'; G.fx.clear(); G.fx.shake(1); out.off = G.fx.shakeOffset();
      G.settings.shake = 'on'; G.fx.clear(); var mx = 0; G.fx.shake(1); G.fx.shake(1); for (var i = 0; i < 30; i++) { var o = G.fx.shakeOffset(); mx = Math.max(mx, Math.abs(o[0]), Math.abs(o[1])); G.fx.update(0.008); }
      out.onMax = mx; return out;
    }, SETUP.toString());
    check('raid 손맛 그대로: 놓는 호출 안에서 흰 번쩍임 80ms · 히트스톱 50ms · HP 목표 즉시 (반응 ≤16ms)', Math.abs(h.flash - 0.08) < 1e-9 && Math.abs(h.stop - 0.05) < 1e-9 && h.tgt === h.hp && h.ms <= 16, JSON.stringify({ flash: h.flash, stop: h.stop, ms: +h.ms.toFixed(2) }));
    check('raid 손맛 그대로: 2줄 강공 히트스톱 90ms · 히트스톱 중에도 놓기 됨', h.lines2 === 2 && Math.abs(h.stop2 - 0.09) < 1e-9 && h.placedDuringStop, JSON.stringify({ lines2: h.lines2, stop2: h.stop2, during: h.placedDuringStop }));
    check('raid 흔들림 끔 = 0px · 켬 ≤2px', h.off[0] === 0 && h.off[1] === 0 && h.onMax <= 2, JSON.stringify(h.off) + ' / ' + h.onMax.toFixed(2) + 'px');
    check('raid 콘솔 에러 0', p2.errs.length === 0, p2.errs.join(' | '));
    await p2.ctx.close();
    // 공명 화면 360px (노란 버기 띠 있을 때) 스샷
    var p3 = await open(RAID, 360, 640, initRaid);
    await p3.evaluate(function () { var S = G.debug.S; G.debug.jump(1, 3); S.run.charms = ['lantern', 'thorn', 'fire']; S.omen = null; var r = S.run; for (var i = 0; i < 64; i++) { r.board[i] = 0; r.ice[i] = 0; r.mark[i] = 0; } for (var x = 1; x < 8; x++) r.board[56 + x] = 1; r.tray = [{ s: 0, c: 1 }, null, null]; r.monster.hp = 1; r.monster.block = 0; G.debug.place(0, 0, 7); });
    await p3.waitForTimeout(2700);
    var fit = await p3.evaluate(function () { var S = G.debug.S; return S.buttons.filter(function (b) { return /^reward:/.test(b.id); }).every(function (b) { return b.x >= 0 && b.x + b.w <= 360 && b.y + b.h <= 516; }); });
    await shot(p3, 'raid-reso-full-360');
    check('raid 공명 화면 360px 카드가 안내 줄과 안 겹침 (부적 칸 가득 · 노란 버기 띠)', fit && p3.errs.length === 0, p3.errs.join(' | '));
    await p3.ctx.close();
  }

  // ───────── 2번 오늘의 던전 ─────────
  if (want('daily')) {
    var dp = await open(RAID + '?devnow=2027-01-03T09:00', 375, 667, initRaid);
    var d1 = await dp.evaluate(function () {
      var def = G.daily.def('2027-01-03'), def2 = G.daily.def('2027-01-03'), tmr = G.daily.def('2027-01-04');
      // 부적 제시 고정: 같은 날, 놓는 자리가 달라도 1층 가게가 같음
      function offers(seed) { var K = G.core, r = K.newRun({ seed: seed, stage: def.stage, daily: { date: def.date, seed: def.seed, hp: def.hp, official: true }, unlocked: K.unlockedCharms(def.stage - 1) }); r.monster.hp = 1; r.monster.block = 0; for (var i = 0; i < 64; i++) r.board[i] = 0; for (var x = 1; x < 8; x++) r.board[56 + x] = 1; r.tray = [{ s: 0, c: 1 }, null, null]; K.place(r, 0, 0, 7); return r.reward.join(','); }
      return { today: G.daily.today(), def: def, same: JSON.stringify(def) === JSON.stringify(def2), tmr: tmr, o1: offers(11), o2: offers(999) };
    });
    check('daily KST 날짜(devnow) → 그날 스테이지·시드 (같은 날 같음, 다음 날 다름)', d1.today === '2027-01-03' && d1.same && d1.tmr.stage !== d1.def.stage, JSON.stringify({ d: d1.def, t: d1.tmr }));
    check('daily 부적 제시 고정 (같은 날 판 난수가 달라도 1층 가게 같음)', d1.o1 === d1.o2, d1.o1 + ' / ' + d1.o2);
    await clickBtn(dp, 'daily'); await dp.waitForTimeout(300);
    await shot(dp, 'daily-intro-375');
    await clickBtn(dp, 'dailyGo'); await dp.waitForTimeout(200);
    var g1 = await dp.evaluate(function () { var S = G.debug.S; return { scr: S.screen, daily: S.run && S.run.daily, stage: S.run && S.run.stage, hpLv: S.run && S.run.maxHp }; });
    check('daily 첫 판 = 공식 (진짜 클릭 「오늘의 던전」 → 「출발!」)', g1.scr === 'play' && g1.daily && g1.daily.official === true && g1.stage === d1.def.stage, JSON.stringify(g1));
    await dp.evaluate(function () { var S = G.debug.S; S.ruleCard = null; S.run.floor = 4; S.run.charms = ['fire', 'broom']; S.run.stats.maxCombo = 6; S.run.phase = 'over'; G.debug.daily.finish(false); });
    await dp.waitForTimeout(300);
    await shot(dp, 'daily-over-375');
    await clickBtn(dp, 'dailyCopy'); await dp.waitForTimeout(300);
    var sh = await dp.evaluate(function () {
      var t = G.share.lastText || '', K = G.core, names = [];
      K.STAGE_MONSTERS.forEach(function (st) { st.forEach(function (m) { names.push(m.name); }); }); Object.keys(K.CHARMS).forEach(function (id) { names.push(K.CHARMS[id].name); });
      return { text: t, lines: t.split('\n').length, spoil: names.filter(function (n) { return t.indexOf(n) >= 0; }), copied: G.debug.lastCopy, rec: JSON.parse(localStorage.getItem('buggi2_daily') || 'null') };
    });
    check('daily 공식 판 끝 → buggi2_daily done · 기록 (층·공명·콤보)', sh.rec && sh.rec.done && sh.rec.off.floor === 4 && sh.rec.off.combo === 6 && sh.rec.off.reso.length === 2, JSON.stringify(sh.rec));
    check('daily 공유 글 3줄 이내 · 이모지 격자(층) · 공명 · 별 · 스포일러(몬스터·부적 이름) 없음 · 복사 됨', sh.lines <= 3 && /🟨🟨🟨🟥⬛/.test(sh.text) && /공명 🔴/.test(sh.text) && /☆/.test(sh.text) && sh.spoil.length === 0 && sh.copied === true, sh.text.replace(/\n/g, ' / ') + ' spoil=' + sh.spoil.join(','));
    await clickBtn(dp, 'dailyCardShow');
    var pop = await dp.evaluate(function () { return new Promise(function (res) { var S = G.debug.S, a = []; function f() { if (!S.cardView) return res(a); a.push(+S.cardView.t.toFixed(3)); if (S.cardView.t < 0.5) requestAnimationFrame(f); else res(a); } requestAnimationFrame(f); }); });
    await dp.waitForTimeout(200);
    await shot(dp, 'daily-card-375');
    var card = await dp.evaluate(function () {
      var cv = G.debug.S.cardView && G.debug.S.cardView.canvas; if (!cv) return null;
      var url = ''; try { url = cv.toDataURL('image/png'); } catch (e) { url = 'ERR ' + e.message; }
      var px = cv.getContext('2d').getImageData(180, 300, 1, 1).data, top = cv.getContext('2d').getImageData(180, 5, 1, 1).data;
      return { w: cv.width, h: cv.height, png: url.slice(0, 22), len: url.length, bg: [px[0], px[1], px[2]], band: [top[0], top[1], top[2]], url: url };
    });
    if (SHOTS && card && /^data:image\/png/.test(card.url)) fs.writeFileSync(path.join(SHOTS, 'daily-card-real.png'), Buffer.from(card.url.split(',')[1], 'base64'));
    check('daily 결과 카드 PNG 360×480 · 내보내기 됨 (file:// 도)', card && card.w === 360 && card.h === 480 && card.png === 'data:image/png;base64,' && card.len > 5000, card && JSON.stringify({ w: card.w, h: card.h, len: card.len }));
    check('daily 결과 카드 배경 #1B1F3B · 위 띠 = 스테이지 강조색', card && card.bg.join() === '27,31,59' && card.band.join() !== '27,31,59', card && JSON.stringify({ bg: card.bg, band: card.band }));
    var popSec = await dp.evaluate(function () { return G.CONFIG.daily.popSec; });
    check('daily 결과 카드 0.4초 튀어 오름 (popSec 0.4 · 클릭 직후 애니 중간부터 0.4초 넘게 이어짐)', popSec === 0.4 && pop.length >= 3 && pop[0] < 0.2 && pop[pop.length - 1] >= 0.4 && pop.every(function (v, i) { return !i || v > pop[i - 1]; }), 'popSec ' + popSec + ' · t ' + pop[0] + ' → ' + pop[pop.length - 1] + ' (' + pop.length + '프레임)');
    // 헤드리스 크롬의 navigator.share 는 답이 없어서 내려받기 길로 (폰의 공유 창은 실기기에서 봐야 함)
    await dp.evaluate(function () { G.shareNoNative = true; });
    await clickBtn(dp, 'cardSave'); await dp.waitForTimeout(300);
    var saved = await dp.evaluate(function () { return G.debug.lastCard; });
    check('daily 「그림 저장」 → 내려받기/공유', saved === 'saved' || saved === 'shared', String(saved));
    await clickBtn(dp, 'cardClose');
    // 두 번째 판 = 연습
    await clickBtn(dp, 'dailyAgain'); await dp.waitForTimeout(200);
    var g2 = await dp.evaluate(function () { var S = G.debug.S; return { daily: S.run && S.run.daily, rec: JSON.parse(localStorage.getItem('buggi2_daily')) }; });
    await dp.evaluate(function () { var S = G.debug.S; S.ruleCard = null; S.run.floor = 5; S.run.phase = 'over'; G.debug.daily.finish(false); });
    var g3 = await dp.evaluate(function () { return JSON.parse(localStorage.getItem('buggi2_daily')); });
    check('daily 두 번째 판 = 연습 (공식 기록은 첫 판 그대로 4층, 연습 최고 따로)', g2.daily && g2.daily.official === false && g3.off.floor === 4 && g3.prac && g3.prac.floor === 5 && g3.tries === 2, JSON.stringify({ off: g3.off.floor, prac: g3.prac, tries: g3.tries }));
    check('daily 콘솔 에러 0', dp.errs.length === 0, dp.errs.join(' | '));
    await dp.ctx.close();
    // 저장 불가 → 경고
    var block = function () { try { Object.defineProperty(window, 'localStorage', { get: function () { throw new Error('blocked'); } }); } catch (e) { /* 무시 */ } };
    var np = await open(RAID + '#daily', 375, 667, block);
    var nw = await np.evaluate(function () {
      var cv = document.getElementById('game').getContext('2d'), got = [], of = cv.fillText;
      cv.fillText = function (s) { got.push(String(s)); return of.apply(this, arguments); }; G.render.frame(G.debug.S); cv.fillText = of;
      return { card: !!G.debug.S.dailyCard, noSave: G.debug.S.dailyCard && G.debug.S.dailyCard.noSave, warn: got.filter(function (s) { return /저장하지 못해요/.test(s); }) };
    });
    await shot(np, 'daily-nosave-375');
    check('daily 허브 #daily → 안내 창 · 저장 불가(시크릿) 경고', nw.card && nw.noSave && nw.warn.length === 1, JSON.stringify(nw));
    check('daily 저장 불가 콘솔 에러 0', np.errs.length === 0, np.errs.join(' | '));
    await np.ctx.close();
    // 허브 2번 칸
    var hubSeed = function () { try { if (sessionStorage.getItem('h2')) return; sessionStorage.setItem('h2', '1'); localStorage.clear(); localStorage.setItem('buggi2_daily', JSON.stringify({ v: 1, date: '2027-01-03', tries: 1, done: true, off: { stage: 1, floor: 5, win: true, reso: [], stars: 2, combo: 9 } })); } catch (e) { /* 무시 */ } };
    var hp2 = await open(BASE + 'index.html?devnow=2027-01-03T12:00', 375, 700, hubSeed);
    var c2 = await hp2.evaluate(function () { var a = document.querySelector('#today a.d2'); return a ? { cls: a.className, s: a.querySelector('.s').textContent, href: a.getAttribute('href') } : null; });
    check('daily 허브 2번 칸 = 오늘의 던전 ✓ 정복 ⭐2 (→ #daily, devnow 전달)', c2 && /done/.test(c2.cls) && /정복 ⭐2/.test(c2.s) && /02-block-raid\/index\.html\?devnow=.*#daily$/.test(c2.href), JSON.stringify(c2));
    await hp2.ctx.close();
  }

  // ───────── 공용 손맛 feel.js (8번, 7번은 종료) ─────────
  if (want('feel')) {
    var CD = BASE + 'games/08-city-drift/index.html';
    var p8 = await open(CD, 375, 667, function () { try { if (!sessionStorage.getItem('c8')) { localStorage.clear(); localStorage.setItem('buggi8_onboard', '1'); sessionStorage.setItem('c8', '1'); } } catch (e) { /* 무시 */ } }, { wait: 1200 });
    var f8 = await p8.evaluate(function () {
      return new Promise(function (res) {
        G.debug.setOnboarded(); G.debug.start('seoul', 'race'); G.debug.skip();
        var S = G.debug.S, tiers = [], stops = [], A = G.audio, o = A.tier; A.tier = function (lv) { tiers.push(lv); return o.apply(this, arguments); };
        var out = [];
        setTimeout(function () {
          [1, 2, 3].forEach(function (lv) {
            var t0 = performance.now();
            G.debug.event({ type: 'boost', d: { kick: true, lv: lv } });
            out.push({ lv: lv, flash: G.feel.flashT, alpha: +G.feel.flashAlpha(S.feelA).toFixed(3), ms: +(performance.now() - t0).toFixed(2), stop: G.feel.stopT });
          });
          var f0 = null; requestAnimationFrame(function (a) { f0 = a; requestAnimationFrame(function (b) {
            res({ out: out, tiers: tiers, freqs: [1, 2, 3].map(function (l) { return BuggiFeel.tierFreqs(l).join('/'); }), shake: S.lastShake, gap: +(b - f0).toFixed(1) });
          }); });
        }, 600);
      });
    });
    check('feel 8번 부스트 발동 → 같은 처리에서 흰 번쩍임 (반응 ≤16ms)', f8.out.every(function (x) { return x.flash > 0 && x.ms <= 16; }), JSON.stringify(f8.out));
    check('feel 8번 1·2·3단 음 서로 다름 (음 수·높이)', f8.tiers.join() === '1,2,3' && f8.freqs[0] !== f8.freqs[1] && f8.freqs[1] !== f8.freqs[2], f8.freqs.join(' | '));
    check('feel 8번 레이싱 히트스톱 없음', f8.out.every(function (x) { return x.stop === 0; }));
    var s8 = await p8.evaluate(function () { return new Promise(function (res) { var S = G.debug.S, mx = 0; S.shake = 'on'; G.debug.event({ type: 'boost', d: { kick: true, lv: 3 } }); var n = 0; (function f() { mx = Math.max(mx, S.lastShake || 0); if (++n < 20) requestAnimationFrame(f); else { S.shake = 'off'; G.debug.event({ type: 'boost', d: { kick: true, lv: 3 } }); var m2 = 0, k = 0; (function g() { m2 = Math.max(m2, S.lastShake || 0); if (++k < 10) requestAnimationFrame(g); else res({ on: mx, off: m2 }); })(); } })(); }); });
    check('feel 8번 흔들림 ≤2px (큰 부스트 포함) · 흔들림 끔이면 0', s8.on <= 2 && s8.off === 0, JSON.stringify(s8));
    check('feel 8번 콘솔 에러 0', p8.errs.length === 0, p8.errs.join(' | '));
    await shot(p8, 'feel-drift-375');
    await p8.ctx.close();
  }

  // ───────── 6번 #daily (모바일 = PC 안내, PC = 도전의 돌) — 옛 g10 묶음에서 남김 ─────────
  if (want('hub')) {
    var p6m = await open(BASE + 'games/06-buggi-quest/index.html#daily', 375, 667, null, { wait: 900 });
    var m6 = await p6m.evaluate(function () { var e = document.getElementById('pcOnlyDaily'); return { entry: G.dailyEntry, shown: !!e && !e.classList.contains('hidden') && e.getBoundingClientRect().height > 0, txt: e && e.textContent }; });
    check('hub 6번 #daily 모바일 → 「PC에서 해 주세요」', m6.entry === 'pc' && m6.shown && /PC에서 해 주세요/.test(m6.txt), JSON.stringify(m6));
    await p6m.ctx.close();
    var p6 = await open(BASE + 'games/06-buggi-quest/index.html', 1280, 720, function () { try { if (!sessionStorage.getItem('s6')) { localStorage.clear(); sessionStorage.setItem('s6', '1'); } } catch (e) { /* 무시 */ } }, { touch: false, wait: 900 });
    await p6.evaluate(function () { G.debug.start('knight'); });
    await p6.goto(BASE + 'games/06-buggi-quest/index.html#daily'); await p6.reload(); await p6.waitForTimeout(1200);
    var d6 = await p6.evaluate(function () { var m = document.querySelector('.modal h2, #modal h2'); return { entry: G.dailyEntry, modal: m ? m.textContent : null }; });
    check('hub 6번 #daily PC → 바로 「도전의 돌」(오늘의 보스) 창', d6.entry === 'stone' && /오늘의 보스/.test(d6.modal || ''), JSON.stringify(d6));
    check('hub 6번 #daily 콘솔 에러 0', p6.errs.length === 0 && p6m.errs.length === 0, p6.errs.concat(p6m.errs).join(' | '));
    await p6.ctx.close();
  }

  if (PROD) {
    var base = PROD.replace(/\/?$/, '/');
    var pp = [['허브', ''], ['2번', 'games/02-block-raid/'], ['8번', 'games/08-city-drift/']];
    for (var q = 0; q < pp.length; q++) {
      var pg = await open(base + pp[q][1], 375, 667, null, { wait: 1200 });
      var dbg = await pg.evaluate(function () { return typeof (window.G && G.debug); });
      check('prod ' + pp[q][0] + ' 200 · G.debug 없음 · 콘솔 에러 0', pg.status === 200 && dbg === 'undefined' && pg.errs.length === 0, pg.status + ' ' + dbg + ' ' + pg.errs.join(' | '));
      await pg.ctx.close();
    }
  }
  await browser.close();

  if (want('regress')) {
    [['8번 play-check', 'games/08-city-drift/tools/play-check.js'], ['8번 v03-check', 'games/08-city-drift/tools/v03-check.js'], ['8번 bot-sim', 'games/08-city-drift/tools/bot-sim.js'],
      ['스프린트 24 (8번 v0.4 6도시·열림 사슬·핀·오늘의 도시·여권·기믹 · 6·2번 버그 재현)', 'tools/sprint24-check.js'],
      ['스프린트 25 (8번 v0.4.1 · 9번 v0.1.1)', 'tools/sprint25-check.js'],
      ['스프린트 26 (9번 v0.2 점등·조기 종료·표하슬핑·콤보·주간 도장·공유 · 8번 v0.4.2)', 'tools/sprint26-check.js'],
      ['스프린트 27 (6번 v0.6 카메라·분위기·처치 손맛·무력화 정예·첫 대장 · 저장 보존)', 'tools/sprint27-check.js'],
      ['스프린트 28 (4번 v0.3 관측 순간·스티커·떠오름·위기 컷인·동면 점프 · 6번 v0.6.1 · 9번 v0.2.2)', 'tools/sprint28-check.js'],
      ['스프린트 29 (11번 버기 스포츠 대회 v0.1 · 6번 번쩍임 ≤3Hz · 4번 동면 헛클릭)', 'tools/sprint29-check.js'],
      ['11번 bot-sim (봇 3종·상한·대안 입력·컬링 1만 샷·데일리)', 'games/11-buggi-sports/tools/bot-sim.js'],
      ['9번 play-check (모의 인식·읽어 주기)', 'games/09-daily-english/tools/play-check.js'],
      ['9번 단위 시험 (KST · 장면 순환 고정)', 'games/09-daily-english/tools/unit-test.js']].forEach(function (t) {
      var r = runNode(t[1], []), tail = r.out.trim().split('\n').slice(-1)[0];
      check('regress ' + t[0] + ' (종료 코드 0)', r.code === 0, tail);
    });
  }

  var bad = results.filter(function (r) { return !r[1]; });
  console.log((bad.length ? '실패 ' + bad.length + ' / ' : '모두 통과 ') + (results.length - bad.length) + '/' + results.length);
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

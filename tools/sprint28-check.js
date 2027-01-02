/* 스프린트 #28 확인 — 4번 버기 별길 항해 v0.3 「깨어서 보는 우주」 + 6번 v0.6.1 · 9번 v0.2.2 작은 수정.
 * 실행: node tools/sprint28-check.js [--only bot,sim,obs,feel,cut,sleep,launch,result,save,g6,g9] [--shots docs/sprint28-shots] [--prod https://jetbench.github.io/bwebgame/]
 * 준비: tools/check-all.js 와 같음 (PW_CORE=.../node_modules/playwright-core, 크롬은 %LOCALAPPDATA%/ms-playwright 자동)
 * bot    (node) 봇 1000판: smart(늘 동면) 완주 ≥90% · 스티커 판당 ≤1 · mixed(섞어 쓰기) 판당 ≥2 · kid ≥2 · awake/smart/avg 도달률 = v0.2 그대로 ·
 *        관측 칸을 깨어서 간 mixed 가 그 구간에서 죽지 않음(목성·토성 도달 ≥99%) · 저장 안전장치 --save-test 통과 · 결과 docs/bot/star-voyage-v03.json
 * sim    (node) 관측 순간은 난수를 쓰지 않음 · 동면하면 그 구간 관측은 놓침(missed) · 스티커는 자원을 바꾸지 않음(실패 보상 없음) ·
 *        위기 컷인 20 이하 처음 1번(자원별) · 옛 v0.2 저장(obs 없음)도 그대로 돌아감
 * launch (375×667 터치) 새 항해 = 바로 3-2-1 발사 → 2초 안에 출발, 글 패널은 그 뒤 · 첫 칸에서 관측 순간(혜성)
 * obs    관측 순간 탭 → 스티커 96px 원형 · 흰 테두리 4px · 외곽선 #10151C 2px · −8° · 320ms · buggi4_stickers 영구 · 항해 일지 6칸(미획득 실루엣)
 * feel   자원 떠오름(아이콘 14px · 900 · 15px · 24px · 700ms · 마지막 250ms · #6DFFB0/#FF7A8A · 120ms 간격 · 칩 1.12 180ms) · 늘/줄 소리 · 음소거 M ·
 *        모든 경로(정비·퀴즈·항로·사건·동면·탐험 착륙)에서 뜸 · 정비 6종 SVG(24 그리드·외곽선 #10151C 2px)
 * cut    위기 컷인: 56px 띠 · 240/1200/200ms · 비네트 #FF5A6E 18% · 표하슬핑 놀람 72px · 「산소 18% — 지금 고르세요」 · 자원별 1번 · 흔들림 0
 * sleep  동면 점프 ≤1.2초 · 별빛 늘어남 · 날짜 카운터 · 탭하면 넘어감 · 「놓친 관측 −n」 회색 #A9B6D8 (지나친 관측이 있을 때만)
 * result 결과 화면 「스티커 n/6」 한 줄 · 자랑 글(이모지)에 스티커 줄
 * save   옛 buggi4_ 저장(v0.2 형식) 이어하기 · 새로고침 · 흔들림 끄기(buggi4_shake) · 음소거 · 콘솔 에러 0 · 강제 다크 모드 아이콘 색 그대로
 * g6     6번 v0.6.1: 걷는 중 끌림 진행 반대 성분 빼기(도망칠 때 시야) · 프레임당 ≤2px · respawn → resetCam · 「입자 켬/끔」 · 버전 글자 ·
 *        치명타·궁극기 저음 한 겹 + 1프레임 흰 번쩍임(흔들림 끔이면 없음) · 멈춤 상한 50ms 그대로 · 범위 스킬 꼬리음(맞은 수만큼 반음)
 * g9     9번 v0.2.2: 중간 글 2번 이어지면/통과선 넘으면 정식 채점 (unit-test)
 * --prod 운영 4번 200 · 시험 훅(SV.ui.obs) 없음 */
'use strict';
var path = require('path'), fs = require('fs'), cp = require('child_process'), vm = require('vm');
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
var ONLY = arg('--only') ? arg('--only').split(',') : null, PROD = arg('--prod');
var SHOTS = path.resolve(ROOT, arg('--shots') || 'docs/sprint28-shots');
fs.mkdirSync(SHOTS, { recursive: true });
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
var G4 = BASE + 'games/04-star-voyage/index.html', G6 = BASE + 'games/06-buggi-quest/index.html';
function runNode(file, a) { var r = cp.spawnSync(process.execPath, [path.join(ROOT, file)].concat(a || []), { cwd: ROOT, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; }

/* ───────── node: 게임과 같은 data.js + sim.js ───────── */
function simCtx() {
  var ctx = { Math: Math, JSON: JSON, console: console }; ctx.window = ctx; vm.createContext(ctx);
  ['js/data.js', 'js/sim.js', 'js/saveslot.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, 'games/04-star-voyage', f), 'utf8'), ctx, { filename: f }); });
  return ctx.SV;
}

if (want('bot')) {
  var jf = path.join(ROOT, 'docs/bot/star-voyage-v03.json');
  var br = runNode('games/04-star-voyage/tools/bot-sim.js', ['1000', '--json', jf]);
  var B = br.code === 0 ? JSON.parse(fs.readFileSync(jf, 'utf8')) : null;
  check('bot bot-sim 1000판 (종료 코드 0)', !!B, br.out.slice(-200));
  if (B) {
    var sm = B.smart, mx = B.mixed, kd = B.kid;
    check('bot smart(늘 동면) 완주 ≥90% (' + sm.end + '%) · 스티커 판당 ≤1 (' + sm.stickersPerRun + ', 최대 ' + sm.stickersMax + ')', sm.end >= 90 && sm.stickersPerRun <= 1 && sm.stickersMax <= 1);
    check('bot mixed(섞어 쓰기) 스티커 판당 ≥2 (' + mx.stickersPerRun + ' · 2장 이상 ' + mx.stickers2plus + '%) · 완주 ' + mx.end + '%', mx.stickersPerRun >= 2, JSON.stringify(mx.stickerRate));
    check('bot kid 스티커 판당 ≥2 (' + kd.stickersPerRun + ' · 2장 이상 ' + kd.stickers2plus + '%)', kd.stickersPerRun >= 2, JSON.stringify(kd.stickerRate));
    check('bot 관측 칸을 깨어서 가도 그 구간에서 살아남음: mixed 목성 ' + mx.jupiter + '% · 토성 ' + mx.saturn + '% (≥99%)', mx.jupiter >= 99 && mx.saturn >= 99);
    // v0.2 기준 (docs/star-voyage-bot-report.md §2): 관측 순간이 난수를 쓰지 않아 사건 흐름·도달률 그대로
    check('bot awake·smart·avg 도달률 = v0.2 그대로 (목성 0.2% · 완주 97.5% · 토성 68.3%)', B.awake.jupiter === 0.2 && sm.end === 97.5 && B.avg.saturn === 68.3, 'awake 목성 ' + B.awake.jupiter + ' · smart 완주 ' + sm.end + ' · avg 토성 ' + B.avg.saturn);
  }
  var stt = runNode('games/04-star-voyage/tools/bot-sim.js', ['--save-test']);
  check('bot 저장 안전장치 --save-test (종료 코드 0)', stt.code === 0, stt.out.trim().split('\n').slice(-1)[0]);
}

if (want('sim')) {
  var SV = simCtx(), Sim = SV.Sim;
  check('sim 관측 순간 6종 · 자리 = 지구~세레스 또는 동면에서 깨어 다시 출발한 첫 칸', SV.OBS.length === 6 && SV.OBS.every(function (o) { return o.to <= 3 || o.step === 1; }), SV.OBS.map(function (o) { return o.id + '@' + o.to + '.' + o.step; }).join(' '));
  // 같은 시드·같은 고르기 → 관측이 있든 없든 rng 그대로
  var a = Sim.newGame(77), b = Sim.newGame(77); Sim.depart(a); Sim.depart(b);
  var ra = Sim.chooseNode(a, 0); Sim.seeObs(a, ra.obs); var rb = Sim.chooseNode(b, 0);
  check('sim 지구→달 첫 칸 = 혜성 꼬리 · 관측은 난수를 쓰지 않음 (보든 안 보든 rng 같음)', ra.obs === 'comet' && rb.obs === 'comet' && a.rng === b.rng);
  var before = JSON.stringify(b.res); Sim.seeObs(b, 'comet');
  check('sim 스티커는 자원을 바꾸지 않음 (실패 보상 없음 · 본 순간 그대로)', JSON.stringify(b.res) === before && Sim.obsCount(b) === 1);
  // 화성 궤도에서 동면 → 그 구간 관측 3개 놓침
  var s = Sim.newGame(5); s.stop = 2; s.phase = 'orbit'; var sl = Sim.sleep(s);
  check('sim 화성에서 바로 동면 → 그 구간 관측 3개(먼지 폭풍·반짝임·이다) 놓침', sl && sl.missed.join() === 'dust,belt,ida', sl && sl.missed.join());
  var s2 = Sim.newGame(5); s2.stop = 2; s2.phase = 'orbit'; Sim.depart(s2); var r2 = Sim.chooseNode(s2, 0); Sim.seeObs(s2, r2.obs); Sim.afterStep(s2); var sl2 = Sim.sleep(s2);
  check('sim 첫 칸만 깨어서 → 먼지 폭풍은 보고 나머지 2개만 놓침', r2.obs === 'dust' && sl2 && sl2.missed.join() === 'belt,ida', (r2.obs) + ' / ' + (sl2 && sl2.missed.join()));
  var c = Sim.newGame(9); c.res.o2 = 19; var k1 = Sim.crisisNew(c); c.res.o2 = 12; var k2 = Sim.crisisNew(c); c.res.o2 = 60; c.res.o2 = 18; var k3 = Sim.crisisNew(c); c.res.food = 20; var k4 = Sim.crisisNew(c);
  check('sim 위기 컷인 = 20 이하 처음 1번 (자원별, 항해 동안 한 번)', k1.join() === 'o2' && !k2.length && !k3.length && k4.join() === 'food');
  var old = Sim.newGame(3); delete old.obs; delete old.stats.obs; Sim.depart(old); var ro = Sim.chooseNode(old, 0);
  check('sim 옛 v0.2 상태(obs 없음)도 그대로 관측 순간이 나옴', ro.obs === 'comet' && Sim.seeObs(old, 'comet') && Sim.obsCount(old) === 1);
}

(async function () {
  var needBrowser = ['launch', 'obs', 'feel', 'cut', 'sleep', 'result', 'save', 'g6'].some(want) || PROD;
  if (want('g9')) { var u9 = runNode('games/09-daily-english/tools/unit-test.js'); check('g9 9번 unit-test (중간 글 정식 채점 규칙 포함) 종료 코드 0', u9.code === 0 && /중간 글이 2번 이어지면/.test(u9.out) && /통과선을 넘은 중간 글/.test(u9.out), u9.out.trim().split('\n').slice(-1)[0]); }
  if (!needBrowser) return finish();
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true, args: ['--disable-gpu-vsync'] });
  async function open(url, opt) {
    opt = opt || {};
    var ctx = await browser.newContext({ viewport: { width: opt.w || 375, height: opt.h || 667 }, deviceScaleFactor: opt.dpr || 2, isMobile: !opt.pc, hasTouch: !opt.pc, colorScheme: opt.dark ? 'dark' : 'light', reducedMotion: opt.rm || 'no-preference' });
    if (opt.init) await ctx.addInitScript(opt.init, opt.initArg);
    var p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); });
    p.on('pageerror', function (e) { p.errs.push(e.message); });
    p.on('dialog', function (dd) { dd.dismiss().catch(function () {}); });
    await p.goto(url); await p.waitForTimeout(opt.wait || 600);
    return p;
  }
  function shot(p, name) { return p.screenshot({ path: path.join(SHOTS, name) }); }
  var clear4 = function () { try { if (!sessionStorage.getItem('s28')) { localStorage.clear(); sessionStorage.setItem('s28', '1'); } } catch (e) { /* 무시 */ } };
  // 궤도 저장 하나 만들기 (게임의 SV.Save.onArrive 그대로) → 새로고침 → 이어하기
  async function orbitAt(p, stop, tweak) {
    await p.evaluate(function (a) {
      var s = SV.Sim.newGame(12345); s.stop = a[0]; s.phase = 'orbit'; s.work = 3; s.day = 100 + a[0] * 50;
      if (a[1]) a[1].forEach(function (kv) { if (kv[0] === 'capsule') s.capsule = kv[1]; else if (kv[0] === 'del') { delete s.obs; delete s.stats.obs; delete s.flags.cut; } else s.res[kv[0]] = kv[1]; });
      SV.Save.onArrive(SV.store.raw, s);
    }, [stop, tweak || null]);
    await p.reload(); await p.waitForTimeout(500);
    await p.click('#bCont'); await p.waitForTimeout(400);
  }

  /* ───────── launch + obs ───────── */
  if (want('launch') || want('obs')) {
    var p = await open(G4, { init: clear4 });
    var t0 = await p.evaluate(function () { return performance.now(); });
    await p.click('#bNew');
    var seq = await p.evaluate(function () { return new Promise(function (ok) { var t = performance.now(), seen = [], first = null; (function f() { var c = document.querySelector('#cd b'), txt = c ? c.textContent : ''; if (txt && seen[seen.length - 1] !== txt) { seen.push(txt); if (first === null) first = performance.now() - t; } var m = document.querySelector('#mOk'); if (m || performance.now() - t > 4000) ok({ seen: seen, first: Math.round(first), panel: Math.round(performance.now() - t), scene: SV.scene.kind, phase: SV.S.phase, to: SV.S.travel && SV.S.travel.to }); else requestAnimationFrame(f); })(); }); });
    check('launch 새 항해 = 바로 3-2-1 발사 (처음 숫자 ' + seq.first + 'ms 안) → 출발 · 글 패널은 그 뒤 ' + seq.panel + 'ms (≤2초)', seq.seen.join() === '3,2,1,발사!' && seq.first <= 150 && seq.panel <= 2000 && seq.phase === 'travel' && seq.to === 1, JSON.stringify(seq));
    await shot(p, 'launch-intro.png');
    await p.click('#mOk'); await p.waitForTimeout(200);
    await p.click('[data-n="0"]'); await p.waitForTimeout(1150);
    var om = await p.evaluate(function () { var c = document.querySelector('#obsC'), b = document.querySelector('#obsTap'); return { has: !!c && !!b, title: (document.querySelector('.modal h2') || {}).textContent, firstMin: 0 }; });
    check('launch 첫 칸(지구→달)에서 관측 순간 「혜성 꼬리」 · 탭 단추', om.has && /혜성 꼬리/.test(om.title), JSON.stringify(om));
    await shot(p, 'obs-moment.png');
    // 장면(캔버스)을 탭해도 스티커
    await p.tap('#obsC'); await p.waitForTimeout(400);
    var st = await p.evaluate(function () {
      var c = document.querySelector('#obsS'), cs = getComputedStyle(c), m = new DOMMatrix(cs.transform);
      return { w: c.getBoundingClientRect().width, cw: cs.width, bw: cs.borderTopWidth, bc: cs.borderTopColor, br: cs.borderRadius, sh: cs.boxShadow, rot: +(Math.atan2(m.b, m.a) * 180 / Math.PI).toFixed(1), dur: cs.animationDuration, name: cs.animationName, ls: localStorage.getItem('buggi4_stickers'), n: SV.Sim.obsCount(SV.S), res: JSON.stringify(SV.S.res) };
    });
    check('obs 스티커 96px 원형 · 흰 테두리 4px · 외곽선 #10151C 2px · −8° · 붙는 연출 320ms', st.cw === '96px' && st.bw === '4px' && st.bc === 'rgb(255, 255, 255)' && st.br === '50%' && /rgb\(16, 21, 28\) 0px 0px 0px 2px/.test(st.sh) && st.rot === -8 && st.dur === '0.32s' && st.name === 'stick', JSON.stringify(st));
    check('obs buggi4_stickers 에 영구 저장 (이번 항해 1장)', /"comet":/.test(st.ls || '') && st.n === 1, st.ls);
    await shot(p, 'obs-sticker.png');
    await p.click('#obsOk'); await p.waitForTimeout(300);
    // 새로고침 뒤에도 남음 + 항해 일지 6칸
    await p.reload(); await p.waitForTimeout(500);
    var tl = await p.evaluate(function () { var b = document.querySelector('#bLog'); return b ? b.textContent : ''; });
    await p.click('#bLog'); await p.waitForTimeout(300);
    var jr = await p.evaluate(function () {
      var bs = [].slice.call(document.querySelectorAll('.jr button')), lock = bs.filter(function (b) { return b.classList.contains('lock'); });
      var c = lock[0] && lock[0].querySelector('canvas'), g = c && c.getContext('2d'), d = g && g.getImageData(0, 0, c.width, c.height).data, dark = 0, n = 0;
      if (d) for (var i = 0; i < d.length; i += 16) { n++; if (d[i] < 120 && d[i + 1] < 130 && d[i + 2] < 170) dark++; }
      var over = bs.some(function (b) { var r = b.getBoundingClientRect(); return [].slice.call(b.querySelectorAll('b, small')).some(function (t) { var q = t.getBoundingClientRect(); return t.scrollWidth > t.clientWidth + 1 || q.left < r.left - 1 || q.right > r.right + 1; }); });   // 글자 잘림·넘침 (스티커는 −8° 돌아 있어 상자가 조금 커 보임 → 글자만 잼)
      return { n: bs.length, got: bs.length - lock.length, lockNames: lock.map(function (b) { return b.querySelector('b').textContent; }).join(','), darkShare: n ? +(dark / n).toFixed(2) : 0, over: over, h2: document.querySelector('.modal h2').textContent, docW: document.documentElement.scrollWidth };
    });
    check('obs 새로고침 뒤 처음 화면 「일지 1/6」 · 항해 일지 6칸 (획득 1 · 미획득 5 = 실루엣 「???」)', /1\/6/.test(tl) && jr.n === 6 && jr.got === 1 && /^(\?\?\?,){4}\?\?\?$/.test(jr.lockNames) && jr.darkShare > 0.6 && !jr.over && jr.docW <= 375, tl + ' · ' + JSON.stringify(jr));
    await shot(p, 'sticker-journal.png');
    check('obs 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  /* ───────── feel: 자원 떠오름 + 소리 + 모든 경로 ───────── */
  if (want('feel')) {
    var pf = await open(G4, { init: clear4 });
    await orbitAt(pf, 2, [['water', 60], ['o2', 70], ['food', 70], ['power', 70]]);   // 퀴즈 보너스(가장 적은 자원 +5)가 보이게 100 아래로
    // 소리 호출 기록 (음소거 존중은 audio.js ready() 가 맡음 → 켜짐/꺼짐에 따라 실제 소리 노드 수로 확인)
    await pf.evaluate(function () { window.__tick = []; var o = SV.audio.tick; SV.audio.tick = function (up) { window.__tick.push({ up: up, at: performance.now() }); return o.apply(this, arguments); }; });
    var f0 = await pf.evaluate(function () { return SV.fxLog.length; });
    await pf.evaluate(function () { var s = SV.S; s.res.o2 -= 2; s.res.food += 0; s.res.mind -= 5; s.res.water += 3; s.capsule -= 4; SV.ui.hud(true); });
    await pf.waitForTimeout(60);
    var fl = await pf.evaluate(function () {
      var els = [].slice.call(document.querySelectorAll('#rfl .rf')), e = els[0], cs = e ? getComputedStyle(e) : null, sp = e ? getComputedStyle(e.querySelector('span')) : null, ic = e && e.querySelector('svg');
      var chip = document.querySelector('.rc.pop'), ccs = chip ? getComputedStyle(chip) : null;
      return { n: els.length, txt: e ? e.textContent : '', col: cs && cs.color, fw: sp && sp.fontWeight, fs: sp && sp.fontSize, ic: ic ? ic.getAttribute('width') : null, anim: cs && cs.animationName, dur: cs && cs.animationDuration, delay: cs && cs.animationDelay, ease: cs && cs.animationTimingFunction, chipAnim: ccs && ccs.animationName, chipDur: ccs && ccs.animationDuration, pops: document.querySelectorAll('.rc.pop').length };
    });
    await pf.waitForTimeout(600);
    var fl2 = await pf.evaluate(function (f0) {
      var L = SV.fxLog.slice(f0).filter(function (x) { return x.kind === 'float'; }), gaps = [];
      for (var i = 1; i < L.length; i++) gaps.push(Math.round(L[i].at - L[i - 1].at));
      var ups = [].slice.call(document.querySelectorAll('#rfl .rf')).map(function (e) { return getComputedStyle(e).color; });
      return { list: L.map(function (x) { return x.k + (x.d > 0 ? '+' : '') + x.d; }).join(' '), gaps: gaps, ticks: window.__tick.map(function (t) { return t.up ? 'U' : 'D'; }).join(''), cols: ups };
    }, f0);
    check('feel 떠오름 = 바뀐 칩마다 (캡슐 포함) · 아이콘 14px + 「−2」 · 굵기 900 · 15px · 줄면 #FF7A8A', fl.n >= 1 && fl.txt === '−2' && fl.ic === '14' && fl.fw === '900' && fl.fs === '15px' && fl.col === 'rgb(255, 122, 138)' && /o2-2 water\+3 mind-5 capsule-4/.test(fl2.list), JSON.stringify(fl) + ' ' + fl2.list);
    check('feel 24px 위로 700ms ease-out + 마지막 250ms 사라짐 · 칩 scale 1.12 180ms', fl.anim === 'rfUp, rfFade' && fl.dur === '0.7s, 0.25s' && fl.delay === '0s, 0.45s' && /ease-out/.test(fl.ease) && fl.chipAnim === 'chipPop' && fl.chipDur === '0.18s' && fl.pops === 4, JSON.stringify(fl));
    var kf = await pf.evaluate(function () { var out = {}; [].slice.call(document.styleSheets).forEach(function (sh) { [].slice.call(sh.cssRules).forEach(function (r) { if (r.type === 7 && /^(rfUp|chipPop|rfFade)$/.test(r.name)) out[r.name] = r.cssText.replace(/\s+/g, ' '); }); }); return out; });
    check('feel 키프레임: 위로 24px · 칩 1.12 · 사라짐', /-24px/.test(kf.rfUp) && /scale\(1\.12\)/.test(kf.chipPop) && /opacity: 0/.test(kf.rfFade), JSON.stringify(kf));
    check('feel 여러 개는 120ms 간격 · 늘면 880Hz/줄면 220Hz 소리 하나씩 (' + fl2.ticks + ')', fl2.gaps.length === 3 && fl2.gaps.every(function (g) { return g >= 100 && g <= 170; }) && fl2.ticks === 'DUDD', JSON.stringify(fl2.gaps));
    var au = fs.readFileSync(path.join(ROOT, 'games/04-star-voyage/js/audio.js'), 'utf8');
    check('feel 소리 값: 늘 때 880Hz 사인 60ms · 줄 때 220Hz 삼각 90ms · −8dB(0.04) · 음소거(ready) 존중', /tick: play\(function \(up\) \{ if \(up\) tone\('sine', 880, 880, 0\.06, 0\.04\); else tone\('triangle', 220, 220, 0\.09, 0\.04\); \}\)/.test(au) && /function play\(fn\) \{ return function \(\) \{ if \(ready\(\)\)/.test(au) && /return ac && !muted/.test(au));
    // 모든 경로: 정비(작업) · 퀴즈 · 항로 한 칸 · 사건 결과 · 동면 · 탐험 착륙 비용
    async function floatsAfter(fn) { var n0 = await pf.evaluate(function () { return SV.fxLog.filter(function (x) { return x.kind === 'float'; }).length; }); await fn(); await pf.waitForTimeout(150); return pf.evaluate(function (n0) { return SV.fxLog.filter(function (x) { return x.kind === 'float'; }).length - n0; }, n0); }
    var paths = {};
    paths.work = await floatsAfter(async function () { await pf.click('[data-a="harvest"]'); await pf.waitForTimeout(150); await pf.click('#mOk'); });
    paths.quiz = await floatsAfter(async function () { await pf.click('[data-a="scan:mars"]'); await pf.waitForTimeout(1400); await pf.click('[data-q="1"]'); });
    await pf.click('#mOk2'); await pf.waitForTimeout(200);
    paths.explore = await floatsAfter(async function () { await pf.click('[data-a="explore:mars"]'); await pf.waitForTimeout(150); await pf.click('#mGo'); });
    await pf.evaluate(function () { SV.explore.stop ? SV.explore.stop() : 0; SV.ui.exploreHud(false); SV.ui.orbit(); });
    await pf.waitForTimeout(200);
    await pf.click('#bGo'); await pf.waitForTimeout(200);
    paths.step = await floatsAfter(async function () { await pf.click('#mAwake'); await pf.waitForTimeout(200); await pf.click('[data-n="0"]'); });
    await pf.waitForTimeout(1000);
    var hasObs = await pf.$('#obsTap'); if (hasObs) { await pf.click('#obsTap'); await pf.waitForTimeout(300); await pf.click('#obsOk'); await pf.waitForTimeout(200); }
    await pf.evaluate(function () { SV.ui.eventCard('leak'); }); await pf.waitForTimeout(350);   // (#29) 4번 v0.3.1: 카드 뜬 뒤 300ms 입력 무시
    paths.event = await floatsAfter(async function () { await pf.click('[data-o="1"]'); });
    await pf.click('#mOk'); await pf.waitForTimeout(300);
    var slept = await pf.evaluate(function () { return SV.Sim.canSleep(SV.S); });
    if (slept) paths.sleep = await floatsAfter(async function () { await pf.click('#bSleep'); await pf.waitForTimeout(60); });
    check('feel 자원이 바뀌는 모든 경로에서 떠오름 (정비·퀴즈·탐험 착륙·항로·사건·동면)', Object.keys(paths).length === 6 && Object.keys(paths).every(function (k) { return paths[k] >= 1; }), JSON.stringify(paths));
    await pf.waitForTimeout(1800);
    // 정비 6종 SVG 아이콘 (24 그리드 · 외곽선 #10151C 2px)
    var ic = await pf.evaluate(function () { return ['capsule', 'hull', 'harvest', 'msg', 'solar', 'rest'].map(function (k) { var d = document.createElement('div'); d.innerHTML = SV.icon('a_' + k, 22); var s = d.firstChild; return s && s.getAttribute('viewBox') === '0 0 24 24' && /stroke="#10151C" stroke-width="2"/.test(s.innerHTML) ? 1 : 0; }).join(''); });
    check('feel 정비 6종 아이콘 = SVG (24 그리드 · 외곽선 #10151C 2px)', ic === '111111', ic);
    check('feel 콘솔 에러 0', pf.errs.length === 0, pf.errs.join(' | '));
    await pf.ctx.close();
  }

  /* ───────── cut: 위기 컷인 ───────── */
  if (want('cut')) {
    var pc = await open(G4, { init: clear4 });
    await orbitAt(pc, 3);
    var cr = await pc.evaluate(function () { return new Promise(function (ok) {
      var rec = [], t0 = performance.now(), maxAmp = 0;
      SV.ui.setRes('o2', 18);
      (function f() {
        var c = document.getElementById('cut'), r = c.getBoundingClientRect(), v = document.getElementById('vig');
        rec.push([Math.round(performance.now() - t0), c.className, Math.round(r.top), Math.round(r.height), +getComputedStyle(v).opacity]);
        maxAmp = Math.max(maxAmp, SV.fx.amp);
        if (performance.now() - t0 < 1900) requestAnimationFrame(f);
        else {
          var img = c.querySelector('img'), cs = getComputedStyle(c);
          ok({ rec: rec.filter(function (x, i) { return i % 6 === 0; }), text: c.textContent, img: img && img.getAttribute('src'), iw: img && img.width, maxAmp: maxAmp, vbg: getComputedStyle(v).backgroundImage, cls: c.className, cutsCss: [].slice.call(document.styleSheets).map(function (sh) { return [].slice.call(sh.cssRules).filter(function (r) { return r.selectorText === '#cut.in' || r.selectorText === '#cut.in.out'; }).map(function (r) { return r.style.animation; }).join('|'); }).join('') });
        }
      })();
    }); });
    var inAt = cr.rec.find(function (x) { return x[1] === 'in' && x[2] === 0; }), outAt = cr.rec.find(function (x) { return /out/.test(x[1]); }), goneAt = cr.rec.filter(function (x) { return x[1] === ''; }).pop();
    check('cut 산소 18 → 컷인 「산소 18% — 지금 고르세요」 · 위쪽 56px 띠 · 표하슬핑 놀람 72px(승인 그림 assets/pyo/01-surprised.png)', /산소 18% — 지금 고르세요/.test(cr.text) && cr.img === 'assets/pyo/01-surprised.png' && cr.iw === 72 && cr.rec.some(function (x) { return x[3] === 56; }), JSON.stringify({ text: cr.text, img: cr.img, iw: cr.iw }));
    check('cut 240ms 밀려 들어옴 · 1.2초 머묾 · 200ms 빠짐 (CSS ' + cr.cutsCss + ')', /240ms/.test(cr.cutsCss) && /200ms/.test(cr.cutsCss) && outAt && outAt[0] >= 1400 && outAt[0] <= 1520 && goneAt && cr.cls === '', JSON.stringify(cr.rec.slice(0, 4)) + ' … out ' + (outAt && outAt[0]) + 'ms');
    check('cut 가장자리 #FF5A6E 비네트 18% · 흔들림 0', /rgba\(255, 90, 110, 0\.18\)/.test(cr.vbg) && cr.rec.some(function (x) { return x[4] > 0.9; }) && cr.maxAmp === 0, cr.vbg.slice(0, 90) + ' · 흔들림 ' + cr.maxAmp);
    await pc.evaluate(function () { SV.ui.setRes('o2', 18); }); await pc.waitForTimeout(0);
    await shot(pc, 'crisis-cutin.png').catch(function () {});
    var again = await pc.evaluate(function () { return new Promise(function (ok) { var n0 = SV.fxLog.filter(function (x) { return x.kind === 'cut'; }).length; SV.ui.setRes('o2', 12); SV.ui.setRes('o2', 40); SV.ui.setRes('o2', 17); setTimeout(function () { var L = SV.fxLog.filter(function (x) { return x.kind === 'cut'; }); ok({ more: L.length - n0, cut: JSON.stringify(SV.S.flags.cut) }); }, 100); }); });
    check('cut 같은 자원은 항해당 1번 (다시 떨어져도 없음) · S.flags.cut 에 기록(저장 따라감)', again.more === 0 && /"o2":1/.test(again.cut), JSON.stringify(again));
    await pc.waitForTimeout(1800);
    var cb = await pc.evaluate(function () { var c = document.querySelector('[data-a="harvest"]'); return !!c; });
    await pc.evaluate(function () { SV.ui.setRes('food', 19); }); await pc.waitForTimeout(700);
    await shot(pc, 'crisis-cutin.png');
    check('cut 컷인 중에도 단추 누를 수 있음 (pointer-events 없음)', cb && await pc.evaluate(function () { return getComputedStyle(document.getElementById('cut')).pointerEvents === 'none' && getComputedStyle(document.getElementById('vig')).pointerEvents === 'none'; }));
    check('cut 콘솔 에러 0', pc.errs.length === 0, pc.errs.join(' | '));
    await pc.ctx.close();
  }

  /* ───────── sleep: 동면 점프 ───────── */
  if (want('sleep')) {
    var ps = await open(G4, { init: clear4 });
    await orbitAt(ps, 2);
    await ps.click('#bGo'); await ps.waitForTimeout(200);
    var sj = await ps.evaluate(function () { return new Promise(function (ok) {
      var t0 = performance.now(), maxStretch = 0, counts = [];
      document.getElementById('mSleep').click();
      (function f() {
        var z = document.getElementById('zd'), zm = document.getElementById('zm'); if (z) counts.push(+z.textContent);
        if (zm && !window.__zm) window.__zm = { t: zm.textContent, c: getComputedStyle(zm).color };
        if (SV.scene.warp !== undefined) maxStretch = Math.max(maxStretch, 1 + 7 * Math.sin(Math.PI * Math.min(1, SV.scene.warp)));
        var e = SV.fxLog.filter(function (x) { return x.kind === 'sleepEnd'; }).pop();
        if (e && e.at > t0) { var m = window.__zm || {}; ok({ sec: +e.sec.toFixed(2), skipped: e.skipped, miss: m.t || '', col: m.c || '', c0: counts[0], c1: e.shown, day: SV.S.day, stretch: +maxStretch.toFixed(1), mono: counts.every(function (v, i) { return !i || v >= counts[i - 1]; }) }); }
        else if (performance.now() - t0 > 3000) ok({ timeout: true });
        else requestAnimationFrame(f);
      })();
    }); });
    check('sleep 동면 점프 ' + sj.sec + '초 (≤1.2) · 날짜 카운터 ' + sj.c0 + ' → ' + sj.c1 + '일째 · 별빛 늘어남 ×' + sj.stretch, !sj.timeout && sj.sec <= 1.2 && sj.c1 === sj.day && sj.c0 < sj.c1 && sj.mono && sj.stretch >= 6, JSON.stringify(sj));
    check('sleep 지나친 관측이 있으면 카운터 옆 회색 #A9B6D8 「놓친 관측 −3」', sj.miss === '놓친 관측 −3' && sj.col === 'rgb(169, 182, 216)', sj.miss + ' ' + sj.col);
    // 깨어난 뒤 사건 카드까지 정리하고 도착
    for (var g = 0; g < 4; g++) { await ps.waitForTimeout(320); var o = await ps.$('[data-o="1"]:not([disabled])') || await ps.$('[data-o="0"]'); if (o) { await o.click(); await ps.waitForTimeout(150); var ok2 = await ps.$('#mOk'); if (ok2) { await ok2.click(); await ps.waitForTimeout(200); } } }
    await shot(ps, 'after-sleep.png');
    // 탭하면 넘어감 + 관측 없는 구간(세레스 출발 전에 먼저 한 칸 깨어 → 남은 칸엔 관측 없음)은 「놓친 관측」 없음
    await orbitAt(ps, 4);
    await ps.click('#bGo'); await ps.waitForTimeout(200);
    await ps.click('#mAwake'); await ps.waitForTimeout(200); await ps.click('[data-n="0"]'); await ps.waitForTimeout(1100);
    var ob2 = await ps.$('#obsTap'); if (ob2) { await ob2.click(); await ps.waitForTimeout(200); await ps.click('#obsOk'); await ps.waitForTimeout(200); }
    for (var g2 = 0; g2 < 2; g2++) { await ps.waitForTimeout(320); var o2 = await ps.$('[data-o="1"]:not([disabled])') || await ps.$('[data-o="0"]'); if (o2) { await o2.click(); await ps.waitForTimeout(150); var k2b = await ps.$('#mOk'); if (k2b) { await k2b.click(); await ps.waitForTimeout(200); } } }
    var canS = await ps.$('#bSleep:not([disabled])');
    if (canS) {
      var sk = await ps.evaluate(function () { return new Promise(function (ok) {
        var t0 = performance.now(); document.getElementById('bSleep').click();
        setTimeout(function () { window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, 200);
        (function f() { var e = SV.fxLog.filter(function (x) { return x.kind === 'sleepEnd'; }).pop(); if (e && e.at > t0) ok({ sec: +e.sec.toFixed(2), skipped: e.skipped, miss: !!document.getElementById('zm') }); else if (performance.now() - t0 > 3000) ok({ timeout: true }); else requestAnimationFrame(f); })();
      }); });
      check('sleep 탭하면 넘어감 (' + sk.sec + '초) · 지나친 관측이 없으면 「놓친 관측」 없음', sk.skipped && sk.sec < 0.5 && !sk.miss, JSON.stringify(sk));
    } else check('sleep 탭하면 넘어감 (동면 조건이 안 돼 못 잼)', false);
    await ps.waitForTimeout(300);
    var shotSleep = await open(G4, { init: clear4 });
    await orbitAt(shotSleep, 2); await shotSleep.click('#bGo'); await shotSleep.waitForTimeout(200);
    await shotSleep.evaluate(function () { document.getElementById('mSleep').click(); }); await shotSleep.waitForTimeout(550); await shot(shotSleep, 'sleep-jump.png');
    await shotSleep.ctx.close();
    check('sleep 콘솔 에러 0', ps.errs.length === 0, ps.errs.join(' | '));
    await ps.ctx.close();
  }

  /* ───────── result: 스티커 n/6 + 자랑 글 ───────── */
  if (want('result')) {
    var pr = await open(G4, { init: clear4 });
    await pr.evaluate(function () { localStorage.setItem('buggi4_stickers', JSON.stringify({ comet: 3, dust: 140 })); });
    await orbitAt(pr, 3, [['food', 1]]);
    await pr.evaluate(function () { SV.S.obs = { comet: 3, dust: 140 }; SV.S.res.food = 0; SV.Sim.checkDeath(SV.S); SV.ui.resume(); });
    await pr.waitForTimeout(300);
    var rs = await pr.evaluate(function () { var l = document.querySelector('.stkl'); document.getElementById('bShare').click(); return new Promise(function (ok) { setTimeout(function () { ok({ line: l ? l.textContent : '', share: SV.lastShare || '' }); }, 150); }); });
    check('result 결과 화면 한 줄 「스티커 2/6」(이번 항해 2장)', /스티커 2\/6/.test(rs.line) && /이번 항해 2장/.test(rs.line), rs.line);
    check('result 자랑 글(이모지 텍스트)에 스티커 줄 「🔭 스티커 2/6 ☄️🌪️⬛⬛⬛⬛」 + 주소', /🔭 스티커 2\/6 ☄️🌪️⬛⬛⬛⬛/.test(rs.share) && /jetbench\.github\.io\/bwebgame\/games\/04-star-voyage\//.test(rs.share) && rs.share.split('\n').length === 3, JSON.stringify(rs.share));
    await shot(pr, 'result.png');
    check('result 콘솔 에러 0', pr.errs.length === 0, pr.errs.join(' | '));
    await pr.ctx.close();
  }

  /* ───────── save: 옛 저장 · 새로고침 · 흔들림 끄기 · 음소거 · 다크 ───────── */
  if (want('save')) {
    var pv = await open(G4, { init: clear4, dark: true });
    // v0.2 형식 저장 (obs · stats.obs · flags.cut 없음) + 옛 키들
    await pv.evaluate(function () { localStorage.setItem('buggi4_dex', JSON.stringify({ earth: 1, moon: 2, mars: 1 })); localStorage.setItem('buggi4_crew', JSON.stringify({ nutri: 1 })); localStorage.setItem('buggi4_best', '2'); });
    await orbitAt(pv, 2, [['del', 1], ['o2', 50]]);
    var sv = await pv.evaluate(function () { return { stop: SV.S.stop, o2: SV.S.res.o2, dex: Object.keys(SV.store.getDex()).length, crew: JSON.stringify(SV.store.getCrew()), hud: document.querySelectorAll('.rc').length }; });
    check('save 옛 v0.2 저장(관측 기록 없음) 이어하기 · 도감·동료·최고 기록 그대로', sv.stop === 2 && sv.o2 === 50 && sv.dex === 3 && sv.crew === '{"nutri":1}' && sv.hud === 8, JSON.stringify(sv));
    await pv.click('#bGo'); await pv.waitForTimeout(200); await pv.click('#mAwake'); await pv.waitForTimeout(150); await pv.click('[data-n="0"]'); await pv.waitForTimeout(1100);
    var o4 = await pv.evaluate(function () { return !!document.querySelector('#obsTap'); });
    check('save 옛 저장에서도 깨어 가면 관측 순간(화성 먼지 폭풍)', o4);
    // 강제 다크 모드: 아이콘 fill 그대로
    var dk = await pv.evaluate(function () { var svg = document.querySelector('.rc svg path, .rc svg circle'); return svg ? getComputedStyle(svg).fill : ''; });
    check('save 다크 모드(prefers-color-scheme: dark)에서 자원 아이콘 색 그대로 (산소 #7fd6ff)', dk === 'rgb(127, 214, 255)', dk);
    // 흔들림 끄기 · 음소거 M
    await pv.reload(); await pv.waitForTimeout(400);
    await pv.click('#bSet'); await pv.waitForTimeout(150);
    var sh0 = await pv.evaluate(function () { return localStorage.getItem('buggi4_shake'); });
    await pv.click('#sShake'); await pv.waitForTimeout(150);
    var sh1 = await pv.evaluate(function () { SV.fx.shake(2); return { ls: localStorage.getItem('buggi4_shake'), calm: document.body.classList.contains('calm'), amp: SV.fx.amp }; });
    check('save 흔들림 끄기 → buggi4_shake=off · 흔들림 0 · body.calm', sh1.ls === (sh0 === 'off' ? 'on' : 'off') && (sh1.ls !== 'off' || (sh1.calm && sh1.amp === 0)), JSON.stringify([sh0, sh1]));
    await pv.click('#sOk'); await pv.waitForTimeout(150);
    var m0 = await pv.evaluate(function () { return SV.audio.isMuted(); });
    await pv.keyboard.press('KeyM'); await pv.waitForTimeout(100);
    var m1 = await pv.evaluate(function () { return { m: SV.audio.isMuted(), ls: localStorage.getItem('buggi4_mute') }; });
    check('save 음소거 M → buggi4_mute (떠오름·컷인 소리도 같은 play()/ready() 를 거침)', m1.m === !m0 && m1.ls === (m1.m ? '1' : '0'), JSON.stringify(m1));
    var hooks = await pv.evaluate(function () { return { G: typeof window.G, debugLocal: typeof SV.ui.obs }; });
    check('save G.debug 없음 (4번은 G 전역이 없음) · 시험 훅은 file:// 에서만', hooks.G === 'undefined' && hooks.debugLocal === 'function', JSON.stringify(hooks));
    check('save 콘솔 에러 0 (다크 모드)', pv.errs.length === 0, pv.errs.join(' | '));
    await pv.ctx.close();
    // 375×667 가로 넘침 없음 (처음 화면 · 궤도)
    var pn = await open(G4, { init: clear4 });
    var ov = await pn.evaluate(function () { return document.documentElement.scrollWidth; });
    await orbitAt(pn, 2);
    var ov2 = await pn.evaluate(function () { return { w: document.documentElement.scrollWidth, hud: [].slice.call(document.querySelectorAll('.hrow > *')).every(function (e) { return e.getBoundingClientRect().right <= 375; }) }; });
    await shot(pn, 'res-float-orbit.png');
    check('save 375px 가로 넘침 없음 (처음 화면 ' + ov + ' · 궤도 ' + ov2.w + ') · HUD 단추 4개 안 넘침', ov <= 375 && ov2.w <= 375 && ov2.hud);
    await pn.ctx.close();
  }

  /* 강제 다크 모드(크롬 --force-dark-mode): 아이콘(자원 8 + 정비 6 + 스티커 테두리) 픽셀이 보통 모드와 똑같은지 */
  if (want('save')) {
    async function iconShot(dark) {
      var br2 = await pw.chromium.launch({ executablePath: findChrome(), headless: true, args: dark ? ['--force-dark-mode', '--enable-features=WebContentsForceDark'] : [] });
      var c2 = await br2.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1 }), p2 = await c2.newPage();
      await p2.goto(G4); await p2.waitForTimeout(400);
      await p2.evaluate(function () {
        var d = document.createElement('div'); d.id = 'icT'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#222;padding:6px;display:flex;flex-wrap:wrap;gap:4px;width:300px';
        d.innerHTML = ['o2', 'water', 'food', 'power', 'hull', 'hp', 'mind', 'capsule', 'a_capsule', 'a_hull', 'a_harvest', 'a_msg', 'a_solar', 'a_rest'].map(function (k) { return SV.icon(k, 24); }).join('') + '<canvas class="stk" width="96" height="96" style="transform:none"></canvas>';
        document.body.appendChild(d); var c = d.querySelector('canvas'), g = c.getContext('2d'); g.fillStyle = '#123'; g.fillRect(0, 0, 96, 96);
      });
      await p2.waitForTimeout(100);
      var bb = await p2.evaluate(function () { var r = document.getElementById('icT').getBoundingClientRect(); return { x: 0, y: 0, width: Math.floor(r.width), height: Math.floor(r.height) }; });
      var buf = await p2.screenshot({ clip: bb });   // 시험 상자만 (뒤 캔버스 별은 움직여서 뺌)
      await br2.close(); return buf;
    }
    var nb = await iconShot(false), db = await iconShot(true);
    if (process.env.S28_DUMP) { fs.writeFileSync(path.join(process.env.S28_DUMP, 'icons-normal.png'), nb); fs.writeFileSync(path.join(process.env.S28_DUMP, 'icons-dark.png'), db); }
    check('save 강제 다크 모드(--force-dark-mode)에서 아이콘 14종·스티커 테두리 픽셀이 보통 모드와 같음 (색 유지)', nb.equals(db), nb.length + ' / ' + db.length + ' bytes');
  }

  /* 자원 떠오름 스크린샷 (떠 있는 순간) */
  if (want('feel')) {
    var pz = await open(G4, { init: clear4 });
    await orbitAt(pz, 2);
    await pz.click('[data-a="harvest"]'); await pz.waitForTimeout(260);
    await shot(pz, 'res-float.png');
    await pz.ctx.close();
  }

  /* ───────── g6: 6번 v0.6.1 ───────── */
  if (want('g6')) {
    var clear6 = function () { try { if (!sessionStorage.getItem('s28g6')) { localStorage.clear(); sessionStorage.setItem('s28g6', '1'); } } catch (e) { /* 무시 */ } };
    var p6 = await open(G6, { pc: true, w: 1280, h: 720, dpr: 1, init: clear6, wait: 900 });
    var ti = await p6.evaluate(function () { return { parts: document.getElementById('tParts').textContent, ver: document.getElementById('verT').textContent, cv: G.CONFIG.version }; });
    check('g6 첫 화면 「입자 켬」(상태 표시) · 버전 글자 = 실제 버전 ' + ti.cv, ti.parts === '입자 켬' && ti.ver.indexOf(ti.cv + ' ·') === 0 && /^v0\.6\.\d+$/.test(ti.cv), JSON.stringify(ti));
    await p6.click('#tParts'); await p6.waitForTimeout(100);
    var t2 = await p6.evaluate(function () { return document.getElementById('tParts').textContent; });
    check('g6 누르면 「입자 끔」', t2 === '입자 끔', t2);
    await p6.click('#tParts');
    var html6 = fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/index.html'), 'utf8');
    var cfg6 = /version: '(v[\d.]+)'/.exec(fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/js/config.js'), 'utf8'))[1];   // (#29) v0.6.2 부터 실제 버전과 비교
    check('g6 index.html 버전 글자 기본값 = config ' + cfg6 + ' (JS 전에도 맞음)', html6.indexOf('id="verT">' + cfg6 + ' ·') >= 0);
    await p6.evaluate(function () { G.debug.start('knight'); G.debug.region(0); G.debug.W().p.hp = 1e6; }); await p6.waitForTimeout(500);
    // (a) 걷는 중 끌림: 몹 무리 오른쪽, 왼쪽으로 도망 → 끌림이 거의 0 · 멈추면 다시 끌림 · 프레임당 변화 ≤2px
    var cw = await p6.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), p = W.p, R = G.render; G.debug.S().scrolls.cap = 0;
      function key(t, k) { window.dispatchEvent(new KeyboardEvent(t, { code: k, key: k })); }
      W.mobs.length = 0; var mobs = [];
      for (var i = 0; i < 8; i++) { var m = G.core.spawnMob(W, 'puff', p.x - 90 - (i % 3) * 14, p.y - 30 + i * 9, null); if (m) { m.hp = m.max = 1e9; m.spd = 0; m.atk = 0; m.st = 'idle'; mobs.push(m); } }
      var rec = [], t0 = performance.now(), stillPull = 0, runPull = 0, dx0 = 0;
      (function f() {
        var el = performance.now() - t0; W.p.hp = 1e6;
        W.mobs = mobs.slice(); mobs.forEach(function (o) { o.hp = 1e9; });
        // 몹 무리는 늘 버기 왼쪽 90px 쯤 (쫓아옴) → 오른쪽으로 도망 중에도 반경 200 안
        if (el > 1500) { var dx = p.x - 90 - mobs[0].x; mobs.forEach(function (o) { o.x += dx; o.ix = o.x; }); }
        if (el > 1500 && !dx0) { dx0 = 1; key('keydown', 'ArrowRight'); }
        if (el > 3600 && dx0 === 1) { dx0 = 2; key('keyup', 'ArrowRight'); }
        var c = R.cam(); rec.push([performance.now(), c.x, c.y]);
        if (el > 1300 && el < 1500) stillPull = Math.max(stillPull, Math.hypot(c.px || 0, c.py || 0));
        if (el > 3000 && el < 3600) runPull = Math.max(runPull, Math.hypot(c.px || 0, c.py || 0));
        if (el < 4600) requestAnimationFrame(f);
        else {
          var worst = 0, worstAt = 0, F = 1000 / 60;
          for (var j = 14; j < rec.length; j++) { var t1 = (rec[j][0] - rec[j - 1][0]) || 16.7, tb = (rec[j - 1][0] - rec[j - 2][0]) || 16.7; if (t1 > 34 || tb > 34 || (j > 2 && rec[j - 2][0] - rec[j - 3][0] > 34)) continue;   // 헤드리스 프레임 걸림(청크 굽기 등 >34ms) 앞뒤는 게임 dt 와 재는 시각이 어긋나 빼고 잼
            var v = Math.hypot((rec[j][1] - rec[j - 1][1]) / t1 - (rec[j - 1][1] - rec[j - 2][1]) / tb, (rec[j][2] - rec[j - 1][2]) / t1 - (rec[j - 1][2] - rec[j - 2][2]) / tb) * F; if (v > worst) { worst = v; worstAt = Math.round(rec[j][0] - t0); } }
          var c2 = R.cam(); ok({ still: +stillPull.toFixed(1), run: +runPull.toFixed(1), back: Math.hypot(c2.px || 0, c2.py || 0).toFixed(1), worst: +worst.toFixed(2), at: worstAt, frames: rec.length, wb: G.CONFIG.cam.walkBack });
        }
      })();
    }); });
    check('g6 (a) 걷는 중 전투 끌림에서 진행 반대 성분 뺌: 멈춤 ' + cw.still + 'px → 무리 반대로 도망 중 ' + cw.run + 'px (≤25%, 시야 확보)', cw.still > 10 && cw.run <= cw.still * 0.25 && cw.wb === 1, JSON.stringify(cw));
    check('g6 (a) 그동안 카메라 프레임당 이동량 변화 ≤2px (' + cw.worst + 'px)', cw.worst <= 2, JSON.stringify(cw));
    // (b) respawn → resetCam
    var rp = await p6.evaluate(function () { return new Promise(function (ok) {
      var R = G.render, n = 0, o = R.resetCam; R.resetCam = function () { n++; return o.apply(this, arguments); };
      // 쓰러짐 흉내: dead 타이머만 짧게 (core 의 쓰러짐 → 쉼터 되살아남 길 그대로) — respawn 사건은 main 의 onEvents 가 받음
      var W = G.debug.W(); W.mobs.length = 0; W.p.dead = 0.05; var t0 = performance.now(), x0 = W.p.x;
      (function f() { if (n || performance.now() - t0 > 3000) { R.resetCam = o; ok({ resets: n, moved: Math.round(Math.abs(W.p.x - x0)), dead: W.p.dead }); } else requestAnimationFrame(f); })();
    }); });
    check('g6 (b) 쓰러졌다 쉼터에서 다시 일어남(respawn) → R.resetCam()', rp.resets >= 1 && rp.dead <= 0, JSON.stringify(rp));
    await p6.evaluate(function () { G.debug.W().p.hp = 1e6; }); await p6.waitForTimeout(300);
    // (e) 치명타·궁극기: 저음 한 겹 + 1프레임 흰 번쩍임 · 멈춤 상한 50ms · 범위 꼬리음
    var fe = await p6.evaluate(function () { return new Promise(function (ok) {
      var AU = G.audio || window.AU, R = G.render, calls = { boomLow: 0, tail: [] };
      var A = G.sfx || G.audio; void A;
      ok({ hasFlash: typeof R.flash === 'function', flashA: G.CONFIG.flashA });
    }); });
    var main6 = fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/js/main.js'), 'utf8'), core6 = fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/js/core.js'), 'utf8'), rend6 = fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/js/render.js'), 'utf8'), au6 = fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/js/audio.js'), 'utf8');
    check('g6 (e) 멈춤 상한 50ms 그대로 (Math.min(50, hitStop * 1000))', /var ms = Math\.min\(50, hitStop \* 1000\);/.test(main6));
    check('g6 (e) 치명타 = R.flash() 성공 시 AU.boomLow(1) · 궁극기 = AU.boomLow(4) + R.flash() · 흔들림 끔이면 번쩍임 없음', /if \(R\.flash\(\)\) \{ AU\.boomLow\(1\);/.test(main6) && /AU\.boomLow\(4\); R\.flash\(\);/.test(main6) && /function flash\(\) \{ if \(G\.state\.shake !== 'on'\) return false;/.test(rend6) && fe.hasFlash && fe.flashA > 0 && fe.flashA <= 0.3);
    // 실제로: 치명타 한 방 → 다음 그리기에서 흰 번쩍임 1프레임 (flashN +1) · 흔들림 끔이면 0
    var fl6 = await p6.evaluate(function () { return new Promise(function (ok) {
      // 치명타 확률을 잠깐 100% 로 → 실제 스킬(Q) 한 번 → 그 걸음의 치명타 사건 → 흰 번쩍임 1프레임. 흔들림 끔이면 0
      var W = G.debug.W(), p = W.p, R = G.render, C = G.CONFIG, S = G.debug.S(), out = {}, crit0 = C.crit;
      function cast(done) {
        W.mobs.length = 0; for (var i = 0; i < 3; i++) { var m = G.core.spawnMob(W, 'puff', p.x + 20 + i * 8, p.y + 8, null); m.hp = m.max = 1e9; m.atk = 0; m.spd = 0; }
        p.mp = 1e6; p.cd[0] = 0; var n0 = R.fx.flashN || 0, frames = [], t0 = performance.now();
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ', key: 'q' }));
        (function f() { frames.push((R.fx.flashN || 0) - n0); if (performance.now() - t0 > 600) done(frames[frames.length - 1], frames); else requestAnimationFrame(f); })();
      }
      C.crit = 1;
      cast(function (on, fr) {
        out.on = on; out.consecutive = fr.filter(function (v, i) { return i && v !== fr[i - 1]; }).length;
        G.state.shake = 'off'; R.fx.flashAt = -1e9;
        setTimeout(function () { cast(function (off) { out.off = off; G.state.shake = 'on'; C.crit = crit0; ok(out); }); }, 300);
      });
    }); });
    check('g6 (e) 실제 치명타(스킬) → 흰 번쩍임 1프레임씩(0.25초 안 거듭은 무시) · 흔들림 끔이면 0', fl6.on >= 1 && fl6.on <= 3 && fl6.off === 0, JSON.stringify(fl6));
    check('g6 (e) 범위 스킬 여러 마리 → 꼬리음 1개 (맞은 수 n → 반음 n−1, 최대 +7) · hitList 가 aoe 표시', /o2\.aoe = 1;/.test(core6) && /aoe: opt\.aoe \? 1 : 0/.test(core6) && /if \(aoeN >= 2 && sndT\.tail <= 0\) \{ AU\.tail\(aoeN\);/.test(main6) && /tail: play\(function \(tone, noise, n\) \{ var semi = Math\.min\(7, Math\.max\(0, \(n \|\| 2\) - 1\)\)/.test(au6));
    var tl6 = await p6.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), p = W.p, S = G.debug.S(); W.mobs.length = 0;
      for (var i = 0; i < 5; i++) { var m = G.core.spawnMob(W, 'puff', p.x + 20 + i * 6, p.y + 10, null); m.hp = m.max = 1e9; m.atk = 0; m.spd = 0; }
      G.lastTail = 0; var sk = G.CONFIG.skills.whirl; p.mp = 1e6;
      // 회전 베기(범위) — core 의 스킬 그대로
      var slot = G.core.slots(S).findIndex(function (x) { return x && G.CONFIG.skills[x.id].r; });
      var t0 = performance.now();
      (function f() { if (G.lastTail || performance.now() - t0 > 3000) ok({ tail: G.lastTail, slot: slot }); else { if (slot >= 0) { p.cd[slot] = 0; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ', key: 'q' })); } requestAnimationFrame(f); } })();
      void sk;
    }); });
    check('g6 (e) 실제 범위 스킬 → 꼬리음 (맞은 수 ' + tl6.tail + ')', tl6.tail >= 2, JSON.stringify(tl6));
    check('g6 콘솔 에러 0', p6.errs.length === 0, p6.errs.join(' | '));
    await p6.ctx.close();
    var lj = fs.readFileSync(path.join(ROOT, 'games/list.js'), 'utf8');
    check('g6 list.js 6번 설명 「사냥꾼」 → 실제 직업 「요정」', /기사·마법사·요정으로/.test(lj) && !/사냥꾼/.test(lj));
  }

  if (PROD) {
    var pp = await open(PROD.replace(/\/?$/, '/') + 'games/04-star-voyage/', { wait: 1500 });
    var st4 = await pp.evaluate(function () { return { v: SV.VERSION, hook: typeof SV.ui.obs, G: typeof window.G }; });
    check('prod 4번 열림 · ' + st4.v + ' · 시험 훅 없음 · G.debug 없음', /^v0\.3(\.\d+)?$/.test(st4.v) && st4.hook === 'undefined' && st4.G === 'undefined', JSON.stringify(st4));
    await pp.ctx.close();
  }
  await browser.close();
  finish();
})().catch(function (e) { console.error(e); process.exit(1); });

function finish() {
  var bad = results.filter(function (r) { return !r[1]; });
  console.log((bad.length ? '실패 ' + bad.length + ' / ' : '모두 통과 ') + (results.length - bad.length) + '/' + results.length);
  process.exit(bad.length ? 1 : 0);
}

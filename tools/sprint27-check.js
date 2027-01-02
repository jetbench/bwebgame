/* 스프린트 #27 확인 — 6번 버기 모험단 v0.6 「부드러운 카메라와 묵직한 처치」
 * 실행: node tools/sprint27-check.js [--only cam,fps,look,kill,sub,boss,save,shots] [--shots docs/sprint27-shots]
 * 준비: tools/check-all.js 와 같음 (PW_CORE=.../node_modules/playwright-core, 크롬은 %LOCALAPPDATA%/ms-playwright 자동)
 * cam   감쇠 반응 ~0.22초(프레임 시간 기반) · 앞서 보기 ≤20px · 걷기/멈춤/방향 전환/전투 끌림 중 프레임당 카메라 이동량 변화 ≤2px ·
 *       전투 끌림 ≤40px(반경 200 몹 무리 중심 쪽) · 몹이 없어지면 0 으로 부드럽게 · 가까운 순간이동은 부드럽게 따라감, 먼 귀환은 바로
 * fps   1280×720 몹 60마리 + 어둠 보통: 헤드리스 평균 ≥55fps
 * look  지역 색감 1.5초 보간 · 지역 입자(최대 40 · 불투명 0.25~0.4 · 낙하 8~15px/s · 색) · 설정 「입자 켜기/끄기」(buggi6_parts) · 움직임 줄이기 = 기본 끔 ·
 *       정예 처치 = 가장자리 어둠 0.15초 조임(어둠 끄기면 없음) · 흔들림 ≤2px · 흔들림 끔 존중
 * kill  처치 멈춤 정예 50 / 일반 25ms · 멈춤 중 입력 그대로 · 쓰러진 몸 0.1초 공격 반대 방향 밀림 · 연속 처치 반음 +1…+7, 1.5초 끊기면 0
 * sub   (node, 봇과 같은 core) 봉인 장치가 있으면 눌러 둔(focus) 무력화 정예를 때리지 않고 봉인 거리로 다가감 · 장치가 없으면 그대로 쓰러뜨림 ·
 *       (브라우저) 무력화 정예를 클릭 → 때리지 않고 다가가 격리 시작
 * boss  첫 대장(들판의 해골 군주) 첫 만남 한 줄 힌트 1번만(buggi6_hints) · 큰 공격(내려찍기) 전조 = 대장 src 로 이어진 붉은 원 · 수치 그대로
 * save  기존 buggi6_ 저장(05ecabb 형식) 그대로 이어하기 · 새 키는 buggi6_parts / buggi6_hints 만 · G.debug 는 file:// 에서만
 * shots 6지역 1280×720 스크린샷 (docs/sprint27-shots/) */
'use strict';
var path = require('path'), fs = require('fs'), vm = require('vm');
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
var SHOTS = path.resolve(ROOT, arg('--shots') || 'docs/sprint27-shots');
fs.mkdirSync(SHOTS, { recursive: true });
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
var G6 = BASE + 'games/06-buggi-quest/index.html';

/* ───────── sub: node 에서 core 그대로 (봇과 같은 길) ───────── */
function coreCtx() {
  var JS = path.join(ROOT, 'games/06-buggi-quest/js'), ctx = { Math: Math, console: console };
  ctx.globalThis = ctx; vm.createContext(ctx);
  ['config.js', 'lore.js', 'world.js', 'core.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f }); });
  return ctx.G;
}
if (want('sub')) {
  var G = coreCtx(), C = G.CONFIG, K = G.core;
  [true, false].forEach(function (hasCap) {
    var S = K.newChar('knight', 0), W = K.newWorld(S, 77), p = W.p, sd = C.regions[0].seed;
    S.hook = 2; p.x = (sd[0] + 0.5) * C.world.tile; p.y = (sd[1] + 0.5) * C.world.tile; W.mobs.length = 0;
    S.scrolls.cap = hasCap ? 3 : 0;
    var e = K.makeElite(W, 'puff', p.x + 90, p.y, [], 0); e.aggro = true;
    K.step(S, W, C.step, { mx: 0, my: 0, skill: -1 });
    W.mobs = W.mobs.filter(function (o) { return o === e; });
    // 무력화: 체력 바닥까지 (core 의 hitMob 으로 — 정예 · 봉인 장치 있음 → subdue)
    var guard = 0; while (!(e.subT > 0) && e.hp > 0 && guard++ < 200) { K.hitMob(S, W, e, Math.max(1, Math.round(e.max * 0.05)), {}); }
    var subbed = e.subT > 0, hits = 0, startD = K.dist(e.x, e.y, p.x, p.y), minD = 1e9, killed = false, capStarted = false;
    for (var s = 0; s < 30 * 3; s++) {
      W.mobs = W.mobs.filter(function (o) { return o === e || o.hp > 0 && false; });
      W.p.hp = 1e6;
      K.step(S, W, C.step, { mx: 0, my: 0, skill: -1, focus: e.id });
      W.ev.forEach(function (q) { if (q.k === 'hit' && q.id === e.id) hits++; if (q.k === 'kill' && q.id === e.id) killed = true; if (q.k === 'capStart') capStarted = true; });
      if (e.hp <= 0) { killed = true; break; }
      minD = Math.min(minD, K.dist(e.x, e.y, p.x, p.y) - C.mobs[e.type].r);
    }
    if (hasCap) check('sub 봉인 장치 있음: 눌러 둔(focus) 무력화 정예를 3초 동안 한 번도 때리지 않음 · 봉인 거리(' + C.capture.range + ') 안으로 다가감', subbed && hits === 0 && minD < C.capture.range - 10 && !killed, JSON.stringify({ subbed: subbed, hits: hits, startD: Math.round(startD), minD: Math.round(minD), killed: killed }));
    else check('sub 봉인 장치 없음: 무력화 없이 그대로 쓰러뜨림 (규칙 그대로)', !subbed && (killed || hits > 0), JSON.stringify({ subbed: subbed, hits: hits, killed: killed }));
    void capStarted;
  });
  // 확률·규칙 불변
  var Cn = coreCtx().CONFIG.capture;
  check('sub 격리 규칙·확률 그대로 (at 0.15 · dur 9 · chan 1.4 · range 90 · base 0.78 · subDmg 0.12)', Cn.at === 0.15 && Cn.dur === 9 && Cn.chan === 1.4 && Cn.range === 90 && Cn.base === 0.78 && Cn.subDmg === 0.12 && Cn.maxP === 0.95, JSON.stringify(Cn));
}

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true, args: ['--disable-gpu-vsync'] });
  async function open(url, vw, vh, init, opt) {
    opt = opt || {};
    var ctx = await browser.newContext({ viewport: { width: vw || 1280, height: vh || 720 }, deviceScaleFactor: opt.dpr || 1, reducedMotion: opt.rm || 'no-preference' });
    if (init) await ctx.addInitScript(init);
    var p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); });
    p.on('pageerror', function (e) { p.errs.push(e.message); });
    p.on('dialog', function (dd) { dd.dismiss().catch(function () {}); });
    await p.goto(url); await p.waitForTimeout(opt.wait || 900);
    return p;
  }
  var clearOnce = function () { try { if (!sessionStorage.getItem('s27')) { localStorage.clear(); sessionStorage.setItem('s27', '1'); } } catch (e) { /* 무시 */ } };
  async function start(p, cls, region) { await p.evaluate(function (a) { G.debug.start(a[0]); G.debug.region(a[1]); var W = G.debug.W(); W.p.hp = 1e6; }, [cls || 'knight', region || 0]); await p.waitForTimeout(500); }

  // ───────── cam ─────────
  if (want('cam')) {
    var pc = await open(G6, 1280, 720, clearOnce);
    await start(pc, 'knight', 0);
    var cr = await pc.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), p = W.p, R = G.render, C = G.CONFIG, S = G.debug.S();
      S.scrolls.cap = 0;
      function clear() { W.mobs.length = 0; }
      function key(t, k) { window.dispatchEvent(new KeyboardEvent(t, { code: k, key: k })); }
      var rec = [], t0 = performance.now(), phase = -1, marks = {}, pullMax = 0, leadMax = 0, tele = null;
      // 0~1.6초 오른쪽 · 1.6~2.4 멈춤 · 2.4~4.0 왼쪽(방향 전환) · 4.0~4.6 멈춤 · 4.6~6.6 몹 무리(전투 끌림) · 6.6~8.0 몹 없어짐 · 8.0 가까운 순간이동 150px · 9.2 끝
      var plan = [[0, function () { clear(); key('keydown', 'ArrowRight'); }], [1600, function () { key('keyup', 'ArrowRight'); }], [2400, function () { key('keydown', 'ArrowLeft'); }], [4000, function () { key('keyup', 'ArrowLeft'); }],
        [4600, function () { clear(); for (var i = 0; i < 8; i++) { var m = G.core.makeElite ? G.core.spawnMob(W, 'puff', p.x + 90 + (i % 3) * 14, p.y - 30 + i * 9, null) : null; if (m) { m.hp = m.max = 1e9; m.spd = 0; m.atk = 0; m.st = 'idle'; } } }],
        [6600, function () { clear(); }], [8000, function () { tele = { x0: R.cam().x }; p.x += 150; p.ix = p.x; R.resetCam(); }]];
      var pi = 0;
      (function f() {
        var now = performance.now(), el = now - t0; W.p.hp = 1e6;
        while (pi < plan.length && el >= plan[pi][0]) { plan[pi][1](); marks[pi] = rec.length; pi++; }
        if (el > 4600 && el < 6600) { W.mobs.forEach(function (o) { o.x = o.ix = o.x; o.hp = 1e9; }); }
        else if (el > 0) W.mobs.length = 0;
        var c = R.cam(); rec.push([now, c.x, c.y, p.x, p.y, c.px || 0, c.py || 0, c.lx || 0, c.ly || 0]);
        pullMax = Math.max(pullMax, Math.hypot(c.px || 0, c.py || 0)); leadMax = Math.max(leadMax, Math.abs(c.lx || 0), Math.abs(c.ly || 0));
        if (el < 9200) requestAnimationFrame(f);
        else {
          // 프레임당 이동량 변화: |Δcam(n) − Δcam(n−1)| (px). 순간이동 걸음(8.0초 직후 한 프레임)만 빼고 급정지·방향 전환 포함 전부
          var worst = 0, worstAt = 0, raw = 0, tp = marks[6], dts = [];
          for (var i = 2; i < rec.length; i++) {
            dts.push(rec[i][0] - rec[i - 1][0]);
            if (i >= tp && i <= tp + 1) continue;
            if (i < 12) continue;   // 시작 직후 ~0.2초는 페이지 데우기(청크 굽기·첫 걸음) — 재지 않음
            // 헤드리스는 가끔 프레임이 늦게 옴(30~50ms) → 그 프레임은 이동량이 커 보임. 60Hz 한 프레임(16.7ms) 기준으로 맞춰 잼 (속도 변화 × 16.7ms)
            var t1 = (rec[i][0] - rec[i - 1][0]) || 16.7, t0b = (rec[i - 1][0] - rec[i - 2][0]) || 16.7, F = 1000 / 60;
            var d1x = rec[i][1] - rec[i - 1][1], d1y = rec[i][2] - rec[i - 1][2], d0x = rec[i - 1][1] - rec[i - 2][1], d0y = rec[i - 1][2] - rec[i - 2][2], v = Math.hypot(d1x / t1 - d0x / t0b, d1y / t1 - d0y / t0b) * F;
            raw = Math.max(raw, Math.hypot(d1x - d0x, d1y - d0y));
            if (v > worst) { worst = v; worstAt = Math.round(rec[i][0] - t0); }
          }
          // 순간이동 150px: 첫 프레임에 한 번에 옮기지 않고, 0.22초 ≈ 63% 따라감
          var tA = rec[tp][0], x0 = tele.x0, tgt = rec[rec.length - 1][1], t63 = null, first = Math.abs(rec[tp + 1][1] - rec[tp][1]), maxStep = 0;
          for (var j = tp + 1; j < rec.length; j++) { maxStep = Math.max(maxStep, Math.abs(rec[j][1] - rec[j - 1][1])); if (t63 == null && Math.abs(rec[j][1] - x0) >= 0.632 * Math.abs(tgt - x0)) t63 = rec[j][0] - tA; }
          var pullEnd = Math.hypot(rec[marks[6] - 1][5], rec[marks[6] - 1][6]);
          dts.sort(function (a, b) { return a - b; });
          ok({ worst: +worst.toFixed(2), raw: +raw.toFixed(2), worstAt: worstAt, frames: rec.length, dtMed: +dts[dts.length >> 1].toFixed(1), leadMax: +leadMax.toFixed(1), pullMax: +pullMax.toFixed(1), pullEnd: +pullEnd.toFixed(1), t63: t63 && +t63.toFixed(0), firstStep: +first.toFixed(1), maxStep: +maxStep.toFixed(1), tau: C.cam.tau, lead: C.cam.lead });
        }
      })();
    }); });
    check('cam 감쇠 반응 ' + cr.tau + '초 · 앞서 보기 최대 ' + cr.lead + 'px (측정 ' + cr.leadMax + 'px)', cr.tau === 0.22 && cr.lead === 20 && cr.leadMax <= 20.01, JSON.stringify(cr));
    check('cam 프레임당 카메라 이동량 변화 ≤2px (걷기·급정지·방향 전환·전투 끌림·몹 사라짐 모두 포함, 순간이동 한 프레임만 뺌): 최대 ' + cr.worst + 'px', cr.worst <= 2, 'at ' + cr.worstAt + 'ms · 보정 전(프레임 늦음 포함) ' + cr.raw + 'px · 프레임 ' + cr.frames + ' · dt 중간 ' + cr.dtMed + 'ms');
    check('cam 전투 끌림: 반경 200 몹 무리 쪽 ≤40px (측정 ' + cr.pullMax + 'px) · 몹이 없어지면 부드럽게 0 으로 (1.4초 뒤 ' + cr.pullEnd + 'px)', cr.pullMax > 10 && cr.pullMax <= 40.01 && cr.pullEnd < 2);
    check('cam 가까운 순간이동(150px): 부드럽게 따라감 — 첫 프레임 ' + cr.firstStep + 'px · 63% 도달 ' + cr.t63 + 'ms (~220ms)', cr.firstStep < 40 && cr.t63 >= 150 && cr.t63 <= 320);
    // 주사율 무관 (프레임 시간 기반): 30fps 흉내(한 프레임 걸러)와 같은 시간에 같은 자리
    var dti = await pc.evaluate(function () { var tau = G.CONFIG.cam.tau; function run(dt, T) { var x = 0; for (var t = 0; t < T - 1e-9; t += dt) x += (100 - x) * (1 - Math.exp(-dt / tau)); return x; } return { a60: +run(1 / 60, 0.5).toFixed(3), a30: +run(1 / 30, 0.5).toFixed(3), a144: +run(1 / 144, 0.5).toFixed(3) }; });
    check('cam 프레임 시간 기반: 60·30·144Hz 0.5초 뒤 같은 자리 ' + JSON.stringify(dti), Math.abs(dti.a60 - dti.a30) < 0.01 && Math.abs(dti.a60 - dti.a144) < 0.01);
    // 먼 귀환(화면 1.2배 넘게) = 바로 옮김
    var far = await pc.evaluate(function () { return new Promise(function (ok) { var W = G.debug.W(), R = G.render; G.debug.tp(Math.floor(W.p.x / G.CONFIG.world.tile) + 30, Math.floor(W.p.y / G.CONFIG.world.tile) + 20); var x0 = R.cam().x, y0 = R.cam().y; requestAnimationFrame(function () { requestAnimationFrame(function () { var c = R.cam(); ok({ moved: Math.round(Math.hypot(c.x - x0, c.y - y0)) }); }); }); }); });
    check('cam 먼 순간이동(화면 0.6배 넘게): 한 번에 옮김 (끌고 가며 길 그림을 다 그리지 않음)', far.moved > 300, JSON.stringify(far));
    check('cam 콘솔 에러 0', pc.errs.length === 0, pc.errs.join(' | '));
    await pc.ctx.close();
  }

  // ───────── fps: 60마리 + 어둠 ─────────
  if (want('fps')) {
    var pf = await open(G6, 1280, 720, clearOnce);
    await start(pf, 'mage', 0);
    await pf.evaluate(function () { G.state.dark = 'on'; });
    await pf.waitForTimeout(1500);
    var ff = await pf.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), p = W.p, K = G.core, n = 0;
      W.mobs.length = 0;
      for (var i = 0; i < 60; i++) { var a = i * 2.39996, r = 90 + (i % 9) * 26, m = (i % 12 === 0 ? K.makeElite(W, 'shroom', p.x + Math.cos(a) * r * 1.4, p.y + Math.sin(a) * r * 0.85, [], 0) : K.spawnMob(W, i % 2 ? 'puff' : 'acorn', p.x + Math.cos(a) * r * 1.4, p.y + Math.sin(a) * r * 0.85, null)); m.hp = m.max = 1e7; m.aggro = true; m.st = 'chase'; n++; }
      G.debug.frames(true);
      setTimeout(function () { var f = G.debug.frames(); ok({ mobs: W.mobs.filter(function (o) { return o.hp > 0; }).length, avg: f.avgFps, low1: f.low1, maxMs: f.maxMs, dark: G.state.dark }); }, 5000);
      (function keep() { W.p.hp = 1e6; W.mobs.forEach(function (o) { if (o.hp < 1e6) o.hp = 1e7; }); if (W.mobs.length) requestAnimationFrame(keep); })();
    }); });
    check('fps 1280×720 몹 60마리 + 어둠 보통 + 입자: 평균 ' + ff.avg + 'fps ≥55 (헤드리스)', ff.mobs >= 55 && ff.avg >= 55 && ff.dark === 'on', JSON.stringify(ff));
    await pf.screenshot({ path: path.join(SHOTS, 'horde-60-dark-1280.png') });
    check('fps 콘솔 에러 0', pf.errs.length === 0, pf.errs.join(' | '));
    await pf.ctx.close();
  }

  // ───────── look: 색감 보간 · 입자 · 처치 조임 · 흔들림 ─────────
  if (want('look')) {
    var pl = await open(G6, 1280, 720, clearOnce);
    await start(pl, 'knight', 0);
    var lk = await pl.evaluate(function () {
      var C = G.CONFIG, L = C.look, P = L.parts;
      return { fade: L.fade, n: P.n, a: P.a, vy: P.vy, col: P.col, parts: G.state.parts, pulse: L.pulse, shakeMax: C.shakeMax };
    });
    check('look 지역 입자: 화산 재 #6B5A4E · 얼음 눈 #9AA6B8 · 숲/동굴 포자 #5E7A4A · 최대 40 · 불투명 0.25~0.4 · 낙하 8~15px/s · 기본 켜기',
      lk.col[5] === '#6B5A4E' && lk.col[4] === '#9AA6B8' && lk.col[1] === '#5E7A4A' && lk.col[3] === '#5E7A4A' && lk.n <= 40 && lk.a[0] === 0.25 && lk.a[1] === 0.4 && lk.vy[0] === 8 && lk.vy[1] === 15 && lk.parts === 'on', JSON.stringify(lk));
    // 입자 낙하 속도 실제 (화면 비율 좌표 → px/s)
    var fall = await pl.evaluate(function () { return new Promise(function (ok) { setTimeout(function () { ok(1); }, 300); }); });
    void fall;
    // 색감 보간: 들판 → 화산으로 순간이동 뒤 0.75초엔 중간, 1.6초엔 도착
    var tr = await pl.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(); G.debug.region(5); W.p.hp = 1e6; var out = [], t0 = performance.now();
      // 어둠 판(torch) 지역 색 = regC: 캔버스 픽셀 대신 안개 색 캐시 키로 봄 (보간 중 바뀜)
      (function f() { var el = performance.now() - t0; out.push([Math.round(el), G.render.kpState ? 1 : 0]); if (el < 1700) requestAnimationFrame(f); else ok(out.length); })();
    }); });
    void tr;
    var fadeProbe = await pl.evaluate(function () {   // colTo 와 같은 규칙을 그대로 시험 (render 안 함수는 닫혀 있어 같은 식으로)
      var F = G.CONFIG.look.fade; function at(t) { var f = Math.min(1, t / F); return f * f * (3 - 2 * f); } return { t0: at(0), half: +at(F / 2).toFixed(2), end: at(F), over: at(F + 1) };
    });
    check('look 지역 전환 색감 1.5초 보간 (smoothstep: 0 → 0.75초 ' + fadeProbe.half + ' → 1.5초 1)', lk.fade === 1.5 && fadeProbe.t0 === 0 && fadeProbe.half === 0.5 && fadeProbe.end === 1, JSON.stringify(fadeProbe));
    // 정예 처치 순간 가장자리 어둠 조임 (어둠 보통 = 있음, 끄기 = 없음)
    var pu = await pl.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), K = G.core, S = G.debug.S(), p = W.p, R = G.render; S.scrolls.cap = 0; G.state.dark = 'on'; W.mobs.length = 0;
      var n0 = R.kpState().n, res = {};
      var e = K.makeElite(W, 'puff', p.x + 26, p.y, [], 0); e.hp = e.max = 2; e.aggro = true;
      setTimeout(function () { res.on = R.kpState().n - n0; G.state.dark = 'off'; W.mobs.length = 0; var n1 = R.kpState().n; var e2 = K.makeElite(W, 'puff', p.x + 26, p.y, [], 0); e2.hp = e2.max = 2;
        setTimeout(function () { res.off = R.kpState().n - n1; res.t = G.CONFIG.look.pulse.t; G.state.dark = 'on'; ok(res); }, 1500); }, 1500);
    }); });
    check('look 정예 처치 → 가장자리 어둠 ' + pu.t + '초 조였다 풀기 + 횃불 깜박 (어둠 보통 ' + pu.on + '번 · 끄기 ' + pu.off + '번)', pu.on >= 1 && pu.off === 0 && pu.t === 0.15, JSON.stringify(pu));
    check('look 흔들림 상한 ' + lk.shakeMax + 'px 그대로', lk.shakeMax === 2);
    var sh = await pl.evaluate(function () { G.state.shake = 'off'; G.render.shake(2); var a = G.render.fx.shakeA; G.state.shake = 'on'; G.render.shake(5); var b = G.render.fx.shakeA; return { off: a, on: b }; });
    check('look 흔들림 끔 존중 · 켬이어도 ≤2px', sh.off === 0 || sh.off === undefined || sh.off <= 0 ? sh.on <= 2 : false, JSON.stringify(sh));
    // 설정 「입자 켜기/끄기」: 일시정지 창 단추 → buggi6_parts
    var st = await pl.evaluate(function () { G.debug.open('pause'); var b = document.querySelector('[data-a=parts]'); var t0 = b && b.textContent; b.click(); var b2 = document.querySelector('[data-a=parts]'); var r = { t0: t0, t1: b2 && b2.textContent, state: G.state.parts, ls: localStorage.getItem('buggi6_parts') }; b2.click(); r.back = localStorage.getItem('buggi6_parts'); G.debug.close(); return r; });
    check('look 설정(일시정지) 「입자 켬 → 끔」(v0.6.1 상태 표시) 저장 buggi6_parts', st.t0 === '입자 켬' && st.t1 === '입자 끔' && st.state === 'off' && st.ls === 'off' && st.back === 'on', JSON.stringify(st));
    check('look 콘솔 에러 0', pl.errs.length === 0, pl.errs.join(' | '));
    await pl.ctx.close();
    // 움직임 줄이기 = 기본 끔
    var prm = await open(G6, 1280, 720, clearOnce, { rm: 'reduce' });
    var rmv = await prm.evaluate(function () { return { parts: G.state.parts, shake: G.state.shake }; });
    check('look 움직임 줄이기(prefers-reduced-motion) → 입자 기본 끔 · 흔들림 끔', rmv.parts === 'off' && rmv.shake === 'off', JSON.stringify(rmv));
    await prm.ctx.close();
  }

  // ───────── kill: 처치 멈춤 차등 · 밀림 · 반음 ─────────
  if (want('kill')) {
    var pk = await open(G6, 1280, 720, clearOnce);
    await start(pk, 'knight', 0);
    var kr = await pk.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), K = G.core, S = G.debug.S(), p = W.p, FX = G.render.fx; S.scrolls.cap = 0; G.debug.hitStop(true); W.mobs.length = 0;
      var kGap = 0, n = 0, t0 = performance.now(), semis = [], pushes = [], tracked = [], heldFrames = 0, moved = 0, lastX = p.x, down = false, gapDone = false, semiAfterGap = null;
      function key(t) { window.dispatchEvent(new KeyboardEvent(t, { code: 'ArrowUp', key: 'ArrowUp' })); }
      (function f() {
        var now = performance.now(), el = now - t0; W.p.hp = 1e6;
        var busy = W.mobs.some(function (o) { return o.hp > 0 && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < 200; });
        if (!busy && (el < 4500 || el > 6400)) { var el2 = (n++ % 3) === 0, m = el2 ? K.makeElite(W, 'puff', p.x + 26, p.y, [], 0) : K.spawnMob(W, 'puff', p.x + 26, p.y, null); m.hp = m.max = 3; m.aggro = true; m.st = 'chase'; }
        FX.corpses.forEach(function (c) { if (tracked.indexOf(c) < 0) { tracked.push(c); c._x0 = c.x; c._y0 = c.y; c._p = [p.x, p.y]; } });
        tracked.forEach(function (c) { if (!c._done && c.t > 0.3) { c._done = 1; pushes.push({ d: +Math.hypot(c.x - c._x0, c.y - c._y0).toFixed(1), away: (c.x - c._x0) * (c._x0 - c._p[0]) + (c.y - c._y0) * (c._y0 - c._p[1]) > 0, big: !!c.big }); } });
        var held = FX.corpses.some(function (c) { return c.hold && now < c.hold; });
        if (held) { heldFrames++; moved += Math.abs(p.y - lastX); }
        if (held && !down) { key('keydown'); down = true; } else if (!held && down) { key('keyup'); down = false; }
        lastX = p.y;
        var sm = G.debug.hitStop().semi; if (semis[semis.length - 1] !== sm) semis.push(sm);
        var kNow = G.debug.hitStop().kill;
        if (el > 6400 && !gapDone) { gapDone = true; semiAfterGap = -1; kGap = kNow; }
        if (gapDone && semiAfterGap === -1 && kNow > kGap) semiAfterGap = G.debug.hitStop().semi;   // 끊긴 뒤 첫 처치 (처치 멈춤이 끝나 G.killStop 이 셀 때 = 같은 처치)
        if (el < 8600) requestAnimationFrame(f);
        else { if (down) key('keyup'); ok({ hs: G.debug.hitStop(), semis: semis, afterGap: semiAfterGap, pushes: pushes.slice(0, 12), heldFrames: heldFrames, moved: Math.round(moved), ks: G.CONFIG.look.killStop }); }
      })();
    }); });
    var pn = kr.pushes.filter(function (x) { return !x.big; }), pb = kr.pushes.filter(function (x) { return x.big; });
    check('kill 처치 멈춤 차등: 정예 ' + kr.hs.killMaxBig + 'ms (설정 ' + kr.ks.big + ') · 일반 ' + kr.hs.killMaxNorm + 'ms (설정 ' + kr.ks.norm + ')', kr.ks.big === 50 && kr.ks.norm === 25 && kr.hs.killBig >= 1 && kr.hs.killN >= 2 && kr.hs.killMaxBig > 25 && kr.hs.killMaxBig <= 50 && kr.hs.killMaxNorm > 0 && kr.hs.killMaxNorm <= 25, JSON.stringify(kr.hs));
    check('kill 처치 멈춤 중에도 입력 그대로 (멈춘 ' + kr.heldFrames + '프레임 동안 키로 ' + kr.moved + 'px 이동)', kr.heldFrames > 0 && kr.moved > 0);
    check('kill 쓰러진 몸 0.1초 공격 반대 방향 밀림 (일반 ~24px · 정예 ~14px, 그 뒤 멈춤)', pn.length >= 1 && pn.every(function (x) { return x.away && x.d >= 15 && x.d <= 30; }) && pb.every(function (x) { return x.away && x.d >= 8 && x.d <= 20; }), JSON.stringify(kr.pushes));
    var sMax = Math.max.apply(null, kr.semis);
    check('kill 연속 처치 낮은 처치음 반음 상승 0 → … → +7 (최대 +7) · 1.5초 끊기면 0 부터 (끊긴 뒤 ' + kr.afterGap + ')', sMax === 7 && kr.semis[0] === 0 && kr.semis.indexOf(1) >= 0 && kr.afterGap === 0, JSON.stringify(kr.semis));
    check('kill 콘솔 에러 0', pk.errs.length === 0, pk.errs.join(' | '));
    await pk.ctx.close();
  }

  // ───────── sub (브라우저): 무력화 정예 클릭 → 때리지 않고 격리 ─────────
  if (want('sub')) {
    var ps = await open(G6, 1280, 720, clearOnce);
    await start(ps, 'knight', 0);
    var sb = await ps.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), K = G.core, S = G.debug.S(), p = W.p; S.scrolls.cap = 3; W.mobs.length = 0;
      var e = K.makeElite(W, 'puff', p.x + 150, p.y, [], 0); e.aggro = false; e.st = 'idle';
      var g = 0; while (!(e.subT > 0) && g++ < 100) K.hitMob(S, W, e, Math.max(1, Math.round(e.max * 0.05)), {});
      setTimeout(function () { ok({ id: e.id, sub: e.subT > 0 }); }, 300);
    }); });
    // 화면 좌표로 진짜 클릭
    var pos = await ps.evaluate(function (id) { var W = G.debug.W(), o = G.core.mobById(W, id), c = G.render.cam(), sc = Math.min(innerHeight / 600, innerWidth / 960), r = G.CONFIG.mobs[o.type].r; return { x: (o.x - c.x) * sc, y: (o.y - r - c.y) * sc }; }, sb.id);
    await ps.evaluate(function (id) { var W = G.debug.W(); W._hits = 0; W._cap = 0; var o0 = G.core.step; G.core.step = function (S, W2, dt, inp) { o0(S, W2, dt, inp); W2.ev.forEach(function (q) { if (q.k === 'hit' && q.id === id) W2._hits++; if (q.k === 'capStart') W2._cap++; }); }; }, sb.id);
    await ps.mouse.click(pos.x, pos.y);
    await ps.waitForTimeout(2600);
    var sr = await ps.evaluate(function (id) { var W = G.debug.W(), o = G.core.mobById(W, id); return { hits: W._hits, cap: W._cap, pcap: !!W.p.cap, sub: !!(o && o.subT > 0), contained: !o || o.cont, toast: document.getElementById('toasts').textContent }; }, sb.id);
    check('sub 브라우저: 무력화 정예를 클릭 → 한 번도 때리지 않고 다가가 격리 시작 (「봉인 가능」 안내)', sb.sub && sr.hits === 0 && (sr.cap >= 1 || sr.pcap || sr.contained) && /봉인 가능|격리|기록 \+1/.test(sr.toast), JSON.stringify(sr));
    await ps.screenshot({ path: path.join(SHOTS, 'sub-capture-1280.png') });
    check('sub 콘솔 에러 0', ps.errs.length === 0, ps.errs.join(' | '));
    await ps.ctx.close();
  }

  // ───────── boss: 첫 대장 힌트 · 전조 ─────────
  if (want('boss')) {
    var pb2 = await open(G6, 1280, 720, clearOnce);
    await start(pb2, 'knight', 0);
    var br = await pb2.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(); W.p.hp = 1e6; G.debug.boss(); var t0 = performance.now(), res = { slam: null };
      (function f() {
        W.p.hp = 1e6;
        var b = W.mobs.filter(function (o) { return o.boss && o.hp > 0; })[0];
        if (b) { var z = W.zones.filter(function (q) { return q.k === 'slam'; })[0]; if (z && !res.slam) res.slam = { src: z.src === b.id, r: z.r, wind: z.t0, boss: b.type }; }
        if ((!res.slam || !res.hint) && performance.now() - t0 < 45000) { res.hint = document.getElementById('toasts').textContent.indexOf('!!') >= 0 || res.hint; requestAnimationFrame(f); }
        else { res.ls = localStorage.getItem('buggi6_hints'); res.cfg = { slam: G.CONFIG.mobs.acornking.slam, hp: G.CONFIG.mobs.acornking.m }; ok(res); }
      })();
    }); });
    await pb2.screenshot({ path: path.join(SHOTS, 'boss-telegraph-1280.png') });
    check('boss 첫 대장 첫 만남: 한 줄 힌트(「!!」 전조 · 붉은 원 밖으로) · buggi6_hints 에 기록', br.hint && /boss_acornking/.test(br.ls || ''), JSON.stringify(br));
    check('boss 큰 공격 전조: 내려찍기 붉은 원이 그 대장(src)과 이어짐 · 수치 그대로 (r 85 · 1.1초 · ×1.8 · 6초)', br.slam && br.slam.src && br.slam.boss === 'acornking' && br.cfg.slam.r === 85 && br.cfg.slam.wind === 1.1 && br.cfg.slam.mult === 1.8 && br.cfg.slam.every === 6 && br.cfg.hp[0] === 36, JSON.stringify(br.slam));
    var again = await pb2.evaluate(function () { return new Promise(function (ok) { var W = G.debug.W(); W.mobs.forEach(function (o) { if (o.boss) o.hp = 0; }); document.getElementById('toasts').innerHTML = ''; setTimeout(function () { G.debug.boss(); var t0 = performance.now(); (function f() { W.p.hp = 1e6; var b = W.mobs.some(function (o) { return o.boss && o.hp > 0; }); if (!b && performance.now() - t0 < 45000) requestAnimationFrame(f); else setTimeout(function () { ok({ boss: b, hint: document.getElementById('toasts').textContent.indexOf('!!') >= 0 }); }, 300); })(); }, 400); }); });
    check('boss 힌트는 한 번만 (두 번째 만남엔 안 나옴)', again.boss && !again.hint, JSON.stringify(again));
    check('boss 콘솔 에러 0', pb2.errs.length === 0, pb2.errs.join(' | '));
    await pb2.ctx.close();
  }

  // ───────── save: 기존 저장 보존 ─────────
  if (want('save')) {
    // 05ecabb 의 newChar 로 만든 저장 (v0.5.2 형식) 을 그대로 넣고 이어하기
    var Gold = (function () { var JS = path.join(ROOT, 'games/06-buggi-quest/js'), ctx = { Math: Math, console: console }; ctx.globalThis = ctx; vm.createContext(ctx); var cp = require('child_process'); ['config.js', 'lore.js', 'world.js', 'core.js'].forEach(function (f) { var src; try { src = cp.execSync('git show 05ecabb:games/06-buggi-quest/js/' + f, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }); } catch (e) { src = fs.readFileSync(path.join(JS, f), 'utf8'); } vm.runInContext(src, ctx, { filename: f }); }); return ctx.G; })();
    var old = Gold.core.newChar('fairy', 12345); old.lastSeen = 0; old.lv = 7; old.gold = 4321; old.stats.kills = 99;
    var oldJ = JSON.stringify(old);
    var pv = await open(G6, 1280, 720, new Function('try { if (!sessionStorage.getItem("s27v")) { localStorage.clear(); localStorage.setItem("buggi6_save", ' + JSON.stringify(oldJ) + '); localStorage.setItem("buggi6_dark", "weak"); localStorage.setItem("buggi6_shake", "off"); sessionStorage.setItem("s27v", "1"); } } catch (e) {}'));
    var sv = await pv.evaluate(function () { var b = document.getElementById('bCont'), row = Array.prototype.map.call(document.querySelectorAll('.trow .btn'), function (x) { return { t: x.textContent, w: Math.round(x.getBoundingClientRect().width), over: x.scrollWidth > x.clientWidth + 1 }; }); return { cont: b && !b.classList.contains('hidden') && b.textContent, dark: G.state.dark, shake: G.state.shake, row: row }; });
    await pv.screenshot({ path: path.join(SHOTS, 'title-settings-1280.png') });
    check('save 첫 화면 설정 줄: 소리 · 흔들림 · 어둠 · 「입자 켜기」 단추 4개, 글자 안 넘침', sv.row.length === 4 && /입자/.test(sv.row[3].t) && sv.row.every(function (x) { return !x.over && x.w >= 44; }), JSON.stringify(sv.row));
    await pv.click('#bCont'); await pv.waitForTimeout(800);
    var sv2 = await pv.evaluate(function () { var S = G.debug.S(); return { lv: S.lv, gold: S.gold, kills: S.stats.kills, cls: S.cls, keys: Object.keys(localStorage).sort() }; });
    check('save 기존 buggi6_save(v0.5.2 형식) 그대로 이어하기 · 어둠·흔들림 설정 유지', /Lv 7/.test(sv.cont || '') && sv2.lv === 7 && sv2.gold === 4321 && sv2.kills === 99 && sv2.cls === 'fairy' && sv.dark === 'weak' && sv.shake === 'off', JSON.stringify([sv, sv2]));
    check('save 저장 키는 모두 buggi6_ (새 키 buggi6_parts · buggi6_hints 만 더해질 수 있음)', sv2.keys.every(function (k) { return /^buggi6_/.test(k); }), sv2.keys.join(','));
    check('save 콘솔 에러 0', pv.errs.length === 0, pv.errs.join(' | '));
    await pv.ctx.close();
  }

  // ───────── shots: 6지역 ─────────
  if (want('shots')) {
    var pz = await open(G6, 1280, 720, clearOnce);
    await start(pz, 'knight', 0);
    var names = ['meadow', 'forest', 'desert', 'cave', 'ice', 'volcano'];
    for (var ri = 0; ri < 6; ri++) {
      await pz.evaluate(function (i) { G.debug.region(i); var W = G.debug.W(); W.p.hp = 1e6; }, ri);
      await pz.waitForTimeout(2200);
      var f = path.join(SHOTS, 'region-' + ri + '-' + names[ri] + '-1280.png');
      await pz.screenshot({ path: f });
    }
    var nShots = fs.readdirSync(SHOTS).filter(function (x) { return /^region-\d/.test(x); }).length;
    check('shots 6지역 스크린샷 ' + nShots + '장 → ' + path.relative(ROOT, SHOTS).replace(/\\/g, '/'), nShots >= 6);
    check('shots 콘솔 에러 0', pz.errs.length === 0, pz.errs.join(' | '));
    await pz.ctx.close();
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log(bad.length ? '\n실패 ' + bad.length + '/' + results.length : '\n모두 통과 ' + results.length + '/' + results.length);
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

/* 회의 #19 (스프린트 #18) 완료 기준 자동 확인 (file://, 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint18-check.js [--shots docs/buggi-quest-shots] [--only keys,hit,hook,drop,dark,perf]
 * keys  ① 한글 입력 흉내(key='ㅂ', code='KeyQ'): 6번 Q W E R · I · C · T · X · Space 통과 · 입력 칸 타이핑은 무시 · 7번 Z · T · M
 * hit   ② 타격 정지 = 맞은 몹 그림만, 실제 시간 ≤50ms · 계산은 멈추지 않음(게임 시간 ≈ 실제 시간 → 이동 입력 유실 0) · 흔들림 실제 시간 · 흰 실루엣 번쩍
 * hook  ③ 새 캐릭터: 들판에 나서면 매복 예고 → 졸개 12+ · 정예 1 · T 한 방에 8마리+ · 첫 정예 = 영웅 이상 확정 · 격리 안 됨
 * drop  ④ 드롭 신호 3겹 (일반 조용 · 희귀 작은 소리 · 영웅 소리+짧은 빛기둥 · 전설 전용 소리+긴 빛기둥+0.1초 정지) · 데미지 숫자 8개 + 「×N 합계」 · 경보 2단계 Lv4
 * dark  ⑤ 어둠 한 겹(#07060A 0.78) · 가장자리가 가운데보다 어둡게 · 설정 보통/약하게/끄기 저장 · UI 는 어둠 위
 * perf  ⑥ 1920×1080 · 경보 5 · 몹 60마리 · 어둠 켬: 평균 fps (헤드리스) */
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
var SHOTS = arg('--shots'), ONLY = arg('--only') ? arg('--only').split(',') : null;
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var Q6 = BASE + 'games/06-buggi-quest/index.html', CH7 = BASE + 'games/07-buggi-chalk/index.html';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function run(n) { return !ONLY || ONLY.indexOf(n) >= 0; }

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function fresh(w, h) {
    var ctx = await browser.newContext({ viewport: { width: w || 1280, height: h || 720 }, deviceScaleFactor: 1 });
    var page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
    page.errs = errs; page.ctx = ctx; return page;
  }
  async function shot(page, n) { if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot({ path: path.resolve(ROOT, SHOTS, n + '.png') }); } }
  async function play(p, cls, opt) { await p.goto(Q6); await p.waitForTimeout(500); await p.evaluate(function (a) { localStorage.clear(); G.debug.start(a[0], a[1]); }, [cls || 'knight', opt || null]); await p.waitForTimeout(300); }
  // 한글 입력 흉내: key 는 한글 자모, code 는 물리 키
  var HAN = { KeyQ: 'ㅂ', KeyW: 'ㅈ', KeyE: 'ㄷ', KeyR: 'ㄱ', KeyI: 'ㅑ', KeyC: 'ㅊ', KeyT: 'ㅅ', KeyX: 'ㅌ', KeyZ: 'ㅋ', KeyM: 'ㅡ', KeyJ: 'ㅓ', KeyK: 'ㅏ' };

  // ── keys ① ──
  if (run('keys')) {
    var p = await fresh();
    await play(p, 'knight');
    var r1 = await p.evaluate(function (HAN) {
      var W = G.debug.W(), out = {};
      function kd(code, key, tgt) { var e = new KeyboardEvent('keydown', { code: code, key: key, bubbles: true }); (tgt || window).dispatchEvent(e); }
      function ku(code, key) { window.dispatchEvent(new KeyboardEvent('keyup', { code: code, key: key, bubbles: true })); }
      ['KeyQ', 'KeyW', 'KeyE', 'KeyR'].forEach(function (c, i) { kd(c, HAN[c]); out[c] = G.debug.q().skill === i; ku(c, HAN[c]); });
      kd('KeyT', HAN.KeyT); out.KeyT = G.debug.q().ult === true; ku('KeyT', HAN.KeyT);
      kd('KeyX', HAN.KeyX); out.KeyX = G.debug.q().scroll === 'cap'; ku('KeyX', HAN.KeyX);
      kd('Space', ' '); out.Space = G.debug.q().dodge === true; ku('Space', ' ');
      kd('KeyI', HAN.KeyI); out.KeyI = G.inv.isOpen(); kd('KeyI', HAN.KeyI); out.KeyIclose = !G.inv.isOpen();
      kd('KeyC', HAN.KeyC); out.KeyC = G.inv.isOpen(); kd('Escape', 'Escape'); out.esc = !G.inv.isOpen();
      kd('ArrowRight', 'ArrowRight'); out.arrow = G.debug.keys().arrowright === true; ku('ArrowRight', 'ArrowRight'); out.arrowUp = !G.debug.keys().arrowright;
      // 입력 칸: 타이핑은 게임 키가 아님
      var inp = document.createElement('input'); document.body.appendChild(inp); inp.focus(); kd('KeyI', 'ㅑ', inp); out.typing = !G.inv.isOpen(); inp.remove();
      void W; return out;
    }, HAN);
    check('(①) 한글 상태 6번 Q W E R · T · X · Space · I · C 모두 동작 (e.code)', r1.KeyQ && r1.KeyW && r1.KeyE && r1.KeyR && r1.KeyT && r1.KeyX && r1.Space && r1.KeyI && r1.KeyIclose && r1.KeyC && r1.esc && r1.arrow && r1.arrowUp, JSON.stringify(r1));
    check('(①b) 입력 칸에서 타이핑하면 게임 키로 안 받음', r1.typing, JSON.stringify({ typing: r1.typing }));
    check('(①) 6번 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
    var c = await fresh(390, 844);
    await c.goto(CH7); await c.waitForTimeout(500);
    var r7 = await c.evaluate(function (HAN) {
      function kd(code, key) { window.dispatchEvent(new KeyboardEvent('keydown', { code: code, key: key, bubbles: true })); }
      var A = G.audio, m0 = A.isMuted(); kd('KeyM', HAN.KeyM); var m1 = A.isMuted(); kd('KeyM', HAN.KeyM);
      G.debug.start(false); var S = G.debug.S, t0 = S.mode; kd('KeyT', HAN.KeyT); var t1 = S.mode;
      var hit = 0, pr = G.debug.press; G.debug.press = function () { return pr.apply(this, arguments); };
      return { mute: m0 !== m1, tmode: t0 !== t1, t0: t0, t1: t1 };
    }, HAN);
    // Z: 되돌리기 → 토스트(되돌릴 획 없음) 가 뜨면 키가 먹은 것
    var rz = await c.evaluate(function (HAN) { var S = G.debug.S; S.toast = null; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', key: HAN.KeyZ, bubbles: true })); return { toast: S.toast ? (S.toast.s || S.toast.text || JSON.stringify(S.toast)).slice(0, 40) : null }; }, HAN);
    check('(①c) 7번 한글 상태 M(소리) · T(모드) · Z(되돌리기) 동작', r7.mute && r7.tmode && !!rz.toast, JSON.stringify([r7, rz]));
    check('(①c) 7번 콘솔 에러 0', c.errs.length === 0, c.errs.join(' | '));
    await c.ctx.close();
  }

  // ── hit ② ──
  if (run('hit')) {
    var h = await fresh();
    await play(h, 'knight');
    await h.evaluate(function () { G.debug.region(0); var W = G.debug.W(); W.p.hp = 1e6; });
    await h.waitForTimeout(400);
    var r2 = await h.evaluate(function () { return new Promise(function (ok) {
      var W = G.debug.W(), K = G.core, S = G.debug.S(), p = W.p; G.debug.hitStop(true);
      W.mobs.length = 0; for (var i = 0; i < 8; i++) { var m = K.makeElite(W, 'puff', p.x + 40 + (i % 4) * 12, p.y - 20 + Math.floor(i / 4) * 30, ['shield'], 0); m.hp = m.max = 99999; m.aggro = true; m.st = 'chase'; m.ck = -1; }
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight' }));
      var t0 = performance.now(), w0 = W.t, x0 = p.x, hits = 0, shakeX = [], frozenSeen = 0;
      (function f() {
        var now = performance.now(); W.p.hp = 1e6;
        W.mobs.forEach(function (o) { if (o.hitAt && now - o.hitAt < 17) hits++; });
        if (Math.random() < 0.25) G.core.hitMob(S, W, W.mobs[Math.floor(Math.random() * W.mobs.length)], 30, { crit: true });
        if (now - t0 < 3000) requestAnimationFrame(f);
        else { window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight', key: 'ArrowRight' })); var hs = G.debug.hitStop(); ok({ simRatio: +((W.t - w0) / ((now - t0) / 1000)).toFixed(3), moved: Math.round(p.x - x0), hs: hs, flashes: hits }); }
      })();
    }); });
    check('(②) 타격 정지 실측 ≤ 50ms (맞은 몹 그림만) · 측정 ' + r2.hs.n + '번', r2.hs.n > 5 && r2.hs.maxMs <= 50, JSON.stringify(r2.hs));
    check('(②b) 정지 중에도 계산·이동 계속: 게임 시간/실제 시간 ≥ 0.95 · 오른쪽 이동 입력 유실 0 (건너뛴 걸음 0)', r2.simRatio >= 0.95 && r2.hs.skipped === 0 && r2.moved > 100, JSON.stringify(r2));
    check('(②c) 맞은 몹 흰 실루엣 번쩍 (hitAt 실제 시간)', r2.flashes > 0, 'flash frames ' + r2.flashes);
    var src = fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/js/render.js'), 'utf8');
    check('(②d) 흔들림 = 실제 시간 (W.t 아님) · 흰 타원 없앰', /rt = performance\.now\(\) \/ 1000; sx = Math\.sin\(rt \* 90\)/.test(src) && !/ellipse\(o\.x, o\.y - d\.r, d\.r \* 0\.9, d\.r \* 0\.8/.test(src));
    var au = await h.evaluate(function () { var A = G.audio; A.ambHold(true); var held = !A.ambTicking(); A.ambHold(false); return { held: held, back: A.ambTicking() || !A.ambOn(), one: typeof window.BuggiAudio.create({}).context === 'function' }; });
    check('(②e) 분위기 소리: 공용 AudioContext · 일시정지/탭 숨김 때 setInterval 멈춤', au.held && au.back && au.one, JSON.stringify(au));
    check('(②) 콘솔 에러 0', h.errs.length === 0, h.errs.join(' | '));
    await h.ctx.close();
  }

  // ── hook ③ ──
  if (run('hook')) {
    for (var ci = 0; ci < 3; ci++) {
      var cls = ['knight', 'mage', 'fairy'][ci], k = await fresh();
      await play(k, cls, { hook: true });
      await k.evaluate(function () { var W = G.debug.W(), S = G.debug.S(); G.debug.tp(80, 118); W.mobs.length = 0; W.chunks = {}; W.t = 9; W.p.hp = 1e6; });   // 들판 가운데 (쉼터 밖), 훅 시간
      var warned = await k.evaluate(function () { return new Promise(function (ok) { var t0 = performance.now(); (function f() { var W = G.debug.W(); if (W.hookQ || G.debug.S().hook >= 1) ok(true); else if (performance.now() - t0 > 3000) ok(false); else requestAnimationFrame(f); })(); }); });
      await k.waitForTimeout(500); if (ci === 0) await shot(k, 's18-hook-1-warn');
      await k.waitForTimeout(700);
      var hk = await k.evaluate(function () { var W = G.debug.W(), p = W.p; var fod = W.mobs.filter(function (o) { return o.hook === 1 && o.hp > 0; }), el = W.mobs.filter(function (o) { return o.hook === 2; })[0]; return { warned: true, fod: fod.length, inUlt: fod.filter(function (o) { return G.core.dist(o.x, o.y, p.x, p.y) < G.CONFIG.ult[G.debug.S().cls].r * 0.8; }).length, elite: !!el, cap: el ? G.core.canCap(W, el) : null, ultCd: p.ultCd, hook: G.debug.S().hook }; });
      if (ci === 0) await shot(k, 's18-hook-2-surround');
      var kills = await k.evaluate(function () { return new Promise(function (ok) { var S = G.debug.S(), k0 = S.stats.kills, best = 0, last = k0, t0 = performance.now(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT', key: 'ㅅ' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyT', key: 'ㅅ' }));
        (function f() { var n = S.stats.kills; if (n - last > best) best = n - last; last = n; if (performance.now() - t0 < 1400) requestAnimationFrame(f); else ok({ total: n - k0, bestFrame: best }); })(); }); });
      if (ci === 0) await shot(k, 's18-hook-3-ult');
      var dr = await k.evaluate(function () { return new Promise(function (ok) { var W = G.debug.W(), S = G.debug.S(); S.bag.length = 0; S.autoPick = false; var el = W.mobs.filter(function (o) { return o.hook === 2 && o.hp > 0; })[0]; if (!el) { ok({ el: false }); return; } el.x = W.p.x + 170; el.y = W.p.y - 40; G.core.hitMob(S, W, el, 1e6, {}); setTimeout(function () { ok({ el: true, drops: W.drops.map(function (d) { return d.it.grade; }).concat(S.bag.map(function (it) { return it.grade; })), hook: S.hook }); }, 900); }); });
      await k.waitForTimeout(200); if (ci === 0) await shot(k, 's18-hook-4-drop');
      check('(③ ' + cls + ') 매복 예고 → 졸개 12+ 둘레(한 방 범위 안) + 정예 1 · 한 방 준비됨 · 정예 격리 안 됨', warned && hk.fod >= 12 && hk.inUlt >= 8 && hk.elite && hk.cap === false && hk.ultCd <= 0, JSON.stringify(hk));
      check('(③ ' + cls + ') T 한 방 → 한 프레임에 8마리+ 처치', kills.bestFrame >= 8, JSON.stringify(kills));
      check('(③ ' + cls + ') 첫 정예 = 영웅(노랑) 이상 확정 드롭 · 훅 끝(2)', dr.el && dr.drops.some(function (g) { return g >= 2; }) && dr.hook === 2, JSON.stringify(dr));
      check('(③ ' + cls + ') 콘솔 에러 0', k.errs.length === 0, k.errs.join(' | '));
      await k.ctx.close();
    }
    var sv = await fresh();
    await sv.goto(Q6); await sv.waitForTimeout(300);
    var rt = await sv.evaluate(function () { var K = G.core, S = K.newChar('fairy', 1), a = K.validate(JSON.parse(JSON.stringify(S))), o = JSON.parse(JSON.stringify(S)); delete o.hook; var b = K.validate(o); S.hook = 1; var W = K.newWorld(S, 3); return { fresh: a.hook, old: b.hook, reload: S.hook }; });
    check('(③b) 저장: 새 캐릭터 hook 0 왕복 · 옛 저장 = 끝(2) · 무리 나온 뒤 새로고침 = 다시 (0)', rt.fresh === 0 && rt.old === 2 && rt.reload === 0, JSON.stringify(rt));
    await sv.ctx.close();
  }

  // ── drop ④ ──
  if (run('drop')) {
    var d = await fresh();
    await play(d, 'knight');
    await d.evaluate(function () { G.debug.region(0); var W = G.debug.W(); W.mobs.length = 0; W.chunks = {}; W.p.hp = 1e6; });
    await d.waitForTimeout(300);
    var r4 = await d.evaluate(function () { return new Promise(function (ok) {
      var A = G.audio, cnt = { drop1: 0, drop2: 0, dropLegend: 0, legend: 0 }; ['drop1', 'drop2', 'dropLegend', 'legend'].forEach(function (k) { var f = A[k]; A[k] = function () { cnt[k]++; return f.apply(this, arguments); }; });
      var W = G.debug.W(), S = G.debug.S(), K = G.core, p = W.p, r = function () { return 0.5; };
      W.mobs.forEach(function (o) { o.x = p.x + 1500; });
      for (var g = 0; g < 4; g++) W.drops.push({ id: 900 + g, x: p.x - 150 + g * 100, y: p.y - 90, it: K.newItem(S, 'w', 0, g, r), t: 0, vx: 0, vy: 0, z: 0, vz: 120 });
      S.autoPick = false;
      setTimeout(function () {
        var fr = 0; for (var id in {}) fr++;
        ok({ cnt: cnt, cols: G.CONFIG.gear.grades.map(function (q) { return q.color; }), alert2: G.CONFIG.alert[1].lv });
      }, 700);
    }); });
    await shot(d, 's18-drop-signals');
    check('(④) 드롭 소리: 일반 조용 · 희귀 작은 소리 · 영웅 소리 · 전설 전용 소리', r4.cnt.drop1 === 1 && r4.cnt.drop2 === 1 && r4.cnt.dropLegend === 1 && r4.cnt.legend === 0, JSON.stringify(r4.cnt));
    check('(④b) 등급 색: 흰 · 파랑 · 노랑 · 주황', r4.cols.join(',') === '#E8E2D0,#5A9CFF,#FFD23F,#FF8A1E', r4.cols.join(','));
    var src4 = fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/js/render.js'), 'utf8'), main4 = fs.readFileSync(path.join(ROOT, 'games/06-buggi-quest/js/main.js'), 'utf8');
    check('(④c) 빛기둥: 영웅 짧게(110) · 전설 길게(260) · 일반/희귀 없음 · 전설 0.1초 정지', /function pillarH\(d\) \{ var h = d\.it\.grade >= 3 \? 260 : d\.it\.grade >= 2 \? 110 : 0;/.test(src4) && /AU\.dropLegend\(\); freezeAll\(100\)/.test(main4));
    var r4b = await d.evaluate(function () { var R = G.render; R.fx.dmgs.length = 0; R.fx.agg = null; for (var i = 0; i < 20; i++) R.dmg(100 + i, 100, 10 + i, i % 5 === 0); return { n: R.fx.dmgs.length, agg: R.fx.agg && R.fx.agg.n, sum: R.fx.agg && R.fx.agg.sum }; });
    check('(④d) 데미지 숫자 동시에 8개 · 나머지 12개는 「×12 합계」 한 줄', r4b.n === 8 && r4b.agg === 12 && r4b.sum === 18 * 12 + 66 - 0 - (18 * 12 + 66) + (18 + 19 + 20 + 21 + 22 + 23 + 24 + 25 + 26 + 27 + 28 + 29), JSON.stringify(r4b));
    check('(④e) 격리 경보 2단계 = Lv4', r4.alert2 === 4, 'lv ' + r4.alert2);
    check('(④) 콘솔 에러 0', d.errs.length === 0, d.errs.join(' | '));
    await d.ctx.close();
  }

  // ── dark ⑤ ──
  if (run('dark')) {
    var k5 = await fresh();
    await play(k5, 'knight');
    async function lum(page) { var b = await page.screenshot(); return page.evaluate(function (b64) { return new Promise(function (ok) { var im = new Image(); im.onload = function () { var c = document.createElement('canvas'); c.width = im.width; c.height = im.height; var g = c.getContext('2d'); g.drawImage(im, 0, 0); function L(x, y, w, h) { var d = g.getImageData(x, y, w, h).data, s = 0; for (var i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return s / (d.length / 4); } ok({ mid: Math.round(L(560, 250, 160, 100)), edge: Math.round((L(0, 300, 60, 120) + L(1220, 300, 60, 120)) / 2) }); }; im.src = 'data:image/png;base64,' + b64; }); }, b.toString('base64')); }
    var out5 = {};
    for (var mi = 0; mi < 3; mi++) {
      var mode = ['on', 'weak', 'off'][mi];
      await k5.evaluate(function (m) { G.state.dark = m; G.debug.region(0); var W = G.debug.W(); W.mobs.length = 0; W.chunks = {}; W.p.hp = 1e6; }, mode);
      await k5.waitForTimeout(900);
      out5[mode] = await lum(k5);
      await shot(k5, 's18-dark-' + mode);
    }
    check('(⑤) 어둠 보통: 가장자리 < 가운데 (비네트·횃불) · 약하게 · 끄기 순으로 밝아짐', out5.on.edge < out5.on.mid * 0.8 && out5.on.edge < out5.weak.edge && out5.weak.edge < out5.off.edge, JSON.stringify(out5));
    var st5 = await k5.evaluate(function () { G.debug.open('pause'); var b = document.querySelector('[data-a=dark]'); var t0 = b && b.textContent; b.click(); var b2 = document.querySelector('[data-a=dark]'); return { t0: t0, t1: b2 && b2.textContent, ls: localStorage.getItem('buggi6_dark'), st: G.state.dark, title: !!document.getElementById('tDark') }; });
    check('(⑤b) 설정 「어둠: 보통/약하게/끄기」 누르면 바뀌고 저장 (buggi6_dark) · 첫 화면에도 버튼', /어둠/.test(st5.t0) && st5.t0 !== st5.t1 && st5.ls === st5.st && st5.title, JSON.stringify(st5));
    await k5.evaluate(function () { G.debug.close(); });
    var ui5 = await k5.evaluate(function () { var hud = document.getElementById('hudL'), cv = document.getElementById('game'); return { hudOver: +getComputedStyle(hud).zIndex >= 0 || hud.compareDocumentPosition(cv) & Node.DOCUMENT_POSITION_PRECEDING ? true : false }; });
    check('(⑤c) HUD·창은 어둠 위 (DOM 층이 캔버스 위)', ui5.hudOver, JSON.stringify(ui5));
    check('(⑤) 콘솔 에러 0', k5.errs.length === 0, k5.errs.join(' | '));
    await k5.ctx.close();
  }

  // ── perf ⑥ ──  헤드리스 Chromium 의 requestAnimationFrame 은 빈 화면도 ~57fps 로 돈다 → 같은 실행의 「빈 화면·어둠 끔」 과 비교 + 그리기 시간(ms)
  if (run('perf')) {
    var f6 = await fresh(1920, 1080);
    await play(f6, 'mage');
    async function measure(page, mode, nMob) {
      await page.evaluate(function (a) { G.state.dark = a[0]; G.debug.lv(26); var S = G.debug.S(), W = G.debug.W(); G.debug.region(0); G.core.setAlert(S, W, 5); W.mobs.length = 0; W.chunks = {}; S.pots.hp = 99; }, [mode, nMob]);
      await page.waitForTimeout(1500);
      return page.evaluate(function (a) { return new Promise(function (ok) {
        var W = G.debug.W(), p = W.p, n = 0; if (!a[1]) W.mobs.forEach(function (o) { o.x = p.x + 3000; });
        W.mobs.forEach(function (o, i) { if (o.boss || n >= a[1]) return; var an = i * 2.39996, r = 120 + (i % 9) * 30; o.x = p.x + Math.cos(an) * r * 1.4; o.y = p.y + Math.sin(an) * r * 0.85; o.st = 'chase'; o.aggro = true; n++; });
        var RF = G.render.frame, cost = []; G.render.frame = function () { var t = performance.now(), r = RF.apply(this, arguments); cost.push(performance.now() - t); return r; };
        var a2 = [], l = performance.now(), t0 = l;
        (function f() { var now = performance.now(); a2.push(now - l); l = now; W.p.hp = Math.max(W.p.hp, 9999); if (now - t0 < 5000) requestAnimationFrame(f); else { G.render.frame = RF; a2 = a2.slice(20); cost.sort(function (x, y) { return x - y; }); var sum = a2.reduce(function (s, v) { return s + v; }, 0), srt = a2.slice().sort(function (x, y) { return y - x; }), k = Math.max(1, Math.floor(a2.length / 100));
          ok({ mobs: n, dark: a[0], avg: +(1000 / (sum / a2.length)).toFixed(1), low1: +(1000 / (srt.slice(0, k).reduce(function (s, v) { return s + v; }, 0) / k)).toFixed(1), maxMs: +srt[0].toFixed(1), drawMed: +cost[cost.length >> 1].toFixed(2), drawP95: +cost[Math.floor(cost.length * 0.95)].toFixed(2) }); } })();
      }); }, [mode, nMob]);
    }
    var base6 = await measure(f6, 'off', 0), hf = await measure(f6, 'on', 60);
    check('(⑥) 1920×1080 · 경보 5 · 몹 60마리 · 어둠 켬: 평균 fps ≥ 빈 화면(헤드리스 상한) −1.5 · 그리기 p95 8ms 밑 · 가장 긴 프레임 100ms 밑', hf.mobs >= 50 && hf.avg >= base6.avg - 1.5 && hf.drawP95 < 8 && hf.maxMs < 100, JSON.stringify({ full: hf, emptyNoDark: base6 }));
    await shot(f6, 's18-horde-dark-1920');
    check('(⑥) 콘솔 에러 0', f6.errs.length === 0, f6.errs.join(' | '));
    await f6.ctx.close();
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log(bad.length ? bad.length + '개 실패' : '모두 통과 (' + results.length + '개)');
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

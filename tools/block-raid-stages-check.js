/* 2번 v0.4 스테이지 검사 (헤드리스 Chromium, file://): 6스테이지 × 5층 플레이, 규칙·보스 동작, 옛 저장 변환, 콘솔 에러 0, 스크린샷.
 * 실행: PW_CORE=.../playwright-core node tools/block-raid-stages-check.js [--shots docs/block-raid-stage-shots] [--url ...]
 * 회귀 체크리스트 docs/regression-checklist.md #37~ */
'use strict';
var path = require('path'), fs = require('fs');
function loadPw() {
  var tries = [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean);
  for (var i = 0; i < tries.length; i++) { try { return require(tries[i]); } catch (e) { /* 다음 */ } }
  console.error('playwright-core 를 못 찾음: PW_CORE=.../node_modules/playwright-core'); process.exit(2);
}
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try {
    var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse();
    for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; }
  } catch (e) { /* 없음 */ }
  return undefined;
}
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var ROOT = path.resolve(__dirname, '..');
var BASE = arg('--url', 'file:///' + ROOT.replace(/\\/g, '/') + '/');
var SHOTS = arg('--shots', null);
var URL2 = BASE + 'games/02-block-raid/index.html';
var pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else fail++; console.log((ok ? 'OK   ' : 'FAIL ') + name + (ok || !info ? '' : '  → ' + info)); }

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function fresh(w, h) {
    var ctx = await browser.newContext({ viewport: { width: w || 375, height: h || 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    var p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); });
    p.on('pageerror', function (e) { p.errs.push(e.message); });
    return p;
  }
  async function shot(p, name) { if (!SHOTS) return; var d = path.resolve(ROOT, SHOTS); fs.mkdirSync(d, { recursive: true }); await p.screenshot({ path: path.join(d, name + '.png') }); }
  /** 봇처럼 한 수: 줄 지우는 자리 우선 (화면 입력과 같은 G.debug.place 경로) */
  var PLAY = function (n) {
    var S = G.debug.S, K = G.core, done = 0;
    for (var m = 0; m < n; m++) {
      var run = S.run; if (!run || run.phase !== 'play' || S.screen !== 'play') break;
      if (S.ruleCard) G.debug.press('ruleOk');
      var best = null, bs = -1;
      for (var ti = 0; ti < 3; ti++) { var p = run.tray[ti]; if (!p) continue;
        for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) if (K.fits(run.board, p.s, x, y)) { var L = K.previewLines(run.board, p.s, x, y), sc = (L.rows.length + L.cols.length) * 100 + y * 2 - x * 0.3; if (sc > bs) { bs = sc; best = [ti, x, y]; } } }
      if (!best) break;
      var ev = G.debug.place(best[0], best[1], best[2]); if (!ev) { window.__bad = [S.screen, run.phase, best.join(',')]; break; } done++;
      if (ev && ev.phase) window.__phase = Math.max(window.__phase || 0, ev.phase.n - 1);
    }
    return done;
  };

  // ── (1) 옛 저장 변환: v0.3.1 buggi2_run(v1) · best_floor 6 → 1스테이지 별 1 ──
  var p = await fresh();
  await p.goto(URL2);
  var oldRun = await p.evaluate(function () {
    // v1 판을 그대로 만들어 둔다 (스테이지 필드 없음)
    var r = G.core.newRun({ seed: 7 }); delete r.stage; delete r.hard; delete r.pool; delete r.ice; delete r.mark; delete r.wind; delete r.envT; delete r.waveRow; delete r.ruleOv; delete r.monster.ph; r.v = 1; r.floor = 1;
    localStorage.clear();
    localStorage.setItem('buggi2_run', JSON.stringify(r)); localStorage.setItem('buggi2_best_floor', '6'); localStorage.setItem('buggi2_stars', '55');
    localStorage.setItem('buggi2_tut2', '1'); localStorage.setItem('buggi2_onboard', '1'); localStorage.setItem('buggi2_upgrades', '{"hp":2,"slot":1}');
    return r.board.length;
  });
  await p.goto(URL2); await p.waitForTimeout(500);
  var r1 = await p.evaluate(function () { var S = G.debug.S; return { saved: !!S.saved, stage: S.saved && S.saved.stage, v: S.saved && S.saved.v, st: S.stages.st.join(','), coins: S.coins, best: S.best, upg: S.upg, key: localStorage.getItem('buggi2_stages') }; });
  check('(1a) 옛 v1 판 이어하기 → v2 1스테이지로', r1.saved && r1.stage === 1 && r1.v === 2, JSON.stringify(r1));
  check('(1b) best_floor 6 → 1스테이지 별 1 (2스테이지 열림), 별사탕·강화 그대로', r1.st === '1,0,0,0,0,0' && r1.coins === 55 && r1.upg.hp === 2 && r1.upg.slot === 1 && r1.best === 6, JSON.stringify(r1));
  await shot(p, 'title-old-save');
  var r1c = await p.evaluate(function (PLAYs) { var PLAY = eval('(' + PLAYs + ')'); G.debug.press('continue'); var n = PLAY(4); return { n: n, scr: G.debug.S.screen, st: G.debug.S.run.stage }; }, PLAY.toString());
  check('(1c) 옛 판 이어서 4수 둘 수 있음', r1c.n === 4 && r1c.st === 1, JSON.stringify(r1c));
  check('(1) 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (2) 스테이지 지도: 잠금·열림, 패널, 출발 ──
  p = await fresh();
  await p.goto(URL2);
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); localStorage.setItem('buggi2_stages', JSON.stringify({ v: 1, st: [3, 2, 1, 0, 0, 0], hard: [false, false, false, false, false, false], seen: [true, true, true, false, false, false] })); localStorage.setItem('buggi2_best_floor', '16'); });
  await p.goto(URL2); await p.waitForTimeout(400);
  await shot(p, 'title');
  var r2 = await p.evaluate(function () { G.debug.press('new'); var S = G.debug.S; var a = S.screen; G.debug.press('stage:6'); var locked = S.sel; G.debug.press('stage:4'); return { a: a, locked: locked, sel: S.sel }; });
  check('(2a) 깬 스테이지가 있으면 시작 → 지도, 잠긴 6은 안 열림, 4는 패널', r2.a === 'map' && r2.locked === 0 && r2.sel === 4, JSON.stringify(r2));
  await p.waitForTimeout(300); await shot(p, 'map-panel');
  await p.evaluate(function () { G.debug.press('stage:4'); }); await p.waitForTimeout(200); await shot(p, 'map');
  var r2b = await p.evaluate(function () { G.debug.press('stage:4'); G.debug.press('go'); var S = G.debug.S; return { scr: S.screen, st: S.run.stage, card: !!S.ruleCard, pool: S.run.pool.length }; });
  check('(2b) 출발 → 4스테이지 1층, 처음이면 규칙 카드, 부적 가게에 열린 부적(6+3)', r2b.scr === 'play' && r2b.st === 4 && r2b.card && r2b.pool === 9, JSON.stringify(r2b));
  await p.waitForTimeout(400); await shot(p, 'rule-card-sea');
  var r2c = await p.evaluate(function () { G.debug.press('ruleOk'); var S = G.debug.S; return { card: !!S.ruleCard, seen: JSON.parse(localStorage.getItem('buggi2_stages')).seen[3] }; });
  check('(2c) 알았어! → 카드 닫힘, 본 것으로 저장', !r2c.card && r2c.seen === true, JSON.stringify(r2c));
  check('(2) 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (3) 스테이지마다 5층 끝까지 (HP 넉넉하게 = 규칙·보스 동작 확인, 밸런스는 봇) + 스크린샷 ──
  var NAMES = ['meadow', 'ice', 'volcano', 'sea', 'sky', 'dark'];
  for (var st = 1; st <= 6; st++) {
    p = await fresh();
    await p.goto(URL2);
    await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); });
    await p.goto(URL2); await p.waitForTimeout(300);
    var seen = await p.evaluate(function (a) {
      var PLAY = eval('(' + a.PLAYs + ')'), S = G.debug.S, K = G.core, out = { floors: [], kinds: {}, phase: 0, events: {} };
      G.debug.jump(a.st, 1);
      for (var f = 1; f <= 5; f++) {
        if (S.run.floor !== f) break;
        out.floors.push(f);
        window.__phase = 0;
        if (f === 5) S.run.monster.hp = Math.ceil(S.run.monster.maxHp * 0.7);   // 큰 연쇄 한 방에 단계를 건너뛰지 않게 (단계 동작 확인)
        var guard = 0;
        while (S.run.phase === 'play' && guard++ < 400) {
          S.run.hp = S.run.maxHp;   // 동작 확인용: 죽지 않게
          var n = PLAY(1);
          if (!n || S.run.phase === 'over') {   // 검사용 단순 봇이 막힘 → 판만 비우고 계속 (규칙 동작 확인이 목적)
            out.unstuck = (out.unstuck || 0) + 1; if (out.unstuck > 30) { out.why = [S.screen, S.run.phase, JSON.stringify(S.run.tray), S.run.board.join('')]; break; }
            for (var ci = 0; ci < 64; ci++) if (S.run.board[ci] !== K.LOCK) { S.run.board[ci] = 0; S.run.ice[ci] = 0; }
            S.run.phase = 'play'; S.run.rescueLeft = 1; if (!K.canPlayTray(S.run)) S.run.tray = [{ s: 0, c: 1 }, { s: 1, c: 2 }, { s: 3, c: 1 }];
            continue;
          }
          S.run.monster.tracks.forEach(function (tr, ti) { out.kinds[K.intentOf(S.run, ti).k] = 1; });
          if (S.run.monster.ph > out.phase) out.phase = S.run.monster.ph;
          if ((window.__phase || 0) > out.phase) out.phase = window.__phase;
          ['ice', 'bombs', 'bubbles', 'cascades', 'lava', 'keys'].forEach(function (k) { out.events[k] = S.run.stats[k]; });
        }
        if (S.run.phase === 'reward') K.chooseReward(S.run, 0);
        else break;
      }
      out.phaseEnd = S.run.phase; out.turns = S.run.stats.turns; out.bad = window.__bad; out.hp = S.run.monster.hp; out.scr = S.screen;
      return out;
    }, { st: st, PLAYs: PLAY.toString() });
    check('(3) ' + st + '스테이지 5층 끝까지 (층 ' + seen.floors.join('') + ', ' + seen.turns + '수, 행동 ' + Object.keys(seen.kinds).join('·') + ', 보스 단계 ' + seen.phase + ', ' + JSON.stringify(seen.events) + ')',
      seen.floors.length === 5 && seen.phaseEnd === 'win', JSON.stringify(seen));
    var need = [null, ['freeze'], ['lava'], ['bubble'], ['lock'], ['freeze', 'lock', 'lava']][st - 1];
    if (need) check('(3) ' + st + '스테이지 고유 행동 ' + need.join('·') + ' 나옴, 보스 단계 바뀜', need.every(function (k) { return seen.kinds[k]; }) && seen.phase >= (st === 6 ? 2 : 1), JSON.stringify(seen.kinds) + ' ph ' + seen.phase);
    // 스크린샷: 3층 중간 + 보스
    await p.evaluate(function (a) { var PLAY = eval('(' + a.PLAYs + ')'); G.debug.jump(a.st, 3); G.debug.S.banner = null; PLAY(5); }, { st: st, PLAYs: PLAY.toString() });
    await p.waitForTimeout(1500); await shot(p, 'stage' + st + '-' + NAMES[st - 1] + '-floor3');
    await p.evaluate(function (a) { var PLAY = eval('(' + a.PLAYs + ')'), S = G.debug.S; G.debug.jump(a.st, 5); PLAY(3); S.run.monster.hp = Math.floor(S.run.monster.maxHp * 0.45); PLAY(1); }, { st: st, PLAYs: PLAY.toString() });
    await p.waitForTimeout(1300); await shot(p, 'stage' + st + '-' + NAMES[st - 1] + '-boss');
    check('(3) ' + st + '스테이지 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  // ── (4) 스테이지 클리어: 별·첫 보상·다음 스테이지 열림·부적 열림 ──
  p = await fresh();
  await p.goto(URL2);
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); });
  await p.goto(URL2); await p.waitForTimeout(300);
  var r4 = await p.evaluate(function () {
    var S = G.debug.S; G.debug.jump(2, 5); var c0 = S.coins; S.run.stats.ice = 40; S.run.hp = S.run.maxHp;
    var info = G.debug.stageClear();
    return { scr: S.screen, stars: info.stars, n: info.n, charm: info.charm, bonus: info.bonus, coins: S.coins - c0, st: S.stages.st.join(','), best: S.best };
  });
  check('(4a) 2스테이지 클리어: 별 3, 첫 클리어 보상 ★+14 · 새 부적 불씨 주머니, 3스테이지 열림', r4.scr === 'clear' && r4.n === 3 && r4.charm === 'ember' && r4.bonus === 14 && r4.st === '0,3,0,0,0,0' && r4.best === 11, JSON.stringify(r4));
  await p.waitForTimeout(1800); await shot(p, 'stage-clear');
  var r4b = await p.evaluate(function () { G.debug.press('nextStage'); var S = G.debug.S; return { scr: S.screen, st: S.run.stage, pool: S.run.pool }; });
  check('(4b) 다음 스테이지 ▶ → 3스테이지 시작', r4b.scr === 'play' && r4b.st === 3, JSON.stringify(r4b));
  var r4c = await p.evaluate(function () {
    var S = G.debug.S; S.stages.st = [1, 1, 1, 1, 1, 0]; G.debug.jump(6, 5); S.run.hp = 1; var info = G.debug.stageClear();
    G.debug.press('map'); return info;
  });
  await p.waitForTimeout(200);
  r4c = await p.evaluate(function (info) {
    var S = G.debug.S, hardOk = S.buttons.some(function (b) { return b.id === 'hardToggle'; }); G.debug.press('hardToggle'); G.debug.press('stage:1'); G.debug.press('go');
    return { all: info.allClear, n: info.n, hardBtn: hardOk, hard: S.run.hard, hp: S.run.monster.maxHp };
  }, r4c);
  check('(4c) 6스테이지 정복 → 하드 모드 열림, 하드 판 몬스터 HP ×1.35', r4c.all && r4c.hardBtn && r4c.hard && r4c.hp === Math.round(28 * 1.35), JSON.stringify(r4c));
  await p.waitForTimeout(300); await shot(p, 'hard-stage1');
  check('(4) 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (5) 판 저장·이어하기 (스테이지 필드 포함), 패배 화면 지도 버튼 ──
  p = await fresh();
  await p.goto(URL2);
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); localStorage.setItem('buggi2_stages', JSON.stringify({ v: 1, st: [1, 1, 0, 0, 0, 0], hard: [], seen: [true, true, true] })); });
  await p.goto(URL2); await p.waitForTimeout(300);
  await p.evaluate(function (PLAYs) { var PLAY = eval('(' + PLAYs + ')'); G.debug.jump(3, 2); PLAY(6); }, PLAY.toString());
  var before = await p.evaluate(function () { return JSON.stringify(G.debug.S.run.board) + G.debug.S.run.stage + '/' + G.debug.S.run.floor; });
  await p.goto(URL2); await p.waitForTimeout(400);
  var r5 = await p.evaluate(function () { var S = G.debug.S; G.debug.press('continue'); return { same: JSON.stringify(S.run.board) + S.run.stage + '/' + S.run.floor }; });
  check('(5a) 3스테이지 2층 판 새로고침 → 이어하기 같은 판', r5.same === before, r5.same.slice(-6) + ' vs ' + before.slice(-6));
  var r5b = await p.evaluate(function () { var S = G.debug.S; S.run.hp = 1; S.run.shield = 0; var it; for (var g = 0; g < 50 && S.run.phase === 'play'; g++) { var K = G.core, run = S.run, done = false; for (var ti = 0; ti < 3 && !done; ti++) { if (!run.tray[ti]) continue; for (var y = 0; y < 8 && !done; y++) for (var x = 0; x < 8 && !done; x++) if (K.fits(run.board, run.tray[ti].s, x, y)) { G.debug.place(ti, x, y); done = true; } } if (!done) break; } return S.run.phase; });
  await p.waitForTimeout(1600);
  var r5c = await p.evaluate(function () { var S = G.debug.S; return { scr: S.screen, map: S.buttons.some(function (b) { return b.id === 'map'; }), retry: S.buttons.some(function (b) { return b.id === 'retry'; }) }; });
  check('(5b) 패배 화면: 다시 하기 + 지도', r5b === 'over' && r5c.scr === 'over' && r5c.map && r5c.retry, r5b + ' ' + JSON.stringify(r5c));
  await shot(p, 'over');
  var r5d = await p.evaluate(function () { G.debug.press('retry'); return G.debug.S.run.stage; });
  check('(5c) 다시 하기 = 같은 스테이지(3)', r5d === 3, r5d);
  check('(5) 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  // ── (6) 폭 320·360 지도·규칙 카드 잘림 없음 (가로 넘침) + 프레임 ──
  for (var w of [320, 360, 375]) {
    p = await fresh(w, w === 320 ? 568 : 640);
    await p.goto(URL2);
    await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); localStorage.setItem('buggi2_stages', JSON.stringify({ v: 1, st: [3, 3, 2, 1, 1, 0], hard: [], seen: [] })); });
    await p.goto(URL2); await p.waitForTimeout(300);
    var fr = await p.evaluate(function () {
      G.debug.jump(6, 1); var f0 = G.debug.frames;
      return new Promise(function (res) { setTimeout(function () { res({ fps: (G.debug.frames - f0) / 2, over: document.documentElement.scrollWidth > window.innerWidth + 1 }); }, 2000); });
    });
    check('(6) ' + w + 'px 어둠의 성 규칙 카드 + 가로 넘침 없음, 프레임 ' + fr.fps.toFixed(0) + '/s', !fr.over && fr.fps >= 30, JSON.stringify(fr));
    if (w === 360) { await shot(p, 'rule-card-dark-360'); await p.evaluate(function () { G.debug.press('ruleOk'); G.debug.press('map'); }); await p.waitForTimeout(300); await shot(p, 'map-360'); }
    check('(6) ' + w + 'px 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  // ── (7) 새 부적 5종 카드: 설명 글이 카드 안 (≤214px, sprint13 (8) 과 같은 기준) + 보상 화면 스크린샷 ──
  p = await fresh();
  await p.goto(URL2);
  await p.evaluate(function () { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); });
  await p.goto(URL2); await p.waitForTimeout(300);
  var w7 = await p.evaluate(function () {
    G.debug.jump(6, 2); var S = G.debug.S, K = G.core; S.ruleCard = null; S.run.phase = 'reward'; S.run.reward = ['frost', 'ember', 'shell']; S.screen = 'reward'; S.screenT = 5;
    var cv = document.createElement('canvas').getContext('2d'), out = [];
    ['frost', 'ember', 'shell', 'feather', 'starlamp'].forEach(function (id) { cv.font = '700 12px system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif'; out.push([id, Math.round(cv.measureText(K.CHARMS[id].desc).width)]); });
    return out;
  });
  await p.waitForTimeout(300); await shot(p, 'reward-new-charms');
  check('(7) 새 부적 5종 설명 글 카드 안 (≤214px)', w7.every(function (x) { return x[1] <= 214; }), JSON.stringify(w7));
  check('(7) 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
  await p.ctx.close();

  await browser.close();
  console.log(fail ? fail + '개 실패 / ' + (pass + fail) : '모두 통과 ' + pass + '/' + pass);
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

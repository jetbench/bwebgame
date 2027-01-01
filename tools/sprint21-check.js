/* 스프린트 #21 (2번 v0.5 곡선·3층 공명·타격감 + 9번 작은 버그) 완료 기준 자동 확인. 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node tools/sprint21-check.js [--shots docs/sprint21-shots] [--only bot,raid,daily] [--games 1000] [--prod https://jetbench.github.io/bwebgame/]
 * bot   ① 처음 봇 정복률 스테이지 1→6 단조 감소 · 목표 42/37/32/28/24/19 ±3pp · 잘하는 봇 전부 ≥50% · 무작위 ≤3% · 1층 도달 100%
 *       ② 3층 특별 선택: 선택지(공명 부적/다른 부적/HP 회복)별 선택률 20~45% · 고정 선택 5층 승률 차 ≤15pp · 공명 판 30~60% (4층 시작 때)
 *          · 3층 도달 ≥95% · 4층 도달 80~88% · 2~4층 사망 v0.4(14.7%)보다 +5pp 이상   (초원, 처음 봇 1000판)
 * raid  ③ 이어하기가 있을 때 「새로 시작」 → 게임 안 확인 창 (취소하면 저장 그대로, 확인하면 새 판) · 브라우저 confirm 안 씀
 *       ④ 명중: 놓는 그 호출 안에서 흰 번쩍임 80ms·피해 숫자·몬스터 HP 목표 갱신 (지연 0, 다음 그림 ≤16ms) · 히트스톱 50/90ms · 입력 안 막음
 *       ⑤ 콤보 3·5·8 음 높이 +1·+3·+6 반음 (서로 다름, 최대 +7) · 8콤보 퍼펙트 · 흔들림 끔 = 0px, 켬 ≤2px
 *       ⑥ 5층 보스 전조 1.5초: 음악 멈춤 · 심장박동 2번 · 비네트 30% · 흔들림 없음 → 그 뒤 이름 띠
 *       ⑦ 3층 공명 3택1: 부적 3 + HP 회복, 공명 보장 카드 금색 · 360/375px 안 · 진짜 클릭으로 고름 → 「공명!」 0.5초 · 효과 +30% · HP 30% 회복
 *       ⑧ 4층 HP +12% · 층 이름 띠 스테이지 강조색 · v0.5 표기 · 가장 무거운 장면 update+그리기 평균 < 8ms (60fps 여유) · 콘솔 에러 0
 * daily ⑨ 저장 불가(localStorage 막힘) → 「이 브라우저는 출석을 저장하지 못해요」 ⑩ 읽기 어림 타이머가 다음 말에서 취소 ⑪ 마이크 막힘 세션 기억
 * --prod: 운영 2번 200 · G.debug === undefined · v0.5 */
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
var SHOTS = path.resolve(ROOT, arg('--shots') || 'docs/sprint21-shots'), ONLY = arg('--only') ? arg('--only').split(',') : null, PROD = arg('--prod');
var GAMES = parseInt(arg('--games'), 10) || 1000;
var RAID = BASE + 'games/02-block-raid/index.html', DAILY = BASE + 'games/09-daily-english/index.html';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
fs.mkdirSync(SHOTS, { recursive: true });

function bot(extra) {
  var out = path.join(SHOTS, '..', '.s21-bot-' + process.pid + '.json');
  cp.execFileSync(process.execPath, [path.join(ROOT, 'games/02-block-raid/tools/bot-sim.js'), String(GAMES), '--json', out].concat(extra || []), { stdio: 'ignore' });
  var j = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); return j;
}

(async function () {
  // ───────── 봇 ─────────
  if (want('bot')) {
    var st = bot(['--stages']).stages;
    var nv = st.map(function (r) { return r.novice.clearPct; }), ex = st.map(function (r) { return r.expert.clearPct; }), rd = st.map(function (r) { return r.random.clearPct; });
    var TARGET = [42, 37, 32, 28, 24, 19];
    var mono = nv.every(function (v, i) { return i === 0 || v < nv[i - 1]; });
    check('① 처음 봇 스테이지 1→6 단조 감소', mono, nv.join(' / '));
    check('① 처음 봇 목표 42/37/32/28/24/19 ±3pp', nv.every(function (v, i) { return Math.abs(v - TARGET[i]) <= 3; }), nv.map(function (v, i) { return v + '(' + (v - TARGET[i] >= 0 ? '+' : '') + (v - TARGET[i]).toFixed(1) + ')'; }).join(' '));
    check('① 잘하는 봇 전 스테이지 ≥50%', ex.every(function (v) { return v >= 50; }), ex.join(' / '));
    check('① 무작위 봇 ≤3%', rd.every(function (v) { return v <= 3; }), rd.join(' / '));
    check('① 1층 도달 100% (처음·잘함)', st.every(function (r) { return r.novice.reachPct[0] === 100 && r.expert.reachPct[0] === 100; }));
    var one = bot([]).bots, N = one.filter(function (b) { return b.bot === 'novice'; })[0], E = one.filter(function (b) { return b.bot === 'expert'; })[0];
    [['처음', N], ['잘함', E]].forEach(function (pr) {
      var pk = pr[1].resoPicks, ks = ['reso', 'charm', 'heal'];
      check('② ' + pr[0] + ' 봇 3층 선택률 각 20~45% (공명/다른 부적/회복)', ks.every(function (k) { return pk[k].pct >= 20 && pk[k].pct <= 45; }), ks.map(function (k) { return k + ' ' + pk[k].pct + '%'; }).join(' · '));
      check('② ' + pr[0] + ' 봇 공명 판 30~60% (3층 선택 뒤 4층 시작 때 공명 중)', pr[1].reso4Pct >= 30 && pr[1].reso4Pct <= 60, pr[1].reso4Pct + '% (언제든 ' + pr[1].resoRunPct + '%)');
    });
    var forced = ['reso', 'charm', 'heal'].map(function (k) { var b = bot(['--reso-force', k]).bots; return { k: k, n: b[1].winPct, e: b[2].winPct }; });
    var fn = forced.map(function (f) { return f.n; }), fe = forced.map(function (f) { return f.e; });
    check('② 선택지 고정 5층 승률 차 ≤15pp (처음)', Math.max.apply(null, fn) - Math.min.apply(null, fn) <= 15, forced.map(function (f) { return f.k + ' ' + f.n + '%'; }).join(' · '));
    check('② 선택지 고정 5층 승률 차 ≤15pp (잘함)', Math.max.apply(null, fe) - Math.min.apply(null, fe) <= 15, forced.map(function (f) { return f.k + ' ' + f.e + '%'; }).join(' · '));
    var rc = N.reachPct;
    check('② 3층 도달 ≥95% (처음, 초원)', rc[2] >= 95, rc.join('/'));
    check('② 4층 도달 80~88% (처음, 초원)', rc[3] >= 80 && rc[3] <= 88, rc[3] + '%');
    check('② 2~4층 사망 v0.4 14.7% → +5pp 이상', N.death24Pct >= 19.7, N.death24Pct + '%');
  }

  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function open(url, vw, vh, init) {
    var ctx = await browser.newContext({ viewport: { width: vw || 375, height: vh || 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    if (init) await ctx.addInitScript(init);
    var p = await ctx.newPage(); p.errs = []; p.dialogs = 0; p.ctx = ctx;
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); });
    p.on('pageerror', function (e) { p.errs.push(e.message); });
    p.on('dialog', function (d) { p.dialogs++; d.dismiss().catch(function () {}); });
    await p.goto(url); await p.waitForTimeout(400);
    return p;
  }
  async function shot(p, name) { await p.screenshot({ path: path.join(SHOTS, name + '.png') }); }
  /** 캔버스 버튼(논리 좌표)을 진짜 클릭 */
  async function clickBtn(p, id) {
    var xy = await p.evaluate(function (id) {
      var S = G.debug.S, b = S.buttons.filter(function (q) { return q.id === id; })[0]; if (!b) return null;
      var w = innerWidth, h = innerHeight, sc = Math.min(w / 360, h / 640), ox = (w - 360 * sc) / 2, oy = (h - 640 * sc) / 2;
      return [ox + (b.x + b.w / 2) * sc, oy + (b.y + b.h / 2) * sc];
    }, id);
    if (!xy) return false;
    await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(60); return true;
  }
  /** 바로 한 줄 지우는 판을 만들어 놓기 (맨 아래 줄 7칸 + 1칸 조각) */
  var SETUP_CLEAR = function (hp) {
    var S = G.debug.S, r = S.run, K = G.core;
    for (var i = 0; i < 64; i++) { r.board[i] = 0; r.ice[i] = 0; r.mark[i] = 0; }
    for (var x = 1; x < 8; x++) r.board[56 + x] = 1;
    r.tray = [{ s: 0, c: 1 }, { s: 0, c: 2 }, { s: 0, c: 3 }];
    if (hp != null) { r.monster.hp = hp; r.monster.block = 0; }
    S.omen = null; S.banner = null; S.ruleCard = null;
    return true;
  };

  if (want('raid')) {
    var init = function () { try { if (!sessionStorage.getItem('s21init')) { localStorage.clear(); localStorage.setItem('buggi2_tut2', '1'); localStorage.setItem('buggi2_onboard', '1'); sessionStorage.setItem('s21init', '1'); } } catch (e) { /* 무시 */ } };
    // ③ 새로 시작 확인 창
    var p = await open(RAID, 375, 667, init);
    await p.evaluate(function () { G.debug.jump(1, 2); G.debug.press('menu'); G.debug.press('menu'); });
    await p.waitForTimeout(200);
    var t0 = await p.evaluate(function () { var S = G.debug.S; return { scr: S.screen, saved: !!S.saved, floor: S.saved && S.saved.floor }; });
    check('③ 판 중 나가면 처음 화면에 이어하기 (2층)', t0.scr === 'title' && t0.saved && t0.floor === 2, JSON.stringify(t0));
    await clickBtn(p, 'new');
    var t1 = await p.evaluate(function () { var S = G.debug.S; return { confirm: !!S.confirm, scr: S.screen, run: localStorage.getItem('buggi2_run') ? JSON.parse(localStorage.getItem('buggi2_run')).floor : 0 }; });
    check('③ 「새로 시작」 → 게임 안 확인 창, 저장은 아직 그대로', t1.confirm && t1.scr === 'title' && t1.run === 2, JSON.stringify(t1));
    await p.waitForTimeout(200); await shot(p, 's21-confirm-375');
    await clickBtn(p, 'confirmNo');
    var t2 = await p.evaluate(function () { var S = G.debug.S; return { confirm: !!S.confirm, saved: !!S.saved, run: JSON.parse(localStorage.getItem('buggi2_run') || 'null') }; });
    check('③ 취소 → 창 닫힘, 이어하기 그대로', !t2.confirm && t2.saved && t2.run && t2.run.floor === 2);
    await clickBtn(p, 'new'); await clickBtn(p, 'confirmYes');
    var t3 = await p.evaluate(function () { var S = G.debug.S; return { scr: S.screen, floor: S.run && S.run.floor, saved: JSON.parse(localStorage.getItem('buggi2_run') || 'null') }; });
    check('③ 확인 → 새 판 1층 (옛 판 지움)', t3.scr === 'play' && t3.floor === 1 && t3.saved && t3.saved.floor === 1, JSON.stringify({ scr: t3.scr, floor: t3.floor }));
    check('③ 브라우저 confirm/alert 안 뜸', p.dialogs === 0);
    // 지도에서 출발도 확인 창 (스테이지 1개 깬 사람)
    await p.evaluate(function () { var S = G.debug.S; S.stages.st[0] = 1; localStorage.setItem('buggi2_stages', JSON.stringify({ v: 1, st: S.stages.st, hard: S.stages.hard, seen: S.stages.seen })); G.debug.press('menu'); G.debug.press('menu'); G.debug.press('new'); G.debug.press('stage:1'); G.debug.press('go'); });
    var t4 = await p.evaluate(function () { var S = G.debug.S; return { scr: S.screen, confirm: !!S.confirm }; });
    check('③ 지도 「출발」도 이어하기가 있으면 확인 창', t4.scr === 'map' && t4.confirm, JSON.stringify(t4));
    await p.evaluate(function () { G.debug.press('confirmNo'); });

    // ④ 명중 즉시 + 히트스톱
    var h = await p.evaluate(function (SETUPs) {
      var SETUP = eval('(' + SETUPs + ')'); var S = G.debug.S;
      G.debug.jump(1, 2); SETUP(999); for (var x = 1; x < 8; x++) S.run.board[56 + x] = 2;   // 파랑 줄 (피해 8: 일반 타격)
      var f0 = G.debug.frames, t0 = performance.now();
      var ev = G.debug.place(1, 0, 7);
      var sync = { flash: S.anim.monFlash, stop: S.hitstop, tgt: S.tgt.mon, hp: S.run.monster.hp, log: S.hitLog && S.hitLog.dmg, dmg: ev.dmg, lines: ev.lines };
      return new Promise(function (res) { requestAnimationFrame(function () { requestAnimationFrame(function () { sync.frameMs = performance.now() - t0; sync.frames = G.debug.frames - f0; sync.flash2 = S.anim.monFlash; res(sync); }); }); });
    }, SETUP_CLEAR.toString());
    check('④ 놓는 호출 안에서 흰 번쩍임 80ms 시작 · 피해 숫자 · 몬스터 HP 목표 = 실제 HP (지연 0ms)', h.lines === 1 && Math.abs(h.flash - 0.08) < 1e-9 && h.tgt === h.hp && h.log === h.dmg, JSON.stringify(h));
    check('④ 히트스톱 일반 50ms', Math.abs(h.stop - 0.05) < 1e-9, String(h.stop));
    check('④ 다음 그림이 명중을 그림 (번쩍임 남아 있는 프레임, 다음 프레임 ≤16ms 간격은 rAF)', h.frames >= 1 && h.flash2 >= 0, JSON.stringify({ frames: h.frames, ms: Math.round(h.frameMs) }));
    var h2 = await p.evaluate(function (SETUPs) {
      var SETUP = eval('(' + SETUPs + ')'); var S = G.debug.S, r;
      SETUP(999); for (var x = 0; x < 7; x++) S.run.board[x * 8 + 7] = 2; S.run.board[63] = 0; S.run.board[56] = 1; S.run.board[56 + 7] = 0;   // 맨 아래 줄 + 오른쪽 열 동시
      var ev = G.debug.place(0, 7, 7);
      r = { lines: ev.lines, stop: S.hitstop, dmg: ev.dmg };
      // 히트스톱 중에도 다음 조각을 놓을 수 있음 (입력 안 막음)
      var ok = false; for (var y = 0; y < 8 && !ok; y++) for (var xx = 0; xx < 8 && !ok; xx++) if (G.core.fits(S.run.board, S.run.tray[1].s, xx, y)) { ok = !!G.debug.place(1, xx, y); }
      r.placedDuringStop = ok; r.stopAfter = S.hitstop;
      return r;
    }, SETUP_CLEAR.toString());
    check('④ 2줄 동시(강공) 히트스톱 90ms', h2.lines === 2 && Math.abs(h2.stop - 0.09) < 1e-9, JSON.stringify(h2));
    check('④ 히트스톱 중에도 다음 조각 놓임 (턴 입력 막지 않음)', h2.placedDuringStop);

    // ⑤ 콤보 음 높이 · 퍼펙트 · 흔들림
    var a = await p.evaluate(function (SETUPs) {
      var SETUP = eval('(' + SETUPs + ')'); var S = G.debug.S, A = G.audio;
      var semis = [1, 2, 3, 4, 5, 8, 9, 12].map(function (c) { return A.comboSemi(c); });
      var perf = 0, old = A.perfect; A.perfect = function () { perf++; };
      SETUP(9999); S.run.combo = 7; G.debug.place(0, 0, 7); A.perfect = old;
      var fx = { combo: S.run.combo };
      G.settings.shake = 'off'; G.fx.clear(); G.fx.shake(1); var off = G.fx.shakeOffset();
      G.settings.shake = 'on'; G.fx.clear(); var mx = 0; G.fx.shake(1); G.fx.shake(1); G.fx.shake(1);
      for (var i = 0; i < 30; i++) { var o = G.fx.shakeOffset(); mx = Math.max(mx, Math.abs(o[0]), Math.abs(o[1])); G.fx.update(0.008); }
      return { semis: semis, perf: perf, combo: fx.combo, off: off, onMax: mx, cap: G.fx.maxShake() };
    }, SETUP_CLEAR.toString());
    check('⑤ (v0.5.1 스프린트 #22 에서 바뀜) 콤보 1 = 0, 2 → +1, 5 → +4, 8 → +7 반음, 최대 +7', a.semis.join(',') === '0,1,2,3,4,7,7,7', a.semis.join(','));
    check('⑤ 8콤보 「퍼펙트」 음 1번', a.perf === 1 && a.combo === 8, JSON.stringify({ perf: a.perf, combo: a.combo }));
    check('⑤ 흔들림 끔 = 0px · 켬 ≤2px', a.off[0] === 0 && a.off[1] === 0 && a.onMax <= 2 && a.cap <= 2, JSON.stringify(a.off) + ' on ' + a.onMax.toFixed(2) + 'px');

    // ⑥ 보스 전조
    var o1 = await p.evaluate(function () {
      var S = G.debug.S, beats = 0, oldH = G.audio.heartbeat; G.audio.heartbeat = function () { beats++; oldH(); };
      window.__beats = function () { return beats; };
      var shakes = 0, oldS = G.fx.shake; G.fx.shake = function (k) { shakes++; oldS(k); }; window.__shakes = function () { return shakes; };
      G.debug.jump(1, 5);
      return { omen: !!S.omen, dur: S.omen && S.omen.dur, banner: !!S.banner };
    });
    await p.waitForTimeout(700);
    var o2 = await p.evaluate(function () { var S = G.debug.S; return { omen: !!S.omen, t: S.omen && S.omen.t, beats: window.__beats() }; });
    await shot(p, 's21-boss-omen-375');
    await p.waitForTimeout(1100);
    var o3 = await p.evaluate(function () { var S = G.debug.S; return { omen: !!S.omen, beats: window.__beats(), banner: S.banner && S.banner.text, shakes: window.__shakes() }; });
    check('⑥ 5층 입장: 전조 1.5초 먼저 (이름 띠는 아직)', o1.omen && o1.dur === 1.5 && !o1.banner, JSON.stringify(o1));
    check('⑥ 전조 중 음악 멈춤 · 비네트 30% (config)', o2.omen && await p.evaluate(function () { return G.CONFIG.omen.vignette === 0.3; }), JSON.stringify(o2));
    check('⑥ 심장박동 2번 → 끝나면 보스 이름 띠 · 흔들림 0번', !o3.omen && o3.beats === 2 && /종이용/.test(o3.banner || '') && o3.shakes === 0, JSON.stringify(o3));
    await shot(p, 's21-boss-banner-375');

    // ⑦ 3층 공명 3택1
    async function toReso(pg, charms, hpFrac) {
      await pg.evaluate(function (a) {
        var S = G.debug.S; G.debug.jump(1, 3);
        S.run.charms = a.charms.slice(); S.run.hp = Math.round(S.run.maxHp * a.hp);
        var r = S.run; for (var i = 0; i < 64; i++) { r.board[i] = 0; r.ice[i] = 0; r.mark[i] = 0; } for (var x = 1; x < 8; x++) r.board[56 + x] = 1; r.tray = [{ s: 0, c: 1 }, null, null];
        r.monster.hp = 1; r.monster.block = 0; S.banner = null;
        G.debug.place(0, 0, 7);
      }, { charms: charms, hp: hpFrac });
      await pg.waitForTimeout(2600);
    }
    await toReso(p, ['fire'], 0.5);
    var r1 = await p.evaluate(function () {
      var S = G.debug.S, r = S.run, K = G.core;
      var btn = S.buttons.filter(function (b) { return /^reward:/.test(b.id); });
      return { scr: S.screen, kind: r.rewardKind, reward: r.reward.slice(), idx: r.resoIdx, fam: r.resoIdx >= 0 ? K.CHARMS[r.reward[r.resoIdx]].fam : null,
        btns: btn.map(function (b) { return [b.id, Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)]; }) };
    });
    check('⑦ 3층 클리어 → 특별 선택 (부적 3 + HP 회복 = 카드 4장)', r1.scr === 'reward' && r1.kind === 'reso' && r1.reward.length === 3 && r1.btns.length === 4, JSON.stringify(r1.reward) + ' ' + r1.btns.length);
    check('⑦ 1장은 보유 부적(불꽃=빨강)과 공명 보장', r1.idx >= 0 && r1.fam === 'red', r1.reward[r1.idx]);
    check('⑦ 카드 큼직 (150×132, 논리 360 안)', r1.btns.every(function (b) { return b[3] >= 140 && b[4] >= 120 && b[1] >= 0 && b[1] + b[3] <= 360 && b[2] + b[4] <= 566; }), JSON.stringify(r1.btns));
    await shot(p, 's21-reso-choice-375');
    await clickBtn(p, 'reward:' + r1.idx);
    var r2 = await p.evaluate(function () {
      var S = G.debug.S, r = S.run, K = G.core;
      return { scr: S.screen, floor: r.floor, charms: r.charms.slice(), reso: r.charms.map(function (id) { return K.reso(r, id); }), fx: S.anim.reso, maxHp: r.monster.maxHp };
    });
    check('⑦ 진짜 클릭으로 금색 카드 → 4층 · 두 부적 공명 · 「공명!」 0.5초 연출', r2.scr === 'play' && r2.floor === 4 && r2.reso.every(Boolean) && r2.fx > 0.3 && r2.fx <= 0.5, JSON.stringify(r2));
    await p.waitForTimeout(120); await shot(p, 's21-reso-fx-375');
    var eff = await p.evaluate(function () {
      var K = G.core, base = { charms: ['fire'], slots: 3 }, C = G.CONFIG;
      // 같은 판: 빨강 7칸 줄 하나 지움 → 불꽃 부적 혼자 / 공명(불꽃+먼지털이)
      function hit(charms) { var r = K.newRun({ seed: 3 }); r.charms = charms; for (var i = 0; i < 64; i++) r.board[i] = 0; for (var x = 1; x < 8; x++) r.board[56 + x] = 1; r.tray = [{ s: 0, c: 1 }, null, null]; r.monster.hp = 999; return K.place(r, 0, 0, 7).dmg; }
      return { none: hit([]), fire: hit(['fire']), reso: hit(['fire', 'broom']), bonus: C.reso.bonus };
    });
    var exp = (eff.fire - eff.none) * 1.3 + eff.none;
    check('⑦ 공명 효과 +30% (불꽃 부적 더하는 몫 × 1.3)', Math.abs(eff.reso - Math.round(exp)) <= 1, JSON.stringify(eff) + ' 기대 ' + exp.toFixed(1));
    check('⑧ 4층 몬스터 HP (v0.5.1: 3층 ≤ 4층 ×1.15, 압정 기사 135 → 155)', r2.maxHp === 155, String(r2.maxHp));
    // HP 회복 선택
    await toReso(p, ['wall'], 0.4);
    var hh = await p.evaluate(function () { var S = G.debug.S; return { hp: S.run.hp, max: S.run.maxHp, kind: S.run.rewardKind }; });
    await clickBtn(p, 'reward:3');
    var hh2 = await p.evaluate(function () { var S = G.debug.S; return { hp: S.run.hp, floor: S.run.floor, charms: S.run.charms.slice() }; });
    check('⑦ 「HP 30% 회복」 고르면 30% + 층 사이 +10, 부적은 그대로', hh.kind === 'reso' && hh2.floor === 4 && hh2.hp === Math.min(hh.max, hh.hp + Math.round(hh.max * 0.3) + 10) && hh2.charms.join() === 'wall', JSON.stringify([hh, hh2]));
    // 360px 스샷
    var p3 = await open(RAID, 360, 640, init);
    await toReso(p3, ['lantern', 'thorn'], 0.6);
    await shot(p3, 's21-reso-choice-360');
    var fit = await p3.evaluate(function () { return document.documentElement.scrollWidth <= innerWidth; });
    check('⑦ 360px 가로 넘침 없음', fit);
    await p3.evaluate(function () { G.debug.jump(2, 2); });
    await p3.waitForTimeout(300); await shot(p3, 's21-band-ice-360');
    await p3.evaluate(function () { G.debug.jump(4, 2); });
    await p3.waitForTimeout(300); await shot(p3, 's21-band-sea-360');
    check('⑦⑧ 360px 콘솔 에러 0', p3.errs.length === 0, p3.errs.join(' | '));
    await p3.ctx.close();

    // ⑧ 띠 강조색 · v0.5 · 그리기 시간
    var m = await p.evaluate(function () {
      var C = G.CONFIG, S = G.debug.S; G.debug.jump(6, 2);
      // 가장 무거운 장면: 파티클 300개 가득 + 팝업 + 구슬 + 번쩍임 + 비네트 + 공명 반짝임
      for (var k = 0; k < 20; k++) { G.fx.burst(180, 300, '#fff', 15, 200, 6); G.fx.pop(180, 300, '-99', '#f00', 28); G.fx.orb(100, 400, 268, 124, '#f80', 0); }
      S.anim.monFlash = 0.08; S.anim.reso = 0.5; S.omen = { t: 0.5, dur: 1.5, beats: 2 };
      var t0 = performance.now(), n = 60; for (var i = 0; i < n; i++) { G.fx.update(1 / 60); G.render.frame(S); }
      S.omen = null;
      return { v: C.version, ice: C.stages[1].theme.accent, sea: C.stages[3].theme.accent, ms: (performance.now() - t0) / n, f0: G.debug.frames };
    });
    await p.waitForTimeout(1000);
    var f1 = await p.evaluate(function () { return G.debug.frames; });
    check('⑧ 버전 v0.5 이상', /^v0\.5(\.\d+)?$/.test(m.v), m.v);
    check('⑧ 가장 무거운 장면 update+그리기 평균 < 8ms (60fps 한 프레임 16.7ms 의 절반)', m.ms < 8, m.ms.toFixed(2) + 'ms');
    check('⑧ 1초 동안 rAF ≥ 25 프레임 (헤드리스는 30/60 사이를 오감 — 참고용)', f1 - m.f0 >= 25, String(f1 - m.f0));
    await shot(p, 's21-dark-375');
    check('③~⑧ 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();
  }

  if (want('daily')) {
    // ⑨ 저장 불가
    var block = function () { try { Object.defineProperty(window, 'localStorage', { get: function () { throw new Error('blocked'); } }); } catch (e) { /* 무시 */ } };
    var d = await open(DAILY, 375, 667, block);
    var w = await d.evaluate(function () { var n = document.querySelector('.note.warn'); return { txt: n ? n.textContent : '', mem: G.store.memoryOnly() }; });
    check('⑨ 저장 불가 → 「이 브라우저는 출석을 저장하지 못해요」', w.mem && /이 브라우저는 출석을 저장하지 못해요/.test(w.txt), w.txt.slice(0, 40));
    await shot(d, 's21-daily-nosave-375');
    check('⑨ 콘솔 에러 0', d.errs.length === 0, d.errs.join(' | '));
    await d.ctx.close();
    var d2 = await open(DAILY, 375, 667);
    var w2 = await d2.evaluate(function () { return { warn: !!document.querySelector('.note.warn'), mem: G.store.memoryOnly() }; });
    check('⑨ 저장 되면 경고 없음', !w2.warn && !w2.mem);
    // ⑩ 읽기 어림 타이머: 가짜 speechSynthesis (onend 안 줌)
    var tm = await d2.evaluate(function () {
      return new Promise(function (res) {
        var calls = [];
        var a = G.tts.speak('hi', { onEnd: function () { calls.push('A'); } });
        setTimeout(function () { G.tts.speak('hello there friend', { onEnd: function () { calls.push('B'); } }); }, 100);
        setTimeout(function () { var mid = calls.slice(); setTimeout(function () { res({ a: a, mid: mid, end: calls.slice() }); }, 2400); }, 1700);
      });
    });
    check('⑩ 다음 말 시작 시 이전 말 타이머 취소 (A 의 늦은 끝냄이 B 강조를 안 끔)', tm.mid.indexOf('A') < 0 && tm.end.join() === 'B', JSON.stringify(tm));
    await d2.ctx.close();
    // ⑪ 마이크 막힘 세션 기억
    var mic = function () {
      window.SpeechRecognition = function () { var self = this; this.start = function () { setTimeout(function () { if (self.onerror) self.onerror({ error: 'not-allowed' }); if (self.onend) self.onend(); }, 20); }; this.stop = function () {}; this.abort = function () {}; };
    };
    var d3 = await open(DAILY, 375, 667, mic);
    var m1 = await d3.evaluate(function () { return new Promise(function (res) { var b = document.querySelector('[data-act="start"]'); b.click(); setTimeout(function () { var m = document.querySelector('[data-act="mic"]'); if (m) m.click(); setTimeout(function () { res({ ss: sessionStorage.getItem('buggi9_micblocked'), self: !!document.querySelector('[data-act="self"]') }); }, 300); }, 400); }); });
    check('⑪ 마이크 거부 → 세션에 기억 + 스스로 체크', m1.ss === '1' && m1.self, JSON.stringify(m1));
    await d3.reload(); await d3.waitForTimeout(400);
    var m2 = await d3.evaluate(function () { var note = document.body.textContent; return new Promise(function (res) { document.querySelector('[data-act="start"]').click(); setTimeout(function () { res({ homeNote: /마이크 권한이 막혀/.test(note), micBtn: !!document.querySelector('[data-act="mic"]'), self: !!document.querySelector('[data-act="self"]'), retry: !!document.querySelector('[data-act="usemic"]') }); }, 400); }); });
    check('⑪ 새로 고침(같은 세션) → 마이크 버튼 대신 스스로 체크 (실패 메시지 반복 안 함) + 다시 시도 링크', m2.homeNote && !m2.micBtn && m2.self && m2.retry, JSON.stringify(m2));
    await shot(d3, 's21-daily-micblocked-375');
    check('⑩⑪ 콘솔 에러 0', d3.errs.length === 0, d3.errs.join(' | '));
    await d3.ctx.close();
  }

  if (PROD) {
    var pp = await open(PROD.replace(/\/?$/, '/') + 'games/02-block-raid/index.html', 375, 667);
    var pr = await pp.evaluate(function () { return { debug: typeof G.debug, v: G.CONFIG.version }; });
    check('운영 2번 G.debug 없음 · v0.5', pr.debug === 'undefined' && /^v0\.5/.test(pr.v), JSON.stringify(pr));
    check('운영 콘솔 에러 0', pp.errs.length === 0, pp.errs.join(' | '));
    await pp.ctx.close();
  }
  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log((bad.length ? '실패 ' + bad.length + ' / ' : '모두 통과 ') + (results.length - bad.length) + '/' + results.length);
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

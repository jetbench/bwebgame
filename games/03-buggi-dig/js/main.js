/* 화면 단계, 입력(스와이프·탭·키), 행동 결과 연출, 저장·기록·도감·강화, 루프, 자동 일시정지 */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette, K = G.core, R;
  var store = G.storage, CELL = C.cell;

  G.settings = { shake: store.getShake() };

  function newSeed() { return ((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0; }

  var S = G.S = {
    screen: 'camp', time: 0, paused: false, giveArm: 0,
    run: null, saved: store.getRun(), need: 0,
    coins: store.getCoins(), upg: store.getUpgrades(), dex: store.getDex(),
    bestDepth: store.getBestDepth(), bestPay: store.getBestPay(), runs: store.getRuns(),
    cam: -250, buttons: [], press: null, pd: null, queue: null,
    anim: { mv: null, fall: null, swing: 0, swingDir: 'down', hurt: 0, setPop: null, multPop: 0 },
    pyo: null, onboard: null, settleT: 0, result: null, hbT: 0, lowWarned: false, warned: false
  };

  function pyo(kind, dur) { S.pyo = { kind: kind, t: dur || 1.8, max: dur || 1.8 }; }
  function previewRun() { S.run = K.newRun(newSeed(), S.upg); S.need = 0; }
  function resetAnim() { S.anim = { mv: null, fall: null, swing: 0, swingDir: 'down', hurt: 0, setPop: null, multPop: 0 }; G.fx.clear(); S.queue = null; }
  /** 일반 판 → buggi3_run (판 단계만). 오늘의 지층 공식(첫) 판 → buggi3_daily_run (v0.2.2, 연습 판은 저장 안 함).
   * v0.2.3: 공식 판은 아직 한 칸도 안 판 캠프 단계(phase 'camp')도 저장 → 시작 직후 나가도 같은 날 다시 오면 공식 판으로 이어짐 */
  function saveRun() {
    if (!S.run || S.screen !== 'dive') return;
    if (S.run.daily) { if (!S.run.practice && (S.run.phase === 'dig' || S.run.phase === 'camp')) store.setDailyRun(S.run); return; }
    if (S.run.phase === 'dig') store.setRun(S.run);
  }
  /** 끝난 판의 이어하기 지우기 (일반 판·공식 판 각자 것만) */
  function clearSaved(run) { if (!run.daily) store.clearRun(); else if (!run.practice) store.clearDailyRun(); }

  // ───── 오늘의 지층 (v0.2) ─────
  var LV0 = { o2: 0, pick: 0, helm: 0 };
  function dailyInfo() { var d = G.daily.today(); if (!S.dailyRec || S.dailyRec.date !== d) S.dailyRec = store.getDaily(d); return S.dailyRec; }
  /** 하루 첫 판만 「오늘 기록」(최고 기록·공유 대상). 같은 날 다시 하기는 「연습」: 기록·공유 없음.
   * v0.2.3: 연습 판정 = 「그날 공식 판이 끝났는가」(rec.best 있음). 시작 횟수(plays)는 판정에 안 씀 → 시작만 하고 나간 판은 공식 판으로 남는다.
   * 기록 날짜 = 판을 시작한 KST 날짜(run.daily) → 자정을 넘겨 끝나도 시작한 날로 적힌다. */
  function startDaily() {
    staleDaily();
    var date = G.daily.today(), dr = store.getDailyRun();
    if (dr && dr.daily === date) {   // 끊긴 공식 판 → 그 판 그대로 이어서 (v0.2.2)
      var r0 = store.getDaily(date);
      if (!r0.best) { S.dailyRec = null; dailyInfo(); beginDive(dr, false); return; }
      store.clearDailyRun();
    }
    var run = K.newRun(G.daily.seedFor(date), LV0);
    run.daily = date;
    S.dailyRec = null;
    var rec = dailyInfo();
    run.practice = !!rec.best;
    rec.plays++; store.setDaily(rec);
    beginDive(run, true);
    if (!run.practice) store.setDailyRun(run);   // 캠프 단계부터 바로 저장 (v0.2.3)
  }
  /** 오늘 기록(첫 판) 적기. 그사이 저장이 더 늦은 날짜로 바뀌었으면(다른 탭) 건드리지 않음.
   * v0.2.3: 다른 탭이 날짜 넘김으로 먼저 적은 「귀환 못 함」 0점(best.stale)은 실제로 끝난 판 기록이 덮어씀 */
  function recordDaily(run, best) {
    if (!run.daily || run.practice) return null;
    var sd = store.getDailyDate();
    if (sd && sd > run.daily) return null;
    var rec = store.getDaily(run.daily);
    if (rec.best && !(rec.best.stale && !best.stale)) return null;
    rec.plays = Math.max(1, rec.plays); rec.best = best; store.setDaily(rec);
    S.dailyRec = null; dailyInfo();
    return rec;
  }
  /** 날이 바뀐 공식 판 이어하기: 그 날 기록을 「귀환 못 함」 0점(stale 표시)으로 적고 지움 (지금 그 판을 하는 중이면 그대로).
   * 한 턴도 안 한 판(캠프에서 나감)은 기록 없이 지우기만 */
  function staleDaily() {
    var dr = store.getDailyRun();
    if (!dr || dr.daily === G.daily.today()) return false;
    if (S.screen === 'dive' && S.run && S.run.daily === dr.daily && !S.run.practice) return false;
    store.clearDailyRun();
    if ((dr.turn | 0) > 0) recordDaily(dr, { score: 0, depth: dr.maxDepth | 0, sets: dr.sets | 0, gems: dr.bag.length, ok: false, stale: true });
    return true;
  }
  function doShare() {
    if (!S.run || !S.run.daily || S.run.practice) return;   // 연습 판은 공유 안 됨
    G.share.send(G.share.text(S.run, S.run.daily), function (how) {
      S.shareMsg = { t: 1.6, s: how === 'copied' ? '복사됨! 카톡에 붙여 넣어요' : how === 'shared' ? '공유했어요!' : how === 'cancel' ? '' : '복사가 막혔어요' };
      if (G.debug) G.debug.lastShare = how;
    });
  }

  function toCamp() { resetAnim(); S.screen = 'camp'; S.paused = false; S.saved = store.getRun(); staleDaily(); S.dailySaved = store.getDailyRun(); previewRun(); dailyInfo(); pyo('good', 0.01); }
  function beginDive(run, fresh) {
    resetAnim();
    S.run = run; S.screen = 'dive'; S.paused = false; S.diveT = fresh ? 0 : 1; S.saved = null;
    S.need = K.need(run); S.lowWarned = false; S.warned = false; S.hbT = 0;
    S.onboard = !store.isOnboarded() && fresh ? { t: 0 } : null;
    if (fresh) { S.runs++; store.setRuns(S.runs); }
    G.audio.start();
  }

  // ───── 행동 ─────
  function act(dir) {
    if (S.screen !== 'dive' || S.paused || !S.run) return;
    if (S.run.phase !== 'camp' && S.run.phase !== 'dig') return;
    if (S.anim.mv && S.anim.mv.t < C.stepTime * 0.7) { S.queue = dir; return; }
    var ev = K.act(S.run, dir);
    if (!ev) { G.audio.bad(); return; }
    onEvent(ev);
  }

  function cellScreen(i) { var x = i % K.COLS, y = (i / K.COLS) | 0; return R.cellCenter(x, y, Math.round(S.cam)); }

  function onEvent(ev) {
    var run = S.run, A = S.anim;
    var moved = ev.to[0] !== ev.from[0] || ev.to[1] !== ev.from[1];
    if (moved) A.mv = { x0: ev.from[0], y0: ev.from[1], t: 0 };
    if (ev.k === 'hit' || ev.k === 'dig') {
      A.swing = 0.16; A.swingDir = ev.dir;
      var cp = cellScreen(ev.cell), z = Math.max(0, K.zoneOf((ev.cell / K.COLS) | 0));
      G.audio.tok(ev.type !== K.S);
      G.fx.burst(cp[0], cp[1], ev.type === K.R ? P.rock : P.strata[z][ev.type === K.H ? 2 : 0], ev.k === 'dig' ? 7 : 4, 90, 4);
      if (ev.k === 'hit') G.fx.pop(cp[0], cp[1] - 8, ev.left + '번 더', P.hl, 13, 0, 0.6);
      if (S.onboard && S.onboard.t < 3.4 && ev.k === 'dig') S.onboard.t = Math.max(S.onboard.t, 3.0);
    } else if (moved) G.audio.step();
    if (ev.gem) onGem(ev);
    if (ev.warns && ev.warns.length) {
      G.audio.warn();
      if (!S.warned) { S.warned = true; pyo('surprised', 1.8); }
    }
    if (ev.falls && ev.falls.length) {
      var to = {};
      ev.falls.forEach(function (f) { to[f[1]] = 1; });
      A.fall = { to: to, t: 0 };
    }
    if (ev.lands && ev.lands.length) {
      var near = ev.lands.some(function (i) { var x = i % K.COLS, y = (i / K.COLS) | 0; return Math.abs(x - run.px) + Math.abs(y - run.py) <= 2; });
      G.audio.thud(near);
      if (near) G.fx.shake(0.4);
      ev.lands.forEach(function (i) { var p = cellScreen(i); G.fx.burst(p[0], p[1] + 18, P.rockHl, 5, 70, 3); });
    }
    if (ev.hit) {
      var hp = R.cellCenter(ev.hit.x, ev.hit.y, Math.round(S.cam));
      G.fx.burst(hp[0], hp[1] - 10, P.rock, 14, 160, 5);
      if (ev.blocked) { G.audio.block(); G.fx.pop(hp[0], hp[1] - 30, '헬멧이 막았다!', P.gold, 18, 0, 1.1); G.fx.shake(0.6); }
      else { A.hurt = 0.8; G.audio.hurt(); G.fx.flash(P.danger, 0.28, 0.3); G.fx.shake(1); G.fx.pop(hp[0], hp[1] - 30, '-1 ♥', P.danger, 26, 0, 1.0); }
    }
    S.need = run.phase === 'dig' ? K.need(run) : 0;
    if (run.phase === 'dig' && run.py > 0 && run.o2 - S.need <= C.lowO2 && !S.lowWarned) {
      S.lowWarned = true; pyo('cheer', 2.0); G.fx.pop(180, 150, '산소 확인! 돌아갈 때', P.gold, 18, 0, 1.4);
    }
    // 오늘의 지층이 끝나도 일반 판 이어하기 저장은 그대로 (clearRun 은 일반 판일 때만)
    if (ev.settle) { clearSaved(run); setTimeout0(0.35, onSettle); }
    else if (ev.fail) { clearSaved(run); setTimeout0(0.7, onFail); }
    else saveRun();
  }

  function onGem(ev) {
    var run = S.run, gm = ev.gem, from = cellScreen(gm.i), to = R.bagSlot(run, gm.c), rare = gm.g >= 100;
    G.audio.gem(gm.c);
    G.fx.pop(from[0], from[1] - 14, '+' + gm.v, rare ? P.gold : P.hl, rare ? 20 : 16, 0, 0.8);
    if (rare) G.fx.pop(from[0], from[1] - 40, C.rares[gm.g - 100].name + '!', P.gold, 15, 0.1, 1.2);
    var set = ev.set;
    G.fx.fly(from[0], from[1], to[0], to[1], function (cx, x, y, s) { R.drawGem(cx, x, y, 10 * s, gm.c, rare); }, 0, function () {
      G.fx.burst(to[0], to[1], C.gems[gm.c].color, 6, 70, 3);
      if (!set) return;
      S.anim.setPop = { c: set.c, t: 0.5 }; S.anim.multPop = 0.6;
      G.audio.set(set.sets);
      G.fx.burst(327, 66, P.gold, 22, 180, 5);
      G.fx.pop(180, 190, '세트! ×' + set.mult.toFixed(1), P.gold, 38, 0, 1.2);
      G.fx.shake(0.5);
      pyo('good', 1.8);
      if (S.onboard) S.onboard.t = Math.max(S.onboard.t, 6.8);
    });
  }

  var waits = [];
  function setTimeout0(t, fn) { waits.push({ t: t, fn: fn }); }

  function onSettle() {
    var run = S.run, R0 = run.result;
    S.result = R0; S.settleT = 0;
    if (run.daily) return onDailySettle(run, R0);
    S.coins += R0.coins; store.setCoins(S.coins);
    var notes = [], names = [];
    R0.rares.forEach(function (k) { if (!S.dex[k]) { S.dex[k] = true; names.push(C.rares[k].name); } });
    if (names.length) { store.setDex(S.dex); notes.push('도감 등록! ' + names.join(', ')); }
    if (R0.depth > S.bestDepth) { S.bestDepth = R0.depth; store.setBestDepth(R0.depth); notes.push('새 최고 깊이 ' + R0.depth + 'm!'); }
    var bigPay = R0.coins > 0 && R0.coins >= Math.max(80, S.bestPay);
    if (R0.coins > S.bestPay) { S.bestPay = R0.coins; store.setBestPay(R0.coins); notes.push('새 최고 정산 ' + R0.coins + '!'); }
    notes.push('가장 깊은 곳 ' + R0.depth + 'm · ' + R0.turns + '턴');
    S.settleNotes = notes.slice(0, 3); S.newDexNames = names;
    S.settleMultAt = 0.3 + Math.min(run.bag.length, 40) * 0.09 + 0.3;
    S.settleTicks = 0; S.settleStage = 0; S.settleBig = bigPay;
    pyo(bigPay ? 'congrats' : 'good', 99);
    S.screen = 'settle'; S.cam = -250;
  }
  /** 오늘의 지층 귀환: 코인·최고 깊이 기록은 건드리지 않고 오늘 기록만 (도감은 등록) */
  function onDailySettle(run, R0) {
    var notes = [], names = [];
    R0.rares.forEach(function (k) { if (!S.dex[k]) { S.dex[k] = true; names.push(C.rares[k].name); } });
    if (names.length) { store.setDex(S.dex); notes.push('도감 등록! ' + names.join(', ')); }
    var score = R0.coins, first = false;
    if (run.practice) { var pr = store.getDaily(run.daily).best; notes.push('연습 판 · 기록 안 됨' + (pr ? ' (오늘 기록 ' + pr.score + '점)' : '')); }
    else {   // v0.2.4 (회의 #14): 기록이 실제로 적혔을 때만 「오늘 기록」. 자정을 넘겨 끝나면 시작한 날 기록, 못 적었으면(다른 탭이 더 늦은 날 기록) 그렇다고
      first = !!recordDaily(run, { score: score, depth: R0.depth, sets: R0.sets, gems: R0.gems, ok: true });
      var md = (+run.daily.slice(5, 7)) + '/' + (+run.daily.slice(8));
      notes.push(!first ? '기록 안 됨 · 연습 판이에요 (이미 기록 있음)' : run.daily !== G.daily.today() ? md + ' 기록 ' + score + '점! (시작한 날)' : '오늘 기록 ' + score + '점!');
    }
    notes.push('가장 깊은 곳 ' + R0.depth + 'm · ' + R0.turns + '턴');
    S.settleNotes = notes.slice(0, 3); S.newDexNames = names;
    S.settleMultAt = 0.3 + Math.min(run.bag.length, 40) * 0.09 + 0.3;
    S.settleTicks = 0; S.settleStage = 0; S.settleBig = first;
    pyo(S.settleBig ? 'congrats' : 'good', 99);
    S.screen = 'settle'; S.cam = -250;
  }
  function onFail() {
    S.result = S.run.result; S.settleT = 0;
    if (S.run.daily && !S.run.practice) recordDaily(S.run, { score: 0, depth: S.result.depth, sets: S.run.sets, gems: S.run.bag.length, ok: false });
    S.screen = 'fail'; G.audio.over(); pyo('sorry', 99);
  }

  // ───── 버튼 ─────
  function hitButton(x, y) {
    for (var i = S.buttons.length - 1; i >= 0; i--) { var b = S.buttons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id; }
    return null;
  }
  function onButton(id) {
    G.audio.unlock();
    if (id !== 'giveup') S.giveArm = 0;
    if (id === 'mute') { G.audio.toggleMute(); G.audio.click(); return; }
    if (id === 'shake') { G.settings.shake = G.settings.shake === 'on' ? 'off' : 'on'; store.setShake(G.settings.shake); G.fx.shake(1); G.audio.click(); return; }
    if (id === 'hub') { saveRun(); G.home.press(function () { window.location.href = C.hubUrl; }); return; }   // 회의 #14: 저장 먼저, 눌림 120ms 뒤 이동
    G.audio.click();
    if (id === 'start') { beginDive(S.run, true); return; }
    if (id === 'daily') { startDaily(); return; }
    if (id === 'share') { doShare(); return; }
    if (id === 'continue') { if (S.saved) beginDive(S.saved, false); return; }
    if (id === 'abandon') { store.clearRun(); S.saved = null; previewRun(); beginDive(S.run, true); return; }
    if (id === 'shop' || id === 'dex') { S.screen = id; return; }
    if (id === 'back') { S.screen = 'camp'; return; }
    if (id === 'pause') { S.paused = true; return; }
    if (id === 'resume') { S.paused = false; return; }
    if (id === 'giveup') {
      if (S.giveArm <= 0) { S.giveArm = 2.5; return; }
      S.giveArm = 0; S.paused = false; clearSaved(S.run);
      K.giveUp(S.run); onFail(); return;
    }
    if (id === 'again') { if (S.run && S.run.daily) { startDaily(); return; } previewRun(); beginDive(S.run, true); return; }
    if (id === 'toCamp') { toCamp(); return; }
    if (id.indexOf('buy:') === 0) {
      var k = id.slice(4), u = C.upgrades[k], lv = S.upg[k];
      if (lv < u.max && S.coins >= u.cost[lv]) {
        S.coins -= u.cost[lv]; S.upg[k] = lv + 1; store.setCoins(S.coins); store.setUpgrades(S.upg);
        G.audio.coin(); G.fx.pop(240, 140 + ['o2', 'pick', 'helm'].indexOf(k) * 148, 'Lv' + (lv + 1) + '!', P.gold, 22);
        previewRun();
      }
      return;
    }
  }

  // ───── 입력 ─────
  var DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function dirOf(dx, dy) { return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
  function playerScreen() {
    var r = S.run; return R.cellCenter(r.px, r.py, Math.round(S.cam));
  }
  function onDown(e) {
    G.audio.unlock();
    var p = R.toLogical(e.clientX, e.clientY);
    var b = hitButton(p[0], p[1]);
    S.pd = { x: p[0], y: p[1], ox: p[0], oy: p[1], id: e.pointerId, fired: false, btn: b };
    if (b) S.press = b;
    try { e.target.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
  }
  function onMove(e) {
    var d = S.pd; if (!d || d.id !== e.pointerId || d.btn) return;
    var p = R.toLogical(e.clientX, e.clientY), dx = p[0] - d.ox, dy = p[1] - d.oy;
    var th = d.fired ? 56 : 22;   // 한 번 쓸면 한 칸, 손가락을 더 길게 끌면 한 칸 더
    if (Math.max(Math.abs(dx), Math.abs(dy)) > th && S.screen === 'dive' && !S.paused) {
      act(dirOf(dx, dy)); d.fired = true; d.ox = p[0]; d.oy = p[1];
    }
  }
  function onUp(e) {
    var d = S.pd; if (!d || d.id !== e.pointerId) return;
    S.pd = null;
    var p = R.toLogical(e.clientX, e.clientY);
    if (d.btn) { var b = hitButton(p[0], p[1]); S.press = null; if (b === d.btn) onButton(b); return; }
    S.press = null;
    if (d.fired) return;
    if (S.screen === 'settle' && S.settleT < S.settleMultAt + 1.3) { S.settleT = S.settleMultAt + 1.3; return; }
    if (S.screen !== 'dive' || S.paused || p[1] < C.hudH) return;
    // 탭: 버기 쪽에서 본 방향으로 한 칸 (옆 칸을 누르면 그 칸)
    var ps = playerScreen(), dx = p[0] - ps[0], dy = p[1] - ps[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
    act(dirOf(dx, dy));
  }
  function onCancel() { S.pd = null; S.press = null; }

  function onKey(e) {
    var k = e.key;
    var map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    G.audio.unlock();
    if (map[k]) { e.preventDefault(); if (S.screen === 'dive' && !S.paused) act(map[k]); return; }
    if (k === 'Escape' || k === 'p' || k === 'P') {
      if (S.screen === 'dive') S.paused = !S.paused;
      else if (S.screen === 'shop' || S.screen === 'dex') S.screen = 'camp';
      return;
    }
    if (k === 'm' || k === 'M') { G.audio.toggleMute(); return; }
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      if (S.screen === 'camp') onButton(S.saved ? 'continue' : 'start');
      else if (S.screen === 'dive' && S.paused) S.paused = false;
      else if (S.screen === 'settle' || S.screen === 'fail') { if (S.settleT > S.settleMultAt + 1.3 || S.screen === 'fail') onButton('again'); else S.settleT = S.settleMultAt + 1.3; }
    }
  }
  function autoPause() { if (S.screen === 'dive' && S.run && (S.run.phase === 'dig' || S.run.phase === 'camp')) { S.paused = true; saveRun(); } S.pd = null; S.press = null; }

  // ───── 루프 ─────
  var last = 0;
  function loop(now) {
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    S.time += dt;
    var A = S.anim;
    if (A.mv) { A.mv.t += dt; if (A.mv.t >= C.stepTime) A.mv = null; }
    if (A.fall) { A.fall.t += dt; if (A.fall.t >= C.stepTime) A.fall = null; }
    if (A.swing > 0) A.swing = Math.max(0, A.swing - dt);
    if (A.hurt > 0) A.hurt = Math.max(0, A.hurt - dt);
    if (A.multPop > 0) A.multPop = Math.max(0, A.multPop - dt);
    if (A.setPop) { A.setPop.t -= dt; if (A.setPop.t <= 0) A.setPop = null; }
    if (S.giveArm > 0) S.giveArm -= dt;
    if (S.pyo && S.pyo.t > 0) S.pyo.t -= dt;
    if (S.shareMsg && S.shareMsg.t > 0) S.shareMsg.t -= dt;
    for (var i = waits.length - 1; i >= 0; i--) { waits[i].t -= dt; if (waits[i].t <= 0) { var fn = waits[i].fn; waits.splice(i, 1); fn(); } }
    if (S.queue && !A.mv) { var q = S.queue; S.queue = null; act(q); }
    if (S.screen === 'dive' && S.run && !S.paused) {
      S.diveT = (S.diveT || 0) + dt;
      if (S.onboard) { S.onboard.t += dt; if (S.onboard.t >= C.onboardSec) { store.setOnboarded(); S.onboard = null; } }
      var r = S.run;
      if (r.phase === 'dig' && r.py > 0 && r.o2 - S.need <= C.lowO2) {
        S.hbT -= dt; if (S.hbT <= 0) { G.audio.heart(); S.hbT = r.o2 - S.need < 0 ? 0.6 : 0.9; }
      }
      var target = r.py * CELL + CELL / 2 - C.playerScreenY;
      target = Math.max(-250, Math.min(K.ROWS * CELL + 40 - C.H, target));
      S.cam += (target - S.cam) * Math.min(1, dt * 10);
    } else if (S.screen === 'camp' || S.screen === 'shop' || S.screen === 'dex' || S.screen === 'settle') {
      S.cam += (-250 - S.cam) * Math.min(1, dt * 6);
    }
    if (S.screen === 'settle') {
      var prevT = S.settleT; S.settleT += dt;
      var shown = Math.min(S.run.bag.length, 40, Math.floor(Math.max(0, S.settleT - 0.3) / 0.09));
      if (shown > S.settleTicks) { S.settleTicks = shown; G.audio.tick(shown % 12); }
      var m = S.settleMultAt;
      if (prevT <= m && S.settleT > m) { G.audio.slam(); if (S.result.mult > 1) { G.audio.set(S.result.sets); G.fx.burst(180, 330, P.gold, 30, 220, 6); G.fx.shake(0.8); } }
      if (prevT <= m + 0.6 && S.settleT > m + 0.6) G.audio.coin();
      if (prevT <= m + 1.3 && S.settleT > m + 1.3) { if (S.settleBig) { G.audio.win(); G.fx.burst(180, 380, P.gold, 40, 260, 6); G.fx.shake(1); } }
    } else if (S.screen === 'fail') S.settleT += dt;
    G.fx.update(dt);
    R.frame(S);
    if (G.debug) G.debug.frames++;
    requestAnimationFrame(loop);
  }

  function boot() {
    var cv = document.getElementById('game');
    G.sprites.init();
    R = G.render; R.init(cv);
    staleDaily(); previewRun(); dailyInfo();
    window.addEventListener('resize', R.resize);
    // 캠프에 머문 채 자정을 넘겨도 오늘의 지층 버튼이 새 날로 (v0.2.2): 1분마다·화면이 다시 보일 때 다시 읽기
    function refreshDay() { if (S.screen === 'dive') return; staleDaily(); dailyInfo(); S.dailySaved = store.getDailyRun(); }
    S.dailySaved = store.getDailyRun();
    setInterval(refreshDay, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshDay(); });
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); onDown(e); });
    cv.addEventListener('pointermove', function (e) { e.preventDefault(); onMove(e); });
    cv.addEventListener('pointerup', function (e) { e.preventDefault(); onUp(e); });
    cv.addEventListener('pointercancel', onCancel);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) autoPause(); });
    window.addEventListener('blur', autoPause);
    window.addEventListener('pagehide', saveRun);
    window.addEventListener('keydown', onKey);
    requestAnimationFrame(loop);
    // 허브 「오늘의 버기」 띠에서 #daily 로 오면 오늘의 지층 바로 시작 (캠프의 버튼과 같은 길, 잠금 없음)
    if (/^#daily$/.test(window.location.hash || '')) {
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* 무시 */ }
      startDaily();
    }
  }

  // 테스트용 (로컬·file:// 에서만)
  var host = (window.location && window.location.hostname) || '';
  if (window.location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1') {
    G.debug = {
      frames: 0, S: S, act: act, press: onButton, dailyInfo: dailyInfo, startDaily: startDaily, staleDaily: staleDaily, saveRun: saveRun, recordDaily: recordDaily,
      dirs: DIRV
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

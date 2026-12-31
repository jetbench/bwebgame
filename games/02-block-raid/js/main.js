/* 화면 단계, 입력(드래그), 결과 연출, 저장, 루프, G.debug */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette, K = G.core, R, N = C.size, CELL = C.cell;
  var store = G.storage;

  G.settings = { shake: store.getShake() };

  var S = G.S = {
    screen: 'title', screenT: 0, time: 0,
    run: null, saved: store.getRun(),
    coins: store.getCoins(), upg: store.getUpgrades(), best: store.getBest(),
    drag: null, press: null, buttons: [],
    view: { hp: 0, shield: 0, mon: 0 },
    anim: { clear: [], place: {}, junk: {}, monHit: 0, monAtk: 0, buggiHurt: 0, buggiHop: 0, monDie: 0, legend: [0, 0, 0, 0] },
    timers: [], banner: null, settingsOpen: false, showHint: false,
    overInfo: null, lastStars: 0, friendJoined: false, monDead: false, charmTip: null, menuArm: 0,
    tut: null   // 튜토리얼 { step 0~2, replay, t(단계 시간), trail, bad, end } (v0.2)
  };
  var TUT = C.tutorial;

  function later(t, fn) { S.timers.push({ t: t, fn: fn }); }
  function banner(textStr, sub, color, dur) { S.banner = { text: textStr, sub: sub, color: color, t: dur || 1.3, max: dur || 1.3 }; }
  function syncView() { var r = S.run; S.view.hp = r.hp; S.view.shield = r.shield; S.view.mon = r.monster.hp; S.tgt = { hp: r.hp, shield: r.shield, mon: r.monster.hp }; }
  function resetAnim() {
    S.anim.clear = []; S.anim.place = {}; S.anim.junk = {}; S.anim.legend = [0, 0, 0, 0]; S.anim.monHit = S.anim.monAtk = S.anim.buggiHurt = S.anim.buggiHop = S.anim.monDie = 0;
    S.timers = []; S.monDead = false; S.drag = null; G.fx.clear();
  }
  function setScreen(s) { S.screen = s; S.screenT = 0; }
  function save() {
    if (S.tut) return;   // 튜토리얼 판은 저장 안 함 (끝나면 일반 판으로 이어짐)
    if (S.run && (S.run.phase === 'play' || S.run.phase === 'reward')) store.setRun(S.run);
    else if (S.run) store.clearRun();   // 처음 화면(S.run 없음)에서 떠날 때 이어하기 저장을 지우지 않음 (v0.2 고침)
  }
  function bumpBest(n) { if (n > S.best) { S.best = n; store.setBest(n); } }

  function floorIntro() {
    var def = K.monsterDef(S.run);
    banner(S.run.floor + '층 · ' + def.name, def.boss ? '보스! 방해 블록을 마구 떨어뜨려요' : def.mid ? '중간 보스' : '예고 말풍선을 보고 대비!', def.boss ? '#ffb3ba' : P.paper, 1.4);
    if (def.boss) { G.audio.boss(); G.fx.shake(1); }
  }

  function startRun(run) {
    resetAnim();
    S.run = run;
    S.saved = null;
    if (run.stats.turns === 0 && run.floor === 1) run.bestBefore = S.best;
    syncView();
    bumpBest(run.floor);
    S.showHint = false;   // v0.2: 손 힌트 대신 3수 튜토리얼 (startTutorial)
    setScreen(run.phase === 'reward' ? 'reward' : 'play');
    S.friendJoined = false; S.lastStars = 0;
    if (S.screen === 'play') floorIntro();
    save();
  }
  function newGame() {
    if (!store.isTutDone()) return startTutorial(false);
    S.tut = null;
    startRun(K.newRun({ hpLevel: S.upg.hp, slotLevel: S.upg.slot }));
  }

  // ───── 첫 판 3수 튜토리얼 (v0.2) ─────
  function tutPiece(k) { var st = TUT.steps[k]; return [{ s: st.s, c: st.c }, null, null]; }
  /** replay = 설정에서 다시 보기 (끝나면 처음 화면, 저장 안 건드림) */
  function startTutorial(replay) {
    var run = K.newRun({ hpLevel: S.upg.hp, slotLevel: S.upg.slot });
    for (var i = 0; i < N * N; i++) run.board[i] = K.EMPTY;
    TUT.fire.forEach(function (x) { run.board[7 * N + x] = K.FIRE; });
    TUT.shield.forEach(function (x) { run.board[6 * N + x] = K.SHIELD; });
    run.monster.hp += TUT.hpBonus; run.monster.maxHp += TUT.hpBonus;
    run.tray = tutPiece(0);
    S.tut = { step: 0, replay: !!replay, t: 0, trail: null, bad: 0, end: 0 };
    startRun(run);
  }
  function tutTarget() { var st = S.tut && TUT.steps[S.tut.step]; return st && !S.tut.end ? st : null; }
  /** 튜토리얼 끝 (마지막 수 또는 건너뛰기) */
  function endTutorial(skip) {
    var replay = S.tut && S.tut.replay;
    store.setTutDone();
    if (replay) { S.tut = null; resetAnim(); S.run = null; S.saved = store.getRun(); setScreen('title'); return; }
    S.tut = null;
    if (skip) { newGame(); return; }
    save();
  }
  function tutAfterPlace(ev) {
    var T = S.tut, k = T.step;
    if (k === 1 && ev.lines) {   // ② 줄에서 몬스터로 빛 궤적 0.35초 → 피해 숫자
      var y = C.boardY + 7.5 * CELL;
      T.trail = { x0: C.boardX + 4 * CELL, y0: y, x1: 268, y1: 124, t: 0, dmg: ev.dmg };
    }
    T.step++; T.t = 0;
    if (T.step < TUT.steps.length && !ev.over && !ev.killed) S.run.tray = tutPiece(T.step);
    else {
      T.end = 1;
      later(ev.acts && ev.acts.length ? 1.3 : 0.6, function () {
        if (!S.tut) return;
        banner(TUT.done, S.tut.replay ? '처음 화면으로 돌아가요' : '이제 마음대로 놓아 봐요', C.hintColor, 1.4);
        if (S.tut.replay) later(1.5, function () { if (S.tut) endTutorial(false); });
        else endTutorial(false);
      });
    }
  }

  // ───── 결과 연출 ─────
  function onPlaced(ev) {
    var A = S.anim, run = S.run;
    G.audio.place();
    ev.placed.forEach(function (i) { A.place[i] = 0; });
    if (ev.lines && ev.cnt) [1, 2, 3].forEach(function (c) { if (ev.cnt[c]) A.legend[c] = C.legend.popSec; });   // 범례 칩 톡
    if (S.showHint) { S.showHint = false; store.setOnboarded(); }
    var mx = 268, my = 124, bx = 62, byy = 130;
    var tgtHp = run.hp + (ev.playerHit || 0), tgtSh = run.shield + (ev.blocked || 0);

    if (ev.lines) {
      G.audio.clear(ev.lines, ev.combo);
      ev.cleared.forEach(function (q, n) {
        A.clear.push({ i: q.i, c: q.c, t: 0 });
        var p = R.cellCenter(q.i);
        G.fx.burst(p[0], p[1], R.colorOf(q.c), 3, 110, 5);
      });
      var label = ev.lines >= 2 ? ev.lines + '줄 동시!' : '와르르!';
      G.fx.pop(180, C.boardY + 150, label, P.lantern, 26);
      if (ev.combo >= 2 || ev.lines >= 2) G.fx.pop(180, C.boardY + 186, '×' + ev.mult + (ev.combo >= 2 ? ' 콤보 ' + ev.combo : ''), P.paper, 16, 0.06);
      // 칸에서 구슬이 날아감: 빨강·회색 → 몬스터, 파랑 → 방패, 초록 → 버기
      var sample = ev.cleared.filter(function (q, n) { return n % 2 === 0 || q.c === 2 || q.c === 3; }).slice(0, 14);
      var first = { atk: true, sh: true, hl: true };
      sample.forEach(function (q, n) {
        var p = R.cellCenter(q.i), delay = n * 0.025;
        if (q.c === 2) G.fx.orb(p[0], p[1], 104, 136, P.shield, delay, function () { if (first.sh) { first.sh = false; G.audio.shield(); } });
        else if (q.c === 3) G.fx.orb(p[0], p[1], bx, byy, P.leaf, delay, function () { if (first.hl) { first.hl = false; G.audio.heal(); } });
        else G.fx.orb(p[0], p[1], mx, my, q.c === 1 ? P.fire : P.paper, delay, function () {
          if (!first.atk) return; first.atk = false;
          A.monHit = 0.25; G.audio.hit(ev.dmg >= 20);
          G.fx.shake(ev.lines >= 2 ? 1 : 0.6);
          G.fx.burst(mx, my, P.fire, 14, 160, 6);
          G.fx.pop(mx, my - 20, '-' + ev.dmg, P.fire, 28);
          if (ev.monsterBlocked) G.fx.pop(mx - 40, my + 30, '막힘 ' + ev.monsterBlocked, P.shield, 14, 0.1);
          S.tgt.mon = run.monster.hp;
        });
      });
      later(0.45, function () {
        if (ev.shield) G.fx.pop(104, 112, '+' + ev.shield + ' 방패', P.shield, 18);
        if (ev.heal) G.fx.pop(52, 104, '+' + ev.heal + ' HP', P.leaf, 18, 0.08);
        S.tgt.shield = tgtSh; S.tgt.hp = tgtHp; A.buggiHop = 0.3;
      });
    } else if (ev.comboLost) G.fx.pop(60, 62, '콤보 끝', '#aab4dd', 13);

    if (ev.acts && ev.acts.length) {
      var at = ev.lines ? 0.7 : 0.25;
      later(at, function () {
        ev.acts.forEach(function (a, n) {
          if (a.k === 'atk') {
            A.monAtk = 0.35;
            later(0.15, function () {
              S.tgt.hp = run.hp; S.tgt.shield = run.shield;
              if (ev.playerHit) { A.buggiHurt = 0.35; G.audio.hurt(); G.fx.flash(P.danger, 0.22, 0.25); G.fx.shake(1); G.fx.pop(62, 110, '-' + ev.playerHit, P.danger, 26); }
              if (ev.blocked) { G.audio.block(); G.fx.pop(110, 92, '막음 ' + ev.blocked, P.shield, 16, 0.05); }
              if (ev.reflect) G.fx.pop(268, 96, '가시 -' + ev.reflect, P.lantern, 16, 0.15);
              if (!ev.killed) S.tgt.mon = run.monster.hp;
            });
          } else if (a.k === 'junk') {
            G.audio.junk();
            G.fx.pop(268, 150, '방해 블록 ' + (ev.junk ? ev.junk.length : 0), '#c7cbe0', 16);
            (ev.junk || []).forEach(function (i, m) { A.junk[i] = -m * 0.06; });
          } else if (a.k === 'guard') G.fx.pop(240, 150, '+' + a.v + ' 막기', P.shield, 16);
        });
      });
      // 화면 그릴 때 떨어지기 전 방해 블록을 숨김
      (ev.junk || []).forEach(function (i, m) { A.junk[i] = -at - m * 0.06 - 1; });
      later(at, function () { (ev.junk || []).forEach(function (i, m) { A.junk[i] = -m * 0.06; }); });
    }
    if (ev.rescue) later(0.9, function () { banner('버카의 구제 조각!', ev.rescueMono ? '놓을 자리가 없어서 1칸 조각으로 바꿨어요' : '놓을 수 있는 조각을 넣었어요', P.yellow, 1.6); });

    // 위험 예고 소리 (다음 턴 공격)
    if (!ev.killed && !ev.over) run.monster.tracks.forEach(function (tr, ti) { var it = K.intentOf(run, ti); if (it.k === 'atk' && it.t <= 1) later(0.9, G.audio.warn); });

    if (ev.killed) onKilled(ev);
    if (ev.over) later(1.1, function () { gameOver(); });
    save();
  }

  function onKilled(ev) {
    var run = S.run;
    later(0.5, function () {
      S.anim.monDie = 0.8; S.monDead = true; G.audio.kill();
      G.fx.burst(268, 124, P.lantern, 30, 220, 6); G.fx.burst(268, 124, P.paper, 20, 180, 5);
      if (ev.stars) {
        S.coins += ev.stars; store.setCoins(S.coins); G.audio.coin();
        G.fx.pop(268, 90, '+' + ev.stars + ' 별사탕', P.lantern, 20, 0.2);
      }
      S.tgt.mon = 0;
    });
    S.lastStars = ev.stars || 0;
    S.friendJoined = !!ev.rescueFriend;
    if (ev.rescueFriend) later(0.9, function () { G.audio.rescue(); banner('노란 버기 구출!', '도움 스킬 1회 생김', P.yellow, 1.2); });
    later(ev.rescueFriend ? 2.0 : 1.4, function () {
      if (ev.win) { bumpBest(6); finish(true); }
      else { setScreen('reward'); G.audio.pick(); }
    });
  }

  function fmtTime(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  function finish(win) {
    var run = S.run, prev = run.bestBefore != null ? run.bestBefore : S.best;
    var reached = win ? 6 : run.floor;
    var newBest = reached > prev;
    bumpBest(reached);
    var left = S.best - reached;
    S.overInfo = {
      floor: run.floor, cause: run.cause || '?', time: fmtTime(run.time), stars: run.stats.stars, newBest: newBest,
      bestLine: win ? (newBest ? '첫 정복! 축하해요' : '또 정복!') : newBest ? '새 최고 기록 ' + reached + '층!' : left > 0 ? '최고 기록(' + (S.best >= 6 ? '정복' : S.best + '층') + ')까지 ' + left + '층' : '최고 기록 ' + reached + '층과 같아요'
    };
    store.clearRun();
    setScreen(win ? 'win' : 'over');
    if (win) { G.audio.win(); G.fx.burst(180, 200, P.lantern, 40, 260, 6); } else G.audio.over();
  }
  function gameOver() { finish(false); }

  // ───── 입력 ─────
  function hitButton(x, y) {
    for (var i = S.buttons.length - 1; i >= 0; i--) { var b = S.buttons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id; }
    return null;
  }
  function trayHit(x, y) {
    if (S.screen !== 'play' || !S.run || y < C.trayY || y > C.trayY + C.trayH) return -1;
    var k = Math.max(0, Math.min(2, Math.floor((x - 10) / 114)));
    return S.run.tray[k] ? k : -1;
  }
  function updateDrag(x, y) {
    var d = S.drag, sh = K.SHAPES[S.run.tray[d.ti].s];
    d.cx = x; d.cy = y - (d.touch ? C.dragLiftTouch * 0.55 + sh.ht * CELL / 2 : C.dragLiftMouse);
    var gx = Math.round((d.cx - sh.wd * CELL / 2 - C.boardX) / CELL), gy = Math.round((d.cy - sh.ht * CELL / 2 - C.boardY) / CELL);
    d.ok = K.fits(S.run.board, S.run.tray[d.ti].s, gx, gy);
    d.gx = gx; d.gy = gy;
    d.lines = d.ok ? K.previewLines(S.run.board, S.run.tray[d.ti].s, gx, gy) : null;
  }

  function onButton(id) {
    G.audio.unlock();
    if (id === 'mute' || id === 'mute2') { G.audio.toggleMute(); return; }
    if (id === 'settings') { S.settingsOpen = true; return; }
    if (id === 'closeSettings') { S.settingsOpen = false; return; }
    if (id === 'shakeToggle') { G.settings.shake = G.settings.shake === 'on' ? 'off' : 'on'; store.setShake(G.settings.shake); G.fx.shake(1); return; }
    if (id === 'hub') { G.home.press(function () { if (S.run) save(); window.location.href = C.hubUrl; }); return; }   // 회의 #14: 판 중(설정 창)이면 저장 후 이동
    if (id === 'menu') {
      // 판 도중엔 두 번 눌러야 처음 화면으로 (판은 저장됨 → 이어하기)
      if (S.screen === 'play' && S.menuArm <= 0) { S.menuArm = 2; banner('한 번 더 누르면 처음 화면', '판은 저장돼요 (이어하기)', P.paper, 1.4); return; }
      if (S.tut) S.tut = null; else save();   // 튜토리얼 판은 저장하지 않고 나감
      S.saved = store.getRun(); resetAnim(); S.run = null; setScreen('title'); return;
    }
    if (id === 'tutSkip') { if (S.tut) endTutorial(true); return; }
    if (id === 'tutorial') {   // 설정: 튜토리얼 다시 보기 (지금 판은 저장해 두고)
      S.settingsOpen = false;
      if (S.tut && !S.tut.replay) { startTutorial(false); return; }
      if (S.run) save();   // 처음 화면에서는 저장을 건드리지 않음 (S.run 없음 → save() 가 지워 버리지 않게)
      startTutorial(true); return;
    }
    if (id === 'new') { newGame(); return; }
    if (id === 'continue') { if (S.saved) startRun(S.saved); return; }
    if (id === 'retry') { newGame(); return; }
    if (id.indexOf('buy:') === 0) {
      var k = id.slice(4), u = C.upgrades[k], lv = S.upg[k];
      if (lv < u.max && S.coins >= u.cost[lv]) {
        S.coins -= u.cost[lv]; S.upg[k] = lv + 1; store.setCoins(S.coins); store.setUpgrades(S.upg); G.audio.coin();
        G.fx.pop(280, 300, 'Lv ' + (lv + 1) + '!', P.lantern, 18);
      }
      return;
    }
    if (id.indexOf('reward:') === 0) {
      var out = K.chooseReward(S.run, +id.slice(7));
      if (!out) return;
      G.audio.pick();
      resetAnim(); syncView(); bumpBest(S.run.floor);
      setScreen('play'); save();
      floorIntro();
      if (out.replaced) G.fx.pop(120, 214, K.CHARMS[out.replaced].name + ' → ' + K.CHARMS[out.got].name, P.paper, 12, 0.3);
      return;
    }
    if (id === 'skill') {
      var ev = K.useSkill(S.run);
      if (!ev) return;
      G.audio.rescue();
      ev.junkCleared.forEach(function (i) { S.anim.clear.push({ i: i, c: 4, t: 0 }); var p = R.cellCenter(i); G.fx.burst(p[0], p[1], P.yellow, 4, 120, 5); });
      G.fx.pop(180, C.boardY + 150, '노란 버기 도와줘!', P.yellow, 22);
      later(0.3, function () { S.anim.monHit = 0.25; G.audio.hit(true); G.fx.pop(268, 104, '-' + ev.dmg, P.fire, 26); S.tgt.mon = S.run.monster.hp; S.tgt.shield = S.run.shield; G.fx.shake(1); });
      if (ev.killed) onKilled(ev);
      save();
      return;
    }
    if (id.indexOf('charm:') === 0) { S.charmTip = { id: id.slice(6), t: 2 }; return; }
  }

  function onDown(e) {
    G.audio.unlock();
    var p = R.toLogical(e.clientX, e.clientY);
    S.charmTip = null;
    if (S.settingsOpen) { var b0 = hitButton(p[0], p[1]); if (b0) S.press = b0; return; }
    var ti = trayHit(p[0], p[1]);
    if (ti >= 0) {
      S.drag = { ti: ti, touch: e.pointerType !== 'mouse', age: 0, id: e.pointerId };
      updateDrag(p[0], p[1]);
      G.audio.pickUp();
      try { e.target.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
      return;
    }
    var b = hitButton(p[0], p[1]);
    if (b) S.press = b;
  }
  function onMove(e) {
    if (!S.drag || e.pointerId !== S.drag.id) return;
    var p = R.toLogical(e.clientX, e.clientY);
    updateDrag(p[0], p[1]);
  }
  function onUp(e) {
    var p = R.toLogical(e.clientX, e.clientY);
    if (S.drag && e.pointerId === S.drag.id) {
      updateDrag(p[0], p[1]);
      var d = S.drag; S.drag = null;
      var tg = tutTarget();
      if (tg && d.ok && (d.gx !== tg.x || d.gy !== tg.y)) { d.ok = false; S.tut.bad = 0.4; }   // 튜토리얼: 점선 칸에만
      if (d.ok) { var ev = K.place(S.run, d.ti, d.gx, d.gy); if (ev) { onPlaced(ev); if (S.tut) tutAfterPlace(ev); } }
      else G.audio.bad();
      return;
    }
    if (S.press) {
      var b = hitButton(p[0], p[1]);
      var id = S.press; S.press = null;
      if (b === id) onButton(id);
    }
  }
  function onCancel() { S.drag = null; S.press = null; }

  // ───── 루프 ─────
  var last = 0;
  function loop(now) {
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    S.time += dt; S.screenT += dt;
    if (S.menuArm > 0) S.menuArm -= dt;
    if (S.charmTip) { S.charmTip.t -= dt; if (S.charmTip.t <= 0) S.charmTip = null; }
    // 일시정지(설정 창이 열려 있음) 동안은 판 시간·몬스터 타이머가 흐르지 않는다
    var frozen = S.settingsOpen && (S.screen === 'play' || S.screen === 'reward');
    if (S.screen === 'play' && S.run && !document.hidden && !frozen) S.run.time += dt;
    if (!frozen) for (var i = S.timers.length - 1; i >= 0; i--) {
      var tm = S.timers[i]; tm.t -= dt;
      if (tm.t <= 0) { S.timers.splice(i, 1); try { tm.fn(); } catch (er) { if (window.console) console.error(er); } }
    }
    var A = S.anim;
    for (var j = A.clear.length - 1; j >= 0; j--) { A.clear[j].t += dt; if (A.clear[j].t > 0.32) A.clear.splice(j, 1); }
    for (var k in A.place) { A.place[k] += dt; if (A.place[k] > 0.16) delete A.place[k]; }
    for (var q in A.junk) { if (A.junk[q] < -0.5) continue; A.junk[q] += dt; if (A.junk[q] > 0.35) { delete A.junk[q]; G.fx.burst(R.cellCenter(+q)[0], R.cellCenter(+q)[1] + 14, '#c7cbe0', 3, 60, 3); } }
    ['monHit', 'monAtk', 'buggiHurt', 'buggiHop', 'monDie'].forEach(function (n) { if (A[n] > 0) A[n] = Math.max(0, A[n] - dt); });
    if (S.drag) S.drag.age += dt;
    for (var lg = 1; lg <= 3; lg++) if (A.legend[lg] > 0) A.legend[lg] = Math.max(0, A.legend[lg] - dt);
    if (S.tut && !frozen) {
      S.tut.t += dt; if (S.tut.bad > 0) S.tut.bad = Math.max(0, S.tut.bad - dt);
      var tr = S.tut.trail; if (tr) { tr.t += dt; if (tr.t > TUT.trailSec + 0.5) S.tut.trail = null; }
    }
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    if (S.run && S.tgt) {
      var f = Math.min(1, dt * 8);
      S.view.hp += (S.tgt.hp - S.view.hp) * f; S.view.shield += (S.tgt.shield - S.view.shield) * f; S.view.mon += (S.tgt.mon - S.view.mon) * Math.min(1, dt * 5);
    }
    G.fx.update(dt);
    R.frame(S);
    if (G.debug) G.debug.frames++;
    requestAnimationFrame(loop);
  }

  function boot() {
    var cv = document.getElementById('game');
    G.sprites.init();
    R = G.render; R.init(cv);
    window.addEventListener('resize', R.resize);
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); onDown(e); });
    cv.addEventListener('pointermove', function (e) { e.preventDefault(); onMove(e); });
    cv.addEventListener('pointerup', function (e) { e.preventDefault(); onUp(e); });
    cv.addEventListener('pointercancel', onCancel);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // 탭 숨김·창 blur → 자동 일시정지(설정 창) + 저장 (규약 4)
    function autoPause() {
      S.drag = null; S.press = null;
      if (S.screen === 'play' || S.screen === 'reward') S.settingsOpen = true;
      save();
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) autoPause(); });
    window.addEventListener('blur', autoPause);
    window.addEventListener('pagehide', save);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') S.settingsOpen = !S.settingsOpen;
      if (e.key === 'm' || e.key === 'M') G.audio.toggleMute();
    });
    requestAnimationFrame(loop);
  }

  // 테스트 훅 (봇 플레이·?bot 확인용): file://·localhost·127.0.0.1 에서만 (03-buggi-dig 와 같은 규칙).
  // 운영 주소(Pages)에서는 ?bot 이 붙어도 만들지 않는다 → window.G.debug === undefined
  var host = (window.location && window.location.hostname) || '';
  var DEV = window.location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1';
  if (DEV) G.debug = {
    frames: 0,
    S: S,
    newGame: newGame,
    press: onButton,
    startTutorial: startTutorial,
    /** 놓기 (봇 플레이용): 화면 입력과 같은 경로로 처리 */
    place: function (ti, gx, gy) { var ev = K.place(S.run, ti, gx, gy); if (ev) onPlaced(ev); return ev; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

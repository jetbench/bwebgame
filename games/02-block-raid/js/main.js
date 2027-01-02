/* 화면 단계, 입력(드래그), 결과 연출, 저장, 루프, G.debug */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette, K = G.core, R, N = C.size, CELL = C.cell;
  var store = G.storage;

  G.settings = { shake: store.getShake(), reduce: false };
  try { G.settings.reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { /* 무시 */ }   // (v0.5) 움직임 줄이기: 번쩍임·비네트 약하게

  var S = G.S = {
    screen: 'title', screenT: 0, time: 0,
    run: null, saved: store.getRun(),
    coins: store.getCoins(), upg: store.getUpgrades(), best: store.getBest(),
    stages: store.getStages(), sel: 0, hardMode: false, ruleCard: null, clearInfo: null, lastPlaced: [],
    drag: null, press: null, buttons: [],
    view: { hp: 0, shield: 0, mon: 0 },
    anim: { clear: [], place: {}, junk: {}, slide: {}, pulse: {}, rowFlash: null, monHit: 0, monAtk: 0, buggiHurt: 0, buggiHop: 0, monDie: 0, monFlash: 0, reso: 0, legend: [0, 0, 0, 0] },
    hitstop: 0, omen: null, confirm: null, hitLog: null,   // (v0.5) 히트스톱(연출만 멈춤) · 보스 전조 · 게임 안 확인 창 · 명중 표시 시각 기록
    timers: [], banner: null, settingsOpen: false, showHint: false,
    overInfo: null, lastStars: 0, friendJoined: false, monDead: false, charmTip: null, menuArm: 0,
    tut: null,   // 튜토리얼 { step 0~2, replay, t(단계 시간), trail, bad, end } (v0.2)
    dailyCard: null, cardView: null, dailyInfo: null   // (v0.5.1) 오늘의 던전 안내 창 · 결과 카드 보기 {t, canvas} · 끝난 판 결과
  };
  var TUT = C.tutorial;
  // (v0.5.1 스프린트 #22) 손맛은 공용 ../../shared/feel.js (BuggiFeel). 수치는 그대로 config.hitFx (번쩍임 80ms · 히트스톱 50/90ms).
  //  S.hitstop · S.anim.monFlash 는 예전 이름 그대로 읽고 쓸 수 있게 feel 값에 잇는다 (검사·그리기 코드가 그대로 씀).
  //  공용 파일을 못 읽으면 같은 동작의 작은 대체물.
  var F = G.feel = window.BuggiFeel ? window.BuggiFeel.create({ stopMax: C.hitFx.stopCrit, reduce: G.settings.reduce }) : {
    stopT: 0, flashT: 0, hitstop: function (s) { F.stopT = Math.max(F.stopT, s); return F.stopT; }, flash: function (s) { F.flashT = s; },
    step: function (r) { var d = r; if (F.stopT > 0) { F.stopT = Math.max(0, F.stopT - r); d = 0; } if (F.flashT > 0) F.flashT = Math.max(0, F.flashT - r); return d; }
  };
  Object.defineProperty(S, 'hitstop', { get: function () { return F.stopT; }, set: function (v) { F.stopT = +v || 0; }, enumerable: true });
  Object.defineProperty(S.anim, 'monFlash', { get: function () { return F.flashT; }, set: function (v) { F.flashT = +v || 0; }, enumerable: true });

  function later(t, fn) { S.timers.push({ t: t, fn: fn }); }
  function banner(textStr, sub, color, dur) { S.banner = { text: textStr, sub: sub, color: color, t: dur || 1.3, max: dur || 1.3 }; }
  function syncView() { var r = S.run; S.view.hp = r.hp; S.view.shield = r.shield; S.view.mon = r.monster.hp; S.tgt = { hp: r.hp, shield: r.shield, mon: r.monster.hp }; }
  function resetAnim() {
    S.anim.clear = []; S.anim.place = {}; S.anim.junk = {}; S.anim.slide = {}; S.anim.pulse = {}; S.anim.rowFlash = null; S.lastPlaced = []; S.ruleCard = null; S.anim.legend = [0, 0, 0, 0]; S.anim.monHit = S.anim.monAtk = S.anim.buggiHurt = S.anim.buggiHop = S.anim.monDie = S.anim.monFlash = S.anim.reso = 0;
    S.hitstop = 0; S.omen = null;
    S.timers = []; S.monDead = false; S.drag = null; G.fx.clear();
  }
  function setScreen(s) { S.screen = s; S.screenT = 0; }
  function save() {
    if (S.tut) return;   // 튜토리얼 판은 저장 안 함 (끝나면 일반 판으로 이어짐)
    if (S.run && (S.run.phase === 'play' || S.run.phase === 'reward')) store.setRun(S.run);
    else if (S.run) store.clearRun();   // 처음 화면(S.run 없음)에서 떠날 때 이어하기 저장을 지우지 않음 (v0.2 고침)
  }
  /** 최고 기록 = 전체 층 번호 ((스테이지-1)×5 + 층). 옛 6 = 1스테이지 정복 = 2스테이지 1층과 같은 값. 하드는 안 셈 */
  function bumpBest(n) { if (n > S.best) { S.best = n; store.setBest(n); } }
  function globalFloor(run) { return (run.stage - 1) * K.FLOORS + run.floor; }
  function bumpRun(run) { if (!run.hard && !run.daily) bumpBest(globalFloor(run)); }   // (v0.5.1) 오늘의 던전은 스테이지 진행·최고 기록에 안 셈
  function clearedCount() { var n = 0; while (n < S.stages.st.length && S.stages.st[n] > 0) n++; return n; }
  function isOpen(k) { return k === 1 || S.stages.st[k - 2] > 0; }
  var BOSS_SUB = { dragon: '방해 블록을 마구 떨어뜨려요', frostbear: '블록을 얼리고, 화나면 눈보라!', lavatoad: '용암을 뱉고, 화나면 분화!', octo: '방울을 뿜고, 화나면 소용돌이!', hawk: '칸을 잠그고, 화나면 폭풍!', king: '세 번 모습이 바뀌어요!' };

  function floorIntro() {
    var def = K.monsterDef(S.run), sd = K.stageDef(S.run), st = S.run.stage;
    var sub = def.boss ? '보스! ' + (BOSS_SUB[def.id] || '') : def.mid ? '중간 보스' : S.run.floor === 1 && st > 1 ? sd.rules[0][1] : '예고 말풍선을 보고 대비!';
    if (def.boss && !S.tut) {
      // (v0.5) 보스 입장 전 1.5초 전조: 음악 끊고 심장박동 2번 + 가장자리 붉은 비네트 (흔들림 없음). 그 뒤 이름 띠
      S.omen = { t: 0, dur: C.omen.sec, beats: 0 }; S.banner = null;
      later(C.omen.sec, function () { if (!S.run) return; banner(sd.name + ' ' + S.run.floor + '층 · ' + def.name, sub, '#ffb3ba', 1.6); G.audio.boss(); });
    } else banner(sd.name + ' ' + S.run.floor + '층 · ' + def.name, sub, def.boss ? '#ffb3ba' : P.paper, 1.6);
    // 스테이지 첫 층: 새 규칙 카드 (처음 한 번 — 1스테이지는 튜토리얼이 대신)
    if (S.run.floor === 1 && st > 1 && !S.stages.seen[st - 1] && !S.tut) { S.ruleCard = { stage: st, t: 0 }; S.banner = null; }
  }
  function closeRuleCard() {
    if (!S.ruleCard) return;
    S.stages.seen[S.ruleCard.stage - 1] = true; store.setStages(S.stages);
    S.ruleCard = null; G.audio.pick();
    var sd = K.stageDef(S.run);
    banner(sd.name + ' 1층 · ' + K.monsterDef(S.run).name, sd.rules[0][1], P.paper, 1.4);
  }

  function startRun(run) {
    resetAnim();
    S.run = run;
    S.saved = null;
    if (run.stats.turns === 0 && run.floor === 1) run.bestBefore = S.best;
    syncView();
    bumpRun(run);
    S.curStage = run.stage;
    G.audio.music(run.stage);
    S.showHint = false;   // v0.2: 손 힌트 대신 3수 튜토리얼 (startTutorial)
    setScreen(run.phase === 'reward' ? 'reward' : 'play');
    S.friendJoined = false; S.lastStars = 0;
    if (S.screen === 'play') floorIntro();
    save();
  }
  /** 새 판 (stage 없으면 마지막으로 한 스테이지, 처음이면 1). 튜토리얼을 안 봤으면 튜토리얼부터 */
  function newGame(stage, hard) {
    if (!store.isTutDone()) return startTutorial(false);
    S.tut = null;
    stage = stage || S.curStage || 1;
    if (!isOpen(stage)) stage = 1;
    startRun(K.newRun({ hpLevel: S.upg.hp, slotLevel: S.upg.slot, stage: stage, hard: !!hard, unlocked: K.unlockedCharms(clearedCount()) }));
  }
  /** (v0.5) 이어하던 판이 있으면 새 판 전에 게임 안 확인 창 (브라우저 confirm 안 씀) */
  function confirmNew(fn) {
    if (S.saved && !S.run) { S.confirm = { fn: fn, t: 0, stage: S.saved.stage || 1, floor: S.saved.floor }; G.audio.pick(); return; }
    fn();
  }
  function goMap(sel) { resetAnim(); S.run = null; S.tut = null; S.saved = store.getRun(); S.sel = sel || 0; G.audio.music(0); setScreen('map'); }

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
    if (replay) { S.tut = null; resetAnim(); S.run = null; S.saved = store.getRun(); G.audio.music(0); setScreen('title'); return; }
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
      // (v0.5) 타격감: 판정·숫자는 같은 프레임에 (예전엔 빛 구슬이 닿는 0.38초 뒤). 빛 궤적은 그대로 날아감
      var crit = ev.lines >= 2 || ev.combo >= 5 || ev.dmg >= 20;
      if (ev.dmg > 0 || ev.monsterBlocked) {
        F.flash(C.hitFx.flashSec); A.monHit = 0.25;
        F.hitstop(crit ? C.hitFx.stopCrit : C.hitFx.stop);
        G.audio.hit(crit);
        G.fx.shake(ev.lines >= 2 ? 1 : 0.6);
        G.fx.burst(mx, my, P.fire, 14, 160, 6);
        G.fx.pop(mx, my - 20, '-' + ev.dmg, crit ? P.lantern : P.fire, crit ? 32 : 28);
        if (ev.monsterBlocked) G.fx.pop(mx - 40, my + 30, '막힘 ' + ev.monsterBlocked, P.shield, 14);
        S.tgt.mon = run.monster.hp;
        S.hitLog = { at: performance.now(), frame: G.debug ? G.debug.frames : 0, dmg: ev.dmg, crit: crit, stop: S.hitstop };
      }
      if (ev.combo >= 3) G.fx.pop(300, C.boardY - 8, '콤보 ' + ev.combo + '!', ev.combo >= 8 ? P.lantern : P.paper, 14 + Math.min(8, ev.combo));
      if (ev.combo === C.hitFx.perfect) {   // 8콤보 퍼펙트: 소리 + 스테이지 강조색 파티클 12개
        var acc = K.stageDef(run).theme.accent;
        G.audio.perfect();
        G.fx.burst(180, C.boardY + 160, acc, 12, 220, 7);
        G.fx.pop(180, C.boardY + 116, '퍼펙트!', acc, 30, 0.05);
      }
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
        else G.fx.orb(p[0], p[1], mx, my, q.c === 1 ? P.fire : P.paper, delay);   // 빛 궤적만 (판정은 위에서 즉시)
      });
      if (ev.shield) G.fx.pop(104, 112, '+' + ev.shield + ' 방패', P.shield, 18);
      if (ev.heal) G.fx.pop(52, 104, '+' + ev.heal + ' HP', P.leaf, 18, 0.04);
      S.tgt.shield = tgtSh; S.tgt.hp = tgtHp;
      if (ev.shield || ev.heal) A.buggiHop = 0.3;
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
    stageFx(ev);
    if (ev.rescue) later(0.9, function () { banner('버카의 구제 조각!', ev.rescueMono ? '놓을 자리가 없어서 1칸 조각으로 바꿨어요' : '놓을 수 있는 조각을 넣었어요', P.yellow, 1.6); });

    // 위험 예고 소리 (다음 턴 공격)
    if (!ev.killed && !ev.over) run.monster.tracks.forEach(function (tr, ti) { var it = K.intentOf(run, ti); if (it.k === 'atk' && it.t <= 1) later(0.9, G.audio.warn); });

    if (ev.killed) onKilled(ev);
    if (ev.over) later(1.1, function () { gameOver(); });
    save();
  }

  /** (v0.4) 스테이지 규칙 연출: 얼음·폭탄·방울·열쇠·용암·물결·바람·보스 단계 */
  function stageFx(ev) {
    var A = S.anim, run = S.run;
    S.lastPlaced = ev.placed ? ev.placed.slice() : [];
    (ev.cracked || []).forEach(function (i, n) { A.pulse[i] = { t: 0, c: '#d8f4ff' }; if (n < 6) { var p = R.cellCenter(i); G.fx.burst(p[0], p[1], '#d8f4ff', 4, 120, 4); } });
    if (ev.cracked && ev.cracked.length) { G.audio.crack(); G.fx.pop(180, C.boardY + 120, '쩍! 얼음 ' + ev.cracked.length, '#bfe8ff', 16, 0.1); }
    (ev.bombs || []).forEach(function (i, n) {
      var p = R.cellCenter(i);
      later(n * 0.08, function () { G.audio.bomb(); G.fx.burst(p[0], p[1], '#ffb547', 22, 240, 7); G.fx.burst(p[0], p[1], '#ff6b4a', 14, 180, 6); G.fx.flash('#fff2c4', 0.2, 0.18); G.fx.shake(1); G.fx.pop(p[0], p[1] - 10, '펑!', '#ffb547', 24); });
    });
    if (ev.cnt && ev.cnt[K.BUBBLE]) { G.audio.bubble(); G.fx.pop(180, C.boardY + 222, '방울 ' + ev.cnt[K.BUBBLE] + '개 터짐!', '#7fe3ff', 16, 0.15); }
    if (ev.cnt && ev.cnt[K.LAVA]) G.fx.pop(180, C.boardY + 100, '용암 식힘 +' + ev.cnt[K.LAVA], '#ff9b3d', 15, 0.1);
    (ev.opened || []).forEach(function (i) { A.pulse[i] = { t: 0, c: '#ffd84a' }; var p = R.cellCenter(i); G.fx.burst(p[0], p[1], '#ffd84a', 10, 160, 5); });
    if (ev.opened && ev.opened.length) { G.audio.key(); G.fx.pop(180, C.boardY + 60, '찰칵! 잠금 ' + ev.opened.length + '개 열림', '#ffd84a', 16, 0.2); }
    if (ev.cascade) later(0.35, function () { G.fx.pop(180, C.boardY + 250, '연쇄 ×' + ev.cascade + '!', '#fff2b0', 22); G.audio.clear(2, (run.combo || 1) + ev.cascade); });
    var at = ev.lines ? 0.7 : 0.25;
    later(at, function () {
      (ev.frozen || []).forEach(function (i, n) { A.pulse[i] = { t: -n * 0.04, c: '#bfe8ff' }; });
      if (ev.frozen && ev.frozen.length) { G.audio.freeze(); G.fx.pop(268, 150, '꽁꽁 ' + ev.frozen.length, '#bfe8ff', 16); }
      if (ev.lava && ev.lava.length) { G.audio.lava(); ev.lava.forEach(function (i) { A.pulse[i] = { t: 0, c: '#ff9b3d' }; var p = R.cellCenter(i); G.fx.burst(p[0], p[1], '#ff6b2a', 6, 90, 4); }); }
      if (ev.bubbleNew && ev.bubbleNew.length) { G.audio.bubble(); ev.bubbleNew.forEach(function (i, n) { A.pulse[i] = { t: -n * 0.05, c: '#7fe3ff' }; }); G.fx.pop(268, 150, '방울 ' + ev.bubbleNew.length, '#7fe3ff', 16); }
      if (ev.locks && ev.locks.length) { G.audio.lock(); ev.locks.forEach(function (i) { A.pulse[i] = { t: 0, c: '#c7cbe0' }; }); G.fx.pop(268, 150, '칸 잠금 ' + ev.locks.length, '#c7cbe0', 16); }
    });
    var et = at + 0.35;
    if (ev.wave != null) later(et, function () {
      G.audio.wave(); A.rowFlash = { y: ev.wave, t: 0 };
      for (var x = 0; x < N; x++) A.slide[ev.wave * N + x] = { dx: x === 0 ? 0 : -1, dy: 0, t: 0, fade: x === 0 };
      G.fx.pop(180, C.boardY + ev.wave * CELL + 20, '철썩!', '#7fe3ff', 18);
    });
    if (ev.windDir != null) later(et, function () {
      G.audio.wind();
      var d = [[0, 1], [1, 0], [0, -1], [-1, 0]][ev.windDir];
      (ev.fall || []).forEach(function (m) { A.slide[m[1]] = { dx: -d[0], dy: -d[1], t: 0 }; });
      G.fx.pop(180, C.boardY + 150, '휘잉~ ' + ['아래로', '오른쪽으로', '위로', '왼쪽으로'][ev.windDir], '#fff2b0', 18);
    });
    if (ev.phase) later(at + 0.2, function () {
      G.audio.phase(); G.fx.shake(1); G.fx.flash(P.danger, 0.25, 0.35); A.monHit = 0.4;
      banner('보스가 화났다! (' + ev.phase.n + '단계)', ev.phase.msg, '#ffb3ba', 1.8);
    });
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
      if (ev.win && run.daily) finish(true);   // (v0.5.1) 오늘의 던전 정복: 스테이지 진행은 안 건드리고 데일리 결과 화면
      else if (ev.win) stageClear(ev);
      else { setScreen('reward'); G.audio.pick(); }
    });
  }

  function fmtTime(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  function finish(win) {
    var run = S.run, prev = run.bestBefore != null ? run.bestBefore : S.best;
    var reached = globalFloor(run);
    var newBest = !run.hard && reached > prev;
    bumpRun(run);
    var sd = K.stageDef(run), bestInStage = Math.max(0, Math.min(K.FLOORS, S.best - (run.stage - 1) * K.FLOORS));
    var cleared = S.stages.st[run.stage - 1] > 0;
    S.overInfo = {
      floor: run.floor, stage: run.stage, cause: run.cause || '?', time: fmtTime(run.time), stars: run.stats.stars, newBest: newBest,
      bestLine: run.hard ? '하드 모드 ' + sd.name + ' ' + run.floor + '층까지' : newBest ? '새 최고 기록 ' + sd.name + ' ' + run.floor + '층!' : cleared ? sd.name + '은 이미 깼어요 · 별 ' + S.stages.st[run.stage - 1] + '개' : bestInStage > run.floor ? '이 스테이지 최고(' + bestInStage + '층)까지 ' + (bestInStage - run.floor) + '층' : '최고 기록 ' + run.floor + '층과 같아요'
    };
    store.clearRun();
    S.dailyInfo = run.daily ? dailyDone(run, win) : null;
    setScreen(win ? 'win' : 'over');
    if (win) { G.audio.win(); G.fx.burst(180, 200, P.lantern, 40, 260, 6); } else G.audio.over();
  }
  function gameOver() { finish(false); }

  /** (v0.4) 스테이지 클리어: 별 1~3 (클리어 · HP 절반 · 도전 과제), 첫 클리어 보상, 다음 스테이지·부적·하드 모드 열림 */
  function stageClear(ev) {
    var run = S.run, st = run.stage, i = st - 1, stars = ev.stageStars || K.stageStars(run);
    var n = stars.filter(Boolean).length, prevStars = S.stages.st[i], before = clearedCount();
    var info = { stage: st, stars: stars, n: n, prev: prevStars, time: fmtTime(run.time), turns: run.stats.turns, hard: run.hard, t: 0,
      chal: K.challengeProgress(run), bonus: 0, charm: null, allClear: false, firstHard: false, got: run.stats.stars };
    if (run.hard) { info.firstHard = !S.stages.hard[i]; S.stages.hard[i] = true; }
    else {
      if (prevStars === 0) { info.bonus = C.firstClearBonus[i] || 0; info.charm = C.charmUnlock[i]; }
      S.stages.st[i] = Math.max(prevStars, n);
    }
    if (info.bonus) { S.coins += info.bonus; store.setCoins(S.coins); }
    store.setStages(S.stages);
    info.allClear = before < K.STAGE_N && clearedCount() >= K.STAGE_N;
    if (!run.hard) bumpBest(st * K.FLOORS + 1);   // 다음 스테이지 1층에 닿은 것으로 (6스테이지 = 31 = 모두 정복)
    S.clearInfo = info;
    store.clearRun();
    G.audio.stageClear(); G.fx.burst(180, 200, P.lantern, 40, 260, 6);
    for (var k = 0; k < 3; k++) if (stars[k]) (function (k) { later(0.5 + k * 0.35, function () { G.audio.star(k); G.fx.burst(112 + k * 68, 210, P.lantern, 16, 180, 5); }); })(k);
    setScreen('clear');
  }


  // ───── (v0.5.1) 오늘의 던전 ─────
  /** 안내 창: 오늘 스테이지 · 공식/연습 · 저장 불가 경고 */
  function openDaily() {
    var date = G.daily.today(), def = G.daily.def(date), rec = store.getDaily(date);
    var cont = S.saved && S.saved.daily && S.saved.daily.date === date ? S.saved : null;
    S.dailyCard = { t: 0, date: date, def: def, rec: rec, cont: cont, official: !rec.tries || (cont && cont.daily.official), noSave: !store.canSave() };
    G.audio.pick();
  }
  function startDaily() {
    var date = G.daily.today(), def = G.daily.def(date), rec = store.getDaily(date);
    var official = rec.tries === 0;   // 그날 첫 판만 공식 기록, 그 뒤는 연습
    S.tut = null; S.dailyCard = null;
    startRun(K.newRun({ stage: def.stage, daily: { date: date, seed: def.seed, hp: def.hp, official: official }, unlocked: K.unlockedCharms(def.stage - 1) }));   // 강화 없음 = 모두 같은 조건
    // (v0.5.2) 판을 먼저 저장(startRun → 이어하기 저장)한 다음 시도 수 증가 — 저장 전 tries++ 면 그 사이 새로고침 때 공식 판이 판 없이 소모됨
    rec = store.getDaily(date); rec.tries++; store.setDaily(rec);
    banner('오늘의 던전 · ' + C.stages[def.stage - 1].name, official ? '첫 판 = 공식 기록!' : '연습 판 (공식 기록은 첫 판)', official ? P.lantern : P.paper, 1.8);
  }
  /** 판이 끝남 (또는 공식 판을 버리고 새로 시작 = quit) → 기록. 돌려주는 값 = 결과 화면·공유 글·카드용 */
  function dailyDone(run, win, quit) {
    var d = run.daily, reso = K.resoList(run);
    var stars = win ? K.stageStars(run).filter(Boolean).length : 0;
    var info = { date: d.date, stage: run.stage, floor: run.floor, win: !!win, reso: reso.slice(), charms: run.charms.slice(), stars: stars, combo: run.stats.maxCombo | 0, time: Math.round(run.time), official: !!d.official, quit: !!quit };
    var stored = store.dailyDate();
    if (stored && stored > d.date) return info;   // 어제 판을 오늘 끝냄: 오늘 기록은 건드리지 않음
    var rec = store.getDaily(d.date);
    if (d.official && !rec.done) { rec.done = true; rec.off = { stage: info.stage, floor: info.floor, win: info.win, reso: info.reso, charms: info.charms, stars: info.stars, combo: info.combo, time: info.time, quit: info.quit }; rec.tries = Math.max(1, rec.tries); }
    else if (!d.official) { var pb = rec.prac; if (!pb || (win && !pb.win) || (!pb.win && info.floor > (pb.floor | 0))) rec.prac = { floor: info.floor, win: info.win }; }
    info.saved = store.setDaily(rec);
    info.rec = rec;
    return info;
  }
  /** 공유 글 복사 (3줄, 스포일러 없음). 공식 기록이 있으면 그것을 */
  function shareInfo() {
    var inf = S.dailyInfo; if (!inf) return null;
    if (!inf.official && inf.rec && inf.rec.off) { var o = inf.rec.off; return { date: inf.date, stage: o.stage, floor: o.floor, win: o.win, reso: o.reso || [], charms: o.charms || [], stars: o.stars | 0, combo: o.combo | 0, official: true, quit: o.quit }; }
    return inf;
  }
  function copyShare() {
    var inf = shareInfo(); if (!inf) return;
    G.share.copy(G.share.text(inf), function (ok) { if (G.debug) G.debug.lastCopy = ok; banner(ok ? '공유 글을 복사했어요' : '복사가 안 돼요', ok ? '붙여 넣어 자랑해요' : '길게 눌러 직접 복사해 주세요', ok ? P.lantern : '#ff9aa3', 1.4); G.audio.pick(); });
  }
  function showCard() {
    var inf = shareInfo(); if (!inf) return;
    var cv = G.share.card(inf);
    if (!cv) { banner('카드를 못 만들었어요', '', '#ff9aa3', 1.2); return; }
    S.cardView = { t: 0, canvas: cv, info: inf }; G.audio.coin();
  }
  function saveCard() {
    if (!S.cardView) return;
    G.share.saveCard(S.cardView.canvas, S.cardView.info, function (how) { if (G.debug) G.debug.lastCard = how; banner(how === 'shared' ? '카드를 보냈어요' : how === 'saved' ? '카드를 저장했어요' : how === 'cancel' ? '' : '저장이 안 돼요', '', P.lantern, 1.2); });
  }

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
      S.saved = store.getRun(); resetAnim(); S.run = null; G.audio.music(0); setScreen('title'); return;
    }
    if (id === 'tutSkip') { if (S.tut) endTutorial(true); return; }
    if (id === 'tutorial') {   // 설정: 튜토리얼 다시 보기 (지금 판은 저장해 두고)
      S.settingsOpen = false;
      if (S.tut && !S.tut.replay) { startTutorial(false); return; }
      if (S.run) save();   // 처음 화면에서는 저장을 건드리지 않음 (S.run 없음 → save() 가 지워 버리지 않게)
      startTutorial(true); return;
    }
    if (id === 'new') { if (clearedCount() > 0 && store.isTutDone()) { goMap(); return; } confirmNew(function () { newGame(1); }); return; }
    if (id === 'confirmYes') { var cf = S.confirm; S.confirm = null; if (cf) { if (S.saved && S.saved.daily) dailyDone(S.saved, false, true); store.clearRun(); S.saved = null; cf.fn(); } return; }
    if (id === 'confirmNo') { S.confirm = null; G.audio.pick(); return; }
    if (id === 'continue') { if (S.saved) startRun(S.saved); return; }
    if (id === 'retry') { newGame(S.run ? S.run.stage : S.curStage, S.run ? S.run.hard : false); return; }
    if (id === 'map') { if (S.run && S.screen === 'play') save(); goMap(S.run ? S.run.stage : 0); return; }
    if (id === 'title') { resetAnim(); S.run = null; S.saved = store.getRun(); G.audio.music(0); setScreen('title'); return; }
    if (id.indexOf('stage:') === 0) { var sk = +id.slice(6); if (isOpen(sk)) { S.sel = S.sel === sk ? 0 : sk; G.audio.pick(); } else G.audio.bad(); return; }
    if (id === 'go') { if (S.sel && isOpen(S.sel)) { var gs = S.sel, gh = S.hardMode; confirmNew(function () { newGame(gs, gh); }); } return; }
    if (id === 'hardToggle') { if (clearedCount() >= K.STAGE_N) { S.hardMode = !S.hardMode; G.audio.pick(); } return; }
    if (id === 'nextStage') { var nx = S.clearInfo ? S.clearInfo.stage + 1 : 1; if (nx <= K.STAGE_N && isOpen(nx)) newGame(nx, S.clearInfo && S.clearInfo.hard); else goMap(); return; }
    if (id === 'ruleOk') { closeRuleCard(); return; }
    if (id === 'daily') { openDaily(); return; }
    if (id === 'dailyGo') { S.dailyCard = null; if (S.saved && S.saved.daily && S.saved.daily.date === G.daily.today()) { startRun(S.saved); return; } confirmNew(startDaily); return; }
    if (id === 'dailyClose') { S.dailyCard = null; G.audio.pick(); return; }
    if (id === 'dailyAgain') { confirmNew(startDaily); return; }
    if (id === 'dailyCopy') { copyShare(); return; }
    if (id === 'dailyCardShow') { showCard(); return; }
    if (id === 'cardSave') { saveCard(); return; }
    if (id === 'cardClose') { S.cardView = null; G.audio.pick(); return; }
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
      resetAnim(); syncView(); bumpRun(S.run);
      setScreen('play'); save();
      floorIntro();
      if (out.replaced) G.fx.pop(120, 214, K.CHARMS[out.replaced].name + ' → ' + K.CHARMS[out.got].name, P.paper, 12, 0.3);
      if (out.pick === 'heal') { G.audio.heal(); G.fx.pop(62, 110, '+' + out.heal + ' HP', P.leaf, 24); G.fx.burst(62, 140, P.leaf, 16, 140, 5); }
      if (out.resoNew) {   // (v0.5) 공명! 0.5초 연출 + 소리 (금색 테두리는 부적 줄에 계속)
        S.anim.reso = C.reso.fxSec; G.audio.reso();
        G.fx.burst(60, 211, '#ffd84a', 18, 180, 5);
        G.fx.pop(180, 236, '공명! 효과 +' + Math.round(C.reso.bonus * 100) + '%', '#ffd84a', 24);
      }
      return;
    }
    if (id === 'skill') {
      var ev = K.useSkill(S.run);
      if (!ev) return;
      G.audio.rescue();
      ev.junkCleared.forEach(function (i) { S.anim.clear.push({ i: i, c: 4, t: 0 }); var p = R.cellCenter(i); G.fx.burst(p[0], p[1], P.yellow, 4, 120, 5); });
      G.fx.pop(180, C.boardY + 150, '노란 버기 도와줘!', P.yellow, 22);
      // (v0.5) 명중은 즉시 (예전 0.3초 뒤)
      S.anim.monHit = 0.25; F.flash(C.hitFx.flashSec); F.hitstop(C.hitFx.stopCrit);
      G.audio.hit(true); G.fx.pop(268, 104, '-' + ev.dmg, P.fire, 30); S.tgt.mon = S.run.monster.hp; S.tgt.shield = S.run.shield; G.fx.shake(1);
      S.hitLog = { at: performance.now(), frame: G.debug ? G.debug.frames : 0, dmg: ev.dmg, crit: true, stop: S.hitstop };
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
    if (S.ruleCard) { S.press = 'ruleOk'; return; }   // 규칙 카드: 아무 데나 눌러 닫기
    if (S.confirm) { var bc = hitButton(p[0], p[1]); if (bc === 'confirmYes' || bc === 'confirmNo') S.press = bc; return; }   // 확인 창: 두 버튼만
    if (S.cardView || S.dailyCard) { var bd = hitButton(p[0], p[1]); if (bd) S.press = bd; return; }   // (v0.5.1) 결과 카드·오늘의 던전 창: 그 창 버튼만
    var ti = S.omen ? -1 : trayHit(p[0], p[1]);   // (v0.5.1) 보스 전조 1.5초 동안은 조각을 못 집음 (버튼은 됨)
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
      if (S.omen) d.ok = false;   // (v0.5.1) 전조 중에는 놓기 잠금
      if (d.ok) { var ev = K.place(S.run, d.ti, d.gx, d.gy); if (ev) { onPlaced(ev); if (S.tut) tutAfterPlace(ev); } }
      else G.audio.bad();
      return;
    }
    if (S.press) {
      var b = hitButton(p[0], p[1]);
      var id = S.press; S.press = null;
      if (b === id || (id === 'ruleOk' && S.ruleCard && S.ruleCard.t > 0.35)) onButton(id);
    }
  }
  function onCancel() { S.drag = null; S.press = null; }

  // ───── 루프 ─────
  var last = 0;
  function loop(now) {
    var rdt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    // (v0.5) 히트스톱: 연출(파티클·애니메이션·몬스터 흔들림)만 잠깐 멈춤. 입력·판 시간·타이머는 그대로 (턴제)
    var dt = F.step(rdt);   // 공용 feel: 히트스톱 중 0, 번쩍임은 실제 시간으로 줄어듦
    if (S.anim.reso > 0) S.anim.reso = Math.max(0, S.anim.reso - rdt);
    if (S.confirm) S.confirm.t += rdt;
    if (S.cardView) S.cardView.t += rdt;
    if (S.dailyCard) S.dailyCard.t += rdt;
    // 일시정지(설정 창이 열려 있음) 동안은 판 시간·몬스터 타이머가 흐르지 않는다
    var frozen = (S.settingsOpen && (S.screen === 'play' || S.screen === 'reward'));
    if (S.omen && !frozen && !document.hidden) {   // (v0.5.1) 일시정지·탭 숨김 중엔 전조·심장박동도 멈춤 (전조 뒤 이름 띠 타이머와 같이)
      var om = S.omen; om.t += rdt;
      if (om.beats < C.omen.beats.length && om.t >= C.omen.beats[om.beats]) { om.beats++; G.audio.heartbeat(); }
      if (om.t >= om.dur) S.omen = null;
    }
    S.time += dt; S.screenT += rdt;
    if (S.menuArm > 0) S.menuArm -= rdt;
    if (S.charmTip) { S.charmTip.t -= rdt; if (S.charmTip.t <= 0) S.charmTip = null; }
    if (S.screen === 'play' && S.run && !document.hidden && !frozen && !S.ruleCard) S.run.time += rdt;
    if (!frozen && !(S.omen && document.hidden)) for (var i = S.timers.length - 1; i >= 0; i--) {
      var tm = S.timers[i]; tm.t -= rdt;
      if (tm.t <= 0) { S.timers.splice(i, 1); try { tm.fn(); } catch (er) { if (window.console) console.error(er); } }
    }
    var A = S.anim;
    for (var j = A.clear.length - 1; j >= 0; j--) { A.clear[j].t += dt; if (A.clear[j].t > 0.32) A.clear.splice(j, 1); }
    for (var k in A.place) { A.place[k] += dt; if (A.place[k] > 0.16) delete A.place[k]; }
    for (var sl in A.slide) { A.slide[sl].t += dt; if (A.slide[sl].t > 0.3) delete A.slide[sl]; }
    for (var pu in A.pulse) { A.pulse[pu].t += dt; if (A.pulse[pu].t > 0.5) delete A.pulse[pu]; }
    if (A.rowFlash) { A.rowFlash.t += dt; if (A.rowFlash.t > 0.6) A.rowFlash = null; }
    if (S.ruleCard) S.ruleCard.t += dt;
    if (S.clearInfo) S.clearInfo.t += dt;
    G.audio.musicPause(frozen || document.hidden || !!S.ruleCard || !!S.omen);
    for (var q in A.junk) { if (A.junk[q] < -0.5) continue; A.junk[q] += dt; if (A.junk[q] > 0.35) { delete A.junk[q]; G.fx.burst(R.cellCenter(+q)[0], R.cellCenter(+q)[1] + 14, '#c7cbe0', 3, 60, 3); } }
    ['monHit', 'monAtk', 'buggiHurt', 'buggiHop', 'monDie'].forEach(function (n) { if (A[n] > 0) A[n] = Math.max(0, A[n] - dt); });
    if (S.drag) S.drag.age += dt;
    for (var lg = 1; lg <= 3; lg++) if (A.legend[lg] > 0) A.legend[lg] = Math.max(0, A.legend[lg] - dt);
    if (S.tut && !frozen) {
      S.tut.t += rdt; if (S.tut.bad > 0) S.tut.bad = Math.max(0, S.tut.bad - rdt);
      var tr = S.tut.trail; if (tr) { tr.t += rdt; if (tr.t > TUT.trailSec + 0.5) S.tut.trail = null; }
    }
    if (S.banner) { S.banner.t -= rdt; if (S.banner.t <= 0) S.banner = null; }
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
      if (e.key === 'Escape' && S.confirm) { S.confirm = null; return; }
      if (e.key === 'Escape' && (S.cardView || S.dailyCard)) { S.cardView = null; S.dailyCard = null; return; }
      if (e.key === 'Escape') { if (S.ruleCard && !S.settingsOpen) { closeRuleCard(); return; } S.settingsOpen = !S.settingsOpen; }
      if ((e.key === 'Enter' || e.key === ' ') && S.ruleCard && !S.settingsOpen) closeRuleCard();
      if (e.key === 'm' || e.key === 'M') G.audio.toggleMute();
    });
    // (v0.5.1) 허브 「오늘의 버기」 띠에서 #daily 로 오면 오늘의 던전 안내 창 (새로 고침 반복을 막으려 해시는 지움)
    if (/^#daily$/.test(window.location.hash || '')) {
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* 무시 */ }
      openDaily();
    }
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
    goMap: goMap,
    /** 스크린샷·검사용: stage 의 floor 층 시작 (튜토리얼 건너뜀) */
    jump: function (stage, floor, hard) { store.setTutDone(); S.tut = null; startRun(K.newRun({ hpLevel: S.upg.hp, slotLevel: S.upg.slot, stage: stage || 1, hard: !!hard, unlocked: K.unlockedCharms(clearedCount()) })); if (floor > 1) { K.jump(S.run, floor); resetAnim(); syncView(); setScreen('play'); floorIntro(); } return S.run; },
    daily: { open: openDaily, start: startDaily, text: function () { return G.share.text(S.dailyInfo); }, card: function () { return G.share.card(S.dailyInfo); }, done: function (run, win, quit) { return dailyDone(run || S.run, win, quit); }, finish: function (win) { finish(!!win); return S.dailyInfo; } },
    stageClear: function () { var ev = { win: true, stageStars: K.stageStars(S.run) }; stageClear(ev); return S.clearInfo; },
    /** 놓기 (봇 플레이용): 화면 입력과 같은 경로로 처리 */
    place: function (ti, gx, gy) { if (S.omen) return null; var ev = K.place(S.run, ti, gx, gy); if (ev) onPlaced(ev); return ev; }   // (v0.5.1) 전조 중 잠금은 화면 입력과 같음
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

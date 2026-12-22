/* 메인: 게임 단계, 입력 처리, 고정 스텝 루프, 일시정지, 재시작, 메타(코인·영구 강화·최고 기록).
 * 루프 골격(고정 스텝, dt 상한, 탭 전환 일시정지)은 먹실 홉 main.js 에서 재사용. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;
  var R = G.render;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  var mainListeners = 0;

  var game = {
    phase: 'play',          // 'play' | 'levelup' | 'over' | 'clear'
    paused: false,
    world: null,
    clock: 0,
    best: G.storage.getBest(),
    bankCoins: G.storage.getCoins(),
    perm: G.storage.getUpgrades(),
    newBest: false, lastTime: 0, lastScore: 0, prevBest: 0, runCoins: 0,
    overClock: 0,
    cards: [], cardT: 0,
    dragging: false, dragX: 0,
    onboardStart: G.storage.isOnboarded() ? -1 : 0,
    buyFlash: { magazine: 0, damage: 0 },
    restarts: 0,
    homeArmT: 0,
    energyT: 0, energyResult: null,  // 에너지 2택
    endRes: null, giftT: 0,          // 판 결과 (실패 보상 선물)
    touch: false, runOpts: null
  };
  G.game = game;

  function reset() {
    G.fx.reset();
    game.runOpts = G.meta.startRun(game.touch ? C.touchLift : 0);
    game.world = G.world.newWorld(R.view.viewH, game.perm, game.runOpts);
    game.endRes = null;
    var gift = game.runOpts.gift;
    if (gift) { // 선물 들고 시작
      var g = game.runOpts, msg = [];
      if (g.item) msg.push(g.item === 'heart' ? '하트 +1' : g.item === 'magnet' ? '자석' : G.world.CARDS[g.item.slice(6)].names[0] + ' 시작');
      if (g.rerolls) msg.push('🍀 재뽑기 ' + g.rerolls);
      if (g.cheer) msg.push('응원 버프');
      if (g.revenge) msg.push('복수대 합류');
      G.fx.popup(C.worldWidth / 2, R.view.viewH * 0.45, '선물: ' + msg.join(' · '), C.palette.accent, 15);
    }
    game.phase = 'play';
    game.newBest = false;
    game.overClock = 0;
    game.cards = [];
    game.dragging = G.input.isHolding();
    game.dragX = game.world.player.x;
  }

  function restart() {
    game.restarts++;
    reset();
    game.dragging = false; // 재시작 탭이 곧바로 드래그가 되지 않게 (다음 누름부터)
  }

  /* ───────── 입력 ───────── */
  function onDown(p) {
    G.audio.unlock();
    if (game.paused) { game.paused = false; game.dragging = false; return; }
    if (R.inRect(p, R.ui.mute())) { G.audio.toggleMute(); return; }
    if (R.inRect(p, R.ui.home())) { goHome(); return; }
    var H = R.view.viewH;
    if ((game.phase === 'play' || game.phase === 'levelup' || game.phase === 'energy') && R.inRect(p, R.ui.pause())) { pause(); return; }
    if (game.phase === 'play') {
      game.dragging = true; game.dragX = p.x;
      G.world.setAimToward(game.world, p.x, p.y);
    } else if (game.phase === 'levelup') {
      if (game.cardT < C.cardPickDelay) return;
      var rects = R.ui.cards(H);
      for (var i = 0; i < rects.length; i++) if (R.inRect(p, rects[i])) { pickCard(i); return; }
      if (game.world.rerolls > 0 && R.inRect(p, R.ui.reroll(H))) { // 🍀 럭키 재뽑기
        game.world.rerolls--; game.cards = G.world.rollCards(game.world); game.cardT = C.cardPickDelay; G.audio.pick(false); return;
      }
    } else if (game.phase === 'energy') {
      if (game.energyT < C.cardPickDelay || game.energyResult) return;
      var er = R.ui.energy(H);
      if (R.inRect(p, er[0])) pickEnergy('spear'); else if (R.inRect(p, er[1])) pickEnergy('shield');
    } else if (game.phase === 'over' || game.phase === 'clear') {
      if (game.overClock < C.restartDelay) return;
      var res = game.endRes;
      if (game.phase === 'over' && res && res.gifts) { // 선물 3택1 (상자가 열린 뒤)
        if (game.overClock < 1.2) return;
        var gr = R.ui.gifts(H);
        for (var gi = 0; gi < gr.length; gi++) if (R.inRect(p, gr[gi])) { G.meta.chooseGift(res, gi); G.audio.pick(false); return; }
      }
      if (game.phase === 'clear') {
        var ar = R.ui.stageArrows(H);
        if (R.inRect(p, ar[0])) { G.meta.select(G.meta.selected() - 1); G.audio.pick(false); return; }
        if (R.inRect(p, ar[1])) { G.meta.select(G.meta.selected() + 1); G.audio.pick(false); return; }
        var ups = R.ui.upgrades(H);
        for (var k in ups) if (R.inRect(p, ups[k])) { buy(k); return; }
      }
      if (R.inRect(p, R.ui.restart(H)) || game.phase === 'clear') restart();
    }
  }

  function onMove(p, hover) {
    if (game.paused || game.phase !== 'play') return;
    var w = game.world;
    var fdx = p.x - game.dragX;
    if (!hover && game.dragging) {
      w.player.x = clampX(w.player.x + fdx * C.moveDragGain);
      game.dragX = p.x;
    }
    if (!hover || !game.dragging) {
      // 손가락이 버기보다 충분히 위: 그쪽 조준. 엄지 영역(버기 근처/아래)에서 드래그: 민 방향으로 조준이 돈다
      if (!G.world.setAimToward(w, p.x, p.y) && !hover && game.dragging) G.world.steerAim(w, fdx);
    }
  }

  /** 터치 기기: 버기를 40 위에 그려 엄지에 가리지 않게 (판 도중에도 바로 적용) */
  function setTouch(on) {
    game.touch = on;
    if (game.world) G.world.setLift(game.world, on ? C.touchLift : 0);
  }

  function clampX(x) { var m = C.worldWidth / C.cols * 0.45; return Math.max(m, Math.min(C.worldWidth - m, x)); }

  function processInput(dt) {
    var q = G.input.drain();
    for (var i = 0; i < q.length; i++) {
      var e = q[i];
      if (e.type === 'key') { onKey(); continue; }
      var p = R.toWorld(e.x, e.y);
      if (e.type === 'down') {
        if (e.pt === 'touch' && !game.touch) setTouch(true);
        onDown(p);
      }
      else if (e.type === 'move') onMove(p, false);
      else if (e.type === 'hover') onMove(p, true);
      else if (e.type === 'up') game.dragging = false;
    }
    if (!G.input.isHolding()) game.dragging = false;
    var k = G.input.keys;
    if (game.phase === 'play' && !game.paused && (k.left || k.right)) {
      var w = game.world;
      w.player.x = clampX(w.player.x + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * C.keyMoveSpeed * dt);
    }
  }

  function onKey() {
    G.audio.unlock();
    if (game.paused) { game.paused = false; return; }
    if ((game.phase === 'over' || game.phase === 'clear') && game.overClock >= C.restartDelay) restart();
    else if (game.phase === 'levelup' && game.cardT >= C.cardPickDelay) pickCard(0);
  }

  /** 게임 모음(허브)으로. 판 도중(플레이·카드)에는 실수 방지로 2초 안에 두 번 눌러야 나간다 */
  function goHome() {
    var midRun = game.phase === 'play' || game.phase === 'levelup';
    if (midRun && game.homeArmT <= 0) { game.homeArmT = 2; game.dragging = false; G.audio.warn(); return; }
    try { window.location.href = C.hubUrl; } catch (e) { /* 무시 */ }
  }

  /* ───────── 에너지 2택 ───────── */
  function openEnergy() {
    game.phase = 'energy';
    game.energyT = 0; game.energyResult = null;
    game.dragging = false;
    G.audio.levelUp();
  }
  function pickEnergy(kind) {
    var w = game.world;
    var r = kind === 'spear' ? G.combat.pickSpear(w) : G.combat.pickShield(w);
    w.pendingEnergy = Math.max(0, w.pendingEnergy - 1);
    game.energyResult = { kind: kind, text: r.text, t: 0 };
    G.audio.pick(r.evolve);
    if (r.evolve) { G.fx.slow(C.evolveSlow, C.evolveSlowTime); G.fx.flash('#ffffff', 0.35); }
  }

  /* ───────── 카드 ───────── */
  function openCards() {
    game.phase = 'levelup';
    game.cards = G.world.rollCards(game.world);
    game.cardT = 0;
    game.dragging = false;
    G.audio.levelUp();
  }

  function pickCard(i) {
    var w = game.world, c = game.cards[i];
    if (!c) return;
    var evolved = G.world.applyCard(w, c);
    w.pendingLevels = Math.max(0, w.pendingLevels - 1);
    G.audio.pick(evolved);
    var px = w.player.x, py = w.feetY - C.buggiHeight;
    if (evolved) {
      // 진화 순간: 0.5초 슬로모 + 흰 플래시 + 이름 팝업
      G.fx.slow(C.evolveSlow, C.evolveSlowTime);
      G.fx.flash('#ffffff', 0.35);
      G.fx.confetti(px, py, 40);
      G.fx.shake(C.shakeRow, C.shakeRowTime);
      G.fx.popup(C.worldWidth / 2, R.view.viewH * 0.42, (c.type === 'fusion' ? '합성! ' : '진화! ') + c.name, C.holo, 28);
    } else {
      G.fx.sparks(px, py, C.palette.xp, 16);
      G.fx.popup(px, py - 10, c.name + '!', C.palette.ink, 16);
    }
    game.phase = 'play';
    if (w.pendingLevels > 0) openCards();
  }

  /* ───────── 메타 ───────── */
  function buy(key) {
    var def = C.upgrades[key], lv = game.perm[key];
    if (lv >= def.max) return;
    var cost = def.costs[lv];
    if (game.bankCoins < cost) { G.audio.warn(); return; }
    game.bankCoins -= cost;
    game.perm[key] = lv + 1;
    G.storage.setCoins(game.bankCoins);
    G.storage.setUpgrades(game.perm);
    game.buyFlash[key] = 0.25;
    G.audio.pick(true);
  }

  function finish(cleared) {
    var w = game.world;
    game.phase = cleared ? 'clear' : 'over';
    game.overClock = 0;
    game.dragging = false;
    game.lastTime = Math.floor(w.t);
    game.lastScore = Math.floor(w.score);
    game.runCoins = Math.floor(w.coinsRun);
    game.bankCoins += game.runCoins;
    G.storage.setCoins(game.bankCoins);
    // 최고 기록 = 점수 (파괴 + 클리어 보너스 + 남은 시간 보너스). 게임오버/클리어 같은 기준
    game.prevBest = game.best;
    if (game.lastScore > game.best) { game.best = game.lastScore; game.newBest = true; G.storage.setBest(game.best); }
    game.endRes = G.meta.endRun(w, cleared);
    if (!cleared && game.endRes.gifts) G.audio.musicBox();
    if (!cleared && !game.endRes.gifts) {
      G.audio.over();
      G.fx.shake(C.shakeRow, C.shakeRowTime);
      G.fx.flash(C.palette.warn, 0.25);
    }
  }

  /* ───────── 고정 스텝 ───────── */
  function step(dt) {
    processInput(dt);
    if (game.paused) return;
    game.clock += dt;
    if (game.homeArmT > 0) game.homeArmT -= dt;
    G.fx.updateReal(dt);
    if (game.buyFlash.magazine > 0) game.buyFlash.magazine -= dt;
    if (game.buyFlash.damage > 0) game.buyFlash.damage -= dt;
    if (game.onboardStart >= 0 && game.phase === 'play' && game.clock - game.onboardStart > C.onboardTime) {
      game.onboardStart = -1;
      G.storage.setOnboarded();
    }

    if (game.phase === 'play') {
      if (G.fx.hitStop > 0) { G.fx.hitStop -= dt; return; } // 히트스톱: 세계만 멈춤
      var w = game.world;
      var wdt = dt * G.fx.timeScale();                      // 슬로모 (진화·보스 격파)
      G.world.step(w, wdt, R.view.viewH);
      G.fx.update(wdt);
      if (w.cleared) finish(true);
      else if (w.over) finish(false);
      else if (w.pendingLevels > 0) openCards();
      else if (w.pendingEnergy > 0) openEnergy();
    } else if (game.phase === 'levelup') {
      game.cardT += dt;
    } else if (game.phase === 'energy') {
      game.energyT += dt;
      if (game.energyResult) { game.energyResult.t += dt; if (game.energyResult.t > 0.7) { game.phase = 'play'; game.energyResult = null; } }
    } else {
      game.overClock += dt;
      G.fx.update(dt);
    }
  }

  /* ───────── 루프 ───────── */
  var last = 0, acc = 0;
  var fps = { frames: 0, t: 0, value: 0 };

  function frame(now) {
    window.requestAnimationFrame(frame);
    R.resize(canvas); // 크기/DPR 변화 감지 (회전, 확대, 모니터 이동 포함)
    if (!last) last = now;
    var dt = (now - last) / 1000;
    last = now;
    if (!(dt >= 0)) dt = 0;
    if (dt > C.maxFrameDt) dt = C.maxFrameDt; // 시간 점프 방지

    fps.frames++; fps.t += dt;
    if (fps.t >= 1) { fps.value = fps.frames / fps.t; fps.frames = 0; fps.t = 0; }

    if (game.paused) { processInput(0); acc = 0; }
    else {
      acc += dt;
      var n = 0;
      while (acc >= C.fixedDt && n < C.maxStepsPerFrame) { step(C.fixedDt); acc -= C.fixedDt; n++; }
      if (n >= C.maxStepsPerFrame) acc = 0;
    }
    R.draw(ctx, game);
  }

  function pause() {
    if (game.paused) return;
    if (game.phase !== 'play' && game.phase !== 'levelup' && game.phase !== 'energy') return;
    game.paused = true;
    game.dragging = false;
    G.input.clear();
  }

  function onVisibility() {
    if (document.hidden) {
      pause();
      G.input.releaseAll();
      G.input.clear();
    }
    last = 0; // 복귀 첫 프레임의 dt = 0 → 시간 점프 없음
    acc = 0;
  }

  function addMain(target, type, fn) { target.addEventListener(type, fn); mainListeners++; }

  function boot() {
    G.sprites.init();
    G.input.init(canvas);
    addMain(document, 'visibilitychange', onVisibility);
    addMain(window, 'pagehide', function () { pause(); });
    addMain(window, 'resize', function () { R.resize(canvas); });
    addMain(window, 'orientationchange', function () { R.resize(canvas); });
    R.resize(canvas);
    try { if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) game.touch = true; } catch (e) { /* 무시 */ }
    reset();
    try { canvas.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
    window.requestAnimationFrame(frame);
  }

  // 테스트/디버그용 (게임 로직은 이것에 의존하지 않음)
  G.debug = {
    listeners: function () { return G.input.listenerCount() + mainListeners; },
    fps: function () { return Math.round(fps.value); },
    pause: pause,
    pickEnergy: pickEnergy,
    step: function (n) { for (var i = 0; i < (n || 1); i++) step(C.fixedDt); },
    restart: restart,
    pick: pickCard,
    down: onDown, move: onMove,
    finish: finish,
    game: game
  };

  boot();
})();

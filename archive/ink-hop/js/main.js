/* 메인: 게임 상태, 고정 시간 단위 루프, 일시정지, 재시작. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  var mainListeners = 0;

  var game = {
    phase: 'play',          // 'play' | 'over'
    paused: false,
    world: null,
    particles: [],
    best: G.storage.getBest(),
    newBest: false,
    lastScore: 0,
    clock: 0,               // 표현용 시간 (일시정지 중엔 멈춤)
    overClock: 0,
    ignoreUntilUp: false,   // 재시작/재개 탭이 곧바로 실을 걸지 않게
    showOnboarding: !G.storage.isOnboarded(),
    trailTimer: 0,
    restarts: 0
  };
  G.game = game;

  function reset() {
    game.world = G.physics.newWorld();
    game.particles.length = 0;
    game.phase = 'play';
    game.newBest = false;
    game.lastScore = 0;
    game.overClock = 0;
    game.trailTimer = 0;
  }

  function restart() {
    game.restarts++;
    reset();
    game.ignoreUntilUp = G.input.isHolding();
  }

  /* ───────── 파티클 (먹 방울) ───────── */
  function spawn(x, y, vx, vy, r, life, color, alpha) {
    var ps = game.particles;
    if (ps.length >= C.maxParticles) ps.shift();
    ps.push({ x: x, y: y, vx: vx, vy: vy, r: r, life: life, max: life, color: color, alpha: alpha });
  }
  function splash(x, y, n, speed, color, rmax) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, 1.5 + Math.random() * rmax, 0.35 + Math.random() * 0.35, color, 0.8);
    }
  }
  function updateParticles(dt) {
    var ps = game.particles, keep = 0;
    for (var i = 0; i < ps.length; i++) {
      var q = ps[i];
      q.life -= dt;
      if (q.life <= 0) continue;
      q.vy -= C.gravity * 0.35 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      ps[keep++] = q;
    }
    ps.length = keep;
  }

  function handleWorldEvents() {
    var ev = game.world.events;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.type === 'attach') splash(e.x, e.y, 6, 120, C.palette.seal, 2);
      else if (e.type === 'release') splash(e.x, e.y, 5, 90, C.palette.ink, 2.5);
      else if (e.type === 'wall') splash(e.x, e.y, 3, 60, C.palette.inkLight, 2);
    }
    ev.length = 0;
  }

  /* ───────── 입력 처리 ───────── */
  function onDown() {
    if (game.paused) { game.paused = false; game.ignoreUntilUp = true; return; }
    if (game.phase === 'over') {
      if (game.overClock >= C.restartDelay) restart();
      game.ignoreUntilUp = true;
      return;
    }
    if (game.ignoreUntilUp) return;
    if (game.showOnboarding) { game.showOnboarding = false; G.storage.setOnboarded(); }
    G.physics.tryAttach(game.world);
  }

  function onUp() {
    if (game.ignoreUntilUp) { game.ignoreUntilUp = false; return; }
    if (game.phase === 'play' && !game.paused) G.physics.release(game.world);
  }

  function processInput() {
    var q = G.input.drain();
    for (var i = 0; i < q.length; i++) {
      if (q[i] === 'down') onDown(); else onUp();
    }
    // 레벨 동기화: 놓쳤던 이벤트가 있어도 상태가 어긋나지 않게
    if (game.phase !== 'play' || game.paused || game.ignoreUntilUp) return;
    var w = game.world;
    if (G.input.isHolding()) { if (!w.rope) G.physics.tryAttach(w); }
    else if (w.rope) G.physics.release(w);
  }

  /* ───────── 고정 스텝 ───────── */
  function step(dt) {
    processInput();
    if (game.paused) return;
    game.clock += dt;
    updateParticles(dt);

    if (game.phase === 'over') { game.overClock += dt; return; }

    var w = game.world;
    G.physics.step(w, dt, G.render.view.viewH);
    handleWorldEvents();

    // 날아갈 때 먹 꼬리
    var p = w.player;
    if (!w.rope && !p.onGround && Math.hypot(p.vx, p.vy) > 500) {
      game.trailTimer -= dt;
      if (game.trailTimer <= 0) {
        game.trailTimer = 0.035;
        spawn(p.x - p.vx * 0.02, p.y - p.vy * 0.02, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 2 + Math.random() * 3, 0.4, C.palette.ink, 0.45);
      }
    }

    if (G.physics.isDead(w)) gameOver();
  }

  function gameOver() {
    var w = game.world;
    game.phase = 'over';
    game.overClock = 0;
    game.lastScore = G.physics.heightMeters(w);
    w.rope = null;
    splash(w.player.x, w.camY + 10, 14, 260, C.palette.ink, 4);
    if (game.lastScore > game.best) {
      game.best = game.lastScore;
      game.newBest = true;
      G.storage.setBest(game.best);
    }
    game.ignoreUntilUp = G.input.isHolding();
  }

  /* ───────── 루프 ───────── */
  var last = 0, acc = 0, rafId = 0;
  var fps = { frames: 0, t: 0, value: 0 };

  function frame(now) {
    rafId = window.requestAnimationFrame(frame);
    G.render.resize(canvas); // 크기/DPR 변화 감지 (회전, 확대, 모니터 이동 포함)
    if (!last) last = now;
    var dt = (now - last) / 1000;
    last = now;
    if (!(dt >= 0)) dt = 0;
    if (dt > C.maxFrameDt) dt = C.maxFrameDt; // 시간 점프 방지

    fps.frames++; fps.t += dt;
    if (fps.t >= 1) { fps.value = fps.frames / fps.t; fps.frames = 0; fps.t = 0; }

    if (game.paused) { processInput(); acc = 0; }
    else {
      acc += dt;
      var n = 0;
      while (acc >= C.fixedDt && n < 24) { step(C.fixedDt); acc -= C.fixedDt; n++; }
      if (n >= 24) acc = 0;
    }
    G.render.draw(ctx, game);
  }

  function pause() {
    if (game.phase !== 'play' || game.paused) return;
    game.paused = true;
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
    G.input.init(canvas);
    addMain(document, 'visibilitychange', onVisibility);
    addMain(window, 'pagehide', function () { pause(); });
    addMain(window, 'resize', function () { G.render.resize(canvas); });
    addMain(window, 'orientationchange', function () { G.render.resize(canvas); });
    G.render.resize(canvas);
    reset();
    try { canvas.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
    rafId = window.requestAnimationFrame(frame);
  }

  // 테스트/디버그용 (게임 로직은 이것에 의존하지 않음)
  G.debug = {
    listeners: function () { return G.input.listenerCount() + mainListeners; },
    fps: function () { return Math.round(fps.value); },
    pause: pause,
    step: function (n) { for (var i = 0; i < (n || 1); i++) step(C.fixedDt); },
    restart: restart
  };

  boot();
})();

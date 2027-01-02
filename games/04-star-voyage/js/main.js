/* 캔버스 루프·입력·장면 그리기·흔들림. */
(function () {
  'use strict';
  var SV = window.SV;
  var cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  var W = 0, H = 0, DPR = 1;

  /* 흔들림: 켜기/끄기만, 상한 2px, 9Hz 사인 + 지수 감쇠 */
  SV.fx = {
    on: SV.store.getShake(), amp: 0, ph: 0,
    shake: function (a) { if (!this.on) return; this.amp = Math.min(2, Math.max(this.amp, a || 1.5)); }
  };

  /* 게임 시계: 일시정지 동안 멈춘다. 사건·동면·스캔·탐험·미니게임 타이머는 setTimeout 대신 이것을 쓴다 */
  SV.paused = false; SV.clock = 0;
  var timers = [];
  /** sec 초(게임 시계) 뒤 fn 한 번. 돌려받은 함수를 부르면 취소 */
  SV.after = function (sec, fn) { var tm = { at: SV.clock + sec, fn: fn, every: 0 }; timers.push(tm); return function () { tm.dead = true; }; };
  /** sec 초마다 fn (fn 이 true 를 돌려주거나 취소하면 멈춤) */
  SV.every = function (sec, fn) { var tm = { at: SV.clock + sec, fn: fn, every: sec }; timers.push(tm); return function () { tm.dead = true; }; };
  function runTimers() {
    for (var i = 0; i < timers.length; i++) {
      var tm = timers[i];
      if (tm.dead || SV.clock < tm.at) continue;
      var stop = false;
      try { stop = tm.fn() === true; } catch (e) { if (window.console) console.error(e); stop = true; }
      if (tm.every && !stop && !tm.dead) tm.at += tm.every; else tm.dead = true;
    }
    timers = timers.filter(function (x) { return !x.dead; });
  }

  /* 자동 일시정지 (탭 숨김·창 blur): 입력·게임 시계를 멈추고 덮개를 띄운다. 첫 화면(타이틀)은 멈출 것이 없어 그대로 */
  var $pause = null;
  SV.pause = function () {
    held = {}; sync(); inp.pointer = false;
    if (SV.paused || !SV.scene || SV.scene.kind === 'title') return;
    SV.paused = true;
    if (SV.audio) SV.audio.suspend();
    $pause = document.createElement('div');
    $pause.className = 'pausewrap';
    $pause.setAttribute('role', 'dialog'); $pause.setAttribute('aria-label', '일시정지');
    $pause.innerHTML = '<div class="modal glass" style="max-width:320px;text-align:center"><h2>⏸ 일시정지</h2><p class="sub">다른 창을 보는 동안 항해·사건·탐험 시간이 멈춰 있었어요.</p>' +
      '<button class="btn pri" id="pzGo" style="justify-content:center"><span class="bd" style="flex:none">계속하기</span></button>' +
      '<button class="glh wide" id="pzHub"><img src="../../shared/home.svg" alt="" width="40" height="40">게임랜드로</button></div>';
    document.body.appendChild($pause);
    $pause.querySelector('#pzGo').addEventListener('click', SV.resumeGame);
    $pause.querySelector('#pzHub').addEventListener('click', function (e) { if (SV.pressHub) SV.pressHub(e); else location.href = '../../index.html'; });
  };
  SV.resumeGame = function () {
    if (!SV.paused) return;
    SV.paused = false; if ($pause) { $pause.remove(); $pause = null; }
    if (SV.audio && !document.hidden) SV.audio.resume();
    last = performance.now();
  };
  document.addEventListener('visibilitychange', function () { if (document.hidden) SV.pause(); });

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  }
  window.addEventListener('resize', resize);
  resize();

  /* 입력 */
  var inp = { left: false, right: false, up: false, action: false, back: false, tap: false, pointer: false, px: 0, py: 0, key: 0 };
  var held = {};
  function sync() {
    inp.left = !!(held.ArrowLeft || held.KeyA || held.btnleft);
    inp.right = !!(held.ArrowRight || held.KeyD || held.btnright);
    inp.up = !!(held.ArrowUp || held.KeyW || held.Space || held.btnup);
  }
  window.addEventListener('keydown', function (e) {
    var k = e.code;
    if (SV.paused) { if (!e.repeat && (k === 'Enter' || k === 'Space' || k === 'Escape')) SV.resumeGame(); e.preventDefault(); return; }
    if (k === 'KeyM' && !e.repeat && SV.scene.kind !== 'explore' && SV.scene.kind !== 'mini') { if (SV.audio) { SV.audio.toggleMute(); SV.ui.toast(SV.audio.isMuted() ? '🔇 소리 끔' : '🔊 소리 켬', 1200); } e.preventDefault(); return; }
    if (SV.uiKey && !e.repeat && SV.uiKey(e.key)) { e.preventDefault(); return; }
    held[k] = true; sync();
    if (k === 'Space' && !e.repeat) inp.action = true;
    if ((k === 'Escape' || k === 'KeyR') && SV.scene.kind === 'explore') inp.back = true;
    if (/^Digit[1-6]$/.test(k)) inp.key = +k.slice(5);
    if (k === 'Space' || k.indexOf('Arrow') === 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { held[e.code] = false; sync(); });
  window.addEventListener('blur', function () { held = {}; sync(); SV.pause(); });
  cv.addEventListener('pointerdown', function (e) { inp.tap = true; inp.pointer = true; inp.px = e.clientX; inp.py = e.clientY; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ } });
  cv.addEventListener('pointermove', function (e) { if (inp.pointer) { inp.px = e.clientX; inp.py = e.clientY; } });
  cv.addEventListener('pointerup', function () { inp.pointer = false; });
  cv.addEventListener('pointercancel', function () { inp.pointer = false; });
  // 탐험 버튼 (누르고 있기)
  document.querySelectorAll('#ctl button').forEach(function (b) {
    var name = 'btn' + b.getAttribute('data-in');
    function down(e) { e.preventDefault(); if (name === 'btnback') { inp.back = true; return; } held[name] = true; b.classList.add('hold'); if (name === 'btnup') inp.action = true; sync(); }
    function up(e) { e.preventDefault(); held[name] = false; b.classList.remove('hold'); sync(); }
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  /* 장면 그리기 */
  function drawScene(t, dt) {
    var sc = SV.scene, S = SV.S;
    if (sc.kind === 'explore') { SV.explore.draw(ctx, W, H, t); return; }
    if (sc.kind === 'mini') { SV.mini.draw(ctx, W, H, t); return; }
    var au = S ? SV.Sim.curAU(S) : 1, far = Math.min(1, Math.log(au) / Math.log(120));
    var cx = W / 2, cy = H * 0.42;
    if (sc.kind === 'title') {
      SV.art.space(ctx, W, H, t, t * 6, 0.25);
      var R = Math.min(W, H) * 0.5;
      SV.art.sun(ctx, W * 0.86, H * 0.12, 0.9);
      SV.art.body(ctx, 'earth', W * 0.18, H * 0.72, R * 0.42, t);
      SV.art.body(ctx, 'saturn', W * 0.86, H * 0.5, R * 0.14, t);
      SV.art.body(ctx, 'mars', W * 0.62, H * 0.27, R * 0.06, t);
      SV.art.ship(ctx, W * 0.52 + Math.sin(t * 0.7) * 10, H * 0.44 + Math.sin(t * 1.1) * 6, Math.min(1.3, W / 330), t, {});
      return;
    }
    if (sc.kind === 'launch') {   // (v0.3) 발사 카운트다운: 큰 지구 위 우주선이 떨며 힘을 모음
      SV.art.space(ctx, W, H, t, t * 3, 0);
      SV.art.sun(ctx, W * 0.1, H * 0.16, 1);
      SV.art.body(ctx, 'earth', W * 0.5, H * 1.08, Math.max(W, H) * 0.55, t);
      var lk = Math.min(1, (performance.now() / 1000 - sc.t0) / 1.26);
      SV.art.ship(ctx, cx + Math.sin(t * 40) * lk * 1.2, H * 0.44, Math.min(1.1, W / 360), t, { thrust: 0.2 + lk * 0.8, rot: -0.2 });
      return;
    }
    SV.art.space(ctx, W, H, t, (sc.kind === 'travel' || sc.kind === 'sleep') ? t * 30 : t * 3, far);
    if (sc.kind === 'orbit' || sc.kind === 'over' || sc.kind === 'end') {
      var st = SV.STOPS[S ? S.stop : 0];
      SV.art.sun(ctx, W * 0.1, H * 0.16, st.au);
      var R2 = Math.min(W * 0.42, H * 0.2);
      if (st.id === 'helio') { SV.art.body(ctx, 'helio', W * 0.2, cy, H * 0.6, t); }
      else {
        var main = st.bodies[0];
        SV.art.body(ctx, main, cx + W * 0.08, cy + 8, main === 'moon' || main === 'ceres' || main === 'pluto' ? R2 * 0.8 : R2, t);
        if (st.bodies[1]) SV.art.body(ctx, st.bodies[1], cx - W * 0.3, cy - R2 * 0.75, R2 * 0.22, t);
        if (st.id === 'moon') SV.art.body(ctx, 'earth', W * 0.86, H * 0.2, R2 * 0.22, t);
      }
      // 궤도를 도는 우주선
      var a = t * 0.35, ox = cx + W * 0.08 + Math.cos(a) * R2 * 1.45, oy = cy + 8 + Math.sin(a) * R2 * 0.42;
      var behind = Math.sin(a) < 0;
      if (!behind || st.id === 'helio') SV.art.ship(ctx, ox, oy, 0.42, t, { thrust: 0.05, rot: Math.cos(a) > 0 ? 0.3 : -0.3 });
      else { ctx.globalAlpha = 0.45; SV.art.ship(ctx, ox, oy, 0.32, t, { thrust: 0.05 }); ctx.globalAlpha = 1; }
      if (S && SV.Sim.has(S, 'nutri')) SV.art.nutri(ctx, W * 0.12, H * 0.5, 0.8, t);
      if (S && SV.Sim.has(S, 'muri')) SV.art.muri(ctx, W * 0.88, H * 0.52, 0.8, t);
    } else if (sc.kind === 'travel' || sc.kind === 'sleep') {
      var speed = sc.kind === 'sleep' ? 1800 : (sc.boost && t - sc.boost < 0.9 ? 1400 : 380);
      // (v0.3) 동면 점프: 별빛이 늘어났다가(가운데서 가장 길게) 줄어듦
      var stretch = sc.kind === 'sleep' && sc.warp !== undefined ? 1 + 7 * Math.sin(Math.PI * Math.min(1, sc.warp)) : 1;
      SV.art.streaks(ctx, W, H, t, speed * (stretch > 1 ? 1.6 : 1), stretch);
      var to = S && S.travel ? SV.STOPS[S.travel.to] : SV.STOPS[S ? S.stop : 1];
      if (to && to.bodies && S && S.travel) { // 목적지가 앞에 조금씩 커짐
        var pr = S.travel.prog;
        SV.art.body(ctx, to.bodies[0], W * 0.88, H * 0.3, 10 + pr * Math.min(W, H) * 0.12, t);
      }
      SV.art.sun(ctx, W * 0.06, H * 0.12, au);
      SV.art.ship(ctx, cx - 10 + Math.sin(t * 1.3) * 4, cy + Math.sin(t * 0.9) * 5, Math.min(1.1, W / 360), t, { sleep: sc.kind === 'sleep', thrust: sc.kind === 'sleep' ? 0.8 : 0.4 });
      if (S && SV.Sim.has(S, 'nutri')) SV.art.nutri(ctx, cx + 70, cy + 52 + Math.sin(t) * 3, 0.55, t);
      if (S && SV.Sim.has(S, 'muri')) SV.art.muri(ctx, cx - 80, cy + 50, 0.6, t);
      if (sc.kind === 'sleep') { ctx.fillStyle = 'rgba(120,140,255,0.08)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '900 22px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText('z z Z', cx + 30 + Math.sin(t * 2) * 4, cy - 50 - (t * 10 % 12)); }
    }
  }

  var last = performance.now();
  function frame(nowMs) {
    var dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
    var t = nowMs / 1000;
    var sc = SV.scene;
    if (SV.audio) SV.audio.mood(sc.kind === 'sleep' ? 'sleep' : 'normal');
    if (!SV.paused) {
      SV.clock += dt;
      runTimers();
      sc = SV.scene;
      if (sc.kind === 'explore') SV.explore.update(dt, inp);
      if (sc.kind === 'mini') SV.mini.update(dt, inp, W, H);
    }
    inp.tap = false; inp.action = false; inp.back = false; inp.key = 0;

    var fx = SV.fx; fx.ph += dt * 9 * Math.PI * 2; fx.amp *= Math.exp(-dt / 0.12); if (fx.amp < 0.05) fx.amp = 0;
    var sx = fx.amp ? Math.sin(fx.ph) * fx.amp : 0, sy = fx.amp ? Math.cos(fx.ph * 0.8) * fx.amp * 0.6 : 0;
    ctx.setTransform(DPR, 0, 0, DPR, sx * DPR, sy * DPR);
    try { drawScene(t, dt); } catch (e) { if (window.console) console.error(e); }
    if (sc.kind === 'explore') SV.ui.exploreHudTick();

    // DOM 속 작은 캔버스
    for (var i = 0; i < SV.liveCanvases.length; i++) {
      var L = SV.liveCanvases[i];
      if (!L.c.isConnected) continue;
      var g = L.c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      L.fn(g, L.c.width, L.c.height, t);
    }
    requestAnimationFrame(frame);
  }

  // 흔들림 끔 = 경고 테두리도 움직이지 않음 (색만)
  if (!SV.fx.on) document.body.classList.add('calm');
  SV.buggi.init();
  SV.ui.title();
  requestAnimationFrame(frame);
})();

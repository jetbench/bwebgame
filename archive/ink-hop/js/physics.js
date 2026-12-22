/* 물리/월드: 플레이어, 먹물 실(진자), 핀 생성/제거, 카메라.
 * 좌표계: x 오른쪽 +, y 위쪽 + (y = 높이). 바닥은 y = 0. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;

  function rand(world) {
    // 작은 LCG (나중에 데일리 시드용으로 교체 쉽게 월드별 시드를 둔다)
    world.seed = (world.seed * 1664525 + 1013904223) >>> 0;
    return world.seed / 4294967296;
  }
  function range(world, a, b) { return a + (b - a) * rand(world); }

  function newWorld(seed) {
    var w = {
      seed: (seed >>> 0) || ((Math.random() * 4294967296) >>> 0),
      time: 0,
      player: { x: 120, y: C.playerRadius, vx: 0, vy: 0, state: 'idle', onGround: true },
      rope: null,            // { pin, length }
      pins: [],
      nextPinId: 1,
      lastPinX: C.firstPin.x,
      lastPinY: 0,
      camY: -C.startCameraY, // 화면 아래쪽 경계의 월드 y (시작 시 바닥 아래 여유)
      maxY: C.playerRadius,
      releases: 0,
      events: []             // 렌더용 1회성 이벤트 (attach/release/wall)
    };
    addPin(w, C.firstPin.x, C.firstPin.y);
    return w;
  }

  function addPin(w, x, y) {
    w.pins.push({ id: w.nextPinId++, x: x, y: y, rot: range(w, -0.18, 0.18), mark: Math.floor(rand(w) * 4) });
    w.lastPinX = x;
    w.lastPinY = y;
  }

  function spawnPins(w, viewH) {
    var lo = C.pinMarginX, hi = C.worldWidth - C.pinMarginX;
    while (w.lastPinY < w.camY + viewH + C.pinSpawnAhead) {
      var ramp = Math.min(C.pinGapRampMax, w.lastPinY * C.pinGapRamp);
      var y = w.lastPinY + range(w, C.pinGapMin, C.pinGapMax) + ramp;
      var x, tries = 0;
      do {
        var dx = range(w, C.pinMinDx, C.pinMaxDx) * (rand(w) < 0.5 ? -1 : 1);
        x = w.lastPinX + dx;
        if (x < lo || x > hi) x = w.lastPinX - dx; // 반대쪽으로
        tries++;
      } while ((x < lo || x > hi) && tries < 6);
      x = Math.max(lo, Math.min(hi, x));
      addPin(w, x, y);
    }
  }

  function cullPins(w) {
    var limit = w.camY - C.pinCullBelow;
    var keep = [];
    for (var i = 0; i < w.pins.length; i++) {
      var p = w.pins[i];
      if (p.y >= limit || (w.rope && w.rope.pin === p)) keep.push(p);
    }
    if (keep.length !== w.pins.length) w.pins = keep;
  }

  /** 위쪽에 있는, 실 길이 안의 가장 가까운 핀 */
  function findPin(w) {
    var p = w.player, best = null, bestD = C.ropeMaxLength * C.ropeMaxLength;
    for (var i = 0; i < w.pins.length; i++) {
      var pin = w.pins[i];
      if (pin.y < p.y + C.pinMinAbove) continue;
      var dx = pin.x - p.x, dy = pin.y - p.y, d = dx * dx + dy * dy;
      if (d <= bestD) { bestD = d; best = pin; }
    }
    return best;
  }

  function tryAttach(w) {
    if (w.rope) return true;
    var pin = findPin(w);
    if (!pin) return false;
    var p = w.player;
    var len = Math.max(C.ropeMinLength, Math.hypot(pin.x - p.x, pin.y - p.y));
    w.rope = { pin: pin, length: len, since: w.time };
    if (p.onGround) { p.vy = Math.max(p.vy, C.attachHop); p.onGround = false; }
    w.events.push({ type: 'attach', x: pin.x, y: pin.y });
    return true;
  }

  function release(w) {
    if (!w.rope) return;
    var p = w.player;
    var held = w.time - w.rope.since;
    w.rope = null;
    // 연타 악용 방지: 충분히 매달렸을 때만 발사 보너스
    if (held >= C.launchMinHold) {
      p.vx *= C.launchMul;
      p.vy *= C.launchMul;
      if (p.vy > 0) p.vy += C.launchUpBonus;
    }
    clampSpeed(p);
    w.releases++;
    w.events.push({ type: 'release', x: p.x, y: p.y, vx: p.vx, vy: p.vy });
  }

  function clampSpeed(p) {
    var s = Math.hypot(p.vx, p.vy);
    if (s > C.maxSpeed) { p.vx *= C.maxSpeed / s; p.vy *= C.maxSpeed / s; }
  }

  function step(w, dt, viewH) {
    var p = w.player;
    w.time += dt;

    // 중력 + 공기 저항
    p.vy -= C.gravity * dt;
    var drag = Math.max(0, 1 - C.airDrag * dt);
    p.vx *= drag; p.vy *= drag;

    var rope = w.rope;
    if (rope) {
      var pin = rope.pin;
      var dx = p.x - pin.x, dy = p.y - pin.y;
      var d = Math.hypot(dx, dy) || 1;
      var nx = dx / d, ny = dy / d;            // 핀 → 플레이어 방향
      var tx = -ny, ty = nx;                   // 접선
      var vt = p.vx * tx + p.vy * ty;
      var vr = p.vx * nx + p.vy * ny;

      // 진행 방향 접선 가속 (핀보다 아래에 있을 때만 — 매달린 '그네' 느낌)
      if (dy < 0 && Math.abs(vt) > 1) {
        vt += C.swingAssist * dt * (vt > 0 ? 1 : -1);
      }
      // 실 감아 올리기: 각운동량 보존(r·vt 일정)
      if (rope.length > C.ropeMinLength) {
        var newLen = Math.max(C.ropeMinLength, rope.length - C.ropeReelSpeed * dt);
        if (d >= rope.length - 0.5) vt *= rope.length / newLen;
        rope.length = newLen;
      }
      p.vx = vt * tx + vr * nx;
      p.vy = vt * ty + vr * ny;
    }

    clampSpeed(p);
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // 실 구속 (늘어나지 않는 줄: 팽팽할 때만 당김)
    if (rope) {
      var ex = p.x - rope.pin.x, ey = p.y - rope.pin.y;
      var ed = Math.hypot(ex, ey) || 1;
      if (ed > rope.length) {
        var ux = ex / ed, uy = ey / ed;
        p.x = rope.pin.x + ux * rope.length;
        p.y = rope.pin.y + uy * rope.length;
        var out = p.vx * ux + p.vy * uy;
        if (out > 0) { p.vx -= out * ux; p.vy -= out * uy; }
      }
    }

    // 기둥 벽
    var r = C.playerRadius;
    if (p.x < r) { p.x = r; if (p.vx < 0) { p.vx = -p.vx * C.wallBounce; w.events.push({ type: 'wall', x: p.x, y: p.y }); } }
    else if (p.x > C.worldWidth - r) { p.x = C.worldWidth - r; if (p.vx > 0) { p.vx = -p.vx * C.wallBounce; w.events.push({ type: 'wall', x: p.x, y: p.y }); } }

    // 바닥 (시작 지점에만 의미 있음; 카메라가 올라가면 그 전에 게임오버)
    p.onGround = false;
    if (p.y <= r) {
      p.y = r;
      if (p.vy < 0) p.vy = 0;
      p.vx *= Math.max(0, 1 - 8 * dt);
      p.onGround = true;
    }

    // 상태
    if (rope) p.state = 'swing';
    else if (p.onGround) p.state = 'idle';
    else p.state = p.vy >= 0 ? 'fly' : 'fall';

    if (p.y > w.maxY) w.maxY = p.y;

    // 카메라: 위로만 따라간다
    var target = p.y - viewH * C.cameraLead;
    if (target > w.camY) w.camY += (target - w.camY) * Math.min(1, C.cameraLerp * dt);

    spawnPins(w, viewH);
    cullPins(w);
  }

  function isDead(w) {
    return w.player.y + C.playerRadius < w.camY - C.deathMargin;
  }

  function heightMeters(w) {
    return Math.max(0, Math.floor((w.maxY - C.playerRadius) / C.unitsPerMeter));
  }

  G.physics = {
    newWorld: newWorld,
    step: step,
    tryAttach: tryAttach,
    release: release,
    findPin: findPin,
    isDead: isDead,
    heightMeters: heightMeters,
    currentMeters: function (w) { return Math.max(0, Math.floor((w.player.y - C.playerRadius) / C.unitsPerMeter)); }
  };
})();

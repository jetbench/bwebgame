/* 렌더: 수묵 톤. 한지 배경, 먼 산, 낙관 핀, 붓 획 실, HUD, 오버레이. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;
  var P = C.palette;

  var view = { cssW: 0, cssH: 0, dpr: 1, scale: 1, offsetX: 0, viewH: C.minViewHeight };
  var paperPattern = null;

  /* ───────── 크기/DPR ───────── */
  function resize(canvas) {
    var cssW = Math.max(1, Math.round(window.innerWidth || canvas.clientWidth || 360));
    var cssH = Math.max(1, Math.round(window.innerHeight || canvas.clientHeight || 640));
    var dpr = Math.min(C.maxDpr, Math.max(1, window.devicePixelRatio || 1));
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return false;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    view.scale = Math.min(cssW / C.worldWidth, cssH / C.minViewHeight);
    view.offsetX = (cssW - C.worldWidth * view.scale) / 2;
    view.viewH = cssH / view.scale;
    return true;
  }

  /* ───────── 한지 텍스처 (한 번만 생성) ───────── */
  function makePaper(ctx) {
    var size = 256;
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var seed = 7;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < 1400; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(30,30,36,0.035)' : 'rgba(255,255,255,0.10)';
      g.fillRect(r() * size, r() * size, 1 + r() * 2, 1 + r() * 2);
    }
    g.lineCap = 'round';
    for (var j = 0; j < 70; j++) { // 닥나무 섬유
      var x = r() * size, y = r() * size, a = r() * Math.PI * 2, l = 6 + r() * 22;
      g.strokeStyle = 'rgba(107,107,115,' + (0.05 + r() * 0.07).toFixed(3) + ')';
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    try { return ctx.createPattern(c, 'repeat'); } catch (e) { return null; }
  }

  function hash(n) {
    var s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  /* ───────── 붓 획 선 (두께가 ±wobble 흔들림) ───────── */
  function brushLine(ctx, x1, y1, x2, y2, baseW, wobble, phase, segs) {
    var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len, ny = dx / len;
    var left = [], right = [];
    for (var i = 0; i <= segs; i++) {
      var t = i / segs;
      var taper = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15)); // 시작은 굵고 끝은 살짝 가늘게
      var w = (baseW + wobble * Math.sin(t * 9.0 + phase) * Math.cos(t * 3.7 - phase * 0.6)) * taper;
      w = Math.max(0.6, w);
      var sway = Math.sin(t * Math.PI) * Math.sin(phase * 0.7 + t * 4) * 1.2; // 실의 미세한 휨
      var px = x1 + dx * t + nx * sway, py = y1 + dy * t + ny * sway;
      left.push(px + nx * w / 2, py + ny * w / 2);
      right.push(px - nx * w / 2, py - ny * w / 2);
    }
    ctx.beginPath();
    ctx.moveTo(left[0], left[1]);
    for (var a = 2; a < left.length; a += 2) ctx.lineTo(left[a], left[a + 1]);
    for (var b = right.length - 2; b >= 0; b -= 2) ctx.lineTo(right[b], right[b + 1]);
    ctx.closePath();
    ctx.fill();
  }

  /* ───────── 배경 ───────── */
  function drawBackground(ctx, game) {
    var w = game.world, W = view.cssW, H = view.cssH;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = P.hanji;
    ctx.fillRect(0, 0, W, H);
    if (!paperPattern) paperPattern = makePaper(ctx);
    if (paperPattern) {
      ctx.save();
      ctx.translate(0, (w.camY * view.scale * 0.3) % 256);
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, -256, W, H + 512);
      ctx.restore();
    }

    // 먼 산 (옅은 먹) — 오를수록 아래로 가라앉으며 사라짐
    var sink = w.camY * view.scale * 0.25;
    var fade = Math.max(0, 1 - w.camY / 2600);
    if (fade > 0) {
      drawRidge(ctx, W, H + sink * 0.6, H * 0.30, 0.07 * fade, 1.3, 2);
      drawRidge(ctx, W, H + sink, H * 0.20, 0.11 * fade, 2.1, 5);
    }

    // 높이 따라 흐르는 옅은 먹 구름 획 (시차 0.5)
    var par = 0.5, cell = 520;
    var camP = w.camY * par;
    var c0 = Math.floor(camP / cell) - 1, c1 = Math.floor((camP + view.viewH) / cell) + 1;
    ctx.fillStyle = P.inkLight;
    for (var c = c0; c <= c1; c++) {
      if (c < 1) continue;
      var h1 = hash(c), h2 = hash(c + 91.7);
      var wy = c * cell + h1 * cell * 0.6;
      var sy = H - (wy - camP) * view.scale;
      var sx = view.offsetX + (h2 * 1.2 - 0.1) * C.worldWidth * view.scale;
      ctx.globalAlpha = 0.08 + h1 * 0.05;
      var len = (90 + h2 * 140) * view.scale;
      brushLine(ctx, sx - len / 2, sy, sx + len / 2, sy - 6 * view.scale, 7 * view.scale, 3 * view.scale, c, 14);
      ctx.globalAlpha *= 0.7;
      brushLine(ctx, sx - len * 0.2, sy + 12 * view.scale, sx + len * 0.35, sy + 10 * view.scale, 4 * view.scale, 2 * view.scale, c + 3, 10);
    }
    ctx.globalAlpha = 1;

    // 넓은 화면: 기둥 바깥을 살짝 어둡게 + 경계에 옅은 먹 획
    if (view.offsetX > 2) {
      var colW = C.worldWidth * view.scale;
      ctx.fillStyle = 'rgba(30,30,36,0.045)';
      ctx.fillRect(0, 0, view.offsetX, H);
      ctx.fillRect(view.offsetX + colW, 0, W - view.offsetX - colW, H);
      ctx.fillStyle = P.inkLight;
      ctx.globalAlpha = 0.35;
      brushLine(ctx, view.offsetX, -10, view.offsetX, H + 10, 2.2, 1, 1.7, 30);
      brushLine(ctx, view.offsetX + colW, -10, view.offsetX + colW, H + 10, 2.2, 1, 4.1, 30);
      ctx.globalAlpha = 1;
    }
  }

  function drawRidge(ctx, W, baseY, amp, alpha, freq, seed) {
    ctx.fillStyle = P.inkLight;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 2);
    var n = 48;
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var y = baseY - amp * (0.45 + 0.35 * Math.sin(t * Math.PI * freq + seed) + 0.2 * Math.sin(t * Math.PI * freq * 3.3 + seed * 2));
      ctx.lineTo(t * W, y);
    }
    ctx.lineTo(W, baseY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /* ───────── 월드 ───────── */
  function worldTransform(ctx) {
    var s = view.scale * view.dpr;
    ctx.setTransform(s, 0, 0, s, view.offsetX * view.dpr, 0);
  }
  function vy(w, y) { return w.camY + view.viewH - y; } // 월드 y(위+) → 화면용 y(아래+), 월드 유닛

  function drawPin(ctx, pin, py, highlighted, active, t) {
    var s = C.pinSize;
    ctx.save();
    ctx.translate(pin.x, py);
    ctx.rotate(pin.rot);
    if (highlighted && !active) {
      ctx.strokeStyle = P.inkLight;
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t * 6);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.95 + Math.sin(t * 6) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // 도장 번짐
    ctx.fillStyle = P.seal;
    ctx.globalAlpha = 0.25;
    roundRect(ctx, -s / 2 - 1.5, -s / 2 - 1, s + 3, s + 2.5, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
    roundRect(ctx, -s / 2, -s / 2, s, s, 3);
    ctx.fill();
    // 음각 획 (추상 문양)
    ctx.strokeStyle = P.hanji;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'square';
    ctx.beginPath();
    var q = s * 0.26;
    ctx.rect(-s / 2 + 3, -s / 2 + 3, s - 6, s - 6);
    switch (pin.mark) {
      case 0: ctx.moveTo(-q, 0); ctx.lineTo(q, 0); ctx.moveTo(0, -q); ctx.lineTo(0, q); break;
      case 1: ctx.moveTo(-q, -q * 0.5); ctx.lineTo(q, -q * 0.5); ctx.moveTo(-q, q * 0.5); ctx.lineTo(q, q * 0.5); break;
      case 2: ctx.moveTo(-q, -q); ctx.lineTo(q, -q); ctx.lineTo(q, q); ctx.moveTo(-q, q * 0.2); ctx.lineTo(q * 0.4, q * 0.2); break;
      default: ctx.moveTo(0, -q); ctx.lineTo(0, q); ctx.moveTo(-q, q); ctx.lineTo(q, q); break;
    }
    ctx.stroke();
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawWorld(ctx, game) {
    var w = game.world, t = game.clock;
    worldTransform(ctx);

    // 바닥: 이끼색 풀 획
    var gy = vy(w, 0);
    if (gy < view.viewH + 40) {
      ctx.fillStyle = P.moss;
      ctx.globalAlpha = 0.9;
      brushLine(ctx, -20, gy + 3, C.worldWidth + 20, gy + 1, 9, 2.5, 0.8, 40);
      ctx.globalAlpha = 0.5;
      for (var k = 0; k < 14; k++) {
        var bx = 12 + k * 30 + hash(k) * 12;
        brushLine(ctx, bx, gy, bx + 4 + hash(k + 3) * 6, gy - 10 - hash(k + 7) * 14, 2.4, 0.6, k, 6);
      }
      ctx.globalAlpha = 1;
    }

    // 걸 수 있는 핀 미리 표시
    var hint = (!w.rope && game.phase === 'play') ? G.physics.findPin(w) : null;

    for (var i = 0; i < w.pins.length; i++) {
      var pin = w.pins[i];
      var py = vy(w, pin.y);
      if (py < -40 || py > view.viewH + 40) continue;
      drawPin(ctx, pin, py, pin === hint, w.rope && w.rope.pin === pin, t);
    }

    // 먹물 실
    var p = w.player, ppy = vy(w, p.y);
    if (w.rope) {
      ctx.fillStyle = P.ink;
      ctx.globalAlpha = 0.92;
      var rc = C.rope;
      brushLine(ctx, w.rope.pin.x, vy(w, w.rope.pin.y), p.x, ppy, rc.baseWidth, rc.wobble, t * rc.wobbleSpeed, rc.segments);
      ctx.globalAlpha = 1;
    }

    // 먹 방울 파티클
    var parts = game.particles;
    ctx.fillStyle = P.ink;
    for (var j = 0; j < parts.length; j++) {
      var q = parts[j];
      var a = Math.max(0, q.life / q.max);
      ctx.globalAlpha = a * q.alpha;
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, vy(w, q.y), q.r * (0.6 + 0.4 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    G.drawCharacter(ctx, p.x, ppy, p.state, { vx: p.vx, vy: p.vy, t: t });
  }

  /* ───────── HUD / 오버레이 (CSS px) ───────── */
  function font(size, weight) { return (weight || 700) + ' ' + Math.round(size) + 'px ' + C.font; }

  function drawHUD(ctx, game) {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    var W = view.cssW;
    var base = Math.max(14, Math.min(26, Math.min(W, view.cssH) * 0.045));
    var pad = Math.max(14, base * 0.8);
    var cur = G.physics.heightMeters(game.world);

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = P.ink;
    ctx.font = font(base * 1.6);
    ctx.fillText(cur + 'm', pad, pad);
    ctx.font = font(base * 0.62, 400);
    ctx.fillStyle = P.inkLight;
    ctx.fillText('높이', pad + 2, pad + base * 1.75);

    ctx.textAlign = 'right';
    ctx.fillStyle = P.gold;
    ctx.font = font(base * 1.05);
    var best = Math.max(game.best, cur);
    ctx.fillText('最 ' + best + 'm', W - pad, pad + base * 0.3);
    ctx.font = font(base * 0.62, 400);
    ctx.fillStyle = P.inkLight;
    ctx.fillText('최고 기록', W - pad, pad + base * 1.55);
  }

  function drawOnboarding(ctx, game) {
    var cyc = C.onboardingCycle;
    var tt = (game.clock % cyc) / cyc; // 0..1
    var w = game.world, p = w.player;
    var pin = G.physics.findPin(w) || w.pins[0];
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    var s = view.scale;
    var px = view.offsetX + p.x * s, py = (w.camY + view.viewH - p.y) * s;
    var tx = view.offsetX + pin.x * s, ty = (w.camY + view.viewH - pin.y) * s;

    // 손가락 고스트 위치: 화면 아래 가운데
    var fx = view.cssW / 2, fy = view.cssH * 0.60;
    var pressed = tt > 0.18 && tt < 0.72;
    var appear = Math.min(1, tt / 0.12) * Math.min(1, (1 - tt) / 0.12);

    ctx.save();
    ctx.globalAlpha = 0.55 * appear;
    // 누르는 동안: 실 예고 (점선)
    if (pressed) {
      ctx.strokeStyle = P.ink;
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 2;
      var k = Math.min(1, (tt - 0.18) / 0.15);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + (tx - px) * k, py + (ty - py) * k);
      ctx.stroke();
      ctx.setLineDash([]);
      // 파문
      ctx.strokeStyle = P.seal;
      ctx.lineWidth = 2;
      var rip = ((tt - 0.18) * 3) % 1;
      ctx.globalAlpha = 0.5 * appear * (1 - rip);
      ctx.beginPath();
      ctx.arc(fx, fy, 18 + rip * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.55 * appear;
    }
    // 손가락 (둥근 먹 실루엣)
    var lift = pressed ? 0 : 10;
    ctx.fillStyle = P.inkLight;
    ctx.beginPath();
    ctx.ellipse(fx, fy - lift, 15, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(fx - 15, fy - lift, 30, 46);
    ctx.fillStyle = P.hanji;
    ctx.globalAlpha = 0.6 * appear;
    ctx.beginPath();
    ctx.ellipse(fx, fy - lift - 8, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // 놓은 뒤: 위로 화살
    if (tt >= 0.72) {
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.5 * appear;
      var ay = fy - 50 - (tt - 0.72) * 60;
      ctx.beginPath();
      ctx.moveTo(fx, ay + 18); ctx.lineTo(fx, ay);
      ctx.moveTo(fx - 7, ay + 7); ctx.lineTo(fx, ay); ctx.lineTo(fx + 7, ay + 7);
      ctx.stroke();
    }
    ctx.restore();

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = P.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = font(Math.max(13, Math.min(18, view.cssW * 0.04)), 400);
    ctx.fillText(pressed ? '꾹 — 걸고' : '떼면 — 날아요', fx, fy + 52);
    ctx.globalAlpha = 1;
  }

  function panel(ctx, alpha) {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = 'rgba(243,235,221,' + alpha + ')';
    ctx.fillRect(0, 0, view.cssW, view.cssH);
  }

  function drawGameOver(ctx, game) {
    var k = Math.min(1, game.overClock / 0.35);
    panel(ctx, 0.78 * k);
    var W = view.cssW, H = view.cssH, cx = W / 2;
    var base = Math.max(16, Math.min(34, Math.min(W, H) * 0.06));
    ctx.globalAlpha = k;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 먹 획 장식
    ctx.fillStyle = P.ink;
    brushLine(ctx, cx - base * 3.2, H * 0.362, cx + base * 3.2, H * 0.358, base * 1.25, base * 0.22, 1.1, 24);

    ctx.fillStyle = P.hanji;
    ctx.font = font(base * 0.7);
    ctx.fillText('여기까지', cx, H * 0.36);

    ctx.fillStyle = P.ink;
    ctx.font = font(base * 2.4);
    ctx.fillText(game.lastScore + 'm', cx, H * 0.47);

    ctx.fillStyle = P.gold;
    ctx.font = font(base * 0.85);
    ctx.fillText((game.newBest ? '새 최고 기록 · ' : '최고 ') + game.best + 'm', cx, H * 0.565);

    if (game.newBest) { // 낙관 도장
      ctx.save();
      ctx.translate(cx + base * 3.1, H * 0.45);
      ctx.rotate(-0.15);
      ctx.fillStyle = P.seal;
      roundRect(ctx, -base * 0.6, -base * 0.6, base * 1.2, base * 1.2, 4);
      ctx.fill();
      ctx.fillStyle = P.hanji;
      ctx.font = font(base * 0.62);
      ctx.fillText('新', 0, 1);
      ctx.restore();
    }

    if (game.overClock > C.restartDelay) {
      ctx.globalAlpha = k * (0.55 + 0.35 * Math.sin(game.clock * 4));
      ctx.fillStyle = P.inkLight;
      ctx.font = font(base * 0.7, 400);
      ctx.fillText('탭해서 다시', cx, H * 0.68);
    }
    ctx.globalAlpha = 1;
  }

  function drawPaused(ctx) {
    panel(ctx, 0.7);
    var base = Math.max(16, Math.min(30, Math.min(view.cssW, view.cssH) * 0.055));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = P.ink;
    ctx.font = font(base * 1.2);
    ctx.fillText('쉼', view.cssW / 2, view.cssH * 0.45);
    ctx.fillStyle = P.inkLight;
    ctx.font = font(base * 0.65, 400);
    ctx.fillText('탭해서 계속', view.cssW / 2, view.cssH * 0.53);
  }

  function draw(ctx, game) {
    drawBackground(ctx, game);
    drawWorld(ctx, game);
    drawHUD(ctx, game);
    if (game.showOnboarding && game.phase === 'play' && !game.paused) drawOnboarding(ctx, game);
    if (game.phase === 'over') drawGameOver(ctx, game);
    if (game.paused) drawPaused(ctx);
  }

  G.render = { resize: resize, draw: draw, view: view, brushLine: brushLine };
})();

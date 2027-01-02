/* 그림: 우주 배경, 행성(실제 색감 기반 직접 그림), 풍경(하늘·땅·날씨), 우주선, 동료(오리지널).
 * 사진은 쓰지 않는다. 모두 캔버스 도형으로 그린다. */
(function () {
  'use strict';
  var SV = window.SV, TAU = Math.PI * 2;
  var rr = function (c, x, y, w, h, r) { SV.buggi.rr(c, x, y, w, h, r); };

  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* ───────── 별 배경 (한 번 구워 둠) ───────── */
  var starLayer = null;
  function bakeStars() {
    var c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
    var g = c.getContext('2d');
    for (var i = 0; i < 520; i++) {
      var x = hash(i) * 1024, y = hash(i + 999) * 1024, s = hash(i + 77) < 0.92 ? 0.6 + hash(i + 5) * 0.8 : 1.4 + hash(i + 9) * 1.1;
      var tint = hash(i + 31);
      g.fillStyle = tint < 0.15 ? '#ffd9b0' : tint < 0.3 ? '#b9d4ff' : '#ffffff';
      g.globalAlpha = 0.35 + hash(i + 3) * 0.65;
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
    starLayer = c;
  }
  /** 우주 배경. drift = 별이 흐르는 정도(px), hue = 0~1 (태양에서 멀수록 보라·남색) */
  function space(ctx, w, h, t, drift, far) {
    if (!starLayer) bakeStars();
    var f = Math.min(1, far || 0);
    var g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, mix('#0b1636', '#070718', f)); g.addColorStop(0.55, mix('#141a46', '#100b2e', f)); g.addColorStop(1, mix('#2a1d55', '#1a0f3a', f));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // 성운 빛무리
    neb(ctx, w * 0.82, h * 0.18, Math.max(w, h) * 0.55, f < 0.5 ? 'rgba(90,120,255,0.16)' : 'rgba(150,90,255,0.16)');
    neb(ctx, w * 0.1, h * 0.75, Math.max(w, h) * 0.5, 'rgba(255,110,190,0.10)');
    var ox = -((drift || 0) % 1024);
    for (var lay = 0; lay < 2; lay++) {
      var k = lay ? 0.5 : 1, oy = lay * 300;
      ctx.globalAlpha = lay ? 0.55 : 1;
      for (var x = ox * k % 1024 - 1024; x < w; x += 1024) for (var y = -oy % 1024; y < h; y += 1024) ctx.drawImage(starLayer, x, y);
    }
    ctx.globalAlpha = 1;
  }
  function neb(ctx, x, y, r, col) { var g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  function mix(a, b, t) {
    var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    var r = Math.round(((A >> 16) & 255) * (1 - t) + ((B >> 16) & 255) * t), gg = Math.round(((A >> 8) & 255) * (1 - t) + ((B >> 8) & 255) * t), bb = Math.round((A & 255) * (1 - t) + (B & 255) * t);
    return 'rgb(' + r + ',' + gg + ',' + bb + ')';
  }
  /** 별이 뒤로 흐르는 선 (항해·동면) */
  /** 별빛 줄. stretch = 길이 배수 (v0.3 동면 점프: 별빛이 늘어남) */
  function streaks(ctx, w, h, t, speed, stretch) {
    ctx.strokeStyle = 'rgba(200,225,255,0.55)'; ctx.lineCap = 'round';
    for (var i = 0; i < 40; i++) {
      var y = hash(i + 50) * h, sp = (0.4 + hash(i) * 0.6) * speed, len = (10 + sp * 0.12) * (stretch || 1);
      var x = w - ((t * sp + hash(i + 9) * w * 3) % (w + len * 2)) + len;
      ctx.lineWidth = 1 + hash(i + 2); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }
  }

  /* ───────── 태양 (멀수록 작게: 보이는 크기는 거리에 반비례) ───────── */
  function sun(ctx, x, y, au) {
    var r = Math.max(1.6, 26 / au);
    var g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
    g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.18, 'rgba(255,230,150,0.9)'); g.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  /* ───────── 행성 ───────── */
  function body(ctx, id, x, y, r, t) {
    var B = SV.BODIES[id], c = B.col;
    if (id === 'helio') return helio(ctx, x, y, r, t);
    // 대기 빛무리
    var glow = { earth: 'rgba(110,180,255,0.35)', titan: 'rgba(240,180,90,0.35)', uranus: 'rgba(160,240,240,0.3)', neptune: 'rgba(90,130,255,0.35)', jupiter: 'rgba(240,210,170,0.2)', saturn: 'rgba(240,220,160,0.2)', mars: 'rgba(240,150,110,0.18)' }[id];
    if (glow) { var gg = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.25); gg.addColorStop(0, glow); gg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, TAU); ctx.fill(); }
    if (id === 'saturn') ring(ctx, x, y, r, true);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    var base = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    base.addColorStop(0, c[1]); base.addColorStop(1, c[0]);
    ctx.fillStyle = base; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    var i, n;
    if (id === 'earth') {
      ctx.fillStyle = c[2];
      for (i = 0; i < 7; i++) blob(ctx, x + (hash(i) - 0.5) * r * 1.5 + Math.sin(t * 0.05) * r * 0.05, y + (hash(i + 4) - 0.5) * r * 1.4, r * (0.18 + hash(i + 8) * 0.22), i);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(x + ((hash(i + 20) - 0.5) * r * 2 + t * r * 0.02) % (r * 2) , y + (hash(i + 30) - 0.5) * r * 1.8, r * 0.28, r * 0.06, 0.2, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#eef6ff'; ctx.beginPath(); ctx.ellipse(x, y - r, r * 0.6, r * 0.14, 0, 0, TAU); ctx.fill();
    } else if (id === 'moon' || id === 'ceres') {
      n = id === 'moon' ? 14 : 18;
      if (id === 'moon') { ctx.fillStyle = 'rgba(90,90,100,0.45)'; for (i = 0; i < 4; i++) blob(ctx, x + (hash(i + 2) - 0.6) * r, y + (hash(i + 6) - 0.5) * r, r * (0.2 + hash(i) * 0.15), i); }
      for (i = 0; i < n; i++) crater(ctx, x + (hash(i + 40) - 0.5) * r * 1.8, y + (hash(i + 60) - 0.5) * r * 1.8, r * (0.04 + hash(i + 80) * 0.1), c[2]);
      if (id === 'ceres') { ctx.fillStyle = '#f4f7ff'; ctx.beginPath(); ctx.arc(x + r * 0.15, y - r * 0.1, r * 0.05, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x + r * 0.22, y - r * 0.06, r * 0.03, 0, TAU); ctx.fill(); }
    } else if (id === 'mars') {
      ctx.fillStyle = 'rgba(110,40,15,0.5)';
      for (i = 0; i < 6; i++) blob(ctx, x + (hash(i + 3) - 0.5) * r * 1.6, y + (hash(i + 13) - 0.5) * r * 1.2, r * (0.15 + hash(i + 23) * 0.2), i);
      ctx.strokeStyle = 'rgba(90,30,10,0.5)'; ctx.lineWidth = r * 0.04; ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + r * 0.05); ctx.quadraticCurveTo(x, y + r * 0.15, x + r * 0.5, y); ctx.stroke(); // 매리너스 협곡 느낌
      ctx.fillStyle = '#fff6f0'; ctx.beginPath(); ctx.ellipse(x, y - r * 0.95, r * 0.4, r * 0.12, 0, 0, TAU); ctx.fill();
    } else if (id === 'jupiter' || id === 'saturn') {
      var bands = id === 'jupiter' ? ['#b98a62', '#efe0c8', '#a0704c', '#e6cfae', '#c49a74', '#f2e6d2', '#9b6a46', '#e3c9a4'] : ['#e8d6a4', '#d4b77f', '#f2e6c2', '#c9a96a', '#eadbb0', '#d8bf87'];
      var bh = r * 2 / bands.length;
      for (i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i]; ctx.beginPath();
        var yy = y - r + i * bh;
        ctx.moveTo(x - r, yy);
        for (var xx = -r; xx <= r; xx += r / 8) ctx.lineTo(x + xx, yy + Math.sin(xx / r * 6 + i + t * 0.3) * bh * 0.12);
        ctx.lineTo(x + r, yy + bh * 1.2); ctx.lineTo(x - r, yy + bh * 1.2); ctx.fill();
      }
      if (id === 'jupiter') { ctx.fillStyle = '#c4573a'; ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.35, r * 0.2, r * 0.11, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,230,210,0.6)'; ctx.lineWidth = r * 0.02; ctx.stroke(); }
    } else if (id === 'europa') {
      ctx.strokeStyle = 'rgba(150,85,50,0.65)'; ctx.lineWidth = Math.max(1, r * 0.025);
      for (i = 0; i < 12; i++) { var a0 = hash(i + 7) * TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a0) * r * 1.1, y + Math.sin(a0) * r * 1.1); ctx.quadraticCurveTo(x + (hash(i) - 0.5) * r, y + (hash(i + 1) - 0.5) * r, x + Math.cos(a0 + 2.4) * r * 1.1, y + Math.sin(a0 + 2.4) * r * 1.1); ctx.stroke(); }
    } else if (id === 'titan') {
      ctx.fillStyle = 'rgba(160,100,40,0.35)'; for (i = 0; i < 5; i++) blob(ctx, x + (hash(i + 3) - 0.5) * r * 1.4, y + (hash(i + 9) - 0.5) * r * 1.2, r * 0.25, i);
      var hz = ctx.createRadialGradient(x, y, r * 0.6, x, y, r); hz.addColorStop(0, 'rgba(240,190,110,0)'); hz.addColorStop(1, 'rgba(250,200,120,0.75)'); ctx.fillStyle = hz; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    } else if (id === 'uranus') {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x - r, y - r * 0.2, r * 2, r * 0.25);
    } else if (id === 'neptune') {
      ctx.fillStyle = '#1d2c78'; ctx.beginPath(); ctx.ellipse(x - r * 0.25, y + r * 0.2, r * 0.17, r * 0.09, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(x - r * 0.1, y + r * 0.05, r * 0.15, r * 0.03, -0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(120,160,255,0.25)'; ctx.fillRect(x - r, y - r * 0.5, r * 2, r * 0.15);
    } else if (id === 'pluto') {
      ctx.fillStyle = '#8b5e44'; blob(ctx, x - r * 0.5, y + r * 0.1, r * 0.45, 3);
      ctx.fillStyle = '#fbf2e6'; heart(ctx, x + r * 0.2, y + r * 0.15, r * 0.45);
    }
    // 낮·밤 경계 (빛은 왼쪽 위, 태양 쪽에서)
    var sh = ctx.createLinearGradient(x - r, y - r * 0.6, x + r, y + r * 0.6);
    sh.addColorStop(0, 'rgba(255,255,255,0.10)'); sh.addColorStop(0.55, 'rgba(0,0,20,0)'); sh.addColorStop(1, 'rgba(0,0,20,0.62)');
    ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    if (id === 'saturn') ring(ctx, x, y, r, false);
    if (id === 'uranus') { ctx.strokeStyle = 'rgba(200,240,250,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, y, r * 0.35, r * 1.5, 0.1, 0, TAU); ctx.stroke(); }
  }
  function ring(ctx, x, y, r, back) {
    ctx.save();
    ctx.beginPath(); if (back) ctx.rect(x - r * 3, y - r * 2, r * 6, r * 2); else ctx.rect(x - r * 3, y, r * 6, r * 2); ctx.clip();
    var cols = ['rgba(220,200,150,0.55)', 'rgba(240,225,180,0.8)', 'rgba(200,180,130,0.4)', 'rgba(235,220,175,0.7)'];
    for (var i = 0; i < cols.length; i++) { ctx.strokeStyle = cols[i]; ctx.lineWidth = r * 0.09; ctx.beginPath(); ctx.ellipse(x, y, r * (1.45 + i * 0.13), r * (0.36 + i * 0.033), -0.12, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function helio(ctx, x, y, r, t) {
    for (var i = 0; i < 4; i++) {
      ctx.strokeStyle = 'rgba(170,150,255,' + (0.5 - i * 0.1) + ')'; ctx.lineWidth = 3 - i * 0.5;
      ctx.beginPath(); ctx.arc(x, y, r * (0.7 + i * 0.15) + Math.sin(t + i) * 2, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke();
    }
    var g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,240,200,0.9)'); g.addColorStop(0.1, 'rgba(255,220,150,0.3)'); g.addColorStop(1, 'rgba(120,100,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function blob(ctx, x, y, r, seed) {
    ctx.beginPath();
    for (var i = 0; i <= 10; i++) { var a = i / 10 * TAU, k = r * (0.7 + hash(seed * 13 + i) * 0.5); if (i === 0) ctx.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); else ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    ctx.closePath(); ctx.fill();
  }
  function crater(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.7, Math.PI, Math.PI * 1.6); ctx.lineTo(x, y); ctx.fill(); ctx.globalAlpha = 1;
  }
  function heart(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 0.7, y - s * 0.1, x - s * 0.35, y - s * 0.65, x, y - s * 0.25);
    ctx.bezierCurveTo(x + s * 0.35, y - s * 0.65, x + s * 0.7, y - s * 0.1, x, y + s * 0.35); ctx.fill();
  }

  /* ───────── 풍경 (도감 카드·탐험 배경) ───────── */
  /** 하늘 + 먼 산 + 날씨. groundY = 땅 높이(px, 위에서). camX = 카메라 x (시차) */
  function sky(ctx, id, w, h, t, camX, groundY) {
    var B = SV.BODIES[id];
    var g = ctx.createLinearGradient(0, 0, 0, groundY || h);
    g.addColorStop(0, B.sky[0]); g.addColorStop(1, B.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    var dark = B.sky[0] === '#000000';
    if (dark) { // 공기가 없으면 낮에도 하늘이 까맣고 별이 보여요
      ctx.fillStyle = '#fff';
      for (var i = 0; i < 70; i++) { ctx.globalAlpha = 0.3 + hash(i + 5) * 0.7; ctx.fillRect((hash(i) * w * 1.5 - camX * 0.02) % w, hash(i + 3) * (groundY || h) * 0.9, 1.3, 1.3); }
      ctx.globalAlpha = 1;
    }
    // 태양 (거리만큼 작게)
    var au = B.au || 1;
    if (!B.gas || id === 'jupiter' || id === 'saturn') sun(ctx, w * 0.82 - camX * 0.01, h * 0.14, au);
    // 하늘에 보이는 천체
    if (B.sky_obj === 'earth') body(ctx, 'earth', w * 0.24 - camX * 0.015, h * 0.2, Math.min(w, h) * 0.07, t);
    if (B.sky_obj === 'jupiter') body(ctx, 'jupiter', w * 0.3 - camX * 0.015, h * 0.24, Math.min(w, h) * 0.2, t);
    if (B.sky_obj === 'charon') { ctx.fillStyle = '#9a9aa2'; ctx.beginPath(); ctx.arc(w * 0.3 - camX * 0.015, h * 0.2, Math.min(w, h) * 0.06, 0, TAU); ctx.fill(); }
    if (id === 'titan') { body(ctx, 'saturn', w * 0.3 - camX * 0.01, h * 0.2, Math.min(w, h) * 0.12, t); ctx.fillStyle = 'rgba(230,160,70,0.55)'; ctx.fillRect(0, 0, w, h); }
    if (B.gas) { gasClouds(ctx, id, w, h, t, camX); return; }
    // 먼 산 2겹
    var gy = groundY || h * 0.72;
    hills(ctx, w, gy, camX * 0.2, h * 0.16, B.ground[1], 0.55, 3 + id.length);
    hills(ctx, w, gy, camX * 0.45, h * 0.09, B.ground[0], 0.8, 7 + id.length);
    if (id === 'mars') { // 먼지 바람
      ctx.fillStyle = 'rgba(220,150,100,0.18)';
      for (var d = 0; d < 6; d++) { var dx = (t * 60 + d * 120 - camX * 0.3) % (w + 200) - 100; ctx.beginPath(); ctx.ellipse(dx, gy - 20 - d * 8, 90, 10, 0, 0, TAU); ctx.fill(); }
    }
    if (id === 'titan') { // 메탄 비
      ctx.strokeStyle = 'rgba(255,220,160,0.35)'; ctx.lineWidth = 1;
      for (var k = 0; k < 40; k++) { var rx = (hash(k) * w + t * 20) % w, ry = (hash(k + 9) * h + t * 70) % h; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 9); ctx.stroke(); }
    }
  }
  function hills(ctx, w, gy, off, amp, col, alpha, seed) {
    ctx.fillStyle = col; ctx.globalAlpha = alpha; ctx.beginPath(); ctx.moveTo(0, gy + 2);
    for (var x = 0; x <= w + 20; x += 20) {
      var X = x + off;
      ctx.lineTo(x, gy - amp * (0.5 + 0.3 * Math.sin(X * 0.004 + seed) + 0.2 * Math.sin(X * 0.011 + seed * 2)));
    }
    ctx.lineTo(w, gy + 2); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  }
  function gasClouds(ctx, id, w, h, t, camX) {
    var B = SV.BODIES[id], c = B.col;
    var layers = id === 'jupiter' ? ['#e9d6bb', '#c99c72', '#f1e4cf', '#a6714c'] : id === 'saturn' ? ['#f2e6c2', '#d8bf87', '#efe0b4', '#c9a96a'] : id === 'uranus' ? ['#c9f3f3', '#9fe3e8', '#dffafa', '#7fcbd4'] : ['#7d95f0', '#3d5fd6', '#a5b8ff', '#2b45a8'];
    for (var L = 0; L < 4; L++) {
      var y0 = h * (0.45 + L * 0.15), sp = 0.15 + L * 0.25;
      ctx.fillStyle = layers[L]; ctx.globalAlpha = 0.75 + L * 0.06;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (var x = 0; x <= w + 24; x += 24) { var X = x + camX * sp + t * (8 + L * 6) * (B.wind || 1); ctx.lineTo(x, y0 + Math.sin(X * 0.01 + L) * 14 + Math.sin(X * 0.023 + L * 3) * 8); }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (id === 'jupiter') { var sx = w * 0.7 - (camX * 0.3) % (w * 2); ctx.fillStyle = 'rgba(196,87,58,0.7)'; ctx.beginPath(); ctx.ellipse(sx, h * 0.62, 70, 24, 0, 0, TAU); ctx.fill(); }
    if (id === 'saturn') { ctx.strokeStyle = 'rgba(240,225,185,0.6)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(w * 0.5, -h * 0.4, w * 1.4, h * 0.62, -0.08, 0, Math.PI); ctx.stroke(); }
    if (id === 'neptune') { ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (var s = 0; s < 5; s++) { var px = (hash(s) * w * 2 - t * 140 - camX * 0.6) % (w + 200); if (px < -100) px += w + 200; ctx.beginPath(); ctx.ellipse(px, h * (0.3 + hash(s + 3) * 0.2), 40, 5, 0, 0, TAU); ctx.fill(); } }
  }

  /** 도감 카드 풍경 (작은 캔버스) */
  function landscape(ctx, id, w, h, t) {
    var B = SV.BODIES[id];
    if (id === 'helio') { space(ctx, w, h, t, 0, 1); helio(ctx, w * 0.12, h * 0.5, h * 0.9, t); return; }
    if (id === 'earth') {
      var g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3d8bff'); g.addColorStop(1, '#cfeaff'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      sun(ctx, w * 0.82, h * 0.18, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(w * (0.15 + i * 0.25), h * (0.25 + (i % 2) * 0.12), 26, 9, 0, 0, TAU); ctx.fill(); }
      hills(ctx, w, h * 0.72, 0, h * 0.12, '#3f7d45', 0.8, 3);
      ctx.fillStyle = '#2f6fd0'; ctx.fillRect(0, h * 0.72, w, h * 0.28); ctx.fillStyle = 'rgba(255,255,255,0.3)'; for (var k = 0; k < 8; k++) ctx.fillRect(hash(k) * w, h * (0.76 + hash(k + 1) * 0.2), 20, 2);
      return;
    }
    var gy = h * 0.72;
    sky(ctx, id, w, h, t, 0, gy);
    if (!B.gas) {
      ctx.fillStyle = B.ground[0]; ctx.fillRect(0, gy, w, h - gy);
      ctx.fillStyle = B.ground[1]; for (var r = 0; r < 7; r++) { ctx.beginPath(); ctx.ellipse(hash(r + id.length) * w, gy + 8 + hash(r + 4) * (h - gy - 12), 10 + hash(r) * 14, 3 + hash(r + 2) * 3, 0, 0, TAU); ctx.fill(); }
      if (id === 'titan') { ctx.fillStyle = 'rgba(40,30,25,0.8)'; ctx.beginPath(); ctx.ellipse(w * 0.6, gy + (h - gy) * 0.55, w * 0.25, (h - gy) * 0.22, 0, 0, TAU); ctx.fill(); }
      if (id === 'europa') { ctx.strokeStyle = 'rgba(150,85,50,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, gy + 10); ctx.lineTo(w * 0.4, gy + 25); ctx.lineTo(w, gy + 14); ctx.stroke(); ctx.fillStyle = 'rgba(230,245,255,0.6)'; ctx.beginPath(); ctx.moveTo(w * 0.7, gy); ctx.lineTo(w * 0.66, gy - h * 0.5); ctx.lineTo(w * 0.74, gy - h * 0.5); ctx.fill(); }
      if (id === 'pluto') { ctx.fillStyle = '#fbf2e6'; heart(ctx, w * 0.5, gy + (h - gy) * 0.55, (h - gy) * 0.7); }
    }
  }

  /* ───────── 우주선 ───────── */
  function ship(ctx, x, y, s, t, opt) {
    opt = opt || {};
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    if (opt.rot) ctx.rotate(opt.rot);
    // 엔진 불꽃
    if (opt.thrust !== false) {
      var fl = 18 + Math.sin(t * 30) * 4 + (opt.thrust || 0) * 20;
      var fg = ctx.createLinearGradient(-58, 0, -58 - fl, 0); fg.addColorStop(0, 'rgba(140,220,255,0.95)'); fg.addColorStop(1, 'rgba(140,120,255,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-56, -9); ctx.quadraticCurveTo(-58 - fl, 0, -56, 9); ctx.fill();
    }
    // 태양전지 날개
    ctx.fillStyle = '#2a4fa8'; ctx.strokeStyle = '#9ec2ff'; ctx.lineWidth = 1.2;
    for (var sd = -1; sd <= 1; sd += 2) {
      ctx.save(); ctx.translate(-10, sd * 24);
      rr(ctx, -22, sd > 0 ? 0 : -16, 44, 16, 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); for (var q = -11; q <= 11; q += 11) { ctx.moveTo(q, sd > 0 ? 0 : -16); ctx.lineTo(q, sd > 0 ? 16 : 0); } ctx.stroke();
      ctx.restore();
    }
    // 몸체
    var hg = ctx.createLinearGradient(0, -20, 0, 20); hg.addColorStop(0, '#f6f8ff'); hg.addColorStop(1, '#b8c2d8');
    ctx.fillStyle = hg; ctx.strokeStyle = '#10151c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-56, -14); ctx.lineTo(20, -18); ctx.quadraticCurveTo(62, -12, 66, 0); ctx.quadraticCurveTo(62, 12, 20, 18); ctx.lineTo(-56, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff7a59'; ctx.fillRect(-40, -15, 6, 30);
    // 캡슐 줄 (동면 중이면 빛남)
    ctx.fillStyle = opt.sleep ? 'rgba(140,200,255,' + (0.6 + Math.sin(t * 2) * 0.3) + ')' : '#7d8aa8'; rr(ctx, -26, -6, 22, 12, 6); ctx.fill();
    // 창문 + 버기
    ctx.fillStyle = '#0f1a3a'; ctx.beginPath(); ctx.ellipse(36, -2, 16, 11, 0, 0, TAU); ctx.fill();
    if (!opt.sleep && SV.buggi.ready()) { ctx.save(); ctx.beginPath(); ctx.ellipse(36, -2, 16, 11, 0, 0, TAU); ctx.clip(); SV.buggi.draw(ctx, 36, 16, 22, {}); ctx.restore(); }
    ctx.fillStyle = 'rgba(200,235,255,0.25)'; ctx.beginPath(); ctx.ellipse(36, -2, 16, 11, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#10151c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(32, -5, 8, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
    // 안테나
    ctx.strokeStyle = '#10151c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(6, -18); ctx.lineTo(10, -30); ctx.stroke();
    ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.arc(10, -31, 2.5 + Math.sin(t * 4) * 0.6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* ───────── 동료 (오리지널 디자인) ───────── */
  /** 너트리: 둥근 상자 몸 + 화면 얼굴 + 볼트 안테나 + 바퀴 하나 + 렌치 팔 */
  function nutri(ctx, x, y, s, t) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 3) * 1.5 * s); ctx.scale(s, s);
    ctx.strokeStyle = '#10151c'; ctx.lineWidth = 2;
    ctx.fillStyle = '#3a3f4f'; ctx.beginPath(); ctx.arc(0, 22, 8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9aa3b8'; ctx.beginPath(); ctx.arc(0, 22, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff9a3c'; rr(ctx, -16, -12, 32, 30, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff4e6'; rr(ctx, -11, -7, 22, 14, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#19c3ff'; var bl = (Math.sin(t * 2.3) > 0.96) ? 0.3 : 1;
    ctx.beginPath(); ctx.ellipse(-4.5, 0, 2.4, 2.8 * bl, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(4.5, 0, 2.4, 2.8 * bl, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -20); ctx.stroke();
    ctx.fillStyle = '#ffe14d'; ctx.beginPath(); for (var i = 0; i < 6; i++) { var a = i / 6 * TAU; ctx.lineTo(Math.cos(a) * 4, -22 + Math.sin(a) * 4); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = '#6b7388'; ctx.beginPath(); ctx.moveTo(16, 4); ctx.lineTo(24, -2 + Math.sin(t * 4) * 2); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#10151c'; ctx.beginPath(); ctx.arc(26, -4 + Math.sin(t * 4) * 2, 3.5, 0.6, 5.6); ctx.stroke();
    ctx.restore();
  }
  /** 뮤리: 빛나는 반투명 해파리 모양 (상상 속 유로파 바다 친구) */
  function muri(ctx, x, y, s, t) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 2) * 2.5 * s); ctx.scale(s, s);
    var g = ctx.createRadialGradient(0, -4, 2, 0, -4, 30); g.addColorStop(0, 'rgba(140,255,230,0.5)'); g.addColorStop(1, 'rgba(140,255,230,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -4, 30, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(120,240,220,0.9)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (var i = 0; i < 4; i++) { var bx = -9 + i * 6; ctx.beginPath(); ctx.moveTo(bx, 6); ctx.quadraticCurveTo(bx + Math.sin(t * 3 + i) * 5, 14, bx + Math.sin(t * 3 + i + 1) * 3, 22); ctx.stroke(); }
    ctx.fillStyle = 'rgba(110,235,215,0.85)'; ctx.strokeStyle = '#10151c'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-16, 6); ctx.bezierCurveTo(-18, -22, 18, -22, 16, 6); ctx.quadraticCurveTo(0, 10, -16, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(-7, -8, 3, 5, -0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff9c4'; for (var k = 0; k < 3; k++) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + k * 2); ctx.beginPath(); ctx.arc(-8 + k * 8, 1, 1.6, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#10151c'; ctx.beginPath(); ctx.arc(-4, -3, 1.7, 0, TAU); ctx.arc(4, -3, 1.7, 0, TAU); ctx.fill();
    ctx.restore();
  }

  SV.art = { space: space, streaks: streaks, sun: sun, body: body, sky: sky, landscape: landscape, ship: ship, nutri: nutri, muri: muri, hash: hash, heart: heart, mix: mix };
})();

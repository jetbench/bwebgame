/* 관측 순간 그림 (v0.3 「깨어서 보는 우주」). 캔버스 2D 로 직접 그림(그림 파일 없음, 오리지널).
 * SV.obsArt.scene(ctx, id, w, h, t)  → 관측 순간 장면 (배경 포함)
 * SV.obsArt.sticker(canvas, id, got) → 96px 원형 스티커 안쪽 그림 (got=false 면 실루엣)
 * 스티커 테두리(흰 4px + 외곽선 #10151C 2px)·−8° 회전은 CSS(.stk) 가 맡는다. */
(function () {
  'use strict';
  var SV = window.SV, TAU = Math.PI * 2, INK = '#10151C';
  var hash = function (n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function bg(ctx, w, h, top, bot) {
    var g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  function stars(ctx, w, h, t, n, seed) {
    for (var i = 0; i < n; i++) {
      var tw = 0.55 + 0.45 * Math.sin(t * (1 + hash(i + seed) * 2) + i);
      ctx.globalAlpha = 0.35 + 0.5 * tw * hash(i + seed + 7);
      ctx.fillStyle = '#eef3ff'; ctx.fillRect(hash(i + seed) * w, hash(i + seed + 3) * h, 1.2 + hash(i + 11) * 1.2, 1.2 + hash(i + 11) * 1.2);
    }
    ctx.globalAlpha = 1;
  }
  function disc(ctx, x, y, r, c0, c1, line) {
    var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (line) { ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke(); }
  }
  function glow(ctx, x, y, r, col) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  var SCENES = {
    /* 혜성: 머리 + 휘어진 노란 먼지 꼬리 + 곧은 파란 이온 꼬리 (둘 다 태양 반대쪽 = 오른쪽 위로) */
    comet: function (ctx, w, h, t) {
      bg(ctx, w, h, '#050818', '#10183a'); stars(ctx, w, h, t, 60, 1);
      var hx = w * 0.3, hy = h * 0.68, s = Math.min(w, h);
      glow(ctx, w * -0.05, h * 1.05, s * 0.5, 'rgba(255,230,160,0.35)');   // 왼쪽 아래 = 태양 쪽
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // 먼지 꼬리 (휨): 가운데 선을 따라 점점 넓어지는 매끈한 띠
      var up = [], dn = [], N = 24;
      for (var i = 0; i <= N; i++) {
        var k = i / N, x = hx + k * w * 0.62, y = hy - k * h * 0.5 + k * k * h * 0.3, wd = s * (0.012 + k * 0.11);
        var nx = 0.5 - k * 0.6, ny = 1, nl = Math.sqrt(nx * nx + ny * ny); nx /= nl; ny /= nl;
        up.push([x - nx * wd, y - ny * wd]); dn.push([x + nx * wd, y + ny * wd]);
      }
      var dg = ctx.createLinearGradient(hx, hy, hx + w * 0.62, hy - h * 0.2);
      dg.addColorStop(0, 'rgba(255,225,150,0.75)'); dg.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.moveTo(up[0][0], up[0][1]);
      for (var u = 1; u < up.length; u++) ctx.lineTo(up[u][0], up[u][1]);
      for (var d2 = dn.length - 1; d2 >= 0; d2--) ctx.lineTo(dn[d2][0], dn[d2][1]);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.55; ctx.strokeStyle = '#8fd0ff'; ctx.lineCap = 'round';   // 이온 꼬리 (곧음)
      for (var j = 0; j < 3; j++) { ctx.lineWidth = s * (0.018 - j * 0.004); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + w * 0.66, hy - h * 0.62 + j * 4 + Math.sin(t * 2 + j) * 2); ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = 1;
      glow(ctx, hx, hy, s * 0.13, 'rgba(230,250,255,0.9)');
      disc(ctx, hx, hy, s * 0.035, '#ffffff', '#cfefff', 0);
    },
    /* 화성 먼지 폭풍: 붉은 원반 + 주황 먼지 띠가 천천히 번짐 */
    dust: function (ctx, w, h, t) {
      bg(ctx, w, h, '#07060f', '#1a0f14'); stars(ctx, w, h, t, 40, 2);
      var s = Math.min(w, h), x = w * 0.5, y = h * 0.56, r = s * 0.36;
      disc(ctx, x, y, r, '#e27b4a', '#8a3210', 2);
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
      for (var i = 0; i < 9; i++) {
        var a = t * 0.25 + i * 0.7, px = x + Math.cos(a) * r * 0.45 * hash(i + 4), py = y + (hash(i) - 0.5) * r * 1.3;
        ctx.globalAlpha = 0.42; glow(ctx, px, py, r * (0.45 + hash(i + 2) * 0.4), 'rgba(246,190,120,0.9)');
      }
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,220,170,0.18)'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    },
    /* 소행성대 반짝임: 작은 돌들이 돌며 밝기가 오르내림 (광도 곡선) */
    belt: function (ctx, w, h, t) {
      bg(ctx, w, h, '#04060f', '#0d1330'); stars(ctx, w, h, t, 50, 3);
      var s = Math.min(w, h);
      for (var i = 0; i < 16; i++) {
        var x = (hash(i + 20) * 1.2 - 0.1) * w + Math.sin(t * 0.2 + i) * 3, y = h * (0.25 + hash(i + 30) * 0.6), r = s * (0.02 + hash(i + 40) * 0.05);
        var flick = Math.max(0, Math.sin(t * (1.5 + hash(i) * 3) + i * 2));
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (0.3 + hash(i)) + i);
        ctx.fillStyle = '#8d8a84'; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.4, r, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
        if (flick > 0.82) { ctx.globalAlpha = (flick - 0.82) / 0.18; glow(ctx, x, y, r * 4, 'rgba(255,250,220,0.9)'); ctx.fillStyle = '#fff'; ctx.fillRect(x - r * 2, y - 0.8, r * 4, 1.6); ctx.fillRect(x - 0.8, y - r * 2, 1.6, r * 4); ctx.globalAlpha = 1; }
      }
    },
    /* 달을 가진 소행성 (이다·닥틸): 감자 모양 + 작은 달이 빙글 */
    ida: function (ctx, w, h, t) {
      bg(ctx, w, h, '#05070f', '#111634'); stars(ctx, w, h, t, 50, 4);
      var s = Math.min(w, h), x = w * 0.46, y = h * 0.55;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35 + Math.sin(t * 0.3) * 0.05);
      ctx.fillStyle = '#9a8f80'; ctx.beginPath();
      ctx.moveTo(-s * 0.36, 0); ctx.bezierCurveTo(-s * 0.36, -s * 0.2, -s * 0.05, -s * 0.2, s * 0.05, -s * 0.13); ctx.bezierCurveTo(s * 0.2, -s * 0.2, s * 0.38, -s * 0.12, s * 0.36, s * 0.02);
      ctx.bezierCurveTo(s * 0.34, s * 0.17, s * 0.08, s * 0.16, 0, s * 0.12); ctx.bezierCurveTo(-s * 0.12, s * 0.2, -s * 0.36, s * 0.16, -s * 0.36, 0); ctx.closePath();
      ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = 'rgba(16,21,28,0.25)';
      [[-0.2, 0.02, 0.05], [0.1, -0.05, 0.035], [0.22, 0.04, 0.03], [-0.05, 0.07, 0.025]].forEach(function (c) { ctx.beginPath(); ctx.arc(c[0] * s, c[1] * s, c[2] * s, 0, TAU); ctx.fill(); });
      ctx.restore();
      var a = t * 0.8, mx = x + Math.cos(a) * s * 0.44, my = y + Math.sin(a) * s * 0.16;
      disc(ctx, mx, my, s * 0.03, '#c9bfae', '#6f665a', 1.5);
    },
    /* 목성 오로라: 줄무늬 원반 + 극지방 푸른 고리 (일렁임) */
    aurora: function (ctx, w, h, t) {
      bg(ctx, w, h, '#03040c', '#0b0f26'); stars(ctx, w, h, t, 45, 5);
      var s = Math.min(w, h), x = w * 0.5, y = h * 0.6, r = s * 0.38;
      disc(ctx, x, y, r, '#f0dcc0', '#a0704c', 0);
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
      var bands = ['#c9a27e', '#e8d3b5', '#b98a62', '#efdfc6', '#a8754e', '#e6cfae'];
      for (var i = 0; i < 6; i++) { ctx.fillStyle = bands[i]; ctx.globalAlpha = 0.75; ctx.fillRect(x - r, y - r * 0.55 + i * r * 0.22 + Math.sin(t * 0.3 + i) * 1.5, r * 2, r * 0.12); }
      ctx.globalAlpha = 1; ctx.restore();
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var j = 0; j < 3; j++) {
        ctx.globalAlpha = 0.45 + 0.25 * Math.sin(t * 2.2 + j * 1.7); ctx.strokeStyle = j ? '#7ad0ff' : '#c8a0ff'; ctx.lineWidth = s * (0.03 - j * 0.007);
        ctx.beginPath(); ctx.ellipse(x, y - r * 0.86, r * (0.42 + j * 0.06), r * (0.12 + j * 0.02), 0, 0, TAU); ctx.stroke();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    },
    /* 유로파 얼음 분수: 금 간 얼음 원반 + 가장자리에서 솟는 물기둥 입자 */
    plume: function (ctx, w, h, t) {
      bg(ctx, w, h, '#03050d', '#0a0e22'); stars(ctx, w, h, t, 45, 6);
      var s = Math.min(w, h), x = w * 0.5, y = h * 0.72, r = s * 0.42;
      disc(ctx, x, y, r, '#f7efe1', '#b9a78e', 2);
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
      ctx.strokeStyle = 'rgba(150,80,50,0.55)'; ctx.lineWidth = 1.6;
      for (var i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(x - r + hash(i) * r * 0.4, y - r * 0.7 + i * r * 0.25); ctx.quadraticCurveTo(x, y - r * 0.6 + i * r * 0.22 + hash(i + 5) * 20, x + r, y - r * 0.8 + i * r * 0.27); ctx.stroke(); }
      ctx.restore();
      var px = x - r * 0.55, py = y - r * 0.83;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var j = 0; j < 38; j++) {
        var k = ((t * 0.35 + hash(j)) % 1), hgt = k * s * 0.55, spread = (hash(j + 9) - 0.5) * k * s * 0.22;
        ctx.globalAlpha = 0.55 * (1 - k); ctx.fillStyle = '#dff4ff';
        ctx.beginPath(); ctx.arc(px + spread - k * s * 0.05, py - hgt, 1.5 + k * 3, 0, TAU); ctx.fill();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
  };

  function scene(ctx, id, w, h, t) { ctx.save(); (SCENES[id] || SCENES.comet)(ctx, w, h, t || 0); ctx.restore(); }

  /** 스티커 안쪽 (정사각 캔버스). got=false → 같은 그림을 어두운 실루엣으로 + 「?」 */
  function sticker(cv, id, got) {
    var g = cv.getContext('2d'), w = cv.width, h = cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    if (got) { scene(g, id, w, h, 1.3); return; }
    var o = document.createElement('canvas'); o.width = w; o.height = h;
    var og = o.getContext('2d'); scene(og, id, w, h, 1.3);
    // 배경을 지우고 밝은 부분만 남겨 실루엣으로: 밝기 → 투명도
    var d = og.getImageData(0, 0, w, h), p = d.data;
    for (var i = 0; i < p.length; i += 4) { var l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255; p[i] = 58; p[i + 1] = 68; p[i + 2] = 104; p[i + 3] = l > 0.28 ? 255 : 0; }
    og.putImageData(d, 0, 0);
    g.fillStyle = '#141a2e'; g.fillRect(0, 0, w, h);
    g.drawImage(o, 0, 0);
    g.fillStyle = '#A9B6D8'; g.font = '900 ' + Math.round(w * 0.3) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2 + 2);
  }

  SV.obsArt = { scene: scene, sticker: sticker };
})();

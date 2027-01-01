/* 버기 모험단 — 그림 (코드로만, 외부 그림 없음). 톤: 동화책 판타지 — 따뜻한 수채 물감 번짐 + 굵은 잉크 외곽선.
 * - 몬스터(오리지널 18종 + 보스 6): 종류마다 한 번 구워 두고 drawImage 로만 그림
 * - 땅: 청크(16×16 타일)마다 한 번 구움 (보이는 청크만, 최근 것 몇 장만 기억) → 매 프레임은 drawImage 몇 번
 * - 큰 나무·선인장·수정 같은 키 큰 것(타일 11)은 캐릭터와 y 순서로 섞어 그림
 * - 미니맵용 월드 그림 (타일 1칸 = 1px) */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, P = C.palette, INK = P.ink, TS = C.world.tile, H = G.world.hash;

  function el(g, x, y, rx, ry, fill, lw, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } }
  function poly(g, pts, fill, lw) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); } }
  function line(g, pts, w, col) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.lineWidth = w; g.strokeStyle = col || INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
  function shade(hex, f) {   // f<0 어둡게, f>0 밝게
    var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
    function m(c) { return Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f); }
    return 'rgb(' + m(r) + ',' + m(gg) + ',' + m(b) + ')';
  }
  function eyes(g, x, y, s, angry) {
    var M = C.mood;
    if (M && M.on) {   // 어두운 분위기: 텅 빈 눈구멍 + 안쪽의 희미한 빛 (오리지널, 핏빛 없음)
      [x - s, x + s].forEach(function (ex, k) {
        el(g, ex, y, s * 0.62, s * 0.7, '#0E0B14');
        g.save(); g.globalAlpha = 0.55; el(g, ex, y + s * 0.05, s * 0.5, s * 0.5, M.eyeGlow); g.restore();
        el(g, ex + (k ? -1 : 1) * s * 0.08, y + s * 0.08, s * 0.17, s * 0.2, M.eye);
      });
      if (angry) { line(g, [[x - s * 1.7, y - s * 1.05], [x - s * 0.35, y - s * 0.5]], s * 0.32); line(g, [[x + s * 1.7, y - s * 1.05], [x + s * 0.35, y - s * 0.5]], s * 0.32); }
      return;
    }
    el(g, x - s, y, s * 0.42, s * 0.5, INK); el(g, x + s, y, s * 0.42, s * 0.5, INK);
    el(g, x - s - s * 0.12, y - s * 0.18, s * 0.14, s * 0.14, '#fff'); el(g, x + s - s * 0.12, y - s * 0.18, s * 0.14, s * 0.14, '#fff');
    if (angry) { line(g, [[x - s * 1.6, y - s * 0.95], [x - s * 0.4, y - s * 0.55]], s * 0.3); line(g, [[x + s * 1.6, y - s * 0.95], [x + s * 0.4, y - s * 0.55]], s * 0.3); }
  }
  function blush(g, x, y, s) { if (C.mood && C.mood.on) return; el(g, x - s * 2, y + s * 0.8, s * 0.6, s * 0.35, 'rgba(232,110,110,.45)'); el(g, x + s * 2, y + s * 0.8, s * 0.6, s * 0.35, 'rgba(232,110,110,.45)'); }
  function crown(g, x, y, w) {
    poly(g, [[x - w, y], [x - w, y - w * 0.9], [x - w * 0.5, y - w * 0.45], [x, y - w * 1.1], [x + w * 0.5, y - w * 0.45], [x + w, y - w * 0.9], [x + w, y]], P.gold, w * 0.14);
    el(g, x, y - w * 0.4, w * 0.16, w * 0.16, '#E2483B');
  }

  // 어두운 분위기 색 보정: 채도 빼기 · 대비 · 곱하기 (구울 때 한 번만, 픽셀 직접)
  function grade(cv, q, opaque) {   // GPU 합성으로 (픽셀 읽기 없이: 읽으면 캔버스가 CPU 로 내려가 느려짐)
    if (!q || !C.mood || !C.mood.on) return cv;
    var g = cv.getContext('2d'), keep = null;
    if (!opaque) { keep = document.createElement('canvas'); keep.width = cv.width; keep.height = cv.height; keep.getContext('2d').drawImage(cv, 0, 0); }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'saturation'; g.globalAlpha = 1 - q.sat; g.fillStyle = '#808080'; g.fillRect(0, 0, cv.width, cv.height);
    g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(' + Math.round(q.mul[0] * 255) + ',' + Math.round(q.mul[1] * 255) + ',' + Math.round(q.mul[2] * 255) + ')'; g.fillRect(0, 0, cv.width, cv.height);
    if (q.con > 1) { g.globalCompositeOperation = 'soft-light'; g.globalAlpha = Math.min(1, (q.con - 1) * 4); g.fillStyle = '#404040'; g.fillRect(0, 0, cv.width, cv.height); }
    if (keep) { g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(keep, 0, 0); }
    g.restore();
    return cv;
  }

  // ---------- 몬스터 (몸 가운데 0, −r, 발 = y 0) ----------
  var LOOKS = {
    blob: function (g, r, c) {
      el(g, 0, -r * 0.85, r * 1.05, r * 0.85, c, r * 0.12);
      el(g, -r * 0.35, -r * 1.2, r * 0.25, r * 0.15, 'rgba(255,255,255,.5)');
      g.save(); g.translate(0, -r * 1.65); poly(g, [[0, 0], [r * 0.5, -r * 0.4], [r * 0.15, r * 0.05]], '#5EAA3E', r * 0.08); poly(g, [[0, 0], [-r * 0.45, -r * 0.3], [-r * 0.1, r * 0.08]], '#7CCB5A', r * 0.08); g.restore();
      eyes(g, 0, -r * 0.9, r * 0.22); blush(g, 0, -r * 0.9, r * 0.22);
    },
    bug: function (g, r, c, d) {
      el(g, -r * 0.75, -r * 0.5, r * 0.45, r * 0.42, shade(c, 0.15), r * 0.1);
      el(g, -r * 0.15, -r * 0.6, r * 0.52, r * 0.5, c, r * 0.1);
      for (var i = 0; i < 3; i++) line(g, [[-r * 0.9 + i * r * 0.45, -r * 0.15], [-r * 0.95 + i * r * 0.45, r * 0.05]], r * 0.09);
      el(g, r * 0.55, -r * 0.85, r * 0.55, r * 0.52, '#E8C890', r * 0.1);
      g.beginPath(); g.ellipse(r * 0.55, -r * 1.15, r * 0.62, r * 0.38, 0, Math.PI, 0); g.closePath(); g.fillStyle = shade(c, -0.35); g.fill(); g.lineWidth = r * 0.1; g.strokeStyle = INK; g.stroke();
      line(g, [[r * 0.55, -r * 1.52], [r * 0.62, -r * 1.7]], r * 0.1);
      eyes(g, r * 0.58, -r * 0.78, r * 0.16, d.boss);
      if (d.crown) crown(g, r * 0.55, -r * 1.52, r * 0.34);
    },
    cap: function (g, r, c) {
      poly(g, [[-r * 0.45, 0], [-r * 0.38, -r * 0.9], [r * 0.38, -r * 0.9], [r * 0.45, 0]], '#F6E7C8', r * 0.1);
      eyes(g, 0, -r * 0.48, r * 0.15);
      g.beginPath(); g.ellipse(0, -r * 0.9, r * 1.0, r * 0.72, 0, Math.PI, 0); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = r * 0.12; g.strokeStyle = INK; g.stroke();
      el(g, -r * 0.45, -r * 1.18, r * 0.17, r * 0.13, '#fff'); el(g, r * 0.25, -r * 1.38, r * 0.2, r * 0.15, '#fff'); el(g, r * 0.6, -r * 1.05, r * 0.12, r * 0.1, '#fff');
    },
    bear: function (g, r, c, d) {
      var dk = shade(c, -0.25);
      el(g, -r * 0.62, -r * 1.55, r * 0.28, r * 0.28, c, r * 0.1); el(g, r * 0.62, -r * 1.55, r * 0.28, r * 0.28, c, r * 0.1);
      el(g, 0, -r * 0.9, r * 1.0, r * 0.92, c, r * 0.12);
      if (!d.boss) { el(g, -r * 0.55, -r * 0.45, r * 0.3, r * 0.2, dk); el(g, r * 0.5, -r * 1.35, r * 0.25, r * 0.14, dk); }
      else { el(g, -r * 0.5, -r * 0.5, r * 0.3, r * 0.2, '#CFE6F2'); el(g, r * 0.55, -r * 0.4, r * 0.22, r * 0.15, '#CFE6F2'); }
      el(g, 0, -r * 0.72, r * 0.42, r * 0.3, shade(c, 0.35), r * 0.08);
      el(g, 0, -r * 0.82, r * 0.12, r * 0.09, INK);
      eyes(g, 0, -r * 1.1, r * 0.2, d.boss);
      if (d.crown) crown(g, 0, -r * 1.72, r * 0.4);
    },
    spiky: function (g, r, c) {
      var pts = [];
      for (var i = 0; i <= 8; i++) { var a = Math.PI * (1.05 + i * 0.11); pts.push([Math.cos(a) * r * 1.0 - r * 0.1, -r * 0.8 + Math.sin(a) * r * 0.9]); pts.push([Math.cos(a + 0.055) * r * 1.4 - r * 0.1, -r * 0.8 + Math.sin(a + 0.055) * r * 1.25]); }
      pts.push([r * 0.6, -r * 0.4]); pts.push([-r * 1.0, -r * 0.3]);
      poly(g, pts, shade(c, -0.25), r * 0.09);
      el(g, 0, -r * 0.65, r * 0.95, r * 0.65, c, r * 0.1);
      el(g, r * 0.55, -r * 0.6, r * 0.45, r * 0.4, '#E8C890', r * 0.08);
      el(g, r * 0.95, -r * 0.6, r * 0.1, r * 0.1, INK);
      eyes(g, r * 0.5, -r * 0.75, r * 0.12);
    },
    moth: function (g, r, c) {
      el(g, -r * 0.7, -r * 1.25, r * 0.7, r * 0.5, shade(c, 0.2), r * 0.1, -0.4); el(g, r * 0.7, -r * 1.25, r * 0.7, r * 0.5, shade(c, 0.2), r * 0.1, 0.4);
      el(g, -r * 0.55, -r * 0.7, r * 0.45, r * 0.35, c, r * 0.1, 0.3); el(g, r * 0.55, -r * 0.7, r * 0.45, r * 0.35, c, r * 0.1, -0.3);
      el(g, -r * 0.75, -r * 1.3, r * 0.18, r * 0.18, '#E2603C'); el(g, r * 0.75, -r * 1.3, r * 0.18, r * 0.18, '#E2603C');
      el(g, 0, -r * 1.0, r * 0.28, r * 0.6, '#FFF2A8', r * 0.1);
      line(g, [[-r * 0.1, -r * 1.55], [-r * 0.35, -r * 1.95]], r * 0.07); line(g, [[r * 0.1, -r * 1.55], [r * 0.35, -r * 1.95]], r * 0.07);
      eyes(g, 0, -r * 1.25, r * 0.1);
    },
    mole: function (g, r, c) {
      el(g, 0, -r * 0.15, r * 1.2, r * 0.3, '#E8C583', r * 0.08);
      el(g, 0, -r * 0.8, r * 0.85, r * 0.8, c, r * 0.11);
      el(g, 0, -r * 0.62, r * 0.5, r * 0.36, shade(c, 0.35));
      el(g, 0, -r * 0.75, r * 0.2, r * 0.15, '#F29A9A', r * 0.07);
      eyes(g, 0, -r * 1.08, r * 0.14);
      line(g, [[-r * 0.75, -r * 0.35], [-r * 0.95, -r * 0.2]], r * 0.12); line(g, [[r * 0.75, -r * 0.35], [r * 0.95, -r * 0.2]], r * 0.12);
    },
    cactus: function (g, r, c) {
      function arm(x, y, s) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * r * 0.55, y, x + s * r * 0.55, y - r * 0.5); g.lineWidth = r * 0.42; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = r * 0.26; g.strokeStyle = c; g.stroke(); }
      arm(-r * 0.4, -r * 0.8, -1); arm(r * 0.4, -r * 1.05, 1);
      g.beginPath(); g.moveTo(-r * 0.5, 0); g.lineTo(-r * 0.5, -r * 1.3); g.quadraticCurveTo(0, -r * 1.95, r * 0.5, -r * 1.3); g.lineTo(r * 0.5, 0); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = r * 0.1; g.strokeStyle = INK; g.stroke();
      for (var i = 0; i < 6; i++) el(g, (i % 2 ? 0.25 : -0.25) * r, -r * (0.3 + i * 0.2), r * 0.04, r * 0.04, '#F6E7C8');
      el(g, 0, -r * 1.72, r * 0.22, r * 0.16, '#F28AB0', r * 0.06);
      eyes(g, 0, -r * 1.12, r * 0.13);
    },
    scorp: function (g, r, c) {
      line(g, [[r * 0.5, -r * 0.5], [r * 0.95, -r * 1.1], [r * 0.6, -r * 1.6], [r * 0.15, -r * 1.55]], r * 0.36); line(g, [[r * 0.5, -r * 0.5], [r * 0.95, -r * 1.1], [r * 0.6, -r * 1.6], [r * 0.15, -r * 1.55]], r * 0.2, c);
      poly(g, [[r * 0.15, -r * 1.65], [-r * 0.2, -r * 1.45], [r * 0.15, -r * 1.35]], '#F2C84B', r * 0.07);
      el(g, 0, -r * 0.45, r * 0.85, r * 0.42, c, r * 0.1);
      for (var i = 0; i < 3; i++) line(g, [[-r * 0.2 + i * r * 0.3, -r * 0.1], [-r * 0.3 + i * r * 0.3, r * 0.05]], r * 0.08);
      el(g, -r * 1.0, -r * 0.55, r * 0.3, r * 0.2, shade(c, 0.1), r * 0.08); el(g, -r * 1.0, -r * 0.3, r * 0.28, r * 0.16, shade(c, 0.1), r * 0.08);
      eyes(g, -r * 0.35, -r * 0.55, r * 0.11);
    },
    crab: function (g, r, c) {
      el(g, -r * 1.0, -r * 0.7, r * 0.32, r * 0.26, '#D9806A', r * 0.09); el(g, r * 1.0, -r * 0.7, r * 0.32, r * 0.26, '#D9806A', r * 0.09);
      g.beginPath(); g.ellipse(0, -r * 0.45, r * 0.95, r * 0.85, 0, Math.PI, 0); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = r * 0.11; g.strokeStyle = INK; g.stroke();
      el(g, -r * 0.35, -r * 0.85, r * 0.22, r * 0.14, shade(c, -0.2)); el(g, r * 0.35, -r * 0.65, r * 0.2, r * 0.12, shade(c, -0.2)); el(g, -r * 0.2, -r * 1.05, r * 0.16, r * 0.1, shade(c, 0.3));
      el(g, 0, -r * 0.3, r * 0.8, r * 0.22, '#D9806A', r * 0.08);
      line(g, [[-r * 0.2, -r * 0.4], [-r * 0.25, -r * 0.6]], r * 0.06); line(g, [[r * 0.2, -r * 0.4], [r * 0.25, -r * 0.6]], r * 0.06);
      eyes(g, 0, -r * 0.62, r * 0.12);
    },
    bat: function (g, r, c) {
      line(g, [[0, -r * 0.7], [0, -r * 0.15], [r * 0.25, 0], [r * 0.4, -r * 0.2]], r * 0.12);
      var pts = [[-r * 1.15, -r * 0.8]];
      for (var i = 0; i <= 4; i++) { var x = -r * 1.15 + i * r * 0.575; pts.push([x + r * 0.29, -r * 0.62]); pts.push([x + r * 0.575, -r * 0.8]); }
      pts.push([r * 0.2, -r * 1.75]); pts.push([-r * 0.2, -r * 1.75]);
      g.beginPath(); g.moveTo(-r * 1.15, -r * 0.8); g.quadraticCurveTo(-r * 1.0, -r * 1.8, 0, -r * 1.85); g.quadraticCurveTo(r * 1.0, -r * 1.8, r * 1.15, -r * 0.8);
      for (var j = 4; j >= 0; j--) { var xx = -r * 1.15 + j * r * 0.575; g.quadraticCurveTo(xx + r * 0.29, -r * 1.05, xx, -r * 0.8); }
      g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = r * 0.1; g.strokeStyle = INK; g.stroke();
      poly(g, [[-r * 0.45, -r * 1.65], [-r * 0.3, -r * 2.1], [-r * 0.1, -r * 1.75]], c, r * 0.08); poly(g, [[r * 0.45, -r * 1.65], [r * 0.3, -r * 2.1], [r * 0.1, -r * 1.75]], c, r * 0.08);
      eyes(g, 0, -r * 1.3, r * 0.16); void pts;
    },
    golem: function (g, r, c, d) {
      var dk = shade(c, -0.3), lt = shade(c, 0.35);
      if (d.boss) { [[-0.5, 1.9, 0.35], [0, 2.2, 0.45], [0.5, 1.9, 0.35]].forEach(function (f) { poly(g, [[r * (f[0] - f[2]), -r * 1.55], [r * f[0], -r * f[1]], [r * (f[0] + f[2]), -r * 1.55]], '#F2A83E', r * 0.07); poly(g, [[r * (f[0] - f[2] * 0.5), -r * 1.55], [r * f[0], -r * (f[1] - 0.3)], [r * (f[0] + f[2] * 0.5), -r * 1.55]], '#FFE38A'); }); }
      poly(g, [[-r * 0.9, -r * 0.2], [-r * 1.1, -r * 0.9], [-r * 0.7, -r * 1.2], [-r * 0.5, -r * 0.4]], dk, r * 0.09);
      poly(g, [[r * 0.9, -r * 0.2], [r * 1.1, -r * 0.9], [r * 0.7, -r * 1.2], [r * 0.5, -r * 0.4]], dk, r * 0.09);
      poly(g, [[-r * 0.65, 0], [-r * 0.8, -r * 1.2], [-r * 0.2, -r * 1.65], [r * 0.5, -r * 1.5], [r * 0.8, -r * 0.9], [r * 0.6, 0]], c, r * 0.11);
      poly(g, [[-r * 0.2, -r * 1.65], [r * 0.05, -r * 1.1], [r * 0.5, -r * 1.5]], lt);
      poly(g, [[-r * 0.65, 0], [-r * 0.3, -r * 0.5], [r * 0.6, 0]], dk);
      el(g, -r * 0.25, -r * 1.0, r * 0.13, r * 0.13, d.boss ? '#FFE38A' : '#F6FDFF', r * 0.06); el(g, r * 0.25, -r * 1.0, r * 0.13, r * 0.13, d.boss ? '#FFE38A' : '#F6FDFF', r * 0.06);
      if (d.crown) crown(g, 0, -r * 1.55, r * 0.32);
    },
    bunny: function (g, r, c) {
      el(g, -r * 0.35, -r * 1.75, r * 0.2, r * 0.6, c, r * 0.09, -0.15); el(g, r * 0.35, -r * 1.75, r * 0.2, r * 0.6, c, r * 0.09, 0.15);
      el(g, -r * 0.35, -r * 1.75, r * 0.08, r * 0.4, '#F4B8C4', 0, -0.15); el(g, r * 0.35, -r * 1.75, r * 0.08, r * 0.4, '#F4B8C4', 0, 0.15);
      el(g, 0, -r * 0.85, r * 0.95, r * 0.85, c, r * 0.11);
      el(g, -r * 0.4, -r * 1.2, r * 0.25, r * 0.15, '#fff');
      eyes(g, 0, -r * 0.95, r * 0.18); blush(g, 0, -r * 0.95, r * 0.18);
      el(g, 0, -r * 0.72, r * 0.08, r * 0.06, '#F29A9A');
    },
    penguin: function (g, r, c) {
      el(g, -r * 0.3, -r * 0.05, r * 0.28, r * 0.12, '#F2A83E', r * 0.07); el(g, r * 0.3, -r * 0.05, r * 0.28, r * 0.12, '#F2A83E', r * 0.07);
      el(g, 0, -r * 0.95, r * 0.8, r * 0.95, c, r * 0.11);
      el(g, 0, -r * 0.8, r * 0.55, r * 0.7, '#F4F8FB');
      el(g, -r * 0.8, -r * 0.85, r * 0.22, r * 0.5, shade(c, -0.15), r * 0.08, 0.3); el(g, r * 0.8, -r * 0.85, r * 0.22, r * 0.5, shade(c, -0.15), r * 0.08, -0.3);
      poly(g, [[-r * 0.22, -r * 1.25], [0, -r * 0.95], [r * 0.22, -r * 1.25]], '#F2A83E', r * 0.07); poly(g, [[-r * 0.08, -r * 1.05], [0, -r * 0.95], [r * 0.08, -r * 1.05]], '#BFE3F2');
      eyes(g, 0, -r * 1.42, r * 0.15);
    },
    fox: function (g, r, c) {
      g.beginPath(); g.moveTo(-r * 0.6, -r * 0.5); g.quadraticCurveTo(-r * 1.6, -r * 0.6, -r * 1.3, -r * 1.4); g.quadraticCurveTo(-r * 1.0, -r * 0.8, -r * 0.5, -r * 0.8); g.closePath(); g.fillStyle = shade(c, 0.3); g.fill(); g.lineWidth = r * 0.09; g.strokeStyle = INK; g.stroke();
      el(g, -r * 0.1, -r * 0.6, r * 0.75, r * 0.5, c, r * 0.1);
      poly(g, [[r * 0.25, -r * 1.35], [r * 0.35, -r * 1.85], [r * 0.6, -r * 1.4]], c, r * 0.08); poly(g, [[r * 0.75, -r * 1.35], [r * 0.95, -r * 1.85], [r * 1.05, -r * 1.3]], c, r * 0.08);
      el(g, r * 0.65, -r * 1.05, r * 0.5, r * 0.42, c, r * 0.1);
      poly(g, [[r * 0.95, -r * 1.0], [r * 1.4, -r * 0.9], [r * 0.95, -r * 0.75]], '#F4F8FB', r * 0.07);
      el(g, r * 1.38, -r * 0.9, r * 0.07, r * 0.07, INK);
      eyes(g, r * 0.7, -r * 1.12, r * 0.11);
    },
    sala: function (g, r, c, d) {
      line(g, [[-r * 0.6, -r * 0.5], [-r * 1.3, -r * 0.3], [-r * 1.55, -r * 0.65]], r * 0.36); line(g, [[-r * 0.6, -r * 0.5], [-r * 1.3, -r * 0.3], [-r * 1.55, -r * 0.65]], r * 0.22, c);
      [[-0.5, 1], [0.4, 1]].forEach(function (l) { line(g, [[r * l[0], -r * 0.3], [r * (l[0] - 0.15), 0]], r * 0.16); line(g, [[r * l[0], -r * 0.3], [r * (l[0] - 0.15), 0]], r * 0.08, c); });
      el(g, 0, -r * 0.55, r * 0.9, r * 0.42, c, r * 0.1);
      el(g, r * 0.75, -r * 0.8, r * 0.45, r * 0.38, c, r * 0.1);
      [[-0.4, -0.65], [0, -0.75], [0.3, -0.55]].forEach(function (s) { el(g, r * s[0], r * s[1], r * 0.1, r * 0.08, '#FFE38A'); });
      eyes(g, r * 0.8, -r * 1.0, r * 0.12, d.boss);
      if (d.crown) crown(g, r * 0.75, -r * 1.12, r * 0.3);
    },
    lava: function (g, r, c) {
      g.beginPath(); g.moveTo(-r * 0.95, 0); g.quadraticCurveTo(-r * 1.1, -r * 1.2, 0, -r * 1.55); g.quadraticCurveTo(r * 1.1, -r * 1.2, r * 0.95, 0); g.closePath();
      g.fillStyle = c; g.fill(); g.lineWidth = r * 0.11; g.strokeStyle = INK; g.stroke();
      el(g, 0, -r * 0.7, r * 0.5, r * 0.4, '#FFE38A');
      line(g, [[-r * 0.6, -r * 1.0], [-r * 0.3, -r * 1.2], [-r * 0.4, -r * 0.8]], r * 0.07, '#7A3A22'); line(g, [[r * 0.5, -r * 0.4], [r * 0.7, -r * 0.7]], r * 0.07, '#7A3A22');
      eyes(g, 0, -r * 0.85, r * 0.14);
    },
    crow: function (g, r, c) {
      el(g, -r * 0.45, -r * 0.9, r * 0.75, r * 0.32, shade(c, -0.15), r * 0.09, -0.5);
      el(g, 0, -r * 0.75, r * 0.7, r * 0.6, c, r * 0.1);
      el(g, r * 0.5, -r * 1.2, r * 0.42, r * 0.38, c, r * 0.1);
      poly(g, [[r * 0.82, -r * 1.25], [r * 1.35, -r * 1.12], [r * 0.82, -r * 1.02]], '#F2C84B', r * 0.07);
      el(g, r * 0.6, -r * 1.28, r * 0.11, r * 0.11, '#F2A83E', r * 0.05);
      line(g, [[-r * 0.1, -r * 0.2], [-r * 0.15, 0]], r * 0.08); line(g, [[r * 0.2, -r * 0.2], [r * 0.25, 0]], r * 0.08);
    },
    tree: function (g, r) {
      line(g, [[-r * 0.5, -r * 0.9], [-r * 1.15, -r * 1.25]], r * 0.22); line(g, [[-r * 0.5, -r * 0.9], [-r * 1.15, -r * 1.25]], r * 0.13, '#8E5A39');
      line(g, [[r * 0.5, -r * 0.9], [r * 1.15, -r * 1.35]], r * 0.22); line(g, [[r * 0.5, -r * 0.9], [r * 1.15, -r * 1.35]], r * 0.13, '#8E5A39');
      poly(g, [[-r * 0.65, 0], [-r * 0.55, -r * 1.3], [r * 0.55, -r * 1.3], [r * 0.65, 0]], '#9C6B45', r * 0.1);
      [[-0.7, -1.55, 0.55], [0.1, -1.75, 0.65], [0.75, -1.5, 0.5], [-0.2, -1.35, 0.5]].forEach(function (b) { el(g, r * b[0], r * b[1], r * b[2], r * b[2] * 0.8, '#5F8A48', r * 0.09); });
      el(g, 0.0, -r * 0.55, r * 0.45, r * 0.2, '#7FAE6A');
      eyes(g, 0, -r * 0.85, r * 0.14, true);
      line(g, [[-r * 0.2, -r * 0.5], [0, -r * 0.58], [r * 0.2, -r * 0.5]], r * 0.07);
    },
    turtle: function (g, r, c) {
      el(g, -r * 0.65, -r * 0.1, r * 0.25, r * 0.15, '#9BCF8A', r * 0.08); el(g, r * 0.65, -r * 0.1, r * 0.25, r * 0.15, '#9BCF8A', r * 0.08);
      el(g, r * 1.0, -r * 0.55, r * 0.35, r * 0.3, '#9BCF8A', r * 0.09);
      eyes(g, r * 1.05, -r * 0.62, r * 0.1, true);
      g.beginPath(); g.ellipse(0, -r * 0.35, r * 1.0, r * 0.85, 0, Math.PI, 0); g.closePath(); g.fillStyle = '#5E8FA0'; g.fill(); g.lineWidth = r * 0.11; g.strokeStyle = INK; g.stroke();
      [[-0.55, 0.8, 0.22], [-0.1, 1.15, 0.28], [0.4, 0.95, 0.24], [0.05, 0.7, 0.18]].forEach(function (s) { poly(g, [[r * (s[0] - s[2]), -r * 0.5], [r * s[0], -r * (0.5 + s[1])], [r * (s[0] + s[2]), -r * 0.5]], c, r * 0.07); poly(g, [[r * (s[0] - s[2] * 0.4), -r * 0.6], [r * s[0], -r * (0.5 + s[1] * 0.85)], [r * s[0], -r * 0.6]], '#E8FBFF'); });
    }
  };
  var mobBaked = {}, MB = 3;
  function mobSprite(type) {
    if (mobBaked[type]) return mobBaked[type];
    // v0.4: 다크 판타지 몬스터 (js/monsters.js). 보통 몹은 그림을 1.3배로 키워 위협감 (부딪힘 반지름 r 은 그대로)
    var d = C.mobs[type], r = d.r, NEW = G.MONSTERS && G.MONSTERS.looks[d.look], vs = NEW ? (d.boss ? 1.05 : 1.3) : 1;
    var w = Math.ceil(r * (NEW ? 4.4 : 3.6) * vs), h = Math.ceil(r * (NEW ? 3.6 : 3.0) * vs), ay = h - r * 0.25 * vs;
    var cv = document.createElement('canvas'); cv.width = w * MB; cv.height = h * MB;
    var g = cv.getContext('2d'); g.scale(MB, MB); g.translate(w / 2, ay); g.scale(vs, vs);
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (NEW) G.MONSTERS.eyes();
    try { (NEW || LOOKS[d.look] || LOOKS.blob)(g, r, d.color, d); } catch (e) { el(g, 0, -r, r, r, d.color, 2); }
    var eyesAt = NEW ? G.MONSTERS.eyes().map(function (q) { return [q[0] * vs, q[1] * vs, q[2] * vs]; }) : [];
    var top = eyesAt.length ? Math.min.apply(null, eyesAt.map(function (q) { return q[1]; })) : -r * 2;
    grade(cv, C.mood && C.mood.mob);
    // v0.4 빈 가장자리 잘라내기 (한 번만): 그릴 넓이가 줄어 몹 60마리에도 가벼움
    var ax0 = w / 2, ay0 = ay;
    try {
      var id = g.getImageData(0, 0, cv.width, cv.height).data, x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
      for (var yy = 0; yy < cv.height; yy++) for (var xx = 0; xx < cv.width; xx++) if (id[(yy * cv.width + xx) * 4 + 3] > 6) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      if (x1 >= x0) {
        x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(cv.width - 1, x1 + 2); y1 = Math.min(cv.height - 1, y1 + 2);
        var cw = x1 - x0 + 1, ch = y1 - y0 + 1;
        if (cw * ch < cv.width * cv.height * 0.92) { var c2 = document.createElement('canvas'); c2.width = cw; c2.height = ch; c2.getContext('2d').drawImage(cv, -x0, -y0); cv = c2; ax0 -= x0 / MB; ay0 -= y0 / MB; w = cw / MB; h = ch / MB; }
      }
    } catch (e) { /* file:// 등에서 못 읽으면 그대로 */ }
    mobBaked[type] = { cv: cv, w: w, h: h, ax: ax0, ay: ay0, eyes: eyesAt, vs: vs, top: Math.min(top - r * 0.6, -r * 2) };
    return mobBaked[type];
  }

  // ---------- 키 큰 것 (타일 11) ----------
  var TALL = {
    tree: function (g, s) {   // v0.4: 뒤틀린 죽은 나무 (잎 대신 성긴 검푸른 잎 몇 덩이)
      poly(g, [[-6, 0], [-3, -18], [-6, -30], [-1, -42], [2, -30], [5, -18], [7, 0]], '#3A2E28', 2.2);
      [[-3, -24, -16, -36, -22, -34], [1, -30, 12, -44, 18, -42], [-1, -38, -8, -52], [2, -36, 6, -54, 10, -56], [4, -20, 14, -26]].forEach(function (b) { var pts = []; for (var i = 0; i < b.length; i += 2) pts.push([b[i], b[i + 1]]); line(g, pts, 4.2); line(g, pts, 2, '#3A2E28'); });
      if (s) [[-16, -38, 7], [12, -46, 8], [4, -54, 6]].forEach(function (b) { el(g, b[0], b[1], b[2], b[2] * 0.7, '#2E3A30', 1.6); });
    },
    pine: function (g) { poly(g, [[-4, 0], [-4, -10], [4, -10], [4, 0]], '#3A2E28', 2.2); poly(g, [[-18, -10], [-8, -18], [0, -36], [8, -18], [18, -10]], '#1E3430', 2.2); poly(g, [[-14, -24], [-5, -32], [0, -52], [5, -32], [14, -24]], '#24403A', 2.2); line(g, [[0, -10], [0, -48]], 1.4, '#3A2E28'); },
    cactus: function (g) { LOOKS.cactus(g, 13, '#5FAF6A'); },
    crystal: function (g, s) { var c = s ? '#B79CFF' : '#9FE0F0'; poly(g, [[-12, 0], [-14, -22], [-6, -34], [-2, -4]], shade(c, -0.15), 2.5); poly(g, [[-4, 0], [0, -46], [8, -30], [8, 0]], c, 2.5); poly(g, [[6, 0], [14, -18], [18, 0]], shade(c, 0.25), 2.5); poly(g, [[-1, -6], [0, -40], [3, -10]], 'rgba(255,255,255,.55)'); },
    pillar: function (g) { poly(g, [[-13, 0], [-6, -40], [0, -48], [6, -40], [13, 0]], '#8C8497', 2.5); line(g, [[-4, -10], [-2, -34]], 3, 'rgba(255,255,255,.3)'); },
    icepine: function (g) { poly(g, [[-4, 0], [-4, -10], [4, -10], [4, 0]], '#7A6A60', 2.5); poly(g, [[-18, -10], [0, -34], [18, -10]], '#7FB4A8', 2.5); poly(g, [[-14, -24], [0, -50], [14, -24]], '#93C7BA', 2.5); poly(g, [[-10, -24], [0, -48], [6, -36]], '#F4F8FB'); },
    icicle: function (g) { poly(g, [[-12, 0], [-4, -40], [2, -8], [6, -30], [12, 0]], '#BFE3F2', 2.5); poly(g, [[-6, -4], [-4, -32], [-1, -6]], 'rgba(255,255,255,.7)'); },
    vent: function (g) { poly(g, [[-16, 0], [-8, -22], [8, -22], [16, 0]], '#5E423C', 2.5); el(g, 0, -22, 8, 3, '#F28A2E', 2); }
  };
  var tallBaked = {};
  function tallSprite(kind, v) {
    var key = kind + (v ? 1 : 0); if (tallBaked[key]) return tallBaked[key];
    var w = 48, h = 60, cv = document.createElement('canvas'); cv.width = w * MB; cv.height = h * MB;
    var g = cv.getContext('2d'); g.scale(MB, MB); g.translate(w / 2, h - 4); g.lineJoin = 'round'; g.lineCap = 'round';
    (TALL[kind] || TALL.tree)(g, v);
    grade(cv, C.mood && C.mood.tall);
    tallBaked[key] = { cv: cv, w: w, h: h, ax: w / 2, ay: h - 4 };
    return tallBaked[key];
  }
  function tallKind(ri, tx, ty) {
    var rg = C.regions[ri]; if (!rg) return 'tree';
    var list = rg.block === 'trees' ? rg.tall.concat(['tree', 'tree']) : rg.tall;
    return list[Math.floor(H(tx, ty, 77) * list.length)];
  }

  // ---------- 땅 청크 굽기 ----------
  var BK = 1.2, cache = {}, order = [], MAXC = 16;   // 청크 1장 ≈ 615px² ≈ 1.5MB, 최대 16장 ≈ 24MB (이전 1.5배·14장 ≈ 33MB)
  var WATER = { meadow: '#86C6DE', forest: '#6FAFC8', desert: '#7CC3D6', cave: '#5C7FA6', ice: '#A9DDEE', volcano: '#4E6A86', town: '#86C6DE' };
  var ROCK = { meadow: '#A9A39A', forest: '#8F8A7E', desert: '#D8A06A', cave: '#7A7190', ice: '#C3D2DC', volcano: '#3E302E', town: '#A9A39A' };
  var ROAD = { meadow: '#D9C9A0', forest: '#C9B07E', desert: '#F6E2B4', cave: '#A79FB2', ice: '#F4FAFC', volcano: '#9A7A6C' };
  function regId(ri) { return ri === 6 ? 'town' : C.regions[ri] ? C.regions[ri].id : 'meadow'; }
  function floorCol(ri, tx, ty) {
    if (ri === 6) return C.town.color;
    var f = C.regions[ri].floor; return f[Math.floor(H(tx, ty, 5) * f.length)];
  }
  function bakeChunk(Wd, cx, cy) {
    var cs = Wd.chunk, px = cs * TS, cv = document.createElement('canvas');
    cv.width = Math.ceil(px * BK); cv.height = Math.ceil(px * BK);
    var g = cv.getContext('2d'); g.scale(BK, BK); g.translate(-cx * px, -cy * px);
    var x0 = cx * cs - 1, y0 = cy * cs - 1, x1 = (cx + 1) * cs + 1, y1 = (cy + 1) * cs + 1, tx, ty, i, T = Wd.T, R = Wd.R, cols = Wd.cols;
    function at(x, y) { return x < 0 || y < 0 || x >= cols || y >= Wd.rows ? -1 : y * cols + x; }
    // 1) 바닥: 겹친 둥근 물감 → 지역 경계가 자연스럽게 섞임
    // 밑칠: 칸마다 그 지역 기준색 (청크 하나 색으로 칠하면 지역 경계에서 청크 모서리가 곧은 선으로 보임)
    for (ty = cy * cs; ty < (cy + 1) * cs; ty++) for (tx = cx * cs; tx < (cx + 1) * cs; tx++) {
      i = at(tx, ty); if (i < 0) continue;
      g.fillStyle = R[i] === 6 ? C.town.color : C.regions[R[i]].floor[0]; g.fillRect(tx * TS, ty * TS, TS + 0.5, TS + 0.5);
    }
    for (ty = y0; ty <= y1; ty++) for (tx = x0; tx <= x1; tx++) {
      i = at(tx, ty); if (i < 0) continue;
      var jx = (H(tx, ty, 9) - 0.5) * 10, jy = (H(tx, ty, 10) - 0.5) * 10;
      g.fillStyle = floorCol(R[i], tx, ty);
      g.globalAlpha = R[i] === 6 ? 1 : 0.55;   // 물감처럼 옅게 겹침 (지역 경계도 부드럽게 섞임)
      g.beginPath(); g.arc((tx + 0.5) * TS + jx, (ty + 0.5) * TS + jy, TS * 0.95, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // 2) 물감 번짐 (큰 얼룩 몇 개)
    // 얼룩은 그 청크 것 + 이웃 8청크 것을 같이 그림 (청크 경계에서 얼룩이 잘려 이음매가 보이지 않게)
    for (var nb = 0; nb < 9; nb++) for (var b = 0; b < 7; b++) {
      var qx = cx + (nb % 3) - 1, qy = cy + Math.floor(nb / 3) - 1;
      var bx = (qx + H(qx, qy, 30 + b)) * px, by = (qy + H(qx, qy, 40 + b)) * px, br = 60 + H(qx, qy, 50 + b) * 120;
      if (bx + br < cx * px || bx - br > (cx + 1) * px || by + br < cy * px || by - br > (cy + 1) * px) continue;
      var ri0 = R[at(Math.floor(bx / TS), Math.floor(by / TS))] || 0, base = floorCol(ri0, b, b);
      var gr = g.createRadialGradient(bx, by, 0, bx, by, br);
      gr.addColorStop(0, b % 2 ? shadeA(base, -0.18, 0.35) : shadeA(base, 0.25, 0.3)); gr.addColorStop(1, shadeA(base, 0, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
    }
    // 3) 길·마을·쉼터 바닥
    var roadC = {};
    for (ty = y0; ty <= y1; ty++) for (tx = x0; tx <= x1; tx++) {
      i = at(tx, ty); if (i < 0) continue;
      var t = T[i], cxp = (tx + 0.5) * TS, cyp = (ty + 0.5) * TS;
      if (t === 1) { var rc = ROAD[regId(R[i])] || ROAD.meadow; (roadC[rc] = roadC[rc] || []).push(cxp, cyp); }   // v0.5 길: 한 경로로 모아 옅게 (솜구름 테두리가 어둠과 겹쳐 지저분하지 않게)   // v0.5 길: 한 경로로 모아 옅게 (솜구름 테두리가 어둠과 겹쳐 지저분하지 않게)
      else if (t === 2) { g.fillStyle = '#E8D6A8'; g.fillRect(tx * TS - 1, ty * TS - 1, TS + 2, TS + 2); }
      else if (t === 4) { g.fillStyle = '#E2C994'; g.beginPath(); g.arc(cxp, cyp, TS * 0.8, 0, Math.PI * 2); g.fill(); }
    }
    for (var rk in roadC) { var rl = roadC[rk]; g.fillStyle = rk; g.globalAlpha = 0.55; g.beginPath(); for (var ri2 = 0; ri2 < rl.length; ri2 += 2) { g.moveTo(rl[ri2] + TS * 0.62, rl[ri2 + 1]); g.arc(rl[ri2], rl[ri2 + 1], TS * 0.62, 0, Math.PI * 2); } g.fill(); g.globalAlpha = 1; }
    // 마을 돌길 무늬
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(43,33,24,.22)';
    for (ty = y0; ty <= y1; ty++) for (tx = x0; tx <= x1; tx++) {
      i = at(tx, ty); if (i < 0 || T[i] !== 2) continue;
      for (var s = 0; s < 3; s++) { var sx = tx * TS + 4 + H(tx, ty, 60 + s) * 20, sy = ty * TS + 4 + H(tx, ty, 70 + s) * 20; rr(g, sx, sy, 9, 7, 3); g.fillStyle = s % 2 ? '#F0E2BC' : '#DCC796'; g.fill(); g.stroke(); }
    }
    // 4) 물·용암·바위·세상 끝: 잉크 원 먼저 크게 → 색 원 작게 = 덩어리 둘레만 외곽선
    function blobs(code, inkR, fillR, colFn, inner) {
      var list = [];
      for (ty = y0; ty <= y1; ty++) for (tx = x0; tx <= x1; tx++) { i = at(tx, ty); if (i >= 0 && T[i] === code) list.push([tx, ty, i]); }
      if (!list.length) return;
      g.fillStyle = code === 3 ? '#7A3A22' : INK;
      list.forEach(function (q) { g.beginPath(); g.arc((q[0] + 0.5) * TS, (q[1] + 0.5) * TS, TS * inkR, 0, Math.PI * 2); g.fill(); });
      list.forEach(function (q) { g.fillStyle = colFn(q[2]); g.beginPath(); g.arc((q[0] + 0.5) * TS, (q[1] + 0.5) * TS, TS * fillR, 0, Math.PI * 2); g.fill(); });
      if (inner) list.forEach(function (q) { inner(q[0], q[1], q[2]); });
    }
    blobs(13, 0.82, 0.76, function () { return '#6E9BC0'; }, function (x, y) { if (H(x, y, 3) < 0.25) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc((x + 0.5) * TS, (y + 0.5) * TS, 7, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } });
    blobs(10, 0.8, 0.74, function (i2) { return WATER[regId(R[i2])]; }, function (x, y) { if (H(x, y, 4) < 0.22) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.arc((x + 0.5) * TS, (y + 0.5) * TS, 8, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } });
    blobs(3, 0.78, 0.7, function () { return '#FF7A2F'; }, function (x, y) { g.fillStyle = 'rgba(255,227,138,.8)'; g.beginPath(); g.arc((x + 0.5) * TS + (H(x, y, 6) - 0.5) * 10, (y + 0.5) * TS + (H(x, y, 7) - 0.5) * 10, 6, 0, Math.PI * 2); g.fill(); });
    blobs(12, 0.74, 0.66, function (i2) { return ROCK[regId(R[i2])]; }, function (x, y, i2) { g.fillStyle = shadeA(ROCK[regId(R[i2])], 0.3, 0.9); g.beginPath(); g.arc((x + 0.38) * TS, (y + 0.36) * TS, TS * 0.2, 0, Math.PI * 2); g.fill(); });
    // 5) 작은 꾸밈 (밟고 지나감)
    for (ty = cy * cs; ty < (cy + 1) * cs; ty++) for (tx = cx * cs; tx < (cx + 1) * cs; tx++) {
      i = at(tx, ty); if (i < 0 || T[i] !== 0 || R[i] === 6) continue;
      var hv = H(tx, ty, 11); if (hv > 0.2) continue;
      var rg = C.regions[R[i]], kind = rg.decor[Math.floor(H(tx, ty, 12) * rg.decor.length)];
      decor(g, kind, (tx + 0.2 + H(tx, ty, 13) * 0.6) * TS, (ty + 0.3 + H(tx, ty, 14) * 0.6) * TS, H(tx, ty, 15));
    }
    // 6) 종이 결
    g.fillStyle = 'rgba(255,247,230,.10)';
    for (var k = 0; k < 90; k++) { g.fillRect(cx * px + H(cx * 7 + k, cy, 20) * px, cy * px + H(cx, cy * 7 + k, 21) * px, 2, 2); }
    if (C.mood && C.mood.on) {   // 오염 얼룩: 땅에 번진 검은 먹 자국 (청크마다 고정 무늬)
      for (k = 0; k < 7; k++) {
        var sx0 = cx * px + H(cx * 13 + k, cy, 30) * px, sy0 = cy * px + H(cx, cy * 13 + k, 31) * px, sr = 14 + H(cx + k, cy - k, 32) * 30;
        var sg = g.createRadialGradient(sx0, sy0, 0, sx0, sy0, sr); sg.addColorStop(0, 'rgba(20,14,28,.32)'); sg.addColorStop(1, 'rgba(20,14,28,0)');
        g.fillStyle = sg; g.beginPath(); g.ellipse(sx0, sy0, sr, sr * 0.6, 0, 0, Math.PI * 2); g.fill();
      }
      grade(cv, C.mood.ground, true);
      g.globalCompositeOperation = 'source-over';
      blobs(3, 0.78, 0.7, function () { return '#FF6A22'; }, function (x, y) { g.fillStyle = 'rgba(255,214,120,.85)'; g.beginPath(); g.arc((x + 0.5) * TS + (H(x, y, 6) - 0.5) * 10, (y + 0.5) * TS + (H(x, y, 7) - 0.5) * 10, 6, 0, Math.PI * 2); g.fill(); });   // 용암은 빛이라 색을 빼지 않음
    }
    return cv;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function shadeA(col, f, a) {
    var m = /^#/.test(col) ? col : '#888888', n = parseInt(m.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
    function q(c) { return Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f); }
    return 'rgba(' + q(r) + ',' + q(gg) + ',' + q(b) + ',' + a + ')';
  }
  var FLOWER = ['#F28AB0', '#FFE38A', '#FFFFFF', '#B9A6F0', '#F2A86A'];
  function decor(g, k, x, y, v) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    switch (k) {
      case 'flower': { var c = FLOWER[Math.floor(v * FLOWER.length)]; for (var p = 0; p < 5; p++) { var a = p / 5 * Math.PI * 2; el(g, x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 2.6, 2.6, c); } el(g, x, y, 1.8, 1.8, '#E9B949'); break; }
      case 'tuft': case 'tuft2': case 'snowtuft': { var col = k === 'tuft' ? '#5E9C4A' : k === 'tuft2' ? '#B89A5A' : '#9FC4D6'; line(g, [[x - 4, y], [x - 6, y - 7]], 1.6, col); line(g, [[x, y], [x, y - 9]], 1.6, col); line(g, [[x + 4, y], [x + 6, y - 7]], 1.6, col); break; }
      case 'bush': el(g, x, y - 4, 9, 7, '#6FA557', 2); el(g, x - 3, y - 7, 3, 2, 'rgba(255,255,255,.35)'); break;
      case 'fern': for (var f = -2; f <= 2; f++) line(g, [[x, y], [x + f * 4, y - 9 + Math.abs(f)]], 2, '#4E8A3E'); break;
      case 'shroomdeco': poly(g, [[x - 1.5, y], [x - 1.5, y - 4], [x + 1.5, y - 4], [x + 1.5, y]], '#F6E7C8', 1); g.beginPath(); g.ellipse(x, y - 4, 4.5, 3.5, 0, Math.PI, 0); g.fillStyle = '#E4746B'; g.fill(); break;
      case 'log': el(g, x, y, 11, 4, '#8E5A39', 1.8); el(g, x + 10, y, 2.5, 3.5, '#C9A26A', 1.4); break;
      case 'pebble': el(g, x, y, 3.5, 2.5, 'rgba(43,33,24,.22)'); el(g, x + 5, y + 2, 2.2, 1.6, 'rgba(43,33,24,.18)'); break;
      case 'bones': line(g, [[x - 5, y], [x + 5, y - 2]], 2.2, '#F6EEDB'); break;
      case 'glint': poly(g, [[x, y - 7], [x + 2.5, y], [x, y + 2], [x - 2.5, y]], '#B79CFF', 1.2); break;
      case 'ember': el(g, x, y, 2.2, 2.2, '#F2A83E'); el(g, x, y, 4.5, 4.5, 'rgba(242,138,46,.2)'); break;
      // v0.4 바닥 소품 (피 대신 검은 얼룩 · 뼈 · 버려진 무기 · 부서진 돌)
      case 'skull': el(g, x, y - 2, 4, 3.6, '#BDB4A0', 1.2); el(g, x - 1.4, y - 2.2, 1, 1, '#141019'); el(g, x + 1.4, y - 2.2, 1, 1, '#141019'); g.fillStyle = '#9C9483'; g.fillRect(x - 2, y + 1, 4, 1.6); break;
      case 'bonepile': line(g, [[x - 6, y + 1], [x + 4, y - 2]], 2.2, '#BDB4A0'); line(g, [[x - 3, y - 3], [x + 6, y + 1]], 2, '#A8A08C'); el(g, x + 6, y + 1, 1.5, 1.5, '#BDB4A0'); el(g, x - 6, y + 1, 1.5, 1.5, '#BDB4A0'); break;
      case 'oldsword': line(g, [[x - 8, y + 2], [x + 6, y - 3]], 2.4, '#6E747C'); line(g, [[x - 7, y + 4], [x - 9, y]], 2.2, '#4A3A30'); line(g, [[x - 10, y + 3], [x - 5, y + 1]], 1.6, '#3A2E26'); break;
      case 'rubble': poly(g, [[x - 6, y + 2], [x - 4, y - 3], [x + 1, y - 4], [x + 3, y + 1]], '#6A6470', 1); poly(g, [[x + 3, y + 3], [x + 5, y - 1], [x + 8, y + 2]], '#5A5460', 1); break;
      case 'deadgrass': line(g, [[x - 3, y], [x - 6, y - 6]], 1.4, '#6E6A4E'); line(g, [[x, y], [x + 1, y - 8]], 1.4, '#7A7458'); line(g, [[x + 3, y], [x + 6, y - 5]], 1.4, '#5E5A42'); break;
      case 'stain': el(g, x, y, 9, 4, 'rgba(14,10,18,.35)'); el(g, x + 5, y + 2, 4, 2, 'rgba(14,10,18,.3)'); break;
      case 'pick': line(g, [[x - 6, y + 3], [x + 4, y - 4]], 1.8, '#4A3A30'); g.beginPath(); g.moveTo(x, y - 7); g.quadraticCurveTo(x + 4, y - 5, x + 8, y - 1); g.lineWidth = 2; g.strokeStyle = '#6E747C'; g.stroke(); break;
    }
  }
  function chunk(Wd, cx, cy, pre) {   // pre: 미리 그리기 (LRU 맨 앞에 두지 않아 보이는 청크가 먼저 밀려나지 않게)
    var key = (Wd.id || 'w') + ':' + cx + ',' + cy, c = cache[key];   // 던전 지도는 id 가 달라 따로 굽힘
    if (c) { var oi = order.indexOf(key); if (oi >= 0) order.splice(oi, 1); order.push(key); return c; }
    c = cache[key] = bakeChunk(Wd, cx, cy); if (pre) order.splice(Math.max(0, order.length - 6), 0, key); else order.push(key);
    while (order.length > MAXC) { var k = order.shift(); delete cache[k]; }
    return c;
  }
  function hasChunk(cx, cy, Wd) { return !!cache[((Wd && Wd.id) || 'w') + ':' + cx + ',' + cy]; }

  // ---------- 미니맵 그림 (1타일 = 1px) ----------
  var mapImg = null;
  function mapImage(Wd) {
    if (mapImg) return mapImg;
    var cv = document.createElement('canvas'); cv.width = Wd.cols; cv.height = Wd.rows;
    var g = cv.getContext('2d'), im = g.createImageData(Wd.cols, Wd.rows), d = im.data;
    function hex(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    var fl = C.regions.map(function (r) { return hex(r.floor[0]); }); fl[6] = hex('#E8D6A8');
    for (var i = 0; i < Wd.T.length; i++) {
      var t = Wd.T[i], ri = Wd.R[i], c = fl[ri];
      if (t === 10) c = hex(WATER[regId(ri)]); else if (t === 13) c = [110, 155, 192]; else if (t === 12) c = hex(ROCK[regId(ri)]); else if (t === 11) c = [Math.round(c[0] * 0.7), Math.round(c[1] * 0.7), Math.round(c[2] * 0.7)];
      else if (t === 3) c = [255, 122, 47]; else if (t === 1) c = hex(ROAD[regId(ri)] || '#E2CC98'); else if (t === 4) c = [226, 201, 148];
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    mapImg = cv; return cv;
  }

  G.art = { mobSprite: mobSprite, tallSprite: tallSprite, tallKind: tallKind, chunk: chunk, hasChunk: hasChunk, mapImage: mapImage, shade: shade, el: el, poly: poly, line: line, rr: rr, LOOKS: LOOKS };
})();

/* 6번 몬스터 그림 — v0.4 다크 판타지 재디자인 (주인 피드백 1/1: 「몬스터도 너무 귀여워, 해골·괴물·악마로 폼나게」).
 * 버섯·도토리·젤리 폐기. 지역마다: 초원 = 해골 병사·뼈 사냥개·까마귀 괴물 / 숲 = 뒤틀린 나무 괴물·늑대 괴수·그림자 나방
 * 사막 = 미라·모래 악령·뼈 전갈 / 동굴 = 해골 광부·거미 괴물·수정 괴수 / 얼음 = 얼어붙은 망령·서리 거인·서리 해골 궁수
 * 화산 = 불꽃 악마·용암 괴수·재 날개 악마. 대장 6 = 더 크고 뿔·불꽃·사슬. 모두 오리지널, 코드로만 그림.
 * 좌표: 발 = y 0, 위가 −, 단위 r (몬스터 반지름). art.js mobSprite 가 한 번 구워 씀. eye() 는 눈 자리를 기록 (정예 눈빛용). */
(function () {
  'use strict';
  var G = window.G, INK = '#0D0B10', TAU = Math.PI * 2;
  var BONE = '#D6CDB8', BONE_D = '#8C8371', IRON = '#4E535A', RUST = '#6E3F2A', CLOTH = '#3A2328';
  var EYES = [];   // 구울 때 눈 자리 [x, y, 크기] (r 단위가 아닌 그림 좌표)
  function el(g, x, y, rx, ry, col, lw, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); if (col) { g.fillStyle = col; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } }
  function poly(g, pts, col, lw) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); if (col) { g.fillStyle = col; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); } }
  function line(g, pts, w, col) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.lineWidth = w; g.strokeStyle = col || INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
  function bone(g, a, b, w) { line(g, [a, b], w * 1.7); line(g, [a, b], w, BONE); el(g, b[0], b[1], w * 0.75, w * 0.75, BONE, w * 0.35); }
  function sc(c, f) { var n = parseInt(c.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; function m(v) { return Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))); } return 'rgb(' + m(r) + ',' + m(gg) + ',' + m(b) + ')'; }
  /** 빛나는 눈: 검은 구멍 + 번진 빛 + 밝은 심 */
  function eye(g, x, y, s, col) {
    el(g, x, y, s, s * 0.8, '#050407');
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55; el(g, x, y, s * 1.9, s * 1.6, col); g.globalAlpha = 1; el(g, x, y, s * 0.55, s * 0.42, col); g.restore();
    el(g, x, y, s * 0.22, s * 0.18, '#FFFFFF');
    EYES.push([x, y, s]);
  }
  function slit(g, x, y, s, col, rot) {   // 가늘고 찢어진 눈 (짐승·악마)
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; el(g, 0, 0, s * 2, s * 1.1, col); g.globalAlpha = 1;
    poly(g, [[-s * 1.2, -s * 0.2], [s * 1.2, -s * 0.45], [s * 0.6, s * 0.35]], col); g.restore();
    EYES.push([x, y, s]);
  }
  function skull(g, x, y, s, col, jaw) {
    el(g, x, y, s, s * 0.92, BONE, s * 0.16);
    poly(g, [[x - s * 0.62, y + s * 0.45], [x + s * 0.62, y + s * 0.45], [x + s * 0.5, y + s * (jaw ? 1.15 : 0.95)], [x - s * 0.5, y + s * (jaw ? 1.15 : 0.95)]], BONE_D, s * 0.14);
    for (var i = -2; i <= 2; i++) line(g, [[x + i * s * 0.18, y + s * 0.5], [x + i * s * 0.18, y + s * 0.85]], s * 0.07, INK);
    poly(g, [[x, y + s * 0.18], [x - s * 0.12, y + s * 0.38], [x + s * 0.12, y + s * 0.38]], INK);
    line(g, [[x - s * 0.5, y - s * 0.55], [x - s * 0.15, y - s * 0.25]], s * 0.06, BONE_D);
    eye(g, x - s * 0.36, y - s * 0.05, s * 0.24, col); eye(g, x + s * 0.36, y - s * 0.05, s * 0.24, col);
  }
  function horn(g, x, y, len, side, col, w) {
    w = w || len * 0.28;
    g.beginPath(); g.moveTo(x - side * w * 0.5, y); g.quadraticCurveTo(x + side * len * 0.9, y - len * 0.15, x + side * len * 0.55, y - len);
    g.quadraticCurveTo(x + side * len * 0.45, y - len * 0.35, x + side * w * 0.5, y + w * 0.2); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = len * 0.07; g.strokeStyle = INK; g.stroke();
  }
  function rag(g, xl, xr, top, bot, n, col, lw) {
    var pts = [[xl, top], [xr, top]], wB = xr - xl;
    for (var i = n; i >= 0; i--) { var k = i / n; pts.push([xl - wB * 0.08 + k * wB * 1.16, bot - (i % 2 ? 0 : (bot - top) * 0.18)]); }
    poly(g, pts, col, lw);
  }
  function chain(g, pts, s) {   // 사슬 고리
    for (var i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (s * 1.6)));
      for (var j = 0; j < n; j++) { var k = (j + 0.5) / n; el(g, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, s * (j % 2 ? 0.5 : 0.85), s * (j % 2 ? 0.85 : 0.5), null, s * 0.3); } }
  }
  function flames(g, x, y, w, h, n, c1, c2) {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < n; i++) { var k = n === 1 ? 0.5 : i / (n - 1), fx = x - w / 2 + k * w, fh = h * (0.6 + 0.4 * Math.sin(k * 7 + 1)); poly(g, [[fx - w / n * 0.7, y], [fx, y - fh], [fx + w / n * 0.7, y]], c1); poly(g, [[fx - w / n * 0.35, y], [fx, y - fh * 0.6], [fx + w / n * 0.35, y]], c2); }
    g.restore();
  }
  function ribs(g, x, y, w, h, s) {
    el(g, x, y, w, h, '#100C12', s * 0.1);
    for (var i = 0; i < 4; i++) { var yy = y - h * 0.65 + i * h * 0.42; g.beginPath(); g.moveTo(x - w * 0.9, yy + h * 0.15); g.quadraticCurveTo(x, yy - h * 0.25, x + w * 0.9, yy + h * 0.15); g.lineWidth = s * 0.13; g.strokeStyle = BONE; g.stroke(); }
    line(g, [[x, y - h], [x, y + h]], s * 0.14, BONE_D);
  }
  function legs(g, r, n, spread, h, col, w) {   // 다리 여럿 (거미·전갈): 마디 꺾인 가는 다리
    for (var i = 0; i < n; i++) { var s = i < n / 2 ? -1 : 1, k = (i % (n / 2)) / (n / 2 - 1 || 1), bx = s * r * 0.3, by = -h, kx = s * r * (0.9 + k * 0.4) * spread, ky = -h - r * (0.6 - k * 0.3), fx = s * r * (1.3 + k * 0.5) * spread, fy = r * (0.05 - k * 0.12);
      line(g, [[bx, by], [kx, ky], [fx, fy]], w * 1.6); line(g, [[bx, by], [kx, ky], [fx, fy]], w, col); }
  }

  var L = {
    // ---------- 초원 ----------
    skel: function (g, r, c) {   // 해골 병사: 녹슨 칼 + 깨진 방패 + 해진 휘장
      bone(g, [-r * 0.22, -r * 1.2], [-r * 0.32, -r * 0.6], r * 0.13); bone(g, [-r * 0.32, -r * 0.6], [-r * 0.4, -r * 0.05], r * 0.12);
      bone(g, [r * 0.22, -r * 1.2], [r * 0.3, -r * 0.6], r * 0.13); bone(g, [r * 0.3, -r * 0.6], [r * 0.42, -r * 0.05], r * 0.12);
      poly(g, [[-r * 0.32, -r * 1.3], [r * 0.32, -r * 1.3], [r * 0.2, -r * 1.08], [-r * 0.2, -r * 1.08]], BONE_D, r * 0.08);
      line(g, [[0, -r * 1.25], [0, -r * 1.95]], r * 0.14, BONE);
      ribs(g, 0, -r * 1.72, r * 0.42, r * 0.34, r);
      rag(g, -r * 0.3, r * 0.3, -r * 1.55, -r * 0.75, 4, c, r * 0.07);
      el(g, -r * 0.7, -r * 1.45, r * 0.46, r * 0.5, IRON, r * 0.1); poly(g, [[-r * 0.95, -r * 1.75], [-r * 0.6, -r * 1.55], [-r * 0.82, -r * 1.25]], '#2B2E33');
      bone(g, [r * 0.42, -r * 1.95], [r * 0.7, -r * 1.55], r * 0.11);
      g.save(); g.translate(r * 0.72, -r * 1.55); g.rotate(-0.55);
      poly(g, [[-r * 0.08, 0], [r * 0.08, 0], [r * 0.12, -r * 1.25], [0, -r * 1.45], [-r * 0.12, -r * 1.25]], RUST, r * 0.07); line(g, [[-r * 0.25, 0], [r * 0.25, 0]], r * 0.12); g.restore();
      skull(g, 0, -r * 2.3, r * 0.4, '#8CFFC4', true);
      g.beginPath(); g.arc(0, -r * 2.36, r * 0.44, Math.PI * 1.05, Math.PI * 1.95); g.lineWidth = r * 0.16; g.strokeStyle = IRON; g.stroke();
    },
    hound: function (g, r, c) {   // 뼈 사냥개 (네 발, 긴 주둥이)
      bone(g, [-r * 0.7, -r * 0.85], [-r * 0.85, -r * 0.05], r * 0.12); bone(g, [-r * 0.45, -r * 0.85], [-r * 0.5, -r * 0.05], r * 0.12);
      bone(g, [r * 0.45, -r * 0.95], [r * 0.6, -r * 0.05], r * 0.12); bone(g, [r * 0.7, -r * 0.95], [r * 0.85, -r * 0.05], r * 0.12);
      g.beginPath(); g.moveTo(-r * 1.25, -r * 1.25); g.quadraticCurveTo(-r * 0.2, -r * 1.35, r * 0.85, -r * 1.05); g.lineWidth = r * 0.24; g.strokeStyle = INK; g.stroke(); g.lineWidth = r * 0.13; g.strokeStyle = BONE; g.stroke();
      ribs(g, -r * 0.05, -r * 0.98, r * 0.45, r * 0.25, r);
      for (var i = 0; i < 4; i++) poly(g, [[-r * 0.6 + i * r * 0.35, -r * 1.3], [-r * 0.5 + i * r * 0.35, -r * 1.62], [-r * 0.4 + i * r * 0.35, -r * 1.28]], c, r * 0.05);
      poly(g, [[r * 0.75, -r * 1.35], [r * 1.25, -r * 1.25], [r * 1.65, -r * 1.0], [r * 1.2, -r * 0.82], [r * 0.75, -r * 0.85]], BONE, r * 0.1);
      poly(g, [[r * 1.1, -r * 0.86], [r * 1.6, -r * 0.98], [r * 1.25, -r * 0.62]], BONE_D, r * 0.08);
      for (var t = 0; t < 3; t++) poly(g, [[r * (1.2 + t * 0.12), -r * 0.88], [r * (1.25 + t * 0.12), -r * 0.74], [r * (1.3 + t * 0.12), -r * 0.88]], '#EFE8D8');
      eye(g, r * 1.0, -r * 1.15, r * 0.13, '#FF6A3A');
      line(g, [[-r * 1.2, -r * 1.25], [-r * 1.5, -r * 1.6], [-r * 1.65, -r * 1.5]], r * 0.09, BONE);
    },
    crowfiend: function (g, r, c) {   // 까마귀 괴물: 굽은 사람 몸 + 깃털 망토 날개 + 갈고리 부리
      poly(g, [[-r * 1.5, -r * 0.6], [-r * 0.9, -r * 2.1], [-r * 0.3, -r * 1.9], [-r * 0.6, -r * 0.4], [-r * 1.05, -r * 0.85]], sc(c, -0.25), r * 0.08);
      poly(g, [[r * 1.5, -r * 0.6], [r * 0.9, -r * 2.1], [r * 0.3, -r * 1.9], [r * 0.6, -r * 0.4], [r * 1.05, -r * 0.85]], sc(c, -0.1), r * 0.08);
      line(g, [[-r * 0.2, -r * 0.9], [-r * 0.3, -r * 0.05]], r * 0.13, '#2A2226'); line(g, [[r * 0.2, -r * 0.9], [r * 0.3, -r * 0.05]], r * 0.13, '#2A2226');
      poly(g, [[-r * 0.45, -r * 0.1], [-r * 0.15, -r * 0.1], [-r * 0.3, r * 0.08]], BONE_D); poly(g, [[r * 0.45, -r * 0.1], [r * 0.15, -r * 0.1], [r * 0.3, r * 0.08]], BONE_D);
      var pts = [[-r * 0.55, -r * 0.8]]; for (var i = 0; i <= 6; i++) pts.push([-r * 0.55 + i * r * 0.18, -r * (0.7 + (i % 2) * 0.18)]); pts.push([r * 0.55, -r * 0.8], [r * 0.5, -r * 1.9], [-r * 0.5, -r * 1.9]);
      poly(g, pts, c, r * 0.09);
      el(g, r * 0.05, -r * 2.05, r * 0.42, r * 0.38, c, r * 0.09);
      poly(g, [[r * 0.3, -r * 2.15], [r * 1.05, -r * 1.95], [r * 0.85, -r * 1.7], [r * 0.3, -r * 1.85]], BONE_D, r * 0.07);
      slit(g, r * 0.12, -r * 2.12, r * 0.1, '#FF4A3A', -0.25);
      line(g, [[r * 0.45, -r * 1.5], [r * 0.85, -r * 1.25], [r * 1.05, -r * 1.35]], r * 0.07, BONE);
      for (var k = 0; k < 3; k++) poly(g, [[-r * (0.35 - k * 0.18), -r * 2.35], [-r * (0.25 - k * 0.18), -r * 2.75], [-r * (0.1 - k * 0.18), -r * 2.3]], c, r * 0.05);
    },
    skelking: function (g, r, c) {   // 들판의 해골 군주: 뿔 왕관 + 해진 망토 + 박아 세운 대검 + 손목 사슬
      rag(g, -r * 0.75, r * 0.75, -r * 2.0, -r * 0.1, 7, '#24161A', r * 0.05);
      bone(g, [-r * 0.25, -r * 1.05], [-r * 0.38, -r * 0.5], r * 0.11); bone(g, [-r * 0.38, -r * 0.5], [-r * 0.45, -r * 0.03], r * 0.1);
      bone(g, [r * 0.25, -r * 1.05], [r * 0.38, -r * 0.5], r * 0.11); bone(g, [r * 0.38, -r * 0.5], [r * 0.45, -r * 0.03], r * 0.1);
      ribs(g, 0, -r * 1.55, r * 0.45, r * 0.38, r * 0.9);
      poly(g, [[-r * 0.55, -r * 1.95], [-r * 0.95, -r * 1.85], [-r * 0.85, -r * 1.6], [-r * 0.5, -r * 1.7]], IRON, r * 0.05); poly(g, [[r * 0.55, -r * 1.95], [r * 0.95, -r * 1.85], [r * 0.85, -r * 1.6], [r * 0.5, -r * 1.7]], IRON, r * 0.05);
      poly(g, [[-r * 0.9, -r * 1.9], [-r * 1.05, -r * 2.2], [-r * 0.75, -r * 1.92]], BONE_D, r * 0.04); poly(g, [[r * 0.9, -r * 1.9], [r * 1.05, -r * 2.2], [r * 0.75, -r * 1.92]], BONE_D, r * 0.04);
      g.save(); g.translate(0, -r * 0.05);
      poly(g, [[-r * 0.09, 0], [r * 0.09, 0], [r * 0.1, -r * 1.25], [-r * 0.1, -r * 1.25]], '#7E8288', r * 0.04);
      line(g, [[-r * 0.35, -r * 1.27], [r * 0.35, -r * 1.27]], r * 0.1, '#3A2A24'); line(g, [[0, -r * 1.3], [0, -r * 1.55]], r * 0.09, '#3A2A24'); el(g, 0, -r * 1.6, r * 0.07, r * 0.07, '#8E2A2A', r * 0.03);
      g.restore();
      bone(g, [-r * 0.6, -r * 1.85], [-r * 0.18, -r * 1.42], r * 0.1); bone(g, [r * 0.6, -r * 1.85], [r * 0.18, -r * 1.42], r * 0.1);
      chain(g, [[-r * 0.22, -r * 1.42], [-r * 0.6, -r * 0.9], [-r * 0.5, -r * 0.4]], r * 0.07); chain(g, [[r * 0.22, -r * 1.42], [r * 0.6, -r * 0.9], [r * 0.55, -r * 0.45]], r * 0.07);
      skull(g, 0, -r * 2.25, r * 0.36, '#7CFFB8', true);
      horn(g, -r * 0.28, -r * 2.5, r * 0.65, -1, BONE, r * 0.14); horn(g, r * 0.28, -r * 2.5, r * 0.65, 1, BONE, r * 0.14);
      poly(g, [[-r * 0.34, -r * 2.45], [-r * 0.3, -r * 2.72], [-r * 0.15, -r * 2.55], [0, -r * 2.8], [r * 0.15, -r * 2.55], [r * 0.3, -r * 2.72], [r * 0.34, -r * 2.45]], '#5A5048', r * 0.04);
      flames(g, 0, -r * 2.75, r * 0.45, r * 0.4, 3, 'rgba(124,255,184,.5)', 'rgba(220,255,230,.6)');
    },
    // ---------- 숲 ----------
    treant: function (g, r, c) {   // 뒤틀린 나무 괴물
      var bark = sc(c, -0.1), dk = sc(c, -0.45);
      [[-0.55, -0.6, -1.0], [0.55, 0.6, 1.0], [-0.2, -0.5, -0.35], [0.25, 0.45, 0.4]].forEach(function (q) { line(g, [[r * q[0] * 0.5, -r * 0.4], [r * q[1], -r * 0.1], [r * q[2], r * 0.05]], r * 0.22); line(g, [[r * q[0] * 0.5, -r * 0.4], [r * q[1], -r * 0.1], [r * q[2], r * 0.05]], r * 0.12, bark); });
      poly(g, [[-r * 0.5, -r * 0.2], [-r * 0.75, -r * 1.2], [-r * 0.55, -r * 2.0], [-r * 0.15, -r * 2.35], [r * 0.4, -r * 2.15], [r * 0.7, -r * 1.4], [r * 0.5, -r * 0.2]], bark, r * 0.1);
      [[-0.3, -1.9, -0.45, -0.7], [0.2, -2.0, 0.35, -0.6], [0, -1.4, -0.1, -0.8]].forEach(function (q) { line(g, [[r * q[0], r * q[1]], [r * q[2], r * q[3]]], r * 0.06, dk); });
      el(g, -r * 0.55, -r * 0.6, r * 0.2, r * 0.12, '#3E4A2E'); el(g, r * 0.35, -r * 1.85, r * 0.22, r * 0.12, '#3E4A2E');
      line(g, [[-r * 0.6, -r * 1.6], [-r * 1.2, -r * 1.3], [-r * 1.45, -r * 0.85]], r * 0.26); line(g, [[-r * 0.6, -r * 1.6], [-r * 1.2, -r * 1.3], [-r * 1.45, -r * 0.85]], r * 0.14, bark);
      [[-1.45, -0.85, -1.7, -0.6], [-1.45, -0.85, -1.4, -0.5], [-1.45, -0.85, -1.2, -0.62]].forEach(function (q) { line(g, [[r * q[0], r * q[1]], [r * q[2], r * q[3]]], r * 0.07, bark); });
      line(g, [[r * 0.6, -r * 1.7], [r * 1.25, -r * 1.85], [r * 1.5, -r * 1.4]], r * 0.26); line(g, [[r * 0.6, -r * 1.7], [r * 1.25, -r * 1.85], [r * 1.5, -r * 1.4]], r * 0.14, bark);
      [[1.5, -1.4, 1.75, -1.2], [1.5, -1.4, 1.45, -1.05], [1.5, -1.4, 1.25, -1.15]].forEach(function (q) { line(g, [[r * q[0], r * q[1]], [r * q[2], r * q[3]]], r * 0.07, bark); });
      [[-0.15, -2.3, -0.5, -2.85, -0.75, -2.8], [0.2, -2.25, 0.45, -2.75, 0.7, -2.9], [0.45, -2.6, 0.75, -2.55]].forEach(function (q) { var pts = []; for (var i = 0; i < q.length; i += 2) pts.push([r * q[i], r * q[i + 1]]); line(g, pts, r * 0.13); line(g, pts, r * 0.06, bark); });
      poly(g, [[-r * 0.3, -r * 1.35], [r * 0.3, -r * 1.4], [r * 0.2, -r * 1.15], [r * 0.05, -r * 1.3], [-r * 0.1, -r * 1.1]], '#0A0708', r * 0.04);
      eye(g, -r * 0.22, -r * 1.68, r * 0.13, '#FFB347'); eye(g, r * 0.2, -r * 1.72, r * 0.13, '#FFB347');
    },
    wolf: function (g, r, c) {   // 늑대 괴수: 굽은 등 가시털 + 벌린 턱
      var dk = sc(c, -0.35);
      line(g, [[-r * 0.8, -r * 0.8], [-r * 1.0, -r * 0.35], [-r * 0.9, 0]], r * 0.3); line(g, [[-r * 0.8, -r * 0.8], [-r * 1.0, -r * 0.35], [-r * 0.9, 0]], r * 0.18, dk);
      line(g, [[r * 0.5, -r * 0.9], [r * 0.75, -r * 0.45], [r * 0.85, 0]], r * 0.3); line(g, [[r * 0.5, -r * 0.9], [r * 0.75, -r * 0.45], [r * 0.85, 0]], r * 0.18, dk);
      var back = [[-r * 1.3, -r * 0.9]]; for (var i = 0; i <= 8; i++) back.push([-r * 1.3 + i * r * 0.28, -r * (1.25 + Math.sin(i / 8 * Math.PI) * 0.6) - (i % 2 ? 0 : r * 0.28)]); back.push([r * 1.05, -r * 1.25], [r * 0.9, -r * 0.65], [-r * 0.9, -r * 0.6]);
      poly(g, back, c, r * 0.09);
      line(g, [[-r * 0.3, -r * 0.75], [-r * 0.4, -r * 0.3], [-r * 0.25, 0]], r * 0.28); line(g, [[-r * 0.3, -r * 0.75], [-r * 0.4, -r * 0.3], [-r * 0.25, 0]], r * 0.17, c);
      line(g, [[r * 0.85, -r * 0.9], [r * 1.0, -r * 0.4], [r * 1.15, 0]], r * 0.28); line(g, [[r * 0.85, -r * 0.9], [r * 1.0, -r * 0.4], [r * 1.15, 0]], r * 0.17, c);
      [[-0.45, 0], [-0.15, 0], [1.05, 0], [1.3, 0]].forEach(function (q, k) { poly(g, [[r * q[0], -r * 0.06], [r * (q[0] + 0.12), r * 0.05], [r * (q[0] - 0.02), r * 0.05]], BONE); });
      poly(g, [[r * 0.85, -r * 1.45], [r * 1.35, -r * 1.35], [r * 1.85, -r * 1.05], [r * 1.35, -r * 0.95], [r * 0.9, -r * 0.95]], c, r * 0.09);
      poly(g, [[r * 1.0, -r * 0.95], [r * 1.75, -r * 0.92], [r * 1.25, -r * 0.65]], dk, r * 0.07);
      for (var t = 0; t < 3; t++) { poly(g, [[r * (1.25 + t * 0.15), -r * 1.02], [r * (1.3 + t * 0.15), -r * 0.86], [r * (1.36 + t * 0.15), -r * 1.02]], '#EFE8D8'); poly(g, [[r * (1.15 + t * 0.15), -r * 0.7], [r * (1.2 + t * 0.15), -r * 0.84], [r * (1.25 + t * 0.15), -r * 0.7]], '#EFE8D8'); }
      poly(g, [[r * 0.95, -r * 1.4], [r * 0.95, -r * 1.85], [r * 1.2, -r * 1.42]], dk, r * 0.06);
      slit(g, r * 1.3, -r * 1.25, r * 0.12, '#FF3A2A', -0.2);
    },
    mothfiend: function (g, r, c) {   // 그림자 나방 (떠서 쏨): 해골 무늬 날개 + 눈무늬
      var wc = sc(c, -0.55), y0 = -r * 1.5;
      [[-1, -0.5], [1, -0.5]].forEach(function (q) { var s = q[0];
        poly(g, [[0, y0], [s * r * 1.7, y0 - r * 0.95], [s * r * 1.9, y0 - r * 0.2], [s * r * 1.2, y0 + r * 0.15]], wc, r * 0.08);
        poly(g, [[0, y0 + r * 0.1], [s * r * 1.4, y0 + r * 0.35], [s * r * 1.1, y0 + r * 0.95], [s * r * 0.4, y0 + r * 0.6]], sc(c, -0.65), r * 0.08);
        el(g, s * r * 1.15, y0 - r * 0.35, r * 0.2, r * 0.2, '#1A1418', r * 0.04); g.save(); g.globalCompositeOperation = 'lighter'; el(g, s * r * 1.15, y0 - r * 0.35, r * 0.12, r * 0.12, '#E6D27A'); g.restore();
        line(g, [[s * r * 0.3, y0 - r * 0.2], [s * r * 1.5, y0 - r * 0.6]], r * 0.04, sc(c, -0.3)); });
      el(g, 0, y0 + r * 0.3, r * 0.22, r * 0.6, '#1E1820', r * 0.08);
      for (var i = 0; i < 3; i++) line(g, [[-r * 0.2, y0 + r * (0.1 + i * 0.25)], [r * 0.2, y0 + r * (0.1 + i * 0.25)]], r * 0.04, sc(c, -0.3));
      el(g, 0, y0 - r * 0.35, r * 0.3, r * 0.26, BONE, r * 0.07);
      eye(g, -r * 0.12, y0 - r * 0.36, r * 0.09, '#FFE06A'); eye(g, r * 0.12, y0 - r * 0.36, r * 0.09, '#FFE06A');
      line(g, [[-r * 0.1, y0 - r * 0.55], [-r * 0.45, y0 - r * 1.05]], r * 0.05, '#2A2226'); line(g, [[r * 0.1, y0 - r * 0.55], [r * 0.45, y0 - r * 1.05]], r * 0.05, '#2A2226');
    },
    treelord: function (g, r, c) {   // 썩은 고목 군주: 거대한 몸통 + 뿔가지 왕관 + 불씨 품은 입 + 사슬 묶인 뿌리
      var bark = sc(c, -0.2), dk = sc(c, -0.5);
      for (var i = 0; i < 6; i++) { var a = -Math.PI + i * Math.PI / 5; line(g, [[r * Math.cos(a) * 0.3, -r * 0.3], [r * Math.cos(a) * 1.1, r * 0.02]], r * 0.22); line(g, [[r * Math.cos(a) * 0.3, -r * 0.3], [r * Math.cos(a) * 1.1, r * 0.02]], r * 0.12, bark); }
      poly(g, [[-r * 0.75, -r * 0.2], [-r * 0.95, -r * 1.2], [-r * 0.7, -r * 2.0], [r * 0.7, -r * 2.05], [r * 0.95, -r * 1.2], [r * 0.75, -r * 0.2]], bark, r * 0.08);
      for (var j = 0; j < 5; j++) line(g, [[-r * 0.6 + j * r * 0.3, -r * 1.9], [-r * 0.55 + j * r * 0.3 + (j % 2 ? 0.1 : -0.1) * r, -r * 0.4]], r * 0.05, dk);
      [[-0.6, -1.9, -1.1, -2.4, -1.55, -2.3, -1.75, -2.6], [-0.3, -2.0, -0.55, -2.65, -0.4, -2.95], [0.3, -2.0, 0.5, -2.7, 0.85, -2.95], [0.6, -1.9, 1.15, -2.3, 1.6, -2.15, 1.8, -2.5]].forEach(function (q) { var pts = []; for (var k = 0; k < q.length; k += 2) pts.push([r * q[k], r * q[k + 1]]); line(g, pts, r * 0.15); line(g, pts, r * 0.07, '#4A3A30'); });
      line(g, [[-r * 0.85, -r * 1.5], [-r * 1.5, -r * 1.1], [-r * 1.75, -r * 0.5]], r * 0.28); line(g, [[-r * 0.85, -r * 1.5], [-r * 1.5, -r * 1.1], [-r * 1.75, -r * 0.5]], r * 0.16, bark);
      line(g, [[r * 0.85, -r * 1.5], [r * 1.5, -r * 1.15], [r * 1.8, -r * 0.6]], r * 0.28); line(g, [[r * 0.85, -r * 1.5], [r * 1.5, -r * 1.15], [r * 1.8, -r * 0.6]], r * 0.16, bark);
      poly(g, [[-r * 0.45, -r * 0.95], [r * 0.45, -r * 0.95], [r * 0.3, -r * 0.6], [-r * 0.3, -r * 0.6]], '#0A0606', r * 0.05);
      g.save(); g.globalCompositeOperation = 'lighter'; el(g, 0, -r * 0.78, r * 0.32, r * 0.14, 'rgba(255,120,40,.7)'); g.restore();
      for (var t = 0; t < 5; t++) poly(g, [[-r * 0.38 + t * r * 0.18, -r * 0.95], [-r * 0.31 + t * r * 0.18, -r * 0.8], [-r * 0.24 + t * r * 0.18, -r * 0.95]], '#3A2E26');
      eye(g, -r * 0.32, -r * 1.42, r * 0.15, '#FFB347'); eye(g, r * 0.32, -r * 1.42, r * 0.15, '#FFB347');
      chain(g, [[-r * 0.9, -r * 0.6], [0, -r * 0.35], [r * 0.9, -r * 0.6]], r * 0.07);
      el(g, -r * 0.55, -r * 1.8, r * 0.25, r * 0.1, '#3E4A2E'); el(g, r * 0.6, -r * 1.25, r * 0.2, r * 0.1, '#3E4A2E');
    },
    // ---------- 사막 ----------
    mummy: function (g, r, c) {   // 미라: 붕대 몸 + 앞으로 뻗은 팔 + 붕대 틈의 눈
      var wrap = sc(c, 0.05), dk = sc(c, -0.35);
      line(g, [[-r * 0.2, -r * 1.1], [-r * 0.3, 0]], r * 0.3); line(g, [[-r * 0.2, -r * 1.1], [-r * 0.3, 0]], r * 0.18, dk);
      line(g, [[r * 0.2, -r * 1.1], [r * 0.35, 0]], r * 0.3); line(g, [[r * 0.2, -r * 1.1], [r * 0.35, 0]], r * 0.18, wrap);
      poly(g, [[-r * 0.42, -r * 1.05], [r * 0.42, -r * 1.05], [r * 0.5, -r * 1.95], [-r * 0.5, -r * 1.95]], wrap, r * 0.09);
      for (var i = 0; i < 6; i++) line(g, [[-r * 0.48, -r * (1.12 + i * 0.15)], [r * 0.48, -r * (1.2 + i * 0.15) + (i % 2 ? r * 0.08 : 0)]], r * 0.04, dk);
      line(g, [[r * 0.4, -r * 1.85], [r * 1.0, -r * 1.75], [r * 1.35, -r * 1.65]], r * 0.28); line(g, [[r * 0.4, -r * 1.85], [r * 1.0, -r * 1.75], [r * 1.35, -r * 1.65]], r * 0.17, wrap);
      [[0, 0.08], [0.1, 0.02], [0.2, 0.08]].forEach(function (q) { line(g, [[r * 1.35, -r * 1.65], [r * (1.55 + q[0]), -r * (1.62 - q[1])]], r * 0.06, BONE_D); });
      line(g, [[-r * 0.4, -r * 1.85], [-r * 0.65, -r * 1.3], [-r * 0.6, -r * 0.95]], r * 0.26); line(g, [[-r * 0.4, -r * 1.85], [-r * 0.65, -r * 1.3], [-r * 0.6, -r * 0.95]], r * 0.15, dk);
      line(g, [[-r * 0.3, -r * 1.3], [-r * 0.65, -r * 0.6], [-r * 0.55, -r * 0.3]], r * 0.08, wrap);
      el(g, 0.05 * r, -r * 2.28, r * 0.36, r * 0.38, wrap, r * 0.09);
      for (var j = 0; j < 4; j++) line(g, [[-r * 0.3, -r * (2.5 - j * 0.15)], [r * 0.38, -r * (2.42 - j * 0.15)]], r * 0.04, dk);
      poly(g, [[-r * 0.25, -r * 2.34], [r * 0.38, -r * 2.3], [r * 0.36, -r * 2.2], [-r * 0.25, -r * 2.22]], '#0A0708');
      eye(g, -r * 0.05, -r * 2.27, r * 0.08, '#FFD86A'); eye(g, r * 0.22, -r * 2.26, r * 0.08, '#FFD86A');
    },
    sandwraith: function (g, r, c) {   // 모래 악령: 떠 있는 두건 + 모래 꼬리 + 발톱 손
      var dk = sc(c, -0.55), mid = sc(c, -0.3);
      g.beginPath(); g.moveTo(-r * 0.55, -r * 1.75); g.quadraticCurveTo(-r * 0.75, -r * 0.9, -r * 0.2, -r * 0.55); g.quadraticCurveTo(r * 0.1, -r * 0.2, -r * 0.1, r * 0.05); g.quadraticCurveTo(r * 0.5, -r * 0.4, r * 0.6, -r * 1.75); g.closePath(); g.fillStyle = mid; g.fill(); g.lineWidth = r * 0.08; g.strokeStyle = INK; g.stroke();
      for (var i = 0; i < 9; i++) el(g, (Math.sin(i * 2.1) * 0.5) * r, -r * (0.2 + i * 0.12), r * 0.05, r * 0.05, sc(c, 0.2));
      line(g, [[-r * 0.5, -r * 1.65], [-r * 1.1, -r * 1.35], [-r * 1.35, -r * 1.55]], r * 0.2); line(g, [[-r * 0.5, -r * 1.65], [-r * 1.1, -r * 1.35], [-r * 1.35, -r * 1.55]], r * 0.11, mid);
      line(g, [[r * 0.5, -r * 1.65], [r * 1.15, -r * 1.55], [r * 1.4, -r * 1.75]], r * 0.2); line(g, [[r * 0.5, -r * 1.65], [r * 1.15, -r * 1.55], [r * 1.4, -r * 1.75]], r * 0.11, mid);
      [[-1.35, -1.55, -1.6, -1.45], [-1.35, -1.55, -1.55, -1.75], [1.4, -1.75, 1.65, -1.9], [1.4, -1.75, 1.7, -1.65]].forEach(function (q) { line(g, [[r * q[0], r * q[1]], [r * q[2], r * q[3]]], r * 0.06, BONE); });
      g.beginPath(); g.moveTo(-r * 0.62, -r * 1.5); g.quadraticCurveTo(-r * 0.7, -r * 2.4, r * 0.05, -r * 2.7); g.quadraticCurveTo(r * 0.75, -r * 2.4, r * 0.62, -r * 1.5); g.quadraticCurveTo(0, -r * 1.7, -r * 0.62, -r * 1.5); g.fillStyle = dk; g.fill(); g.lineWidth = r * 0.08; g.strokeStyle = INK; g.stroke();
      el(g, 0, -r * 2.05, r * 0.3, r * 0.34, '#050407');
      eye(g, -r * 0.12, -r * 2.08, r * 0.08, '#FFE080'); eye(g, r * 0.12, -r * 2.08, r * 0.08, '#FFE080');
    },
    bonescorp: function (g, r, c) {   // 뼈 전갈 (꼬리 독침 빛)
      legs(g, r, 6, 0.9, r * 0.55, BONE, r * 0.07);
      for (var i = 0; i < 4; i++) el(g, -r * 0.5 + i * r * 0.32, -r * 0.6, r * 0.28, r * 0.22, i % 2 ? BONE : BONE_D, r * 0.07);
      var tail = [[-r * 0.65, -r * 0.65], [-r * 1.05, -r * 1.05], [-r * 1.0, -r * 1.55], [-r * 0.65, -r * 1.9], [-r * 0.2, -r * 1.85]];
      line(g, tail.concat([[r * 0.05, -r * 1.72]]), r * 0.22); line(g, tail.concat([[r * 0.05, -r * 1.72]]), r * 0.12, BONE_D);
      for (var j = 0; j < tail.length; j++) el(g, tail[j][0], tail[j][1], r * (0.2 - j * 0.02), r * (0.17 - j * 0.02), j % 2 ? BONE : BONE_D, r * 0.06);
      poly(g, [[-r * 0.2, -r * 1.95], [r * 0.15, -r * 1.7], [-r * 0.15, -r * 1.65]], '#2A2226', r * 0.05);
      g.save(); g.globalCompositeOperation = 'lighter'; el(g, r * 0.05, -r * 1.72, r * 0.18, r * 0.18, 'rgba(140,255,120,.6)'); g.restore();
      [[1, -0.5], [1, -0.82]].forEach(function (q, k) { line(g, [[r * 0.5, -r * 0.6], [r * 0.95, r * q[1] - r * 0.05]], r * 0.12, BONE);
        poly(g, [[r * 0.95, r * q[1] - r * 0.2], [r * 1.5, r * q[1] - r * 0.3], [r * 1.3, r * q[1]], [r * 1.5, r * q[1] + r * 0.1], [r * 0.95, r * q[1] + r * 0.08]], BONE_D, r * 0.07); });
      skull(g, r * 0.62, -r * 0.72, r * 0.2, '#FF6A3A', false);
    },
    tombking: function (g, r, c) {   // 모래 무덤 왕: 붕대 거구 + 뼈 왕관 + 해골 홀 + 빛나는 가슴
      var wrap = sc(c, -0.05), dk = sc(c, -0.4);
      rag(g, -r * 0.8, r * 0.8, -r * 2.0, -r * 0.05, 8, '#2A1E16', r * 0.04);
      line(g, [[-r * 0.3, -r * 1.0], [-r * 0.4, 0]], r * 0.34); line(g, [[-r * 0.3, -r * 1.0], [-r * 0.4, 0]], r * 0.22, dk);
      line(g, [[r * 0.3, -r * 1.0], [r * 0.42, 0]], r * 0.34); line(g, [[r * 0.3, -r * 1.0], [r * 0.42, 0]], r * 0.22, wrap);
      poly(g, [[-r * 0.55, -r * 0.95], [r * 0.55, -r * 0.95], [r * 0.7, -r * 2.0], [-r * 0.7, -r * 2.0]], wrap, r * 0.06);
      for (var i = 0; i < 7; i++) line(g, [[-r * 0.65, -r * (1.0 + i * 0.14)], [r * 0.65, -r * (1.08 + i * 0.14)]], r * 0.03, dk);
      ribs(g, 0, -r * 1.55, r * 0.32, r * 0.28, r * 0.8);
      g.save(); g.globalCompositeOperation = 'lighter'; el(g, 0, -r * 1.55, r * 0.22, r * 0.2, 'rgba(255,200,80,.6)'); g.restore();
      poly(g, [[-r * 0.7, -r * 2.0], [-r * 1.05, -r * 1.9], [-r * 0.95, -r * 1.65], [-r * 0.65, -r * 1.75]], '#6A5A3A', r * 0.04); poly(g, [[r * 0.7, -r * 2.0], [r * 1.05, -r * 1.9], [r * 0.95, -r * 1.65], [r * 0.65, -r * 1.75]], '#6A5A3A', r * 0.04);
      line(g, [[r * 0.9, -r * 1.8], [r * 1.05, -r * 1.3]], r * 0.22); line(g, [[r * 0.9, -r * 1.8], [r * 1.05, -r * 1.3]], r * 0.14, wrap);
      line(g, [[r * 1.1, r * 0.02], [r * 1.1, -r * 2.5]], r * 0.11); line(g, [[r * 1.1, r * 0.02], [r * 1.1, -r * 2.5]], r * 0.06, '#5A4A30');
      skull(g, r * 1.1, -r * 2.62, r * 0.18, '#FFD86A', false);
      line(g, [[-r * 0.9, -r * 1.8], [-r * 1.0, -r * 1.2], [-r * 0.85, -r * 0.9]], r * 0.22); line(g, [[-r * 0.9, -r * 1.8], [-r * 1.0, -r * 1.2], [-r * 0.85, -r * 0.9]], r * 0.14, dk);
      el(g, 0, -r * 2.3, r * 0.34, r * 0.36, wrap, r * 0.06);
      poly(g, [[-r * 0.25, -r * 2.36], [r * 0.25, -r * 2.36], [r * 0.25, -r * 2.24], [-r * 0.25, -r * 2.24]], '#0A0708');
      eye(g, -r * 0.12, -r * 2.3, r * 0.08, '#FFD86A'); eye(g, r * 0.12, -r * 2.3, r * 0.08, '#FFD86A');
      [[-0.38, 0.55], [-0.2, 0.75], [0, 0.9], [0.2, 0.75], [0.38, 0.55]].forEach(function (q) { poly(g, [[r * (q[0] - 0.08), -r * 2.55], [r * q[0], -r * (2.55 + q[1])], [r * (q[0] + 0.08), -r * 2.55]], BONE, r * 0.03); });
      line(g, [[-r * 0.42, -r * 2.55], [r * 0.42, -r * 2.55]], r * 0.08, '#6A5A3A');
    },
    // ---------- 동굴 ----------
    miner: function (g, r, c) {   // 해골 광부: 등불 투구 + 곡괭이
      bone(g, [-r * 0.2, -r * 1.05], [-r * 0.35, -r * 0.55], r * 0.12); bone(g, [-r * 0.35, -r * 0.55], [-r * 0.38, -r * 0.03], r * 0.11);
      bone(g, [r * 0.2, -r * 1.05], [r * 0.3, -r * 0.55], r * 0.12); bone(g, [r * 0.3, -r * 0.55], [r * 0.42, -r * 0.03], r * 0.11);
      poly(g, [[-r * 0.45, -r * 1.1], [r * 0.45, -r * 1.1], [r * 0.5, -r * 1.9], [-r * 0.5, -r * 1.85]], sc(c, -0.25), r * 0.08);
      line(g, [[-r * 0.45, -r * 1.2], [r * 0.45, -r * 1.25]], r * 0.08, '#2A1E18');
      ribs(g, 0, -r * 1.6, r * 0.25, r * 0.2, r * 0.8);
      el(g, -r * 0.7, -r * 1.25, r * 0.32, r * 0.38, '#4A3A2C', r * 0.07);
      bone(g, [r * 0.4, -r * 1.8], [r * 0.75, -r * 1.55], r * 0.1);
      g.save(); g.translate(r * 0.78, -r * 1.55); g.rotate(-0.9);
      line(g, [[0, r * 0.2], [0, -r * 1.2]], r * 0.14); line(g, [[0, r * 0.2], [0, -r * 1.2]], r * 0.08, '#5A3E2A');
      g.beginPath(); g.moveTo(-r * 0.65, -r * 1.0); g.quadraticCurveTo(0, -r * 1.45, r * 0.65, -r * 1.0); g.lineWidth = r * 0.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = r * 0.11; g.strokeStyle = '#7E8288'; g.stroke(); g.restore();
      skull(g, 0, -r * 2.2, r * 0.38, '#8CFFC4', true);
      g.beginPath(); g.arc(0, -r * 2.25, r * 0.45, Math.PI, 0); g.closePath(); g.fillStyle = '#5A4A22'; g.fill(); g.lineWidth = r * 0.08; g.strokeStyle = INK; g.stroke();
      line(g, [[-r * 0.55, -r * 2.25], [r * 0.55, -r * 2.25]], r * 0.1, '#3A2E16');
      el(g, 0, -r * 2.55, r * 0.14, r * 0.12, '#FFE08A', r * 0.05);
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45; el(g, 0, -r * 2.55, r * 0.5, r * 0.4, '#FFC860'); g.restore();
    },
    spider: function (g, r, c) {   // 거미 괴물: 해골 무늬 배 + 여섯 눈 + 송곳니
      var dk = sc(c, -0.4);
      legs(g, r, 8, 1.0, r * 0.75, dk, r * 0.1);
      el(g, -r * 0.55, -r * 0.95, r * 0.75, r * 0.62, c, r * 0.1);
      el(g, -r * 0.6, -r * 1.02, r * 0.32, r * 0.28, sc(c, 0.25)); el(g, -r * 0.72, -r * 1.06, r * 0.09, r * 0.09, '#100C12'); el(g, -r * 0.48, -r * 1.06, r * 0.09, r * 0.09, '#100C12');
      el(g, r * 0.45, -r * 0.85, r * 0.42, r * 0.36, dk, r * 0.09);
      [[0.4, -1.0], [0.6, -0.98], [0.3, -0.88], [0.7, -0.86], [0.5, -0.82], [0.5, -1.1]].forEach(function (q, k) { eye(g, r * q[0], r * q[1], r * (k > 3 ? 0.06 : 0.08), '#FF3A3A'); });
      poly(g, [[r * 0.65, -r * 0.65], [r * 0.8, -r * 0.35], [r * 0.72, -r * 0.62]], BONE, r * 0.04); poly(g, [[r * 0.4, -r * 0.62], [r * 0.48, -r * 0.33], [r * 0.5, -r * 0.62]], BONE, r * 0.04);
    },
    golem2: function (g, r, c) {   // 수정 괴수: 등에 자란 빛나는 결정 + 큰 주먹 + 파묻힌 머리
      var rock = '#4A4458', dk = '#302C3A';
      [[-0.55, -1.9, 0.18, 0.75], [-0.15, -2.1, 0.22, 1.0], [0.3, -1.95, 0.18, 0.8], [0.65, -1.7, 0.14, 0.55]].forEach(function (q) { poly(g, [[r * (q[0] - q[2]), r * q[1] + r * 0.2], [r * q[0], r * q[1] - r * q[3]], [r * (q[0] + q[2]), r * q[1] + r * 0.2]], c, r * 0.06); });
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35; el(g, 0, -r * 2.3, r * 0.9, r * 0.5, c); g.restore();
      line(g, [[-r * 0.35, -r * 0.8], [-r * 0.45, 0]], r * 0.42); line(g, [[-r * 0.35, -r * 0.8], [-r * 0.45, 0]], r * 0.28, dk);
      line(g, [[r * 0.35, -r * 0.8], [r * 0.45, 0]], r * 0.42); line(g, [[r * 0.35, -r * 0.8], [r * 0.45, 0]], r * 0.28, rock);
      poly(g, [[-r * 0.8, -r * 0.75], [-r * 1.0, -r * 1.6], [-r * 0.4, -r * 2.0], [r * 0.5, -r * 1.95], [r * 1.0, -r * 1.55], [r * 0.8, -r * 0.75]], rock, r * 0.1);
      line(g, [[-r * 0.3, -r * 1.85], [-r * 0.1, -r * 1.2], [r * 0.3, -r * 1.05]], r * 0.05, dk);
      line(g, [[-r * 0.9, -r * 1.5], [-r * 1.3, -r * 0.9], [-r * 1.2, -r * 0.45]], r * 0.38); line(g, [[-r * 0.9, -r * 1.5], [-r * 1.3, -r * 0.9], [-r * 1.2, -r * 0.45]], r * 0.26, dk);
      el(g, -r * 1.2, -r * 0.35, r * 0.32, r * 0.28, rock, r * 0.08);
      line(g, [[r * 0.9, -r * 1.5], [r * 1.3, -r * 0.9], [r * 1.25, -r * 0.45]], r * 0.38); line(g, [[r * 0.9, -r * 1.5], [r * 1.3, -r * 0.9], [r * 1.25, -r * 0.45]], r * 0.26, rock);
      el(g, r * 1.25, -r * 0.35, r * 0.34, r * 0.3, rock, r * 0.08);
      poly(g, [[-r * 0.3, -r * 1.55], [r * 0.35, -r * 1.55], [r * 0.25, -r * 1.25], [-r * 0.25, -r * 1.25]], '#0A0708', r * 0.04);
      eye(g, -r * 0.12, -r * 1.42, r * 0.1, '#7FF0FF'); eye(g, r * 0.15, -r * 1.42, r * 0.1, '#7FF0FF');
    },
    broodqueen: function (g, r, c) {   // 수정 거미 여왕: 결정 가시 배 + 뿔 관 + 여러 눈 + 독 떨어지는 송곳니
      var dk = '#2A2236', mid = '#3E3450';
      legs(g, r, 8, 1.05, r * 0.7, dk, r * 0.1);
      el(g, -r * 0.65, -r * 1.05, r * 0.95, r * 0.72, mid, r * 0.07);
      [[-1.1, -1.55, 0.14, 0.6], [-0.75, -1.72, 0.16, 0.8], [-0.35, -1.65, 0.14, 0.6], [-1.35, -1.2, 0.1, 0.4]].forEach(function (q) { poly(g, [[r * (q[0] - q[2]), r * q[1] + r * 0.12], [r * q[0], r * q[1] - r * q[3]], [r * (q[0] + q[2]), r * q[1] + r * 0.12]], c, r * 0.04); });
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35; el(g, -r * 0.7, -r * 1.8, r * 0.8, r * 0.45, c); g.restore();
      for (var i = 0; i < 3; i++) line(g, [[-r * (1.3 - i * 0.3), -r * 0.7], [-r * (1.1 - i * 0.3), -r * 1.3]], r * 0.04, '#5A4A70');
      el(g, r * 0.45, -r * 0.95, r * 0.5, r * 0.42, dk, r * 0.07);
      [[0.35, -1.12], [0.58, -1.1], [0.25, -0.98], [0.68, -0.96], [0.46, -0.9], [0.46, -1.22], [0.2, -1.16], [0.72, -1.14]].forEach(function (q, k) { eye(g, r * q[0], r * q[1], r * (k > 5 ? 0.045 : 0.065), '#FF3A6A'); });
      [[0.25, -1.3, 0.05, -1.75], [0.65, -1.3, 0.85, -1.75], [0.45, -1.35, 0.45, -1.85]].forEach(function (q) { poly(g, [[r * (q[0] - 0.06), r * q[1]], [r * q[2], r * q[3]], [r * (q[0] + 0.06), r * q[1]]], c, r * 0.04); });
      poly(g, [[r * 0.6, -r * 0.62], [r * 0.78, -r * 0.25], [r * 0.7, -r * 0.6]], BONE, r * 0.03); poly(g, [[r * 0.32, -r * 0.6], [r * 0.38, -r * 0.24], [r * 0.43, -r * 0.6]], BONE, r * 0.03);
      g.save(); g.globalCompositeOperation = 'lighter'; el(g, r * 0.78, -r * 0.18, r * 0.05, r * 0.08, '#B0FF7A'); g.restore();
    },
    // ---------- 얼음 ----------
    frostwraith: function (g, r, c) {   // 얼어붙은 망령: 반투명 얼음 로브 + 고드름 관 + 끊긴 족쇄
      g.save(); g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(-r * 0.55, -r * 1.9); g.quadraticCurveTo(-r * 0.9, -r * 0.9, -r * 0.4, -r * 0.4); g.lineTo(-r * 0.2, -r * 0.05); g.lineTo(0, -r * 0.35); g.lineTo(r * 0.2, r * 0.05); g.lineTo(r * 0.4, -r * 0.45); g.quadraticCurveTo(r * 0.9, -r * 0.9, r * 0.55, -r * 1.9); g.closePath();
      g.fillStyle = sc(c, -0.35); g.fill(); g.lineWidth = r * 0.07; g.strokeStyle = INK; g.stroke(); g.restore();
      line(g, [[-r * 0.2, -r * 1.7], [-r * 0.1, -r * 0.6]], r * 0.04, sc(c, 0.3)); line(g, [[r * 0.2, -r * 1.65], [r * 0.15, -r * 0.7]], r * 0.04, sc(c, 0.3));
      line(g, [[-r * 0.5, -r * 1.75], [-r * 1.05, -r * 1.35]], r * 0.09, BONE); line(g, [[r * 0.5, -r * 1.75], [r * 1.05, -r * 1.45]], r * 0.09, BONE);
      el(g, -r * 1.1, -r * 1.32, r * 0.12, r * 0.12, null, r * 0.08); el(g, r * 1.1, -r * 1.42, r * 0.12, r * 0.12, null, r * 0.08);
      chain(g, [[-r * 1.1, -r * 1.25], [-r * 1.15, -r * 0.8]], r * 0.06); chain(g, [[r * 1.1, -r * 1.35], [r * 1.2, -r * 0.95]], r * 0.06);
      g.beginPath(); g.moveTo(-r * 0.6, -r * 1.75); g.quadraticCurveTo(-r * 0.65, -r * 2.5, 0, -r * 2.65); g.quadraticCurveTo(r * 0.65, -r * 2.5, r * 0.6, -r * 1.75); g.quadraticCurveTo(0, -r * 1.95, -r * 0.6, -r * 1.75); g.fillStyle = sc(c, -0.55); g.fill(); g.lineWidth = r * 0.07; g.strokeStyle = INK; g.stroke();
      [[-0.35, 0.35], [-0.12, 0.5], [0.12, 0.5], [0.35, 0.35]].forEach(function (q) { poly(g, [[r * (q[0] - 0.08), -r * 2.55], [r * q[0], -r * (2.55 + q[1])], [r * (q[0] + 0.08), -r * 2.55]], '#DDF4FF', r * 0.03); });
      el(g, 0, -r * 2.12, r * 0.28, r * 0.3, '#050407');
      eye(g, -r * 0.11, -r * 2.14, r * 0.08, '#9FE8FF'); eye(g, r * 0.11, -r * 2.14, r * 0.08, '#9FE8FF');
    },
    frostbrute: function (g, r, c) {   // 서리 거인: 굵은 몸 + 어깨 얼음 + 얼음 뿔 + 고드름 수염
      var skin = sc(c, 0.1), dk = sc(c, -0.25);
      line(g, [[-r * 0.35, -r * 0.8], [-r * 0.45, 0]], r * 0.44); line(g, [[-r * 0.35, -r * 0.8], [-r * 0.45, 0]], r * 0.3, dk);
      line(g, [[r * 0.35, -r * 0.8], [r * 0.48, 0]], r * 0.44); line(g, [[r * 0.35, -r * 0.8], [r * 0.48, 0]], r * 0.3, skin);
      poly(g, [[-r * 0.55, -r * 0.65], [r * 0.55, -r * 0.65], [r * 0.6, -r * 0.95], [-r * 0.6, -r * 0.95]], '#3A3036', r * 0.06);
      poly(g, [[-r * 0.6, -r * 0.9], [-r * 0.95, -r * 1.8], [-r * 0.3, -r * 2.05], [r * 0.35, -r * 2.05], [r * 0.95, -r * 1.8], [r * 0.6, -r * 0.9]], skin, r * 0.09);
      line(g, [[-r * 0.9, -r * 1.75], [-r * 1.3, -r * 1.1], [-r * 1.25, -r * 0.6]], r * 0.36); line(g, [[-r * 0.9, -r * 1.75], [-r * 1.3, -r * 1.1], [-r * 1.25, -r * 0.6]], r * 0.24, dk); el(g, -r * 1.25, -r * 0.5, r * 0.25, r * 0.22, dk, r * 0.07);
      line(g, [[r * 0.9, -r * 1.75], [r * 1.3, -r * 1.15], [r * 1.3, -r * 0.6]], r * 0.36); line(g, [[r * 0.9, -r * 1.75], [r * 1.3, -r * 1.15], [r * 1.3, -r * 0.6]], r * 0.24, skin); el(g, r * 1.3, -r * 0.5, r * 0.26, r * 0.23, skin, r * 0.07);
      [[-0.85, -2.0, 0.2, 0.5], [-0.6, -2.0, 0.14, 0.35], [0.85, -2.0, 0.2, 0.5], [0.6, -2.0, 0.14, 0.35]].forEach(function (q) { poly(g, [[r * (q[0] - q[2]), r * q[1] + r * 0.18], [r * q[0], r * q[1] - r * q[3]], [r * (q[0] + q[2]), r * q[1] + r * 0.18]], '#CFEFFF', r * 0.04); });
      el(g, 0, -r * 2.15, r * 0.32, r * 0.3, skin, r * 0.07);
      [[-0.22, 0.35], [-0.08, 0.45], [0.08, 0.45], [0.22, 0.35]].forEach(function (q) { poly(g, [[r * (q[0] - 0.06), -r * 2.0], [r * q[0], -r * (2.0 - q[1])], [r * (q[0] + 0.06), -r * 2.0]], '#E8F8FF', r * 0.025); });
      horn(g, -r * 0.2, -r * 2.38, r * 0.4, -1, '#CFEFFF', r * 0.1); horn(g, r * 0.2, -r * 2.38, r * 0.4, 1, '#CFEFFF', r * 0.1);
      slit(g, -r * 0.12, -r * 2.2, r * 0.07, '#9FE8FF', 0.15); slit(g, r * 0.12, -r * 2.2, r * 0.07, '#9FE8FF', -0.15);
    },
    icearcher: function (g, r, c) {   // 서리 해골 궁수: 서리 낀 뼈 + 두건 망토 + 당긴 활
      bone(g, [-r * 0.2, -r * 1.1], [-r * 0.35, -r * 0.55], r * 0.11); bone(g, [-r * 0.35, -r * 0.55], [-r * 0.4, -r * 0.03], r * 0.1);
      bone(g, [r * 0.2, -r * 1.1], [r * 0.32, -r * 0.55], r * 0.11); bone(g, [r * 0.32, -r * 0.55], [r * 0.4, -r * 0.03], r * 0.1);
      rag(g, -r * 0.45, r * 0.45, -r * 2.05, -r * 0.7, 5, sc(c, -0.6), r * 0.06);
      ribs(g, 0, -r * 1.65, r * 0.3, r * 0.26, r * 0.85);
      g.beginPath(); g.moveTo(r * 0.85, -r * 2.5); g.quadraticCurveTo(r * 1.35, -r * 1.6, r * 0.85, -r * 0.7); g.lineWidth = r * 0.17; g.strokeStyle = INK; g.stroke(); g.lineWidth = r * 0.09; g.strokeStyle = '#7FAFC8'; g.stroke();
      line(g, [[r * 0.85, -r * 2.5], [r * 0.35, -r * 1.6], [r * 0.85, -r * 0.7]], r * 0.03, '#E8F8FF');
      bone(g, [r * 0.3, -r * 1.9], [r * 0.95, -r * 1.65], r * 0.09); bone(g, [-r * 0.25, -r * 1.9], [r * 0.35, -r * 1.62], r * 0.09);
      line(g, [[r * 0.35, -r * 1.6], [r * 1.35, -r * 1.6]], r * 0.05, '#2A2226'); poly(g, [[r * 1.45, -r * 1.6], [r * 1.3, -r * 1.68], [r * 1.3, -r * 1.52]], '#BFEFFF');
      skull(g, 0, -r * 2.3, r * 0.34, '#9FE8FF', false);
      g.beginPath(); g.moveTo(-r * 0.45, -r * 2.15); g.quadraticCurveTo(-r * 0.5, -r * 2.85, r * 0.05, -r * 2.85); g.quadraticCurveTo(r * 0.5, -r * 2.75, r * 0.42, -r * 2.25); g.lineTo(r * 0.34, -r * 2.45); g.quadraticCurveTo(0, -r * 2.75, -r * 0.34, -r * 2.45); g.closePath(); g.fillStyle = sc(c, -0.6); g.fill(); g.lineWidth = r * 0.06; g.strokeStyle = INK; g.stroke();
    },
    frostking: function (g, r, c) {   // 서리 거인 왕: 얼음 왕관 가시 + 고드름 수염 + 얼음 도끼 + 판금
      var skin = '#7E98A8', dk = '#556A78', arm = '#3E4A56';
      line(g, [[-r * 0.3, -r * 0.9], [-r * 0.45, 0]], r * 0.4); line(g, [[-r * 0.3, -r * 0.9], [-r * 0.45, 0]], r * 0.27, arm);
      line(g, [[r * 0.3, -r * 0.9], [r * 0.45, 0]], r * 0.4); line(g, [[r * 0.3, -r * 0.9], [r * 0.45, 0]], r * 0.27, arm);
      poly(g, [[-r * 0.65, -r * 0.85], [-r * 0.85, -r * 1.85], [-r * 0.3, -r * 2.05], [r * 0.3, -r * 2.05], [r * 0.85, -r * 1.85], [r * 0.65, -r * 0.85]], arm, r * 0.07);
      poly(g, [[-r * 0.4, -r * 1.95], [r * 0.4, -r * 1.95], [r * 0.3, -r * 1.2], [-r * 0.3, -r * 1.2]], '#5A6A78', r * 0.04); line(g, [[0, -r * 1.9], [0, -r * 1.25]], r * 0.04, INK);
      [[-1, 1], [1, 1]].forEach(function (q) { var s = q[0]; poly(g, [[s * r * 0.75, -r * 2.05], [s * r * 1.2, -r * 1.95], [s * r * 1.25, -r * 1.6], [s * r * 0.8, -r * 1.65]], '#CFEFFF', r * 0.05); poly(g, [[s * r * 1.0, -r * 2.0], [s * r * 1.15, -r * 2.45], [s * r * 1.2, -r * 1.98]], '#E8F8FF', r * 0.03); });
      line(g, [[-r * 1.0, -r * 1.7], [-r * 1.25, -r * 1.05], [-r * 1.1, -r * 0.6]], r * 0.34); line(g, [[-r * 1.0, -r * 1.7], [-r * 1.25, -r * 1.05], [-r * 1.1, -r * 0.6]], r * 0.22, skin);
      line(g, [[r * 1.0, -r * 1.7], [r * 1.25, -r * 1.3], [r * 1.35, -r * 0.95]], r * 0.34); line(g, [[r * 1.0, -r * 1.7], [r * 1.25, -r * 1.3], [r * 1.35, -r * 0.95]], r * 0.22, skin);
      line(g, [[r * 1.35, r * 0.05], [r * 1.35, -r * 2.4]], r * 0.12); line(g, [[r * 1.35, r * 0.05], [r * 1.35, -r * 2.4]], r * 0.06, '#3A2E26');
      poly(g, [[r * 1.35, -r * 2.35], [r * 1.7, -r * 2.6], [r * 1.95, -r * 2.15], [r * 1.75, -r * 1.75], [r * 1.35, -r * 1.95]], '#5E86A0', r * 0.05); line(g, [[r * 1.72, -r * 2.55], [r * 1.92, -r * 2.15], [r * 1.73, -r * 1.8]], r * 0.05, '#CFEFFF');
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4; el(g, r * 1.65, -r * 2.2, r * 0.45, r * 0.45, '#9FE8FF'); g.restore();
      el(g, 0, -r * 2.25, r * 0.3, r * 0.3, skin, r * 0.06);
      [[-0.22, 0.45], [-0.08, 0.6], [0.08, 0.6], [0.22, 0.45]].forEach(function (q) { poly(g, [[r * (q[0] - 0.06), -r * 2.1], [r * q[0], -r * (2.1 - q[1])], [r * (q[0] + 0.06), -r * 2.1]], '#E8F8FF', r * 0.025); });
      slit(g, -r * 0.12, -r * 2.3, r * 0.07, '#9FE8FF', 0.15); slit(g, r * 0.12, -r * 2.3, r * 0.07, '#9FE8FF', -0.15);
      [[-0.3, 0.35], [-0.15, 0.55], [0, 0.75], [0.15, 0.55], [0.3, 0.35]].forEach(function (q) { poly(g, [[r * (q[0] - 0.07), -r * 2.45], [r * q[0], -r * (2.45 + q[1])], [r * (q[0] + 0.07), -r * 2.45]], '#CFEFFF', r * 0.03); });
    },
    // ---------- 화산 ----------
    imp: function (g, r, c) {   // 불꽃 악마: 굽은 뿔 + 작은 박쥐 날개 + 갈래 꼬리 + 손의 불
      var skin = sc(c, -0.25), dk = sc(c, -0.55);
      poly(g, [[-r * 0.2, -r * 1.6], [-r * 1.2, -r * 2.2], [-r * 1.0, -r * 1.6], [-r * 1.3, -r * 1.3], [-r * 0.3, -r * 1.25]], dk, r * 0.07);
      poly(g, [[r * 0.2, -r * 1.6], [r * 1.2, -r * 2.25], [r * 1.0, -r * 1.6], [r * 1.3, -r * 1.3], [r * 0.3, -r * 1.25]], dk, r * 0.07);
      g.beginPath(); g.moveTo(-r * 0.2, -r * 0.8); g.quadraticCurveTo(-r * 1.1, -r * 0.6, -r * 1.2, -r * 1.2); g.lineWidth = r * 0.12; g.strokeStyle = INK; g.stroke(); g.lineWidth = r * 0.06; g.strokeStyle = skin; g.stroke();
      poly(g, [[-r * 1.2, -r * 1.2], [-r * 1.35, -r * 1.4], [-r * 1.05, -r * 1.3]], skin, r * 0.04);
      line(g, [[-r * 0.2, -r * 0.85], [-r * 0.35, -r * 0.4], [-r * 0.25, 0]], r * 0.22); line(g, [[-r * 0.2, -r * 0.85], [-r * 0.35, -r * 0.4], [-r * 0.25, 0]], r * 0.13, skin);
      line(g, [[r * 0.2, -r * 0.85], [r * 0.38, -r * 0.4], [r * 0.3, 0]], r * 0.22); line(g, [[r * 0.2, -r * 0.85], [r * 0.38, -r * 0.4], [r * 0.3, 0]], r * 0.13, skin);
      poly(g, [[-r * 0.38, -r * 0.8], [r * 0.38, -r * 0.8], [r * 0.48, -r * 1.55], [-r * 0.48, -r * 1.55]], skin, r * 0.08);
      line(g, [[-r * 0.2, -r * 1.35], [0, -r * 1.15], [r * 0.2, -r * 1.35]], r * 0.04, dk);
      line(g, [[r * 0.4, -r * 1.45], [r * 0.85, -r * 1.25]], r * 0.18); line(g, [[r * 0.4, -r * 1.45], [r * 0.85, -r * 1.25]], r * 0.1, skin);
      flames(g, r * 0.95, -r * 1.25, r * 0.35, r * 0.6, 3, 'rgba(255,120,30,.85)', 'rgba(255,230,140,.9)');
      el(g, 0, -r * 1.85, r * 0.36, r * 0.34, skin, r * 0.08);
      horn(g, -r * 0.2, -r * 2.05, r * 0.5, -1, '#2A1E1A', r * 0.12); horn(g, r * 0.2, -r * 2.05, r * 0.5, 1, '#2A1E1A', r * 0.12);
      slit(g, -r * 0.13, -r * 1.9, r * 0.07, '#FFD24A', 0.2); slit(g, r * 0.13, -r * 1.9, r * 0.07, '#FFD24A', -0.2);
      poly(g, [[-r * 0.18, -r * 1.72], [r * 0.18, -r * 1.72], [0, -r * 1.62]], '#0A0606');
      poly(g, [[-r * 0.1, -r * 1.72], [-r * 0.06, -r * 1.64], [-r * 0.02, -r * 1.72]], BONE); poly(g, [[r * 0.02, -r * 1.72], [r * 0.06, -r * 1.64], [r * 0.1, -r * 1.72]], BONE);
    },
    lavabeast: function (g, r, c) {   // 용암 괴수: 흑요석 껍질 + 갈라진 틈의 용암 + 빛나는 아가리
      var rock = '#2A2224', dk = '#1A1416';
      line(g, [[-r * 0.5, -r * 0.6], [-r * 0.65, 0]], r * 0.42); line(g, [[-r * 0.5, -r * 0.6], [-r * 0.65, 0]], r * 0.28, dk);
      line(g, [[r * 0.5, -r * 0.6], [r * 0.7, 0]], r * 0.42); line(g, [[r * 0.5, -r * 0.6], [r * 0.7, 0]], r * 0.28, rock);
      poly(g, [[-r * 1.0, -r * 0.5], [-r * 1.15, -r * 1.3], [-r * 0.6, -r * 1.85], [r * 0.4, -r * 1.9], [r * 1.1, -r * 1.45], [r * 1.05, -r * 0.5]], rock, r * 0.1);
      g.save(); g.globalCompositeOperation = 'lighter';
      [[-0.7, -0.7, -0.3, -1.3, 0.1, -1.1], [0.2, -1.7, 0.4, -1.2, 0.85, -1.0], [-0.6, -1.6, -0.35, -1.7]].forEach(function (q) { var pts = []; for (var k = 0; k < q.length; k += 2) pts.push([r * q[k], r * q[k + 1]]); line(g, pts, r * 0.11, 'rgba(255,110,30,.9)'); line(g, pts, r * 0.04, '#FFE08A'); });
      g.restore();
      [[-0.75, -1.75, 0.15, 0.55], [-0.35, -1.9, 0.14, 0.45], [0.3, -1.92, 0.14, 0.5], [0.8, -1.6, 0.12, 0.4]].forEach(function (q) { poly(g, [[r * (q[0] - q[2]), r * q[1] + r * 0.15], [r * q[0], r * q[1] - r * q[3]], [r * (q[0] + q[2]), r * q[1] + r * 0.15]], dk, r * 0.05); });
      poly(g, [[r * 0.6, -r * 1.05], [r * 1.45, -r * 1.0], [r * 1.5, -r * 0.65], [r * 0.6, -r * 0.6]], rock, r * 0.08);
      poly(g, [[r * 0.85, -r * 0.85], [r * 1.45, -r * 0.82], [r * 1.0, -r * 0.7]], '#0A0606');
      g.save(); g.globalCompositeOperation = 'lighter'; el(g, r * 1.1, -r * 0.8, r * 0.35, r * 0.14, 'rgba(255,120,30,.8)'); g.restore();
      for (var t = 0; t < 4; t++) poly(g, [[r * (0.9 + t * 0.13), -r * 0.86], [r * (0.95 + t * 0.13), -r * 0.74], [r * (1.0 + t * 0.13), -r * 0.86]], '#3A302C');
      eye(g, r * 0.75, -r * 1.25, r * 0.1, '#FF8A2A'); eye(g, r * 1.05, -r * 1.2, r * 0.09, '#FF8A2A');
      g.save(); g.globalCompositeOperation = 'lighter'; el(g, r * 1.0, r * 0.0, r * 0.12, r * 0.06, 'rgba(255,120,30,.8)'); el(g, -r * 0.8, -r * 0.3, r * 0.06, r * 0.12, 'rgba(255,120,30,.7)'); g.restore();
    },
    ashwing: function (g, r, c) {   // 재 날개 악마 (떠서 쏨): 막 날개 + 불씨 가장자리 + 뿔
      var y0 = -r * 1.55, dk = '#1E1416', mem = '#3A2224';
      [[-1], [1]].forEach(function (q) { var s = q[0];
        poly(g, [[s * r * 0.2, y0 - r * 0.25], [s * r * 0.9, y0 - r * 1.05], [s * r * 1.95, y0 - r * 0.85], [s * r * 1.6, y0 - r * 0.25], [s * r * 1.75, y0 + r * 0.2], [s * r * 1.15, y0 + r * 0.05], [s * r * 1.05, y0 + r * 0.45], [s * r * 0.4, y0 + r * 0.15]], mem, r * 0.07);
        line(g, [[s * r * 0.2, y0 - r * 0.25], [s * r * 0.9, y0 - r * 1.05], [s * r * 1.95, y0 - r * 0.85]], r * 0.1, dk);
        [[1.6, -0.25], [1.15, 0.05], [0.4, 0.15]].forEach(function (p) { line(g, [[s * r * 0.9, y0 - r * 1.05], [s * r * p[0], y0 + r * p[1]]], r * 0.04, dk); });
        g.save(); g.globalCompositeOperation = 'lighter'; line(g, [[s * r * 1.6, y0 - r * 0.25], [s * r * 1.75, y0 + r * 0.2], [s * r * 1.15, y0 + r * 0.05], [s * r * 1.05, y0 + r * 0.45]], r * 0.05, 'rgba(255,110,40,.8)'); g.restore(); });
      el(g, 0, y0 + r * 0.25, r * 0.26, r * 0.55, dk, r * 0.07);
      line(g, [[-r * 0.1, y0 + r * 0.7], [-r * 0.2, y0 + r * 1.2]], r * 0.08, dk); line(g, [[r * 0.1, y0 + r * 0.7], [r * 0.2, y0 + r * 1.2]], r * 0.08, dk);
      el(g, 0, y0 - r * 0.45, r * 0.27, r * 0.25, '#3A2224', r * 0.07);
      horn(g, -r * 0.15, y0 - r * 0.6, r * 0.45, -1, '#B9AFA0', r * 0.09); horn(g, r * 0.15, y0 - r * 0.6, r * 0.45, 1, '#B9AFA0', r * 0.09);
      slit(g, -r * 0.1, y0 - r * 0.46, r * 0.06, '#FF8A2A', 0.2); slit(g, r * 0.1, y0 - r * 0.46, r * 0.06, '#FF8A2A', -0.2);
    },
    demonlord: function (g, r, c) {   // 불꽃 대악마: 거대한 굽은 뿔 + 불꽃 관 + 가시 어깨 + 사슬 팔 + 가슴 룬 + 큰 칼
      var skin = '#5A2420', dk = '#3A1614', arm = '#241A1C';
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35; el(g, 0, -r * 2.3, r * 1.0, r * 0.7, '#FF6A2A'); g.restore();
      poly(g, [[-r * 0.5, -r * 1.9], [-r * 1.6, -r * 2.5], [-r * 1.45, -r * 1.7], [-r * 1.75, -r * 1.2], [-r * 0.6, -r * 1.3]], '#2A1416', r * 0.05);
      poly(g, [[r * 0.5, -r * 1.9], [r * 1.6, -r * 2.5], [r * 1.45, -r * 1.7], [r * 1.75, -r * 1.2], [r * 0.6, -r * 1.3]], '#2A1416', r * 0.05);
      line(g, [[-r * 0.3, -r * 0.9], [-r * 0.5, -r * 0.4], [-r * 0.4, 0]], r * 0.38); line(g, [[-r * 0.3, -r * 0.9], [-r * 0.5, -r * 0.4], [-r * 0.4, 0]], r * 0.25, dk);
      line(g, [[r * 0.3, -r * 0.9], [r * 0.5, -r * 0.4], [r * 0.45, 0]], r * 0.38); line(g, [[r * 0.3, -r * 0.9], [r * 0.5, -r * 0.4], [r * 0.45, 0]], r * 0.25, skin);
      poly(g, [[-r * 0.45, -r * 0.85], [r * 0.45, -r * 0.85], [r * 0.85, -r * 1.95], [-r * 0.85, -r * 1.95]], skin, r * 0.07);
      g.save(); g.globalCompositeOperation = 'lighter'; line(g, [[0, -r * 1.75], [-r * 0.22, -r * 1.45], [0, -r * 1.15], [r * 0.22, -r * 1.45], [0, -r * 1.75]], r * 0.06, '#FF9A3A'); g.restore();
      [[-1], [1]].forEach(function (q) { var s = q[0]; poly(g, [[s * r * 0.6, -r * 2.0], [s * r * 1.15, -r * 1.95], [s * r * 1.2, -r * 1.6], [s * r * 0.7, -r * 1.6]], arm, r * 0.05);
        poly(g, [[s * r * 0.8, -r * 1.98], [s * r * 0.95, -r * 2.35], [s * r * 1.02, -r * 1.96]], BONE, r * 0.03); poly(g, [[s * r * 1.02, -r * 1.9], [s * r * 1.25, -r * 2.15], [s * r * 1.18, -r * 1.8]], BONE, r * 0.03); });
      line(g, [[-r * 1.0, -r * 1.75], [-r * 1.3, -r * 1.1], [-r * 1.15, -r * 0.6]], r * 0.34); line(g, [[-r * 1.0, -r * 1.75], [-r * 1.3, -r * 1.1], [-r * 1.15, -r * 0.6]], r * 0.22, skin);
      chain(g, [[-r * 1.25, -r * 1.2], [-r * 1.5, -r * 0.7], [-r * 1.4, -r * 0.2]], r * 0.07);
      line(g, [[r * 1.0, -r * 1.75], [r * 1.3, -r * 1.4], [r * 1.45, -r * 1.05]], r * 0.34); line(g, [[r * 1.0, -r * 1.75], [r * 1.3, -r * 1.4], [r * 1.45, -r * 1.05]], r * 0.22, skin);
      poly(g, [[r * 1.4, -r * 1.0], [r * 1.55, -r * 1.05], [r * 2.0, -r * 2.75], [r * 1.75, -r * 2.85]], '#2E2A2C', r * 0.05);
      g.save(); g.globalCompositeOperation = 'lighter'; line(g, [[r * 1.55, -r * 1.1], [r * 1.92, -r * 2.7]], r * 0.04, '#FF7A2A'); g.restore();
      el(g, 0, -r * 2.2, r * 0.38, r * 0.36, skin, r * 0.07);
      horn(g, -r * 0.25, -r * 2.4, r * 0.95, -1, '#1A1214', r * 0.18); horn(g, r * 0.25, -r * 2.4, r * 0.95, 1, '#1A1214', r * 0.18);
      slit(g, -r * 0.14, -r * 2.25, r * 0.08, '#FFD24A', 0.25); slit(g, r * 0.14, -r * 2.25, r * 0.08, '#FFD24A', -0.25);
      poly(g, [[-r * 0.2, -r * 2.05], [r * 0.2, -r * 2.05], [r * 0.12, -r * 1.95], [-r * 0.12, -r * 1.95]], '#0A0606');
      flames(g, 0, -r * 2.55, r * 0.6, r * 0.55, 5, 'rgba(255,110,30,.75)', 'rgba(255,230,140,.8)');
    }
  };
  G.MONSTERS = { looks: L, eyes: function () { var e = EYES; EYES = []; return e; } };
})();

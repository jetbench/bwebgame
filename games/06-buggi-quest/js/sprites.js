/* 출처: games/03-buggi-dig/js/sprites.js 복사 (그 파일은 2번·1번 sprites.js 복사본) → 광부 소품을 빼고 직업 소품 3벌(기사 투구·검·방패 / 마법사 모자·지팡이 / 요정 잎사귀 망토·활)을 얹음.
 * 노란 버카(더듬이 없음, 분홍 스카프)·노란 버기(더듬이, 분홍 스카프)는 마을 상인·강화 장인 NPC 로 쓴다 (주인 2026-12-22 허락).
 * 버기 몸·얼굴·팔다리는 원본 그대로: assets/buggi.png(주인 favicon.svg 에서 배경만 뺀 것) 를 그리고, 못 읽으면 같은 path 로 그린다.
 * 팔다리: devtools buggi.mjs 와 같은 규칙 (몸 너비의 6.6% 균일 선, 둥근 끝, 손발 덩어리 없음, 한 팔 위·한 팔 아래).
 * 소품은 몸 위·뒤에 얹기만 한다. 몸·얼굴·팔다리는 절대 늘이거나 찌그러뜨리거나 뒤집지 않는다 (회전·이동·같은 배율 크기만). */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette, INK = P.ink;

  var BODY_PATH = 'M184 738c-40 34-70 56-70 104 0 46 34 92 66 110 30 12 130 18 180 8 36-10 59-50 58-98-1-40-20-62-44-88z';
  var SHADE_PATH = 'M417 850c3 54-20 100-57 110-30 6-74 6-110 4 80-8 140-50 167-114z';
  var ANT_PATH = 'M228 609l22 32M346 615l-22 30';
  var SCARF_PATH = 'M187 741q40 38 80 53 56-2 104-18l-105 77z';
  var SCARF_SHADE = 'M371 776l-105 77-2-22q62-18 107-55z';
  var SMILE = 'M248 734q27 18 54 0';

  var REACH = 0.75, LW = 20;
  var LA = [[-143, 56], [-203, 57], [-209, 80]];
  var RA = [[126, 93], [144, 92], [158, 60]];
  var LL = [[-89, 232], [-95, 258], [-125, 258]];
  var RL = [[20, 242], [20, 275], [20, 307]];
  // 그림 상자: 소품(모자 끝·방패·활)이 들어가게 넓힘. 모든 종류가 같은 상자 → 버기 크기가 직업마다 같다
  var VB = [-290, -340, 580, 650];
  var BAKE_PX = 8, OUTLINE = 1.5;

  var KINDS = {
    knight: { body: P.buggi, shade: P.buggiShade, scarf: P.scarf, scarfShade: '#e6d200', hl: '#d3f3ff', ant: true, own: true, props: 'knight' },
    mage: { body: P.buggi, shade: P.buggiShade, scarf: P.scarf, scarfShade: '#e6d200', hl: '#d3f3ff', ant: true, own: true, props: 'mage' },
    fairy: { body: P.buggi, shade: P.buggiShade, scarf: P.scarf, scarfShade: '#e6d200', hl: '#d3f3ff', ant: true, own: true, props: 'fairy' },
    plain: { body: P.buggi, shade: P.buggiShade, scarf: P.scarf, scarfShade: '#e6d200', hl: '#d3f3ff', ant: true, own: true, props: null },
    buka: { body: P.yellow, shade: P.yellowShade, scarf: P.pinkScarf, scarfShade: P.pinkScarfShade, hl: '#fdffe6', ant: false, props: null },
    ybuggi: { body: P.yellow, shade: P.yellowShade, scarf: P.pinkScarf, scarfShade: P.pinkScarfShade, hl: '#fdffe6', ant: true, props: 'hammer' }
  };

  var paths = null;
  function getPaths() {
    if (paths) return paths;
    paths = {};
    try {
      paths.body = new Path2D(BODY_PATH); paths.shade = new Path2D(SHADE_PATH); paths.ant = new Path2D(ANT_PATH);
      paths.scarf = new Path2D(SCARF_PATH); paths.scarfShade = new Path2D(SCARF_SHADE); paths.smile = new Path2D(SMILE);
    } catch (e) { paths = null; }
    return paths;
  }
  function limbPath(g, l) {
    var p0 = l[0], p1 = l[1], p2 = l[2];
    function s(p) { return [p0[0] + (p[0] - p0[0]) * REACH, p0[1] + (p[1] - p0[1]) * REACH]; }
    var a = s(p1), b = s(p2), dx = -p0[0], dy = 120 - p0[1], len = Math.hypot(dx, dy);
    var pin = [p0[0] + dx / len * 26, p0[1] + dy / len * 26];
    g.beginPath(); g.moveTo(pin[0], pin[1]); g.lineTo(p0[0], p0[1]); g.quadraticCurveTo(a[0], a[1], b[0], b[1]); g.stroke();
  }
  function drawLimbs(g, color) {
    g.save(); g.strokeStyle = color; g.lineWidth = LW; g.lineCap = 'round'; g.lineJoin = 'round';
    limbPath(g, LL); limbPath(g, RL); limbPath(g, LA); limbPath(g, RA); g.restore();
  }
  function drawBodyPaths(g, k) {
    var p = getPaths();
    g.save(); g.translate(-281, -723);
    if (p) { g.fillStyle = k.body; g.fill(p.body); g.fillStyle = k.shade; g.fill(p.shade); }
    g.save(); g.translate(147, 821); g.rotate(22 * Math.PI / 180); g.fillStyle = k.hl; g.beginPath(); g.ellipse(0, 0, 12, 22, 0, 0, Math.PI * 2); g.fill(); g.restore();
    if (k.ant && p) { g.strokeStyle = k.body; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p.ant); }
    g.fillStyle = k.body; g.beginPath(); g.arc(281, 723, 98, 0, Math.PI * 2); g.fill();
    g.save(); g.translate(217, 668); g.rotate(25 * Math.PI / 180); g.fillStyle = k.hl; g.beginPath(); g.ellipse(0, 0, 10, 18, 0, 0, Math.PI * 2); g.fill(); g.restore();
    if (p) {
      g.fillStyle = k.scarf; g.strokeStyle = k.scarf; g.lineWidth = 9; g.lineJoin = 'round'; g.fill(p.scarf); g.stroke(p.scarf);
      g.fillStyle = k.scarfShade; g.fill(p.scarfShade);
    }
    g.fillStyle = INK;
    g.beginPath(); g.ellipse(249, 692, 9.5, 10.5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(301, 692, 9.5, 10.5, 0, 0, Math.PI * 2); g.fill();
    if (p) { g.strokeStyle = INK; g.lineWidth = 11; g.lineCap = 'round'; g.stroke(p.smile); }
    g.restore();
  }
  /** 더듬이를 원래 자리 그대로 모자·투구 위로 다시 그림 (구멍으로 나온 것처럼) */
  function antennaeOver(g, k) {
    var p = getPaths(); if (!k.ant || !p) return;
    g.save(); g.translate(-281, -723); g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = 18; g.stroke(p.ant);
    g.strokeStyle = k.body; g.lineWidth = 12; g.stroke(p.ant);
    g.restore();
  }
  function stroke(g, w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }

  // ---------- 소품 ----------
  function leaf(g, x, y, rot, len, wid, col) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(wid, -len * 0.45, 0, -len); g.quadraticCurveTo(-wid, -len * 0.45, 0, 0); g.closePath();
    g.fillStyle = col; g.fill(); stroke(g, 7);
    g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -len * 0.85); g.strokeStyle = 'rgba(43,33,24,.45)'; g.lineWidth = 4; g.stroke();
    g.restore();
  }
  function drawBack(g, k) {
    if (k.props === 'fairy') {   // 잎사귀 망토: 몸 뒤에서 양옆으로 비죽
      var L = [[-118, 70, -2.2, 120, '#6FAF3F'], [-140, 150, -1.95, 126, '#4E8A2E'], [-120, 230, -1.6, 104, '#88C24F'],
        [112, 150, 1.95, 118, '#4E8A2E'], [100, 236, 1.6, 100, '#6FAF3F'], [-40, 250, -2.9, 90, '#88C24F'], [60, 252, 2.9, 86, '#4E8A2E']];
      L.forEach(function (l) { leaf(g, l[0], l[1], l[2], l[3], 46, l[4]); });
    }
  }
  function drawProps(g, k) {
    var pr = k.props;
    if (pr === 'knight') {
      // 검 (들어 올린 손 150,68)
      g.save(); g.translate(150, 68); g.rotate(0.28);
      g.beginPath(); g.moveTo(-14, -26); g.lineTo(-14, -205); g.lineTo(0, -245); g.lineTo(14, -205); g.lineTo(14, -26); g.closePath();
      g.fillStyle = '#E6ECF2'; g.fill(); stroke(g, 7);
      g.beginPath(); g.moveTo(0, -40); g.lineTo(0, -200); g.strokeStyle = '#B8C3CF'; g.lineWidth = 5; g.stroke();
      g.beginPath(); g.rect(-44, -30, 88, 16); g.fillStyle = P.gold; g.fill(); stroke(g, 6);
      g.beginPath(); g.rect(-9, -16, 18, 50); g.fillStyle = '#8E5A39'; g.fill(); stroke(g, 6);
      g.beginPath(); g.arc(0, 40, 11, 0, Math.PI * 2); g.fillStyle = P.gold; g.fill(); stroke(g, 5);
      g.restore();
      // 방패 (내린 손 −192,74)
      g.save(); g.translate(-208, 100);
      g.beginPath(); g.moveTo(-58, -64); g.quadraticCurveTo(0, -80, 58, -64); g.quadraticCurveTo(62, 30, 0, 86); g.quadraticCurveTo(-62, 30, -58, -64); g.closePath();
      g.fillStyle = '#B84A3A'; g.fill(); stroke(g, 8);
      g.beginPath(); g.moveTo(-40, -50); g.quadraticCurveTo(0, -62, 40, -50); g.quadraticCurveTo(44, 22, 0, 64); g.quadraticCurveTo(-44, 22, -40, -50); g.closePath();
      g.strokeStyle = P.gold; g.lineWidth = 8; g.stroke();
      leaf(g, 0, 30, 0, 66, 22, P.gold);
      g.restore();
      // 투구 (은빛 돔 + 금 띠 + 빨간 깃)
      g.save();
      g.beginPath(); g.ellipse(-6, -112, 18, 34, -0.35, 0, Math.PI * 2); g.fillStyle = '#D9503F'; g.fill(); stroke(g, 6);
      g.beginPath(); g.moveTo(-102, -50); g.bezierCurveTo(-102, -102, -54, -112, 0, -112); g.bezierCurveTo(54, -112, 102, -102, 102, -50); g.closePath();
      g.fillStyle = '#C9D3DE'; g.fill(); stroke(g, 7);
      g.beginPath(); g.moveTo(-70, -64); g.bezierCurveTo(-60, -94, -30, -102, -8, -103); g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineCap = 'round'; g.stroke();
      g.beginPath(); g.rect(-112, -62, 224, 18); g.fillStyle = P.gold; g.fill(); stroke(g, 6);
      [-70, 0, 70].forEach(function (x) { g.beginPath(); g.arc(x, -53, 5, 0, Math.PI * 2); g.fillStyle = '#FFF4C8'; g.fill(); });
      g.restore();
      antennaeOver(g, k);
    } else if (pr === 'mage') {
      // 지팡이
      g.save();
      g.beginPath(); g.moveTo(140, 236); g.lineTo(166, -128); stroke(g, 20);
      g.beginPath(); g.moveTo(140, 236); g.lineTo(166, -128); g.strokeStyle = '#8E5A39'; g.lineWidth = 12; g.stroke();
      g.beginPath(); g.arc(168, -156, 44, 0, Math.PI * 2); g.fillStyle = 'rgba(159,231,255,.28)'; g.fill();
      g.beginPath(); g.arc(168, -156, 27, 0, Math.PI * 2); g.fillStyle = '#9FE7FF'; g.fill(); stroke(g, 7);
      g.beginPath(); g.arc(160, -164, 8, 0, Math.PI * 2); g.fillStyle = '#FFFFFF'; g.fill();
      g.restore();
      // 뾰족 모자
      g.save();
      g.beginPath(); g.moveTo(-80, -72); g.quadraticCurveTo(-36, -190, 46, -318); g.quadraticCurveTo(36, -190, 84, -72); g.closePath();
      g.fillStyle = '#5B4FB0'; g.fill(); stroke(g, 7);
      g.beginPath(); g.moveTo(-46, -150); g.quadraticCurveTo(-10, -230, 40, -300); g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke();
      g.beginPath(); g.ellipse(0, -66, 136, 26, 0, 0, Math.PI * 2); g.fillStyle = '#4A3F96'; g.fill(); stroke(g, 7);
      g.beginPath(); g.moveTo(-80, -84); g.quadraticCurveTo(0, -100, 82, -84); g.lineTo(78, -104); g.quadraticCurveTo(0, -120, -76, -104); g.closePath(); g.fillStyle = P.gold; g.fill(); stroke(g, 5);
      [[-10, -170, 13], [26, -232, 9], [-34, -128, 8]].forEach(function (s) { star(g, s[0], s[1], s[2]); });
      g.restore();
      antennaeOver(g, k);
    } else if (pr === 'fairy') {
      // 활 (들어 올린 손을 지나는 시위)
      g.save();
      g.beginPath(); g.moveTo(150, -96); g.quadraticCurveTo(258, 68, 150, 232); stroke(g, 18);
      g.beginPath(); g.moveTo(150, -96); g.quadraticCurveTo(258, 68, 150, 232); g.strokeStyle = '#A0673A'; g.lineWidth = 11; g.stroke();
      g.beginPath(); g.moveTo(150, -96); g.lineTo(150, 232); g.strokeStyle = '#F6E7C8'; g.lineWidth = 4; g.stroke();
      leaf(g, 196, -30, 0.9, 40, 14, '#88C24F');
      g.restore();
      // 망토 매듭 잎 (스카프 위 작은 잎 — 스카프 모양은 그대로)
      leaf(g, -96, 30, -1.1, 50, 18, '#4E8A2E');
    } else if (pr === 'hammer') {   // 강화 장인 (노란 버기)
      g.save(); g.translate(150, 68); g.rotate(-0.35);
      g.beginPath(); g.rect(-8, -150, 16, 170); g.fillStyle = '#8E5A39'; g.fill(); stroke(g, 6);
      g.beginPath(); g.rect(-50, -190, 100, 52); g.fillStyle = '#9AA6B4'; g.fill(); stroke(g, 7);
      g.restore();
    }
  }
  function star(g, x, y, r) {
    g.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fillStyle = '#FFE38A'; g.fill();
  }

  var svgImg = null, svgOk = false, baked = {};

  function bake(kind) {
    var k = KINDS[kind];
    var scale = C.buggiHeight / VB[3], px = scale * BAKE_PX, pad = Math.ceil(OUTLINE * BAKE_PX) + 2;
    var cw = Math.ceil(VB[2] * px) + pad * 2, ch = Math.ceil(VB[3] * px) + pad * 2;
    var a = document.createElement('canvas'); a.width = cw; a.height = ch;
    var g = a.getContext('2d');
    g.translate(pad - VB[0] * px, pad - VB[1] * px); g.scale(px, px);
    drawBack(g, k);
    drawLimbs(g, k.body);
    if (k.own && svgOk) g.drawImage(svgImg, -300 / 1.75, (44 - 262) / 1.75, 552 / 1.75, 656 / 1.75);
    else drawBodyPaths(g, k);
    drawProps(g, k);
    var b = document.createElement('canvas'); b.width = cw; b.height = ch;
    var h = b.getContext('2d'), r = OUTLINE * BAKE_PX;
    for (var i = 0; i < 16; i++) { var ang = i / 16 * Math.PI * 2; h.drawImage(a, Math.cos(ang) * r, Math.sin(ang) * r); }
    h.globalCompositeOperation = 'source-in'; h.fillStyle = INK; h.fillRect(0, 0, cw, ch);
    h.globalCompositeOperation = 'source-over'; h.drawImage(a, 0, 0);
    // 발끝 = 오른 다리 끝 (RL 끝 + 선 반지름)
    var foot = RL[0][1] + (RL[2][1] - RL[0][1]) * REACH + LW / 2;
    baked[kind] = { canvas: b, w: cw / BAKE_PX, h: ch / BAKE_PX, cx: (pad - VB[0] * px) / BAKE_PX, headY: (pad - VB[1] * px) / BAKE_PX, footY: (pad + (foot - VB[1]) * px) / BAKE_PX, scale: scale };
  }
  function bakeAll() { for (var kind in KINDS) bake(kind); }
  function init() {
    bakeAll();
    try {
      svgImg = new Image();
      svgImg.onload = function () { svgOk = true; try { for (var kd in KINDS) if (KINDS[kd].own) bake(kd); } catch (e) { svgOk = false; bakeAll(); } };
      svgImg.onerror = function () { svgOk = false; };
      svgImg.src = 'assets/buggi.png';   // png(2x, buggi.svg 와 같은 viewBox): 강제 다크 모드가 svg 색을 바꾸는 브라우저 대비
    } catch (e) { /* 대체 그림 유지 */ }
  }
  /** (x, feetY) = 발끝 가운데. rot = 통째 회전(몸 가운데 기준). scale = 같은 배율 크기 (비율 유지) */
  function draw(ctx, kind, x, feetY, rot, alpha, scale) {
    var s = baked[kind]; if (!s) return;
    var k = scale || 1, pivotY = s.headY + (s.footY - s.headY) * 0.55;
    ctx.save();
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha *= alpha;
    ctx.translate(x, feetY - (s.footY - pivotY) * k);
    if (rot) ctx.rotate(rot);
    if (k !== 1) ctx.scale(k, k);
    ctx.drawImage(s.canvas, -s.cx, -pivotY, s.w, s.h);
    ctx.restore();
  }
  G.sprites = { init: init, draw: draw, info: function (k) { return baked[k]; }, svgLoaded: function () { return svgOk; } };
})();

/* 출처: games/02-block-raid/js/sprites.js 복사 (그 파일은 1번 sprites.js 복사본). 버기만 남기고 광부 헬멧·곡괭이 소품을 얹음 (몸·얼굴·팔다리는 그대로).
 * 캐릭터 그림: offscreen canvas 에 한 번 구워 두고 drawImage 로만 그린다.
 * - 초록 버기: assets/buggi.svg (주인 favicon.svg 에서 남색 배경 rect/clipPath 만 뺀 것) 를 그대로 그린다.
 *   SVG 를 못 읽으면 같은 path 데이터로 그린 대체 그림을 쓴다 (모양·색 동일).
 * - 팔다리: devtools buggi.mjs 와 같은 규칙. 가는 균일 선(몸 너비 304 의 6.6% = 20), 둥근 끝, 손발 덩어리 없음, 보이는 길이 75%.
 * - 노란 버카(더듬이 없음)·노란 버기(더듬이): 버기와 같은 path(같은 비율)에 색만 바꾼다.
 * - 모든 캐릭터 외곽선 #10151c: 완성된 실루엣을 둘레로 찍어 만든다 (모양은 바꾸지 않음).
 * 몸·얼굴·팔다리는 절대 늘이거나 찌그러뜨리지 않는다. 회전·위치 이동만 한다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;

  // 원본 좌표 (머리 가운데 = 281,723). buggi.mjs BODY 와 같은 데이터.
  var BODY_PATH = 'M184 738c-40 34-70 56-70 104 0 46 34 92 66 110 30 12 130 18 180 8 36-10 59-50 58-98-1-40-20-62-44-88z';
  var SHADE_PATH = 'M417 850c3 54-20 100-57 110-30 6-74 6-110 4 80-8 140-50 167-114z';
  var ANT_PATH = 'M228 609l22 32M346 615l-22 30';
  var SCARF_PATH = 'M187 741q40 38 80 53 56-2 104-18l-105 77z';
  var SCARF_SHADE = 'M371 776l-105 77-2-22q62-18 107-55z';
  var SMILE = 'M248 734q27 18 54 0';

  // 팔다리 (buggi.mjs 와 같은 값, 머리 가운데 0,0 기준)
  var REACH = 0.75, W = 20;
  var LA = [[-143, 56], [-203, 57], [-209, 80]];
  var RA = [[126, 93], [144, 92], [158, 60]];
  var LL = [[-89, 232], [-95, 258], [-125, 258]];
  var RL = [[20, 242], [20, 275], [20, 307]];
  // 그림 상자 (buggi.mjs VB 와 같음): x -238..238, y -180..305
  var VB = [-238, -180, 500,   // 곡괭이 머리가 오른쪽으로 조금 나가서 476 → 500
    Math.ceil(RL[0][1] + (RL[2][1] - RL[0][1]) * REACH + W / 2 + 4) + 180];
  var BAKE_PX = 9;     // 논리 단위 1 당 구울 픽셀 수 (캠프 확대 ×3 에서도 선명)
  var OUTLINE = 1.7;   // 외곽선 두께 (논리 단위)

  var KINDS = {
    buggi: { body: P.buggi, shade: P.buggiShade, scarf: P.scarf, scarfShade: '#e6d200', hl: '#d3f3ff', ant: true, height: C.buggiHeight }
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

  // buggi.mjs geo(): 몸 가장자리에서 끝까지를 REACH 만큼, 시작은 몸 속으로 26 들어가게
  function limbPath(g, l) {
    var p0 = l[0], p1 = l[1], p2 = l[2];
    function s(p) { return [p0[0] + (p[0] - p0[0]) * REACH, p0[1] + (p[1] - p0[1]) * REACH]; }
    var a = s(p1), b = s(p2), dx = -p0[0], dy = 120 - p0[1], len = Math.hypot(dx, dy);
    var pin = [p0[0] + dx / len * 26, p0[1] + dy / len * 26];
    g.beginPath();
    g.moveTo(pin[0], pin[1]);
    g.lineTo(p0[0], p0[1]);
    g.quadraticCurveTo(a[0], a[1], b[0], b[1]);
    g.stroke();
  }

  function drawLimbs(g, color) {
    g.save();
    g.strokeStyle = color; g.lineWidth = W; g.lineCap = 'round'; g.lineJoin = 'round';
    limbPath(g, LL); limbPath(g, RL); limbPath(g, LA); limbPath(g, RA);
    g.restore();
  }

  /** 대체/노랑 몸: favicon 과 같은 path 를 색만 바꿔 그린다 */
  function drawBodyPaths(g, k) {
    var p = getPaths();
    g.save();
    g.translate(-281, -723);
    if (p) {
      g.fillStyle = k.body; g.fill(p.body);
      g.fillStyle = k.shade; g.fill(p.shade);
    }
    g.save(); g.translate(147, 821); g.rotate(22 * Math.PI / 180); g.fillStyle = k.hl; g.beginPath(); g.ellipse(0, 0, 12, 22, 0, 0, Math.PI * 2); g.fill(); g.restore();
    if (k.ant && p) { g.strokeStyle = k.body; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p.ant); }
    g.fillStyle = k.body; g.beginPath(); g.arc(281, 723, 98, 0, Math.PI * 2); g.fill();
    g.save(); g.translate(217, 668); g.rotate(25 * Math.PI / 180); g.fillStyle = k.hl; g.beginPath(); g.ellipse(0, 0, 10, 18, 0, 0, Math.PI * 2); g.fill(); g.restore();
    if (p) {
      g.fillStyle = k.scarf; g.strokeStyle = k.scarf; g.lineWidth = 9; g.lineJoin = 'round'; g.fill(p.scarf); g.stroke(p.scarf);
      g.fillStyle = k.scarfShade; g.fill(p.scarfShade);
    }
    g.fillStyle = P.ink;
    g.beginPath(); g.ellipse(249, 692, 9.5, 10.5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(301, 692, 9.5, 10.5, 0, 0, Math.PI * 2); g.fill();
    if (p) { g.strokeStyle = P.ink; g.lineWidth = 11; g.lineCap = 'round'; g.stroke(p.smile); }
    g.restore();
  }

  /** 소품: 광부 헬멧 + 곡괭이 (머리 가운데 0,0 기준, 머리 반지름 98). 더듬이는 헬멧 구멍으로 나오게 위에 다시 그린다 */
  function drawProps(g, k) {
    var p = getPaths();
    // 곡괭이 자루 (들어 올린 손 150,68 을 지남)
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = P.ink; g.lineWidth = 17; g.beginPath(); g.moveTo(138, 104); g.lineTo(178, -26); g.stroke();
    g.strokeStyle = '#8E5A39'; g.lineWidth = 11; g.beginPath(); g.moveTo(138, 104); g.lineTo(178, -26); g.stroke();
    // 곡괭이 머리 (자루에 수직인 휜 쇠)
    g.strokeStyle = P.ink; g.lineWidth = 22; g.beginPath(); g.moveTo(108, -46); g.quadraticCurveTo(190, -70, 246, 4); g.stroke();
    g.strokeStyle = '#C9C2BA'; g.lineWidth = 14; g.beginPath(); g.moveTo(108, -46); g.quadraticCurveTo(190, -70, 246, 4); g.stroke();
    g.strokeStyle = P.hl; g.lineWidth = 4; g.beginPath(); g.moveTo(132, -54); g.quadraticCurveTo(186, -66, 214, -40); g.stroke();
    g.restore();
    // 헬멧 (테라코타 돔 + 챙 + 램프)
    g.save();
    g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-100, -52); g.bezierCurveTo(-100, -100, -52, -110, 0, -110); g.bezierCurveTo(52, -110, 100, -100, 100, -52); g.closePath();
    g.fillStyle = P.terra; g.fill(); g.lineWidth = 7; g.strokeStyle = P.ink; g.stroke();
    g.beginPath(); g.moveTo(-70, -60); g.bezierCurveTo(-60, -92, -30, -100, -8, -101); g.lineWidth = 9; g.strokeStyle = 'rgba(255,244,224,.55)'; g.lineCap = 'round'; g.stroke();
    g.beginPath(); g.moveTo(-114 + 8, -60); g.lineTo(114 - 8, -60); g.quadraticCurveTo(114, -60, 114, -54); g.lineTo(114, -50); g.quadraticCurveTo(114, -45, 108, -45);
    g.lineTo(-108, -45); g.quadraticCurveTo(-114, -45, -114, -50); g.lineTo(-114, -54); g.quadraticCurveTo(-114, -60, -106, -60); g.closePath();
    g.fillStyle = '#934E2E'; g.fill(); g.lineWidth = 6; g.strokeStyle = P.ink; g.stroke();
    g.beginPath(); g.arc(0, -80, 19, 0, Math.PI * 2); g.fillStyle = '#FFE69A'; g.fill(); g.lineWidth = 6; g.strokeStyle = P.ink; g.stroke();
    g.beginPath(); g.arc(-5, -85, 7, 0, Math.PI * 2); g.fillStyle = P.hl; g.fill();
    g.restore();
    // 더듬이: 원래 자리 그대로 헬멧 위로 (구멍으로 나온 것처럼)
    if (k.ant && p) {
      g.fillStyle = P.ink;
      g.beginPath(); g.ellipse(-31, -84, 10, 6, 0, 0, Math.PI * 2); g.ellipse(43, -80, 10, 6, 0, 0, Math.PI * 2); g.fill();
      g.save(); g.translate(-281, -723);
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = P.ink; g.lineWidth = 18; g.stroke(p.ant);
      g.strokeStyle = k.body; g.lineWidth = 12; g.stroke(p.ant);
      g.restore();
    }
  }

  var svgImg = null, svgOk = false;
  var baked = {};

  function bake(kind) {
    var k = KINDS[kind];
    var scale = k.height / VB[3];             // 머리 단위 → 논리 단위
    var px = scale * BAKE_PX;                  // 머리 단위 → 픽셀
    var pad = Math.ceil(OUTLINE * BAKE_PX) + 2;
    var cw = Math.ceil(VB[2] * px) + pad * 2, ch = Math.ceil(VB[3] * px) + pad * 2;

    var a = document.createElement('canvas'); a.width = cw; a.height = ch;
    var g = a.getContext('2d');
    g.translate(pad - VB[0] * px, pad - VB[1] * px);
    g.scale(px, px);
    drawLimbs(g, k.body);
    if (kind === 'buggi' && svgOk) {
      // buggi.svg viewBox (-44 44 552 656), 내부 transform: translate(256 262) scale(1.75) translate(-281 -723)
      g.drawImage(svgImg, -300 / 1.75, (44 - 262) / 1.75, 552 / 1.75, 656 / 1.75);
    } else {
      drawBodyPaths(g, k);
    }
    drawProps(g, k);

    // 외곽선: 실루엣을 둘레로 찍은 뒤 잉크색으로 칠하고, 원본을 위에 얹는다
    var b = document.createElement('canvas'); b.width = cw; b.height = ch;
    var h = b.getContext('2d');
    var r = OUTLINE * BAKE_PX;
    for (var i = 0; i < 16; i++) {
      var ang = i / 16 * Math.PI * 2;
      h.drawImage(a, Math.cos(ang) * r, Math.sin(ang) * r);
    }
    h.globalCompositeOperation = 'source-in';
    h.fillStyle = P.ink; h.fillRect(0, 0, cw, ch);
    h.globalCompositeOperation = 'source-over';
    h.drawImage(a, 0, 0);

    baked[kind] = {
      canvas: b,
      w: cw / BAKE_PX, h: ch / BAKE_PX,          // 논리 단위 크기
      footY: (ch - pad) / BAKE_PX,                 // 캔버스 위에서 발끝까지 (논리 단위)
      cx: (pad - VB[0] * px) / BAKE_PX,            // 캔버스 왼쪽에서 머리 가운데까지
      headY: (pad - VB[1] * px) / BAKE_PX,         // 캔버스 위에서 머리 가운데까지
      scale: scale
    };
  }

  function bakeAll() { for (var kind in KINDS) bake(kind); }

  function init() {
    bakeAll(); // 먼저 같은 path 로 구워 두고
    try {
      svgImg = new Image();
      svgImg.onload = function () { svgOk = true; try { bake('buggi'); } catch (e) { svgOk = false; bake('buggi'); } };
      svgImg.onerror = function () { svgOk = false; };
      svgImg.src = 'assets/buggi.png'; // png(2x, buggi.svg 와 같은 viewBox): 강제 다크 모드가 svg 색을 바꾸는 브라우저 대비
    } catch (e) { /* 대체 그림 유지 */ }
  }

  /**
   * 캐릭터 그리기. (x, feetY) = 발끝 가운데. rot = 통째 회전(라디안, 몸 가운데 기준). 크기·비율은 바꾸지 않는다.
   */
  function draw(ctx, kind, x, feetY, rot, alpha, scale) {
    var s = baked[kind];
    if (!s) return;
    var k = scale || 1;                                  // 크기만 (가로세로 같은 배율, 비율 유지)
    var pivotY = s.headY + (s.footY - s.headY) * 0.45; // 몸 가운데쯤
    ctx.save();
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha *= alpha;
    ctx.translate(x, feetY - (s.footY - pivotY) * k);
    if (rot) ctx.rotate(rot);
    if (k !== 1) ctx.scale(k, k);
    ctx.drawImage(s.canvas, -s.cx, -pivotY, s.w, s.h);
    ctx.restore();
  }

  /** 머리 가운데를 (x, y)에 두고 그리기 (방울 속 친구 등) */
  function drawAtHead(ctx, kind, x, y, rot, alpha, scale) {
    var s = baked[kind];
    if (!s) return;
    draw(ctx, kind, x, y + (s.footY - s.headY) * (scale || 1), rot, alpha, scale);
  }

  function info(kind) { return baked[kind]; }

  G.sprites = { init: init, draw: draw, drawAtHead: drawAtHead, info: info, svgLoaded: function () { return svgOk; } };
})();

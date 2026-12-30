/* 캐릭터 그림 (옛 1번 sprites.js 에서 가져옴 — 버기 모습 규칙 그대로): offscreen canvas 에 한 번 구워 두고 drawImage 로만 그린다.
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
  var VB = [-238, -180, 476, Math.ceil(RL[0][1] + (RL[2][1] - RL[0][1]) * REACH + W / 2 + 4) + 180];
  var BAKE_PX = 4.2;   // 논리 단위 1 당 구울 픽셀 수 (DPR 3 x 확대 1.4 까지 선명)
  var OUTLINE = 1.7;   // 외곽선 두께 (논리 단위)

  var KINDS = {
    buggi: { body: P.buggi, shade: P.buggiShade, scarf: P.scarf, scarfShade: '#e6d200', hl: '#d3f3ff', ant: true, height: C.buggiHeight },
    buka: { body: P.yellow, shade: P.yellowShade, scarf: P.pinkScarf, scarfShade: P.pinkScarfShade, hl: '#fdffe6', ant: false, height: C.friendHeight },
    ybuggi: { body: P.yellow, shade: P.yellowShade, scarf: P.pinkScarf, scarfShade: P.pinkScarfShade, hl: '#fdffe6', ant: true, height: C.friendHeight }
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
  /* 같은 path 로 구운 버기 (file:// 에서 PNG 를 쓰면 캔버스가 더럽혀져 공유 카드 PNG 를 못 만든다 → 그때만 이것으로) */
  var vecBuggi = null, imgBuggi = null;
  function useVector(on) {
    if (!vecBuggi) return;
    if (on) { if (baked.buggi !== vecBuggi) { imgBuggi = baked.buggi; baked.buggi = vecBuggi; } }
    else if (imgBuggi) { baked.buggi = imgBuggi; imgBuggi = null; }
  }

  function init() {
    bakeAll(); // 먼저 같은 path 로 구워 두고
    vecBuggi = baked.buggi;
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

  G.sprites = { init: init, draw: draw, drawAtHead: drawAtHead, info: info, useVector: useVector, svgLoaded: function () { return svgOk; } };
})();

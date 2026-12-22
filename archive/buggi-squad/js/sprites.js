/* 캐릭터 그림: offscreen canvas 에 한 번 구워 두고 drawImage 로만 그린다.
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

/* ───────── 엔티티 그리기 (v0.3: render.js 에서 분리) ─────────
 * 몬스터(몰랑이·깡통이·날개사탕·도화선 푸딩), 상자(단단함·폭발), 방울, 중간보스 왕방울, 최종보스 철통 대장, 공, 젤리탄.
 * 모두 (0,0) = 칸 가운데 기준으로 그린다. 버기(초록)는 위의 구운 그림만 쓰고 여기서 바꾸지 않는다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var S = G.sprites;

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(ctx, s, x, y, size, color, stroke, weight) {
    ctx.font = (weight || '900') + ' ' + size + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = stroke; ctx.strokeStyle = P.ink; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }

  /* ── 구운 그림 캐시 (몬스터 40마리 + 공 120개에서도 60fps): 몸통과 배 숫자를 따로 굽는다 ── */
  var bakeOff = false;          // 굽는 중엔 배 숫자를 빼고 몸통만
  var bodyCache = new Map(), numCache = new Map(), curSc = 0; // curSc: 칸 그리기 동안 고정된 화면 배율 (흔들림·줄어듦과 무관)
  function pxScale(ctx) { var m = ctx.getTransform(); return Math.max(1, Math.ceil(Math.hypot(m.a, m.b) * 2) / 2); }
  function canvasOf(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function cacheGet(map, key, make) {
    var v = map.get(key);
    if (!v) { if (map.size > 900) map.clear(); v = make(); map.set(key, v); }
    return v;
  }
  /** 배 숫자: 크림 굵은 글씨, 맞으면 톡 튐 */
  function belly(ctx, b, y, size) {
    if (bakeOff) return;
    var hp = Math.ceil(Math.max(0, b.hp));
    var bounce = b.numT > 0 ? 1 + 0.45 * Math.sin((1 - b.numT / 0.18) * Math.PI) : 1;
    var fs = Math.round(hp >= 1000 ? size * 0.7 : hp >= 100 ? size * 0.82 : size), sc = curSc || pxScale(ctx);
    var img = cacheGet(numCache, hp + '|' + fs + '|' + sc, function () {
      var str = '' + hp, w = (str.length * fs * 0.66 + 10), h = fs * 1.5;
      var c = canvasOf(w * sc, h * sc), x = c.getContext('2d');
      x.scale(sc, sc); text(x, str, w / 2, h / 2, fs, C.monsterNum, 4);
      c.lw = w; c.lh = h; return c;
    });
    ctx.save(); ctx.translate(0, y); ctx.scale(bounce, bounce);
    ctx.drawImage(img, -img.lw / 2, -img.lh / 2, img.lw, img.lh);
    ctx.restore();
  }
  function eyes(ctx, y, gap, r, angry, t) {
    var blink = (Math.floor(t * 0.7) % 5 === 0 && (t * 0.7) % 1 < 0.08);
    ctx.fillStyle = P.ink;
    if (blink) { ctx.fillRect(-gap - r, y - 1, r * 2, 2.2); ctx.fillRect(gap - r, y - 1, r * 2, 2.2); }
    else {
      ctx.beginPath(); ctx.arc(-gap, y, r, 0, Math.PI * 2); ctx.arc(gap, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-gap + r * 0.35, y - r * 0.35, r * 0.35, 0, Math.PI * 2); ctx.arc(gap + r * 0.35, y - r * 0.35, r * 0.35, 0, Math.PI * 2); ctx.fill();
    }
    if (angry) {
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-gap - r * 1.4, y - r * 2); ctx.lineTo(-gap + r, y - r * 1.2); ctx.moveTo(gap + r * 1.4, y - r * 2); ctx.lineTo(gap - r, y - r * 1.2); ctx.stroke();
    }
  }
  function outline(ctx, lw) { ctx.lineWidth = lw || 2.6; ctx.strokeStyle = P.ink; ctx.lineJoin = 'round'; ctx.stroke(); }
  function shadow(ctx, hw, y) { ctx.fillStyle = 'rgba(16,21,28,0.2)'; ctx.beginPath(); ctx.ellipse(0, y, hw * 0.8, 3.5, 0, 0, Math.PI * 2); ctx.fill(); }

  /* 몰랑이: #ff9ec4 물방울 */
  function mol(ctx, b, s, t, fl) {
    var h = s / 2;
    shadow(ctx, h, h * 0.95);
    ctx.beginPath();
    ctx.moveTo(0, -h * 1.02);
    ctx.bezierCurveTo(h * 0.35, -h * 0.55, h * 1.0, -h * 0.1, h * 0.95, h * 0.35);
    ctx.bezierCurveTo(h * 0.9, h * 0.95, -h * 0.9, h * 0.95, -h * 0.95, h * 0.35);
    ctx.bezierCurveTo(-h * 1.0, -h * 0.1, -h * 0.35, -h * 0.55, 0, -h * 1.02);
    ctx.closePath();
    ctx.fillStyle = fl ? '#ffffff' : C.monsterColors.mol; ctx.fill(); outline(ctx);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(-h * 0.42, -h * 0.25, h * 0.12, h * 0.22, 0.5, 0, Math.PI * 2); ctx.fill();
    eyes(ctx, -h * 0.12, h * 0.3, h * 0.1, false, t + b.wob);
    belly(ctx, b, h * 0.45, s * 0.36);
  }
  /* 깡통이: #8a9bb8 네모 + 리벳, 금 3단계 */
  var CRACKS = [
    [[-0.05, -0.5], [0.08, -0.18], [-0.1, 0.02]],
    [[0.5, 0.1], [0.18, 0.05], [0.1, 0.3], [-0.12, 0.5]],
    [[-0.5, -0.12], [-0.22, -0.02], [-0.3, 0.28], [0.05, 0.22]]
  ];
  function cracks(ctx, b, w, h) {
    var k = b.hp / b.maxHp, stage = k < 0.25 ? 3 : k < 0.5 ? 2 : k < 0.75 ? 1 : 0;
    if (!stage) return;
    ctx.strokeStyle = P.ink; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var c = 0; c < stage; c++) {
      var pts = CRACKS[c];
      ctx.beginPath(); ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
      for (var j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0] * w, pts[j][1] * h);
      ctx.stroke();
    }
  }
  function rivets(ctx, hw, hh, o) {
    for (var i = 0; i < 4; i++) {
      var rx = (i % 2 ? 1 : -1) * (hw - o), ry = (i < 2 ? -1 : 1) * (hh - o);
      ctx.beginPath(); ctx.arc(rx, ry, 2.6, 0, Math.PI * 2); ctx.fillStyle = '#dfe7f5'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = P.ink; ctx.stroke();
    }
  }
  function can(ctx, b, s, t, fl) {
    var h = s / 2;
    shadow(ctx, h, h * 0.98);
    rr(ctx, -h * 0.92, -h * 0.9, h * 1.84, h * 1.8, h * 0.2);
    ctx.fillStyle = fl ? '#ffffff' : C.monsterColors.can; ctx.fill(); outline(ctx, 2.8);
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; rr(ctx, -h * 0.75, -h * 0.78, h * 1.5, h * 0.16, 3); ctx.fill();
    rivets(ctx, h * 0.92, h * 0.9, 5.5);
    // 가는 눈 (슬릿)
    ctx.fillStyle = P.ink; rr(ctx, -h * 0.5, -h * 0.32, h * 0.34, h * 0.13, 2); ctx.fill(); rr(ctx, h * 0.16, -h * 0.32, h * 0.34, h * 0.13, 2); ctx.fill();
    cracks(ctx, b, s, s);
    belly(ctx, b, h * 0.36, s * 0.36);
  }
  /* 날개사탕: #3fe0c0 삼각 + 날개 (칸 안에서 흔들림만) */
  function wing(ctx, b, s, t, fl) {
    var h = s / 2, flap = Math.sin(Math.round((t * 14 + b.wob) / (Math.PI / 4)) * (Math.PI / 4)) * 0.5; // 날갯짓 8컷
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    for (var d = -1; d <= 1; d += 2) {
      ctx.save(); ctx.translate(d * h * 0.55, -h * 0.25); ctx.rotate(d * (0.5 + flap));
      ctx.beginPath(); ctx.ellipse(d * h * 0.28, 0, h * 0.34, h * 0.18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(-h * 0.85, -h * 0.65); ctx.lineTo(h * 0.85, -h * 0.65); ctx.quadraticCurveTo(h * 0.2, h * 0.6, 0, h * 0.92); ctx.quadraticCurveTo(-h * 0.2, h * 0.6, -h * 0.85, -h * 0.65); ctx.closePath();
    ctx.fillStyle = fl ? '#ffffff' : C.monsterColors.wing; ctx.fill(); outline(ctx);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(-h * 0.38, -h * 0.42, h * 0.14, h * 0.07, -0.3, 0, Math.PI * 2); ctx.fill();
    eyes(ctx, -h * 0.4, h * 0.24, h * 0.09, false, t + b.wob);
    belly(ctx, b, h * 0.12, s * 0.32);
  }
  /* 도화선 푸딩: #ff5a3c 사수. 조준 중(aimT>0)엔 도화선이 타고 몸이 부푼다 */
  function pud(ctx, b, s, t, fl) {
    var h = s / 2, aiming = b.aimT > 0, puff = aiming ? 1 + Math.sin(t * 30) * 0.04 : 1;
    shadow(ctx, h, h * 0.98);
    ctx.save(); ctx.scale(puff, puff);
    ctx.beginPath(); ctx.moveTo(-h * 0.92, h * 0.9); ctx.lineTo(-h * 0.7, -h * 0.5); ctx.quadraticCurveTo(0, -h * 0.85, h * 0.7, -h * 0.5); ctx.lineTo(h * 0.92, h * 0.9); ctx.closePath();
    ctx.fillStyle = fl ? '#ffffff' : C.monsterColors.pud; ctx.fill(); outline(ctx);
    // 캐러멜 윗부분
    ctx.beginPath(); ctx.moveTo(-h * 0.72, -h * 0.42); ctx.quadraticCurveTo(0, -h * 0.84, h * 0.72, -h * 0.42); ctx.quadraticCurveTo(h * 0.4, -h * 0.2, h * 0.2, -h * 0.34); ctx.quadraticCurveTo(0, -h * 0.18, -h * 0.25, -h * 0.32); ctx.quadraticCurveTo(-h * 0.5, -h * 0.18, -h * 0.72, -h * 0.42); ctx.closePath();
    ctx.fillStyle = '#8a3a1c'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = P.ink; ctx.stroke();
    // 도화선 + 불꽃
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -h * 0.68); ctx.quadraticCurveTo(h * 0.25, -h * 0.95, h * 0.08, -h * 1.12); ctx.stroke();
    var sp = aiming ? 4 + Math.sin(t * 40) * 1.5 : 2.4;
    ctx.beginPath(); ctx.arc(h * 0.08, -h * 1.12, sp, 0, Math.PI * 2); ctx.fillStyle = aiming ? '#fff27a' : '#ffd23f'; ctx.fill();
    eyes(ctx, -h * 0.05, h * 0.28, h * 0.1, true, t + b.wob);
    belly(ctx, b, h * 0.45, s * 0.34);
    ctx.restore();
  }
  /* 상자: 단단함 (회청 리벳 상자) */
  function hardBox(ctx, b, s, t, fl) {
    var h = s / 2;
    rr(ctx, -h, -h + 3, s, s, 7); ctx.fillStyle = 'rgba(16,21,28,0.28)'; ctx.fill();
    rr(ctx, -h, -h, s, s, 7); ctx.fillStyle = fl ? '#ffffff' : C.hardColor; ctx.fill();
    ctx.strokeStyle = 'rgba(16,21,28,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-h + 5, -h + 5); ctx.lineTo(h - 5, h - 5); ctx.moveTo(h - 5, -h + 5); ctx.lineTo(-h + 5, h - 5); ctx.stroke();
    cracks(ctx, b, s, s);
    rr(ctx, -h, -h, s, s, 7); ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke();
    rivets(ctx, h, h, 7);
    belly(ctx, b, 2, s * 0.36);
  }
  /* 상자: 폭발 (도화선 상자, 맞을수록 빨리 깜빡임 4 → 10Hz) */
  function bombBox(ctx, b, s, t, fl) {
    var h = s / 2, k = Math.max(0, b.hp / b.maxHp);
    var hz = C.bombBlinkMin + (C.bombBlinkMax - C.bombBlinkMin) * (1 - k);
    var on = Math.sin(t * hz * Math.PI * 2) > 0.2;
    rr(ctx, -h, -h + 3, s, s, 6); ctx.fillStyle = 'rgba(16,21,28,0.25)'; ctx.fill();
    rr(ctx, -h, -h, s, s, 6); ctx.fillStyle = fl ? '#ffffff' : on ? '#ffd23f' : C.bombColor; ctx.fill();
    if (on) { rr(ctx, -h + 5, -h + 5, s - 10, s - 10, 4); ctx.fillStyle = C.bombColor; ctx.fill(); }
    ctx.strokeStyle = 'rgba(16,21,28,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(-h + 4, -h + 4, s - 8, s - 8);
    rr(ctx, -h, -h, s, s, 6); ctx.lineWidth = 2.6; ctx.strokeStyle = P.ink; ctx.stroke();
    var fx0 = h - 11, fy0 = -h + 11;
    ctx.beginPath(); ctx.arc(fx0, fy0, 6, 0, Math.PI * 2); ctx.fillStyle = P.ink; ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(fx0 + 3, fy0 - 5); ctx.quadraticCurveTo(fx0 + 9, fy0 - 12, fx0 + 4, fy0 - 15); ctx.stroke();
    ctx.beginPath(); ctx.arc(fx0 + 4, fy0 - 15, on ? 4 : 2.5, 0, Math.PI * 2); ctx.fillStyle = on ? '#ffffff' : '#ffd23f'; ctx.fill();
    belly(ctx, b, 4, s * 0.36);
  }
  /* 방울 (친구 구출) */
  function bubble(ctx, b, sq) {
    var r = b.w / 2 + 2, wob = Math.sin(b.wob) * 0.04;
    S.drawAtHead(ctx, 'buka' === b.friend ? 'buka' : 'ybuggi', 0, -6, Math.sin(b.wob * 0.7) * 0.15, 1, 0.62);
    ctx.save(); ctx.scale(1 + sq + wob, 1 - sq - wob);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(200,240,255,0.32)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.22, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    if (b.flash > 0) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(r * 0.7, r * 0.7, 10, 0, Math.PI * 2);
    ctx.fillStyle = P.accent; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, '' + Math.ceil(b.hp), r * 0.7, r * 0.7 + 1, 11, '#fff', 0, '800');
  }

  var MONSTER = { mol: mol, can: can, wing: wing, pud: pud, hard: hardBox, bomb: bombBox };
  // 구운 몸통 위에 배 숫자만 얹는 자리 (각 그리기 함수의 belly 호출과 같은 값)
  var BELLY = {
    mol: function (ctx, b, s) { belly(ctx, b, s / 2 * 0.45, s * 0.36); },
    can: function (ctx, b, s) { belly(ctx, b, s / 2 * 0.36, s * 0.36); },
    wing: function (ctx, b, s) { belly(ctx, b, s / 2 * 0.12, s * 0.32); },
    pud: function (ctx, b, s) { belly(ctx, b, s / 2 * 0.45, s * 0.34); },
    hard: function (ctx, b, s) { belly(ctx, b, 2, s * 0.36); },
    bomb: function (ctx, b, s) { belly(ctx, b, 4, s * 0.36); }
  };
  function crackStage(b) { var k = b.hp / b.maxHp; return k < 0.25 ? 3 : k < 0.5 ? 2 : k < 0.75 ? 1 : 0; }
  function blinkOf(t) { return (Math.floor(t * 0.7) % 5 === 0 && (t * 0.7) % 1 < 0.08) ? 1 : 0; }
  /** 구울 수 있는 모양이면 그 모양을 가르는 열쇠, 아니면 null (조준 중인 푸딩은 매번 그림) */
  function bodyKey(b, t) {
    var fl = b.flash > 0 ? 1 : 0;
    switch (b.kind) {
      case 'mol': return 'm' + fl + blinkOf(t + b.wob);
      case 'can': return 'c' + fl + crackStage(b);
      case 'hard': return 'h' + fl + crackStage(b);
      case 'wing': return 'w' + fl + blinkOf(t + b.wob) + (Math.round((t * 14 + b.wob) / (Math.PI / 4)) & 7);
      case 'pud': return b.aimT > 0 ? null : 'p' + fl + blinkOf(t + b.wob);
      case 'bomb': {
        var k = Math.max(0, b.hp / b.maxHp), hz = C.bombBlinkMin + (C.bombBlinkMax - C.bombBlinkMin) * (1 - k);
        return 'b' + fl + (Math.sin(t * hz * Math.PI * 2) > 0.2 ? 1 : 0);
      }
    }
    return null;
  }
  /** 칸 몬스터/상자 하나. (0,0) = 칸 가운데. HP가 줄수록 몸이 최대 20% 작아진다(상자는 그대로) */
  function block(ctx, b, t, sq) {
    if (b.kind === 'bubble') { bubble(ctx, b, sq); return; }
    var fn = MONSTER[b.kind] || mol;
    var monster = b.kind !== 'hard' && b.kind !== 'bomb';
    var k = monster ? 1 - C.monsterShrink * (1 - Math.max(0, b.hp) / b.maxHp) : 1;
    ctx.save();
    curSc = pxScale(ctx);
    if (b.kind === 'wing') ctx.translate(Math.sin(t * 2.6 + b.wob) * b.w * 0.12, Math.sin(t * 5 + b.wob) * 2);
    else if (monster) ctx.translate(0, Math.sin(t * 3 + b.wob) * 1.2);
    ctx.scale(k * (1 + sq), k * (1 - sq));
    var key = bodyKey(b, t);
    if (key == null) fn(ctx, b, b.w, t, b.flash > 0);
    else {
      var s = b.w, sc = curSc, pad = s * (b.kind === 'wing' ? 0.45 : 0.2), full = s + pad * 2;
      var img = cacheGet(bodyCache, key + '|' + s + '|' + sc, function () {
        var c = canvasOf(full * sc, full * sc), x = c.getContext('2d');
        x.scale(sc, sc); x.translate(full / 2, full / 2);
        bakeOff = true; fn(x, b, s, t, b.flash > 0); bakeOff = false;
        return c;
      });
      ctx.drawImage(img, -full / 2, -full / 2, full, full);
      BELLY[b.kind](ctx, b, s);
    }
    curSc = 0;
    ctx.restore();
  }

  /* 최종보스 철통 대장: 큰 깡통, 약점면 = #ffd36b 얼굴판 (왼쪽 → 위 → 오른쪽) */
  function boss(ctx, b, t) {
    var hw = b.w / 2, hh = b.h / 2;
    rr(ctx, -hw, -hh + 5, b.w, b.h, 14); ctx.fillStyle = 'rgba(16,21,28,0.3)'; ctx.fill();
    rr(ctx, -hw, -hh, b.w, b.h, 14); ctx.fillStyle = b.flash > 0 ? '#e9eef7' : '#7d8ea9'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; rr(ctx, -hw + 10, -hh + 7, b.w - 20, 9, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(16,21,28,0.35)'; ctx.lineWidth = 3; // 깡통 띠
    ctx.beginPath(); ctx.moveTo(-hw + 4, -hh * 0.35); ctx.lineTo(hw - 4, -hh * 0.35); ctx.moveTo(-hw + 4, hh * 0.55); ctx.lineTo(hw - 4, hh * 0.55); ctx.stroke();
    rr(ctx, -hw, -hh, b.w, b.h, 14); ctx.lineWidth = 3.6; ctx.strokeStyle = P.ink; ctx.stroke();
    for (var i = 0; i < 6; i++) { // 리벳 줄
      var rx = -hw + 16 + i * (b.w - 32) / 5;
      ctx.beginPath(); ctx.arc(rx, -hh + 24, 3, 0, Math.PI * 2); ctx.arc(rx, hh - 10, 3, 0, Math.PI * 2); ctx.fillStyle = '#dfe7f5'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = P.ink; ctx.stroke();
    }
    // 화난 눈 + 입
    var e = Math.sin(t * 3) * 2;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-36, -4 + e, 12, 13, 0, 0, Math.PI * 2); ctx.ellipse(36, -4 + e, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.fillStyle = P.ink; ctx.beginPath(); ctx.arc(-34, -1 + e, 6, 0, Math.PI * 2); ctx.arc(38, -1 + e, 6, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = P.ink;
    ctx.beginPath(); ctx.moveTo(-52, -24); ctx.lineTo(-22, -14); ctx.moveTo(52, -24); ctx.lineTo(22, -14); ctx.stroke();
    ctx.fillStyle = P.ink; rr(ctx, -22, 18, 44, 9, 4); ctx.fill();
    // 약점 얼굴판
    var pulse = 0.5 + 0.5 * Math.sin(t * 10), px, py, pw, ph;
    if (b.weak === 'left') { px = -hw - 6; py = -hh + 10; pw = 14; ph = b.h - 20; }
    else if (b.weak === 'right') { px = hw - 8; py = -hh + 10; pw = 14; ph = b.h - 20; }
    else { px = -hw + 14; py = -hh - 6; pw = b.w - 28; ph = 14; }
    ctx.fillStyle = 'rgba(255,242,122,' + (0.25 + 0.3 * pulse) + ')'; rr(ctx, px - 6, py - 6, pw + 12, ph + 12, 10); ctx.fill();
    rr(ctx, px, py, pw, ph, 6); ctx.fillStyle = '#ffd36b'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, '×2', px + pw / 2, py + ph / 2 + 0.5, 11, P.ink, 0, '900');
  }

  /* 중간보스 왕방울: #b79bff 젤리 원 + 머리 볼록 3개, 등(위쪽) 약점 */
  function mid(ctx, m, t) {
    var r = m.r, wob = Math.sin(t * 4) * 0.03;
    ctx.save(); ctx.scale(1 + wob, 1 - wob);
    ctx.fillStyle = 'rgba(16,21,28,0.2)'; ctx.beginPath(); ctx.ellipse(0, r * 0.95, r * 0.7, 6, 0, 0, Math.PI * 2); ctx.fill();
    // 등 약점 (위쪽 반원, 천장 반사로 맞힘)
    var pulse = 0.5 + 0.5 * Math.sin(t * 9);
    ctx.beginPath(); ctx.arc(0, 0, r + 6, Math.PI * 1.12, Math.PI * 1.88); ctx.lineWidth = 12 + pulse * 4; ctx.strokeStyle = 'rgba(255,242,122,' + (0.35 + 0.3 * pulse) + ')'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.fillStyle = m.flash > 0 ? '#ffffff' : C.midColor;
    for (var i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(i * r * 0.42, -r * 0.86 + Math.abs(i) * r * 0.12, r * 0.24, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 3.4; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r + 4, Math.PI * 1.2, Math.PI * 1.8); ctx.lineWidth = 4; ctx.strokeStyle = '#fff27a'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(-r * 0.45, -r * 0.35, r * 0.14, r * 0.26, 0.5, 0, Math.PI * 2); ctx.fill();
    eyes(ctx, -r * 0.1, r * 0.3, r * 0.1, m.aimT > 0, t);
    ctx.fillStyle = 'rgba(255,79,154,0.35)'; ctx.beginPath(); ctx.ellipse(-r * 0.55, r * 0.1, r * 0.13, r * 0.08, 0, 0, Math.PI * 2); ctx.ellipse(r * 0.55, r * 0.1, r * 0.13, r * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    belly(ctx, m, r * 0.42, r * 0.3);
    ctx.restore();
  }

  /* 젤리탄: 빨간 젤리 + 흰 반짝 */
  function bullet(ctx, q, t) {
    ctx.beginPath(); ctx.arc(q.x, q.y, q.r + 3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,90,60,0.25)'; ctx.fill();
    ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fillStyle = '#ff5a3c'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.beginPath(); ctx.arc(q.x - q.r * 0.35, q.y - q.r * 0.35, q.r * 0.3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  }

  /* ───── 공 (게임·카드 미리보기 공용) ─────  look 비트: twin 1, drill 2, split 4, bomb 8, steel 16, drillbomb 32, steelsplit 64 */
  var steelGrad = null, steelCtx = null;
  function getSteel(ctx) {
    if (steelGrad && steelCtx === ctx) return steelGrad;
    steelGrad = ctx.createRadialGradient(-0.4, -0.45, 0.05, 0, 0, 1.1);
    steelGrad.addColorStop(0, '#ffffff'); steelGrad.addColorStop(0.35, '#d7dee8'); steelGrad.addColorStop(0.8, '#8d99ab'); steelGrad.addColorStop(1, '#5d6878');
    steelCtx = ctx;
    return steelGrad;
  }
  function ball(ctx, x, y, r, color, look, t, spin, vx, vy) {
    var L = G.world.LOOK;
    ctx.save(); ctx.translate(x, y);
    if (look) { ctx.beginPath(); ctx.arc(0, 0, r + 3.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill(); }
    if (look & L.drill) {
      var back = (vx || vy) ? Math.atan2(-vy, -vx) : Math.PI / 2;
      ctx.save(); ctx.rotate(back);
      ctx.fillStyle = (look & L.drillbomb) ? '#ff9f1c' : '#9aa6b8'; ctx.strokeStyle = P.ink; ctx.lineWidth = 1.2;
      for (var d = 0; d < 3; d++) {
        var ph = spin + d * 2.094, off = Math.sin(ph) * r * 0.55;
        ctx.beginPath(); ctx.moveTo(r * 0.6, off - r * 0.35); ctx.lineTo(r * (2.3 - d * 0.35), off * 0.4); ctx.lineTo(r * 0.6, off + r * 0.35); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    if (look & L.split) {
      ctx.beginPath();
      for (var k = 0; k <= 14; k++) {
        var a = k / 14 * Math.PI * 2, rr2 = r * (1 + 0.16 * Math.sin(a * 5 + t * 9));
        if (k === 0) ctx.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); else ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
      }
      ctx.closePath();
    } else { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); }
    if (look & L.steel) { ctx.save(); ctx.scale(r, r); ctx.fillStyle = getSteel(ctx); ctx.fill(); ctx.restore(); }
    else if (look & L.bomb) { ctx.fillStyle = '#ffd23f'; ctx.fill(); }
    else { ctx.fillStyle = color; ctx.fill(); }
    ctx.lineWidth = 1.8; ctx.strokeStyle = P.ink; ctx.stroke();
    if (look & (L.steel | L.bomb)) { ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fillStyle = (look & L.steel) && (look & L.bomb) ? '#ffd23f' : color; ctx.fill(); }
    if (look & L.bomb) { var pr = r + 2.5 + Math.sin(t * 12 + spin) * 1.6; ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.lineWidth = 1.8; ctx.strokeStyle = '#ff9f1c'; ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // 진화 공은 모양·색·애니 프레임별로 offscreen canvas 에 한 번 구워 drawImage 만 한다
  var ballCache = {}, BALL_PX = 5, BALL_FRAMES = 6, BALL_HALF = 20;
  function ballSprite(look, color, f) {
    var key = look + color + f, c = ballCache[key];
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = BALL_HALF * 2 * BALL_PX;
    var g = c.getContext('2d');
    g.scale(BALL_PX, BALL_PX); g.translate(BALL_HALF, BALL_HALF);
    var ph = f / BALL_FRAMES;
    ball(g, 0, 0, C.ballRadius, color, look, ph * 0.7, ph * 2.094, -1, 0);
    ballCache[key] = c;
    return c;
  }
  function bakedBall(ctx, b, t) {
    var f = Math.floor(t * 8.6 + b.spin) % BALL_FRAMES;
    var img = ballSprite(b.look, b.color, f), k = b.r / C.ballRadius, hs = BALL_HALF * k;
    ctx.save(); ctx.translate(b.x, b.y);
    if (b.look & G.world.LOOK.drill) ctx.rotate(Math.atan2(-b.vy, -b.vx));
    ctx.drawImage(img, -hs, -hs, hs * 2, hs * 2);
    ctx.restore();
  }

  S.block = block; S.boss = boss; S.mid = mid; S.bullet = bullet;
  S.cacheSize = function () { return [bodyCache.size, numCache.size]; };
  S.ball = ball; S.bakedBall = bakedBall;
})();

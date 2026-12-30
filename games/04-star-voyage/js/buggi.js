/* 출처: games/01-sky-raid/js/sprites.js 복사 → 바꾼 점: 버기 한 종만, 우주복 헬멧·제트팩 소품 덧그리기, 크기 인자.
 * 버기 그림 (1번 스카이 레이드 sprites.js 방식 그대로): assets/buggi.png(주인 그림에서 만든 png)를 몸으로,
 * 팔다리는 devtools buggi.mjs 규칙(가는 균일 선, 둥근 끝, 보이는 길이 75%)으로 offscreen canvas 에 한 번 굽는다.
 * png 라서 브라우저 강제 다크 모드에도 색이 바뀌지 않는다. 몸·얼굴·팔다리는 늘이거나 찌그러뜨리지 않는다(회전·이동·같은 배율 크기만).
 * 우주복 헬멧(투명 유리 돔)·제트팩은 소품으로 따로 덧그린다. */
(function () {
  'use strict';
  var SV = window.SV;
  var BUGGI = '#00e07a', SHADE = '#00bd7c', SCARF = '#fff200', INK = '#10151c';
  var BODY_PATH = 'M184 738c-40 34-70 56-70 104 0 46 34 92 66 110 30 12 130 18 180 8 36-10 59-50 58-98-1-40-20-62-44-88z';
  var SHADE_PATH = 'M417 850c3 54-20 100-57 110-30 6-74 6-110 4 80-8 140-50 167-114z';
  var ANT_PATH = 'M228 609l22 32M346 615l-22 30';
  var SCARF_PATH = 'M187 741q40 38 80 53 56-2 104-18l-105 77z';
  var SCARF_SHADE = 'M371 776l-105 77-2-22q62-18 107-55z';
  var SMILE = 'M248 734q27 18 54 0';
  var REACH = 0.75, W = 20;
  var LA = [[-143, 56], [-203, 57], [-209, 80]];
  var RA = [[126, 93], [144, 92], [158, 60]];
  var LL = [[-89, 232], [-95, 258], [-125, 258]];
  var RL = [[20, 242], [20, 275], [20, 307]];
  var VB = [-238, -180, 476, Math.ceil(RL[0][1] + (RL[2][1] - RL[0][1]) * REACH + W / 2 + 4) + 180];
  var HEIGHT = 60, BAKE_PX = 4, OUTLINE = 1.6;

  function limbPath(g, l) {
    var p0 = l[0], p1 = l[1], p2 = l[2];
    function s(p) { return [p0[0] + (p[0] - p0[0]) * REACH, p0[1] + (p[1] - p0[1]) * REACH]; }
    var a = s(p1), b = s(p2), dx = -p0[0], dy = 120 - p0[1], len = Math.hypot(dx, dy);
    g.beginPath(); g.moveTo(p0[0] + dx / len * 26, p0[1] + dy / len * 26); g.lineTo(p0[0], p0[1]); g.quadraticCurveTo(a[0], a[1], b[0], b[1]); g.stroke();
  }
  function drawBodyPaths(g) {
    var p = {};
    try { p.body = new Path2D(BODY_PATH); p.shade = new Path2D(SHADE_PATH); p.ant = new Path2D(ANT_PATH); p.scarf = new Path2D(SCARF_PATH); p.scarfShade = new Path2D(SCARF_SHADE); p.smile = new Path2D(SMILE); } catch (e) { return; }
    g.save(); g.translate(-281, -723);
    g.fillStyle = BUGGI; g.fill(p.body); g.fillStyle = SHADE; g.fill(p.shade);
    g.save(); g.translate(147, 821); g.rotate(22 * Math.PI / 180); g.fillStyle = '#d3f3ff'; g.beginPath(); g.ellipse(0, 0, 12, 22, 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = BUGGI; g.lineWidth = 12; g.lineCap = 'round'; g.stroke(p.ant);
    g.fillStyle = BUGGI; g.beginPath(); g.arc(281, 723, 98, 0, Math.PI * 2); g.fill();
    g.save(); g.translate(217, 668); g.rotate(25 * Math.PI / 180); g.fillStyle = '#d3f3ff'; g.beginPath(); g.ellipse(0, 0, 10, 18, 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.fillStyle = SCARF; g.strokeStyle = SCARF; g.lineWidth = 9; g.lineJoin = 'round'; g.fill(p.scarf); g.stroke(p.scarf);
    g.fillStyle = '#e6d200'; g.fill(p.scarfShade);
    g.fillStyle = INK; g.beginPath(); g.ellipse(249, 692, 9.5, 10.5, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(301, 692, 9.5, 10.5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = INK; g.lineWidth = 11; g.lineCap = 'round'; g.stroke(p.smile);
    g.restore();
  }

  var img = null, imgOk = false, baked = null;
  function bake() {
    var scale = HEIGHT / VB[3], px = scale * BAKE_PX, pad = Math.ceil(OUTLINE * BAKE_PX) + 2;
    var cw = Math.ceil(VB[2] * px) + pad * 2, ch = Math.ceil(VB[3] * px) + pad * 2;
    if (typeof document === 'undefined') return;
    var a = document.createElement('canvas'); a.width = cw; a.height = ch;
    var g = a.getContext('2d');
    g.translate(pad - VB[0] * px, pad - VB[1] * px); g.scale(px, px);
    g.save(); g.strokeStyle = BUGGI; g.lineWidth = W; g.lineCap = 'round'; g.lineJoin = 'round';
    limbPath(g, LL); limbPath(g, RL); limbPath(g, LA); limbPath(g, RA); g.restore();
    if (imgOk) g.drawImage(img, -300 / 1.75, (44 - 262) / 1.75, 552 / 1.75, 656 / 1.75); else drawBodyPaths(g);
    var b = document.createElement('canvas'); b.width = cw; b.height = ch;
    var h = b.getContext('2d'), r = OUTLINE * BAKE_PX;
    for (var i = 0; i < 16; i++) { var an = i / 16 * Math.PI * 2; h.drawImage(a, Math.cos(an) * r, Math.sin(an) * r); }
    h.globalCompositeOperation = 'source-in'; h.fillStyle = INK; h.fillRect(0, 0, cw, ch);
    h.globalCompositeOperation = 'source-over'; h.drawImage(a, 0, 0);
    baked = { canvas: b, w: cw / BAKE_PX, h: ch / BAKE_PX, footY: (ch - pad) / BAKE_PX, cx: (pad - VB[0] * px) / BAKE_PX, headY: (pad - VB[1] * px) / BAKE_PX, scale: scale };
  }
  function init() {
    bake();
    try {
      img = new Image();
      img.onload = function () { imgOk = true; try { bake(); } catch (e) { imgOk = false; bake(); } };
      img.src = 'assets/buggi.png';
    } catch (e) { /* 대체 그림 유지 */ }
  }

  /** 버기 그리기. (x, feetY) 발끝 가운데. size = 키(px). opt: {rot, helmet, jetpack, flip, alpha, flame} */
  function draw(ctx, x, feetY, size, opt) {
    if (!baked) return;
    opt = opt || {};
    var k = size / HEIGHT, s = baked;
    var pivotY = s.headY + (s.footY - s.headY) * 0.45;
    ctx.save();
    if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha;
    ctx.translate(x, feetY - (s.footY - pivotY) * k);
    if (opt.rot) ctx.rotate(opt.rot);
    ctx.scale(k * (opt.flip ? -1 : 1), k);
    var headR = 98 * s.scale; // 머리 반지름 (논리 단위, k=1)
    var hx = 0, hy = s.headY - pivotY;
    if (opt.jetpack) { // 몸 뒤 양쪽으로 살짝 보이는 제트팩 탱크 2개 (소품)
      var tw = headR * 0.55, th = headR * 1.5, ty = hy + headR * 1.0, tx = headR * 1.45;
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      for (var sd = -1; sd <= 1; sd += 2) {
        var x0 = sd * tx - tw / 2;
        if (opt.flame) {
          var fl = th * (0.4 + Math.random() * 0.5);
          ctx.fillStyle = 'rgba(255,190,80,0.9)'; ctx.beginPath(); ctx.moveTo(x0 + 1, ty + th); ctx.lineTo(x0 + tw / 2, ty + th + fl); ctx.lineTo(x0 + tw - 1, ty + th); ctx.fill();
        }
        ctx.fillStyle = '#c9d3e6'; rr(ctx, x0, ty, tw, th, tw * 0.45); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff7a59'; ctx.fillRect(x0 + 1, ty + th * 0.3, tw - 2, th * 0.14);
      }
    }
    ctx.drawImage(s.canvas, -s.cx, -pivotY, s.w, s.h);
    if (opt.helmet) { // 투명 유리 헬멧 (소품): 머리 전체를 감싸는 돔
      var R = headR * 1.55;
      ctx.beginPath(); ctx.arc(hx, hy + headR * 0.15, R, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(190,230,255,0.16)'; ctx.fill();
      ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(220,245,255,0.85)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(hx - R * 0.35, hy - R * 0.25, R * 0.42, Math.PI * 1.05, Math.PI * 1.5);
      ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
    }
    ctx.restore();
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  SV.buggi = { init: init, draw: draw, rr: rr, ready: function () { return !!baked; }, loaded: function () { return imgOk; } };
})();

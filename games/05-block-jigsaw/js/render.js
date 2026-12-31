/* 그리기 도우미: 캔버스 크기(360×640 논리 좌표 가운데 맞춤, DPR ≤ 3), 원목 판·크레용 그림 굽기, 조각·버튼·글자.
 * 아트 방향: 「따뜻한 원목 퍼즐 판 + 크레용 색」. 조각은 원목 한 가지 톤, 놓으면 그 칸의 그림 색이 살짝 비친다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, U = C.ui, K = G.core;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var canvas, c, dpr = 1, scale = 1, offX = 0, offY = 0, cssW = 0, cssH = 0, PX = 1;
  var bgCache = null, picCache = {}, frameCache = {};

  function init(cv) { canvas = cv; c = cv.getContext('2d'); resize(); }
  function resize() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cssW = window.innerWidth; cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    scale = Math.min(cssW / C.W, cssH / C.H);
    offX = (cssW - C.W * scale) / 2; offY = (cssH - C.H * scale) / 2;
    var np = Math.max(1, Math.min(4, dpr * scale));
    if (Math.abs(np - PX) > 0.01) { PX = np; bgCache = null; picCache = {}; frameCache = {}; }
  }
  function toLogical(x, y) { return [(x - offX) / scale, (y - offY) / scale]; }
  function mk(w, h) { var o = document.createElement('canvas'); o.width = Math.max(1, Math.ceil(w * PX)); o.height = Math.max(1, Math.ceil(h * PX)); var g = o.getContext('2d'); g.scale(PX, PX); return { cv: o, g: g }; }
  function hash(a, b, s) { var h = (a * 374761393 + b * 668265263 + (s | 0) * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function text(s, x, y, size, color, align, weight, stroke, base) {
    c.font = (weight || 800) + ' ' + size + 'px ' + FONT;
    c.textAlign = align || 'left'; c.textBaseline = base || 'middle';
    if (stroke) { c.lineJoin = 'round'; c.lineWidth = stroke; c.strokeStyle = U.ink; c.strokeText(s, x, y); }
    c.fillStyle = color || U.ink; c.fillText(s, x, y);
  }
  function measure(s, size, weight) { c.font = (weight || 800) + ' ' + size + 'px ' + FONT; return c.measureText(s).width; }

  /** 원목 결 (사인 무늬 + 점) */
  function grain(g, x, y, w, h, base, line, seed) {
    g.fillStyle = base; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.strokeStyle = line; g.lineWidth = 1.2;
    for (var i = 0; i < h / 7 + 2; i++) {
      var yy = y + i * 7 + hash(i, 1, seed) * 4;
      g.globalAlpha = 0.25 + hash(i, 2, seed) * 0.3;
      g.beginPath();
      for (var xx = x - 4; xx <= x + w + 4; xx += 8) {
        var off = Math.sin((xx + seed * 13) / (34 + hash(i, 3, seed) * 30) + i) * 2.4;
        if (xx === x - 4) g.moveTo(xx, yy + off); else g.lineTo(xx, yy + off);
      }
      g.stroke();
    }
    g.globalAlpha = 1; g.restore();
  }
  /** 화면 배경 (짙은 원목 책상) */
  function background() {
    if (!bgCache) {
      var o = mk(C.W, C.H);
      grain(o.g, 0, 0, C.W, C.H, U.bg, U.bg2, 7);
      var vg = o.g.createRadialGradient(180, 300, 120, 180, 320, 460);
      vg.addColorStop(0, 'rgba(255,220,170,0.10)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
      o.g.fillStyle = vg; o.g.fillRect(0, 0, C.W, C.H);
      bgCache = o.cv;
    }
    c.drawImage(bgCache, 0, 0, C.W, C.H);
  }

  /** 크레용 칸 하나 */
  function crayonCell(g, x, y, s, col, a, b) {
    g.fillStyle = col; g.fillRect(x, y, s, s);
    g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip();
    g.lineCap = 'round';
    for (var k = 0; k < 6; k++) {
      var r1 = hash(a, b, k * 7 + 1), r2 = hash(a, b, k * 7 + 2), r3 = hash(a, b, k * 7 + 3);
      g.strokeStyle = r3 < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(60,30,10,0.10)';
      g.lineWidth = s * (0.06 + r2 * 0.06);
      var y0 = y + r1 * s;
      g.beginPath(); g.moveTo(x - 2, y0 + s * 0.25); g.lineTo(x + s + 2, y0 - s * 0.25); g.stroke();
    }
    // 종이 결 점
    g.fillStyle = 'rgba(255,255,255,0.18)';
    for (var d = 0; d < 4; d++) g.fillRect(x + hash(a, b, 50 + d) * s, y + hash(a, b, 60 + d) * s, s * 0.06, s * 0.06);
    g.restore();
  }
  /** 그림 굽기 (칸 크기 cs 논리 px). 칸 사이 경계 없이 이어 붙인 크레용 모자이크 */
  function picImage(pid, cs) {
    var key = pid + ':' + cs;
    if (picCache[key]) return picCache[key];
    var pic = K.picture(pid), o = mk(pic.w * cs, pic.h * cs);
    for (var y = 0; y < pic.h; y++) for (var x = 0; x < pic.w; x++) {
      var ch = pic.color[y * pic.w + x];
      if (ch) crayonCell(o.g, x * cs, y * cs, cs + 0.5, C.pal[ch], x + pid * 31, y);
    }
    return (picCache[key] = o.cv);
  }
  /** 틀 바깥선 (칸 둘레 중 이웃이 틀 밖인 변) */
  function outline(g, pid, x0, y0, cs, lw, color) {
    var pic = K.picture(pid), W = pic.w, H = pic.h;
    function on(x, y) { return x >= 0 && y >= 0 && x < W && y < H && pic.mask[y * W + x]; }
    g.beginPath();
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (!on(x, y)) continue;
      var X = x0 + x * cs, Y = y0 + y * cs;
      if (!on(x, y - 1)) { g.moveTo(X, Y); g.lineTo(X + cs, Y); }
      if (!on(x, y + 1)) { g.moveTo(X, Y + cs); g.lineTo(X + cs, Y + cs); }
      if (!on(x - 1, y)) { g.moveTo(X, Y); g.lineTo(X, Y + cs); }
      if (!on(x + 1, y)) { g.moveTo(X + cs, Y); g.lineTo(X + cs, Y + cs); }
    }
    g.lineWidth = lw; g.strokeStyle = color; g.lineCap = 'round'; g.stroke();
  }

  /** 판 배치: 퍼즐 격자를 board 상자 가운데에 */
  function layout(pid) {
    var pic = K.picture(pid), B = C.board;
    var cs = Math.floor(Math.min((B.w - 16) / pic.w, (B.h - 16) / pic.h, B.maxCell));
    var gw = cs * pic.w, gh = cs * pic.h;
    return { cs: cs, x: Math.round(B.x + (B.w - gw) / 2), y: Math.round(B.y + (B.h - gh) / 2), w: gw, h: gh, gw: pic.w, gh: pic.h };
  }
  /** 원목 판 + 파인 틀 (굽기) */
  function frameImage(pid) {
    if (frameCache[pid]) return frameCache[pid];
    var L = layout(pid), pic = K.picture(pid), B = C.board, o = mk(B.w, B.h), g = o.g;
    var px = L.x - B.x, py = L.y - B.y;
    rr(g, 2, 2, B.w - 4, B.h - 4, 18); g.save(); g.clip();
    grain(g, 0, 0, B.w, B.h, U.wood, U.grain, 3 + pid);
    var hl = g.createLinearGradient(0, 0, 0, B.h); hl.addColorStop(0, 'rgba(255,240,210,0.35)'); hl.addColorStop(1, 'rgba(90,50,20,0.25)');
    g.fillStyle = hl; g.fillRect(0, 0, B.w, B.h);
    g.restore();
    rr(g, 2, 2, B.w - 4, B.h - 4, 18); g.lineWidth = 3; g.strokeStyle = U.ink; g.stroke();
    // 파인 틀: 칸마다 어두운 홈 + 위쪽 그늘
    for (var y = 0; y < pic.h; y++) for (var x = 0; x < pic.w; x++) {
      if (!pic.mask[y * pic.w + x]) continue;
      var X = px + x * L.cs, Y = py + y * L.cs;
      g.fillStyle = U.slot; g.fillRect(X, Y, L.cs, L.cs);
    }
    for (y = 0; y < pic.h; y++) for (x = 0; x < pic.w; x++) {
      if (!pic.mask[y * pic.w + x]) continue;
      X = px + x * L.cs; Y = py + y * L.cs;
      if (y === 0 || !pic.mask[(y - 1) * pic.w + x]) { g.fillStyle = U.slotDark; g.fillRect(X, Y, L.cs, Math.max(2, L.cs * 0.12)); }
      if (x === 0 || !pic.mask[y * pic.w + x - 1]) { g.fillStyle = U.slotDark; g.fillRect(X, Y, Math.max(2, L.cs * 0.1), L.cs); }
      g.strokeStyle = 'rgba(255,230,190,0.14)'; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, L.cs - 1, L.cs - 1);
    }
    outline(g, pid, px, py, L.cs, 2, 'rgba(40,20,8,0.75)');
    return (frameCache[pid] = o.cv);
  }

  /** 조각 그리기. cells = 돌린 칸 목록, (x,y) 왼쪽 위 논리 px, cs 칸 크기.
   * opt: {peek: pid + src(칸마다 그림 칸 [x,y]) + rot 이면 그 그림 조각을 돌려서 얹음(peekAlpha 세기), alpha, lift(그림자), glow, color} */
  function piece(cells, x, y, cs, opt) {
    opt = opt || {};
    var set = {};
    cells.forEach(function (q) { set[q[0] + ',' + q[1]] = 1; });
    function has(a, b) { return set[a + ',' + b] === 1; }
    c.save();
    if (opt.alpha != null) c.globalAlpha = opt.alpha;
    if (opt.lift) {
      c.fillStyle = 'rgba(20,10,0,0.30)';
      cells.forEach(function (q) { c.fillRect(x + q[0] * cs + opt.lift, y + q[1] * cs + opt.lift * 1.4, cs, cs); });
    }
    if (opt.glow) {
      c.shadowColor = opt.glow; c.shadowBlur = 14;
      c.fillStyle = opt.glow;
      cells.forEach(function (q) { c.fillRect(x + q[0] * cs - 2, y + q[1] * cs - 2, cs + 4, cs + 4); });
      c.shadowBlur = 0;
    }
    var col = opt.color || U.piece;
    cells.forEach(function (q) { c.fillStyle = col; c.fillRect(x + q[0] * cs, y + q[1] * cs, cs + 0.5, cs + 0.5); });
    // 그림 조각 (③): 조각마다 제 자리(해답) 그림 조각을 지니고, 돌리면 그림도 같이 돈다. src[k] = cells[k] 의 그림 칸
    if (opt.peek != null && opt.src) {
      var cr = Math.max(8, Math.round(cs)), img = picImage(opt.peek, cr), sc = img.width / (K.picture(opt.peek).w * cr), s = cr * sc;
      var a = opt.peekAlpha == null ? C.peekAlpha : opt.peekAlpha, ang = (opt.rot || 0) * Math.PI / 2;
      c.globalAlpha = (opt.alpha == null ? 1 : opt.alpha) * a;
      cells.forEach(function (q, k) {
        var src = opt.src[k], X = x + q[0] * cs, Y = y + q[1] * cs;
        if (!ang) { c.drawImage(img, src[0] * s, src[1] * s, s, s, X, Y, cs + 0.5, cs + 0.5); return; }
        c.save(); c.translate(X + cs / 2, Y + cs / 2); c.rotate(ang);
        c.drawImage(img, src[0] * s, src[1] * s, s, s, -cs / 2 - 0.25, -cs / 2 - 0.25, cs + 0.5, cs + 0.5);
        c.restore();
      });
      c.globalAlpha = opt.alpha == null ? 1 : opt.alpha;
    }
    // 위·왼쪽 밝은 빛, 아래·오른쪽 그늘 (나무 블록 입체)
    var e = Math.max(1.5, cs * 0.09);
    cells.forEach(function (q) {
      var X = x + q[0] * cs, Y = y + q[1] * cs;
      if (!has(q[0], q[1] - 1)) { c.fillStyle = 'rgba(255,250,235,0.55)'; c.fillRect(X, Y, cs, e); }
      if (!has(q[0] - 1, q[1])) { c.fillStyle = 'rgba(255,250,235,0.35)'; c.fillRect(X, Y, e, cs); }
      if (!has(q[0], q[1] + 1)) { c.fillStyle = 'rgba(110,60,20,0.35)'; c.fillRect(X, Y + cs - e, cs, e); }
      if (!has(q[0] + 1, q[1])) { c.fillStyle = 'rgba(110,60,20,0.25)'; c.fillRect(X + cs - e, Y, e, cs); }
    });
    // 바깥 테두리 + 안쪽 이음선(아주 옅게)
    c.beginPath();
    cells.forEach(function (q) {
      var X = x + q[0] * cs, Y = y + q[1] * cs;
      if (!has(q[0], q[1] - 1)) { c.moveTo(X, Y); c.lineTo(X + cs, Y); }
      if (!has(q[0], q[1] + 1)) { c.moveTo(X, Y + cs); c.lineTo(X + cs, Y + cs); }
      if (!has(q[0] - 1, q[1])) { c.moveTo(X, Y); c.lineTo(X, Y + cs); }
      if (!has(q[0] + 1, q[1])) { c.moveTo(X + cs, Y); c.lineTo(X + cs, Y + cs); }
    });
    c.lineWidth = Math.max(1.5, cs * 0.07); c.strokeStyle = U.pieceEdge; c.lineCap = 'round'; c.stroke();
    c.beginPath();
    cells.forEach(function (q) {
      var X = x + q[0] * cs, Y = y + q[1] * cs;
      if (has(q[0] + 1, q[1])) { c.moveTo(X + cs, Y + 3); c.lineTo(X + cs, Y + cs - 3); }
      if (has(q[0], q[1] + 1)) { c.moveTo(X + 3, Y + cs); c.lineTo(X + cs - 3, Y + cs); }
    });
    c.lineWidth = 1; c.strokeStyle = 'rgba(150,100,50,0.25)'; c.stroke();
    c.restore();
  }

  /** 버튼: 크림 알약 + 잉크 테두리 + 아래 그림자. 돌려주는 상자 = 눌림 상자 */
  function button(b, pressed) {
    var dy = pressed ? 2 : 0, fill = b.fill || U.cream;
    c.save();
    if (b.dim) c.globalAlpha = 0.5;
    rr(c, b.x, b.y + 3, b.w, b.h, b.r || 14); c.fillStyle = U.ink; c.fill();
    rr(c, b.x, b.y + dy, b.w, b.h, b.r || 14); c.fillStyle = fill; c.fill(); c.lineWidth = b.lw || 2.5; c.strokeStyle = U.ink; c.stroke();
    if (b.label) text(b.label, b.x + b.w / 2, b.y + b.h / 2 + dy + 1, b.size || 17, b.color || U.ink, 'center', 900);
    if (b.sub) text(b.sub, b.x + b.w / 2, b.y + b.h - 11 + dy, 11, U.sub, 'center', 800);
    c.restore();
  }
  /** 별 (채움/빈) */
  function star(x, y, r, on, sc) {
    c.save(); c.translate(x, y); if (sc) c.scale(sc, sc);
    c.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.48 : r; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
    c.closePath();
    c.fillStyle = on ? U.gold : 'rgba(255,246,229,0.25)'; c.fill();
    c.lineWidth = Math.max(1.5, r * 0.16); c.lineJoin = 'round'; c.strokeStyle = U.ink; c.stroke();
    c.restore();
  }
  /** 그림 작은 그림 (고르기·도감). shown = 색칠, 아니면 원목 실루엣 */
  function thumb(pid, cx, cy, box, shown) {
    var pic = K.picture(pid), cs = Math.floor(box / Math.max(pic.w, pic.h) * 10) / 10;
    var w = pic.w * cs, h = pic.h * cs, x = cx - w / 2, y = cy - h / 2;
    if (shown) {
      c.drawImage(picImage(pid, Math.max(4, Math.round(cs * 2))), x, y, w, h);
      outline(c, pid, x, y, cs, 1.5, U.ink);
    } else {
      c.fillStyle = U.slot;
      for (var yy = 0; yy < pic.h; yy++) for (var xx = 0; xx < pic.w; xx++) if (pic.mask[yy * pic.w + xx]) c.fillRect(x + xx * cs, y + yy * cs, cs + 0.4, cs + 0.4);
      outline(c, pid, x, y, cs, 1.2, 'rgba(40,20,8,0.7)');
    }
  }

  var buggiImg = new Image(), buggiOk = false;
  buggiImg.onload = function () { buggiOk = true; };
  buggiImg.src = 'assets/buggi.svg';
  /** 버기 (주인 favicon 벡터 그대로, 비율 고정 552:656) */
  function buggi(cx, cy, h) { if (!buggiOk) return; var w = h * 552 / 656; c.drawImage(buggiImg, cx - w / 2, cy - h / 2, w, h); }

  G.render = {
    init: init, resize: resize, toLogical: toLogical,
    begin: function () {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = U.bg; c.fillRect(0, 0, canvas.width, canvas.height);
      c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
      background();
    },
    ctx: function () { return c; },
    rr: rr, text: text, measure: measure, layout: layout, frameImage: frameImage, picImage: picImage, outline: outline,
    piece: piece, button: button, star: star, thumb: thumb, buggi: buggi, grain: grain, FONT: FONT
  };
})();

/* 그리기 도우미: 캔버스(360×640 논리 좌표 가운데 맞춤, DPR ≤ 3), 도화지·분필 길·낙서 몹·별 스티커·비 예고·버기.
 * 아트 방향: 「책상 위 도화지 + 분필·크레용·연필 낙서」. 그림 파일 없이 Canvas (버기만 assets/buggi.svg — 5번 render.js 의 buggi() 그대로). */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, U = C.ui, K = G.core, F = C.field;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var canvas, c, dpr = 1, scale = 1, offX = 0, offY = 0, cssW = 0, cssH = 0, PX = 1;
  var paperCache = null;

  function init(cv) { canvas = cv; c = cv.getContext('2d'); resize(); }
  function resize() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cssW = window.innerWidth; cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    scale = Math.min(cssW / C.W, cssH / C.H);
    offX = (cssW - C.W * scale) / 2; offY = (cssH - C.H * scale) / 2;
    var np = Math.max(1, Math.min(4, dpr * scale));
    if (Math.abs(np - PX) > 0.01) { PX = np; paperCache = null; }
  }
  function toLogical(x, y) { return [(x - offX) / scale, (y - offY) / scale]; }
  function mk(w, h) { var o = document.createElement('canvas'); o.width = Math.max(1, Math.ceil(w * PX)); o.height = Math.max(1, Math.ceil(h * PX)); var g = o.getContext('2d'); g.scale(PX, PX); return { cv: o, g: g }; }
  function hash(a, b) { var h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function text(s, x, y, size, color, align, weight, stroke, base) {
    c.font = (weight || 800) + ' ' + size + 'px ' + FONT;
    c.textAlign = align || 'left'; c.textBaseline = base || 'middle';
    if (stroke) { c.lineJoin = 'round'; c.lineWidth = stroke; c.strokeStyle = typeof stroke === 'number' ? U.cream : stroke; c.strokeText(s, x, y); }
    c.fillStyle = color || U.ink; c.fillText(s, x, y);
  }
  function measure(s, size, weight) { c.font = (weight || 800) + ' ' + size + 'px ' + FONT; return c.measureText(s).width; }

  /** 화면 전체: 책상 + 도화지(+옅은 모눈) */
  function paper() {
    if (!paperCache) {
      var o = mk(C.W, C.H), g = o.g;
      g.fillStyle = U.paper; g.fillRect(0, 0, C.W, C.H);
      g.strokeStyle = U.paperLine; g.lineWidth = 1;
      for (var x = 12; x < C.W; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, C.H); g.stroke(); }
      for (var y = 14; y < C.H; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(C.W, y); g.stroke(); }
      for (var i = 0; i < 260; i++) { g.fillStyle = 'rgba(160,140,100,' + (0.05 + hash(i, 3) * 0.08) + ')'; g.fillRect(hash(i, 1) * C.W, hash(i, 2) * C.H, 1.2, 1.2); }
      paperCache = o.cv;
    }
    c.drawImage(paperCache, 0, 0, C.W, C.H);
  }

  // ───── 길 ─────
  var COL = { w: C.crayon.w.color, r: C.crayon.r.color, b: C.crayon.b.color, p: C.crayon.p.color };
  /** 점 목록 + 칸 목록을 같은 색·살아 있는 칸끼리 묶어서 그린다 */
  function runs(pts, seg) {
    var out = [], cur = null;
    for (var i = 0; i < seg.length; i++) {
      var g = seg[i];
      if (!g.alive) { cur = null; if (!g.gap) out.push({ dead: true, a: pts[i], b: pts[i + 1] }); continue; }
      if (!cur || cur.color !== g.color) { cur = { color: g.color, pts: [pts[i]] }; out.push(cur); }
      cur.pts.push(pts[i + 1]);
    }
    return out;
  }
  function poly(p) { c.beginPath(); c.moveTo(p[0].x, p[0].y); for (var i = 1; i < p.length; i++) c.lineTo(p[i].x, p[i].y); }
  function wavy(p, amp, wl) {
    c.beginPath(); var s = 0, first = true;
    for (var i = 0; i < p.length - 1; i++) {
      var a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L, n = Math.max(1, Math.ceil(L / 2));
      for (var k = 0; k < n; k++) {
        var f = k / n, o = Math.sin((s + L * f) / wl * Math.PI * 2) * amp, x = a.x + dx * f + nx * o, y = a.y + dy * f + ny * o;
        if (first) { c.moveTo(x, y); first = false; } else c.lineTo(x, y);
      }
      s += L;
    }
  }
  function pathDraw(pts, seg, t) {
    var R = runs(pts, seg);
    c.lineCap = 'round'; c.lineJoin = 'round';
    // 지운 자국(옅은 얼룩)
    R.forEach(function (r) { if (r.dead) { c.strokeStyle = 'rgba(91,107,128,0.10)'; c.lineWidth = 11; c.beginPath(); c.moveTo(r.a.x, r.a.y); c.lineTo(r.b.x, r.b.y); c.stroke(); } });
    // 밑그림자(도화지 위에서 흰 분필이 보이게)
    R.forEach(function (r) { if (!r.dead && r.pts.length > 1) { poly(r.pts); c.strokeStyle = 'rgba(58,53,48,0.34)'; c.lineWidth = 17; c.stroke(); } });
    R.forEach(function (r) {
      if (r.dead || r.pts.length < 2) return;
      poly(r.pts); c.strokeStyle = COL[r.color]; c.lineWidth = 14; c.stroke();
      if (r.color === 'w') { poly(r.pts); c.setLineDash([2, 6]); c.strokeStyle = 'rgba(215,205,190,0.8)'; c.lineWidth = 5; c.stroke(); c.setLineDash([]); }
      if (r.color === 'r' || r.color === 'p') {   // 불꽃 점선
        poly(r.pts); c.setLineDash([4, 8]); c.lineDashOffset = -t * 12; c.strokeStyle = '#FFE08A'; c.lineWidth = r.color === 'p' ? 4 : 5; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
      }
      if (r.color === 'b' || r.color === 'p') {   // 물결
        wavy(r.pts, 3.4, 14); c.strokeStyle = r.color === 'p' ? '#E6D6F5' : '#CFE6FF'; c.lineWidth = 2; c.stroke();
      }
    });
  }
  function mixBadge(x, y, t) {
    c.save(); c.translate(x, y);
    c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.fillStyle = COL.p; c.fill(); c.lineWidth = 2; c.strokeStyle = U.pencil; c.stroke();
    c.fillStyle = '#FFE08A'; c.beginPath(); c.arc(-3, -2, 2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#E6D6F5'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-5, 3); c.quadraticCurveTo(-2, 0, 0, 3); c.quadraticCurveTo(2, 6, 5, 3); c.stroke();
    c.restore();
  }
  /** 분필 끝 ● (여기서 이어 그어요) */
  function endMark(x, y, t, active) {
    var p = 0.5 + 0.5 * Math.sin(t * 5);
    if (active) { c.beginPath(); c.arc(x, y, C.startR, 0, Math.PI * 2); c.fillStyle = 'rgba(255,201,77,0.10)'; c.fill(); c.setLineDash([4, 6]); c.strokeStyle = 'rgba(58,53,48,0.35)'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); }
    c.beginPath(); c.arc(x, y, 8 + p * 3, 0, Math.PI * 2); c.fillStyle = U.gold; c.fill(); c.lineWidth = 2; c.strokeStyle = U.pencil; c.stroke();
    c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fillStyle = U.pencil; c.fill();
  }

  // ───── 굴뚝 · 집 ─────
  function pencilRect(x, y, w, h, fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); c.strokeStyle = U.pencil; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 1, y + 0.5); c.lineTo(x + w + 1, y - 0.5); c.lineTo(x + w + 0.5, y + h + 1); c.lineTo(x - 0.5, y + h); c.closePath(); c.stroke(); }
  function chimney(t) {
    var x = 0, y = 282, w = 30, h = 70;
    pencilRect(x - 4, y, w + 4, h, '#C8765A');
    c.strokeStyle = 'rgba(58,53,48,0.45)'; c.lineWidth = 1;
    for (var r = 0; r < 5; r++) { var yy = y + 14 * r + 14; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); for (var k = 0; k < 2; k++) { var xx = x + 8 + k * 12 + (r % 2) * 6; c.beginPath(); c.moveTo(xx, yy - 14); c.lineTo(xx, yy); c.stroke(); } }
    // 입구 (몹이 나오는 곳)
    c.beginPath(); c.ellipse(C.spawn.x - 2, C.spawn.y, 6, 16, 0, 0, Math.PI * 2); c.fillStyle = '#2A2622'; c.fill();
    // 연기
    for (var i = 0; i < 3; i++) {
      var ph = (t * 0.4 + i / 3) % 1, sx = 12 + ph * 10, sy = y - 6 - ph * 36, sr = 6 + ph * 7;
      c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fillStyle = 'rgba(120,115,110,' + (0.35 * (1 - ph)) + ')'; c.fill();
      c.strokeStyle = 'rgba(58,53,48,' + (0.4 * (1 - ph)) + ')'; c.lineWidth = 1.2; c.stroke();
    }
  }
  function house(hpLeft, hitT) {
    var x = 312, y = 288, w = 46, h = 56, sh = hitT > 0 ? Math.sin(hitT * 60) * 1.5 : 0;
    c.save(); c.translate(sh, 0);
    pencilRect(x, y, w, h, '#FFE7A8');
    c.beginPath(); c.moveTo(x - 6, y + 2); c.lineTo(x + w / 2, y - 24); c.lineTo(x + w + 6, y + 2); c.closePath(); c.fillStyle = '#E0483E'; c.fill(); c.lineWidth = 2; c.strokeStyle = U.pencil; c.stroke();
    // 문 (길의 끝)
    rr(c, C.home.x - 8, C.home.y - 12, 16, 26, 6); c.fillStyle = '#8A5A33'; c.fill(); c.lineWidth = 1.6; c.stroke();
    c.beginPath(); c.arc(C.home.x + 4, C.home.y + 2, 1.5, 0, Math.PI * 2); c.fillStyle = U.gold; c.fill();
    // 창문
    c.fillStyle = '#BFE3FF'; c.fillRect(x + 32, y + 8, 10, 10); c.strokeRect(x + 32, y + 8, 10, 10);
    c.restore();
  }

  // ───── 버기 (5번 render.js buggi() 그대로: 주인 favicon 벡터, 비율 고정 552:656. 몸·얼굴·팔다리는 안 바꾸고 소품만 더함) ─────
  var buggiImg = new Image(), buggiOk = false;
  buggiImg.onload = function () { buggiOk = true; };
  buggiImg.src = 'assets/buggi.svg';
  function buggi(cx, cy, h) { if (!buggiOk) return; var w = h * 552 / 656; c.drawImage(buggiImg, cx - w / 2, cy - h / 2, w, h); }
  /** 소품: 분필 한 자루 (버기 오른쪽 아래에 비스듬히 — 몸 위에 겹치지 않게 옆에) */
  function chalkProp(cx, cy, h, t) {
    var w = h * 552 / 656;
    c.save(); c.translate(cx + w * 0.5, cy + h * 0.12); c.rotate(-0.6 + Math.sin(t * 3) * 0.08);
    rr(c, -3, -h * 0.26, 6, h * 0.3, 2); c.fillStyle = '#FFFFFF'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = U.pencil; c.stroke();
    c.fillStyle = '#E9DFC8'; c.fillRect(-3, -h * 0.26, 6, 3);
    c.restore();
  }
  /** 소품: 작은 우산 (머리 위, 비 올 때) */
  function umbrellaProp(cx, cy, h, t) {
    var top = cy - h * 0.62, R = h * 0.5, sway = Math.sin(t * 4) * 0.05;
    c.save(); c.translate(cx + h * 0.32, top + R * 0.25); c.rotate(-0.32 + sway);
    c.strokeStyle = U.pencil; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, h * 0.72); c.quadraticCurveTo(0, h * 0.82, -5, h * 0.78); c.stroke();
    c.beginPath(); c.arc(0, 0, R, Math.PI, 0, false);
    for (var k = 0; k < 3; k++) c.arc(R - R / 3 * (2 * k + 1), 0, R / 3, 0, Math.PI, true);   // 아래 가장자리 물결
    c.closePath(); c.fillStyle = '#3D7FC2'; c.fill(); c.stroke();
    c.strokeStyle = '#CFE6FF'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -R); c.lineTo(0, -R / 3); c.stroke();
    c.restore();
  }

  // ───── 몹 (연필 낙서, 오리지널) ─────
  function mob(m, t) {
    var T = C.mobs[m.kind], r = T.r, wob = Math.sin(t * 9 + m.id) * 1.2;
    c.save(); c.translate(m.x, m.y + wob * 0.4);
    if (m.hurt > 0) c.translate(Math.sin(t * 80) * 1.2, 0);
    c.strokeStyle = m.hurt > 0 ? '#C0392B' : U.pencil; c.lineWidth = 2; c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = 'rgba(255,255,255,0.75)';
    if (m.kind === 'round') {
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
      for (var k = 0; k < 3; k++) {   // 겹친 동그라미 낙서
        c.beginPath();
        for (var a = 0; a <= 24; a++) { var an = a / 24 * Math.PI * 2 + k * 0.7, rr2 = r - 1 + Math.sin(an * 3 + k + t * 2 + m.id) * 1.4 + k * 0.6; var x = Math.cos(an) * rr2, y = Math.sin(an) * rr2; if (a === 0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.globalAlpha = k ? 0.55 : 1; c.stroke();
      }
      c.globalAlpha = 1;
    } else {
      // 지그재그 낙서: 아이가 칠한 듯 좌우로 왔다 갔다 하는 연필 선 덩어리
      c.beginPath(); c.ellipse(0, 0, r + 1, r - 1, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 0.45; c.stroke(); c.globalAlpha = 1;
      c.beginPath();
      var rows = 7;
      for (var i = 0; i <= rows; i++) {
        var yy = -r + 2 + i * (2 * r - 4) / rows, half = Math.sqrt(Math.max(0, r * r - yy * yy)) + 1, j = Math.sin(t * 14 + i * 2 + m.id) * 1.2;
        var px = (i % 2 ? half : -half) + j;
        if (i === 0) c.moveTo(-px, yy); c.lineTo(px, yy + 1.5);
      }
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.95)'; c.beginPath(); c.ellipse(1, -2.5, 6.5, 4, 0, 0, Math.PI * 2); c.fill();
    }
    // 눈 점 2개 (집 쪽을 봄)
    var lx = m.mode === 'direct' ? 1.5 : 1;
    c.fillStyle = U.pencil; c.beginPath(); c.arc(-3 + lx, -2.5, 1.8, 0, Math.PI * 2); c.arc(3 + lx, -2.5, 1.8, 0, Math.PI * 2); c.fill();
    if (m.burn) { c.fillStyle = '#E0483E'; c.beginPath(); c.arc(-r * 0.6, -r - 2 - Math.abs(Math.sin(t * 10)) * 2, 2.2, 0, Math.PI * 2); c.arc(r * 0.6, -r - 1, 1.6, 0, Math.PI * 2); c.fill(); }
    if (m.slow) { c.strokeStyle = '#3D7FC2'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-r - 3, r - 2); c.quadraticCurveTo(-r, r + 2, -r + 3, r - 2); c.stroke(); }
    if (m.hp < m.max) { c.fillStyle = 'rgba(58,53,48,0.25)'; c.fillRect(-r, -r - 7, r * 2, 3); c.fillStyle = U.bad; c.fillRect(-r, -r - 7, r * 2 * Math.max(0, m.hp / m.max), 3); }
    c.restore();
  }

  // ───── 별 스티커 포탑 (오려낸 별 + 테이프) ─────
  function starPath(g, R, r0) { g.beginPath(); for (var i = 0; i < 10; i++) { var an = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r0 : R; g.lineTo(Math.cos(an) * rad, Math.sin(an) * rad); } g.closePath(); }
  function turret(tu, t, ghost, ok) {
    var T = C.turrets[tu.type], R = T.size;
    c.save(); c.translate(tu.x, tu.y); c.rotate(tu.rot || 0);
    if (ghost) c.globalAlpha = 0.6;
    c.fillStyle = 'rgba(58,53,48,0.18)'; c.save(); c.translate(1.5, 2); starPath(c, R, R * 0.48); c.fill(); c.restore();
    starPath(c, R, R * 0.48); c.fillStyle = ghost && !ok ? '#C9C2B8' : T.color; c.fill();
    c.lineWidth = 1.8; c.strokeStyle = U.pencil; c.stroke();
    if (tu.type === 'big') { starPath(c, R * 0.5, R * 0.25); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill(); }
    // 테이프
    c.rotate(0.5); c.fillStyle = 'rgba(240,232,205,0.85)'; c.fillRect(-R * 0.75, -3.5, R * 1.5, 7); c.strokeStyle = 'rgba(58,53,48,0.18)'; c.lineWidth = 1; c.strokeRect(-R * 0.75, -3.5, R * 1.5, 7);
    c.restore();
    c.globalAlpha = 1;
  }
  function rangeRing(x, y, R, ok) { c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fillStyle = ok ? 'rgba(255,201,77,0.12)' : 'rgba(224,72,62,0.10)'; c.fill(); c.setLineDash([5, 5]); c.strokeStyle = ok ? 'rgba(58,53,48,0.5)' : 'rgba(224,72,62,0.6)'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); }
  function shot(s) {
    if (s.type === 'big') { c.beginPath(); c.arc(s.x, s.y, 5, 0, Math.PI * 2); c.fillStyle = '#F48FB1'; c.fill(); c.strokeStyle = U.pencil; c.lineWidth = 1.2; c.stroke(); }
    else { c.save(); c.translate(s.x, s.y); starPath(c, 4, 2); c.fillStyle = '#FFC94D'; c.fill(); c.strokeStyle = U.pencil; c.lineWidth = 0.8; c.stroke(); c.restore(); }
  }

  // ───── 비 예고 (그림자 #5B6B80 25% + 점선 테두리 + 사선 빗금, 소리 없이도 보임) ─────
  function rainZone(o, wave, t, soon) {
    c.save();
    c.beginPath(); c.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    c.globalAlpha = 0.25; c.fillStyle = U.shadow; c.fill(); c.globalAlpha = 1;
    c.save(); c.clip();
    c.strokeStyle = 'rgba(91,107,128,0.55)'; c.lineWidth = 1.5;
    var off = soon ? (t * 16) % 10 : 0;
    for (var k = -o.r * 2; k < o.r * 2; k += 10) { c.beginPath(); c.moveTo(o.x + k + off - o.r, o.y - o.r); c.lineTo(o.x + k + off + o.r, o.y + o.r); c.stroke(); }
    c.restore();
    c.beginPath(); c.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    // (v0.3) 테두리 숨쉬기: 1.2초 주기로 불투명 0.5 ↔ 0.9
    c.globalAlpha = 0.7 + 0.2 * Math.sin(t * Math.PI * 2 / 1.2);
    c.setLineDash([6, 5]); c.lineDashOffset = -t * 10; c.strokeStyle = U.shadow; c.lineWidth = soon ? 2.8 : 2.2; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
    c.globalAlpha = 1;
    // 구름 딱지 + 웨이브 번호
    cloud(o.x, o.y - o.r + 2, 0.9, true);
    text(String(wave), o.x + 1, o.y - o.r + 3, 11, '#FFFFFF', 'center', 900);
    c.restore();
  }
  function cloud(x, y, k, rain) {
    c.save(); c.translate(x, y); c.scale(k, k);
    function blobs() { c.beginPath(); c.arc(-8, 2, 7, 0, Math.PI * 2); c.moveTo(9, -3); c.arc(0, -3, 9, 0, Math.PI * 2); c.moveTo(16, 2); c.arc(9, 2, 7, 0, Math.PI * 2); }
    blobs(); c.lineWidth = 3; c.strokeStyle = U.pencil; c.stroke();   // 바깥선 먼저, 그 위를 칠해서 하나로 보이게
    blobs(); c.fillStyle = rain ? '#7D8BA0' : '#E3E9F0'; c.fill();
    c.restore();
  }
  function drops(x, y, k, n) { c.strokeStyle = '#3D7FC2'; c.lineWidth = 2; c.lineCap = 'round'; for (var i = 0; i < n; i++) { var dx = (i - (n - 1) / 2) * 6 * k; c.beginPath(); c.moveTo(x + dx, y); c.lineTo(x + dx - 2 * k, y + 5 * k); c.stroke(); } }
  /** 진짜 비 (v0.3): 빗방울 약 24개가 0.6초 동안 떨어짐. p = 0~1 */
  function rainFall(o, p) {
    c.save(); c.beginPath(); c.arc(o.x, o.y, o.r, 0, Math.PI * 2); c.clip();
    c.globalAlpha = 0.3 * (1 - p * 0.6); c.fillStyle = U.shadow; c.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(61,127,194,' + (0.9 * (1 - p * 0.5)) + ')'; c.lineWidth = 2; c.lineCap = 'round';
    for (var i = 0; i < 24; i++) {
      var st0 = hash(i, 11) * 0.5, q = (p - st0) / 0.5; if (q < 0 || q > 1) continue;   // 방울마다 시작이 다름
      var x = o.x - o.r + hash(i, 7) * o.r * 2, y0 = o.y - o.r * 1.1 + q * o.r * 2.1;
      c.beginPath(); c.moveTo(x, y0); c.lineTo(x - 2.5, y0 + 9); c.stroke();
      if (q > 0.85) { c.beginPath(); c.arc(x - 2.5, y0 + 10, 2.5 * (q - 0.85) / 0.15 + 1, 0, Math.PI); c.stroke(); }   // 톡 튀김
    }
    c.restore();
  }

  G.render = {
    init: init, resize: resize, toLogical: toLogical,
    begin: function () {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = U.desk; c.fillRect(0, 0, canvas.width, canvas.height);
      c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
      paper();
    },
    shift: function (sx, sy) { c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (offX + sx * scale), dpr * (offY + sy * scale)); },
    ctx: function () { return c; },
    rr: rr, text: text, measure: measure, FONT: FONT, hash: hash,
    path: pathDraw, mixBadge: mixBadge, endMark: endMark, chimney: chimney, house: house,
    buggi: buggi, chalkProp: chalkProp, umbrellaProp: umbrellaProp,
    mob: mob, turret: turret, rangeRing: rangeRing, shot: shot, starPath: starPath,
    rainZone: rainZone, rainFall: rainFall, cloud: cloud, drops: drops, COL: COL
  };
})();

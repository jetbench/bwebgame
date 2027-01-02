/* 10번 그리기: 논리 360×640 세로 (scale = min(w/360, h/640), 가운데, DPR 상한 3). 아트 「밤의 사탕 공장」.
 * 젤리 구슬 = 불투명 단색 원(반지름 칸의 45%, 틈 2px) + 왼쪽 위 흰 광택 점 + 아래 그림자 + 가운데 모양 기호 (투명 재질 없음: 색약).
 * 구슬 그림은 색·크기마다 미리 구워 drawImage 로만 (196개 + 분대 40대에서도 빠르게). 버기는 sprites.js(몸·얼굴·팔다리 그대로), 분대 색은 수레·깃발에만. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, P = C.palette, K = G.core;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var canvas, c, dpr = 1, scale = 1, offX = 0, offY = 0, cssW = 0, cssH = 0, PX = 1;
  var cache = {};

  function resize() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cssW = window.innerWidth; cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    scale = Math.min(cssW / C.W, cssH / C.H);
    offX = (cssW - C.W * scale) / 2; offY = (cssH - C.H * scale) / 2;
    var np = Math.max(1, Math.min(4, dpr * scale));
    if (Math.abs(np - PX) > 0.01) { PX = np; cache = {}; }
  }
  function toLogical(x, y) { return [(x - offX) / scale, (y - offY) / scale]; }
  function toScreen(x, y) { return [offX + x * scale, offY + y * scale]; }
  function mk(w, h) { var o = document.createElement('canvas'); o.width = Math.max(1, Math.ceil(w * PX)); o.height = Math.max(1, Math.ceil(h * PX)); var g = o.getContext('2d'); g.scale(PX, PX); return { cv: o, g: g }; }
  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function txt(s, x, y, size, color, align, weight, base) {
    c.font = (weight || 900) + ' ' + size + 'px ' + FONT; c.fillStyle = color; c.textAlign = align || 'center'; c.textBaseline = base || 'middle'; c.fillText(s, x, y);
  }
  function fitTxt(s, x, y, size, color, maxW, align) { c.font = '900 ' + size + 'px ' + FONT; while (size > 9 && c.measureText(s).width > maxW) { size--; c.font = '900 ' + size + 'px ' + FONT; } txt(s, x, y, size, color, align); }

  // ───── 모양 기호 ─────
  function shape(g, kind, x, y, r, fill) {
    g.fillStyle = fill; g.beginPath();
    if (kind === 'circle') g.arc(x, y, r * 0.82, 0, Math.PI * 2);
    else if (kind === 'tri') { g.moveTo(x, y - r); g.lineTo(x + r * 0.95, y + r * 0.72); g.lineTo(x - r * 0.95, y + r * 0.72); g.closePath(); }
    else if (kind === 'square') { g.rect(x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5); }
    else if (kind === 'star') { for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.closePath(); }
    else if (kind === 'heart') { g.moveTo(x, y + r * 0.85); g.bezierCurveTo(x - r * 1.3, y - r * 0.1, x - r * 0.6, y - r * 1.05, x, y - r * 0.35); g.bezierCurveTo(x + r * 0.6, y - r * 1.05, x + r * 1.3, y - r * 0.1, x, y + r * 0.85); g.closePath(); }
    g.fill();
  }
  function symColor(ci) { return ci === 5 ? 'rgba(255,244,232,.92)' : 'rgba(16,21,28,.62)'; }
  /** 구슬 한 개를 구움 (칸 크기 cs, 색 ci, 0 = 숨은 「?」) */
  function marble(ci, cs, big) {
    var k = 'm' + ci + ':' + cs + ':' + (big ? 1 : 0);
    if (cache[k]) return cache[k];
    var o = mk(cs, cs + 2), g = o.g, r = cs * 0.45, cx = cs / 2, cy = cs / 2;
    var col = ci ? C.colors[ci].hex : C.hiddenHex, dk = ci ? C.colors[ci].dark : '#5E4F6E';
    g.fillStyle = 'rgba(8,4,14,.55)'; g.beginPath(); g.ellipse(cx, cy + r * 0.78, r * 0.86, r * 0.34, 0, 0, Math.PI * 2); g.fill();   // 아래 그림자
    g.fillStyle = dk; g.beginPath(); g.arc(cx, cy + 0.8, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(cx, cy - 0.4, r * 0.93, 0, Math.PI * 2); g.fill();
    if (ci) shape(g, C.colors[ci].shape, cx, cy + 0.2, r * (big ? 0.7 : 0.5), symColor(ci));
    else { g.fillStyle = '#FFF4E8'; g.font = '900 ' + Math.round(r * 1.2) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', cx, cy + 1); }
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(cx - r * 0.42, cy - r * 0.44, r * 0.2, r * 0.15, -0.6, 0, Math.PI * 2); g.fill();   // 광택 점
    cache[k] = o; return o;
  }

  // ───── 판 자리 ─────
  function layout(st) {
    var B = C.boardBox, cs = Math.min(28, Math.floor(Math.min(B.w / (st.W + 2), B.h / (st.H + 2))));
    var tw = (st.W + 2) * cs, th = (st.H + 2) * cs;
    var x0 = Math.round(B.x + (B.w - tw) / 2 + cs), y0 = Math.round(B.y + (B.h - th) / 2 + cs);
    return { cs: cs, x0: x0, y0: y0, W: st.W, H: st.H };
  }
  function cellXY(L, i) { return [L.x0 + (i % L.W + 0.5) * L.cs, L.y0 + (((i / L.W) | 0) + 0.5) * L.cs]; }
  /** 컨베이어 칸(실수 p 도 됨, 틱 사이 보간) → 화면 좌표 */
  function ringXY(L, st, p) {
    var a = Math.floor(p), f = p - a;
    var r1 = K.ring(L.W, L.H, ((a % st.L) + st.L) % st.L), r2 = K.ring(L.W, L.H, (((a + 1) % st.L) + st.L) % st.L);
    var x = r1.x + (r2.x - r1.x) * f, y = r1.y + (r2.y - r1.y) * f;
    return [L.x0 + (x + 0.5) * L.cs, L.y0 + (y + 0.5) * L.cs, r1.s];
  }
  function slotRect(i) { var w = C.waitW, g = C.waitGap, tot = C.slots * w + (C.slots - 1) * g, x = (C.W - tot) / 2 + i * (w + g); return { x: x, y: C.waitY, w: w, h: C.waitH }; }
  function colRect(i) { var w = C.colW, g = C.colGap, tot = C.cols * w + (C.cols - 1) * g, x = (C.W - tot) / 2 + i * (w + g); return { x: x, y: C.colY, w: w, h: C.colH }; }

  // ───── 분대 (버기 + 수레 + 깃발) ─────
  function flag(x, y, h, ci, big) {
    var col = C.colors[ci];
    c.strokeStyle = P.cream; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
    var fw = h * 0.62, fh = h * 0.44;
    c.fillStyle = col.hex; c.strokeStyle = P.ink; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + fw, y - h + fh * 0.5); c.lineTo(x, y - h + fh); c.closePath(); c.fill(); c.stroke();
    shape(c, col.shape, x + fw * 0.36, y - h + fh * 0.5, fh * 0.3, symColor(ci));
    if (big) { c.fillStyle = P.gold; shape(c, 'star', x, y - h - 2, 3.2, P.gold); }
  }
  /** 분대 카드 그림. (x, y) = 수레 바닥 가운데. w = 수레 너비 */
  function squad(s, x, y, w, o) {
    o = o || {};
    var col = C.colors[s.c], h = w * 0.42, k = w / 60;
    c.save();
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    if (o.scale && o.scale !== 1) { c.translate(x, y - h / 2); c.scale(o.scale, o.scale); c.translate(-x, -(y - h / 2)); }
    var bh = (s.big ? 1.25 : 1) * w * 0.62;
    if (G.sprites && G.sprites.draw) G.sprites.draw(c, 'buggi', x - w * 0.05, y - h * 0.55, 0, 1, bh / C.buggiHeight);   // 버기가 수레에 탐 (크기만, 비율 그대로)
    // 수레
    rr(c, x - w / 2, y - h, w, h, 6 * k); c.fillStyle = col.hex; c.fill(); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke();
    rr(c, x - w / 2 + 3 * k, y - h + 3 * k, w - 6 * k, h * 0.28, 3 * k); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
    c.fillStyle = P.ink; [-0.3, 0.3].forEach(function (f) { c.beginPath(); c.arc(x + w * f, y, w * 0.1, 0, Math.PI * 2); c.fill(); });
    c.fillStyle = '#8F8AA0'; [-0.3, 0.3].forEach(function (f) { c.beginPath(); c.arc(x + w * f, y, w * 0.045, 0, Math.PI * 2); c.fill(); });
    shape(c, col.shape, x - w * 0.22, y - h * 0.45, h * 0.24 * (G.state.bigShape ? 1.35 : 1), symColor(s.c));
    flag(x + w * 0.4, y - h + 1, w * 0.62, s.c, s.big);
    // 탄 수
    var n = String(s.n), pw = Math.max(18, 8 + n.length * 8) * Math.max(0.8, k);
    rr(c, x + w * 0.02, y - h * 0.82, pw, h * 0.66, 6); c.fillStyle = P.cream; c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
    txt(n, x + w * 0.02 + pw / 2, y - h * 0.48, Math.round(13 * Math.max(0.8, k)), P.ink);
    if (s.big) {   // 「BIG」 딱지: 수레 왼쪽 위 모서리 (버기 몸을 가리지 않게)
      var bw = 26 * k + 4, bx = x - w / 2 - 2 * k, by = y - h - 7 * k;
      rr(c, bx, by, bw, 13 * k, 4); c.fillStyle = P.ink; c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.gold; c.stroke();
      txt('BIG', bx + bw / 2, by + 6.5 * k, Math.round(8 * k + 2), P.gold);
    }
    if (o.locked) {
      c.fillStyle = 'rgba(26,15,36,.62)'; rr(c, x - w / 2 - 3, y - h - bh - 2, w + 6, h + bh + 10, 8); c.fill();
      keyIcon(x, y - h * 1.1, 11 * k + 3, o.lock);
    }
    c.restore();
  }
  function keyIcon(x, y, r, n) {
    c.save(); c.translate(x, y);
    c.fillStyle = P.gold; c.strokeStyle = P.ink; c.lineWidth = 1.6;
    rr(c, -r * 0.7, -r * 0.1, r * 1.4, r * 1.1, 3); c.fill(); c.stroke();
    c.beginPath(); c.arc(0, -r * 0.1, r * 0.5, Math.PI, 0); c.lineWidth = 3; c.strokeStyle = P.gold; c.stroke();
    c.fillStyle = P.ink; c.beginPath(); c.arc(0, r * 0.35, r * 0.18, 0, Math.PI * 2); c.fill();
    if (n) txt(String(n), r * 0.95, r * 0.75, Math.round(r * 0.8), P.cream);
    c.restore();
  }
  /** 컨베이어 위 작은 분대 */
  function beltSquad(s, x, y, L, rec) {
    var w = L.cs * 1.5;
    c.save(); c.translate(x, y + rec);
    squad(s, 0, L.cs * 0.3, w, {});
    c.restore();
  }

  // ───── 화면 ─────
  function bg() {
    c.fillStyle = P.night; c.fillRect(0, 0, C.W, C.H);
    var g = c.createLinearGradient(0, 0, 0, C.H); g.addColorStop(0, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
    c.fillStyle = g; c.fillRect(0, 0, C.W, C.H);
    c.fillStyle = 'rgba(255,244,232,.07)';
    for (var i = 0; i < 18; i++) { var x = (i * 71) % C.W, y = (i * 137) % 400; c.beginPath(); c.arc(x, y + 10, 1 + (i % 3) * 0.6, 0, Math.PI * 2); c.fill(); }
  }
  function button(S, id, x, y, w, h, label, o) {
    o = o || {};
    var pressed = S.press && S.press.id === id && S.now - S.press.t < 0.12;
    c.save();
    if (pressed) { c.translate(x + w / 2, y + h / 2); c.scale(0.94, 0.94); c.translate(-x - w / 2, -y - h / 2); }
    rr(c, x, y + 3, w, h, 14); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    rr(c, x, y, w, h, 14); c.fillStyle = o.fill || P.cream; c.fill(); c.lineWidth = 2.5; c.strokeStyle = o.stroke || P.ink; c.stroke();
    if (o.dis) { c.fillStyle = 'rgba(42,24,56,.5)'; c.fill(); }
    if (label) fitTxt(label, x + w / 2, y + h / 2 + 1, o.size || 17, o.color || P.ink, w - 14);
    c.restore();
    S.buttons.push({ id: id, x: x, y: y, w: w, h: h, dis: !!o.dis });
  }

  function drawBoard(S, st, L, now) {
    var cs = L.cs, bx = L.x0 - cs, by = L.y0 - cs, bw = (L.W + 2) * cs, bh = (L.H + 2) * cs;
    // 컨베이어 (줄무늬 흐름)
    rr(c, bx - 3, by - 3, bw + 6, bh + 6, cs * 0.7); c.fillStyle = P.beltEdge; c.fill();
    rr(c, bx, by, bw, bh, cs * 0.6); c.fillStyle = P.belt; c.fill();
    c.save(); rr(c, bx, by, bw, bh, cs * 0.6); c.clip();
    c.strokeStyle = P.beltLine; c.lineWidth = cs * 0.22; c.lineCap = 'round';
    var per = 2 * (bw + bh), step = cs * 0.9, off = S.stripe % step;
    c.beginPath();
    for (var d = -step + off; d < per; d += step) {
      var p = d, x, y;
      if (p < bh) { x = bx + cs / 2; y = by + bh - p; }
      else if ((p -= bh) < bw) { x = bx + p; y = by + cs / 2; }
      else if ((p -= bw) < bh) { x = bx + bw - cs / 2; y = by + p; }
      else { p -= bh; x = bx + bw - p; y = by + bh - cs / 2; }
      c.moveTo(x - 2, y - 2); c.lineTo(x + 2, y + 2);
    }
    c.stroke(); c.restore();
    rr(c, L.x0 - 2, L.y0 - 2, L.W * cs + 4, L.H * cs + 4, 6); c.fillStyle = P.night2; c.fill();
    // 들어가는 곳 표시 (왼쪽 아래)
    txt('▲', bx + cs / 2, by + bh - cs / 2, Math.round(cs * 0.55), 'rgba(255,244,232,.5)');
    // 구슬
    var pops = S.popAt, flash = S.winFlash > 0 ? S.winFlash : 0;
    for (var i = 0; i < st.cells.length; i++) {
      var ci = st.cells[i], q = pops[i];
      if (!ci && !q) continue;
      var xy = cellXY(L, i), sx = 1, sy = 1;
      if (q) {
        var el = now - q.t;
        if (el < 0) { ci = q.c; }
        else if (el < C.fx.squash) { ci = q.c; var f = el / C.fx.squash; sx = 1 + 0.25 * Math.sin(f * Math.PI); sy = 1 - 0.25 * Math.sin(f * Math.PI); }
        else continue;
      }
      var m = marble(st.hid[i] ? 0 : ci, cs, G.state.bigShape);
      var dw = cs - 2;
      c.drawImage(m.cv, xy[0] - dw / 2 * sx, xy[1] - dw / 2 * sy, dw * sx, (dw + 2) * sy);
      if (st.key[i] && !st.open[st.key[i]]) keyIcon(xy[0] + cs * 0.22, xy[1] + cs * 0.16, cs * 0.36, 0);
    }
    if (S.pic && flash > 0) {   // 완성: 그림 전체 한 번 반짝
      var a = Math.sin(Math.min(1, flash) * Math.PI);
      c.save(); c.globalAlpha = a;
      for (var j = 0; j < S.pic.cells.length; j++) { var cj = S.pic.cells[j]; if (!cj) continue; var p2 = cellXY(L, j), mm = marble(cj, cs, false); c.drawImage(mm.cv, p2[0] - (cs - 2) / 2, p2[1] - (cs - 2) / 2, cs - 2, cs); }
      c.globalAlpha = a * 0.5; c.fillStyle = '#FFFFFF'; c.fillRect(L.x0, L.y0, L.W * cs, L.H * cs);
      c.restore();
    }
    // 물방울
    S.drops.forEach(function (dr) {
      var el = now - dr.t; if (el < 0 || el > C.fx.drops) return;
      var f = el / C.fx.drops;
      c.globalAlpha = 1 - f; c.fillStyle = C.colors[dr.c].hex;
      for (var k = 0; k < 3; k++) { var an = dr.a + k * 2.1, rd = cs * (0.2 + f * 0.75); c.beginPath(); c.arc(dr.x + Math.cos(an) * rd, dr.y + Math.sin(an) * rd - f * 4, cs * 0.13 * (1 - f * 0.5), 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    });
    // 컨베이어 위 분대 (틱 사이 보간)
    var k2 = S.tickF;
    st.belt.forEach(function (b) {
      var v = S.vis[b.id] || (S.vis[b.id] = {}), pp = v.prevPos == null ? b.pos : v.prevPos + (b.pos - v.prevPos) * k2;
      var xy = ringXY(L, st, pp);
      var rec = v.rec ? Math.max(0, 1 - (now - v.rec) / C.fx.recoil) * C.fx.recoilPx : 0;
      var ox = xy[0], oy = xy[1];
      if (v.from && now - v.from.t < 0.18) { var t = (now - v.from.t) / 0.18; ox = v.from.x + (ox - v.from.x) * t; oy = v.from.y + (oy - v.from.y) * t; }
      v.x = ox; v.y = oy;
      beltSquad(b, ox, oy, L, xy[2] === 2 ? -rec : rec);
    });
  }

  function drawWait(S, st, now) {
    var n = K.used(st), crisis = n >= 4 && st.status === 'play';
    var f = 0.5 + 0.5 * Math.sin(now / C.fx.pulse * Math.PI * 2);
    for (var i = 0; i < C.slots; i++) {
      var r = slotRect(i);
      rr(c, r.x, r.y, r.w, r.h, 12); c.fillStyle = 'rgba(26,15,36,.7)'; c.fill();
      if (crisis && !st.wait[i]) {   // (v0.2) 위기: 남은 빈칸 하나만 테두리 #FF4F5E 2px, 0.8초 주기 맥박 (점선·밑줄 없음)
        c.lineWidth = 2; c.strokeStyle = 'rgba(255,79,94,' + (0.35 + f * 0.65).toFixed(3) + ')'; c.stroke();
      } else { c.lineWidth = 2; c.strokeStyle = 'rgba(255,244,232,.35)'; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]); }
    }
    txt('대기칸 ' + n + '/' + C.slots, 14, C.waitY - 7, 11, crisis ? P.danger : P.sub, 'left', 800);
    for (var j = 0; j < C.slots; j++) {
      var s = st.wait[j]; if (!s) continue;
      var rr2 = slotRect(j), v = S.vis[s.id] || (S.vis[s.id] = {}), tx = rr2.x + rr2.w / 2, ty = rr2.y + rr2.h - 8;
      if (v.x == null) { v.x = tx; v.y = ty; }
      v.x += (tx - v.x) * Math.min(1, S.dt * 16); v.y += (ty - v.y) * Math.min(1, S.dt * 16);
      var sc = 1, sh = 0, sy = 0, sk = S.suck && S.suck[j];
      if (s.merging) { sh = Math.sin(now * 60) * 1.5; }
      if (s.merging && sk) {   // (v0.2) 합체 ①: 가운데 칸으로 빨려듦 (0.18초, 작아지며)
        var tr = slotRect(sk.to), q = Math.max(0, Math.min(1, (now - sk.t0) / sk.dur)), e2 = q * q;
        sh += (tr.x + tr.w / 2 - v.x) * e2; sc = 1 - 0.35 * e2; sy = -6 * Math.sin(q * Math.PI);
      }
      if (s.big && v.born != null) { var el = now - v.born; if (el < C.fx.bigGrow) sc = 1 + (C.fx.bigScale - 1) * el / C.fx.bigGrow; else if (el < C.fx.bigGrow + C.fx.bigBack) { var t = (el - C.fx.bigGrow) / C.fx.bigBack; sc = 1 + (C.fx.bigScale - 1) * Math.exp(-5 * t) * Math.cos(t * 9); } }
      squad(s, v.x + sh, v.y + sy, 46, { scale: sc });
      if (s.big && s.ch >= 2) txt('×' + s.ch, rr2.x + rr2.w - 4, rr2.y + 9, 11, P.gold, 'right', 900);   // 연쇄 번호 (다음 합체는 ×ch+1)
      S.buttons.push({ id: 'wait' + j, x: rr2.x, y: rr2.y, w: rr2.w, h: rr2.h, play: true });
    }
  }
  function drawCols(S, st, now) {
    for (var i = 0; i < C.cols; i++) {
      var r = colRect(i), q = st.cols[i], k = st.ci[i], f = q[k], nx = q[k + 1], more = q.length - k - 2;
      rr(c, r.x, r.y, r.w, r.h, 14); c.fillStyle = 'rgba(26,15,36,.55)'; c.fill();
      if (!f) { txt('빈 줄', r.x + r.w / 2, r.y + 50, 12, 'rgba(205,184,218,.5)'); continue; }
      var lk = K.locked(st, f), sh = S.colShake[i] && now - S.colShake[i] < 0.25 ? Math.sin((now - S.colShake[i]) * 70) * 2 : 0;
      var rise = S.colRise[i] ? Math.max(0, 1 - (now - S.colRise[i]) / 0.18) * 30 : 0;
      squad(f, r.x + r.w / 2 + sh, r.y + 80 + rise, 58, { locked: lk, lock: f.lock });
      if (nx) {   // 예고 1개 (다음에 올라올 분대)
        c.save(); c.globalAlpha = 0.55;
        squad(nx, r.x + r.w / 2, r.y + 128 + rise * 0.5, 34, { locked: K.locked(st, nx), lock: nx.lock });
        c.restore();
        txt('다음', r.x + 14, r.y + 99, 9, P.sub, 'left', 800);
      }
      if (more > 0) txt('+' + more, r.x + r.w - 8, r.y + r.h - 8, 11, P.sub, 'right', 800);
      S.buttons.push({ id: 'col' + i, x: r.x, y: r.y, w: r.w, h: 100, play: true });
    }
  }
  function drawTop(S, st) {
    button(S, 'pause', 8, 8, 44, 44, '', { fill: P.cream });
    c.fillStyle = P.ink; c.fillRect(24, 20, 5, 20); c.fillRect(32, 20, 5, 20);
    if (S.hint && (!S.hint.until || S.now < S.hint.until)) { txt('남은 ' + st.left, 350, 64, 11, P.sub, 'right', 800); return; }   // 안내 말풍선이 위 막대 자리를 씀
    var title = S.meta.mode === 'daily' ? '오늘의 버기 그림' + (S.meta.official ? '' : ' · 연습') : S.meta.id + '. ' + S.def.name;
    fitTxt(title, 180, 22, 16, P.cream, 200);
    var pct = st.total ? Math.round((st.total - st.left) * 100 / st.total) : 0;
    rr(c, 96, 36, 168, 8, 4); c.fillStyle = 'rgba(255,244,232,.15)'; c.fill();
    rr(c, 96, 36, Math.max(8, 168 * pct / 100), 8, 4); c.fillStyle = P.gold; c.fill();
    txt('남은 ' + st.left, 350, 22, 13, P.cream, 'right', 800);
    txt('탭 ' + st.taps, 350, 40, 11, P.sub, 'right', 700);
    button(S, 'mute', 272, 8, 0, 0, '');   // (자리만: M 키)
    S.buttons.pop();
  }
  function drawHint(S, now) {
    var h = S.hint; if (!h) return;
    if (h.until && now > h.until) { S.hint = null; return; }
    var y = 6, w = 292, x = 60;
    c.save();
    rr(c, x, y, w, 46, 14); c.fillStyle = 'rgba(255,244,232,.97)'; c.fill(); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke();
    if (G.sprites && G.sprites.draw) G.sprites.draw(c, h.who || 'ybuggi', x + 22, y + 44, 0, 1, 0.9);
    fitTxt(h.text, x + 44 + (w - 50) / 2, y + 23, 14, P.ink, w - 56);
    c.restore();
  }
  function drawFinger(S, now) {
    var f = S.finger; if (!f) return;
    var b = S.buttons.filter(function (q) { return q.id === f; })[0]; if (!b) return;
    var t = (now * 1.6) % 1, x = b.x + b.w / 2 + 10, y = b.y + b.h / 2 + 14 + Math.sin(t * Math.PI * 2) * 5;
    c.save(); c.globalAlpha = 0.9;
    c.strokeStyle = P.gold; c.lineWidth = 3; rr(c, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 14); c.stroke();
    c.fillStyle = P.cream; c.strokeStyle = P.ink; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 7, y + 20); c.lineTo(x + 2, y + 18); c.lineTo(x + 4, y + 30); c.lineTo(x - 4, y + 30); c.lineTo(x - 3, y + 18); c.lineTo(x - 8, y + 20); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(x, y - 2, 5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.restore();
  }
  function panel(x, y, w, h) { rr(c, x, y + 5, w, h, 22); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); rr(c, x, y, w, h, 22); c.fillStyle = P.cream; c.fill(); c.lineWidth = 3; c.strokeStyle = P.ink; c.stroke(); }
  function miniPic(pic, x, y, size, dim) {
    var H = pic.length, W = pic[0].length, cs = size / Math.max(W, H);
    for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
      var ch = pic[yy].charAt(xx).toLowerCase(), ci = C.letters.indexOf(ch); if (ci <= 0) continue;
      c.fillStyle = dim ? 'rgba(205,184,218,.28)' : C.colors[ci].hex;
      c.beginPath(); c.arc(x + (xx + 0.5) * cs, y + (yy + 0.5) * cs, cs * 0.46, 0, Math.PI * 2); c.fill();
    }
  }
  function stars(n, x, y, size) { for (var i = 0; i < 3; i++) txt(i < n ? '★' : '☆', x + (i - 1) * size * 1.1, y, size, i < n ? P.gold : 'rgba(255,244,232,.35)'); }

  function drawPlay(S, now) {
    var st = S.st, L = S.L = layout(st);
    drawTop(S, st);
    drawBoard(S, st, L, now);
    drawWait(S, st, now);
    drawCols(S, st, now);
    drawChain(S, now);
    drawHint(S, now);
    drawFinger(S, now);
    if (S.toast && now < S.toast.until) {
      c.save(); c.globalAlpha = Math.min(1, (S.toast.until - now) * 3);
      rr(c, 40, 372, 280, 30, 12); c.fillStyle = 'rgba(16,21,28,.88)'; c.fill();
      fitTxt(S.toast.text, 180, 387, 13, P.cream, 270); c.restore();
    }
  }
  /** (v0.2) 2연쇄 이상: 금색 #FFC94D 고리 0→90px (0.3초) + 「연쇄 ×n」 28px #FFF4E8 (소리 없이도 보이게) */
  function drawChain(S, now) {
    var F = S.chainFx; if (!F) return;
    var el = now - F.t, T = C.fx.ringT;
    if (el > T + 0.6) { S.chainFx = null; return; }
    if (el < T) {
      var q = el / T;
      c.save(); c.globalAlpha = 1 - q * 0.7; c.lineWidth = 4 * (1 - q) + 2; c.strokeStyle = P.gold;
      c.beginPath(); c.arc(F.x, F.y, Math.max(1, C.fx.ringR * q), 0, Math.PI * 2); c.stroke(); c.restore();
    }
    var a = el < 0.6 ? 1 : Math.max(0, 1 - (el - 0.6) / T), up = Math.min(1, el / 0.12);
    c.save(); c.globalAlpha = a;
    var ty = C.waitY - 26 - 6 * up;
    c.font = '900 ' + C.fx.chainText + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 5; c.strokeStyle = P.ink; c.strokeText('연쇄 ×' + F.n, 180, ty);
    c.fillStyle = P.cream; c.fillText('연쇄 ×' + F.n, 180, ty);
    c.restore();
  }
  function drawResult(S, now) {
    var R = S.result; if (!R || now < R.at) return;
    c.fillStyle = 'rgba(16,8,24,.55)'; c.fillRect(0, 0, C.W, C.H);
    var x = 30, y = 150, w = 300, h = 330;
    panel(x, y, w, h);
    if (R.win) {
      txt(S.meta.mode === 'daily' ? '오늘의 그림 완성!' : '그림 완성!', 180, y + 34, 24, P.ink);
      miniPic(S.def.pic, 180 - 60, y + 56, 120, false);
      if (S.meta.mode === 'daily') {
        txt('탭 ' + R.taps + '번 · 대기칸 ' + R.free + '칸 남김', 180, y + 196, 15, P.ink, 'center', 800);
        txt(S.meta.official ? '공식 기록 · 도감에 실렸어요' : '연습 판 (공식 기록은 첫 판)', 180, y + 218, 12, '#6B5A7A', 'center', 700);
        button(S, 'share', x + 20, y + 236, w - 40, 44, '📋 결과 복사·공유', { fill: P.gold });
        button(S, 'again', x + 20, y + 282, 124, 40, '연습', {});
        button(S, 'title', x + w - 144, y + 282, 124, 40, '처음으로', {});
      } else {
        stars(R.stars, 180, y + 200, 30);
        txt(R.newDex ? '도감 칸이 열렸어요!' : '남은 대기칸 ' + R.free + '칸', 180, y + 232, 13, '#6B5A7A', 'center', 800);
        if (R.chain >= 2) txt('⛓ 연쇄 ×' + R.chain, 180, y + 54 + 124, 13, '#8A5A00', 'center', 900);
        if (R.next) button(S, 'next', x + 20, y + 250, w - 40, 48, '다음 ▶', { fill: P.gold, size: 19 });
        button(S, 'again', x + 20, y + (R.next ? 304 : 254), 124, 40, '다시', {});
        button(S, 'select', x + w - 144, y + (R.next ? 304 : 254), 124, 40, '스테이지', {});
      }
    } else {
      txt('아까워요!', 180, y + 40, 26, P.ink);
      txt(R.why === 'stuck' ? '더 쏠 수 있는 분대가 없어요' : '대기칸이 가득 찼어요', 180, y + 76, 14, '#6B5A7A', 'center', 800);
      txt('구슬 ' + R.left + '개 남음', 180, y + 122, 30, P.danger);   // (v0.2) 근접 실패 한 줄
      var pc = R.total ? Math.floor((R.total - R.left) * 100 / R.total) : 0;
      txt(pc >= 80 ? pc + '% 지웠어요 · 거의 다 왔어요!' : pc + '% 지웠어요 · 조금만 더!', 180, y + 156, 14, '#6B5A7A', 'center', 800);
      button(S, 'retry', x + 20, y + 190, w - 40, 56, S.meta.mode === 'daily' ? '연습 한 판 더' : '바로 다시 ▶', { fill: P.gold, size: 20 });
      button(S, S.meta.mode === 'daily' ? 'share' : 'select', x + 20, y + 256, 124, 44, S.meta.mode === 'daily' ? '📋 복사' : '스테이지', {});
      button(S, 'title', x + w - 144, y + 256, 124, 44, '처음으로', {});
    }
    if (S.copyMsg && now < S.copyMsg.until) { rr(c, 50, y + h + 14, 260, 34, 12); c.fillStyle = P.ink; c.fill(); fitTxt(S.copyMsg.text, 180, y + h + 31, 14, P.cream, 250); }
    S.homeBox = G.home.draw(c, 12, 12, '게임랜드', 112); S.buttons.push({ id: 'home', x: 12, y: 12, w: 112, h: 44 });
  }
  function drawMenu(S) {
    c.fillStyle = 'rgba(16,8,24,.6)'; c.fillRect(0, 0, C.W, C.H);
    panel(40, 110, 280, 430);
    txt(S.restored ? '이어서 할까요?' : '잠깐 멈춤', 180, 146, 22, P.ink);
    var y = 172;
    button(S, 'resume', 60, y, 240, 48, '계속하기', { fill: P.gold, size: 19 }); y += 58;
    button(S, 'retry', 60, y, 240, 42, '처음부터 다시', {}); y += 52;
    button(S, 'mute', 60, y, 114, 40, G.audio.isMuted() ? '소리 끔' : '소리 켬', { size: 14 });
    button(S, 'shake', 186, y, 114, 40, G.state.shake === 'on' ? '흔들림 켬' : '흔들림 끔', { size: 14 }); y += 50;
    button(S, 'big', 60, y, 240, 40, G.state.bigShape ? '모양 크게: 켬' : '모양 크게: 끔', { size: 14 }); y += 50;
    button(S, 'select', 60, y, 240, 40, '스테이지 고르기', { size: 15 }); y += 50;
    button(S, 'home', 60, y, 240, 44, '게임랜드로', { size: 16 });
  }

  /** (v0.1.1) 공식 데일리 「처음부터 다시」 확인 창 (브라우저 confirm 없이 캔버스 안) */
  function drawConfirm(S) {
    c.fillStyle = 'rgba(16,8,24,.55)'; c.fillRect(0, 0, C.W, C.H);
    panel(34, 210, 292, 250);
    if (S.confirm.kind === 'replaceRun') {   // (v0.2) 이어하던 스테이지 판이 있는데 다른 스테이지를 고름
      txt('이어하던 판이 있어요', 180, 246, 20, P.ink);
      fitTxt(S.confirm.from + '스테이지를 하던 중이에요.', 180, 284, 14, '#6B5A7A', 260);
      fitTxt(S.confirm.id + '스테이지를 새로 시작하면', 180, 306, 14, '#6B5A7A', 260);
      fitTxt('하던 판은 실패 1번으로 남아요.', 180, 328, 14, '#6B5A7A', 260);
      button(S, 'confirmNo', 54, 352, 252, 48, '아니요 (하던 판 그대로)', { fill: P.gold, size: 17 });
      button(S, 'confirmYes', 54, 406, 252, 40, '네, ' + S.confirm.id + '스테이지 시작', { size: 14 });
      return;
    }
    txt('공식 판을 다시 할까요?', 180, 246, 20, P.ink);
    fitTxt('오늘의 공식 판은 한 번뿐이에요.', 180, 284, 14, '#6B5A7A', 260);
    fitTxt('다시 하면 지금 판은 「중간에 나감」으로 남고', 180, 306, 14, '#6B5A7A', 260);
    fitTxt('새 판은 연습 판이 돼요.', 180, 328, 14, '#6B5A7A', 260);
    button(S, 'confirmNo', 54, 352, 252, 48, '아니요, 계속할래요', { fill: P.gold, size: 17 });
    button(S, 'confirmYes', 54, 406, 252, 40, '네, 처음부터 (연습)', { size: 14 });
  }
  function drawTitle(S, now) {
    S.homeBox = G.home.draw(c, 12, 12, '게임랜드', 112); S.buttons.push({ id: 'home', x: 12, y: 12, w: 112, h: 44 });
    txt('버기 컬러 플로우', 180, 110, 32, P.cream);
    txt('밤의 사탕 공장 · 같은 색을 쏘아 그림을 지워요', 180, 142, 13, P.sub, 'center', 700);
    // 그림: 컨베이어 둘레 구슬 + 수레 버기
    var cs = 22, x0 = 180 - 3 * cs, y0 = 176;
    rr(c, x0 - cs, y0 - cs, 8 * cs, 7 * cs, 14); c.fillStyle = P.belt; c.fill();
    rr(c, x0 - 2, y0 - 2, 6 * cs + 4, 5 * cs + 4, 6); c.fillStyle = P.night2; c.fill();
    var demo = ['sppppp', 'ppoopp', 'poyyop', 'ppoopp', 'bppppb'];
    demo.forEach(function (r, yy) { for (var xx = 0; xx < 6; xx++) { var ci = C.letters.indexOf(r[xx]); var m = marble(ci, cs, false); c.drawImage(m.cv, x0 + xx * cs + 1, y0 + yy * cs + 1, cs - 2, cs); } });
    var t = (now * 0.35) % 1, px = x0 - cs / 2 + t * 7 * cs;
    c.save(); squad({ c: 4, n: 7 }, px, y0 - cs / 2 + 8, 32, {}); c.restore();
    var y = 352;
    var run = S.hasRun;
    button(S, 'play', 50, y, 260, 58, run ? '이어하기' : (S.nextStage > G.LEVELS.length ? '스테이지 고르기' : S.nextStage + '스테이지 ' + (S.nextStage === 1 ? '시작' : '이어서')), { fill: P.gold, size: 20 }); y += 68;
    button(S, 'daily', 50, y, 260, 50, '☀ 오늘의 버기 그림' + (S.dailyDone ? ' ✓' : ''), { size: 17 }); y += 60;
    button(S, 'select', 50, y, 126, 46, '스테이지', { size: 15 });
    button(S, 'dex', 184, y, 126, 46, '그림 도감', { size: 15 }); y += 56;
    button(S, 'mute', 50, y, 84, 44, G.audio.isMuted() ? '소리 끔' : '소리 켬', { size: 13 });
    button(S, 'shake', 138, y, 84, 44, G.state.shake === 'on' ? '흔들림 켬' : '흔들림 끔', { size: 12 });
    button(S, 'big', 226, y, 84, 44, G.state.bigShape ? '모양 크게 ✓' : '모양 크게', { size: 12 });
    txt(C.version + ' · 목숨 제한·부스터·유료 요소 없음', 180, 626, 10, P.sub, 'center', 700);
  }
  function drawSelect(S) {
    button(S, 'title', 12, 12, 96, 44, '◀ 처음', { size: 15 });
    txt('스테이지', 180, 34, 20, P.cream);
    var st = G.storage.getStars(), NL = G.LEVELS.length, rowH = NL > 15 ? Math.floor(550 / Math.ceil(NL / 3)) : 110, bh = rowH - 6;
    for (var i = 0; i < NL; i++) {
      var id = i + 1, col = i % 3, row = (i / 3) | 0, x = 18 + col * 110, y = 70 + row * rowH, w = 104, h = bh;
      var open = id === 1 || (st[id - 1] | 0) > 0 || (st[id] | 0) > 0, done = (st[id] | 0) > 0, lv = G.LEVELS[i];
      button(S, open ? 'st' + id : 'lockst', x, y, w, h, '', { fill: open ? (done ? '#FFF4E8' : '#F2E3F0') : '#5A4670', dis: !open });
      if (open) {
        miniPic(lv.pic, x + 24, y + 8, 56, !done);
        txt(id + (lv.rest ? ' · 쉼' : ''), x + 12, y + 14, 12, P.ink, 'left');
        stars(st[id] | 0, x + w / 2, y + 84, 15);
      } else { txt('🔒', x + w / 2, y + 44, 24, P.cream); txt(String(id), x + w / 2, y + 80, 14, P.cream); }
    }
  }
  function drawDex(S) {
    button(S, 'title', 12, 12, 96, 44, '◀ 처음', { size: 15 });
    txt('그림 도감', 180, 34, 20, P.cream);
    var dex = G.storage.getDex();
    txt(dex.filter(function (k) { return /^\d+$/.test(k); }).length + ' / ' + G.LEVELS.length, 340, 34, 13, P.sub, 'right', 800);
    for (var i = 0; i < G.LEVELS.length; i++) {
      var id = i + 1, col = i % 3, row = (i / 3) | 0, x = 18 + col * 110, y = 70 + row * 104, have = dex.indexOf(String(id)) >= 0, lv = G.LEVELS[i];
      rr(c, x, y, 104, 98, 14); c.fillStyle = have ? P.cream : 'rgba(26,15,36,.7)'; c.fill(); c.lineWidth = 2; c.strokeStyle = have ? P.ink : 'rgba(255,244,232,.25)'; c.stroke();
      if (have) { miniPic(lv.pic, x + 20, y + 6, 64, false); fitTxt(lv.name, x + 52, y + 84, 12, P.ink, 96); }
      else txt('?', x + 52, y + 46, 28, 'rgba(255,244,232,.35)');
    }
    var dd = dex.filter(function (k) { return /^d/.test(k); });
    txt('오늘의 버기 그림 완성 ' + dd.length + '장', 180, 610, 13, P.sub, 'center', 800);
  }
  function drawDailyCard(S) {
    var D = S.dailyCard; if (!D) return;
    c.fillStyle = 'rgba(16,8,24,.6)'; c.fillRect(0, 0, C.W, C.H);
    panel(30, 120, 300, 400);
    txt('☀ 오늘의 버기 그림', 180, 156, 21, P.ink);
    txt(D.date + ' (한국 시간 0시에 바뀌어요)', 180, 182, 12, '#6B5A7A', 'center', 700);
    if (D.pic) miniPic(D.pic, 180 - 60, 198, 120, !D.rec.done);
    txt('모두 같은 판 · 첫 판만 공식 기록, 그 뒤는 연습', 180, 336, 12, P.ink, 'center', 800);
    if (D.rec.done) txt('공식 기록: ' + (D.rec.ok ? '완성 · 탭 ' + D.rec.taps + '번 · 대기칸 ' + D.rec.free + '칸 남김' : (D.rec.quit ? '중간에 나감 · ' : '') + '남은 구슬 ' + D.rec.left + '개'), 180, 360, 13, P.ink, 'center', 800);
    if (D.streak >= 1 && !D.noSave && !D.err) txt('🔥 연속 도장 ' + D.streak + '일', 180, 382, 12, '#8A5A00', 'center', 900);
    else txt('도전 ' + D.rec.tries + '번', 180, 360, 13, '#6B5A7A', 'center', 700);
    if (D.noSave) txt('이 브라우저는 기록을 저장하지 못해요 (시크릿 창?)', 180, 382, 11, P.danger, 'center', 800);
    if (D.err) txt('오늘 그림을 만들지 못했어요', 180, 382, 12, P.danger, 'center', 800);
    button(S, 'dailyGo', 50, 398, 260, 52, S.dailyMid ? '이어하기' : (D.rec.done ? '연습하기' : '도전!'), { fill: P.gold, size: 19, dis: !!D.err });
    if (D.rec.done) button(S, 'share', 50, 458, 126, 44, '📋 복사', { size: 14 });
    button(S, 'dailyClose', D.rec.done ? 184 : 50, 458, D.rec.done ? 126 : 260, 44, '닫기', { size: 14 });
    if (S.copyMsg && S.now < S.copyMsg.until) { rr(c, 50, 530, 260, 34, 12); c.fillStyle = P.ink; c.fill(); fitTxt(S.copyMsg.text, 180, 547, 14, P.cream, 250); }
  }

  function frame(S) {
    var now = S.now;
    S.buttons = [];
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = P.beltEdge; c.fillRect(0, 0, cssW, cssH);
    c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    var sh = S.shakeXY || [0, 0];
    c.save(); c.translate(sh[0], sh[1]);
    bg();
    if (S.screen === 'play' && S.st) {
      drawPlay(S, now);
      var fa = G.feel ? G.feel.flashAlpha(0.35) : 0;
      if (fa > 0) { c.fillStyle = 'rgba(255,255,255,' + fa.toFixed(3) + ')'; c.fillRect(0, 0, C.W, C.H); }
      if (S.result) drawResult(S, now);
      else if (S.menu) drawMenu(S);
    } else if (S.screen === 'select') drawSelect(S);
    else if (S.screen === 'dex') drawDex(S);
    else drawTitle(S, now);
    if (S.confirm) drawConfirm(S);   // (v0.2) 어느 화면에서든 (스테이지 고르기 확인 창)
    if (S.dailyCard) drawDailyCard(S);
    c.restore();
  }

  G.render = {
    init: function (cv) { canvas = cv; c = cv.getContext('2d'); resize(); window.addEventListener('resize', resize); },
    resize: resize, frame: frame, toLogical: toLogical, toScreen: toScreen, layout: layout, cellXY: cellXY, ringXY: ringXY, slotRect: slotRect, colRect: colRect,
    marble: marble, ctx: function () { return c; }
  };
})();

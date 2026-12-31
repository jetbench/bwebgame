/* 그리기 전부 (밤의 종이공예). 버튼은 그릴 때 S.buttons 에 등록하고 main.js 가 눌림을 확인한다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette, K = G.core, N = C.size, CELL = C.cell;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var canvas, c, dpr = 1, scale = 1, offX = 0, offY = 0, cssW = 0, cssH = 0;
  var COLORS = [null, [P.fire, P.fireDark], [P.shield, P.shieldDark], [P.leaf, P.leafDark], [P.junk, P.junkDark]];
  var stars = [];
  for (var i = 0; i < 40; i++) stars.push({ x: (i * 97) % 360, y: (i * 53) % 640, r: 0.6 + (i % 3) * 0.5, p: i * 0.7 });

  function init(cv) { canvas = cv; c = cv.getContext('2d'); resize(); }
  function resize() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cssW = window.innerWidth; cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    scale = Math.min(cssW / C.W, cssH / C.H);
    offX = (cssW - C.W * scale) / 2; offY = (cssH - C.H * scale) / 2;
  }
  function toLogical(x, y) { return [(x - offX) / scale, (y - offY) / scale]; }

  function rr(x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  /** 종이 조각: 아래로 그림자 한 겹 + 잉크 외곽선 */
  function paper(x, y, w, h, r, fill, line) {
    rr(x + 2, y + 3, w, h, r); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    rr(x, y, w, h, r); c.fillStyle = fill; c.fill();
    if (line !== false) { c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke(); }
  }
  function text(s, x, y, size, color, align, weight, stroke) {
    c.font = (weight || 800) + ' ' + size + 'px ' + FONT;
    c.textAlign = align || 'center'; c.textBaseline = 'middle';
    if (stroke) { c.lineWidth = stroke; c.strokeStyle = P.ink; c.lineJoin = 'round'; c.strokeText(s, x, y); }
    c.fillStyle = color; c.fillText(s, x, y);
  }
  function homeBtn(S, id, x, y, label, w) {
    var r = G.home.draw(c, x, y, label, w);
    S.buttons.push({ id: id, x: r.x, y: r.y, w: r.w, h: r.h });
  }
  function button(S, id, x, y, w, h, label, opt) {
    opt = opt || {};
    var down = S.press === id;
    var dy = down ? 2 : 0;
    paper(x, y + dy, w, h, opt.r || 12, opt.fill || P.lantern);
    if (opt.icon) opt.icon(x + w / 2, y + h / 2 + dy);
    else text(label, x + w / 2, y + h / 2 + dy + 1, opt.size || 18, opt.color || P.ink, 'center', 900);
    if (!opt.disabled) S.buttons.push({ id: id, x: x, y: y, w: w, h: h });
    else { rr(x, y + dy, w, h, opt.r || 12); c.fillStyle = 'rgba(20,26,51,.5)'; c.fill(); }
  }

  // ───── 아이콘 (그림으로 정보 전달: 색맹·무음에서도) ─────
  function iconFire(x, y, s, col) {
    c.beginPath(); c.moveTo(x, y - s); c.bezierCurveTo(x + s * 0.9, y - s * 0.2, x + s * 0.8, y + s * 0.8, x, y + s * 0.8);
    c.bezierCurveTo(x - s * 0.8, y + s * 0.8, x - s * 0.9, y - s * 0.1, x - s * 0.3, y - s * 0.4);
    c.quadraticCurveTo(x - s * 0.1, y - s * 0.1, x, y - s); c.closePath(); c.fillStyle = col || 'rgba(255,240,200,.9)'; c.fill();
  }
  function iconShield(x, y, s, col) {
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * 0.85, y - s * 0.6); c.quadraticCurveTo(x + s * 0.8, y + s * 0.5, x, y + s);
    c.quadraticCurveTo(x - s * 0.8, y + s * 0.5, x - s * 0.85, y - s * 0.6); c.closePath(); c.fillStyle = col || 'rgba(230,240,255,.9)'; c.fill();
  }
  function iconLeaf(x, y, s, col) {
    c.beginPath(); c.moveTo(x - s * 0.8, y + s * 0.8); c.quadraticCurveTo(x - s * 0.9, y - s * 0.9, x + s * 0.9, y - s * 0.9);
    c.quadraticCurveTo(x + s * 0.8, y + s * 0.8, x - s * 0.8, y + s * 0.8); c.closePath(); c.fillStyle = col || 'rgba(235,255,225,.9)'; c.fill();
    c.beginPath(); c.moveTo(x - s * 0.8, y + s * 0.8); c.lineTo(x + s * 0.2, y - s * 0.2); c.lineWidth = s * 0.18; c.strokeStyle = 'rgba(0,60,20,.45)'; c.stroke();
  }
  function iconSword(x, y, s, col) {
    c.save(); c.translate(x, y); c.rotate(-Math.PI / 4);
    c.fillStyle = col || P.paper; c.fillRect(-s * 0.15, -s, s * 0.3, s * 1.4);
    c.fillRect(-s * 0.5, s * 0.35, s, s * 0.22); c.fillRect(-s * 0.12, s * 0.5, s * 0.24, s * 0.5);
    c.restore();
  }
  function iconJunk(x, y, s) {
    c.strokeStyle = 'rgba(16,21,28,.55)'; c.lineWidth = s * 0.25; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - s * 0.6, y - s * 0.6); c.lineTo(x + s * 0.6, y + s * 0.6); c.moveTo(x + s * 0.6, y - s * 0.6); c.lineTo(x - s * 0.6, y + s * 0.6); c.stroke();
  }
  function iconStar(x, y, s, col) {
    c.beginPath();
    for (var k = 0; k < 10; k++) { var a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? s * 0.45 : s; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = col || P.lantern; c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
  }
  function iconCharm(id, x, y, s) {
    if (id === 'fire') iconFire(x, y, s, P.fire);
    else if (id === 'wall') { iconShield(x - s * 0.25, y, s * 0.8, P.shieldDark); iconShield(x + s * 0.2, y, s * 0.8, P.shield); }
    else if (id === 'sprout') iconLeaf(x, y, s, P.leaf);
    else if (id === 'broom') { c.fillStyle = P.junk; c.fillRect(x - s * 0.7, y - s * 0.7, s * 1.4, s * 1.4); iconJunk(x, y, s * 0.6); c.fillStyle = P.lantern; c.fillRect(x + s * 0.2, y - s, s * 0.25, s * 2); }
    else if (id === 'lantern') { c.fillStyle = P.lantern; rr(x - s * 0.55, y - s * 0.7, s * 1.1, s * 1.5, s * 0.3); c.fill(); c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(x, y + s * 0.05, s * 0.3, 0, 7); c.fill(); }
    else if (id === 'thorn') { iconShield(x, y, s, P.shield); c.fillStyle = P.danger; for (var k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * s * 0.45 - s * 0.15, y - s * 0.7); c.lineTo(x + k * s * 0.45, y - s * 1.2); c.lineTo(x + k * s * 0.45 + s * 0.15, y - s * 0.7); c.fill(); } }
  }

  function drawCell(x, y, s, col, alpha) {
    if (alpha !== undefined) c.globalAlpha = alpha;
    var pal = COLORS[col];
    var r = s * 0.2;
    rr(x + 1, y + 2, s - 2, s - 2, r); c.fillStyle = pal[1]; c.fill();
    rr(x + 1, y + 1, s - 2, s - 4, r); c.fillStyle = pal[0]; c.fill();
    c.lineWidth = Math.max(1, s * 0.05); c.strokeStyle = P.ink; rr(x + 1, y + 1, s - 2, s - 2, r); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.28)'; rr(x + s * 0.18, y + s * 0.12, s * 0.64, s * 0.1, s * 0.05); c.fill();
    var ix = x + s / 2, iy = y + s / 2, is = s * 0.24;
    if (col === 1) iconFire(ix, iy, is);
    else if (col === 2) iconShield(ix, iy, is);
    else if (col === 3) iconLeaf(ix, iy, is);
    else if (col === 4) iconJunk(ix, iy, is);
    c.globalAlpha = 1;
  }
  function drawPiece(piece, cx, cy, s, alpha) {
    var sh = K.SHAPES[piece.s];
    var x0 = cx - sh.wd * s / 2, y0 = cy - sh.ht * s / 2;
    for (var k = 0; k < sh.c.length; k++) drawCell(x0 + sh.c[k][0] * s, y0 + sh.c[k][1] * s, s, piece.c, alpha);
  }

  // ───── 캐릭터·몬스터 ─────
  var MCOL = { bat: ['#9a83e0', '#6b55b5'], ink: ['#4a5bb0', '#2d3a80'], crab: ['#ef7f63', '#b8523d'], knight: ['#b9c3d6', '#7c879e'], dragon: ['#c9455d', '#8a2338'] };
  function eyes(x, y, gap, r, angry) {
    for (var e = -1; e <= 1; e += 2) {
      c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x + e * gap, y, r, 0, 7); c.fill();
      c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
      c.fillStyle = P.ink; c.beginPath(); c.arc(x + e * (gap - 1), y + 1, r * 0.5, 0, 7); c.fill();
    }
    if (angry) { c.lineWidth = 3; c.beginPath(); c.moveTo(x - gap - r, y - r - 3); c.lineTo(x - gap + r, y - r + 2); c.moveTo(x + gap + r, y - r - 3); c.lineTo(x + gap - r, y - r + 2); c.stroke(); }
  }
  function blob(fn, fill, dark) {
    c.save(); c.translate(3, 4); fn(); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill(); c.restore();
    fn(); c.fillStyle = fill; c.fill(); c.lineWidth = 2.5; c.strokeStyle = P.ink; c.stroke();
  }
  function drawMonster(id, x, y, t, hit, boss) {
    var col = MCOL[id] || MCOL.bat, bob = Math.sin(t * 2.2) * 3;
    c.save(); c.translate(x, y + bob);
    if (hit > 0) c.translate(Math.sin(hit * 60) * 4, 0);
    if (id === 'bat') {
      var fl = Math.sin(t * 8) * 0.25;
      for (var sd = -1; sd <= 1; sd += 2) {
        c.save(); c.scale(sd, 1); c.rotate(fl);
        blob(function () { c.beginPath(); c.moveTo(14, -6); c.lineTo(58, -22); c.lineTo(52, 0); c.lineTo(42, -4); c.lineTo(38, 12); c.lineTo(28, 4); c.lineTo(18, 14); c.closePath(); }, col[1]);
        c.restore();
      }
      blob(function () { c.beginPath(); c.moveTo(-14, -26); c.lineTo(-8, -18); c.lineTo(8, -18); c.lineTo(14, -26); c.lineTo(22, 2); c.quadraticCurveTo(0, 30, -22, 2); c.closePath(); }, col[0]);
      eyes(0, -4, 8, 6, false);
    } else if (id === 'ink') {
      blob(function () {
        c.beginPath();
        for (var k = 0; k <= 24; k++) { var a = k / 24 * Math.PI * 2, r = 34 + Math.sin(a * 5 + t * 3) * 3 + (Math.sin(a) > 0.6 ? 6 : 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.85); }
        c.closePath();
      }, col[0]);
      c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(-12, -14, 8, 5, -0.5, 0, 7); c.fill();
      eyes(0, -2, 11, 7, true);
    } else if (id === 'crab') {
      var snip = Math.abs(Math.sin(t * 3)) * 0.4;
      for (var sd2 = -1; sd2 <= 1; sd2 += 2) {
        c.save(); c.translate(sd2 * 40, -18); c.scale(sd2, 1);
        blob(function () { c.beginPath(); c.moveTo(0, 0); c.lineTo(22, -20 - snip * 20); c.lineTo(10, 2); c.closePath(); }, P.paper);
        blob(function () { c.beginPath(); c.moveTo(0, 0); c.lineTo(24, 0 + snip * 14); c.lineTo(8, 8); c.closePath(); }, P.paper);
        c.restore();
      }
      blob(function () { c.beginPath(); c.ellipse(0, 4, 40, 26, 0, 0, 7); }, col[0]);
      eyes(0, -2, 12, 6, true);
    } else if (id === 'knight') {
      blob(function () { rr(-30, -10, 60, 50, 12); }, col[0]);
      blob(function () { c.beginPath(); c.ellipse(0, -10, 36, 22, 0, Math.PI, 0); c.closePath(); }, P.lantern);
      blob(function () { c.beginPath(); c.moveTo(-5, -32); c.lineTo(0, -58); c.lineTo(5, -32); c.closePath(); }, '#e6e9f2');
      c.fillStyle = P.ink; c.fillRect(-22, 4, 44, 8);
      c.fillStyle = P.danger; c.fillRect(-14, 6, 8, 4); c.fillRect(6, 6, 8, 4);
    } else {
      // 구김 종이용 (보스): 지그재그 구김 가시
      var breath = Math.sin(t * 1.5) * 2;
      blob(function () {
        c.beginPath(); c.moveTo(-58, 30);
        for (var k = 0; k <= 8; k++) { var px = -58 + k * 14.5; c.lineTo(px, (k % 2 ? -34 : -18) - breath - (k > 4 ? 8 : 0)); }
        c.lineTo(58, 30); c.quadraticCurveTo(0, 50, -58, 30); c.closePath();
      }, col[0]);
      blob(function () { c.beginPath(); c.moveTo(26, -30); c.lineTo(60, -56); c.lineTo(70, -30); c.lineTo(50, -12); c.closePath(); }, col[1]);
      c.fillStyle = P.lantern; c.beginPath(); c.arc(58, -36, 5, 0, 7); c.fill();
      c.fillStyle = P.ink; c.beginPath(); c.arc(59, -36, 2, 0, 7); c.fill();
      eyes(-6, 4, 16, 8, true);
      c.strokeStyle = 'rgba(16,21,28,.4)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-40, 10); c.lineTo(-26, 22); c.lineTo(-30, 30); c.moveTo(24, 12); c.lineTo(34, 24); c.stroke();
    }
    c.restore();
  }

  function bar(x, y, w, h, v, max, col, shown) {
    paper(x, y, w, h, h / 2, '#0e1328');
    var f = Math.max(0, Math.min(1, shown / max)), f2 = Math.max(0, Math.min(1, v / max));
    if (f > f2) { rr(x + 2, y + 2, (w - 4) * f, h - 4, (h - 4) / 2); c.fillStyle = '#fff6e5'; c.fill(); }
    if (f2 > 0) { rr(x + 2, y + 2, Math.max(h - 4, (w - 4) * Math.min(f, f2)), h - 4, (h - 4) / 2); c.fillStyle = col; c.fill(); }
  }

  // ───── 화면 ─────
  function background(t) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = P.night; c.fillRect(0, 0, cssW, cssH);
    c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    var g = c.createLinearGradient(0, 0, 0, C.H); g.addColorStop(0, '#141A33'); g.addColorStop(1, '#1a2248');
    c.fillStyle = g; c.fillRect(-offX / scale, -offY / scale, cssW / scale, cssH / scale);
    for (var k = 0; k < stars.length; k++) {
      var s = stars[k]; c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.3 + s.p);
      c.fillStyle = P.paper; c.fillRect(s.x, s.y, s.r * 2, s.r * 2);
    }
    c.globalAlpha = 1;
  }

  function hud(S, inGame) {
    var best = S.best >= 6 ? '정복!' : S.best ? S.best + '층' : '없음';
    // 회의 #14: 집 버튼 40×32 → 44×44 (shared/home.svg). 처음 화면은 왼쪽 위 「게임랜드」 라벨, 판 중엔 아이콘(두 번 눌러 처음 화면 — 기존 동작)
    homeBtn(S, inGame ? 'menu' : 'hub', 12, 12, inGame ? '' : '게임랜드', 106);
    if (inGame && S.run) {
      var def = K.monsterDef(S.run);
      text(S.run.floor + '층 / 5', 112, 18, 15, P.paper, 'center', 900);
      text(def.boss ? '보스 · ' + def.name : def.mid ? '중간 보스 · ' + def.name : def.name, 112, 34, 11, def.boss ? P.danger : '#aab4dd', 'center', 700);
    } else text('최고 ' + best, 122, 34, 11, '#aab4dd', 'left', 800);
    // 별사탕
    paper(176, 11, 74, 26, 13, '#0e1328');
    iconStar(192, 24, 9); text(String(S.coins), 238, 25, 15, P.lantern, 'right', 900);
    button(S, 'mute', 266, 8, 40, 32, '', { fill: P.paper, icon: function (x, y) {
      c.fillStyle = P.ink; c.beginPath(); c.moveTo(x - 10, y - 4); c.lineTo(x - 5, y - 4); c.lineTo(x + 2, y - 10); c.lineTo(x + 2, y + 10); c.lineTo(x - 5, y + 4); c.lineTo(x - 10, y + 4); c.closePath(); c.fill();
      c.lineWidth = 2.5; c.strokeStyle = G.audio.isMuted() ? P.danger : P.ink; c.beginPath();
      if (G.audio.isMuted()) { c.moveTo(x + 5, y - 5); c.lineTo(x + 12, y + 5); c.moveTo(x + 12, y - 5); c.lineTo(x + 5, y + 5); } else { c.arc(x + 3, y, 6, -0.8, 0.8); c.moveTo(x + 7, y - 9); c.arc(x + 3, y, 10, -0.9, 0.9); }
      c.stroke();
    } });
    button(S, 'settings', 312, 8, 40, 32, '', { fill: P.paper, icon: function (x, y) {
      c.fillStyle = P.ink; for (var k = 0; k < 8; k++) { c.save(); c.translate(x, y); c.rotate(k * Math.PI / 4); c.fillRect(-2.5, -11, 5, 6); c.restore(); }
      c.beginPath(); c.arc(x, y, 7.5, 0, 7); c.fill(); c.fillStyle = P.paper; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
    } });
  }

  /** 예고 말풍선 (v0.2: 높이 28→40, 숫자 굵게 20px, 공격 직전엔 #FF5A6E 테두리. 깜빡임은 흔들림 켬일 때만) */
  function intentBubble(S, it, x, y, ti) {
    var w = 104, h = 40;
    var danger = it.k === 'atk' && it.t <= 1;
    var pulse = danger && G.settings.shake === 'on' ? 0.5 + 0.5 * Math.sin(S.time * 10) : 1;
    paper(x - w / 2, y, w, h, 10, danger ? (pulse > 0.5 ? '#ffd0d4' : '#ffb3ba') : P.paper);
    if (danger) { rr(x - w / 2, y, w, h, 10); c.lineWidth = 3; c.strokeStyle = C.warnLine; c.stroke(); }
    // 꼬리
    c.fillStyle = danger ? C.warnLine : P.paper; c.beginPath(); c.moveTo(x - 6, y + h - 1); c.lineTo(x, y + h + 7); c.lineTo(x + 6, y + h - 1); c.fill();
    var ix = x - w / 2 + 16, iy = y + h / 2;
    if (it.k === 'atk') iconSword(ix, iy, 11, P.ink);
    else if (it.k === 'junk') { c.fillStyle = P.junk; rr(ix - 9, iy - 9, 18, 18, 4); c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke(); iconJunk(ix, iy, 5); }
    else iconShield(ix, iy, 10, P.shieldDark);
    var label = it.k === 'atk' ? '공격' : it.k === 'junk' ? '방해' : '막기';
    text(label, ix + 13, iy - 8, 12, P.ink, 'left', 800);
    text(String(it.v), ix + 46, iy - 8, 20, it.k === 'atk' ? '#c8102e' : P.ink, 'left', 900);
    text(it.t <= 1 ? '다음 턴!' : it.t + '턴 뒤', ix + 13, iy + 11, 11, danger ? '#8a0f1f' : '#4a5262', 'left', 900);
  }

  // ───── 줄 색 범례 칩 (v0.2): SVG 24 격자 아이콘(Path2D) + 크림 외곽선 2px, 지울 때 0.25초 1→1.18→1 ─────
  var LEG_ICONS = {
    atk: 'M19 3h2v2L10.5 15.5l-2-2z M5.5 12.5l6 6-1.5 1.5-2-2-2.5 2.5-1.5-1.5 2.5-2.5-2-2z',   // 검
    def: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',                                                 // 방패
    heal: 'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z'                 // 하트
  };
  var legPaths = {};
  function legPath(k) { if (!(k in legPaths)) { try { legPaths[k] = typeof Path2D !== 'undefined' ? new Path2D(LEG_ICONS[k]) : null; } catch (e) { legPaths[k] = null; } } return legPaths[k]; }
  function legendChips(S) {
    var L = C.legend, items = [['atk', '공격', 1], ['def', '방어', 2], ['heal', '회복', 3]];
    for (var k = 0; k < 3; k++) {
      var it = items[k], x = 172 + k * 60, y = 200, w = 56, h = 22;
      var a = S.anim.legend[it[2]] || 0, u = a > 0 ? 1 - a / L.popSec : 0, sc = a > 0 ? 1 + 0.18 * Math.sin(u * Math.PI) : 1;
      c.save(); c.translate(x + w / 2, y + h / 2); c.scale(sc, sc); c.translate(-w / 2, -h / 2);
      rr(0, 0, w, h, 11); c.fillStyle = L[it[0]]; c.fill(); c.lineWidth = 2; c.strokeStyle = L.line; c.stroke();
      var p = legPath(it[0]);
      if (p) { c.save(); c.translate(5, 3); c.scale(16 / 24, 16 / 24); c.fillStyle = P.ink; c.fill(p); c.restore(); }
      text(it[1], 37, h / 2 + 1, 11, P.ink, 'center', 900);
      c.restore();
    }
  }

  // ───── 첫 판 3수 튜토리얼 (v0.2) ─────
  function hand(x, y) {
    c.save(); c.translate(x, y);
    c.fillStyle = P.paper; c.strokeStyle = P.ink; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(5, -14); c.quadraticCurveTo(9, -18, 11, -12); c.lineTo(9, -2); c.lineTo(20, 0); c.quadraticCurveTo(26, 4, 22, 14); c.lineTo(8, 20); c.quadraticCurveTo(0, 18, 0, 0); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  function tutorial(S) {
    var T = S.tut, TU = C.tutorial; if (!T) return;
    var st = !T.end ? TU.steps[T.step] : null, calm = G.settings.shake !== 'on', bx = C.boardX, by = C.boardY;
    if (st) {
      var sh = K.SHAPES[st.s];
      // 놓을 칸: #FFB547 점선, 숨쉬기 (흔들림 끔이면 멈춤)
      var al = calm ? 1 : 0.55 + 0.45 * Math.sin(T.t * Math.PI * 2 / 1.2);
      c.save(); c.globalAlpha = al; c.setLineDash([6, 4]); c.lineWidth = 3; c.strokeStyle = C.hintColor;
      for (var m = 0; m < sh.c.length; m++) { rr(bx + (st.x + sh.c[m][0]) * CELL + 3, by + (st.y + sh.c[m][1]) * CELL + 3, CELL - 6, CELL - 6, 8); c.stroke(); }
      c.restore(); c.setLineDash([]);
      // 손가락 고스트: 조각 칸 → 놓을 칸 0.4초, 잠깐 멈췄다가 다시
      if (!S.drag) {
        var u = T.t % 1.4;
        if (u < 1.0) {
          var e = Math.min(1, u / TU.fingerSec); e = e * e * (3 - 2 * e);
          var x0 = 66, y0 = C.trayY + C.trayH / 2, x1 = bx + (st.x + sh.wd / 2) * CELL, y1 = by + (st.y + sh.ht / 2) * CELL;
          var x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
          c.globalAlpha = 0.55; drawPiece({ s: st.s, c: st.c }, x, y, 20 + (CELL - 20) * e, 0.6); c.globalAlpha = 1;
          hand(x + 8, y + 14);
        }
      }
    }
    // 빛 궤적: 지운 줄 → 몬스터 0.35초
    var tr = T.trail;
    if (tr) {
      var p = Math.min(1, tr.t / TU.trailSec), fade = tr.t > TU.trailSec ? Math.max(0, 1 - (tr.t - TU.trailSec) / 0.5) : 1;
      var hx = tr.x0 + (tr.x1 - tr.x0) * p, hy = tr.y0 + (tr.y1 - tr.y0) * p;
      c.save(); c.globalAlpha = fade; c.lineCap = 'round';
      c.lineWidth = 10; c.strokeStyle = 'rgba(255,181,71,.35)'; c.beginPath(); c.moveTo(tr.x0, tr.y0); c.lineTo(hx, hy); c.stroke();
      c.lineWidth = 4; c.strokeStyle = '#fff2c4'; c.beginPath(); c.moveTo(tr.x0, tr.y0); c.lineTo(hx, hy); c.stroke();
      c.beginPath(); c.arc(hx, hy, 7, 0, 7); c.fillStyle = C.hintColor; c.fill();
      c.restore();
    }
    // 안내 한 줄 + 건너뛰기
    paper(16, 232, 248, 44, 12, P.paper);
    text(st ? (T.step + 1) + '/3 · ' + st.text : TU.done, 140, 255, 16, P.ink, 'center', 900);
    if (T.bad > 0) text('점선 칸에 놓아요', 140, 290, 14, C.warnLine, 'center', 900, 3);
    if (!T.end) button(S, 'tutSkip', 270, 232, 76, 44, '건너뛰기', { fill: '#c7cbe0', size: 13 });
  }

  function battle(S) {
    var run = S.run, A = S.anim, t = S.time;
    var def = K.monsterDef(run);
    // 무대 (종이 언덕)
    paper(10, 48, 340, 150, 18, '#1f2a55');
    c.save(); rr(10, 48, 340, 150, 18); c.clip();
    c.fillStyle = P.shade; c.beginPath(); c.moveTo(10, 170); c.quadraticCurveTo(90, 140, 180, 168); c.quadraticCurveTo(270, 190, 350, 160); c.lineTo(350, 200); c.lineTo(10, 200); c.fill();
    c.fillStyle = 'rgba(255,181,71,.18)'; c.beginPath(); c.arc(312, 72, 14, 0, 7); c.fill();
    c.restore();
    // 버기
    var hop = A.buggiHop > 0 ? -Math.sin((1 - A.buggiHop / 0.3) * Math.PI) * 8 : 0;
    var hurtX = A.buggiHurt > 0 ? Math.sin(A.buggiHurt * 50) * 3 : 0;
    G.sprites.draw(c, 'buggi', 62 + hurtX, 172 + hop, A.buggiHurt > 0 ? -0.12 : Math.sin(t * 2) * 0.03);
    if (S.view.shield > 0.5) { // 방패 소품 (버기 앞에 떠 있는 종이 방패)
      c.save(); c.globalAlpha = 0.9; c.translate(104, 136 + Math.sin(t * 3) * 2); iconShield(0, 0, 15, P.shield); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke(); c.restore();
      text(String(Math.round(S.view.shield)), 104, 137, 12, '#fff', 'center', 900, 3);
    }
    // 노란 버기 (3층: 철장 속 / 구출 뒤: 버기 옆)
    if (run.floor === 3 && run.skill === 0) {
      var cx = 168, cy = 152;
      G.sprites.drawAtHead(c, 'ybuggi', cx, cy - 12, 0, 1, 0.55);
      c.strokeStyle = '#c7cbe0'; c.lineWidth = 2.5;
      c.beginPath(); for (var k = 0; k < 5; k++) { c.moveTo(cx - 18 + k * 9, cy - 34); c.lineTo(cx - 18 + k * 9, cy + 22); } c.stroke();
      c.beginPath(); c.moveTo(cx - 22, cy - 34); c.lineTo(cx + 22, cy - 34); c.moveTo(cx - 22, cy + 22); c.lineTo(cx + 22, cy + 22); c.lineWidth = 4; c.stroke();
      text('구해 줘!', cx, cy - 44, 11, P.lantern, 'center', 900, 3);
    } else if (run.skill >= 1) {
      G.sprites.draw(c, 'ybuggi', 128, 176, Math.sin(t * 2.4) * 0.05, run.skill === 2 ? 0.55 : 1, 0.62);
    }
    // 몬스터
    var mx = def.boss ? 262 : 268, my = def.boss ? 128 : 124;
    var lunge = A.monAtk > 0 ? -Math.sin((1 - A.monAtk / 0.35) * Math.PI) * 30 : 0;
    if (A.monDie > 0) { c.globalAlpha = Math.max(0, A.monDie / 0.8); my += (1 - A.monDie / 0.8) * 30; }
    if (!(A.monDie <= 0 && S.monDead)) drawMonster(run.monster.id, mx + lunge, my, t, A.monHit, def.boss);
    c.globalAlpha = 1;
    if (run.monster.block > 0 && !S.monDead) {
      c.save(); c.translate(mx - 48, my + 22); iconShield(0, 0, 13, P.shieldDark); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke(); c.restore();
      text(String(run.monster.block), mx - 48, my + 23, 11, '#fff', 'center', 900, 3);
    }
    // 바
    bar(18, 180, 136, 12, run.hp, run.maxHp, run.hp <= run.maxHp * 0.35 ? P.danger : P.buggi, S.view.hp);
    text(Math.ceil(S.view.hp) + ' / ' + run.maxHp, 86, 187, 10, '#fff', 'center', 900, 3);
    bar(206, 180, 136, 12, run.monster.hp, run.monster.maxHp, P.danger, S.view.mon);
    text(Math.ceil(S.view.mon) + ' / ' + run.monster.maxHp, 274, 187, 10, '#fff', 'center', 900, 3);
    // 예고 (늘 보임)
    if (!S.monDead) {
      var tr = run.monster.tracks;
      if (tr.length === 1) intentBubble(S, K.intentOf(run, 0), 262, 52, 0);
      else { intentBubble(S, K.intentOf(run, 0), 196, 52, 0); intentBubble(S, K.intentOf(run, 1), 298, 52, 1); }
    }
    // 콤보
    if (run.combo >= 2) text('콤보 ' + run.combo, 18 + 4, 60, 14, P.lantern, 'left', 900, 3);
  }

  /** (v0.3.1) 부적 카드 오른쪽 위: 짝인 줄 색 작은 블록 + 글 (빨강 줄·파랑 줄·회색·모든 줄) */
  var PAIR = { fire: [[1], '빨강 줄'], shield: [[2], '파랑 줄'], junk: [[4], '회색'], any: [[1, 2, 3], '모든 줄'] };
  function pairTag(pair, rx, cy) {
    var pr = PAIR[pair]; if (!pr) return;
    var cols = pr[0], n = cols.length, w = n * 9 - 2;
    text(pr[1], rx - w - 4, cy, 10, '#4a5262', 'right', 800);
    for (var i = 0; i < n; i++) {
      var x = rx - w + i * 9, pal = COLORS[cols[i]];
      c.fillStyle = pal[0]; c.fillRect(x, cy - 4, 7, 7); c.lineWidth = 1; c.strokeStyle = pal[1]; c.strokeRect(x + 0.5, cy - 3.5, 6, 6);
    }
  }
  function charmsRow(S) {
    var run = S.run;
    for (var k = 0; k < run.slots; k++) {
      var x = 12 + k * 40, y = 200;
      var id = run.charms[k];
      paper(x, y, 34, 22, 7, id ? P.paper : 'rgba(43,58,107,.6)', !!id);
      if (id) iconCharm(id, x + 17, y + 11, 7);
      if (id) S.buttons.push({ id: 'charm:' + id, x: x, y: y, w: 34, h: 22 });
    }
    if (run.skill === 1) {
      var bx = 196, by = 198, bw = 152, bh = 26;
      var glow = 0.5 + 0.5 * Math.sin(S.time * 4);
      c.globalAlpha = 0.3 * glow; rr(bx - 3, by - 3, bw + 6, bh + 6, 14); c.fillStyle = P.yellow; c.fill(); c.globalAlpha = 1;
      button(S, 'skill', bx, by, bw, bh, '노란 버기 도움! (1회)', { fill: P.yellow, size: 13, r: 13 });
    } else legendChips(S);
  }

  function board(S) {
    var run = S.run, A = S.anim, bx = C.boardX, by = C.boardY;
    paper(bx - 6, by - 6, N * CELL + 12, N * CELL + 12, 14, P.boardBg);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      rr(bx + x * CELL + 3, by + y * CELL + 3, CELL - 6, CELL - 6, 7); c.fillStyle = (x + y) % 2 ? '#222c55' : '#25305c'; c.fill();
    }
    // 미리보기: 놓일 자리 + 지워질 줄
    var d = S.drag, hl = null;
    if (d && d.ok) {
      hl = d.lines;
      c.fillStyle = 'rgba(255,181,71,.16)';
      hl.rows.forEach(function (r) { rr(bx, by + r * CELL, N * CELL, CELL, 6); c.fill(); });
      hl.cols.forEach(function (q) { rr(bx + q * CELL, by, CELL, N * CELL, 6); c.fill(); });
    }
    for (var i = 0; i < N * N; i++) {
      var v = run.board[i]; if (!v) continue;
      var cx = i % N, cy = (i / N) | 0;
      var ja = A.junk[i];
      if (ja !== undefined) {
        if (ja < 0) continue;
        var u = Math.min(1, ja / 0.35);
        drawCell(bx + cx * CELL, by + cy * CELL - (1 - u * u) * 220, CELL, v, Math.min(1, u * 2));
        continue;
      }
      var pa = A.place[i], s = CELL;
      if (pa !== undefined) { var k = pa / 0.16; s = CELL * (1 + Math.sin(k * Math.PI) * 0.12); }
      var inLine = hl && (hl.rows.indexOf(cy) >= 0 || hl.cols.indexOf(cx) >= 0);
      drawCell(bx + cx * CELL + (CELL - s) / 2, by + cy * CELL + (CELL - s) / 2, s, v);
      if (inLine) { rr(bx + cx * CELL + 1, by + cy * CELL + 1, CELL - 2, CELL - 2, 8); c.fillStyle = 'rgba(255,246,229,' + (0.25 + 0.15 * Math.sin(S.time * 12)) + ')'; c.fill(); }
    }
    // 지워지는 칸
    for (var j = 0; j < A.clear.length; j++) {
      var q = A.clear[j]; if (q.t < 0) continue;
      var f = q.t / 0.32, ss = CELL * (1 - f * 0.6);
      var qx = q.i % N, qy = (q.i / N) | 0;
      drawCell(bx + qx * CELL + (CELL - ss) / 2, by + qy * CELL + (CELL - ss) / 2, ss, q.c, 1 - f);
      c.globalAlpha = Math.max(0, 0.8 - f); rr(bx + qx * CELL + (CELL - ss) / 2, by + qy * CELL + (CELL - ss) / 2, ss, ss, 6); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1;
    }
    if (d && d.ok) {
      var sh = K.SHAPES[run.tray[d.ti].s];
      for (var m = 0; m < sh.c.length; m++) {
        var gx = d.gx + sh.c[m][0], gy = d.gy + sh.c[m][1];
        rr(bx + gx * CELL + 2, by + gy * CELL + 2, CELL - 4, CELL - 4, 8);
        c.fillStyle = 'rgba(255,246,229,.22)'; c.fill(); c.lineWidth = 2; c.setLineDash([5, 4]); c.strokeStyle = P.paper; c.stroke(); c.setLineDash([]);
      }
    }
  }

  function tray(S) {
    var run = S.run, y = C.trayY;
    paper(10, y, 340, C.trayH - 2, 16, '#1f2a55');
    for (var k = 0; k < 3; k++) {
      var p = run.tray[k]; if (!p) continue;
      if (S.drag && S.drag.ti === k) continue;
      var cx = 66 + k * 114, cy = y + C.trayH / 2;
      var fit = K.anyFit(run.board, p.s);
      var sh = K.SHAPES[p.s], s = Math.min(20, 64 / Math.max(sh.wd, sh.ht));
      drawPiece(p, cx, cy, s, fit ? 1 : 0.3);
      if (S.anim.trayIn > 0) { /* 새 조각 등장 */ }
    }
    if (S.drag) {
      var d = S.drag, pc = run.tray[d.ti];
      if (pc) {
        var grow = Math.min(1, d.age / 0.08), ps = 20 + (CELL - 20) * grow;
        drawPiece(pc, d.cx, d.cy, ps, d.ok ? 1 : 0.85);
      }
    }
  }

  function hint(S) {
    // 처음 한 번: 손 모양이 첫 조각을 빈자리로 끌어 보여 줌 (설명 글 없이)
    var u = (S.time % 1.8) / 1.4; if (u > 1) u = 1;
    var e = u * u * (3 - 2 * u);
    var x0 = 66, y0 = C.trayY + 40, x1 = C.boardX + 4 * CELL, y1 = C.boardY + 7.5 * CELL;
    var x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
    c.globalAlpha = 0.5; drawPiece({ s: 1, c: 1 }, x, y, CELL * (0.5 + 0.5 * e), 0.6); c.globalAlpha = 1;
    c.save(); c.translate(x + 10, y + 18);
    c.fillStyle = P.paper; c.strokeStyle = P.ink; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(5, -14); c.quadraticCurveTo(9, -18, 11, -12); c.lineTo(9, -2); c.lineTo(20, 0); c.quadraticCurveTo(26, 4, 22, 14); c.lineTo(8, 20); c.quadraticCurveTo(0, 18, 0, 0); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  function overlayBg() { c.fillStyle = 'rgba(10,13,30,.72)'; c.fillRect(-offX / scale, -offY / scale, cssW / scale, cssH / scale); }

  /** 다음 층 몬스터 이름 + 방해 블록 수 (예: 「다음 압정 기사 · 회색 4칸」). 방해 블록이 없으면 가장 센 공격 */
  function nextPreview(run) {
    var m = K.MONSTERS[run.floor];   // floor 는 1부터 → 다음 층 = MONSTERS[floor]
    if (!m) return null;
    var junk = [], atk = 0;
    m.tracks.forEach(function (tr) { tr.forEach(function (it) { if (it.k === 'junk' && junk.indexOf(it.v) < 0) junk.push(it.v); if (it.k === 'atk') atk = Math.max(atk, it.v); }); });
    var s = '다음 ' + m.name + ' · ' + (junk.length ? '회색 ' + junk.join('·') + '칸' : '공격 ' + atk);
    c.font = '900 12px ' + FONT; return { s: s, w: c.measureText(s).width };
  }

  function rewardScreen(S) {
    var run = S.run;
    overlayBg();
    paper(16, 92, 328, 470, 20, P.night);
    G.sprites.draw(c, 'buka', 70, 190, Math.sin(S.time * 2) * 0.05, 1, 1.1);
    text(run.floor + '층 클리어!', 214, 124, 24, P.lantern, 'center', 900, 4);
    text('노란 버카의 부적 가게', 214, 154, 14, P.paper, 'center', 800);
    if (S.lastStars) { iconStar(176, 180, 9); text('+' + S.lastStars + ' 별사탕', 220, 181, 14, P.lantern, 'center', 900); }
    var y0 = 214;
    if (S.friendJoined) {
      paper(30, 206, 300, 36, 10, P.yellow);
      text('노란 버기 구출! 1회 도움 스킬이 생겼어요', 180, 225, 13, P.ink, 'center', 900);
      y0 = 252;
    }
    text('하나 골라!', 180, y0 + 6, 15, P.paper, 'center', 900);
    for (var k = 0; k < run.reward.length; k++) {
      var id = run.reward[k], ch = K.CHARMS[id], y = y0 + 24 + k * 78;
      var appear = Math.min(1, Math.max(0, (S.screenT - k * 0.08) / 0.2));
      c.globalAlpha = appear;
      button(S, 'reward:' + k, 34, y + (1 - appear) * 20, 292, 68, '', { fill: P.paper, r: 14, icon: function (cx, cy) {
        c.fillStyle = '#e4d6bd'; c.beginPath(); c.arc(cx - 110, cy, 22, 0, 7); c.fill();
        iconCharm(id, cx - 110, cy, 13);
        text(ch.name, cx - 78, cy - 11, 17, P.ink, 'left', 900);
        text(ch.desc, cx - 78, cy + 12, 12, '#4a5262', 'left', 700);
        pairTag(ch.pair, cx + 132, cy - 12);
      } });
      c.globalAlpha = 1;
    }
    var full = run.charms.length >= run.slots;
    if (full) text('칸이 가득: 가장 오래된 「' + K.CHARMS[run.charms[0]].name + '」과 바꿔요', 180, y0 + 264, 11, '#ff9aa3', 'center', 700);
    // v0.3 (회의 #12): 다음 층 보스와 그 방해 블록 미리보기 한 줄
    var nx = nextPreview(run);
    if (nx) {
      var bx = 180 - (nx.w + 22) / 2;
      c.fillStyle = P.junk; c.strokeStyle = P.ink; c.lineWidth = 2; c.beginPath(); c.rect(bx, 524, 16, 16); c.fill(); c.stroke();   // 회색 방해 블록 아이콘
      iconJunk(bx + 8, 532, 7);
      text(nx.s, bx + 22, 532, 12, P.paper, 'left', 900);
    }
    text('HP +' + C.healBetweenFloors + ' 회복하고 ' + (run.floor + 1) + '층으로', 180, 551, 12, '#aab4dd', 'center', 700);
  }

  function title(S) {
    var t = S.time;
    text('버기', 180, 96, 26, P.lantern, 'center', 900, 5);
    text('블록 레이드', 180, 134, 40, P.paper, 'center', 900, 6);
    text('Buggi Block Raid', 180, 166, 13, '#aab4dd', 'center', 700);
    var shOn = G.settings.shake === 'on'; // 시작 화면에서도 흔들림 켜기/끄기
    button(S, 'shakeToggle', 120, 46, 120, 24, '흔들림 ' + (shOn ? '켬' : '끔'), { size: 12, r: 13, fill: shOn ? P.lantern : P.paper });
    // 무대
    for (var k = 0; k < 5; k++) drawCell(70 + k * 44, 316 + Math.sin(t * 2 + k) * 3, 40, [1, 2, 3, 1, 4][k]);
    G.sprites.draw(c, 'buggi', 112, 300, Math.sin(t * 2) * 0.04, 1, 1.15);
    G.sprites.draw(c, 'buka', 226, 300, Math.sin(t * 2 + 1) * 0.05, 1, 1.05);
    drawMonster('bat', 300, 220, t, 0);
    text('줄을 지우면 그 색으로 싸워요', 180, 380, 13, P.paper, 'center', 700);
    c.save(); iconFire(84, 404, 8, P.fire); iconShield(176, 404, 8, P.shield); iconLeaf(262, 404, 8, P.leaf); c.restore();
    text('공격', 110, 405, 12, P.fire, 'center', 900); text('방어', 202, 405, 12, P.shield, 'center', 900); text('회복', 288, 405, 12, P.leaf, 'center', 900);

    var y = 428;
    if (S.saved) {
      button(S, 'continue', 50, y, 260, 50, '이어하기 · ' + S.saved.floor + '층', { size: 20 });
      button(S, 'new', 110, y + 58, 140, 34, '새로 시작', { fill: P.paper, size: 14 });
      y += 100;
    } else { button(S, 'new', 50, y, 260, 56, '시작!', { size: 24 }); y += 66; }
    // 영구 강화 (별사탕은 층 클리어로만 얻음)
    paper(22, y, 316, 96, 14, '#1f2a55');
    text('영구 강화 (별사탕은 층을 깨면 받아요)', 180, y + 15, 11, '#aab4dd', 'center', 700);
    var ids = ['hp', 'slot'];
    for (var i = 0; i < 2; i++) {
      var id = ids[i], u = C.upgrades[id], lv = S.upg[id], max = lv >= u.max, cost = max ? 0 : u.cost[lv];
      var ry = y + 30 + i * 32;
      text(u.name, 34, ry + 13, 14, P.paper, 'left', 800);
      text('Lv ' + lv + '/' + u.max, 168, ry + 13, 12, '#aab4dd', 'left', 700);
      button(S, 'buy:' + id, 236, ry, 92, 28, max ? '최대' : '★ ' + cost, { size: 14, fill: max ? P.paper : P.lantern, disabled: max || S.coins < cost });
    }
    var best = S.best >= 6 ? '5층 보스 정복!' : S.best ? '최고 기록 ' + S.best + '층' : '';
    if (best) text(best, 180, Math.min(626, y + 110), 12, '#aab4dd', 'center', 700);
  }

  function overScreen(S) {
    var o = S.overInfo, win = S.screen === 'win';
    overlayBg();
    paper(26, 130, 308, 360, 20, P.night);
    if (win) {
      G.sprites.draw(c, 'buggi', 130, 250, Math.sin(S.time * 4) * 0.08, 1, 1.1);
      G.sprites.draw(c, 'ybuggi', 230, 250, -Math.sin(S.time * 4) * 0.08, 1, 1);
      text('보스 정복!', 180, 168, 30, P.lantern, 'center', 900, 5);
    } else {
      G.sprites.draw(c, 'buggi', 180, 252, 0.25, 1, 1);
      text('쓰러졌어요', 180, 168, 28, P.paper, 'center', 900, 5);
    }
    var y = 284;
    if (!win) {
      paper(46, y, 268, 34, 10, '#3a1d2e');
      text('원인: ' + o.cause, 180, y + 18, 13, '#ffb3ba', 'center', 800);
      y += 44;
    }
    text((win ? '5층 클리어' : '도달 ' + o.floor + '층') + ' · ' + o.time, 180, y + 10, 16, P.paper, 'center', 800);
    text(o.bestLine, 180, y + 36, 14, o.newBest ? P.lantern : '#aab4dd', 'center', 900);
    if (o.stars) { text('이번 판 클리어 보상 ★ +' + o.stars, 180, y + 63, 13, P.lantern, 'center', 800); }
    button(S, 'retry', 70, 418, 220, 54, '다시 하기', { size: 22 });
  }

  function settings(S) {
    overlayBg();
    paper(30, 150, 300, 396, 20, P.night);
    text(S.screen === 'play' || S.screen === 'reward' ? '일시정지 · 설정' : '설정', 180, 196, 22, P.paper, 'center', 900);
    text('화면 흔들림', 52, 273, 14, P.paper, 'left', 800);
    var on = G.settings.shake === 'on';
    button(S, 'shakeToggle', 138, 256, 172, 34, on ? '켜짐 (끄기)' : '꺼짐 (켜기)', { size: 14, fill: on ? P.lantern : P.paper });
    text(on ? '살짝만 흔들려요 (최대 ' + C.shake.on + 'px)' : '흔들리지 않아요', 180, 304, 11, '#aab4dd', 'center', 700);
    text('소리', 52, 336, 14, P.paper, 'left', 800);
    button(S, 'mute2', 138, 320, 172, 34, G.audio.isMuted() ? '꺼짐 (켜기)' : '켜짐 (끄기)', { size: 14, fill: G.audio.isMuted() ? P.paper : P.lantern });
    button(S, 'tutorial', 70, 370, 220, 44, '튜토리얼 다시 보기', { size: 15, fill: P.paper });
    button(S, 'closeSettings', 110, 426, 140, 44, '닫기', { size: 16 });
    homeBtn(S, 'hub', 70, 482, '게임랜드로', 220);   // 회의 #14: 맨 아래 줄 (판은 저장하고 이동)
  }

  function frame(S) {
    S.buttons = [];
    var sh = G.fx.shakeOffset();
    background(S.time);
    c.save(); c.translate(sh[0], sh[1]);
    if (S.screen === 'title') { hud(S, false); title(S); }
    else {
      hud(S, true);
      battle(S); charmsRow(S); board(S);
      if (S.screen === 'play') tray(S);
      if (S.showHint && S.screen === 'play' && !S.drag) hint(S);
      if (S.tut && S.screen === 'play') tutorial(S);
      G.fx.draw(c);
      if (S.banner && S.banner.t > 0) {
        var a = Math.min(1, S.banner.t / 0.3, (S.banner.max - S.banner.t) / 0.2 + 0.0001);
        c.globalAlpha = Math.max(0, Math.min(1, a));
        paper(40, 364, 280, 56, 14, S.banner.color || P.paper);
        text(S.banner.text, 180, 384, 20, P.ink, 'center', 900);
        if (S.banner.sub) text(S.banner.sub, 180, 406, 12, '#4a5262', 'center', 800);
        c.globalAlpha = 1;
      }
      if (S.screen === 'reward') rewardScreen(S);
      if (S.screen === 'over' || S.screen === 'win') overScreen(S);
      if (S.charmTip) {
        var ch = K.CHARMS[S.charmTip.id];
        paper(12, 228, 250, 46, 10, P.paper);
        text(ch.name, 24, 243, 14, P.ink, 'left', 900); text(ch.desc, 24, 262, 11, '#4a5262', 'left', 700);
      }
    }
    c.restore();
    if (S.settingsOpen) settings(S);
    G.fx.drawFlash(c, C.W, C.H);
  }

  G.render = {
    init: init, resize: resize, frame: frame, toLogical: toLogical,
    cellCenter: function (i) { return [C.boardX + (i % N + 0.5) * CELL, C.boardY + (((i / N) | 0) + 0.5) * CELL]; },
    colorOf: function (v) { return (COLORS[v] || COLORS[4])[0]; }
  };
})();

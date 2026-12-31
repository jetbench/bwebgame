/* 그리기 전부 — 「점토 지층 단면도」. 버튼은 그릴 때 S.buttons 에 등록하고 main.js 가 눌림을 확인한다.
 * 화면은 논리 360×640 (가운데 맞춤, 비율 유지). 땅은 세로로 스크롤 (S.cam = 화면 맨 위의 월드 y). */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette, K = G.core;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var CELL = C.cell, GX = C.gridX, COLS = K.COLS, ROWS = K.ROWS;
  var canvas, c, dpr = 1, scale = 1, offX = 0, offY = 0, cssW = 0, cssH = 0;
  var pyoImgs = {}, pyoLight = {};
  var PYO = { surprised: '01-surprised', cheer: '03-cheer', good: '04-good', congrats: '05-congrats', sorry: '07-sorry' };

  function init(cv) {
    canvas = cv; c = cv.getContext('2d'); resize();
    for (var k in PYO) {
      var im = new Image(); im.src = 'assets/pyo/' + PYO[k] + '.png'; pyoImgs[k] = im;
      var il = new Image(); il.src = 'assets/pyo/light/' + PYO[k] + '.png'; pyoLight[k] = il;   // v0.2.3: 밝은 배경용 투명 판 (1번 light 복사)
    }
  }
  function resize() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cssW = window.innerWidth; cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    scale = Math.min(cssW / C.W, cssH / C.H);
    offX = (cssW - C.W * scale) / 2; offY = (cssH - C.H * scale) / 2;
  }
  function toLogical(x, y) { return [(x - offX) / scale, (y - offY) / scale]; }

  // ───── 기본 도형 ─────
  function rr(x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  /** 점토 조각: 아래로 그림자 + 잉크 외곽선 */
  function panel(x, y, w, h, r, fill, line) {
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
    var down = S.press === id, dy = down ? 2 : 0;
    panel(x, y + dy, w, h, opt.r || 12, opt.fill || P.sand);
    if (opt.icon) opt.icon(x + w / 2, y + h / 2 + dy);
    else text(label, x + w / 2, y + h / 2 + dy + 1, opt.size || 18, opt.color || P.ink, 'center', 900);
    if (opt.sub) text(opt.sub, x + w / 2, y + h - 11 + dy, 11, opt.subColor || P.deep, 'center', 800);
    if (!opt.disabled) S.buttons.push({ id: id, x: x, y: y, w: w, h: h });
    else { rr(x, y + dy, w, h, opt.r || 12); c.fillStyle = 'rgba(42,26,18,.45)'; c.fill(); }
  }

  // ───── 보석 (색 + 모양, 색을 못 봐도 구분) ─────
  function gemPath(shape, x, y, s) {
    c.beginPath();
    if (shape === 'diamond') { c.moveTo(x, y - s); c.lineTo(x + s * 0.8, y); c.lineTo(x, y + s); c.lineTo(x - s * 0.8, y); }
    else if (shape === 'hex') { for (var i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * s, y + Math.sin(a) * s); } }
    else if (shape === 'tri') { c.moveTo(x, y - s); c.lineTo(x + s * 0.95, y + s * 0.72); c.lineTo(x - s * 0.95, y + s * 0.72); }
    else if (shape === 'square') { var q = s * 0.78; c.moveTo(x - q, y - q + 3); c.lineTo(x - q + 3, y - q); c.lineTo(x + q - 3, y - q); c.lineTo(x + q, y - q + 3); c.lineTo(x + q, y + q - 3); c.lineTo(x + q - 3, y + q); c.lineTo(x - q + 3, y + q); c.lineTo(x - q, y + q - 3); }
    else { for (var j = 0; j < 8; j++) { var b = -Math.PI / 2 + j * Math.PI / 4, r = j % 2 ? s * 0.45 : s; c[j ? 'lineTo' : 'moveTo'](x + Math.cos(b) * r, y + Math.sin(b) * r); } }
    c.closePath();
  }
  function drawGem(x, y, s, col, rare, alpha) {
    var g = C.gems[col];
    if (alpha !== undefined) c.globalAlpha = alpha;
    if (rare) { c.beginPath(); c.arc(x, y, s * 1.35, 0, Math.PI * 2); c.fillStyle = 'rgba(255,201,77,.35)'; c.fill(); c.lineWidth = 2; c.strokeStyle = P.gold; c.stroke(); }
    gemPath(g.shape, x, y, s); c.fillStyle = g.color; c.fill();
    c.lineWidth = Math.max(1.5, s * 0.16); c.strokeStyle = P.ink; c.lineJoin = 'round'; c.stroke();
    gemPath(g.shape, x - s * 0.18, y - s * 0.2, s * 0.42); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
    if (rare) { text('★', x + s * 0.95, y - s * 0.95, Math.max(9, s * 0.8), P.gold, 'center', 900, 2.5); }
    c.globalAlpha = 1;
  }
  function gemOf(code) { return code >= 100 ? { c: C.rares[code - 100].c, rare: true } : { c: code - 1, rare: false }; }

  function heartIcon(x, y, s, full) {
    c.beginPath();
    c.moveTo(x, y + s * 0.8);
    c.bezierCurveTo(x - s * 1.2, y - s * 0.1, x - s * 0.6, y - s * 1.0, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.6, y - s * 1.0, x + s * 1.2, y - s * 0.1, x, y + s * 0.8);
    c.fillStyle = full ? P.danger : 'rgba(0,0,0,.35)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.stroke();
  }
  function helmetIcon(x, y, s) {
    c.beginPath(); c.moveTo(x - s, y + s * 0.3); c.bezierCurveTo(x - s, y - s * 0.9, x + s, y - s * 0.9, x + s, y + s * 0.3); c.closePath();
    c.fillStyle = P.terra; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.stroke();
    c.fillStyle = '#FFE69A'; c.beginPath(); c.arc(x, y - s * 0.25, s * 0.3, 0, Math.PI * 2); c.fill();
  }

  // ───── 땅 ─────
  function hash(i) { var h = (i * 2654435761) >>> 0; h ^= h >>> 13; return (h % 1000) / 1000; }
  function zoneColor(y, k) { var z = Math.max(0, K.zoneOf(y)); return P.strata[z][k]; }

  function drawSky(S, camY) {
    var top = -camY - C.skyH, bot = -camY + CELL;   // 화면 y: 하늘 맨 위 ~ 0줄 바닥
    if (bot < 0) return;
    var g = c.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, P.sky); g.addColorStop(1, P.skyLow);
    c.fillStyle = g; c.fillRect(0, Math.max(0, top - 400), C.W, bot - Math.max(0, top - 400));
    // 먼 언덕
    c.fillStyle = '#E7B98A';
    c.beginPath(); c.moveTo(0, bot - 26); c.quadraticCurveTo(90, bot - 70, 180, bot - 30); c.quadraticCurveTo(270, bot - 76, 360, bot - 34); c.lineTo(360, bot); c.lineTo(0, bot); c.fill();
    // 해
    c.beginPath(); c.arc(300, top + 70, 22, 0, Math.PI * 2); c.fillStyle = '#FFE69A'; c.fill();
    // 텐트 (캠프)
    var tx = 62, ty = bot;
    c.beginPath(); c.moveTo(tx - 44, ty); c.lineTo(tx, ty - 58); c.lineTo(tx + 44, ty); c.closePath(); c.fillStyle = P.terra; c.fill(); c.lineWidth = 2.5; c.strokeStyle = P.ink; c.stroke();
    c.beginPath(); c.moveTo(tx - 12, ty); c.lineTo(tx, ty - 34); c.lineTo(tx + 12, ty); c.closePath(); c.fillStyle = P.deep; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(tx, ty - 58); c.lineTo(tx, ty - 76); c.stroke();
    c.beginPath(); c.moveTo(tx, ty - 76); c.lineTo(tx + 18, ty - 70); c.lineTo(tx, ty - 64); c.fillStyle = P.teal; c.fill(); c.stroke();
    // 캠프 구멍 위 도르래 (지상 출입구는 여기 하나)
    var hx = GX + C.startX * CELL + CELL / 2;
    c.lineWidth = 4; c.strokeStyle = P.ink; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx - 30, ty); c.lineTo(hx - 14, ty - 64); c.lineTo(hx + 14, ty - 64); c.lineTo(hx + 30, ty); c.stroke();
    c.lineWidth = 2; c.strokeStyle = '#8E5A39'; c.beginPath(); c.moveTo(hx - 30, ty); c.lineTo(hx - 14, ty - 64); c.lineTo(hx + 14, ty - 64); c.lineTo(hx + 30, ty); c.stroke();
    c.beginPath(); c.arc(hx, ty - 64, 7, 0, Math.PI * 2); c.fillStyle = P.sand; c.fill(); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke();
    c.lineCap = 'butt';
    // 잔디 띠
    c.fillStyle = P.grass; c.fillRect(0, bot - 6, C.W, 8);
    c.fillStyle = '#5E9C45'; for (var i = 0; i < 24; i++) c.fillRect(i * 15 + 3, bot - 9, 3, 5);
  }

  function rockShape(x, y, s, i) {
    var w = hash(i) * 0.12;
    c.beginPath();
    c.moveTo(x - s * 0.85, y + s * 0.15);
    c.quadraticCurveTo(x - s * 0.9, y - s * (0.75 + w), x - s * 0.1, y - s * 0.82);
    c.quadraticCurveTo(x + s * 0.85, y - s * 0.8, x + s * 0.88, y - s * 0.05);
    c.quadraticCurveTo(x + s * 0.92, y + s * 0.8, x + s * 0.1, y + s * 0.84);
    c.quadraticCurveTo(x - s * 0.82, y + s * 0.86, x - s * 0.85, y + s * 0.15);
    c.closePath();
  }
  function cracks(x, y, s, n, color) {
    c.strokeStyle = color || P.ink; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - s * 0.1, y - s * 0.7); c.lineTo(x + s * 0.05, y - s * 0.25); c.lineTo(x - s * 0.22, y + s * 0.05); c.lineTo(x + s * 0.02, y + s * 0.45);
    if (n > 1) { c.moveTo(x + s * 0.05, y - s * 0.25); c.lineTo(x + s * 0.45, y - s * 0.05); c.moveTo(x - s * 0.22, y + s * 0.05); c.lineTo(x - s * 0.55, y + s * 0.25); }
    c.stroke(); c.lineCap = 'butt';
  }

  function drawWorld(S, camY) {
    var run = S.run, t = S.time;
    var r0 = Math.max(1, Math.floor(camY / CELL)), r1 = Math.min(ROWS - 1, Math.floor((camY + C.H) / CELL) + 1);
    var blink = 0.5 + 0.5 * Math.sin(t * 12);
    // 1) 줄마다 흙 (케이크 단면: 줄무늬 + 구간 경계 크림층)
    for (var y = r0; y <= r1; y++) {
      var sy = y * CELL - camY;
      c.fillStyle = zoneColor(y, y % 2 ? 0 : 1); c.fillRect(0, sy, C.W, CELL);
      if ((y - 1) % C.zoneRows === 0) { c.fillStyle = P.hl; c.globalAlpha = 0.7; c.fillRect(0, sy, C.W, 3); c.globalAlpha = 1; }
    }
    // 바닥(기반암) 아래
    var bottom = ROWS * CELL - camY;
    if (bottom < C.H) { c.fillStyle = '#2A1F2E'; c.fillRect(0, bottom, C.W, C.H - bottom); }
    // 양옆 벽
    c.fillStyle = 'rgba(42,26,18,.55)'; c.fillRect(0, Math.max(0, CELL - camY), GX, C.H); c.fillRect(GX + COLS * CELL, Math.max(0, CELL - camY), C.W, C.H);
    if (!run) return;
    // 2) 칸
    for (var yy = r0; yy <= r1; yy++) {
      for (var x = 0; x < COLS; x++) {
        var i = yy * COLS + x, ty = run.t[i];
        var px = GX + x * CELL, py = yy * CELL - camY, cx = px + CELL / 2, cy = py + CELL / 2;
        if (ty === K.E) {
          c.fillStyle = P.tunnel; c.fillRect(px, py, CELL, CELL);
          // 굴 가장자리 그림자 (위쪽 칸이 흙이면)
          if (yy > 1 && run.t[i - COLS] !== K.E) { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(px, py, CELL, 5); }
        } else if (ty === K.H) {
          rr(px + 3, py + 3, CELL - 6, CELL - 6, 8); c.fillStyle = zoneColor(yy, 2); c.fill();
          c.fillStyle = 'rgba(42,26,18,.35)';
          for (var d = 0; d < 5; d++) { c.beginPath(); c.arc(px + 8 + hash(i * 7 + d) * 32, py + 8 + hash(i * 13 + d) * 32, 2.2, 0, Math.PI * 2); c.fill(); }
          c.lineWidth = 1.5; c.strokeStyle = 'rgba(42,26,18,.55)'; rr(px + 3, py + 3, CELL - 6, CELL - 6, 8); c.stroke();
        } else if (ty === K.S) {
          c.fillStyle = 'rgba(255,244,224,.09)';
          c.beginPath(); c.arc(px + 10 + hash(i) * 28, py + 12 + hash(i + 9) * 24, 2, 0, Math.PI * 2); c.fill();
        }
        if (run.gem[i] && ty !== K.E) { var gm = gemOf(run.gem[i]); drawGem(cx, cy, 11, gm.c, gm.rare); }
        if (ty !== K.E && run.dmg[i] > 0 && ty !== K.R) cracks(cx, cy, 18, run.dmg[i]);
      }
    }
    // 3) 바위 (떨어지는 중이면 위에서 내려오는 애니메이션)
    var fa = S.anim.fall, fu = fa ? Math.min(1, fa.t / C.stepTime) : 1;
    for (var y2 = Math.max(1, r0 - 1); y2 <= r1; y2++) {
      for (var x2 = 0; x2 < COLS; x2++) {
        var j = y2 * COLS + x2;
        if (run.t[j] !== K.R) continue;
        var off = fa && fa.to[j] ? -(1 - fu) * CELL : 0;
        var rx = GX + x2 * CELL + CELL / 2, ry = y2 * CELL - camY + CELL / 2 + off;
        var st = run.rs[j];
        if (st > 0) { // 예고·낙하: 빨간 깜빡임 테두리
          c.globalAlpha = st === 1 ? 0.35 + 0.65 * blink : 0.9;
          rockShape(rx, ry, 23, j); c.lineWidth = 7; c.strokeStyle = P.danger; c.stroke();
          c.globalAlpha = 1;
        }
        rockShape(rx + 1.5, ry + 2.5, 21, j); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
        rockShape(rx, ry, 21, j); c.fillStyle = st === 2 ? '#B08A80' : P.rock; c.fill();
        c.lineWidth = 2.2; c.strokeStyle = P.ink; c.stroke();
        c.beginPath(); c.ellipse(rx - 7, ry - 8, 6, 3.5, -0.5, 0, Math.PI * 2); c.fillStyle = P.rockHl; c.fill();
        c.beginPath(); c.arc(rx + 7, ry + 6, 3, 0, Math.PI * 2); c.fillStyle = P.rockDark; c.fill();
        if (st > 0) cracks(rx, ry, 20, 2, P.ink);   // 금
        else if (run.dmg[j] > 0) cracks(rx, ry, 18, run.dmg[j]);
      }
    }
  }

  /** 위험 칸 (예고·낙하 바위 바로 아래) — 어둠 위에 그려서 늘 보이게 */
  function drawDanger(S, camY) {
    var run = S.run; if (!run) return;
    var blink = 0.5 + 0.5 * Math.sin(S.time * 12);
    var r0 = Math.max(2, Math.floor(camY / CELL)), r1 = Math.min(ROWS - 1, Math.floor((camY + C.H) / CELL) + 1);
    for (var y = r0; y <= r1; y++) for (var x = 0; x < COLS; x++) {
      var i = y * COLS + x;
      if (!K.danger(run, i)) continue;
      var px = GX + x * CELL, py = y * CELL - camY, mine = x === run.px && y === run.py;
      if (!mine) { c.globalAlpha = 0.18 + 0.32 * blink; c.fillStyle = P.danger; c.fillRect(px + 2, py + 2, CELL - 4, CELL - 4); c.globalAlpha = 1; }
      c.setLineDash([6, 4]); c.lineWidth = mine ? 3 : 2; c.strokeStyle = P.danger; c.globalAlpha = mine ? 0.5 + 0.5 * blink : 1; c.strokeRect(px + 3, py + 3, CELL - 6, CELL - 6); c.setLineDash([]); c.globalAlpha = 1;
      // 아래 화살표 (버기가 그 칸에 있으면 칸 위쪽 가장자리에 작게)
      var ax = px + CELL / 2, ay = mine ? py + 4 : py + CELL / 2 + Math.sin(S.time * 8) * 2;
      c.beginPath(); c.moveTo(ax - 8, ay - 6); c.lineTo(ax + 8, ay - 6); c.lineTo(ax, ay + 7); c.closePath(); c.fillStyle = P.danger; c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
    }
  }

  function drawPlayer(S, camY) {
    var run = S.run, A = S.anim;
    var u = A.mv ? Math.min(1, A.mv.t / C.stepTime) : 1, e = u * (2 - u);
    var fx = A.mv ? A.mv.x0 + (run.px - A.mv.x0) * e : run.px, fy = A.mv ? A.mv.y0 + (run.py - A.mv.y0) * e : run.py;
    var x = GX + fx * CELL + CELL / 2, feet = fy * CELL + CELL - 3 - camY;
    var rot = 0;
    if (A.swing > 0) { var k = A.swing / 0.16; rot = Math.sin(k * Math.PI) * (A.swingDir === 'left' ? -0.25 : 0.25); }
    var hop = A.mv && u < 1 ? -Math.sin(u * Math.PI) * 4 : 0;
    var alpha = A.hurt > 0 && Math.floor(A.hurt * 20) % 2 ? 0.35 : 1;
    var sc = S.screen === 'camp' ? 1.6 : 1;
    if (run.py === 0 && S.screen !== 'camp') sc = 1.6 - Math.min(0.6, (S.diveT || 0) * 3);
    // 헬멧 램프 빛
    G.sprites.draw(c, 'buggi', x, feet + hop, rot, alpha, sc);
    return [x, feet - 22];
  }

  function drawDark(S, camY, px, py) {
    var z = Math.max(0, K.zoneOf(S.run.py)), a = [0.18, 0.28, 0.4, 0.5, 0.58][z];
    if (S.run.py === 0) return;
    var g = c.createRadialGradient(px, py, 60, px, py, 300);
    g.addColorStop(0, 'rgba(20,10,6,0)'); g.addColorStop(1, 'rgba(20,10,6,' + a + ')');
    c.fillStyle = g; c.fillRect(0, C.hudH, C.W, C.H - C.hudH);
  }

  // ───── HUD ─────
  function o2Color(S) {
    var r = S.run, slack = r.o2 - S.need;
    return slack > C.lowO2 ? P.teal : slack >= 0 ? P.gold : P.danger;
  }
  function bagX0(run) { return 98 + (run.heartsMax + C.upgrades.helm.shield[run.upg.helm]) * 17 + 4; }
  function bagSlotX(run, k) { var x0 = bagX0(run), w = Math.min(30, (300 - x0) / 5); return x0 + k * w + w / 2; }
  function drawHud(S) {
    var run = S.run, A = S.anim;
    c.fillStyle = P.deep; c.fillRect(0, 0, C.W, C.hudH);
    c.fillStyle = P.terra; c.fillRect(0, C.hudH - 5, C.W, 5);
    c.fillStyle = P.ink; c.fillRect(0, C.hudH, C.W, 2);
    // 원형 산소 게이지 + 귀환 필요 눈금
    var gx = 46, gy = 48, gr = 34, col = o2Color(S), low = run.o2 - S.need <= C.lowO2 && run.py > 0;
    var pulse = low ? 1 + 0.06 * Math.max(0, Math.sin(S.time * 7.4)) : 1;
    c.save(); c.translate(gx, gy); c.scale(pulse, pulse);
    c.beginPath(); c.arc(0, 0, gr, 0, Math.PI * 2); c.fillStyle = '#3E2719'; c.fill(); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke();
    c.beginPath(); c.arc(0, 0, gr - 7, 0, Math.PI * 2); c.lineWidth = 9; c.strokeStyle = 'rgba(0,0,0,.4)'; c.stroke();
    var f = Math.max(0, run.o2 / run.o2max);
    c.beginPath(); c.arc(0, 0, gr - 7, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); c.lineWidth = 9; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); c.lineCap = 'butt';
    if (run.py > 0) { // 귀환 필요 눈금
      var nf = Math.min(1, S.need / run.o2max), na = -Math.PI / 2 + nf * Math.PI * 2;
      c.beginPath(); c.moveTo(Math.cos(na) * (gr - 14), Math.sin(na) * (gr - 14)); c.lineTo(Math.cos(na) * (gr + 1), Math.sin(na) * (gr + 1));
      c.lineWidth = 4; c.strokeStyle = P.hl; c.stroke(); c.lineWidth = 2; c.strokeStyle = P.danger; c.stroke();
    }
    text(String(Math.max(0, run.o2)), 0, -3, 22, low ? col : P.hl, 'center', 900, 3);
    text('산소', 0, 15, 10, P.sand, 'center', 800);
    c.restore();
    // 귀환 필요 N
    var need = S.need, slack = run.o2 - need;
    var chipFill = run.py === 0 ? '#3E2719' : slack > C.lowO2 ? '#1f6f66' : slack >= 0 ? '#8a6a14' : '#8e2433';
    panel(88, 8, 140, 34, 10, chipFill);
    c.beginPath(); c.moveTo(102, 31); c.lineTo(110, 19); c.lineTo(118, 31); c.closePath(); c.fillStyle = P.hl; c.fill();
    if (run.py === 0) text('캠프', 170, 26, 15, P.hl, 'center', 900);
    else {
      text('귀환 필요', 152, 26, 13, P.hl, 'center', 800);
      text(String(need), 206, 25, 20, slack >= 0 ? P.hl : '#FFD0D6', 'center', 900, 3);
      if (slack < 0 && Math.sin(S.time * 10) > 0) { rr(88, 8, 140, 34, 10); c.lineWidth = 3; c.strokeStyle = P.danger; c.stroke(); }
    }
    // 깊이
    var z = K.zoneOf(run.py);
    text(run.py + 'm', 262, 20, 16, P.hl, 'center', 900, 3);
    text((run.daily ? (run.practice ? '연습 ' : '☀ ') : '') + (z < 0 ? '지상' : C.zones[z].name), 262, 36, 10, run.daily ? P.gold : P.sand, 'center', 800);   // ☀ = 오늘의 지층
    // 일시정지
    button(S, 'pause', 308, 4, 48, 44, '', { fill: P.sand, r: 10, icon: function (x, y) { c.fillStyle = P.ink; c.fillRect(x - 7, y - 9, 5, 18); c.fillRect(x + 2, y - 9, 5, 18); } });
    // 하트·헬멧 막기
    for (var h = 0; h < run.heartsMax; h++) heartIcon(98 + h * 17, 64, 8, h < run.hearts);
    var shMax = C.upgrades.helm.shield[run.upg.helm];
    for (var s = 0; s < shMax; s++) { c.globalAlpha = s < run.shields ? 1 : 0.3; helmetIcon(98 + (run.heartsMax + s) * 17 + 2, 66, 8); c.globalAlpha = 1; }
    // 가방: 색마다 세트 진행 (3칸)
    var bx0 = bagX0(run);
    for (var k = 0; k < 5; k++) {
      var sx = bagSlotX(run, k), n = run.cnt[k], prog = n % 3, sp = A.setPop && A.setPop.c === k ? A.setPop.t : 0;
      var sc = 1 + (sp > 0 ? Math.sin(sp / 0.5 * Math.PI) * 0.5 : 0);
      drawGem(sx, 60, 8 * sc, k, false, n ? 1 : 0.35);
      for (var q = 0; q < 3; q++) { c.beginPath(); c.arc(sx - 7 + q * 7, 80, 2.6, 0, Math.PI * 2); c.fillStyle = q < prog ? C.gems[k].color : 'rgba(0,0,0,.4)'; c.fill(); }
      if (n >= 3) text('×' + Math.floor(n / 3), sx + 9, 50, 9, P.gold, 'center', 900, 2);
    }
    // 배율
    var m = K.mult(run), mp = A.multPop > 0 ? A.multPop : 0, msc = 1 + Math.sin(Math.min(1, mp / 0.6) * Math.PI) * 0.6;
    panel(300, 52, 54, 38, 9, run.sets ? '#7a3b1f' : '#3E2719');
    c.save(); c.translate(327, 65); c.scale(msc, msc);
    text('×' + (Math.round(m * 10) / 10).toFixed(1), 0, 0, 16, run.sets ? P.gold : P.sand, 'center', 900, 3);
    c.restore();
    text('값 ' + K.bagTotal(run), 327, 81, 10, P.sand, 'center', 800);
  }

  /** light = 밝은 배경(캠프·정산): 크림 #FFF4E0 둥근 카드 + 투명 PNG. 아니면 어두운 카드 + dark PNG (판 위 말풍선) */
  function drawPyoCard(S, x, y, w, kind, alpha, light) {
    var im = (light ? pyoLight : pyoImgs)[kind];
    if (light && !(im && im.complete && im.naturalWidth)) im = pyoImgs[kind];
    c.globalAlpha = alpha == null ? 1 : alpha;
    panel(x, y, w, w, 12, light ? '#FFF4E0' : '#2E1D14');
    if (im && im.complete && im.naturalWidth) c.drawImage(im, x + 3, y + 3, w - 6, w - 6);
    c.globalAlpha = 1;
  }

  // ───── 온보딩 (글 없이 손가락) ─────
  function finger(x, y, press) {
    c.save(); c.translate(x, y);
    c.beginPath(); c.ellipse(0, 0, 9, 13, 0, 0, Math.PI * 2); c.fillStyle = P.hl; c.fill(); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke();
    c.beginPath(); c.ellipse(0, -6, 5, 4, 0, 0, Math.PI * 2); c.fillStyle = '#F5C9B8'; c.fill();
    if (press) { c.beginPath(); c.arc(0, -16, 12, 0, Math.PI * 2); c.lineWidth = 2; c.strokeStyle = 'rgba(255,244,224,.7)'; c.stroke(); }
    c.restore();
  }
  function drawOnboard(S) {
    var t = S.onboard.t, a = Math.min(1, t * 3, (C.onboardSec - t) * 2);
    if (a <= 0) return;
    c.globalAlpha = a;
    var x = 70, y = 452, w = 220, h = 150;
    panel(x, y, w, h, 16, 'rgba(46,29,20,.88)');
    var ph = t < 3.4 ? 0 : t < 6.8 ? 1 : 2, u = ph === 0 ? t / 3.4 : ph === 1 ? (t - 3.4) / 3.4 : (t - 6.8) / 3.2;
    // 단계 점
    for (var d = 0; d < 3; d++) { c.beginPath(); c.arc(x + w / 2 - 14 + d * 14, y + h - 12, 4, 0, Math.PI * 2); c.fillStyle = d === ph ? P.gold : 'rgba(255,244,224,.3)'; c.fill(); }
    if (ph === 0) { // 스와이프 ↓ → 흙 파기 → 보석
      var cx = x + 64, top = y + 18;
      for (var r = 0; r < 3; r++) { c.fillStyle = r === 0 ? P.tunnel : P.strata[0][r % 2]; c.fillRect(cx - 22, top + r * 36, 44, 36); }
      var dug = u > 0.45;
      if (!dug) drawGem(cx, top + 54, 9, 1, false);
      c.fillStyle = dug ? P.tunnel : 'transparent'; if (dug) c.fillRect(cx - 22, top + 36, 44, 36);
      var by = dug ? top + 70 : top + 34;
      G.sprites.draw(c, 'buggi', cx, by, 0, 1, 0.62);
      if (dug && u < 0.75) { text('톡', cx + 28, top + 44, 13, P.hl, 'center', 900, 3); }
      var fy = y + 30 + Math.min(1, u / 0.45) * 70;
      finger(x + 160, fy, u < 0.1);
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,244,224,.5)'; c.beginPath(); c.moveTo(x + 160, y + 26); c.lineTo(x + 160, fy - 14); c.stroke();
      if (dug) drawGem(x + 160, y + 52 - (u - 0.45) * 60, 9, 1, false, Math.max(0, 1 - (u - 0.45) * 2));
    } else if (ph === 1) { // 같은 색 3개 → ×1.5
      var n = Math.min(3, Math.floor(u * 4.2));
      for (var g = 0; g < 3; g++) drawGem(x + 50 + g * 34, y + 48, 13, 1, false, g < n ? 1 : 0.25);
      if (u > 0.72) {
        var k2 = Math.min(1, (u - 0.72) / 0.15), sc = 1 + Math.sin(k2 * Math.PI) * 0.5;
        c.save(); c.translate(x + 110, y + 98); c.scale(sc, sc); text('×1.5', 0, 0, 30, P.gold, 'center', 900, 4); c.restore();
      }
      finger(x + 50 + Math.min(2, n) * 34, y + 76, true);
    } else { // 산소 게이지가 줄어 빨개짐 → 위로
      var f = 1 - u * 0.85, gx2 = x + 70, gy2 = y + 64, col = f > 0.45 ? P.teal : P.danger;
      c.beginPath(); c.arc(gx2, gy2, 30, 0, Math.PI * 2); c.fillStyle = '#3E2719'; c.fill();
      c.beginPath(); c.arc(gx2, gy2, 24, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); c.lineWidth = 8; c.strokeStyle = col; c.stroke();
      c.beginPath(); var na = -Math.PI / 2 + 0.42 * Math.PI * 2; c.moveTo(gx2 + Math.cos(na) * 17, gy2 + Math.sin(na) * 17); c.lineTo(gx2 + Math.cos(na) * 31, gy2 + Math.sin(na) * 31); c.lineWidth = 4; c.strokeStyle = P.hl; c.stroke();
      text(String(Math.round(f * 60)), gx2, gy2, 16, f > 0.45 ? P.hl : P.danger, 'center', 900, 3);
      if (f <= 0.45 && Math.sin(t * 14) > 0) { c.beginPath(); c.arc(gx2, gy2, 34, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = P.danger; c.stroke(); }
      // 위로 화살표 + 캠프 깃발
      var ay = y + 100 - (u * 40) % 40;
      c.beginPath(); c.moveTo(x + 150, ay - 14); c.lineTo(x + 166, ay + 4); c.lineTo(x + 134, ay + 4); c.closePath(); c.fillStyle = P.hl; c.fill();
      c.beginPath(); c.moveTo(x + 150, y + 16); c.lineTo(x + 150, y + 40); c.lineWidth = 3; c.strokeStyle = P.hl; c.stroke();
      c.beginPath(); c.moveTo(x + 150, y + 16); c.lineTo(x + 168, y + 22); c.lineTo(x + 150, y + 28); c.fillStyle = P.teal; c.fill();
    }
    c.globalAlpha = 1;
  }

  // ───── 화면들 ─────
  function drawCamp(S) {
    var cx = 180;
    // 제목
    // 회의 #14: 왼쪽 위 「게임랜드」 (shared/home.svg) → 제목 판은 그 아래로
    homeBtn(S, 'hub', 12, 12, '게임랜드', 112);
    panel(26, 64, 308, 72, 18, P.deep);
    text('버기 땅굴 탐험대', cx, 92, 28, P.sand, 'center', 900, 4);
    text('Buggi Dig · ' + C.version, cx, 120, 12, P.terra, 'center', 800);
    // 기록
    text('코인 ' + S.coins + '  ·  최고 ' + S.bestDepth + 'm  ·  최고 정산 ' + S.bestPay, cx, 154, 13, P.deep, 'center', 900);
    // 표하슬핑 소품 카드 (캠프)
    var pk = S.pyo && S.pyo.t > 0 ? S.pyo.kind : 'good';
    drawPyoCard(S, 262, 178, 84, pk, 1, true);
    // 오늘의 지층 (v0.2): 하루 한 지층, 모두 같은 조건(강화 없음)
    // v0.2.1: 하루 첫 판만 오늘 기록, 같은 날 다시 하기는 연습
    var dr = S.dailyRec, best = dr && dr.best, ny = G.daily.isNewYear(dr && dr.date);
    var ds = S.dailySaved && dr && S.dailySaved.daily === dr.date && !best ? S.dailySaved : null;   // v0.2.2: 끊긴 공식 판
    var dsub = ds ? '오늘 기록 판 이어하기 · ' + ds.py + 'm · 보석 ' + ds.bag.length : best ? '오늘 기록 ' + (best.ok === false ? '귀환 못 함' : best.score + '점 · ' + best.depth + 'm') + ' · 다시 하면 연습'
      : '하루 첫 판이 오늘 기록 · 모두 같은 조건';   // v0.2.3: 시작만 한 판은 「도전함」 아님 (끝난 판만 기록)
    button(S, 'daily', 30, 334, 300, 58, ny ? '☀ 새해 첫 지층' : '☀ 오늘의 지층', { fill: P.gold, size: 20, sub: dsub, subColor: P.deep });
    // 아래 판
    panel(14, 402, 332, 228, 18, 'rgba(90,58,41,.94)');
    var sv = !!S.saved, yy = sv ? 526 : 492, yb = sv ? 578 : 568;
    if (sv) {
      button(S, 'continue', 30, 414, 300, 56, '이어하기', { fill: P.teal, size: 22, sub: S.saved.py + 'm · 산소 ' + S.saved.o2 + ' · 보석 ' + S.saved.bag.length, subColor: P.ink });
      button(S, 'abandon', 30, 476, 300, 44, '새로 출발 (지금 판 보석은 잃어요)', { size: 13, fill: P.sand });
    } else button(S, 'start', 30, 418, 300, 64, '출발!', { fill: P.teal, size: 26 });
    button(S, 'shop', 30, yy, 146, sv ? 46 : 50, '강화', { size: 18, fill: P.gold });
    button(S, 'dex', 184, yy, 146, sv ? 46 : 50, '도감 ' + S.dex.filter(Boolean).length + '/12', { size: 18, fill: P.sand });
    button(S, 'shake', 30, yb, 146, sv ? 44 : 48, '흔들림 ' + (G.settings.shake === 'on' ? '켬' : '끔'), { size: 15 });
    button(S, 'mute', 184, yb, 146, sv ? 44 : 48, G.audio.isMuted() ? '소리 끔' : '소리 켬', { size: 15 });
  }

  function drawShop(S) {
    c.fillStyle = 'rgba(42,26,18,.75)'; c.fillRect(0, 0, C.W, C.H);
    panel(14, 24, 332, 596, 18, P.deep);
    text('캠프 강화', 180, 54, 24, P.sand, 'center', 900, 4);
    text('코인 ' + S.coins, 180, 82, 15, P.gold, 'center', 900, 3);
    var keys = ['o2', 'pick', 'helm'];
    keys.forEach(function (k, n) {
      var u = C.upgrades[k], lv = S.upg[k], y = 102 + n * 148;
      panel(28, y, 304, 136, 14, '#7A4A33');
      // 아이콘
      var ix = 66, iy = y + 46;
      if (k === 'o2') { rr(ix - 14, iy - 22, 28, 44, 10); c.fillStyle = P.teal; c.fill(); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = P.hl; c.fillRect(ix - 5, iy - 30, 10, 9); c.strokeRect(ix - 5, iy - 30, 10, 9); }
      else if (k === 'pick') { c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = '#8E5A39'; c.beginPath(); c.moveTo(ix - 14, iy + 20); c.lineTo(ix + 10, iy - 16); c.stroke(); c.lineWidth = 7; c.strokeStyle = '#C9C2BA'; c.beginPath(); c.moveTo(ix - 14, iy - 22); c.quadraticCurveTo(ix + 10, iy - 26, ix + 24, iy - 2); c.stroke(); c.lineCap = 'butt'; }
      else helmetIcon(ix, iy + 6, 22);
      text(u.name, 152, y + 24, 19, P.hl, 'left', 900, 3);
      for (var p = 0; p < u.max; p++) { rr(152 + p * 26, y + 42, 22, 10, 5); c.fillStyle = p < lv ? P.gold : 'rgba(0,0,0,.35)'; c.fill(); }
      text(lv >= u.max ? '최고 레벨!' : 'Lv' + (lv + 1) + ': ' + u.desc[lv], 152, y + 70, 13, P.sand, 'left', 800);
      if (lv < u.max) {
        var cost = u.cost[lv], can = S.coins >= cost;
        button(S, 'buy:' + k, 152, y + 86, 164, 44, '코인 ' + cost, { fill: can ? P.teal : '#9C8676', size: 17, disabled: !can });
      } else text('✓', 230, y + 106, 24, P.gold, 'center', 900, 3);
      if (lv > 0) text('지금: ' + u.desc[lv - 1], 66, y + 112, 10, P.sand, 'center', 800);
    });
    button(S, 'back', 100, 552, 160, 50, '캠프로', { fill: P.sand, size: 18 });
  }

  function drawDex(S) {
    c.fillStyle = 'rgba(42,26,18,.75)'; c.fillRect(0, 0, C.W, C.H);
    panel(14, 24, 332, 596, 18, P.deep);
    text('보석 도감', 180, 54, 24, P.sand, 'center', 900, 4);
    text(S.dex.filter(Boolean).length + ' / 12 · 깊이마다 희귀 보석', 180, 80, 13, P.terra, 'center', 800);
    for (var i = 0; i < 12; i++) {
      var col = i % 3, row = (i / 3) | 0, x = 30 + col * 102, y = 98 + row * 104, got = S.dex[i], r = C.rares[i];
      panel(x, y, 94, 96, 12, got ? '#7A4A33' : '#3E2719');
      text(C.zones[r.zone].name, x + 47, y + 12, 10, P.sand, 'center', 800);
      if (got) { drawGem(x + 47, y + 46, 17, r.c, true); text(r.name, x + 47, y + 82, 11, P.hl, 'center', 900); }
      else {
        gemPath(C.gems[r.c].shape, x + 47, y + 46, 17); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill();
        text('?', x + 47, y + 47, 22, P.sand, 'center', 900);
        text('???', x + 47, y + 82, 11, 'rgba(242,214,162,.6)', 'center', 900);
      }
    }
    text('최고 깊이 ' + S.bestDepth + 'm  ·  최고 정산 ' + S.bestPay + '  ·  탐험 ' + S.runs + '번', 180, 524, 12, P.sand, 'center', 800);
    button(S, 'back', 100, 552, 160, 50, '캠프로', { fill: P.sand, size: 18 });
  }

  function drawSettle(S) {
    var R = S.result, t = S.settleT;
    c.fillStyle = 'rgba(42,26,18,.55)'; c.fillRect(0, 0, C.W, C.H);
    panel(14, 110, 332, 510, 18, P.deep);
    text('귀환 성공!', 180, 140, 26, P.teal, 'center', 900, 4);
    var gems = S.run.bag, per = 0.09, shown = Math.min(gems.length, Math.floor(Math.max(0, t - 0.3) / per));
    var cols = 9, gs = 30;
    for (var i = 0; i < gems.length; i++) {
      var x = 42 + (i % cols) * gs, y = 180 + Math.floor(i / cols) * gs;
      if (i >= 40) break;
      var gm = gemOf(gems[i].g);
      drawGem(x, y, 10, gm.c, gm.rare, i < shown ? 1 : 0.15);
    }
    var run = 0; for (var k = 0; k < shown; k++) run += gems[k].v;
    var rowsH = Math.ceil(Math.min(gems.length, 40) / cols) * gs, y0 = 180 + rowsH + 6;
    text('보석 값', 70, y0 + 10, 15, P.sand, 'left', 800);
    text(String(run), 290, y0 + 10, 24, P.hl, 'right', 900, 3);
    var tm = S.settleMultAt;
    if (t > tm) {
      var u = Math.min(1, (t - tm) / 0.35), sc = u < 1 ? 2.2 - u * 1.2 : 1;
      c.save(); c.translate(180, y0 + 58); c.scale(sc, sc);
      text('× ' + (Math.round(R.mult * 10) / 10).toFixed(1), 0, 0, 40, R.mult > 1 ? P.gold : P.sand, 'center', 900, 5);
      c.restore();
      if (R.sets) text('세트 ' + R.sets + '개', 180, y0 + 90, 12, P.terra, 'center', 800);
    }
    var daily = !!S.run.daily;
    if (t > tm + 0.6) {
      var u2 = Math.min(1, (t - tm - 0.6) / 0.6), shownCoins = Math.round(R.coins * u2 * (2 - u2));
      panel(60, y0 + 104, 240, 58, 14, '#7a3b1f');
      text(daily ? (S.run.practice ? '연습 ' : '오늘 ') + shownCoins + '점' : '+' + shownCoins + ' 코인', 180, y0 + 134, 30, P.gold, 'center', 900, 4);
    }
    if (t > tm + 1.3) {
      var ly = y0 + 180;
      (S.settleNotes || []).forEach(function (n, j) { text(n, 180, ly + j * 22, 14, j === 0 && S.newDexNames.length ? P.gold : P.sand, 'center', 900, 3); });
      resultButtons(S, daily);
    } else text('화면을 누르면 건너뛰기', 180, 590, 12, 'rgba(242,214,162,.6)', 'center', 800);
    drawPyoCard(S, 262, 18, 84, S.pyo ? S.pyo.kind : 'good', 1, true);
  }

  function drawFail(S) {
    var R = S.result, t = S.settleT;
    c.fillStyle = 'rgba(42,26,18,.6)'; c.fillRect(0, 0, C.W, C.H);
    panel(14, 120, 332, 500, 18, P.deep);
    text(S.run.cause === 'heart' ? '낙석에 하트를 다 잃었어요' : S.run.cause === 'giveup' ? '탐험을 포기했어요' : '산소가 바닥났어요', 180, 152, 21, '#FFB3BD', 'center', 900, 4);
    text('구조대 밧줄로 캠프에 돌아왔어요', 180, 180, 13, P.sand, 'center', 800);
    var gems = S.run.bag;
    for (var i = 0; i < Math.min(gems.length, 36); i++) {
      var x = 42 + (i % 9) * 30, y = 218 + Math.floor(i / 9) * 30, gm = gemOf(gems[i].g);
      drawGem(x, y, 10, gm.c, gm.rare, 0.3);
    }
    var y0 = 218 + Math.ceil(Math.min(gems.length, 36) / 9) * 30 + (gems.length ? 4 : 0);
    c.lineWidth = 3; c.strokeStyle = P.danger;
    for (var rw = 0; rw < Math.ceil(Math.min(gems.length, 36) / 9); rw++) {   // 줄마다 빨간 줄 (잃음)
      var n = Math.min(9, gems.length - rw * 9), ly = 218 + rw * 30;
      c.beginPath(); c.moveTo(28, ly + 2); c.lineTo(56 + (n - 1) * 30, ly - 2); c.stroke();
    }
    text('보석 ' + gems.length + '개 · 값 ' + R.lost + ' × ' + R.lostMult.toFixed(1) + ' 모두 잃음', 180, y0 + 14, 14, P.hl, 'center', 900, 3);
    text('이번 판 보상 없음', 180, y0 + 40, 13, P.sand, 'center', 800);
    text('닿은 깊이 ' + R.depth + 'm' + (S.run.daily ? (S.run.practice ? ' · 연습 판(기록 안 됨)' : ' · 오늘 기록: 귀환 못 함') : ' (기록은 귀환해야 남아요)'), 180, y0 + 64, 12, P.sand, 'center', 800);
    text('다음엔: 위쪽 「귀환 필요」 숫자보다 산소가 많을 때 돌아가요', 180, y0 + 92, 11, P.teal, 'center', 800);
    drawPyoCard(S, 262, 22, 84, 'sorry', 1, true);
    if (t > 0.6) resultButtons(S, !!S.run.daily);
  }
  /** 결과 버튼: 일반 = 다시 출발·캠프로, 오늘의 지층 = 다시 도전·공유·캠프로 */
  function resultButtons(S, daily) {
    if (daily && S.run.practice) {   // 연습 판: 기록·공유 없음
      text('☀ 오늘의 지층 ' + S.run.daily.slice(5).replace('-', '/') + ' · 연습 (기록·공유 안 됨)', 180, 532, 12, P.gold, 'center', 900, 3);
      button(S, 'again', 30, 548, 146, 56, '다시 연습', { fill: P.teal, size: 19 });
      button(S, 'toCamp', 184, 548, 146, 56, '캠프로', { fill: P.sand, size: 19 });
      return;
    }
    if (daily) {
      text('☀ 오늘의 지층 ' + S.run.daily.slice(5).replace('-', '/') + ' · 오늘 기록 (다시 하면 연습)', 180, 532, 12, P.gold, 'center', 900, 3);
      button(S, 'again', 26, 548, 98, 56, '연습하기', { fill: P.teal, size: 16 });
      button(S, 'share', 131, 548, 98, 56, '공유', { fill: P.gold, size: 19 });
      button(S, 'toCamp', 236, 548, 98, 56, '캠프로', { fill: P.sand, size: 16 });
      if (S.shareMsg && S.shareMsg.t > 0 && S.shareMsg.s) {
        var a = Math.min(1, S.shareMsg.t * 3);
        c.globalAlpha = a; panel(70, 486, 220, 36, 12, P.teal); text(S.shareMsg.s, 180, 504, 14, P.ink, 'center', 900); c.globalAlpha = 1;
      }
      return;
    }
    button(S, 'again', 30, 548, 146, 56, '다시 출발', { fill: P.teal, size: 19 });
    button(S, 'toCamp', 184, 548, 146, 56, '캠프로', { fill: P.sand, size: 19 });
  }

  function drawPause(S) {
    c.fillStyle = 'rgba(42,26,18,.72)'; c.fillRect(0, 0, C.W, C.H);
    panel(40, 130, 280, 400, 18, P.deep);
    text('잠깐 쉬어요', 180, 166, 24, P.sand, 'center', 900, 4);
    button(S, 'resume', 64, 196, 232, 58, '계속하기', { fill: P.teal, size: 21 });
    button(S, 'shake', 64, 266, 112, 48, '흔들림 ' + (G.settings.shake === 'on' ? '켬' : '끔'), { size: 15 });
    button(S, 'mute', 184, 266, 112, 48, G.audio.isMuted() ? '소리 끔' : '소리 켬', { size: 15 });
    button(S, 'giveup', 64, 326, 232, 52, S.giveArm > 0 ? '한 번 더 누르면 포기' : '포기하고 캠프로', { fill: S.giveArm > 0 ? P.danger : P.sand, size: 16, sub: '가방 보석은 잃어요', subColor: P.ink });
    var dly = S.run && S.run.daily;
    var prc = dly && S.run.practice;
    var late = dly && !prc && S.run.daily !== G.daily.today();   // v0.2.4: 날짜가 바뀐 공식 판은 나가면 끝남
    homeBtn(S, 'hub', 52, 392, prc || late ? '게임랜드로' : '게임랜드로 (판은 저장돼요)', 256);   // 회의 #14: 맨 아래 줄 (연습·날짜 바뀜은 아래 안내 글)
    if (late) {   // v0.2.4 (회의 #14): 판 시작 날짜 ≠ 오늘 → 나가면 바로 귀환 못 함 (끝까지 하면 시작한 날 기록)
      text('날짜가 바뀌었어요. 나가면 이 판은', 180, 462, 12, P.gold, 'center', 800);
      text('「귀환 못 함」이 돼요 (끝까지 하면 ' + (+S.run.daily.slice(5, 7)) + '/' + (+S.run.daily.slice(8)) + ' 기록)', 180, 480, 12, P.gold, 'center', 800);
    } else if (dly && !prc) {   // v0.2.3: 실제 동작 — 같은 날엔 이어하기, 날짜가 넘어가면 귀환 못 함 0점
      text('오늘 안에 다시 오면 이 판을 이어서 해요', 180, 462, 12, P.sand, 'center', 800);
      text('자정이 지나면 「귀환 못 함」 0점으로 끝나요', 180, 480, 12, P.gold, 'center', 800);
    } else text(prc ? '연습 판은 저장 안 돼요 · 나가면 사라져요' : '다시 오면 「이어하기」로 계속해요', 180, 470, 12, P.sand, 'center', 800);
    text('조작: 스와이프·칸 누르기 / 방향키·WASD', 180, 504, 11, 'rgba(242,214,162,.7)', 'center', 800);
  }

  function frame(S) {
    S.buttons = [];
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#2A1F2E'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    c.save(); rr(0, 0, C.W, C.H, 0); c.clip();
    var sh = G.fx.shakeOffset();
    c.save(); c.translate(sh[0], sh[1]);
    var camY = Math.round(S.cam);
    drawSky(S, camY);
    drawWorld(S, camY);
    if (S.run && S.screen === 'dive' && K.danger(S.run, S.run.py * COLS + S.run.px)) {   // 버기 칸 위험 표시는 버기 밑에
      c.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(S.time * 12)); c.fillStyle = P.danger;
      c.fillRect(GX + S.run.px * CELL + 2, S.run.py * CELL - camY + 2, CELL - 4, CELL - 4); c.globalAlpha = 1;
    }
    var pp = S.run ? drawPlayer(S, camY) : [180, 300];
    if (S.run && S.screen !== 'camp') drawDark(S, camY, pp[0], pp[1]);
    if (S.run && S.screen === 'dive') drawDanger(S, camY);
    c.restore();
    G.fx.draw(c, FONT);
    if (S.screen === 'dive' && S.run) {
      drawHud(S);
      if (S.pyo && S.pyo.t > 0) { var pa = Math.min(1, S.pyo.t * 4, (S.pyo.max - S.pyo.t) * 6 + 0.01); drawPyoCard(S, 282, 104, 70, S.pyo.kind, Math.min(1, pa)); }
      if (S.onboard && S.onboard.t < C.onboardSec) drawOnboard(S);
      if (S.paused) drawPause(S);
    } else if (S.screen === 'camp') drawCamp(S);
    else if (S.screen === 'shop') drawShop(S);
    else if (S.screen === 'dex') drawDex(S);
    else if (S.screen === 'settle') drawSettle(S);
    else if (S.screen === 'fail') drawFail(S);
    G.fx.drawFlash(c, C.W, C.H);
    c.restore();
  }

  G.render = {
    init: init, resize: resize, frame: frame, toLogical: toLogical,
    cellCenter: function (x, y, camY) { return [GX + x * CELL + CELL / 2, y * CELL + CELL / 2 - camY]; },
    drawGem: function (cx, x, y, s, col, rare) { var old = c; c = cx; drawGem(x, y, s, col, rare); c = old; },
    gemOf: gemOf, bagSlot: function (run, k) { return [bagSlotX(run, k), 60]; },
    ctx: function () { return c; }
  };
})();

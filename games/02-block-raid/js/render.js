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
  /** (v0.4) 지금 화면의 스테이지 테마 */
  var curTheme = C.stages[0].theme;
  function themeOf(S) {
    var st = S.run ? S.run.stage : S.screen === 'map' && S.sel ? S.sel : S.screen === 'clear' && S.clearInfo ? S.clearInfo.stage : 1;
    return C.stages[(st || 1) - 1].theme;
  }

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
    else if (id === 'frost') { c.fillStyle = '#bfe8ff'; rr(x - s * 0.7, y - s * 0.5, s * 1.4, s * 1.2, s * 0.4); c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke(); iconSnow(x, y + s * 0.1, s * 0.5, '#3466c4'); }
    else if (id === 'ember') { c.fillStyle = '#b8742c'; c.beginPath(); c.ellipse(x, y + s * 0.3, s * 0.8, s * 0.6, 0, 0, 7); c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke(); iconFire(x, y - s * 0.2, s * 0.6, '#ff7a1a'); }
    else if (id === 'shell') { c.fillStyle = '#ffd1c2'; c.beginPath(); c.moveTo(x - s * 0.9, y + s * 0.6); c.quadraticCurveTo(x, y - s * 1.3, x + s * 0.9, y + s * 0.6); c.closePath(); c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke(); c.beginPath(); for (var q = -2; q <= 2; q++) { c.moveTo(x, y + s * 0.6); c.lineTo(x + q * s * 0.35, y - s * 0.3); } c.stroke(); }
    else if (id === 'feather') { c.fillStyle = '#fff2b0'; c.beginPath(); c.ellipse(x, y, s * 0.35, s * 0.95, 0.6, 0, 7); c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke(); c.beginPath(); c.moveTo(x - s * 0.6, y + s * 0.8); c.lineTo(x + s * 0.5, y - s * 0.7); c.stroke(); }
    else if (id === 'starlamp') { c.fillStyle = '#c99bff'; rr(x - s * 0.55, y - s * 0.6, s * 1.1, s * 1.4, s * 0.3); c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke(); iconStar(x, y + s * 0.1, s * 0.45, '#fff2b0'); }
  }

  /** (v0.4) 스테이지 칸: 용암·방울·잠금 */
  function drawSpecial(x, y, s, col, t) {
    var r = s * 0.2;
    if (col === 5) {   // 용암: 주황 일렁임
      var gl = 0.5 + 0.5 * Math.sin(t * 4 + x * 0.1 + y * 0.07);
      rr(x + 1, y + 1, s - 2, s - 2, r); c.fillStyle = '#7a1c08'; c.fill();
      rr(x + 3, y + 3, s - 6, s - 6, r * 0.8); c.fillStyle = gl > 0.5 ? '#ff7a1a' : '#ff5a12'; c.fill();
      c.fillStyle = 'rgba(255,230,120,' + (0.35 + 0.4 * gl) + ')';
      c.beginPath(); c.arc(x + s * 0.35, y + s * 0.4, s * 0.12, 0, 7); c.arc(x + s * 0.66, y + s * 0.62, s * 0.09, 0, 7); c.fill();
      c.lineWidth = Math.max(1, s * 0.05); c.strokeStyle = P.ink; rr(x + 1, y + 1, s - 2, s - 2, r); c.stroke();
    } else if (col === 6) {   // 방울
      c.beginPath(); c.arc(x + s / 2, y + s / 2, s * 0.42, 0, 7); c.fillStyle = 'rgba(127,227,255,.35)'; c.fill();
      c.lineWidth = Math.max(1, s * 0.06); c.strokeStyle = '#bff3ff'; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(x + s * 0.36, y + s * 0.34, s * 0.1, s * 0.07, -0.6, 0, 7); c.fill();
    } else if (col === 7) {   // 잠금: 돌 + 자물쇠
      rr(x + 1, y + 1, s - 2, s - 2, r); c.fillStyle = '#4a4f66'; c.fill();
      c.lineWidth = Math.max(1, s * 0.05); c.strokeStyle = P.ink; c.stroke();
      var cx = x + s / 2, cy = y + s / 2;
      c.lineWidth = s * 0.08; c.strokeStyle = '#c7cbe0'; c.beginPath(); c.arc(cx, cy - s * 0.06, s * 0.14, Math.PI, 0); c.stroke();
      rr(cx - s * 0.2, cy - s * 0.06, s * 0.4, s * 0.3, s * 0.05); c.fillStyle = '#ffd84a'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke();
      c.fillStyle = P.ink; c.fillRect(cx - s * 0.025, cy + s * 0.02, s * 0.05, s * 0.12);
    }
  }
  function iconBomb(x, y, s) {
    c.fillStyle = '#1a1a22'; c.beginPath(); c.arc(x, y + s * 0.15, s * 0.8, 0, 7); c.fill();
    c.lineWidth = 1.2; c.strokeStyle = '#fff2c4'; c.stroke();
    c.strokeStyle = '#ffd36b'; c.lineWidth = s * 0.22; c.beginPath(); c.moveTo(x + s * 0.4, y - s * 0.45); c.quadraticCurveTo(x + s * 0.8, y - s * 1.0, x + s * 1.1, y - s * 0.8); c.stroke();
    c.fillStyle = '#ff6b4a'; c.beginPath(); c.arc(x + s * 1.1, y - s * 0.85, s * 0.25, 0, 7); c.fill();
  }
  function iconKey(x, y, s, col) {
    c.strokeStyle = P.ink; c.lineWidth = s * 0.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - s * 0.2, y); c.lineTo(x + s * 0.95, y); c.moveTo(x + s * 0.7, y); c.lineTo(x + s * 0.7, y + s * 0.4); c.stroke();
    c.strokeStyle = col || '#ffd84a'; c.lineWidth = s * 0.28;
    c.beginPath(); c.moveTo(x - s * 0.2, y); c.lineTo(x + s * 0.95, y); c.moveTo(x + s * 0.7, y); c.lineTo(x + s * 0.7, y + s * 0.4); c.stroke();
    c.beginPath(); c.arc(x - s * 0.55, y, s * 0.42, 0, 7); c.fillStyle = col || '#ffd84a'; c.fill(); c.lineWidth = 1.3; c.strokeStyle = P.ink; c.stroke();
    c.fillStyle = P.ink; c.beginPath(); c.arc(x - s * 0.55, y, s * 0.13, 0, 7); c.fill();
    c.lineCap = 'butt';
  }
  function iconSnow(x, y, s, col) {
    c.strokeStyle = col || '#eaf6ff'; c.lineWidth = Math.max(1.2, s * 0.18); c.lineCap = 'round';
    for (var k = 0; k < 3; k++) { var a = k * Math.PI / 3; c.beginPath(); c.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); c.stroke(); }
    c.lineCap = 'butt';
  }
  /** 얼음 덮개: 반투명 하늘색 + 모서리 금 */
  function iceOver(x, y, s) {
    rr(x + 1, y + 1, s - 2, s - 2, s * 0.2); c.fillStyle = 'rgba(200,240,255,.55)'; c.fill();
    c.lineWidth = 2; c.strokeStyle = '#eaf8ff'; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x + s * 0.2, y + s * 0.3); c.lineTo(x + s * 0.4, y + s * 0.18); c.moveTo(x + s * 0.62, y + s * 0.8); c.lineTo(x + s * 0.82, y + s * 0.64); c.stroke();
    iconSnow(x + s * 0.78, y + s * 0.24, s * 0.1, '#ffffff');
  }
  function drawCell(x, y, s, col, alpha, ice, mark) {
    if (col >= 5) { if (alpha !== undefined) c.globalAlpha = alpha; drawSpecial(x, y, s, col, G.S ? G.S.time : 0); c.globalAlpha = 1; return; }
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
    if (mark === 1) { c.fillStyle = 'rgba(16,21,28,.55)'; rr(x + s * 0.18, y + s * 0.18, s * 0.64, s * 0.64, s * 0.2); c.fill(); iconBomb(ix - s * 0.04, iy + s * 0.02, s * 0.24); }
    else if (mark === 2) { c.fillStyle = 'rgba(16,21,28,.55)'; rr(x + s * 0.16, y + s * 0.2, s * 0.68, s * 0.6, s * 0.2); c.fill(); iconKey(ix + s * 0.04, iy, s * 0.24); }
    if (ice) iceOver(x, y, s);
    c.globalAlpha = 1;
  }
  function drawPiece(piece, cx, cy, s, alpha) {
    var sh = K.SHAPES[piece.s];
    var x0 = cx - sh.wd * s / 2, y0 = cy - sh.ht * s / 2;
    for (var k = 0; k < sh.c.length; k++) drawCell(x0 + sh.c[k][0] * s, y0 + sh.c[k][1] * s, s, piece.c, alpha, 0, piece.b === k ? 1 : piece.k === k ? 2 : 0);
  }

  // ───── 캐릭터·몬스터 ─────
  var MCOL = { bat: ['#9a83e0', '#6b55b5'], ink: ['#4a5bb0', '#2d3a80'], crab: ['#ef7f63', '#b8523d'], knight: ['#b9c3d6', '#7c879e'], dragon: ['#c9455d', '#8a2338'],
    snowbird: ['#d9f1ff', '#8cc4e8'], frostink: ['#7fc6ef', '#3f86b8'], icecrab: ['#a8dcf5', '#5b9fc9'], icicle: ['#e6f6ff', '#9cc7e0'], frostbear: ['#f2fbff', '#9ccbe6'],
    moth: ['#ffb070', '#c76a2a'], magma: ['#ff6a2a', '#a8320e'], ashcrab: ['#6b5a55', '#3e322e'], obsidian: ['#3a3048', '#1f1828'], lavatoad: ['#d9542a', '#8a2a10'],
    jelly: ['#ffb3de', '#c46aa0'], squidink: ['#3a4a7a', '#1f2a4d'], shellcrab: ['#ffc7a0', '#c98656'], coral: ['#ff8a8a', '#c05050'], octo: ['#b07ae0', '#6b3fa0'],
    kite: ['#ffe680', '#c9a830'], cloudink: ['#8a94b8', '#59617f'], windcrab: ['#9be0d0', '#56a090'], gargoyle: ['#a0a4b8', '#676b80'], hawk: ['#ffd36b', '#b8862a'],
    shadowbat: ['#5a4a7a', '#33284d'], voidink: ['#2e2a4a', '#17142a'], bonecrab: ['#e8e2d0', '#a8a08a'], darkknight: ['#3a3450', '#1c1828'], king: ['#4a2e6a', '#24143a'] };
  var STAGE_ACC = ['', 'ice', 'fire', 'sea', 'sky', 'dark'];
  /** (v0.4) 스테이지 장식: 얼음 결정·불꽃 머리·지느러미·날개·뿔 */
  function accessory(acc, t, big) {
    var k = big ? 1.3 : 1;
    if (acc === 'ice') { for (var i = -1; i <= 1; i++) blob(function () { c.beginPath(); c.moveTo(i * 14 * k - 5, -26 * k); c.lineTo(i * 14 * k, -44 * k - (i ? 0 : 8)); c.lineTo(i * 14 * k + 5, -26 * k); c.closePath(); }, '#e6f8ff'); }
    else if (acc === 'fire') { var fl = Math.sin(t * 8) * 3; c.save(); c.translate(0, -30 * k); iconFire(0, -fl, 12 * k, '#ffb547'); iconFire(0, -fl + 4, 7 * k, '#fff2c4'); c.restore(); }
    else if (acc === 'sea') { c.strokeStyle = '#bff3ff'; c.lineWidth = 1.5; for (var b = 0; b < 3; b++) { var yy = -30 - ((t * 20 + b * 12) % 36); c.beginPath(); c.arc(24 + b * 5, yy, 2.5 + b, 0, 7); c.stroke(); } }
    else if (acc === 'sky') { for (var sd = -1; sd <= 1; sd += 2) { c.save(); c.scale(sd, 1); blob(function () { c.beginPath(); c.moveTo(26 * k, -6); c.quadraticCurveTo(52 * k, -30 - Math.sin(t * 6) * 6, 60 * k, -8); c.quadraticCurveTo(46 * k, -4, 30 * k, 6); c.closePath(); }, '#fff8dc'); c.restore(); } }
    else if (acc === 'dark') { for (var h = -1; h <= 1; h += 2) blob(function () { c.beginPath(); c.moveTo(h * 14 * k, -24 * k); c.quadraticCurveTo(h * 30 * k, -40 * k, h * 24 * k, -52 * k); c.lineTo(h * 8 * k, -28 * k); c.closePath(); }, '#2a1d44'); }
  }
  function eyes(x, y, gap, r, angry) {
    for (var e = -1; e <= 1; e += 2) {
      c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x + e * gap, y, r, 0, 7); c.fill();
      c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
      c.fillStyle = P.ink; c.beginPath(); c.arc(x + e * (gap - 1), y + 1, r * 0.5, 0, 7); c.fill();
    }
    if (angry) { c.lineWidth = 3; c.beginPath(); c.moveTo(x - gap - r, y - r - 3); c.lineTo(x - gap + r, y - r + 2); c.moveTo(x + gap + r, y - r - 3); c.lineTo(x + gap - r, y - r + 2); c.stroke(); }
  }
  var flashK = 0;   // (v0.5) 명중 흰 번쩍임 세기 (0~1). drawMonster 동안만
  function blob(fn, fill, dark) {
    c.save(); c.translate(3, 4); fn(); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill(); c.restore();
    fn(); c.fillStyle = fill; c.fill();
    if (flashK > 0) { c.fillStyle = 'rgba(255,255,255,' + flashK + ')'; c.fill(); }
    c.lineWidth = 2.5; c.strokeStyle = P.ink; c.stroke();
  }
  function drawMonster(id, x, y, t, hit, boss, form, stage) {
    var col = MCOL[id] || MCOL.bat, bob = Math.sin(t * 2.2) * 3;
    form = form || id;
    var acc = STAGE_ACC[(stage || 1) - 1];
    c.save(); c.translate(x, y + bob);
    if (hit > 0) c.translate(Math.sin(hit * 60) * 4, 0);
    if (acc && form !== 'bat' && ['bear', 'toad', 'octo', 'hawk', 'king'].indexOf(form) < 0 && acc !== 'sky') accessory(acc, t);
    if (form === 'bear') {   // 서리 종이곰
      blob(function () { c.beginPath(); c.arc(-30, -30, 13, 0, 7); }, col[1]); blob(function () { c.beginPath(); c.arc(30, -30, 13, 0, 7); }, col[1]);
      blob(function () { c.beginPath(); c.ellipse(0, 6, 54, 44, 0, 0, 7); }, col[0]);
      blob(function () { c.beginPath(); c.ellipse(0, 20, 20, 14, 0, 0, 7); }, '#ffffff');
      c.fillStyle = P.ink; c.beginPath(); c.ellipse(0, 13, 7, 5, 0, 0, 7); c.fill();
      eyes(0, -6, 18, 7, true);
      accessory('ice', t, true);
    } else if (form === 'toad') {   // 용암 종이두꺼비
      var puff = Math.sin(t * 3) * 3;
      blob(function () { c.beginPath(); c.ellipse(0, 14, 62, 34 + puff, 0, 0, 7); }, col[0]);
      for (var w = 0; w < 5; w++) { c.fillStyle = '#ffb547'; c.beginPath(); c.arc(-40 + w * 20, 4 + (w % 2) * 14, 5, 0, 7); c.fill(); }
      blob(function () { c.beginPath(); c.arc(-26, -18, 14, 0, 7); }, col[0]); blob(function () { c.beginPath(); c.arc(26, -18, 14, 0, 7); }, col[0]);
      eyes(0, -18, 26, 8, true);
      c.strokeStyle = P.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, 26); c.quadraticCurveTo(0, 38, 30, 26); c.stroke();
      accessory('fire', t, true);
    } else if (form === 'octo') {   // 소용돌이 종이문어
      for (var a = 0; a < 6; a++) { var ax = -45 + a * 18; (function (ax, a) { blob(function () { c.beginPath(); c.moveTo(ax - 6, 10); c.quadraticCurveTo(ax + Math.sin(t * 3 + a) * 12, 40, ax + Math.sin(t * 3 + a + 1) * 10, 52); c.lineTo(ax + 8, 10); c.closePath(); }, col[1]); })(ax, a); }
      blob(function () { c.beginPath(); c.ellipse(0, -8, 46, 40, 0, 0, 7); }, col[0]);
      c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(-16, -26, 10, 6, -0.5, 0, 7); c.fill();
      eyes(0, -4, 16, 8, true);
      accessory('sea', t, true);
    } else if (form === 'hawk') {   // 번개 종이매
      var fl2 = Math.sin(t * 5) * 0.2;
      for (var sd3 = -1; sd3 <= 1; sd3 += 2) { c.save(); c.scale(sd3, 1); c.rotate(fl2); blob(function () { c.beginPath(); c.moveTo(18, -10); c.lineTo(76, -44); c.lineTo(66, -20); c.lineTo(78, -16); c.lineTo(62, 0); c.lineTo(70, 6); c.lineTo(24, 14); c.closePath(); }, col[1]); c.restore(); }
      blob(function () { c.beginPath(); c.ellipse(0, 0, 30, 38, 0, 0, 7); }, col[0]);
      blob(function () { c.beginPath(); c.moveTo(-8, 2); c.lineTo(0, 18); c.lineTo(8, 2); c.closePath(); }, P.lantern);
      eyes(0, -12, 12, 7, true);
      c.strokeStyle = '#fff2b0'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, -58); c.lineTo(4, -46); c.lineTo(-2, -44); c.lineTo(8, -32); c.stroke();
    } else if (form === 'king') {   // 그림자 종이왕
      blob(function () { c.beginPath(); c.moveTo(-60, 46); c.quadraticCurveTo(-50, -10, 0, -20); c.quadraticCurveTo(50, -10, 60, 46); c.quadraticCurveTo(0, 56, -60, 46); c.closePath(); }, col[1]);
      blob(function () { c.beginPath(); c.arc(0, -24, 28, 0, 7); }, col[0]);
      blob(function () { c.beginPath(); c.moveTo(-24, -44); c.lineTo(-20, -68); c.lineTo(-8, -52); c.lineTo(0, -72); c.lineTo(8, -52); c.lineTo(20, -68); c.lineTo(24, -44); c.closePath(); }, P.lantern);
      var gl2 = 0.6 + 0.4 * Math.sin(t * 4);
      c.fillStyle = 'rgba(201,155,255,' + gl2 + ')'; c.beginPath(); c.arc(-10, -24, 6, 0, 7); c.arc(10, -24, 6, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-10, -24, 2.5, 0, 7); c.arc(10, -24, 2.5, 0, 7); c.fill();
    } else if (form === 'bat') {
      var fl = Math.sin(t * 8) * 0.25;
      for (var sd = -1; sd <= 1; sd += 2) {
        c.save(); c.scale(sd, 1); c.rotate(fl);
        blob(function () { c.beginPath(); c.moveTo(14, -6); c.lineTo(58, -22); c.lineTo(52, 0); c.lineTo(42, -4); c.lineTo(38, 12); c.lineTo(28, 4); c.lineTo(18, 14); c.closePath(); }, col[1]);
        c.restore();
      }
      blob(function () { c.beginPath(); c.moveTo(-14, -26); c.lineTo(-8, -18); c.lineTo(8, -18); c.lineTo(14, -26); c.lineTo(22, 2); c.quadraticCurveTo(0, 30, -22, 2); c.closePath(); }, col[0]);
      eyes(0, -4, 8, 6, false);
    } else if (form === 'ink') {
      blob(function () {
        c.beginPath();
        for (var k = 0; k <= 24; k++) { var a = k / 24 * Math.PI * 2, r = 34 + Math.sin(a * 5 + t * 3) * 3 + (Math.sin(a) > 0.6 ? 6 : 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.85); }
        c.closePath();
      }, col[0]);
      c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(-12, -14, 8, 5, -0.5, 0, 7); c.fill();
      eyes(0, -2, 11, 7, true);
    } else if (form === 'crab') {
      var snip = Math.abs(Math.sin(t * 3)) * 0.4;
      for (var sd2 = -1; sd2 <= 1; sd2 += 2) {
        c.save(); c.translate(sd2 * 40, -18); c.scale(sd2, 1);
        blob(function () { c.beginPath(); c.moveTo(0, 0); c.lineTo(22, -20 - snip * 20); c.lineTo(10, 2); c.closePath(); }, P.paper);
        blob(function () { c.beginPath(); c.moveTo(0, 0); c.lineTo(24, 0 + snip * 14); c.lineTo(8, 8); c.closePath(); }, P.paper);
        c.restore();
      }
      blob(function () { c.beginPath(); c.ellipse(0, 4, 40, 26, 0, 0, 7); }, col[0]);
      eyes(0, -2, 12, 6, true);
    } else if (form === 'knight') {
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
    if (acc === 'sky' && form !== 'hawk') { c.save(); c.translate(0, 8); accessory('sky', t); c.restore(); }
    if (acc && form === 'bat' && acc !== 'sky') { c.save(); c.translate(0, 6); accessory(acc, t); c.restore(); }
    c.restore();
  }

  function bar(x, y, w, h, v, max, col, shown) {
    paper(x, y, w, h, h / 2, '#0e1328');
    var f = Math.max(0, Math.min(1, shown / max)), f2 = Math.max(0, Math.min(1, v / max));
    if (f > f2) { rr(x + 2, y + 2, (w - 4) * f, h - 4, (h - 4) / 2); c.fillStyle = '#fff6e5'; c.fill(); }
    if (f2 > 0) { rr(x + 2, y + 2, Math.max(h - 4, (w - 4) * Math.min(f, f2)), h - 4, (h - 4) / 2); c.fillStyle = col; c.fill(); }
  }

  /** 최고 기록 글 (전체 층 번호 → 「얼음 골짜기 3층」, 31 = 모두 정복) */
  function bestText(b, short) {
    if (!b) return '없음';
    var per = K.FLOORS, all = K.STAGE_N * per;
    if (b > all) return short ? '모두 정복!' : '6스테이지 모두 정복!';
    var st = Math.ceil(b / per), f = b - (st - 1) * per;
    return (short ? st + '-' + f : C.stages[st - 1].name + ' ' + f + '층');
  }

  // ───── 화면 ─────
  function background(t, th) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = th.sky[0]; c.fillRect(0, 0, cssW, cssH);
    c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    var g = c.createLinearGradient(0, 0, 0, C.H); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    c.fillStyle = g; c.fillRect(-offX / scale, -offY / scale, cssW / scale, cssH / scale);
    var calm = G.settings.shake !== 'on' ? 0.25 : 1;   // 흔들림 끔(움직임 줄이기)이면 장식도 천천히
    for (var k = 0; k < stars.length; k++) {
      var s = stars[k], x, y;
      if (th.deco === 'snow') {
        y = (s.y + t * (18 + s.r * 10) * calm) % 660 - 10; x = s.x + Math.sin(t * 0.8 + s.p) * 8;
        c.globalAlpha = 0.55; c.fillStyle = '#eaf6ff'; c.beginPath(); c.arc(x, y, s.r * 1.3, 0, 7); c.fill();
      } else if (th.deco === 'ember') {
        y = 650 - (s.y + t * (22 + s.r * 14) * calm) % 660; x = s.x + Math.sin(t * 1.5 + s.p) * 6;
        c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 3 + s.p); c.fillStyle = k % 3 ? '#ff9b3d' : '#ffd36b'; c.fillRect(x, y, s.r * 2, s.r * 2);
      } else if (th.deco === 'bubble') {
        y = 650 - (s.y + t * (14 + s.r * 8) * calm) % 660; x = s.x + Math.sin(t + s.p) * 5;
        c.globalAlpha = 0.35; c.strokeStyle = '#9fe9ff'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, s.r * 2.4, 0, 7); c.stroke();
      } else if (th.deco === 'cloud') {
        if (k % 5) { c.globalAlpha = 0.3 + 0.3 * Math.sin(t * 1.3 + s.p); c.fillStyle = '#fff8dc'; c.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6); continue; }
        x = (s.x + t * 8 * calm) % 420 - 60; y = s.y % 600;
        c.globalAlpha = 0.16; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, y, 34, 10, 0, 0, 7); c.ellipse(x + 18, y - 6, 20, 9, 0, 0, 7); c.fill();
      } else if (th.deco === 'fog') {
        if (k % 4) continue;
        x = (s.x + t * 6 * calm) % 440 - 40; y = s.y;
        c.globalAlpha = 0.1; c.fillStyle = '#8f6bd6'; c.beginPath(); c.ellipse(x, y, 60, 18, 0, 0, 7); c.fill();
      } else {
        c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.3 + s.p);
        c.fillStyle = P.paper; c.fillRect(s.x, s.y, s.r * 2, s.r * 2);
      }
    }
    c.globalAlpha = 1;
  }

  function hud(S, inGame) {
    var best = bestText(S.best, true);
    // 회의 #14: 집 버튼 40×32 → 44×44 (shared/home.svg). 처음 화면은 왼쪽 위 「게임랜드」 라벨, 판 중엔 아이콘(두 번 눌러 처음 화면 — 기존 동작)
    homeBtn(S, inGame ? 'menu' : 'hub', 12, 12, inGame ? '' : '게임랜드', 106);
    if (inGame && S.run) {
      var def = K.monsterDef(S.run);
      var sdf = K.stageDef(S.run);
      // (v0.5) 층 이름 띠: 스테이지 강조색 20% (얼음·바다처럼 비슷한 판도 한눈에 구분)
      c.font = '900 13px ' + FONT; var bw = Math.min(116, Math.max(100, c.measureText((S.run.hard ? '하드 ' : '') + sdf.name + ' ' + S.run.floor + '/5').width + 14));
      c.globalAlpha = 0.2; rr(112 - bw / 2, 7, bw, 36, 9); c.fillStyle = sdf.theme.accent; c.fill(); c.globalAlpha = 1;
      text((S.run.hard ? '하드 ' : '') + sdf.name + ' ' + S.run.floor + '/5', 112, 18, 13, S.run.hard ? '#ff9aa3' : P.paper, 'center', 900);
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
    else if (it.k === 'freeze') { c.fillStyle = '#bfe8ff'; rr(ix - 9, iy - 9, 18, 18, 4); c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke(); iconSnow(ix, iy, 6, '#3466c4'); }
    else if (it.k === 'lava' || it.k === 'bubble' || it.k === 'lock') drawSpecial(ix - 10, iy - 10, 20, it.k === 'lava' ? 5 : it.k === 'bubble' ? 6 : 7, S.time);
    else iconShield(ix, iy, 10, P.shieldDark);
    var label = { atk: '공격', junk: '방해', guard: '막기', freeze: '얼림', lava: '용암', bubble: '방울', lock: '잠금' }[it.k] || '?';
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
    var th = curTheme;
    paper(10, 48, 340, 150, 18, th.arena);
    c.save(); rr(10, 48, 340, 150, 18); c.clip();
    c.fillStyle = th.hill; c.beginPath(); c.moveTo(10, 170); c.quadraticCurveTo(90, 140, 180, 168); c.quadraticCurveTo(270, 190, 350, 160); c.lineTo(350, 200); c.lineTo(10, 200); c.fill();
    c.globalAlpha = 0.22; c.fillStyle = th.accent; c.beginPath(); c.arc(312, 72, 14, 0, 7); c.fill(); c.globalAlpha = 1;
    if (def.boss && run.monster.ph) { c.fillStyle = 'rgba(255,79,94,' + (0.08 + 0.05 * Math.sin(t * 4)) + ')'; c.fillRect(10, 48, 340, 150); }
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
    flashK = A.monFlash > 0 ? (G.settings.reduce ? 0.4 : 0.85) : 0;   // 80ms 흰색 (움직임 줄이기면 약하게)
    if (!(A.monDie <= 0 && S.monDead)) drawMonster(run.monster.id, mx + lunge, my, t, A.monHit, def.boss, def.form, run.stage);
    flashK = 0;
    if (def.phases && !S.monDead) {   // 보스 단계 점 (●●○)
      for (var pk = 0; pk <= def.phases.length; pk++) { c.beginPath(); c.arc(300 - def.phases.length * 7 + pk * 14, 172, 4.5, 0, 7); c.fillStyle = pk <= run.monster.ph ? P.danger : 'rgba(255,255,255,.25)'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke(); }
    }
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
    // 콤보 + (v0.4) 스테이지 시계 칩
    var chipY = envChip(S, 16, 54);
    if (run.combo >= 2) text('콤보 ' + run.combo, 22, chipY + 8, 14, P.lantern, 'left', 900, 3);
  }

  /** (v0.4) 용암·물결·바람 다음 차례 칩. 돌려주는 값 = 다음 줄 y */
  function envChip(S, x, y) {
    var run = S.run, items = [];
    var le = K.envIn(run, 'lavaEvery'), we = K.envIn(run, 'waveEvery'), wi = K.envIn(run, 'windEvery');
    if (le) items.push([5, '용암 번짐', le]);
    if (we && run.waveRow >= 0) items.push(['wave', '물결 ' + (run.waveRow + 1) + '번 줄', we]);
    if (wi) items.push(['wind', '바람 ' + ['↓', '→', '↑', '←'][run.wind || 0], wi]);
    for (var k = 0; k < items.length; k++) {
      var it = items[k], soon = it[2] <= 1, yy = y + k * 24;
      paper(x, yy, 118, 20, 10, soon ? '#ffd0d4' : P.paper);
      if (it[0] === 5) drawSpecial(x + 3, yy + 2, 16, 5, S.time);
      else if (it[0] === 'wave') { c.strokeStyle = '#1f6f9a'; c.lineWidth = 2.2; c.beginPath(); for (var w = 0; w <= 12; w++) c.lineTo(x + 4 + w, yy + 10 + Math.sin(w * 0.9 + S.time * 4) * 3); c.stroke(); }
      else { c.strokeStyle = '#4a5262'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 4, yy + 7); c.quadraticCurveTo(x + 14, yy + 3, x + 17, yy + 8); c.moveTo(x + 4, yy + 12); c.lineTo(x + 16, yy + 12); c.stroke(); }
      text(it[1], x + 24, yy + 10.5, 10, P.ink, 'left', 800);
      text(soon ? '다음!' : it[2] + '수', x + 113, yy + 10.5, 10, soon ? '#8a0f1f' : '#4a5262', 'right', 900);
    }
    return y + items.length * 24;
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
      if (id && K.reso(run, id)) {   // (v0.5) 공명 중: 금색 테두리 (방금 생겼으면 0.5초 반짝)
        var rk = S.anim.reso > 0 ? S.anim.reso / C.reso.fxSec : 0;
        c.lineWidth = 2.5 + rk * 2; c.strokeStyle = GOLD; rr(x - 1, y - 1, 36, 24, 8); c.stroke();
        if (rk > 0) { c.globalAlpha = rk * 0.5; c.fillStyle = GOLD; rr(x - 4, y - 4, 42, 30, 10); c.fill(); c.globalAlpha = 1; }
      }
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
    var th = curTheme;
    paper(bx - 6, by - 6, N * CELL + 12, N * CELL + 12, 14, th.board);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      rr(bx + x * CELL + 3, by + y * CELL + 3, CELL - 6, CELL - 6, 7); c.fillStyle = (x + y) % 2 ? th.cellA : th.cellB; c.fill();
    }
    // 물결 줄 표시 (판 왼쪽 화살표 + 줄 물빛)
    if (run.waveRow >= 0 && K.rule(run, 'waveEvery')) {
      var wy = by + run.waveRow * CELL, wsoon = K.envIn(run, 'waveEvery') <= 1;
      c.fillStyle = wsoon ? 'rgba(127,227,255,' + (0.14 + 0.08 * Math.sin(S.time * 6)) + ')' : 'rgba(127,227,255,.07)'; rr(bx, wy + 2, N * CELL, CELL - 4, 8); c.fill();
      c.fillStyle = '#7fe3ff'; c.beginPath(); c.moveTo(bx - 17, wy + 10); c.lineTo(bx - 5, wy + 20); c.lineTo(bx - 17, wy + 30); c.closePath(); c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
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
      var ja = A.junk[i], ice = run.ice && run.ice[i], mk = run.mark && run.mark[i];
      if (ja !== undefined) {
        if (ja < 0) continue;
        var u = Math.min(1, ja / 0.35);
        drawCell(bx + cx * CELL, by + cy * CELL - (1 - u * u) * 220, CELL, v, Math.min(1, u * 2), ice, mk);
        continue;
      }
      var pa = A.place[i], s = CELL, ox = 0, oy = 0, al;
      if (pa !== undefined) { var k = pa / 0.16; s = CELL * (1 + Math.sin(k * Math.PI) * 0.12); }
      var sl = A.slide[i];
      if (sl) { var su = Math.min(1, sl.t / 0.25), se = 1 - su * su * (3 - 2 * su); ox = sl.dx * CELL * se; oy = sl.dy * CELL * se; if (sl.fade) al = su; }
      var pu = A.pulse[i];
      if (pu && pu.t >= 0) s *= 1 + 0.18 * Math.sin(Math.min(1, pu.t / 0.35) * Math.PI);
      var inLine = hl && (hl.rows.indexOf(cy) >= 0 || hl.cols.indexOf(cx) >= 0);
      drawCell(bx + cx * CELL + (CELL - s) / 2 + ox, by + cy * CELL + (CELL - s) / 2 + oy, s, v, al, ice, mk);
      if (pu && pu.t >= 0) { c.globalAlpha = Math.max(0, 0.6 - pu.t); rr(bx + cx * CELL + 2, by + cy * CELL + 2, CELL - 4, CELL - 4, 8); c.fillStyle = pu.c; c.fill(); c.globalAlpha = 1; }
      if (inLine) { rr(bx + cx * CELL + 1, by + cy * CELL + 1, CELL - 2, CELL - 2, 8); c.fillStyle = 'rgba(255,246,229,' + (0.25 + 0.15 * Math.sin(S.time * 12)) + ')'; c.fill(); }
    }
    if (A.rowFlash) { c.globalAlpha = Math.max(0, 0.5 - A.rowFlash.t); rr(bx, by + A.rowFlash.y * CELL, N * CELL, CELL, 8); c.fillStyle = '#bff3ff'; c.fill(); c.globalAlpha = 1; }
    darkFog(S);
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

  /** (v0.4) 어둠의 성: 빨강 블록·용암·방금 놓은 조각·끌고 있는 조각 둘레 r 칸만 보이고 나머지는 어둠 */
  function darkFog(S) {
    var run = S.run, r = K.rule(run, 'dark');
    if (r < 0 || S.tut) return;
    if (K.has(run, 'starlamp')) r += C.charm.starR;
    var lit = [], i, x, y, bx = C.boardX, by = C.boardY;
    for (i = 0; i < N * N; i++) lit.push(0);
    function light(cx, cy, rad) { for (var yy = cy - rad; yy <= cy + rad; yy++) for (var xx = cx - rad; xx <= cx + rad; xx++) if (xx >= 0 && yy >= 0 && xx < N && yy < N) lit[yy * N + xx] = 1; }
    for (i = 0; i < N * N; i++) { var v = run.board[i]; if (v === K.FIRE || v === K.LAVA) light(i % N, (i / N) | 0, r); }
    (S.lastPlaced || []).forEach(function (j) { light(j % N, (j / N) | 0, r); });
    var d = S.drag;
    if (d && run.tray[d.ti]) {   // 손가락 등불: 끌고 있는 조각 둘레
      var sh = K.SHAPES[run.tray[d.ti].s];
      for (var k = 0; k < sh.c.length; k++) light(Math.max(0, Math.min(N - 1, d.gx + sh.c[k][0])), Math.max(0, Math.min(N - 1, d.gy + sh.c[k][1])), r + 1);
    }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      if (lit[y * N + x]) continue;
      c.fillStyle = 'rgba(7,6,12,.86)'; c.fillRect(bx + x * CELL, by + y * CELL, CELL, CELL);
    }
    // 빛 가장자리 부드럽게 (판 안 어두운 칸 테두리)
    c.strokeStyle = 'rgba(201,155,255,.12)'; c.lineWidth = 1;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) if (!lit[y * N + x]) { c.strokeRect(bx + x * CELL + 0.5, by + y * CELL + 0.5, CELL - 1, CELL - 1); }
  }

  function tray(S) {
    var run = S.run, y = C.trayY;
    paper(10, y, 340, C.trayH - 2, 16, curTheme.arena);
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
    var m = K.STAGE_MONSTERS[run.stage - 1][run.floor];   // floor 는 1부터 → 다음 층 = [floor]
    if (!m) return null;
    var junk = [], atk = 0;
    var sp = null, SPN = { freeze: '얼림', lava: '용암', bubble: '방울', lock: '잠금' };
    m.tracks.forEach(function (tr) { tr.forEach(function (it) { if (it.k === 'junk' && junk.indexOf(it.v) < 0) junk.push(it.v); if (it.k === 'atk') atk = Math.max(atk, it.v); if (SPN[it.k]) sp = sp || SPN[it.k] + ' ' + it.v; }); });
    var s = '다음 ' + m.name + ' · ' + (sp ? sp : junk.length ? '회색 ' + junk.join('·') + '칸' : '공격 ' + atk);
    c.font = '900 12px ' + FONT; return { s: s, w: c.measureText(s).width };
  }

  /** 미리보기 한 줄 그리기 (y = 글자 가운데) */
  function previewLine(run, y) {
    var nx = nextPreview(run);
    if (!nx) return;
    var bx = 180 - (nx.w + 22) / 2;
    c.fillStyle = P.junk; c.strokeStyle = P.ink; c.lineWidth = 2; c.beginPath(); c.rect(bx, y - 8, 16, 16); c.fill(); c.stroke();   // 회색 방해 블록 아이콘
    iconJunk(bx + 8, y, 7);
    text(nx.s, bx + 22, y, 12, P.paper, 'left', 900);
  }

  var GOLD = '#ffd84a';
  var FAMCOL = { red: P.fire, blue: P.shield, green: P.leaf };
  // (v0.5) 3층 특별 선택 카드용 한 줄 설명 (큰 아이콘 + 한 줄)
  var SHORT = { fire: '빨강 공격 +' + Math.round((C.charm.fireMult - 1) * 100) + '%', wall: C.charm.wallLines + '줄이면 방패 +' + C.charm.wallShield, sprout: '콤보 때 HP +' + C.charm.sproutHeal,
    broom: '회색 1칸 공격 +' + C.charm.broomPer, lantern: '콤보 배수 빨리', thorn: '막으면 되갚기', frost: '얼음 한 번에 깸', ember: '폭탄 5×5',
    shell: '방울 방패·HP +', feather: '연쇄 줄 공격 +' + C.charm.featherDmg, starlamp: '시야 +1 · 공격 +' + Math.round(C.charm.starDmg * 100) + '%' };
  function famDot(fam, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = FAMCOL[fam] || P.paper; c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke(); }
  function heartIcon(x, y, s, col) {
    c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.45);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = P.ink; c.stroke();
  }
  /** (v0.5) 3층 공명 3택1: 2×2 큰 카드 (부적 3 + HP 회복). 공명하는 카드 = 금색 테두리 + 「공명!」 */
  function resoScreen(S) {
    var run = S.run;
    overlayBg();
    paper(14, 86, 332, 480, 20, P.night);
    text('3층 클리어! 특별 선택', 180, 112, 22, P.lantern, 'center', 900, 4);
    // (v0.5.1) 일반 가게처럼 「+별사탕」 (회의 #24: 공명 화면에만 빠져 있었음)
    if (S.lastStars) { iconStar(150, 137, 8); text('+' + S.lastStars + ' 별사탕', 194, 138, 13, P.lantern, 'center', 900); }
    text('하나만 골라요 · 금색 = 가진 부적과 공명(효과 +' + Math.round(C.reso.bonus * 100) + '%)', 180, 158, 11, P.paper, 'center', 800);
    var y0 = 176;
    if (S.friendJoined) { paper(30, 170, 300, 26, 9, P.yellow); text('노란 버기 구출! 도움 스킬 1회', 180, 183, 12, P.ink, 'center', 900); y0 = 206; }
    // 지금 가진 부적 (작게, 색 점으로 공명 짝 보이기)
    if (run.charms.length) {
      text('가진 부적', 24, y0 + 8, 10, '#aab4dd', 'left', 800);
      run.charms.forEach(function (id, k) { var x = 84 + k * 44; paper(x, y0 - 2, 38, 22, 7, P.paper); iconCharm(id, x + 14, y0 + 9, 7); famDot(K.CHARMS[id].fam, x + 31, y0 + 4, 4); });
      y0 += 28;
    }
    var cards = run.reward.map(function (id, k) { return { id: id, k: k }; });
    cards.push({ heal: true, k: K.RESO_HEAL });
    var cw = 150, ch = 132, gx = [24, 186];
    cards.forEach(function (cd, n) {
      var x = gx[n % 2], y = y0 + 6 + Math.floor(n / 2) * (ch + 10);
      var appear = Math.min(1, Math.max(0, (S.screenT - n * 0.06) / 0.18));
      var gold = !cd.heal && K.wouldReso(run, cd.id);
      c.globalAlpha = appear;
      var yy = y + (1 - appear) * 16;
      button(S, 'reward:' + cd.k, x, yy, cw, ch, '', { fill: gold ? '#fff4c8' : P.paper, r: 16, icon: function (cx, cy) {
        if (cd.heal) {
          c.fillStyle = '#d9f5de'; c.beginPath(); c.arc(cx, cy - 22, 32, 0, 7); c.fill();
          heartIcon(cx, cy - 20, 20, P.leaf);
          var amt = Math.min(run.maxHp - run.hp, Math.round(run.maxHp * C.reso.healPct));
          text('HP ' + Math.round(C.reso.healPct * 100) + '% 회복', cx, cy + 28, 16, P.ink, 'center', 900);
          text('+' + amt + ' HP (지금 ' + Math.ceil(run.hp) + '/' + run.maxHp + ')', cx, cy + 48, 11, '#2a7a40', 'center', 800);
        } else {
          var chm = K.CHARMS[cd.id];
          c.fillStyle = gold ? '#ffe58a' : '#e4d6bd'; c.beginPath(); c.arc(cx, cy - 22, 32, 0, 7); c.fill();
          iconCharm(cd.id, cx, cy - 22, 19);
          famDot(chm.fam, cx + 26, cy - 46, 6);
          text(chm.name, cx, cy + 28, 16, P.ink, 'center', 900);
          text(SHORT[cd.id] || chm.desc, cx, cy + 48, 11, '#4a5262', 'center', 800);
        }
      } });
      if (gold) {
        var pulse = 0.6 + 0.4 * Math.sin(S.time * 5);
        c.lineWidth = 4; c.strokeStyle = GOLD; rr(x - 1, yy - 1, cw + 2, ch + 2, 17); c.stroke();
        c.globalAlpha = appear * pulse * 0.35; c.lineWidth = 8; rr(x - 4, yy - 4, cw + 8, ch + 8, 19); c.stroke(); c.globalAlpha = appear;
        paper(x + cw - 62, yy - 10, 60, 22, 11, GOLD); text('공명!', x + cw - 32, yy + 1, 13, P.ink, 'center', 900);
      }
      c.globalAlpha = 1;
    });
    var full = run.charms.length >= run.slots;
    if (full) text('부적 칸이 가득: 가장 오래된 「' + K.CHARMS[run.charms[0]].name + '」과 바꿔요', 180, 521, 10, '#ff9aa3', 'center', 700);
    previewLine(run, 536);   // (v0.5.1) 다음 층 미리보기 (일반 가게와 같은 줄)
    text('고르면 HP +' + C.healBetweenFloors + ' 더 회복하고 4층으로 (4층은 더 세요!)', 180, 553, 11, '#aab4dd', 'center', 700);
  }

  function rewardScreen(S) {
    var run = S.run;
    if (run.rewardKind === 'reso') { resoScreen(S); return; }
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
        if (K.wouldReso(run, id)) { paper(cx + 86, cy + 4, 50, 18, 9, GOLD, false); text('공명!', cx + 111, cy + 13, 11, P.ink, 'center', 900); }
      } });
      if (K.wouldReso(run, id)) { c.lineWidth = 3; c.strokeStyle = GOLD; rr(33, y + (1 - appear) * 20 - 1, 294, 70, 15); c.stroke(); }
      c.globalAlpha = 1;
    }
    var full = run.charms.length >= run.slots;
    if (full) text('칸이 가득: 가장 오래된 「' + K.CHARMS[run.charms[0]].name + '」과 바꿔요', 180, y0 + 264, 11, '#ff9aa3', 'center', 700);
    previewLine(run, 532);   // v0.3 (회의 #12): 다음 층 보스와 그 방해 블록 미리보기 한 줄
    text('HP +' + C.healBetweenFloors + ' 회복하고 ' + (run.floor + 1) + '층으로', 180, 551, 12, '#aab4dd', 'center', 700);
  }

  function title(S) {
    var t = S.time;
    text('버기', 180, 96, 26, P.lantern, 'center', 900, 5);
    text('블록 레이드', 180, 134, 40, P.paper, 'center', 900, 6);
    text('Buggi Block Raid', 180, 166, 13, '#aab4dd', 'center', 700);
    dailyBtn(S);   // (v0.5.1) 오늘의 던전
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

    var y = 428, anyClear = S.stages.st[0] > 0;
    if (S.saved) {
      button(S, 'continue', 50, y, 260, 50, '이어하기 · ' + C.stages[(S.saved.stage || 1) - 1].name + ' ' + S.saved.floor + '층', { size: 18 });
      button(S, 'new', 90, y + 58, 180, 34, anyClear ? '스테이지 지도' : '새로 시작', { fill: P.paper, size: 14 });
      y += 100;
    } else { button(S, 'new', 50, y, 260, 56, anyClear ? '스테이지 지도 ▶' : '시작!', { size: anyClear ? 21 : 24 }); y += 66; }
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
    var tot = S.stages.st.reduce(function (a, v) { return a + v; }, 0);
    var best = S.best ? '최고 기록 ' + bestText(S.best) + (tot ? ' · 별 ' + tot + '/' + (K.STAGE_N * 3) : '') : '';
    if (best) text(best, 180, Math.min(626, y + 110), 12, '#aab4dd', 'center', 700);
  }

  function overScreen(S) {
    if (S.dailyInfo) { dailyOver(S); return; }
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
    text((win ? '5층 클리어' : C.stages[(o.stage || 1) - 1].name + ' ' + o.floor + '층') + ' · ' + o.time, 180, y + 10, 16, P.paper, 'center', 800);
    text(o.bestLine, 180, y + 36, 14, o.newBest ? P.lantern : '#aab4dd', 'center', 900);
    if (o.stars) { text('이번 판 클리어 보상 ★ +' + o.stars, 180, y + 63, 13, P.lantern, 'center', 800); }
    button(S, 'retry', 46, 418, 166, 54, '다시 하기', { size: 21 });
    button(S, 'map', 220, 418, 94, 54, '지도', { size: 17, fill: P.paper });
  }


  // ───── (v0.5.1) 오늘의 던전 ─────
  var FAMEMO = { red: '빨강', blue: '파랑', green: '초록' };
  function dateKo(d) { var a = d.split('-'); return a[0] + '. ' + (+a[1]) + '. ' + (+a[2]) + '.'; }
  function dailyBtn(S) {
    var date = G.daily.today(), rec = G.storage.getDaily(date), o = rec.off;
    var lab = rec.done && o ? '오늘의 던전 ✓ ' + (o.win ? '정복!' : o.floor + '층') : '오늘의 던전 ▶';
    button(S, 'daily', 84, 178, 192, 34, lab, { size: 15, r: 17, fill: rec.done ? '#bff0cf' : '#FFD166' });
  }
  /** 안내 창 (아무 화면에서나 위에) */
  function dailyCard(S) {
    var dc = S.dailyCard, def = dc.def, sd = C.stages[def.stage - 1], a = Math.min(1, dc.t / 0.2), rec = dc.rec;
    overlayBg();
    S.buttons = [];   // 창 밖 버튼은 안 눌림
    c.save(); c.globalAlpha = a; c.translate(0, (1 - a) * 16);
    paper(22, 118, 316, 408, 20, sd.theme.arena);
    c.fillStyle = sd.theme.accent; rr(22, 118, 316, 10, 5); c.fill();
    text('오늘의 던전', 180, 156, 26, '#FFD166', 'center', 900, 4);
    text(dateKo(dc.date) + ' · 모두 같은 던전', 180, 184, 12, '#d5dae8', 'center', 800);
    stageIcon(sd.id, 92, 222, 16, S.time);
    text('스테이지 ' + def.stage, 120, 212, 11, '#aab4dd', 'left', 800);
    text(sd.name, 120, 232, 20, P.paper, 'left', 900, 3);
    for (var r = 0; r < 2; r++) { ruleIcon(sd.rules[r][0], 52, 270 + r * 28, 10, S.time); text(sd.rules[r][1], 70, 271 + r * 28, 12, P.paper, 'left', 800); }
    text('강화 없이 · 부적 가게도 모두 같아요', 180, 334, 12, sd.theme.accent, 'center', 800, 3);
    var y = 364;
    if (rec.done && rec.off) {
      paper(44, y - 16, 272, 50, 12, '#fff1b8');
      text('오늘 공식 기록: ' + (rec.off.win ? '정복! ⭐' + rec.off.stars : rec.off.floor + '층' + (rec.off.quit ? ' (중간에 나감)' : '')), 180, y, 14, P.ink, 'center', 900);
      text('지금부터는 연습 판이에요', 180, y + 20, 11, '#4a5262', 'center', 800);
    } else if (dc.cont) {
      text('하던 ' + (dc.cont.daily.official ? '공식' : '연습') + ' 판이 있어요 · ' + dc.cont.floor + '층', 180, y + 4, 14, P.lantern, 'center', 900, 3);
    } else if (dc.official) {
      text('첫 판만 공식 기록! 그 뒤는 연습', 180, y + 4, 15, P.lantern, 'center', 900, 3);
    } else text('공식 판을 시작했어요 · 지금은 연습', 180, y + 4, 13, P.paper, 'center', 800, 3);
    if (dc.noSave) {
      paper(40, 404, 280, 38, 10, '#3a1d2e');
      text('이 브라우저는 기록을 저장하지 못해요', 180, 417, 12, '#ffb3ba', 'center', 900);
      text('(시크릿 창 등) · 닫으면 오늘 기록이 사라져요', 180, 432, 10, '#ffb3ba', 'center', 700);
    }
    button(S, 'dailyGo', 44, 456, 180, 52, dc.cont ? '이어하기' : rec.done ? '연습하기' : '출발!', { size: 20, fill: '#FFD166' });
    button(S, 'dailyClose', 232, 456, 84, 52, '닫기', { size: 16, fill: P.paper });
    c.restore();
  }
  /** 데일리 판 결과 (패배·정복) */
  function dailyOver(S) {
    var o = S.dailyInfo, sd = C.stages[o.stage - 1];
    overlayBg();
    paper(24, 104, 312, 446, 20, P.night);
    c.fillStyle = sd.theme.accent; rr(24, 104, 312, 10, 5); c.fill();
    text('오늘의 던전 · ' + (o.official ? '공식 기록' : '연습 판'), 180, 136, 14, o.official ? '#FFD166' : '#aab4dd', 'center', 900);
    if (o.win) {
      G.sprites.draw(c, 'buggi', 130, 244, Math.sin(S.time * 4) * 0.08, 1, 0.9);
      G.sprites.draw(c, 'ybuggi', 230, 244, -Math.sin(S.time * 4) * 0.08, 1, 0.9);
      text('던전 정복!', 180, 168, 28, P.lantern, 'center', 900, 5);
    } else {
      G.sprites.draw(c, 'buggi', 180, 244, 0.25, 1, 0.9);
      text(o.quit ? '중간에 나갔어요' : '쓰러졌어요', 180, 168, 26, P.paper, 'center', 900, 5);
    }
    floorBars(150, 306, 50, 5, o, 14);
    text(sd.name + ' ' + (o.win ? '5층 정복' : o.floor + '층까지') + ' · 최고 콤보 ' + o.combo, 180, 326, 14, P.paper, 'center', 800);
    var rs = o.reso.length ? '공명: ' + o.reso.map(function (id) { return K.CHARMS[id].name; }).join(' · ') : '공명 없음';
    text(rs, 180, 348, 12, o.reso.length ? '#ffd84a' : '#aab4dd', 'center', 800);
    for (var k = 0; k < 3; k++) iconStar(150 + k * 30, 376, 10, k < o.stars ? P.lantern : 'rgba(255,255,255,.18)');
    if (o.saved === false) text('저장이 안 돼 이 기록은 남지 않아요', 180, 404, 11, '#ff9aa3', 'center', 800);
    else if (!o.official && o.rec && o.rec.off) text('공유는 오늘 공식 기록(' + (o.rec.off.win ? '정복' : o.rec.off.floor + '층') + ')으로 해요', 180, 404, 11, '#aab4dd', 'center', 700);
    button(S, 'dailyCopy', 40, 424, 136, 50, '공유 글 복사', { size: 15, fill: '#FFD166' });
    button(S, 'dailyCardShow', 184, 424, 136, 50, '결과 카드', { size: 15, fill: '#FFD166' });
    button(S, 'dailyAgain', 40, 484, 136, 50, '연습 한 판', { size: 15, fill: P.paper });
    button(S, 'title', 184, 484, 136, 50, '처음으로', { size: 15, fill: P.paper });
  }
  /** 층 막대 5개: 깬 층 #FFD166, 쓰러진 층 반투명, 못 간 층 흐림. (x0, 바닥 y, 가장 큰 높이, 칸 수, 결과, 막대 너비) */
  function floorBars(x0, yb, hMax, n, o, bw) {
    var gap = bw * 0.8, tot = n * bw + (n - 1) * gap, sx = 180 - tot / 2;
    for (var f = 1; f <= n; f++) {
      var h = hMax * (0.35 + 0.65 * f / n), x = sx + (f - 1) * (bw + gap);
      var done = o.win || f < o.floor, died = !o.win && f === o.floor;
      rr(x, yb - h, bw, h, Math.min(6, bw / 3));
      c.fillStyle = done ? C.daily.cardBar : died ? 'rgba(255,209,102,.35)' : 'rgba(255,255,255,.12)'; c.fill();
      c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
    }
  }
  /** 결과 카드 360×480 을 ctx 에 그림 (share.js 가 오프스크린 캔버스로 부름). 타사 요소 없음: 글·도형·이 게임 아이콘·버기 그림만 */
  function drawCard(ctx, o) {
    var keep = c; c = ctx;
    try {
      var W = C.daily.cardW, H = C.daily.cardH, sd = C.stages[o.stage - 1];
      c.fillStyle = C.daily.cardBg; c.fillRect(0, 0, W, H);
      c.fillStyle = sd.theme.accent; c.fillRect(0, 0, W, 12);   // 스테이지 강조색 띠
      c.globalAlpha = 0.12; c.fillRect(0, 12, W, 4); c.globalAlpha = 1;
      for (var i = 0; i < 18; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.08 + (i % 3) * 0.06) + ')'; c.beginPath(); c.arc((i * 97) % W, 24 + (i * 53) % (H - 60), 1 + (i % 2), 0, 7); c.fill(); }
      text('버기 블록 레이드', 180, 46, 24, P.paper, 'center', 900, 4);
      text('오늘의 던전 · ' + dateKo(o.date), 180, 74, 13, '#d5dae8', 'center', 800);
      c.fillStyle = 'rgba(255,255,255,.07)'; rr(30, 92, 300, 44, 14); c.fill();
      stageIcon(sd.id, 64, 112, 14, 0);
      text(sd.name, 92, 114, 18, sd.theme.accent, 'left', 900, 3);
      text(o.win ? '정복!' : o.floor + '층', 316, 114, 22, C.daily.cardBar, 'right', 900, 3);
      // 층 막대
      floorBars(0, 262, 100, 5, o, 30);
      for (var f = 1; f <= 5; f++) text(f + '층', 180 - (5 * 30 + 4 * 24) / 2 + (f - 1) * 54 + 15, 278, 11, '#aab4dd', 'center', 800);
      // 공명 부적
      text('공명 부적', 40, 312, 12, '#aab4dd', 'left', 800);
      if (o.reso.length) o.reso.slice(0, 4).forEach(function (id, k) {
        var x = 64 + k * 56; c.beginPath(); c.arc(x, 346, 22, 0, 7); c.fillStyle = '#ffe58a'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ffd84a'; c.stroke();
        iconCharm(id, x, 346, 13); famDot(K.CHARMS[id].fam, x + 17, 328, 5);
      });
      else text('없음', 64, 346, 14, '#6b7190', 'left', 800);
      // 최고 콤보 · 별
      text('최고 콤보', 40, 396, 12, '#aab4dd', 'left', 800);
      text(String(o.combo | 0), 40, 424, 30, P.paper, 'left', 900, 4);
      for (var k2 = 0; k2 < 3; k2++) iconStar(150 + k2 * 34, 414, 13, k2 < o.stars ? C.daily.cardBar : 'rgba(255,255,255,.18)');
      text('jetbench.github.io/bwebgame', 40, 462, 10, '#6b7190', 'left', 700);
      G.sprites.draw(c, 'buggi_safe', 306, 470, 0, 1, 0.78);   // 작은 버기 (원본과 같은 path·색, 크기만)
    } finally { c = keep; }
  }
  /** 결과 카드 보기: 0.4초 튀어 오르며 등장 */
  function cardView(S) {
    var cv = S.cardView, u = Math.min(1, cv.t / C.daily.popSec);
    overlayBg();
    S.buttons = [];
    var sc = G.settings.reduce ? 1 : (u < 1 ? 0.6 + 0.4 * (1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2)) : 1);   // easeOutBack
    var w = 288, h = 384, x = 36, y = 52;
    c.save(); c.translate(x + w / 2, y + h / 2); c.scale(sc, sc); c.globalAlpha = Math.min(1, 0.3 + u);
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-w / 2 + 4, -h / 2 + 6, w, h);
    c.drawImage(cv.canvas, -w / 2, -h / 2, w, h);
    c.lineWidth = 3; c.strokeStyle = P.ink; c.strokeRect(-w / 2, -h / 2, w, h);
    c.restore();
    text('360×480 결과 카드', 180, 452, 11, '#aab4dd', 'center', 700);
    button(S, 'cardSave', 40, 468, 180, 52, '그림 저장', { size: 18, fill: '#FFD166' });
    button(S, 'cardClose', 228, 468, 92, 52, '닫기', { size: 16, fill: P.paper });
  }

  // ───── (v0.4) 스테이지 지도 ─────
  var NODES = [[92, 540], [262, 470], [108, 392], [262, 314], [104, 236], [246, 152]];
  function stageIcon(id, x, y, s, t) {
    if (id === 'meadow') { iconLeaf(x, y, s, P.leaf); }
    else if (id === 'ice') { iconSnow(x, y, s * 0.9, '#eaf6ff'); }
    else if (id === 'volcano') { c.fillStyle = '#6b3a2a'; c.beginPath(); c.moveTo(x - s, y + s * 0.8); c.lineTo(x - s * 0.3, y - s * 0.5); c.lineTo(x + s * 0.3, y - s * 0.5); c.lineTo(x + s, y + s * 0.8); c.closePath(); c.fill(); iconFire(x, y - s * 0.6, s * 0.5, '#ff9b3d'); }
    else if (id === 'sea') { c.strokeStyle = '#7fe3ff'; c.lineWidth = s * 0.25; for (var w = 0; w < 2; w++) { c.beginPath(); for (var k = 0; k <= 10; k++) c.lineTo(x - s + k * s * 0.2, y - s * 0.2 + w * s * 0.6 + Math.sin(k * 0.9 + t * 3) * s * 0.18); c.stroke(); } }
    else if (id === 'sky') { c.fillStyle = '#fff8dc'; c.beginPath(); c.ellipse(x, y + s * 0.2, s, s * 0.45, 0, 0, 7); c.ellipse(x - s * 0.3, y - s * 0.1, s * 0.5, s * 0.45, 0, 0, 7); c.ellipse(x + s * 0.35, y - s * 0.05, s * 0.45, s * 0.4, 0, 0, 7); c.fill(); }
    else if (id === 'dark') { c.fillStyle = '#2a1d44'; c.fillRect(x - s * 0.8, y - s * 0.3, s * 1.6, s * 1.1); for (var b = 0; b < 3; b++) c.fillRect(x - s * 0.8 + b * s * 0.6, y - s * 0.7, s * 0.4, s * 0.5); c.fillStyle = 'rgba(201,155,255,' + (0.6 + 0.4 * Math.sin(t * 3)) + ')'; c.fillRect(x - s * 0.12, y + s * 0.1, s * 0.24, s * 0.4); }
  }
  function mapScreen(S) {
    var t = S.time, st = S.stages, all = st.st.every(function (v) { return v > 0; });
    homeBtn(S, 'title', 12, 12, '', 44);
    text('스테이지 지도', 180, 30, 22, P.paper, 'center', 900, 4);
    var tot = st.st.reduce(function (a, v) { return a + v; }, 0);
    iconStar(262, 30, 9); text(tot + '/' + (K.STAGE_N * 3), 276, 31, 14, P.lantern, 'left', 900);
    // 길
    c.save(); c.setLineDash([2, 10]); c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = 'rgba(242,232,213,.35)';
    c.beginPath(); c.moveTo(NODES[0][0], NODES[0][1]);
    for (var k = 1; k < NODES.length; k++) { var a = NODES[k - 1], b = NODES[k]; c.quadraticCurveTo((a[0] + b[0]) / 2 + (k % 2 ? 60 : -60), (a[1] + b[1]) / 2, b[0], b[1]); }
    c.stroke(); c.restore();
    var cur = 0;
    for (var i = 0; i < K.STAGE_N; i++) if (i === 0 || st.st[i - 1] > 0) cur = i;
    for (var n = 0; n < K.STAGE_N; n++) {
      var sd = C.stages[n], open = n === 0 || st.st[n - 1] > 0, x = NODES[n][0], y = NODES[n][1], sel = S.sel === n + 1;
      var bob = open && n === cur && !st.st[n] ? Math.sin(t * 3) * 3 : 0;
      c.save(); c.translate(0, bob);
      c.beginPath(); c.arc(x + 3, y + 4, 34, 0, 7); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
      c.beginPath(); c.arc(x, y, 34, 0, 7); c.fillStyle = open ? sd.theme.arena : '#2a2f45'; c.fill();
      c.lineWidth = sel ? 4 : 2.5; c.strokeStyle = sel ? P.lantern : P.ink; c.stroke();
      if (open) stageIcon(sd.id, x, y - 4, 14, t);
      else { drawSpecial(x - 14, y - 18, 28, 7, t); }
      // 별 3
      for (var q = 0; q < 3; q++) iconStar(x - 18 + q * 18, y + 24, 7, q < st.st[n] ? P.lantern : 'rgba(255,255,255,.18)');
      if (st.hard[n]) { c.fillStyle = '#ff9aa3'; c.beginPath(); c.moveTo(x + 18, y - 32); c.lineTo(x + 24, y - 44); c.lineTo(x + 30, y - 32); c.lineTo(x + 36, y - 44); c.lineTo(x + 38, y - 28); c.lineTo(x + 16, y - 28); c.closePath(); c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke(); }
      c.restore();
      text((n + 1) + ' ' + sd.name, x, y + 50 + bob, 13, open ? P.paper : '#6b7190', 'center', 900, 3);
      S.buttons.push({ id: 'stage:' + (n + 1), x: x - 40, y: y - 40, w: 80, h: 100 });
      if (open && n === cur && !st.st[n] && !S.sel) { text('여기!', x + (x < 180 ? 56 : -56), y - 8 + bob, 13, P.lantern, 'center', 900, 3); }
    }
    if (all) button(S, 'hardToggle', 204, 52, 144, 30, S.hardMode ? '하드 모드 켬' : '하드 모드 끔', { size: 13, r: 15, fill: S.hardMode ? '#ff9aa3' : P.paper });
    else text('6스테이지를 다 깨면 하드 모드', 276, 66, 10, '#aab4dd', 'center', 700);
    if (S.sel) stagePanel(S, S.sel);
  }
  function stagePanel(S, k) {
    var sd = C.stages[k - 1], st = S.stages;
    overlayBg();
    S.buttons.push({ id: 'noop', x: 20, y: 150, w: 320, h: 340 });   // 창 안 빈 곳은 아래 지도 칸을 누르지 않게
    paper(20, 150, 320, 340, 20, sd.theme.arena);
    c.save(); rr(20, 150, 320, 340, 20); c.clip(); c.fillStyle = sd.theme.hill; c.beginPath(); c.moveTo(20, 250); c.quadraticCurveTo(120, 220, 200, 246); c.quadraticCurveTo(280, 266, 340, 236); c.lineTo(340, 150); c.lineTo(20, 150); c.closePath(); c.globalAlpha = 0.35; c.fill(); c.restore();
    stageIcon(sd.id, 62, 190, 18, S.time);
    text('스테이지 ' + k, 96, 178, 12, '#aab4dd', 'left', 800);
    text(sd.name, 96, 200, 22, P.paper, 'left', 900, 3);
    text(sd.sub, 180, 236, 12, sd.theme.accent, 'center', 800, 3);
    // 규칙 두 줄
    for (var r = 0; r < 2; r++) { ruleIcon(sd.rules[r][0], 44, 264 + r * 30, 11, S.time); text(sd.rules[r][1], 62, 265 + r * 30, 12, P.paper, 'left', 800); }
    // 별 조건
    var conds = ['보스 쓰러뜨리기', '보스를 쓰러뜨릴 때 HP 절반 이상', sd.challenge.text];
    for (var q = 0; q < 3; q++) { iconStar(44, 330 + q * 24, 8, q < st.st[k - 1] ? P.lantern : 'rgba(255,255,255,.25)'); text(conds[q], 60, 331 + q * 24, 12, q < st.st[k - 1] ? P.lantern : '#d5dae8', 'left', 800); }
    var ch = C.charmUnlock[k - 1];
    if (ch && !st.st[k - 1]) text('첫 클리어: 새 부적 「' + K.CHARMS[ch].name + '」 · ★ +' + C.firstClearBonus[k - 1], 180, 410, 11, P.lantern, 'center', 800);
    else if (!ch && !st.st[k - 1]) text('첫 클리어: 하드 모드 · ★ +' + C.firstClearBonus[k - 1], 180, 410, 11, P.lantern, 'center', 800);
    button(S, 'go', 60, 426, 240, 50, (S.hardMode ? '하드 ' : '') + '출발!', { size: 22, fill: S.hardMode ? '#ff9aa3' : P.lantern });
    S.buttons.push({ id: 'stage:' + k, x: 0, y: 0, w: 360, h: 146 });   // 바깥 누르면 닫기
    S.buttons.push({ id: 'stage:' + k, x: 0, y: 494, w: 360, h: 146 });
  }
  /** 규칙 아이콘 (규칙 카드·지도) */
  function ruleIcon(id, x, y, s, t) {
    if (id === 'line') { drawCell(x - s, y - s, s * 2, 1); }
    else if (id === 'bubble0') { iconSword(x, y, s, P.paper); }
    else if (id === 'ice' || id === 'freeze') { drawCell(x - s, y - s, s * 2, id === 'ice' ? 2 : 3, 1, 1); }
    else if (id === 'lava') drawSpecial(x - s, y - s, s * 2, 5, t);
    else if (id === 'bomb') drawCell(x - s, y - s, s * 2, 1, 1, 0, 1);
    else if (id === 'wave') { c.strokeStyle = '#7fe3ff'; c.lineWidth = 3; c.beginPath(); for (var k = 0; k <= 10; k++) c.lineTo(x - s + k * s * 0.2, y + Math.sin(k * 0.9 + t * 4) * s * 0.35); c.stroke(); }
    else if (id === 'bubblec') drawSpecial(x - s, y - s, s * 2, 6, t);
    else if (id === 'wind') { c.strokeStyle = '#fff2b0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - s, y - s * 0.3); c.quadraticCurveTo(x + s * 0.6, y - s * 0.9, x + s * 0.8, y - s * 0.1); c.moveTo(x - s, y + s * 0.4); c.lineTo(x + s, y + s * 0.4); c.stroke(); }
    else if (id === 'lock') drawSpecial(x - s, y - s, s * 2, 7, t);
    else if (id === 'dark') { c.fillStyle = P.lantern; c.beginPath(); c.arc(x, y, s * 0.6, 0, 7); c.fill(); c.globalAlpha = 0.3; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); c.globalAlpha = 1; }
    else if (id === 'boss3') { for (var p = 0; p < 3; p++) { c.beginPath(); c.arc(x - s * 0.7 + p * s * 0.7, y, s * 0.3, 0, 7); c.fillStyle = P.danger; c.fill(); } }
  }

  /** 스테이지 첫 층 규칙 카드 (아무 데나 누르면 닫힘) */
  function ruleCard(S) {
    var rc = S.ruleCard, sd = C.stages[rc.stage - 1], a = Math.min(1, rc.t / 0.2);
    overlayBg();
    c.save(); c.globalAlpha = a; c.translate(0, (1 - a) * 20);
    paper(24, 150, 312, 330, 20, sd.theme.arena);
    stageIcon(sd.id, 180, 196, 20, S.time);
    text('새 스테이지!', 180, 236, 13, sd.theme.accent, 'center', 900, 3);
    text(sd.name, 180, 262, 26, P.paper, 'center', 900, 4);
    for (var r = 0; r < 2; r++) {
      paper(40, 292 + r * 58, 280, 48, 12, P.paper);
      ruleIcon(sd.rules[r][0], 66, 316 + r * 58, 13, S.time);
      var words = sd.rules[r][1];
      if (words.length > 17) { var cut = words.lastIndexOf(' ', 17); if (cut < 6) cut = 17; text(words.slice(0, cut), 90, 306 + r * 58, 13, P.ink, 'left', 900); text(words.slice(cut).trim(), 90, 325 + r * 58, 13, P.ink, 'left', 900); }
      else text(words, 90, 316 + r * 58, 14, P.ink, 'left', 900);
    }
    text('별 3개 도전: ' + sd.challenge.text, 180, 420, 12, P.lantern, 'center', 800, 3);
    button(S, 'ruleOk', 100, 436, 160, 36, '알았어!', { size: 17 });
    c.restore();
  }

  /** 스테이지 클리어 화면: 별 3개 (하나씩 톡), 보상, 다음 스테이지 */
  function clearScreen(S) {
    var o = S.clearInfo, sd = C.stages[o.stage - 1], t = o.t;
    overlayBg();
    paper(18, 80, 324, 500, 20, sd.theme.arena);
    text((o.hard ? '하드 ' : '') + sd.name, 180, 116, 16, sd.theme.accent, 'center', 900, 3);
    text(o.stage >= K.STAGE_N && !o.hard ? '모든 스테이지 정복!' : '스테이지 클리어!', 180, 146, 26, P.lantern, 'center', 900, 5);
    var conds = ['보스 쓰러뜨리기', 'HP 절반 이상 남기기', sd.challenge.text + ' (' + (o.chal.max ? o.chal.v + '수' : o.chal.v + '/' + o.chal.n) + ')'];
    for (var k = 0; k < 3; k++) {
      var on = o.stars[k], at = 0.5 + k * 0.35, u = Math.max(0, Math.min(1, (t - at) / 0.25)), sc = on ? (u < 1 ? 0.4 + u * 0.9 : 1.2 - Math.min(0.2, (t - at - 0.25))) : 1;
      c.save(); c.translate(112 + k * 68, 206); c.scale(Math.max(0.01, sc), Math.max(0.01, sc));
      iconStar(0, 0, 24, on && u > 0 ? P.lantern : 'rgba(255,255,255,.15)'); c.restore();
      text((on ? '✓ ' : '· ') + conds[k], 46, 262 + k * 24, 12, on ? P.lantern : '#aab4dd', 'left', 800);
    }
    var y = 344;
    G.sprites.draw(c, 'buggi', 70, 420, Math.sin(S.time * 4) * 0.08, 1, 0.9);
    text('시간 ' + o.time + ' · ' + o.turns + '수', 212, y, 13, P.paper, 'center', 800);
    y += 24;
    if (o.got) { text('이번 판 별사탕 ★ +' + o.got + (o.bonus ? ' · 첫 클리어 +' + o.bonus : ''), 212, y, 12, P.lantern, 'center', 800); y += 22; }
    if (o.charm) { paper(118, y - 4, 196, 46, 12, P.paper); c.fillStyle = '#e4d6bd'; c.beginPath(); c.arc(140, y + 19, 16, 0, 7); c.fill(); iconCharm(o.charm, 140, y + 19, 10); text('새 부적 열림!', 162, y + 9, 11, '#4a5262', 'left', 800); text(K.CHARMS[o.charm].name, 162, y + 28, 15, P.ink, 'left', 900); y += 54; }
    if (o.allClear) { text('하드 모드가 열렸어요!', 212, y + 4, 14, '#ff9aa3', 'center', 900, 3); y += 24; }
    else if (o.prev === 0 && o.stage < K.STAGE_N && !o.hard) { text('다음: ' + C.stages[o.stage].name + ' 열림', 212, y + 4, 13, C.stages[o.stage].theme.accent, 'center', 900, 3); y += 24; }
    if (o.prev > 0 && o.n > o.prev) text('별 기록 갱신! ' + o.prev + ' → ' + o.n, 212, y + 4, 13, P.lantern, 'center', 900, 3);
    var hasNext = o.stage < K.STAGE_N;
    if (hasNext) { button(S, 'nextStage', 40, 504, 180, 54, '다음 스테이지 ▶', { size: 17 }); button(S, 'map', 228, 504, 92, 54, '지도', { size: 17, fill: P.paper }); }
    else button(S, 'map', 70, 504, 220, 54, '지도로', { size: 20 });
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
    curTheme = themeOf(S);
    background(S.time, curTheme);
    c.save(); c.translate(sh[0], sh[1]);
    if (S.screen === 'title') { hud(S, false); title(S); }
    else if (S.screen === 'map') mapScreen(S);
    else if (S.screen === 'clear' && !S.run) { clearScreen(S); }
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
        c.save(); c.globalAlpha *= 0.2; rr(40, 364, 280, 56, 14); c.fillStyle = curTheme.accent; c.fill(); c.restore();   // (v0.5) 스테이지 강조색 20%
        text(S.banner.text, 180, 384, 20, P.ink, 'center', 900);
        if (S.banner.sub) text(S.banner.sub, 180, 406, 12, '#4a5262', 'center', 800);
        c.globalAlpha = 1;
      }
      if (S.screen === 'reward') rewardScreen(S);
      if (S.screen === 'over' || S.screen === 'win') overScreen(S);
      if (S.screen === 'clear') clearScreen(S);
      if (S.ruleCard && S.screen === 'play') ruleCard(S);
      if (S.charmTip) {
        var ch = K.CHARMS[S.charmTip.id];
        paper(12, 228, 250, 46, 10, P.paper);
        text(ch.name, 24, 243, 14, P.ink, 'left', 900); text(ch.desc, 24, 262, 11, '#4a5262', 'left', 700);
      }
    }
    c.restore();
    if (S.omen) omenVignette(S);
    if (S.dailyCard) dailyCard(S);
    if (S.cardView) cardView(S);
    if (S.confirm) confirmBox(S);
    if (S.settingsOpen) settings(S);
    G.fx.drawFlash(c, C.W, C.H);
  }
  /** (v0.5) 5층 보스 전조: 가장자리 붉은 비네트 (최대 불투명 30%, 심장박동에 맞춰 조금 진해짐). 흔들림 없음 */
  function omenVignette(S) {
    var o = S.omen, u = o.t / o.dur;
    var env = Math.min(1, o.t / 0.2) * Math.min(1, (o.dur - o.t) / 0.3);
    var beat = 0; C.omen.beats.forEach(function (b) { var d = o.t - b; if (d >= 0 && d < 0.4) beat = Math.max(beat, 1 - d / 0.4); });
    var a = C.omen.vignette * env * (0.6 + 0.4 * beat) * (G.settings.reduce ? 0.5 : 1);
    var x0 = -offX / scale, y0 = -offY / scale, w = cssW / scale, h = cssH / scale;
    var g = c.createRadialGradient(C.W / 2, C.H / 2, Math.min(w, h) * 0.32, C.W / 2, C.H / 2, Math.max(w, h) * 0.62);
    g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(1, 'rgba(255,40,60,' + a.toFixed(3) + ')');
    c.fillStyle = g; c.fillRect(x0, y0, w, h);
    if (u < 0.95) text('보스가 다가와요…', 180, 388, 16, '#ffb3ba', 'center', 900, 4);
  }
  /** (v0.5) 게임 안 확인 창: 이어하던 판이 있는데 새로 시작 */
  function confirmBox(S) {
    var cf = S.confirm, a = Math.min(1, cf.t / 0.12);
    c.globalAlpha = a; overlayBg();
    paper(34, 214, 292, 212, 20, P.night);
    text('새로 시작할까요?', 180, 252, 22, P.lantern, 'center', 900, 4);
    text('이어하던 판(' + C.stages[cf.stage - 1].name + ' ' + cf.floor + '층)이', 180, 290, 14, P.paper, 'center', 800);
    text('지워져요.', 180, 312, 14, P.paper, 'center', 800);
    button(S, 'confirmNo', 50, 346, 124, 54, '취소', { size: 18, fill: P.paper });
    button(S, 'confirmYes', 186, 346, 124, 54, '새로 시작', { size: 17, fill: '#ff9aa3' });
    c.globalAlpha = 1;
  }

  G.render = {
    init: init, resize: resize, frame: frame, toLogical: toLogical, drawCard: drawCard,
    cellCenter: function (i) { return [C.boardX + (i % N + 0.5) * CELL, C.boardY + (((i / N) | 0) + 0.5) * CELL]; },
    colorOf: function (v) { return (COLORS[v] || COLORS[4])[0]; }
  };
})();

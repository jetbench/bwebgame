/* 화면 그리기: 세계 + HUD + 화면들(타이틀·스테이지 선택·도감·일시정지·결과·게임오버·다음 스테이지·엔딩).
 * 논리 화면 360x640 을 창 가운데에 비율 유지로 맞추고, 남는 곳은 배경만 이어 그린다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette, SW = C.W, SH = C.H, PI = Math.PI, TAU = PI * 2;
  var A = G.art, FONT = A.FONT, INK = P.ink;

  var view = { cw: 360, ch: 640, dpr: 1, s: 1, ox: 0, oy: 0 };

  function fit(canvas) {
    var cw = window.innerWidth, ch = window.innerHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    var s = Math.min(cw / SW, ch / SH);
    view.cw = cw; view.ch = ch; view.dpr = dpr; view.s = s;
    view.ox = (cw - SW * s) / 2; view.oy = (ch - SH * s) / 2;
  }
  function toLogical(x, y) { return { x: (x - view.ox) / view.s, y: (y - view.oy) / view.s }; }

  function text(c, s, x, y, size, color, stroke, align, weight) {
    c.font = (weight || '900') + ' ' + size + 'px ' + FONT;
    c.textAlign = align || 'center'; c.textBaseline = 'middle';
    if (stroke) { c.lineJoin = 'round'; c.lineWidth = stroke; c.strokeStyle = INK; c.strokeText(s, x, y); }
    c.fillStyle = color; c.fillText(s, x, y);
  }
  function heart(c, x, y, s, fill) {
    c.beginPath();
    c.moveTo(x, y + s * 0.35);
    c.bezierCurveTo(x - s * 0.9, y - s * 0.25, x - s * 0.35, y - s * 0.85, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.35, y - s * 0.85, x + s * 0.9, y - s * 0.25, x, y + s * 0.35);
    c.closePath();
    c.fillStyle = fill ? '#FF5A7A' : 'rgba(255,255,255,0.5)'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
  }
  function button(c, r, label, opt) {
    opt = opt || {};
    var press = opt.pressed ? 2 : 0;
    A.rr(c, r.x, r.y + 4, r.w, r.h, r.r || 14); c.fillStyle = INK; c.fill();
    A.rr(c, r.x, r.y + press, r.w, r.h, r.r || 14); c.fillStyle = opt.color || P.cream; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    if (opt.disabled) { c.fillStyle = 'rgba(26,34,51,0.35)'; c.fill(); }
    text(c, label, r.x + r.w / 2, r.y + r.h / 2 + press + 1, opt.size || 17, opt.textColor || INK, opt.stroke || 0);
  }
  function panel(c, x, y, w, h) {
    A.rr(c, x, y + 5, w, h, 22); c.fillStyle = 'rgba(26,34,51,0.9)'; c.fill();
    A.rr(c, x, y, w, h, 22); c.fillStyle = P.cream; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  }
  function inRect(p, r) { return p && r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

  /* ───────── UI 상자 (main 이 눌림 판정에 씀) ───────── */
  var UI = {
    pause: { x: SW - 46, y: 8, w: 38, h: 38 },
    bomb: { x: 10, y: 468, w: 64, h: 64 },
    // 타이틀
    tStart: { x: 70, y: 326, w: 220, h: 56, r: 18 },
    tDaily: { x: 70, y: 392, w: 220, h: 50, r: 16 },
    tSelect: { x: 70, y: 452, w: 220, h: 42 },
    tDex: { x: 70, y: 502, w: 220, h: 42 },
    tSound: { x: 22, y: 556, w: 154, h: 40 },
    tShake: { x: 184, y: 556, w: 154, h: 40 },
    tHome: { x: 12, y: 12, w: 112, h: 44 },
    oHome: { x: 12, y: 12, w: 44, h: 44 },   // 회의 #14: 왼쪽 위 「게임랜드」 (shared/home.svg)
    back: { x: 14, y: 12, w: 84, h: 38 },
    // 일시정지
    pResume: { x: 70, y: 196, w: 220, h: 52 },
    pRestart: { x: 70, y: 260, w: 220, h: 44 },
    pSound: { x: 70, y: 314, w: 106, h: 44 },
    pShake: { x: 184, y: 314, w: 106, h: 44 },
    pTitle: { x: 70, y: 368, w: 220, h: 44 },
    pHome: { x: 70, y: 420, w: 220, h: 44 },   // 회의 #14: 맨 아래 줄 「게임랜드로」
    // 게임오버
    oRetry: { x: 70, y: 384, w: 220, h: 60, r: 18 },
    oTitle: { x: 70, y: 458, w: 106, h: 44 },
    oShare: { x: 184, y: 458, w: 106, h: 44 },
    rShare: { x: 120, y: 0, w: 120, h: 40 },   // 결과 화면 공유 (y 는 그릴 때 정함)
    // 다음 스테이지
    nNext: { x: 70, y: 380, w: 220, h: 60, r: 18 },
    nSelect: { x: 70, y: 452, w: 220, h: 44 },
    eTitle: { x: 70, y: 470, w: 220, h: 48 },
    eDex: { x: 70, y: 410, w: 220, h: 48 }
  };
  function selRect(i) { var col = i % 3, row = Math.floor(i / 3); return { x: 18 + col * 110, y: 92 + row * 122, w: 104, h: 112 }; }
  function dexRect(i) { var col = i % 3, row = Math.floor(i / 3); return { x: 18 + col * 110, y: 96 + row * 128, w: 104, h: 120 }; }

  /* ───────── 표하슬핑 그림 (원본 그대로, 실루엣만 따로 만든다) ───────── */
  var pyo = { light: [], dark: [] };
  function loadPyo() {
    C.cards.forEach(function (cd, i) {
      var a = new Image(); a.src = 'assets/pyo/light/' + cd.file + '.png'; pyo.light[i] = a;
      var d = new Image(); d.src = 'assets/pyo/dark/' + cd.file + '.png'; pyo.dark[i] = d;
    });
  }
  /* 못 얻은 카드 실루엣: 그림을 쓰지 않고 12장 공통 몸통(물고기 모양)만 그린다 → 글자·소품이 비치지 않고, file:// 에서도 같다 */
  function silhouette(c, cx, cy, sz) {
    var u = sz / 100;
    c.save(); c.globalAlpha *= 0.45; c.fillStyle = '#8F86B8';
    c.beginPath(); c.ellipse(cx + 8 * u, cy + 6 * u, 36 * u, 26 * u, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(cx - 22 * u, cy + 6 * u); c.lineTo(cx - 46 * u, cy - 12 * u); c.quadraticCurveTo(cx - 38 * u, cy + 6 * u, cx - 46 * u, cy + 24 * u); c.closePath(); c.fill();
    c.restore();
  }
  function pyoImg(i, dark) { var im = (dark ? pyo.dark : pyo.light)[i]; return im && im.complete && im.naturalWidth ? im : null; }

  /* 카드 한 장. flip: 0..1 (0.5 에서 뒤집힘), got: 얻음 */
  function card(c, r, i, got, flip, t) {
    var sx = 1;
    var showFront = got;
    if (flip != null) { sx = Math.abs(Math.cos(flip * PI)); showFront = flip >= 0.5; }
    c.save(); c.translate(r.x + r.w / 2, r.y + r.h / 2); c.scale(Math.max(0.02, sx), 1);
    A.rr(c, -r.w / 2, -r.h / 2 + 4, r.w, r.h, 14); c.fillStyle = INK; c.fill();
    A.rr(c, -r.w / 2, -r.h / 2, r.w, r.h, 14);
    if (showFront) {
      c.fillStyle = '#FFFDF7'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = got && flip == null ? '#E88AA8' : INK; c.stroke();
      var im = pyoImg(i, false), sz = Math.min(r.w - 10, r.h - 30);
      if (im) c.drawImage(im, -sz / 2, -r.h / 2 + 4, sz, sz);
      text(c, C.cards[i].name, 0, r.h / 2 - 13, 13, INK);
    } else if (flip != null) {
      c.fillStyle = '#E88AA8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
      for (var k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(k * 14 - 30, -r.h / 2); c.lineTo(k * 14 + 30, r.h / 2); c.stroke(); }
      text(c, '?', 0, 0, 36, '#fff', 4);
    } else {
      c.fillStyle = 'rgba(255,253,247,0.6)'; c.fill(); c.setLineDash([6, 5]); c.lineWidth = 2; c.strokeStyle = 'rgba(26,34,51,0.5)'; c.stroke(); c.setLineDash([]);
      var sz2 = Math.min(r.w - 10, r.h - 30);
      silhouette(c, 0, -r.h / 2 + 4 + sz2 / 2, sz2);
      text(c, '?', 0, -r.h / 2 + 4 + sz2 / 2, Math.round(sz2 * 0.5), '#fff', 4);
      if (r.h >= 70) text(c, '스테이지 ' + (i + 1), 0, r.h / 2 - 13, 11, 'rgba(26,34,51,0.6)', 0, 'center', '800');
    }
    c.restore();
  }

  /* ───────── 세계 ───────── */
  function drawWorld(c, g, t) {
    var w = g.world, th = w ? w.stage.theme : G.THEMES[0];
    var fx = G.fx;
    var x0 = -view.ox / view.s, y0 = -view.oy / view.s, x1 = (view.cw - view.ox) / view.s, y1 = (view.ch - view.oy) / view.s;
    A.background(c, th, w ? w.scroll : t * 60, x0, y0, x1, y1, t);
    if (!w) return;
    var dark = th.top === '#3A3F7A' || th.top === '#232A5C' || th.top === '#5A4A8C';
    c.save();
    c.translate(fx.shakeX, fx.shakeY);
    var p = w.player, i, a;
    // 예고 (적 아래 바닥 층에 영역, 위에 점선)
    drawTele(c, w, t);
    a = w.it.a; for (i = 0; i < a.length; i++) if (a[i].on) A.item(c, a[i], t + i);
    var px = view.dpr * view.s;
    a = w.en.a; for (i = 0; i < a.length; i++) if (a[i].on) A.enemy(c, a[i], th.ground, t, px);
    if (w.boss) A.boss(c, w.boss, t, w.no, p.x, p.y);
    A.pbullets(c, w.pb);
    // 강탈 톱니 / 번개
    if (p.sub === 'saw' && w.sawX != null && w.state !== 'over') A.gear(c, w.sawX, w.sawY, 10, t * 12, P.gold);
    for (i = 0; i < w.zaps.length; i++) {
      var z = w.zaps[i]; if (z.t <= 0) continue;
      c.strokeStyle = '#FFF6A0'; c.lineWidth = 3; c.beginPath(); c.moveTo(z.x1, z.y1);
      for (var k = 1; k < 5; k++) c.lineTo(z.x1 + (z.x2 - z.x1) * k / 5 + (k % 2 ? 6 : -6), z.y1 + (z.y2 - z.y1) * k / 5);
      c.lineTo(z.x2, z.y2); c.stroke();
    }
    // 기체 + 윙맨
    if (w.state !== 'over') {
      var blink = p.inv > 0 && p.inv < 50 && Math.floor(t * 16) % 2 === 0;
      if (p.wlv >= 3) { A.wingman(c, 'buka', w.wings[0].x, w.wings[0].y, t); A.wingman(c, 'ybuggi', w.wings[1].x, w.wings[1].y, t + 0.3); }
      A.plane(c, p.x, p.y, t, Math.max(-1, Math.min(1, p.vx / 400)), blink ? 0.35 : 1);
    }
    // 적 탄: 늘 아군 탄·기체 위
    A.ebullets(c, w.eb, view.dpr * view.s);
    // 파티클
    drawParticles(c);
    // 연어 돌진
    if (w.salmon) {
      var im = pyoImg(2, dark);
      var sy = w.salmon.y;
      c.save(); c.globalAlpha = 0.5; c.strokeStyle = '#FFC8D8'; c.lineWidth = 6; c.lineCap = 'round';
      for (k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(w.salmon.x + k * 22, sy + 40); c.lineTo(w.salmon.x + k * 22, sy + 120); c.stroke(); }
      c.restore();
      if (im) c.drawImage(im, w.salmon.x - 60, sy - 60, 120, 120);
    }
    // 판정 점: 드래그 중이거나 적탄이 가까울 때
    if (w.state === 'play' && g.showDot) {
      A.circle(c, p.x, p.y, C.player.hitR + 0.5); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke();
    }
    drawStamps(c);
    c.restore();
    // 흰 플래시 (졸개 격파 2프레임)
    for (i = 0; i < fx.flashes.length; i++) { var f = fx.flashes[i]; A.circle(c, f.x, f.y, f.r); c.fillStyle = '#fff'; c.fill(); }
    // 팝업
    for (i = 0; i < fx.popups.length; i++) {
      var pp = fx.popups[i], age = pp.max - pp.life, sc = age < 0.1 ? 1 + age * 3 : 1.3 - Math.min(0.3, (age - 0.1) * 3);
      c.save(); c.globalAlpha = Math.min(1, pp.life * 3); c.translate(pp.x, pp.y); c.scale(sc, sc);
      text(c, pp.t, 0, 0, pp.s, pp.c, 4); c.restore();
    }
  }

  /* 「강탈!」 도장: 0.12초 동안 2.2배 → 1배로 쾅, 잠깐 눌린 듯 납작, 끝 0.25초에 흐려짐 */
  function drawStamps(c) {
    var st = G.fx.stamps;
    for (var i = 0; i < st.length; i++) {
      var o = st[i], k = o.t, sc, al;
      if (k < 0.12) { var e = k / 0.12; sc = 2.2 - 1.2 * e * e; al = 0.35 + 0.65 * e; }
      else { var b = k - 0.12; sc = 1 + Math.max(0, 0.08 - b * 0.6) * Math.sin(b * 40); al = 1; }
      if (k > o.max - 0.25) al = Math.max(0, (o.max - k) / 0.25);
      if (k >= 0.12 && k < 0.3) { c.save(); c.globalAlpha = (0.3 - k) / 0.18 * 0.6; A.circle(c, o.x, o.y, 40 + (k - 0.12) * 260); c.lineWidth = 4; c.strokeStyle = '#E8304A'; c.stroke(); c.restore(); }
      A.stamp(c, o.x, o.y, sc, o.rot, al);
    }
  }

  function drawTele(c, w, t) {
    var tl = w.tele;
    for (var i = 0; i < tl.length; i++) {
      var o = tl[i], k = o.t / o.max, pulse = 0.5 + 0.5 * Math.sin(t * 22);
      c.save();
      c.setLineDash([8, 6]); c.lineDashOffset = -t * 40;
      c.strokeStyle = P.warn; c.lineWidth = 2.5;
      if (o.shape === 'lane') {
        c.fillStyle = 'rgba(255,138,0,' + (0.1 + 0.12 * pulse) + ')';
        c.fillRect(o.x - o.w / 2, 0, o.w, SH);
        c.strokeRect(o.x - o.w / 2, -4, o.w, SH + 8);
        c.setLineDash([]);
        text(c, '!', o.x, 70 + (1 - k) * 6, 22, '#fff', 4);
      } else if (o.shape === 'wall') {
        c.fillStyle = 'rgba(255,138,0,' + (0.12 + 0.12 * pulse) + ')';
        c.fillRect(0, o.y - 10, o.gx - o.gw / 2, SH - o.y + 10); c.fillRect(o.gx + o.gw / 2, o.y - 10, SW - o.gx - o.gw / 2, SH - o.y + 10);
        c.beginPath(); c.moveTo(0, o.y); c.lineTo(o.gx - o.gw / 2, o.y); c.moveTo(o.gx + o.gw / 2, o.y); c.lineTo(SW, o.y); c.stroke();
        c.setLineDash([]);
        c.strokeStyle = '#fff'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(o.gx - o.gw / 2, o.y - 10); c.lineTo(o.gx - o.gw / 2, o.y + 30); c.moveTo(o.gx + o.gw / 2, o.y - 10); c.lineTo(o.gx + o.gw / 2, o.y + 30); c.stroke();
        text(c, '틈', o.gx, o.y + 46, 14, '#fff', 4);
      }
      c.restore();
    }
  }

  function drawParticles(c) {
    var a = G.fx.particles, rs = G.fx.rings, i;
    for (i = 0; i < rs.length; i++) {
      var r = rs[i], k = 1 - r.life / r.max;
      c.globalAlpha = 1 - k; A.circle(c, r.x, r.y, r.r0 + (r.r1 - r.r0) * k); c.lineWidth = r.lw; c.strokeStyle = r.c; c.stroke();
    }
    for (i = 0; i < a.length; i++) {
      var q = a[i];
      if (q.life <= 0) continue;
      var al = Math.min(1, q.life / q.max * 2);
      c.globalAlpha = al;
      if (q.k === 'gear') { A.gearSprite(c, q.x, q.y, q.s, q.a, q.c, view.dpr * view.s); }
      else if (q.k === 'puff') { A.circle(c, q.x, q.y, q.s * (1.3 - q.life / q.max * 0.3)); c.fillStyle = q.c; c.fill(); }
      else if (q.k === 'confetti') { c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillStyle = q.c; c.fillRect(-q.s, -q.s * 0.5, q.s * 2, q.s); c.restore(); }
      else { A.circle(c, q.x, q.y, q.s); c.fillStyle = q.c; c.fill(); }
    }
    c.globalAlpha = 1;
  }

  /* ───────── HUD ───────── */
  var WNAME = { base: '기본', red: '확산', blue: '관통 레이저', green: '유도' };
  var WCOL = { base: '#FFF6E5', red: P.red, blue: P.blue, green: P.green };
  function drawHud(c, g, t) {
    var w = g.world, p = w.player;
    // 보스 체력바 (맨 위)
    var b = w.boss;
    if (b && !b.dead) {
      var bw = SW - 70, k = b.enterT > 0 ? 1 - b.enterT / 2.2 : b.hp / b.max;
      text(c, b.name, 14, 14, 12, '#fff', 3.5, 'left');
      A.rr(c, 12, 23, bw, 12, 6); c.fillStyle = 'rgba(26,34,51,0.55)'; c.fill();
      if (k > 0) { A.rr(c, 12, 23, Math.max(10, bw * k), 12, 6); c.fillStyle = b.role === 'mid' ? P.orange : P.magenta; c.fill(); }
      A.rr(c, 12, 23, bw, 12, 6); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      var np = b.def.phases.length;
      for (var pi = 1; pi < np; pi++) { var px = 12 + bw * (1 - pi / np); c.fillStyle = INK; c.fillRect(px - 1, 23, 2, 12); }
    }
    // 일시정지 (오른쪽 위)
    var pr = UI.pause;
    A.rr(c, pr.x, pr.y, pr.w, pr.h, 12); c.fillStyle = 'rgba(255,246,229,0.85)'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    c.fillStyle = INK; c.fillRect(pr.x + 13, pr.y + 11, 4, 16); c.fillRect(pr.x + 21, pr.y + 11, 4, 16);
    // 점수 (왼) · 하트 (오)
    text(c, String(p.score).replace(/\B(?=(\d{3})+(?!\d))/g, ','), 14, 58, 19, '#fff', 4, 'left');
    var maxShow = Math.max(3, p.hearts);
    for (var h = 0; h < maxShow; h++) heart(c, SW - 22 - h * 22, 58, 9, h < p.hearts);
    // 무기 표시
    var wl = WNAME[p.wcol] + ' Lv' + p.wlv;
    A.rr(c, 12, 74, 14, 14, 4); c.fillStyle = WCOL[p.wcol]; c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke();
    text(c, wl, 32, 82, 12, '#fff', 3, 'left');
    if (p.sub) text(c, '+ ' + G.World.SUB_NAMES[p.sub], 14, 100, 11, P.gold, 3, 'left');
    text(c, w.daily ? '오늘의 비행' : 'STAGE ' + w.no, SW - 14, 82, 11, '#fff', 3, 'right');
    if (p.steals) text(c, '⚙×' + p.steals, SW - 14, 100, 11, P.gold, 3, 'right');
    // 폭탄 버튼 (왼쪽 아래, 64px) + 연어 게이지
    var br = UI.bomb, cx = br.x + br.w / 2, cy = br.y + br.h / 2;
    A.circle(c, cx, cy + 3, 32); c.fillStyle = INK; c.fill();
    A.circle(c, cx, cy, 32); c.fillStyle = p.bombs > 0 ? 'rgba(255,246,229,0.92)' : 'rgba(255,246,229,0.5)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    var gk = p.gauge / C.player.gaugeMax;
    c.beginPath(); c.arc(cx, cy, 27, -PI / 2, -PI / 2 + TAU * gk); c.strokeStyle = '#FF8FB0'; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); c.lineCap = 'butt';
    // 폭탄 그림: 태엽 꽃 폭탄
    A.circle(c, cx, cy - 2, 11); c.fillStyle = P.metal; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.6)'; A.circle(c, cx - 4, cy - 6, 3); c.fill();
    c.beginPath(); c.moveTo(cx + 6, cy - 10); c.quadraticCurveTo(cx + 12, cy - 18, cx + 9, cy - 20); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    text(c, '×' + p.bombs, cx, cy + 19, 13, '#fff', 3.5);
    text(c, '연어', cx, br.y - 8, 10, '#FFC8D8', 3);
  }

  function ribbon(c, rb, t) {
    var k = rb.t, ink = k < 0.35 ? k / 0.35 : k > 2.1 ? Math.max(0, 1 - (k - 2.1) / 0.3) : 1;
    var off = (1 - Math.min(1, k / 0.35)) * -SW;
    c.save(); c.globalAlpha = ink;
    c.translate(SW / 2 + off, SH * 0.34); c.rotate(-0.08);
    for (var s = 0; s < 2; s++) {
      var y = s ? 34 : -30, h = s ? 18 : 50;
      c.fillStyle = INK; c.fillRect(-SW, y - h / 2 + 4, SW * 2, h);
      c.fillStyle = s ? P.orange : P.cream; c.fillRect(-SW, y - h / 2, SW * 2, h);
      c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(-SW, y - h / 2, SW * 2, h);
      if (!s) { c.save(); c.beginPath(); c.rect(-SW, y - h / 2, SW * 2, h); c.clip(); c.fillStyle = 'rgba(255,61,127,0.18)'; for (var i = -20; i < 20; i++) c.fillRect(i * 28 + (t * 60) % 28, y - h / 2, 12, h); c.restore(); }
    }
    text(c, rb.role === 'mid' ? '중간보스 등장!' : '보스 등장!', 0, 34, 12, '#fff', 3);
    text(c, rb.name, 0, -30, 24, P.magenta, 5);
    c.restore();
  }

  function stageBanner(c, g, t) {
    var k = g.bannerT;
    if (k <= 0) return;
    var a = Math.min(1, k * 3, (2.4 - (2.4 - k)) * 3);
    c.save(); c.globalAlpha = Math.min(1, k * 2);
    var st = g.world.stage;
    if (st.daily) {
      text(c, '오늘의 비행', SW / 2, SH * 0.36, 32, P.scarf, 6);
      text(c, '「' + st.themeName + '」 · ' + (g.daily ? g.daily.tries + '번째 도전' : ''), SW / 2, SH * 0.36 + 36, 16, '#fff', 4);
    } else {
      text(c, 'STAGE ' + st.no, SW / 2, SH * 0.36, 34, '#fff', 6);
      text(c, '「' + st.name + '」', SW / 2, SH * 0.36 + 36, 18, '#fff', 4);
    }
    c.restore();
  }

  /* ───────── 화면들 ───────── */
  function veil(c, a) { c.fillStyle = 'rgba(26,34,51,' + a + ')'; c.fillRect(-view.ox / view.s - 2, -view.oy / view.s - 2, view.cw / view.s + 4, view.ch / view.s + 4); }

  function drawTitle(c, g, t) {
    text(c, '버기', SW / 2, 96, 30, P.scarf, 6);
    text(c, '스카이 레이드', SW / 2, 136, 40, '#fff', 7);
    text(c, 'BUGGI SKY RAID', SW / 2, 172, 13, P.cream, 3.5);
    A.plane(c, SW / 2 + Math.sin(t * 1.3) * 30, 240 + Math.sin(t * 2.1) * 8, t, Math.cos(t * 1.3) * 0.5, 1);
    var unlocked = Math.min(C.stageCount, g.cleared + 1);
    button(c, UI.tStart, g.cleared ? '출격! 스테이지 ' + unlocked : '출격!', { color: P.buggi, size: 22, textColor: '#fff', stroke: 4 });
    // 오늘의 비행: 하루 한 맵, 오늘 최고 점수·시도 수
    var dr = UI.tDaily, di = g.dailyInfo ? g.dailyInfo() : null;
    button(c, dr, '', { color: '#FFE9A8' });
    var md = di ? di.date.slice(5).replace('-', '/') : '';
    text(c, (di && G.daily.isNewYear(di.date) ? '☀ 새해 첫 비행 ' : '☀ 오늘의 비행 ') + md, dr.x + dr.w / 2, dr.y + 17, 16, INK);
    text(c, di && di.tries ? '오늘 최고 ' + di.best.toLocaleString() + ' · ' + di.tries + '번 도전' : '하루 한 맵 · 모두 같은 하늘', dr.x + dr.w / 2, dr.y + 36, 11, '#5A6070', 0, 'center', '800');
    button(c, UI.tSelect, '스테이지 선택 (' + g.cleared + '/12 클리어)', { size: 15 });
    var got = g.cards.filter(Boolean).length;
    button(c, UI.tDex, '표하슬핑 도감 ' + got + '/12', { size: 15, color: '#FFE0EA' });
    button(c, UI.tSound, G.audio.isMuted() ? '소리 끔' : '소리 켬', { size: 14 });
    button(c, UI.tShake, G.fx.shakeOn ? '흔들림 켬' : '흔들림 끔', { size: 14 });
    G.home.draw(c, UI.tHome.x, UI.tHome.y, '게임랜드', UI.tHome.w);
    if (g.best) text(c, '최고 점수 ' + g.best.toLocaleString(), SW / 2, 308, 13, '#fff', 3.5);
    text(c, '드래그 = 이동 (자동 발사) · 폭탄 = 왼쪽 아래 / X · Space', SW / 2, 616, 10.5, INK, 0, 'center', '800');
  }

  function drawSelect(c, g, t) {
    veil(c, 0.25);
    text(c, '스테이지 선택', SW / 2, 64, 24, '#fff', 5);
    button(c, UI.back, '◀ 뒤로', { size: 14 });
    for (var i = 0; i < 12; i++) {
      var r = selRect(i), st = G.STAGES[i], open = i <= g.cleared, th = st.theme;
      A.rr(c, r.x, r.y + 4, r.w, r.h, 14); c.fillStyle = INK; c.fill();
      A.rr(c, r.x, r.y, r.w, r.h, 14);
      var gr = c.createLinearGradient(0, r.y, 0, r.y + r.h); gr.addColorStop(0, th.top); gr.addColorStop(1, th.bot);
      c.fillStyle = gr; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
      text(c, String(i + 1), r.x + r.w / 2, r.y + 34, 30, '#fff', 5);
      var nm = st.name.length > 7 ? st.name.slice(0, 7) + '…' : st.name;
      text(c, nm, r.x + r.w / 2, r.y + 68, 11.5, '#fff', 3);
      if (g.cards[i]) text(c, '★ 카드', r.x + r.w / 2, r.y + 92, 11, P.gold, 3);
      else if (open) text(c, i < g.cleared ? '클리어' : '도전!', r.x + r.w / 2, r.y + 92, 11, '#fff', 3);
      if (!open) {
        A.rr(c, r.x, r.y, r.w, r.h, 14); c.fillStyle = 'rgba(26,34,51,0.55)'; c.fill();
        c.fillStyle = P.cream; A.rr(c, r.x + r.w / 2 - 11, r.y + r.h / 2 + 4, 22, 18, 4); c.fill();
        c.beginPath(); c.arc(r.x + r.w / 2, r.y + r.h / 2 + 4, 7, PI, 0); c.lineWidth = 3.5; c.strokeStyle = P.cream; c.stroke();
      }
    }
  }

  function drawDex(c, g, t) {
    veil(c, 0.35);
    var got = g.cards.filter(Boolean).length;
    text(c, '표하슬핑 도감', SW / 2, 52, 24, '#fff', 5);
    text(c, got + ' / 12', SW / 2, 78, 14, got === 12 ? P.gold : '#fff', 3.5);
    button(c, UI.back, '◀ 뒤로', { size: 14 });
    for (var i = 0; i < 12; i++) {
      card(c, dexRect(i), i, g.cards[i], null, t);
    }
    if (got === 12) {
      c.save(); c.globalAlpha = 0.95;
      A.rr(c, 70, 606, 220, 28, 14); c.fillStyle = P.gold; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
      text(c, '★ 도감 완성! ★', SW / 2, 620, 15, INK);
      c.restore();
    }
  }

  function drawPause(c, g, t) {
    veil(c, 0.55);
    panel(c, 46, 120, 268, 364);
    text(c, '일시정지', SW / 2, 160, 24, INK);
    button(c, UI.pResume, '계속하기', { color: P.buggi, size: 19, textColor: '#fff', stroke: 4 });
    button(c, UI.pRestart, '스테이지 처음부터', { size: 15 });
    button(c, UI.pSound, G.audio.isMuted() ? '소리 끔' : '소리 켬', { size: 14 });
    button(c, UI.pShake, G.fx.shakeOn ? '흔들림 켬' : '흔들림 끔', { size: 14 });
    button(c, UI.pTitle, '타이틀', { size: 14 });
    G.home.draw(c, UI.pHome.x, UI.pHome.y, '게임랜드로', UI.pHome.w);
  }

  /** 깜빡이는 "탭해서 계속" */
  function tapHint(c, x, y, t, color) {
    c.save(); c.globalAlpha *= 0.45 + 0.55 * Math.abs(Math.sin(t * 3));
    text(c, '탭해서 계속', x, y, 14, color || '#fff', color ? 0 : 3.5);
    c.restore();
  }

  /* 결과 화면: 375x667 (논리 360x640) 에서 패널 안에 다 들어가게. 결과 → 카드 뒤집기 → (탭) */
  /** 다음 카드 한 줄 (보상 아님, 정보만): 실루엣 + 「스테이지 N 깨면 ○○」 */
  function nextCardRow(c, x, y, w, next, t) {
    A.rr(c, x, y, w, 50, 12); c.fillStyle = 'rgba(26,34,51,0.07)'; c.fill();
    if (next < 0) { text(c, '★ 도감 12장 완성! ★', x + w / 2, y + 25, 14, '#C08A00'); return; }
    card(c, { x: x + 8, y: y + 4, w: 36, h: 42 }, next, false, null, t);
    var line = '스테이지 ' + (next + 1) + ' 깨면 「' + C.cards[next].name + '」';
    var fs = 13.5; c.font = '900 ' + fs + 'px ' + FONT;
    while (fs > 10 && c.measureText(line).width > w - 64) { fs -= 0.5; c.font = '900 ' + fs + 'px ' + FONT; }
    text(c, '다음 카드', x + 54, y + 15, 10.5, '#5A6070', 0, 'left', '800');
    text(c, line, x + 54, y + 33, fs, INK, 0, 'left');
  }

  function drawResult(c, g, t) {
    var w = g.world, r = g.result;
    if (!r) return;
    var k = Math.min(1, w.stateT * 4);
    c.save(); c.globalAlpha = k;
    veil(c, 0.3);
    var hasCard = r.newCard >= 0;
    var ph = (hasCard ? 400 : 236) + (r.hits === 0 ? 34 : 0) + 56 + 48 + (r.daily ? 0 : 0), y0 = Math.max(8, Math.round((SH - ph) / 2) - 10);
    panel(c, 40, y0, 280, ph);
    var y = y0 + 36;
    text(c, r.daily ? '오늘의 비행 클리어!' : '스테이지 ' + w.no + ' 클리어!', SW / 2, y, 24, P.magenta, 0); y += 40;
    text(c, '점수 ' + w.player.score.toLocaleString(), SW / 2, y, 18, INK); y += 28;
    text(c, '피격 ' + r.hits + '회 · 강탈 ' + w.player.steals + '개', SW / 2, y, 16, INK, 0, 'center', '800'); y += 30;
    if (r.hits === 0) { A.rr(c, SW / 2 - 52, y - 14, 104, 28, 14); c.fillStyle = P.gold; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); text(c, '노히트!', SW / 2, y, 15, INK); y += 34; }
    text(c, r.heartFull ? '하트 가득' : '하트 +1', SW / 2, y, 14, '#E0406A', 0, 'center', '900'); y += 26;
    if (hasCard) {
      var ft = (w.stateT - 0.5) / 1.2;
      var cr = { x: SW / 2 - 60, y: y, w: 120, h: 140 };
      card(c, cr, r.newCard, true, Math.max(0, Math.min(1, ft)), t);
      y += 140 + 22;
      if (ft >= 1) text(c, '도감 카드 획득! 「' + C.cards[r.newCard].name + '」', SW / 2, y, 14, P.magenta);
      y += 22;
    } else if (r.daily) {
      var dd = g.daily || { best: 0, tries: 0 };
      text(c, '오늘 최고 ' + dd.best.toLocaleString() + ' · ' + dd.tries + '번 도전', SW / 2, y, 14, '#5A6070', 0, 'center', '800'); y += 26;
    } else {
      text(c, '도감 ✓ ' + C.cards[r.card].name, SW / 2, y, 14, '#5A6070', 0, 'center', '800'); y += 26;
    }
    nextCardRow(c, 56, y, 248, r.next, t); y += 58;
    var ready = w.stateT >= (hasCard ? 1.7 : 0.8);
    UI.rShare.y = y0 + ph - 92;
    if (ready && !r.completeNow && !r.milestoneNow) {
      button(c, UI.rShare, '공유 ↗', { size: 15, color: '#DDF3FF' });
      tapHint(c, SW / 2, y0 + ph - 24, t, INK);
    }
    c.restore();
  }

  /* 도감 4장·8장째: 표하슬핑 그림은 그대로, 둘레에 소품(4장 리본 배지, 8장 왕관 배지)과 글자만. 탭해서 닫기 */
  function drawMilestone(c, g, t) {
    var m = g.milestone; if (!m) return;
    var k = m.t, a = Math.min(1, k * 4);
    c.save(); c.globalAlpha = a;
    veil(c, 0.78);
    var big = m.n >= 8;
    text(c, big ? '도감 8장! 거의 다 왔어요' : '도감 4장! 벌써 3분의 1', SW / 2, 104, 21, P.gold, 5);
    text(c, m.n + ' / 12', SW / 2, 136, 17, '#fff', 4);
    // 모은 카드: 4장 → 한 줄, 8장 → 두 줄 (튀어나오기)
    var cols = 4, cw = 70, ch = 84;
    for (var i = 0; i < m.n; i++) {
      var ai = k - 0.1 - i * 0.09; if (ai <= 0) continue;
      var pop = ai < 0.25 ? Math.sin(ai / 0.25 * PI / 2) * 1.12 : 1 + Math.max(0, 0.12 - (ai - 0.25));
      var col = i % cols, row = Math.floor(i / cols);
      var bx = SW / 2 + (col - 1.5) * 78, by = 214 + row * 96 + (big ? 0 : 30);
      c.save(); c.translate(bx, by); c.scale(pop, pop);
      card(c, { x: -cw / 2, y: -ch / 2, w: cw, h: ch }, nthGot(g.cards, i), true, null, t);
      c.restore();
    }
    // 소품 배지 (카드 아래 가운데)
    var badgeY = big ? 430 : 360, bk = Math.max(0, Math.min(1, (k - 0.1 - m.n * 0.09) / 0.3));
    if (bk > 0) {
      c.save(); c.translate(SW / 2, badgeY); var bs = bk < 1 ? 0.6 + 0.5 * Math.sin(bk * PI / 2) : 1; c.scale(bs, bs); c.rotate(Math.sin(t * 2) * 0.05);
      // 리본 꼬리
      c.fillStyle = big ? P.magenta : '#4FA8FF';
      c.beginPath(); c.moveTo(-16, 10); c.lineTo(-26, 46); c.lineTo(-14, 40); c.lineTo(-6, 50); c.lineTo(0, 14); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      c.beginPath(); c.moveTo(16, 10); c.lineTo(26, 46); c.lineTo(14, 40); c.lineTo(6, 50); c.lineTo(0, 14); c.closePath(); c.fill(); c.stroke();
      A.circle(c, 0, 0, 30); c.fillStyle = P.gold; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
      A.circle(c, 0, 0, 23); c.lineWidth = 1.5; c.strokeStyle = 'rgba(26,34,51,0.5)'; c.stroke();
      if (big) { // 왕관
        c.beginPath(); c.moveTo(-15, 8); c.lineTo(-17, -10); c.lineTo(-8, -2); c.lineTo(0, -14); c.lineTo(8, -2); c.lineTo(17, -10); c.lineTo(15, 8); c.closePath();
        c.fillStyle = '#FFF6A0'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      } else text(c, '★', 0, 1, 26, '#FFF6A0', 3);
      c.restore();
    }
    var nx = m.next;
    if (k > 0.6) text(c, nx >= 0 ? '다음은 스테이지 ' + (nx + 1) + ' 「' + C.cards[nx].name + '」' : '', SW / 2, badgeY + 78, 14, '#fff', 3.5);
    if (k >= 1.4) tapHint(c, SW / 2, 600, t);
    c.restore();
  }
  function nthGot(cards, n) { for (var i = 0, j = 0; i < cards.length; i++) if (cards[i]) { if (j === n) return i; j++; } return n; }

  function drawOver(c, g, t) {
    var k = Math.min(1, g.overT * 3), o = g.over, w = g.world;
    c.save(); c.globalAlpha = k;
    veil(c, 0.5);
    panel(c, 46, 160, 268, 364);
    text(c, '격추됐어요', SW / 2, 196, 26, INK);
    var d = G.World.stageDefaults(w.no);
    text(c, w.daily ? '오늘의 비행 · 같은 맵 처음부터' : '스테이지 ' + w.no + ' 처음부터 · 무기 Lv' + d.wlv + ' · 하트 ' + d.hearts, SW / 2, 226, 13, '#5A6070', 0, 'center', '800');
    text(c, '점수 ' + w.player.score.toLocaleString() + ' · 강탈 ' + w.player.steals + '개', SW / 2, 254, 16, INK);
    var bestT = w.daily ? (g.daily ? '오늘 최고 ' + g.daily.best.toLocaleString() + ' · ' + g.daily.tries + '번 도전' : '') : g.best ? '최고 ' + g.best.toLocaleString() : '';
    if (o && o.boss) bestT += (bestT ? ' · ' : '') + '보스 남은 HP ' + o.hpPct + '%';
    if (bestT) text(c, bestT, SW / 2, 278, 12, '#5A6070', 0, 'center', '800');
    // 정보 한 줄 (보상 아님): 다음 미획득 카드 실루엣 + 「스테이지 N 깨면 ○○」
    if (o) nextCardRow(c, 62, 300, 236, o.next, t);
    button(c, UI.oRetry, '다시 도전', { color: P.buggi, size: 22, textColor: '#fff', stroke: 4 });
    button(c, UI.oTitle, '타이틀', { size: 15 });
    button(c, UI.oShare, '공유 ↗', { size: 15, color: '#DDF3FF' });
    G.home.draw(c, UI.oHome.x, UI.oHome.y);   // 회의 #14: 결과(격추) 화면 왼쪽 위 아이콘
    c.restore();
  }

  function drawNext(c, g, t) {
    veil(c, 0.3);
    var n = g.world.no + 1, st = G.STAGES[n - 1];
    panel(c, 40, 190, 280, 330);
    text(c, '다음 스테이지', SW / 2, 230, 18, '#5A6070');
    text(c, 'STAGE ' + n, SW / 2, 272, 34, P.magenta);
    text(c, '「' + st.name + '」', SW / 2, 312, 18, INK);
    text(c, Math.max(0, Math.ceil(g.nextT)) + '초 뒤 자동 출발', SW / 2, 350, 13, '#5A6070', 0, 'center', '800');
    button(c, UI.nNext, '바로 출발 ▶', { color: P.buggi, size: 21, textColor: '#fff', stroke: 4 });
    button(c, UI.nSelect, '스테이지 선택', { size: 15 });
  }

  function drawEnding(c, g, t) {
    veil(c, 0.35);
    panel(c, 30, 130, 300, 410);
    text(c, '모든 스테이지 클리어!', SW / 2, 172, 22, P.magenta);
    text(c, '12장 모두 모았어요', SW / 2, 206, 16, INK);
    text(c, '점수 ' + g.world.player.score.toLocaleString(), SW / 2, 240, 17, INK);
    A.plane(c, SW / 2, 320 + Math.sin(t * 2) * 6, t, 0, 1);
    button(c, UI.eDex, '표하슬핑 도감', { size: 16, color: '#FFE0EA' });
    button(c, UI.eTitle, '타이틀', { size: 16 });
  }

  /* 12장 완성 화면: 12장이 0.15초 간격으로 튀어나오고, 축하 카드(12번째)가 가운데로 커진다. 탭해야 닫힘 */
  function drawComplete(c, g, t) {
    var cp = g.complete;
    if (!cp) return;
    var k = cp.t;
    veil(c, Math.min(0.95, k * 3));
    text(c, '★ 표하슬핑 도감 완성! ★', SW / 2, 96, 22, P.gold, 5);
    var lastIn = 11 * 0.15 + 0.3;              // 마지막 카드가 다 튀어나온 시각
    var moveK = Math.max(0, Math.min(1, (k - lastIn - 0.2) / 0.5));   // 축하 카드 가운데로
    for (var i = 0; i < 12; i++) {
      var ai = k - i * 0.15; if (ai <= 0) continue;
      var pop = ai < 0.3 ? Math.sin(ai / 0.3 * PI / 2) * 1.15 : 1 + Math.max(0, 0.15 - (ai - 0.3)) ;
      var col = i % 4, row = Math.floor(i / 4);
      var bx = 22 + col * 80 + 37, by = 130 + row * 100 + 45;
      var cw = 74, ch = 90;
      if (i === 11 && moveK > 0) {
        var e = moveK * moveK * (3 - 2 * moveK);
        bx += (SW / 2 - bx) * e; by += (SH * 0.5 - by) * e; cw += (128 - cw) * e; ch += (156 - ch) * e;
      }
      c.save(); c.translate(bx, by); c.scale(pop, pop);
      if (i !== 11 && moveK > 0) c.globalAlpha *= 1 - 0.35 * moveK;
      card(c, { x: -cw / 2, y: -ch / 2, w: cw, h: ch }, i, true, null, t);
      c.restore();
    }
    if (moveK >= 1) {
      text(c, '12장 모두 모았어요!', SW / 2, SH * 0.5 + 104, 17, '#fff', 4);
    }
    if (k >= 12 * 0.15 + 0.9) tapHint(c, SW / 2, 600, t);
  }

  function frame(c, g, t) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    var d = view.dpr, s = view.s;
    c.setTransform(d * s, 0, 0, d * s, d * view.ox, d * view.oy);
    drawWorld(c, g, t);
    if (g.world && (g.screen === 'play' || g.screen === 'over' || g.screen === 'next' || g.screen === 'ending')) {
      if (g.screen === 'play') {
        drawHud(c, g, t);
        if (g.ribbon) ribbon(c, g.ribbon, t);
        stageBanner(c, g, t);
        if (G.fx.hurt > 0) { c.save(); c.globalAlpha = G.fx.hurt * 1.2; var rg = c.createRadialGradient(SW / 2, SH / 2, SH * 0.3, SW / 2, SH / 2, SH * 0.7); rg.addColorStop(0, 'rgba(255,61,127,0)'); rg.addColorStop(1, 'rgba(255,61,127,0.5)'); c.fillStyle = rg; c.fillRect(0, 0, SW, SH); c.restore(); }
        if (G.fx.flashScreen > 0) { c.save(); c.globalAlpha = Math.min(0.8, G.fx.flashScreen * 3); c.fillStyle = G.fx.flashColor; c.fillRect(-view.ox / s, -view.oy / s, view.cw / s, view.ch / s); c.restore(); }
        if (g.world.state === 'result') drawResult(c, g, t);
        if (g.paused) drawPause(c, g, t);
      } else if (g.screen === 'over') { drawHud(c, g, t); drawOver(c, g, t); }
      else if (g.screen === 'next') drawNext(c, g, t);
      else if (g.screen === 'ending') drawEnding(c, g, t);
    } else if (g.screen === 'title') drawTitle(c, g, t);
    else if (g.screen === 'select') drawSelect(c, g, t);
    else if (g.screen === 'dex') drawDex(c, g, t);
    if (g.screen === 'play' && g.world && g.world.state === 'result') drawMilestone(c, g, t);
    drawComplete(c, g, t);
    if (g.screen !== 'play') drawParticles(c);
  }

  G.render = { view: view, fit: fit, toLogical: toLogical, frame: frame, UI: UI, inRect: inRect, selRect: selRect, dexRect: dexRect, loadPyo: loadPyo };
})();

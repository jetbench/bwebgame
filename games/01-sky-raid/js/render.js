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
    tStart: { x: 70, y: 352, w: 220, h: 58, r: 18 },
    tSelect: { x: 70, y: 424, w: 220, h: 46 },
    tDex: { x: 70, y: 480, w: 220, h: 46 },
    tSound: { x: 22, y: 556, w: 100, h: 40 },
    tShake: { x: 130, y: 556, w: 100, h: 40 },
    tHome: { x: 238, y: 556, w: 100, h: 40 },
    back: { x: 14, y: 12, w: 84, h: 38 },
    // 일시정지
    pResume: { x: 70, y: 196, w: 220, h: 52 },
    pRestart: { x: 70, y: 260, w: 220, h: 44 },
    pSound: { x: 70, y: 314, w: 106, h: 44 },
    pShake: { x: 184, y: 314, w: 106, h: 44 },
    pTitle: { x: 70, y: 368, w: 106, h: 44 },
    pHome: { x: 184, y: 368, w: 106, h: 44 },
    // 게임오버
    oRetry: { x: 70, y: 360, w: 220, h: 60, r: 18 },
    oTitle: { x: 70, y: 432, w: 220, h: 44 },
    // 다음 스테이지
    nNext: { x: 70, y: 380, w: 220, h: 60, r: 18 },
    nSelect: { x: 70, y: 452, w: 220, h: 44 },
    eTitle: { x: 70, y: 470, w: 220, h: 48 },
    eDex: { x: 70, y: 410, w: 220, h: 48 }
  };
  function selRect(i) { var col = i % 3, row = Math.floor(i / 3); return { x: 18 + col * 110, y: 92 + row * 122, w: 104, h: 112 }; }
  function dexRect(i) { var col = i % 3, row = Math.floor(i / 3); return { x: 18 + col * 110, y: 96 + row * 128, w: 104, h: 120 }; }

  /* ───────── 표하슬핑 그림 (원본 그대로, 실루엣만 따로 만든다) ───────── */
  var pyo = { light: [], dark: [], sil: [] };
  function loadPyo() {
    C.cards.forEach(function (cd, i) {
      var a = new Image(); a.src = 'assets/pyo/light/' + cd.file + '.png'; pyo.light[i] = a;
      a.onload = function () { // 못 얻은 칸 실루엣 (도감에서만)
        try {
          var cv = document.createElement('canvas'); cv.width = a.naturalWidth; cv.height = a.naturalHeight;
          var g = cv.getContext('2d'); g.drawImage(a, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#B8B0D8'; g.fillRect(0, 0, cv.width, cv.height);
          pyo.sil[i] = cv;
        } catch (e) { /* file:// 에서 막히면 실루엣 대신 ? 만 */ }
      };
      var d = new Image(); d.src = 'assets/pyo/dark/' + cd.file + '.png'; pyo.dark[i] = d;
    });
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
      var sl = pyo.sil[i], sz2 = Math.min(r.w - 10, r.h - 30);
      if (sl) { c.globalAlpha = 0.7; c.drawImage(sl, -sz2 / 2, -r.h / 2 + 4, sz2, sz2); c.globalAlpha = 1; }
      text(c, '?', 0, -6, 30, '#fff', 4);
      text(c, '스테이지 ' + (i + 1), 0, r.h / 2 - 13, 11, 'rgba(26,34,51,0.6)', 0, 'center', '800');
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
    text(c, 'STAGE ' + w.no, SW - 14, 82, 11, '#fff', 3, 'right');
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
    text(c, 'STAGE ' + st.no, SW / 2, SH * 0.36, 34, '#fff', 6);
    text(c, '「' + st.name + '」', SW / 2, SH * 0.36 + 36, 18, '#fff', 4);
    c.restore();
  }

  /* ───────── 화면들 ───────── */
  function veil(c, a) { c.fillStyle = 'rgba(26,34,51,' + a + ')'; c.fillRect(-view.ox / view.s - 2, -view.oy / view.s - 2, view.cw / view.s + 4, view.ch / view.s + 4); }

  function drawTitle(c, g, t) {
    text(c, '버기', SW / 2, 96, 30, P.scarf, 6);
    text(c, '스카이 레이드', SW / 2, 136, 40, '#fff', 7);
    text(c, 'BUGGI SKY RAID', SW / 2, 172, 13, P.cream, 3.5);
    A.plane(c, SW / 2 + Math.sin(t * 1.3) * 30, 262 + Math.sin(t * 2.1) * 8, t, Math.cos(t * 1.3) * 0.5, 1);
    var unlocked = Math.min(C.stageCount, g.cleared + 1);
    button(c, UI.tStart, g.cleared ? '출격! 스테이지 ' + unlocked : '출격!', { color: P.buggi, size: 22, textColor: '#fff', stroke: 4 });
    button(c, UI.tSelect, '스테이지 선택 (' + g.cleared + '/12 클리어)', { size: 15 });
    var got = g.cards.filter(Boolean).length;
    button(c, UI.tDex, '표하슬핑 도감 ' + got + '/12', { size: 15, color: '#FFE0EA' });
    button(c, UI.tSound, G.audio.isMuted() ? '소리 끔' : '소리 켬', { size: 14 });
    button(c, UI.tShake, G.fx.shakeOn ? '흔들림 켬' : '흔들림 끔', { size: 14 });
    button(c, UI.tHome, '게임 모음', { size: 14 });
    if (g.best) text(c, '최고 점수 ' + g.best.toLocaleString(), SW / 2, 538, 13, '#fff', 3.5);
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
      var r = dexRect(i), bounce = g.completeT > 0 ? Math.max(0, Math.sin((t * 6 - i * 0.4))) * 6 : 0;
      card(c, { x: r.x, y: r.y - bounce, w: r.w, h: r.h }, i, g.cards[i], null, t);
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
    panel(c, 46, 120, 268, 312);
    text(c, '일시정지', SW / 2, 160, 24, INK);
    button(c, UI.pResume, '계속하기', { color: P.buggi, size: 19, textColor: '#fff', stroke: 4 });
    button(c, UI.pRestart, '스테이지 처음부터', { size: 15 });
    button(c, UI.pSound, G.audio.isMuted() ? '소리 끔' : '소리 켬', { size: 14 });
    button(c, UI.pShake, G.fx.shakeOn ? '흔들림 켬' : '흔들림 끔', { size: 14 });
    button(c, UI.pTitle, '타이틀', { size: 14 });
    button(c, UI.pHome, '게임 모음', { size: 14 });
  }

  function drawResult(c, g, t) {
    var w = g.world, r = g.result;
    if (!r) return;
    var k = Math.min(1, w.stateT * 4);
    c.save(); c.globalAlpha = k;
    veil(c, 0.3);
    var hasCard = r.newCard >= 0;
    var y0 = hasCard ? 110 : 170;
    panel(c, 40, y0, 280, hasCard ? 400 : 240);
    text(c, '스테이지 ' + w.no + ' 클리어!', SW / 2, y0 + 38, 24, P.magenta, 0);
    text(c, '점수 ' + w.player.score.toLocaleString(), SW / 2, y0 + 80, 18, INK);
    text(c, '피격 ' + r.hits + '회', SW / 2, y0 + 110, 16, INK, 0, 'center', '800');
    if (r.hits === 0) { A.rr(c, SW / 2 - 52, y0 + 128, 104, 28, 14); c.fillStyle = P.gold; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); text(c, '노히트!', SW / 2, y0 + 142, 15, INK); }
    text(c, '하트 +1', SW / 2, y0 + (r.hits === 0 ? 180 : 150), 14, '#E0406A', 0, 'center', '900');
    if (hasCard) {
      var ft = (w.stateT - 0.5) / 1.2;
      var cr = { x: SW / 2 - 60, y: y0 + 200, w: 120, h: 140 };
      card(c, cr, r.newCard, true, Math.max(0, Math.min(1, ft)), t);
      if (ft >= 1) text(c, '도감 카드 획득! 「' + C.cards[r.newCard].name + '」', SW / 2, y0 + 372, 14, P.magenta);
    }
    c.restore();
  }

  function drawOver(c, g, t) {
    var k = Math.min(1, g.overT * 3);
    c.save(); c.globalAlpha = k;
    veil(c, 0.5);
    panel(c, 46, 180, 268, 320);
    text(c, '격추됐어요', SW / 2, 224, 26, INK);
    text(c, '스테이지 ' + g.world.no + ' 처음부터, 기본 무기로', SW / 2, 262, 13.5, '#5A6070', 0, 'center', '800');
    text(c, '점수 ' + g.world.player.score.toLocaleString(), SW / 2, 300, 17, INK);
    if (g.best) text(c, '최고 ' + g.best.toLocaleString(), SW / 2, 326, 13, '#5A6070', 0, 'center', '800');
    button(c, UI.oRetry, '다시 도전', { color: P.buggi, size: 22, textColor: '#fff', stroke: 4 });
    button(c, UI.oTitle, '타이틀', { size: 15 });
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
    text(c, '다음 스테이지 준비 중', SW / 2, 206, 16, INK);
    text(c, '점수 ' + g.world.player.score.toLocaleString(), SW / 2, 240, 17, INK);
    A.plane(c, SW / 2, 320 + Math.sin(t * 2) * 6, t, 0, 1);
    button(c, UI.eDex, '표하슬핑 도감', { size: 16, color: '#FFE0EA' });
    button(c, UI.eTitle, '타이틀', { size: 16 });
  }

  function drawComplete(c, g, t) {
    if (g.completeShowT <= 0) return;
    veil(c, 0.88);
    var k = 4 - g.completeShowT;
    text(c, '★ 표하슬핑 도감 완성! ★', SW / 2, 120, 22, P.gold, 5);
    for (var i = 0; i < 12; i++) {
      var col = i % 4, row = Math.floor(i / 4), a = Math.min(1, Math.max(0, k * 3 - i * 0.15));
      var r = { x: 22 + col * 80, y: 160 + row * 100 - Math.max(0, Math.sin(t * 7 - i * 0.5)) * 6, w: 74, h: 90 };
      c.save(); c.globalAlpha = a; card(c, r, i, true, null, t); c.restore();
    }
    text(c, '12장을 모두 모았어요!', SW / 2, 480, 16, '#fff', 4);
    text(c, '탭해서 계속', SW / 2, 520, 13, '#fff', 3);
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
    drawComplete(c, g, t);
    if (g.screen !== 'play') drawParticles(c);
  }

  G.render = { view: view, fit: fit, toLogical: toLogical, frame: frame, UI: UI, inRect: inRect, selRect: selRect, dexRect: dexRect, loadPyo: loadPyo };
})();

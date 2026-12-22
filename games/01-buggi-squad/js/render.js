/* 그리기: 배경, 블록 벽, 공, 구슬, 스쿼드, 파티클, 팝업, HUD, 카드/게임오버 화면. UI 영역(버튼 사각형)도 여기서 정한다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var W = C.worldWidth;

  var view = { cssW: 0, cssH: 0, dpr: 1, scale: 1, offsetX: 0, viewH: C.minViewHeight };

  function resize(canvas) {
    var cssW = Math.max(1, Math.round(window.innerWidth || canvas.clientWidth || 360));
    var cssH = Math.max(1, Math.round(window.innerHeight || canvas.clientHeight || 640));
    var dpr = Math.min(C.maxDpr, Math.max(1, window.devicePixelRatio || 1));
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return false;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    view.scale = Math.min(cssW / W, cssH / C.minViewHeight);
    view.offsetX = (cssW - W * view.scale) / 2;
    view.viewH = cssH / view.scale;
    return true;
  }

  function toWorld(x, y) { return { x: (x - view.offsetX) / view.scale, y: y / view.scale }; }

  /* ───────── UI 영역 (논리 좌표) ───────── */
  var ui = {
    mute: function () { return { x: W - 46, y: 14, w: 36, h: 36 }; },
    home: function () { return { x: W - 84, y: 17, w: 30, h: 30 }; },   // 게임 모음(허브)으로
    cards: function (H) {
      var cw = 108, ch = 196, gap = 8, x0 = (W - (cw * 3 + gap * 2)) / 2, y = H * 0.5 - ch / 2 + 10;
      return [0, 1, 2].map(function (i) { return { x: x0 + i * (cw + gap), y: y, w: cw, h: ch }; });
    },
    upgrades: function (H) {
      var y = H * 0.5 + 54;
      return { magazine: { x: 24, y: y, w: W - 48, h: 52 }, damage: { x: 24, y: y + 60, w: W - 48, h: 52 } };
    },
    restart: function (H) { return { x: 60, y: H * 0.5 + 190, w: W - 120, h: 58 }; }
  };
  function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

  /* ───────── 도우미 ───────── */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(ctx, s, x, y, size, color, align, stroke, weight) {
    ctx.font = (weight || '800') + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = stroke; ctx.strokeStyle = stroke > 0 && color === P.ink ? '#ffffff' : P.ink; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  function fmtTime(t) { t = Math.max(0, Math.floor(t)); var m = Math.floor(t / 60), s = t % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

  /* ───────── 배경 ───────── */
  function drawBackground(ctx, game, H) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, P.skyTop); g.addColorStop(1, P.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H);
    // 보스전: 하늘이 #4a3a8f 로 물든다 (등장 2.5초 동안 페이드)
    var w = game.world;
    if (w && w.bossSpawned) {
      var bk = Math.min(1, 1 - Math.max(0, w.bossIntroT) / C.bossIntroTime) * (w.winning ? Math.max(0, w.clearT / C.clearDelay) : 1);
      if (bk > 0) {
        ctx.globalAlpha = 0.62 * bk; ctx.fillStyle = C.bossSky;
        ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H);
        ctx.globalAlpha = 1;
      }
    }
    // 둥둥 떠다니는 젤리 방울 (장식)
    var t = game.clock;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (var i = 0; i < 7; i++) {
      var x = (i * 71 + Math.sin(t * 0.3 + i) * 18) % (W + 60) - 30;
      var y = ((i * 137 - t * (8 + i * 2)) % (H + 80) + H + 80) % (H + 80) - 40;
      ctx.beginPath(); ctx.arc(x, y, 14 + (i % 3) * 10, 0, Math.PI * 2); ctx.fill();
    }
    // 넓은 화면: 경기장 밖은 살짝 어둡게
    if (view.offsetX > 1) {
      ctx.fillStyle = 'rgba(16,21,28,0.16)';
      var left = -view.offsetX / view.scale;
      ctx.fillRect(left - 2, 0, -left + 2, H);
      ctx.fillRect(W, 0, -left + 2, H);
      ctx.strokeStyle = 'rgba(16,21,28,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, H); ctx.moveTo(W, 0); ctx.lineTo(W, H); ctx.stroke();
    }
  }

  function drawFloor(ctx, w, game) {
    // 위험선 아래 = 장난감 상자 바닥
    ctx.fillStyle = 'rgba(255,246,229,0.55)';
    ctx.fillRect(0, w.dangerY, W, w.H - w.dangerY);
    var blink = w.warn && (Math.floor(game.clock * 6) % 2 === 0);
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -game.clock * 20;
    ctx.lineWidth = w.warn ? 4 : 3;
    ctx.strokeStyle = blink ? P.warn : P.danger;
    ctx.beginPath(); ctx.moveTo(0, w.dangerY); ctx.lineTo(W, w.dangerY); ctx.stroke();
    ctx.restore();
    if (w.warn) {
      ctx.fillStyle = blink ? 'rgba(255,59,59,0.18)' : 'rgba(255,59,59,0.06)';
      ctx.fillRect(0, w.dangerY - C.warnDistance, W, C.warnDistance);
    }
  }

  /* ───────── 블록 ───────── */
  function drawBlocks(ctx, w, game) {
    ctx.save();
    ctx.beginPath(); ctx.rect(-50, w.ceilY, W + 100, w.H); ctx.clip();
    var blink = Math.floor(game.clock * 6) % 2 === 0;
    for (var i = 0; i < w.blocks.length; i++) {
      var b = w.blocks[i];
      if (b.y > w.H || b.y + b.h < w.ceilY - 4) continue;
      var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      var sq = b.squash > 0 ? Math.sin(b.squash / C.squashTime * Math.PI) * C.squashAmount : 0;
      ctx.save();
      ctx.translate(cx, cy);
      if (b.kind === 'bubble') { drawBubble(ctx, b, sq); ctx.restore(); continue; }
      ctx.scale(1 + sq, 1 - sq); // 스쿼시: 블록·방울에만
      var hw = b.w / 2, hh = b.h / 2;
      var danger = b.y + b.h >= w.dangerY - C.warnDistance;
      if (b.kind === 'boss') drawBoss(ctx, b, hw, hh, game);
      else if (b.kind === 'hard') drawHard(ctx, b, hw, hh);
      else if (b.kind === 'bomb') drawBomb(ctx, b, hw, hh, game);
      else {
        var col = G.world.tierColor(b.maxHp);
        rr(ctx, -hw, -hh + 3, b.w, b.h, 10); ctx.fillStyle = 'rgba(16,21,28,0.22)'; ctx.fill(); // 그림자
        rr(ctx, -hw, -hh, b.w, b.h, 10); ctx.fillStyle = b.flash > 0 ? '#ffffff' : col; ctx.fill(); // 흰 플래시 (숫자는 위에 그대로)
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; rr(ctx, -hw + 5, -hh + 4, b.w - 10, 7, 4); ctx.fill();
        rr(ctx, -hw, -hh, b.w, b.h, 10);
        ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
        var hp = Math.ceil(b.hp);
        text(ctx, '' + hp, 0, 2, hp >= 100 ? 15 : 19, P.ink);
      }
      if (danger && blink) {
        rr(ctx, -hw, -hh, b.w, b.h, 10);
        ctx.fillStyle = 'rgba(255,59,59,0.35)'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = P.warn; ctx.stroke();
      }
      if (b.flash > 0 && b.kind === 'boss') { rr(ctx, -hw, -hh, b.w, b.h, 16); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBubble(ctx, b, sq) {
    var r = b.w / 2 + 2, wob = Math.sin(b.wob) * 0.04;
    var sx = 1 + sq + wob, sy = 1 - sq - wob;
    // 친구 (크기만 줄임, 비율 유지. 방울 스쿼시는 방울에만)
    G.sprites.drawAtHead(ctx, 'buka' === b.friend ? 'buka' : 'ybuggi', 0, -6, Math.sin(b.wob * 0.7) * 0.15, 1, 0.62);
    ctx.save();
    ctx.scale(sx, sy);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(200,240,255,0.32)'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    if (b.flash > 0) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); }
    ctx.restore();
    // HP 뱃지
    ctx.beginPath(); ctx.arc(r * 0.7, r * 0.7, 10, 0, Math.PI * 2);
    ctx.fillStyle = P.accent; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, '' + Math.ceil(b.hp), r * 0.7, r * 0.7 + 1, 11, '#fff');
  }

  /* 단단함: 회청 + 리벳 4개 + 맞을수록 금 3단계. 숫자는 흰 글자 */
  var CRACKS = [
    [[-0.05, -0.5], [0.08, -0.18], [-0.1, 0.02]],
    [[0.5, 0.1], [0.18, 0.05], [0.1, 0.3], [-0.12, 0.5]],
    [[-0.5, -0.12], [-0.22, -0.02], [-0.3, 0.28], [0.05, 0.22]]
  ];
  function drawHard(ctx, b, hw, hh) {
    rr(ctx, -hw, -hh + 3, b.w, b.h, 7); ctx.fillStyle = 'rgba(16,21,28,0.28)'; ctx.fill();
    rr(ctx, -hw, -hh, b.w, b.h, 7); ctx.fillStyle = b.flash > 0 ? '#ffffff' : C.hardColor; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, -hw + 4, -hh + 4, b.w - 8, 5, 2.5); ctx.fill();
    ctx.fillStyle = 'rgba(16,21,28,0.18)'; rr(ctx, -hw + 4, hh - 8, b.w - 8, 4, 2); ctx.fill();
    // 금 (남은 HP 75% / 50% / 25% 아래에서 한 줄씩)
    var k = b.hp / b.maxHp, stage = k < 0.25 ? 3 : k < 0.5 ? 2 : k < 0.75 ? 1 : 0;
    if (stage) {
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (var c = 0; c < stage; c++) {
        var pts = CRACKS[c];
        ctx.beginPath(); ctx.moveTo(pts[0][0] * b.w, pts[0][1] * b.h);
        for (var j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0] * b.w, pts[j][1] * b.h);
        ctx.stroke();
      }
    }
    rr(ctx, -hw, -hh, b.w, b.h, 7); ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke();
    // 리벳
    var o = 7;
    for (var i = 0; i < 4; i++) {
      var rx = (i % 2 ? 1 : -1) * (hw - o), ry = (i < 2 ? -1 : 1) * (hh - o);
      ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fillStyle = '#dfe7f5'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = P.ink; ctx.stroke();
    }
    var hp = Math.ceil(b.hp);
    text(ctx, '' + hp, 0, 2, hp >= 100 ? 15 : 18, '#ffffff', 'center', 4);
  }

  /* 폭발: 빨강 + 도화선, 맞을수록 빨리 깜빡임 (4 → 10Hz) */
  function drawBomb(ctx, b, hw, hh, game) {
    var k = Math.max(0, b.hp / b.maxHp);
    var hz = C.bombBlinkMin + (C.bombBlinkMax - C.bombBlinkMin) * (1 - k);
    var on = Math.sin(game.clock * hz * Math.PI * 2) > 0.2;
    rr(ctx, -hw, -hh + 3, b.w, b.h, 12); ctx.fillStyle = 'rgba(16,21,28,0.25)'; ctx.fill();
    rr(ctx, -hw, -hh, b.w, b.h, 12); ctx.fillStyle = b.flash > 0 ? '#ffffff' : on ? '#ffd23f' : C.bombColor; ctx.fill();
    if (on) { rr(ctx, -hw + 5, -hh + 5, b.w - 10, b.h - 10, 9); ctx.fillStyle = C.bombColor; ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; rr(ctx, -hw + 6, -hh + 5, b.w - 12, 6, 3); ctx.fill();
    rr(ctx, -hw, -hh, b.w, b.h, 12); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
    // 도화선 아이콘: 오른쪽 위 구석의 둥근 폭탄 + 꼬인 줄 + 불꽃
    var fx0 = hw - 11, fy0 = -hh + 11;
    ctx.beginPath(); ctx.arc(fx0, fy0, 6, 0, Math.PI * 2); ctx.fillStyle = P.ink; ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(fx0 + 3, fy0 - 5); ctx.quadraticCurveTo(fx0 + 9, fy0 - 12, fx0 + 4, fy0 - 15); ctx.stroke();
    var sp = 2.5 + (on ? 1.5 : 0);
    ctx.beginPath(); ctx.arc(fx0 + 4, fy0 - 15, sp, 0, Math.PI * 2); ctx.fillStyle = on ? '#ffffff' : '#ffd23f'; ctx.fill();
    var hp = Math.ceil(b.hp);
    text(ctx, '' + hp, -2, 4, hp >= 100 ? 15 : 18, '#ffffff', 'center', 4);
  }

  function drawBoss(ctx, b, hw, hh, game) {
    rr(ctx, -hw, -hh + 4, b.w, b.h, 16); ctx.fillStyle = 'rgba(16,21,28,0.25)'; ctx.fill();
    rr(ctx, -hw, -hh, b.w, b.h, 16); ctx.fillStyle = P.danger; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; rr(ctx, -hw + 8, -hh + 6, b.w - 16, 10, 5); ctx.fill();
    rr(ctx, -hw, -hh, b.w, b.h, 16); ctx.lineWidth = 3.5; ctx.strokeStyle = P.ink; ctx.stroke();
    // 화난 눈 (블록이라 모양 자유)
    var e = Math.sin(game.clock * 3) * 2;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-36, -10 + e, 12, 14, 0, 0, Math.PI * 2); ctx.ellipse(36, -10 + e, 12, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.arc(-34, -6 + e, 6, 0, Math.PI * 2); ctx.arc(38, -6 + e, 6, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = P.ink;
    ctx.beginPath(); ctx.moveTo(-52, -30); ctx.lineTo(-22, -20); ctx.moveTo(52, -30); ctx.lineTo(22, -20); ctx.stroke();
    // 입 (HP 바는 HUD 아래 전폭)
    ctx.beginPath(); ctx.moveTo(-26, 26); ctx.quadraticCurveTo(0, 12, 26, 26); ctx.lineWidth = 5; ctx.stroke();
    // 빛나는 약점면 (×2): 왼쪽 → 위 → 오른쪽 차례로 바뀜. 벽·천장 반사각으로 노린다
    var pulse = 0.5 + 0.5 * Math.sin(game.clock * 10);
    var x0, y0, x1, y1;
    if (b.weak === 'left') { x0 = -hw; y0 = -hh + 8; x1 = -hw; y1 = hh - 8; }
    else if (b.weak === 'right') { x0 = hw; y0 = -hh + 8; x1 = hw; y1 = hh - 8; }
    else { x0 = -hw + 10; y0 = -hh; x1 = hw - 10; y1 = -hh; }
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,242,122,' + (0.35 + 0.3 * pulse) + ')'; ctx.lineWidth = 16 + pulse * 6;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#fff27a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    var lx = (x0 + x1) / 2 + (b.weak === 'left' ? -1 : b.weak === 'right' ? 1 : 0) * 1, ly = (y0 + y1) / 2 + (b.weak === 'top' ? -2 : 0);
    text(ctx, '×2', b.weak === 'left' ? lx + 16 : b.weak === 'right' ? lx - 16 : lx, b.weak === 'top' ? ly + 14 : ly, 13, P.coin, 'center', 4);
  }

  function drawBossBar(ctx, w, game) {
    var b = w.boss;
    if (!b || (b.dead && !w.winning)) return;
    var y = C.hudHeight + 1, h = 12, k = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = 'rgba(16,21,28,0.75)'; ctx.fillRect(0, y, W, h);
    var g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, P.warn); g.addColorStop(1, P.accent);
    ctx.fillStyle = g; ctx.fillRect(2, y + 2, (W - 4) * k, h - 4);
    if (b.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(2, y + 2, (W - 4) * k, h - 4); }
    text(ctx, '보스 ' + Math.ceil(Math.max(0, b.hp)) + ' / ' + b.maxHp, W / 2, y + h / 2 + 0.5, 9, '#ffffff', 'center', 3);
  }

  /* 보스 등장 연출: 붉은 비네트 + 노란 버기가 깃발 소품을 흔들며 뛰어든다 */
  function drawBossIntro(ctx, w, game, H) {
    if (w.bossIntroT <= 0) return;
    var k = 1 - w.bossIntroT / C.bossIntroTime;   // 0 → 1
    var a = Math.min(1, k * 4, (1 - k) * 3);
    var g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(255,59,59,0)'); g.addColorStop(1, C.bossVignette);
    ctx.globalAlpha = a; ctx.fillStyle = g;
    ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H);
    ctx.globalAlpha = 1;
    // 노란 버기 NPC (몸은 그대로, 깃발은 소품)
    var x = -30 + Math.min(1, k * 2.2) * 80, feet = w.feetY;
    if (k > 0.75) x -= (k - 0.75) * 4 * 110;
    var info = G.sprites.info('ybuggi');
    var bob = Math.abs(Math.sin(game.clock * 9)) * 3;
    G.sprites.draw(ctx, 'ybuggi', x, feet - bob, Math.sin(game.clock * 6) * 0.08);
    if (info) {
      var headY = feet - bob - (info.footY - info.headY);
      var hx = x + 15.5, hy = headY + 7;                 // 들어 올린 오른손 근처
      var wave = Math.sin(game.clock * 12) * 0.35;
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.25 + wave * 0.3);
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.quadraticCurveTo(14, -40 + wave * 8, 28, -33 + wave * 4); ctx.lineTo(0, -24); ctx.closePath();
      ctx.fillStyle = P.warn; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      text(ctx, '!', 10, -33, 11, '#ffffff', 'center', 0, '900');
      ctx.restore();
    }
  }

  /* ───────── 조준선 ───────── */
  function drawAim(ctx, w, game) {
    var m = G.world.muzzle(w, w.player.x);
    var x = m.x, y = m.y, dx = w.player.ax, dy = w.player.ay, step = 11, r = C.ballRadius;
    var off = (game.clock * 40) % step, n = Math.floor(C.aimPreviewLen / step);
    x += dx * off; y += dy * off;
    ctx.fillStyle = P.ink;
    for (var i = 0; i < n; i++) {
      if (x < r) { x = 2 * r - x; dx = -dx; } else if (x > W - r) { x = 2 * (W - r) - x; dx = -dx; }
      if (y < w.ceilY + r) break;
      ctx.globalAlpha = 0.8 * (1 - i / n);
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
      x += dx * step; y += dy * step;
    }
    ctx.globalAlpha = 1;
  }

  /* ───────── 공 / 구슬 ───────── */
  var steelGrad = null, steelCtx = null;
  function getSteel(ctx) {
    if (steelGrad && steelCtx === ctx) return steelGrad;
    // 반지름 1 기준 은색 그라데이션 (공마다 translate+scale 로 재사용: 매 공 새 객체 없음)
    steelGrad = ctx.createRadialGradient(-0.4, -0.45, 0.05, 0, 0, 1.1);
    steelGrad.addColorStop(0, '#ffffff'); steelGrad.addColorStop(0.35, '#d7dee8'); steelGrad.addColorStop(0.8, '#8d99ab'); steelGrad.addColorStop(1, '#5d6878');
    steelCtx = ctx;
    return steelGrad;
  }

  /** 공 하나 (게임·카드 미리보기 공용). look 비트: twin 1, drill 2, split 4, bomb 8, steel 16, drillbomb 32, steelsplit 64 */
  function drawBall(ctx, x, y, r, color, look, t, spin, vx, vy) {
    var L = G.world.LOOK;
    ctx.save(); ctx.translate(x, y);
    if (look) { // 흰 외곽 글로우 (진화 공)
      ctx.beginPath(); ctx.arc(0, 0, r + 3.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    }
    if (look & L.drill) { // 드릴: 회전하는 꼬리 (진행 반대쪽) + 날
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
    // 몸통
    var wob = look & L.split;
    if (wob) { // 분열: 출렁이는 테두리
      ctx.beginPath();
      for (var k = 0; k <= 14; k++) {
        var a = k / 14 * Math.PI * 2, rr2 = r * (1 + 0.16 * Math.sin(a * 5 + t * 9));
        if (k === 0) ctx.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); else ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
      }
      ctx.closePath();
    } else { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); }
    if (look & L.steel) {
      ctx.save(); ctx.scale(r, r); ctx.fillStyle = getSteel(ctx); ctx.fill(); ctx.restore();
    } else if (look & L.bomb) ctx.fillStyle = '#ffd23f', ctx.fill();
    else { ctx.fillStyle = color; ctx.fill(); }
    ctx.lineWidth = 1.8; ctx.strokeStyle = P.ink; ctx.stroke();
    if (look & (L.steel | L.bomb)) { // 주인 공 색 점 (누가 쐈는지)
      ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fillStyle = (look & L.steel) && (look & L.bomb) ? '#ffd23f' : color; ctx.fill();
    }
    if (look & L.bomb) { // 폭발: 금 + 맥박
      var pr = r + 2.5 + Math.sin(t * 12 + spin) * 1.6;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.lineWidth = 1.8; ctx.strokeStyle = '#ff9f1c'; ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* 진화 공은 모양·색·애니 프레임별로 offscreen canvas 에 한 번 구워 drawImage 만 한다 (공 120개 + 파편 최대에서도 가볍게) */
  var ballCache = {}, BALL_PX = 5, BALL_FRAMES = 6, BALL_HALF = 20; // 논리 반경 6 공 기준, ±20 단위 상자
  function ballSprite(look, color, f) {
    var key = look + color + f, c = ballCache[key];
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = BALL_HALF * 2 * BALL_PX;
    var g = c.getContext('2d');
    g.scale(BALL_PX, BALL_PX); g.translate(BALL_HALF, BALL_HALF);
    var ph = f / BALL_FRAMES;
    drawBall(g, 0, 0, C.ballRadius, color, look, ph * 0.7, ph * 2.094, -1, 0); // 꼬리는 +x 쪽으로 구워 두고 그릴 때 돌린다
    ballCache[key] = c;
    return c;
  }

  function drawBalls(ctx, w, game) {
    var balls = w.balls, t = game.clock, L = G.world.LOOK;
    ctx.lineCap = 'round';
    // 쌍둥이: 짝끼리 선으로 연결
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var j = 0; j < balls.length; j++) {
      var a = balls[j];
      if (a.twin && !a.twin.gone && a.twin.x > a.x) { ctx.moveTo(a.x, a.y); ctx.lineTo(a.twin.x, a.twin.y); }
    }
    ctx.stroke();
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = b.color; ctx.lineWidth = b.r * 1.4;
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.globalAlpha = 1;
      if (!b.look) {
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = b.color; ctx.fill();
        ctx.lineWidth = 1.8; ctx.strokeStyle = P.ink; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3, 0, Math.PI * 2); ctx.fill();
      } else {
        var f = Math.floor(t * 8.6 + b.spin) % BALL_FRAMES;
        var img = ballSprite(b.look, b.color, f), k = b.r / C.ballRadius, hs = BALL_HALF * k;
        ctx.save(); ctx.translate(b.x, b.y);
        if (b.look & L.drill) ctx.rotate(Math.atan2(-b.vy, -b.vx));
        ctx.drawImage(img, -hs, -hs, hs * 2, hs * 2);
        ctx.restore();
      }
    }
  }

  function drawOrbs(ctx, w) {
    for (var i = 0; i < w.orbs.length; i++) {
      var o = w.orbs[i];
      ctx.lineWidth = 1.5; ctx.strokeStyle = P.ink;
      if (o.type === 'xp') {
        ctx.beginPath(); ctx.moveTo(o.x, o.y - 5); ctx.lineTo(o.x + 4, o.y); ctx.lineTo(o.x, o.y + 5); ctx.lineTo(o.x - 4, o.y); ctx.closePath();
        ctx.fillStyle = P.xp; ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(o.x, o.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = P.coin; ctx.fill(); ctx.stroke();
      }
    }
  }

  /* ───────── 스쿼드 ───────── */
  function drawSquad(ctx, w, game) {
    var pl = w.player, t = game.clock;
    for (var i = 0; i < w.friends.length; i++) {
      var f = w.friends[i];
      var hop = f.join > 0 ? Math.sin((0.6 - f.join) / 0.6 * Math.PI) * 14 : Math.abs(Math.sin(t * 6 + i)) * 1.5;
      // 자기 공 색 표시 (발밑 동그라미)
      ctx.fillStyle = f.color; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(f.x, w.feetY + 3, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      G.sprites.draw(ctx, f.kind, f.x, w.feetY - hop, f.tilt - f.recoil * 0.06);
    }
    for (var r = 0; r < w.rescues.length; r++) {
      var q = w.rescues[r];
      G.sprites.draw(ctx, q.kind, q.x, q.y + 20, q.rot);
    }
    ctx.fillStyle = 'rgba(16,21,28,0.18)';
    ctx.beginPath(); ctx.ellipse(pl.x, w.feetY + 3, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
    G.sprites.draw(ctx, 'buggi', pl.x, w.feetY, pl.tilt - pl.recoil * 0.05);
    // 탄창 표시
    var mag = G.world.magazine(w);
    var n = Math.min(mag, 12), sx = pl.x - (n - 1) * 4;
    for (var k = 0; k < n; k++) {
      ctx.beginPath(); ctx.arc(sx + k * 8, w.feetY + 14, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = (pl.reloadT > 0 ? false : k < pl.ammo) ? C.buggiBallColor : 'rgba(16,21,28,0.25)';
      ctx.fill();
    }
    if (pl.reloadT > 0) {
      var rk = 1 - pl.reloadT / (C.reloadTime * (w.cards.rate >= 2 ? 0.55 : w.cards.rate >= 1 ? 0.75 : 1));
      ctx.fillStyle = C.buggiBallColor;
      ctx.fillRect(pl.x - (n - 1) * 4 - 3, w.feetY + 19, ((n - 1) * 8 + 6) * Math.max(0, Math.min(1, rk)), 2.5);
    }
  }

  /* ───────── 파티클 / 팝업 ───────── */
  function drawParticles(ctx) {
    var ps = G.fx.particles;
    var m = ctx.getTransform(), ma = m.a, md = m.d, me = m.e, mf = m.f; // 기본 변환은 배율+이동뿐 → 회전만 직접 계산 (save/restore 없음)
    ctx.lineWidth = 1; ctx.strokeStyle = P.ink;
    for (var i = 0; i < ps.length; i++) {
      var q = ps[i];
      if (q.life <= 0) continue;
      ctx.globalAlpha = Math.min(1, q.life / q.max * 2);
      ctx.fillStyle = q.c;
      if (q.k === 'spark') { ctx.setTransform(m); ctx.fillRect(q.x - q.s, q.y - q.s, q.s * 2, q.s * 2); }
      else {
        var cs = Math.cos(q.a), sn = Math.sin(q.a);
        ctx.setTransform(ma * cs, md * sn, -ma * sn, md * cs, ma * q.x + me, md * q.y + mf);
        ctx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s * (q.k === 'confetti' ? 0.5 : 1));
        if (q.k === 'shard') ctx.strokeRect(-q.s / 2, -q.s / 2, q.s, q.s);
      }
    }
    ctx.setTransform(m);
    ctx.globalAlpha = 1;
    var rs = G.fx.rings;
    for (var r = 0; r < rs.length; r++) {
      var g = rs[r], k = 1 - g.life / g.max;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r0 + (g.r1 - g.r0) * k, 0, Math.PI * 2);
      ctx.lineWidth = 6 * (1 - k) + 1.5; ctx.strokeStyle = g.c; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(ctx) {
    var pp = G.fx.popups;
    for (var i = 0; i < pp.length; i++) {
      var p = pp[i], age = p.max - p.life;
      var peak = C.popupScalePeak;
      var sc = age < 0.08 ? 1 + (peak - 1) * (age / 0.08) : age < 0.2 ? peak - (peak - 1) * ((age - 0.08) / 0.12) : 1;
      ctx.globalAlpha = Math.min(1, p.life / (p.max * 0.4));
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(sc, sc);
      ctx.font = '900 ' + p.s + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, p.s * 0.28);
      ctx.strokeStyle = p.c === P.ink ? '#ffffff' : P.ink; ctx.strokeText(p.t, 0, 0);
      ctx.fillStyle = p.c === P.ink ? P.ink : p.c; ctx.fillText(p.t, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* ───────── HUD ───────── */
  function drawHud(ctx, w, game) {
    var hh = C.hudHeight;
    ctx.fillStyle = 'rgba(255,246,229,0.94)';
    ctx.fillRect(0, 0, W, hh);
    ctx.fillStyle = P.ink; ctx.fillRect(0, hh - 2.5, W, 2.5);
    // 시간 + 보스까지 진행
    var t = w.t, boss = C.bossAt;
    text(ctx, fmtTime(t), 12, 20, 20, P.ink, 'left');
    var bx = 12, by = 36, bw = 118;
    rr(ctx, bx, by, bw, 9, 4.5); ctx.fillStyle = 'rgba(16,21,28,0.15)'; ctx.fill();
    rr(ctx, bx, by, Math.max(9, bw * Math.min(1, t / boss)), 9, 4.5); ctx.fillStyle = P.danger; ctx.fill();
    text(ctx, w.bossSpawned ? '보스!' : '보스까지 ' + fmtTime(boss - t), bx, by + 18, 10, P.ink, 'left', 0, '700');
    // 레벨 + 경험치
    var lx = 140;
    text(ctx, 'Lv ' + (w.level + 1), lx, 20, 15, P.ink, 'left');
    rr(ctx, lx, by, 98, 9, 4.5); ctx.fillStyle = 'rgba(16,21,28,0.15)'; ctx.fill();
    rr(ctx, lx, by, Math.max(9, 98 * Math.min(1, w.xp / w.need)), 9, 4.5); ctx.fillStyle = P.xp; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = P.ink; rr(ctx, lx, by, 98, 9, 4.5); ctx.stroke();
    // 코인 · 파괴 수
    ctx.beginPath(); ctx.arc(196, 20, 6, 0, Math.PI * 2); ctx.fillStyle = P.coin; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, '' + Math.floor(game.bankCoins + (game.phase === 'play' || game.phase === 'levelup' ? w.coinsRun : 0)), 206, 20, 14, P.ink, 'left');
    text(ctx, '점수 ' + Math.floor(w.score), 140, 54, 11, P.ink, 'left', 0, '800');
    // 음소거
    var m = ui.mute();
    rr(ctx, m.x, m.y, m.w, m.h, 10); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    drawSpeaker(ctx, m.x + m.w / 2, m.y + m.h / 2, G.audio.isMuted());
    if (w.combo >= 3) text(ctx, '×' + w.combo, W - 10, 56, 13, P.accent, 'right', 4);
    drawHome(ctx, game);
  }

  /** 허브로 돌아가는 작은 집 버튼. 판 도중에는 두 번 눌러야 나간다 */
  function drawHome(ctx, game) {
    var r = ui.home(), cx = r.x + r.w / 2, cy = r.y + r.h / 2, armed = game.homeArmT > 0;
    rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fillStyle = armed ? P.accent : '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.fillStyle = armed ? '#fff' : P.ink;
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 1); ctx.lineTo(cx, cy - 8); ctx.lineTo(cx + 8, cy - 1); ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 5.5, cy - 2, 11, 9);
    ctx.fillStyle = armed ? P.accent : '#fff'; ctx.fillRect(cx - 1.8, cy + 2, 3.6, 5);
  }

  function drawSpeaker(ctx, x, y, muted) {
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.moveTo(x - 10, y - 4); ctx.lineTo(x - 5, y - 4); ctx.lineTo(x + 1, y - 9); ctx.lineTo(x + 1, y + 9); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x - 10, y + 4); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.lineCap = 'round';
    if (muted) { ctx.strokeStyle = P.warn; ctx.beginPath(); ctx.moveTo(x + 4, y - 5); ctx.lineTo(x + 11, y + 5); ctx.moveTo(x + 11, y - 5); ctx.lineTo(x + 4, y + 5); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(x + 2, y, 5, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 2, y, 9, -0.9, 0.9); ctx.stroke(); }
  }

  /* ───────── 화면 ───────── */
  function dim(ctx, H, a) {
    ctx.fillStyle = 'rgba(16,21,28,' + a + ')';
    ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H);
  }

  function drawOnboarding(ctx, w, game) {
    var el = game.clock - game.onboardStart;
    var a = Math.min(1, el * 3, (C.onboardTime - el) * 3);
    if (a <= 0) return;
    ctx.globalAlpha = Math.max(0, a);
    var cx = W / 2 + Math.sin(game.clock * 2.4) * 70, cy = w.dangerY + 36;
    // 위쪽 조준 화살표
    ctx.setLineDash([6, 7]); ctx.lineWidth = 3; ctx.strokeStyle = P.accent;
    ctx.beginPath(); ctx.moveTo(cx, cy - 20); ctx.lineTo(cx + 40, cy - 170); ctx.stroke(); ctx.setLineDash([]);
    // 손가락
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = P.ink; ctx.lineWidth = 2.5;
    rr(ctx, -7, -26, 14, 30, 7); ctx.fill(); ctx.stroke();
    rr(ctx, -15, 0, 30, 26, 10); ctx.fill(); ctx.stroke();
    ctx.restore();
    var by = w.dangerY - 76;
    rr(ctx, W / 2 - 140, by, 280, 52, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, '드래그 = 이동 · 손가락 쪽으로', W / 2, by + 17, 15, P.ink);
    text(ctx, '공은 자동으로 발사돼요!', W / 2, by + 37, 13, P.accent);
    ctx.globalAlpha = 1;
  }

  var CARD_SHORT = { multi: '공+1', pierce: '관통', split: '분열', explode: '폭발', damage: '공격력', rate: '연사' };

  function holoStroke(ctx, r, t) {
    // 진화/합성: #ff4f9a 홀로 테두리 (색이 흐른다)
    var g = ctx.createLinearGradient(-r.w / 2, -r.h / 2, r.w / 2, r.h / 2);
    var o = (t * 0.6) % 1;
    var cols = [C.holo, '#ffd23f', '#3fe0ff', '#b79bff', C.holo];
    for (var i = 0; i < cols.length; i++) g.addColorStop(((i / (cols.length - 1)) + o) % 1, cols[i]);
    return g;
  }

  function drawCards(ctx, w, game, H) {
    dim(ctx, H, 0.5);
    var rects = ui.cards(H), cards = game.cards;
    var k = Math.min(1, game.cardT / 0.25);
    text(ctx, '레벨 업!', W / 2, rects[0].y - 56, 34 * (0.7 + 0.3 * k), P.coin, 'center', 6);
    text(ctx, '하나를 골라요', W / 2, rects[0].y - 22, 15, '#ffffff', 'center', 4);
    for (var i = 0; i < cards.length; i++) {
      var r = rects[i], c = cards[i];
      var special = c.type === 'evolve' || c.type === 'fusion';
      // 진화/합성 카드는 0.15초 늦게, 1.15배로 튀어나왔다가 자리 잡는다
      var delay = i * 0.06 + (special ? C.cardEvolveDelay : 0);
      var pop = Math.min(1, Math.max(0, (game.cardT - delay) / 0.18));
      var settle = Math.min(1, Math.max(0, (game.cardT - delay - 0.18) / 0.2));
      var peak = special ? C.cardEvolveScale : 1.08;
      var sc = pop < 1 ? 0.6 + (peak - 0.6) * pop : peak + (1 - peak) * settle;
      if (special) sc *= 1 + Math.sin(game.clock * 4) * 0.015;
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc);
      ctx.globalAlpha = pop;
      rr(ctx, -r.w / 2, -r.h / 2 + 5, r.w, r.h, 16); ctx.fillStyle = 'rgba(16,21,28,0.35)'; ctx.fill();
      rr(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 16);
      ctx.fillStyle = special ? '#fff0f7' : P.cream; ctx.fill();
      if (special) { ctx.lineWidth = 5; ctx.strokeStyle = holoStroke(ctx, r, game.clock); ctx.stroke(); rr(ctx, -r.w / 2 - 2.5, -r.h / 2 - 2.5, r.w + 5, r.h + 5, 18); ctx.lineWidth = 1.5; ctx.strokeStyle = P.ink; ctx.stroke(); }
      else { ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke(); }
      if (special) {
        rr(ctx, -r.w / 2 + 12, -r.h / 2 - 11, r.w - 24, 22, 11); ctx.fillStyle = C.holo; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
        text(ctx, c.type === 'fusion' ? '합성!' : '진화!', 0, -r.h / 2, 13, '#fff');
      }
      // 레벨 뱃지 "1/2"
      if (c.type === 'card' || c.type === 'evolve') {
        var bx = r.w / 2 - 17, by = -r.h / 2 + 17;
        rr(ctx, bx - 14, by - 9, 28, 18, 9); ctx.fillStyle = special ? C.holo : P.ink; ctx.fill();
        text(ctx, (c.lv + 1) + '/2', bx, by + 0.5, 11, '#fff');
      }
      // 공 실물 미리보기 (진화 모양 그대로, 크게)
      var py = -r.h / 2 + 50;
      ctx.beginPath(); ctx.arc(0, py, 30, 0, Math.PI * 2); ctx.fillStyle = special ? 'rgba(255,79,154,0.14)' : 'rgba(63,224,255,0.16)'; ctx.fill();
      drawCardBall(ctx, c, 0, py, game.clock);
      text(ctx, c.name, 0, 6, c.name.length > 5 ? 14 : 16, P.ink);
      text(ctx, c.desc, 0, 28, 12, '#3a4250', 'center', 0, '700');
      // 합성 레시피 미리 보기
      if (c.type === 'fusion') {
        text(ctx, CARD_SHORT[c.needs[0]] + ' + ' + CARD_SHORT[c.needs[1]], 0, r.h / 2 - 34, 11, C.holo, 'center', 0, '800');
        text(ctx, '진화 두 개 합체', 0, r.h / 2 - 18, 10, '#3a4250', 'center', 0, '700');
      } else if (c.recipe) {
        rr(ctx, -r.w / 2 + 6, r.h / 2 - 46, r.w - 12, 38, 10); ctx.fillStyle = 'rgba(255,79,154,0.1)'; ctx.fill();
        ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,79,154,0.6)'; ctx.stroke();
        text(ctx, '합성 레시피', 0, r.h / 2 - 37, 9, C.holo, 'center', 0, '800');
        text(ctx, CARD_SHORT[c.id] + '★+' + CARD_SHORT[c.recipe.other] + '★', 0, r.h / 2 - 25, 10, P.ink, 'center', 0, '800');
        text(ctx, '= ' + c.recipe.name, 0, r.h / 2 - 13, 10, C.holo, 'center', 0, '900');
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /** 카드 공 미리보기: 코인 카드는 동전, 쌍둥이는 두 개를 선으로 */
  function drawCardBall(ctx, c, x, y, t) {
    if (c.id === 'coins') {
      ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fillStyle = P.coin; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
      text(ctx, '¢', x, y + 1, 16, P.ink);
      return;
    }
    var L = G.world.LOOK, look = c.look || 0, r = 11;
    var col = C.buggiBallColor;
    if (c.id === 'multi' && c.lv === 0) { // 공 +1: 공 두 개
      drawBall(ctx, x - 9, y + 3, r * 0.8, col, look, t, t * 14, 0, -1);
      drawBall(ctx, x + 9, y - 3, r * 0.8, col, look, t, t * 14 + 1, 0, -1);
      return;
    }
    if (look & L.twin) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 11, y + 3); ctx.lineTo(x + 11, y - 3); ctx.stroke();
      drawBall(ctx, x - 11, y + 3, r * 0.75, col, look, t, t * 14, 0, -1);
      drawBall(ctx, x + 11, y - 3, r * 0.75, col, look, t, t * 14 + 1, 0, -1);
      return;
    }
    if (c.id === 'pierce' && c.lv === 0 && !(look & L.drill)) { // 관통: 공이 블록을 뚫는 그림
      rr(ctx, x - 5, y - 13, 10, 26, 3); ctx.fillStyle = P.cream; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
      drawBall(ctx, x + 2, y, r * 0.85, col, look, t, t * 14, -1, 0);
      return;
    }
    if (c.id === 'split' && c.lv === 0 && !(look & L.split)) {
      drawBall(ctx, x - 4, y + 4, r * 0.85, col, look, t, 0, 0, -1);
      drawBall(ctx, x + 12, y - 9, r * 0.55, col, look, t, 0, 0, -1);
      return;
    }
    if (c.id === 'explode' && c.lv === 0 && !(look & L.bomb)) {
      ctx.beginPath(); ctx.arc(x, y, 18 + Math.sin(t * 8) * 2, 0, Math.PI * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff9f1c'; ctx.stroke();
    }
    if (c.id === 'rate') {
      ctx.strokeStyle = 'rgba(16,21,28,0.35)'; ctx.lineWidth = 2;
      for (var s = 0; s < 3; s++) { ctx.beginPath(); ctx.moveTo(x - 22 + s * 4, y + 6 - s * 6); ctx.lineTo(x - 13 + s * 4, y + 6 - s * 6); ctx.stroke(); }
    }
    drawBall(ctx, x, y, r * (look ? 1.2 : 1.1), col, look, t, t * 14, 0, 1);
  }

  function wrapText(ctx, s, x, y, maxW, size, lh) {
    ctx.font = '600 ' + size + 'px ' + FONT;
    var words = s.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    if (line) lines.push(line);
    for (var j = 0; j < lines.length; j++) text(ctx, lines[j], x, y + j * lh, size, '#3a4250', 'center', 0, '600');
  }

  function drawOver(ctx, w, game, H) {
    dim(ctx, H, 0.45);
    var k = Math.min(1, game.overClock / 0.3);
    var top = H * 0.5 - 250;
    ctx.save(); ctx.translate(0, (1 - k) * 40); ctx.globalAlpha = k;
    rr(ctx, 14, top, W - 28, 520, 22); ctx.fillStyle = P.cream; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke();
    var cleared = game.phase === 'clear';
    text(ctx, cleared ? '보스 격파! 클리어!' : '와르르… 막혔다!', W / 2, top + 34, 24, cleared ? P.accent : P.ink);
    // 버기 (+ 친구들)
    G.sprites.draw(ctx, 'buggi', W / 2, top + 112, Math.sin(game.clock * 3) * 0.08);
    for (var i = 0; i < w.friends.length; i++) G.sprites.draw(ctx, w.friends[i].kind, W / 2 + (i % 2 ? -1 : 1) * (40 + Math.floor(i / 2) * 32), top + 112, Math.sin(game.clock * 3 + i) * 0.08, 1, 0.8);
    // 기록 = 점수 (파괴 + 클리어 보너스 + 남은 시간 보너스). 게임오버/클리어 같은 기준
    var sp = w.scoreParts, nb = game.newBest;
    text(ctx, '점수 ' + game.lastScore, W / 2, top + 134, 24, cleared ? P.accent : P.ink);
    text(ctx, '파괴 ' + sp.destroy + ' + 클리어 ' + sp.clear + ' + 시간 ' + sp.time, W / 2, top + 156, 11, '#3a4250', 'center', 0, '700');
    text(ctx, fmtTime(game.lastTime) + '  ·  블록 ' + w.destroyed + '개  ·  진화 ' + (w.evolutions + w.fusions) + '회', W / 2, top + 172, 11, '#3a4250', 'center', 0, '700');
    text(ctx, (nb ? '★ 새 최고 점수! ' : '최고 점수 ') + game.best, W / 2, top + 191, 15, nb ? P.accent : '#3a4250');
    // 다음 목표
    var goal;
    if (!nb && game.best > game.lastScore) goal = '최고까지 ' + (game.best - game.lastScore) + '점!';
    else if (cleared) goal = '다음 목표: 더 빨리 깨서 시간 보너스!';
    else if (game.lastTime < C.bossAt) goal = '다음 목표: 보스까지 ' + (C.bossAt - game.lastTime) + '초 더!';
    else goal = '다음 목표: 보스 격파 +' + C.scoreClear + '!';
    rr(ctx, 30, top + 204, W - 60, 32, 16); ctx.fillStyle = P.accent; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, goal, W / 2, top + 220, 15, '#fff', 'center', 4);
    // 코인 + 영구 강화
    text(ctx, '+' + Math.floor(game.runCoins) + ' 코인  (보유 ' + Math.floor(game.bankCoins) + ')', W / 2, top + 250, 15, '#8a6a00');
    var ups = ui.upgrades(H);
    drawUpgrade(ctx, ups.magazine, 'magazine', game, '●', '시작 연사량 +1');
    drawUpgrade(ctx, ups.damage, 'damage', game, '⚔', '공 공격력 +1');
    var rs = ui.restart(H);
    var pulse = 1 + Math.sin(game.clock * 5) * 0.03;
    ctx.save(); ctx.translate(rs.x + rs.w / 2, rs.y + rs.h / 2); ctx.scale(pulse, pulse);
    rr(ctx, -rs.w / 2, -rs.h / 2 + 4, rs.w, rs.h, 18); ctx.fillStyle = 'rgba(16,21,28,0.3)'; ctx.fill();
    rr(ctx, -rs.w / 2, -rs.h / 2, rs.w, rs.h, 18); ctx.fillStyle = P.buggi; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, '탭해서 다시!', 0, 1, 22, '#fff', 'center', 5);
    ctx.restore();
    ctx.restore();
  }

  function drawUpgrade(ctx, r, key, game, icon, label) {
    var def = C.upgrades[key], lv = game.perm[key], maxed = lv >= def.max;
    var cost = maxed ? 0 : def.costs[lv], can = !maxed && game.bankCoins >= cost;
    var flash = game.buyFlash[key] > 0;
    rr(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fillStyle = flash ? '#fff200' : can ? '#ffffff' : 'rgba(255,255,255,0.55)'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = can ? P.ink : 'rgba(16,21,28,0.4)'; ctx.stroke();
    text(ctx, icon, r.x + 24, r.y + r.h / 2 + 1, 20, P.ink);
    text(ctx, label, r.x + 46, r.y + 18, 15, P.ink, 'left');
    var pips = '';
    for (var i = 0; i < def.max; i++) pips += i < lv ? '■' : '□';
    text(ctx, pips, r.x + 46, r.y + 37, 11, P.danger, 'left', 0, '700');
    rr(ctx, r.x + r.w - 96, r.y + 10, 86, r.h - 20, 10);
    ctx.fillStyle = maxed ? '#c8f7d4' : can ? P.coin : 'rgba(16,21,28,0.12)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, maxed ? 'MAX' : '¢ ' + cost, r.x + r.w - 53, r.y + r.h / 2 + 1, 15, P.ink);
  }

  function drawPaused(ctx, H) {
    dim(ctx, H, 0.5);
    text(ctx, '잠깐 쉬는 중', W / 2, H / 2 - 20, 28, '#fff', 'center', 6);
    text(ctx, '탭해서 계속', W / 2, H / 2 + 20, 18, P.coin, 'center', 5);
  }

  /* ───────── 메인 그리기 ───────── */
  function draw(ctx, game) {
    var w = game.world, H = view.viewH, fx = G.fx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var s = view.scale * view.dpr;
    ctx.setTransform(s, 0, 0, s, (view.offsetX + fx.shakeX * view.scale) * view.dpr, fx.shakeY * view.scale * view.dpr);
    drawBackground(ctx, game, H);
    if (!w) return;
    drawFloor(ctx, w, game);
    drawBlocks(ctx, w, game);
    if (game.phase === 'play') drawAim(ctx, w, game);
    drawOrbs(ctx, w);
    drawBalls(ctx, w, game);
    drawSquad(ctx, w, game);
    drawParticles(ctx);
    drawPopups(ctx);
    drawHud(ctx, w, game);
    drawBossBar(ctx, w, game);
    drawBossIntro(ctx, w, game, H);
    if (w.bossWarnT > 0 && Math.floor(game.clock * 5) % 2 === 0) text(ctx, '⚠ 보스 블록 등장! ⚠', W / 2, H * 0.38, 26, P.danger, 'center', 6);
    if (fx.flashScreen > 0) { ctx.globalAlpha = Math.min(0.6, fx.flashScreen * 3); dim(ctx, H, 0); ctx.fillStyle = fx.flashColor; ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H); ctx.globalAlpha = 1; }
    if (game.phase === 'play' && game.onboardStart >= 0) drawOnboarding(ctx, w, game);
    if (game.phase === 'levelup') drawCards(ctx, w, game, H);
    if (game.phase === 'over' || game.phase === 'clear') drawOver(ctx, w, game, H);
    if (game.homeArmT > 0) {
      var hr = ui.home();
      var ty = C.hudHeight + 20;
      rr(ctx, W - 172, ty, 162, 26, 13); ctx.fillStyle = 'rgba(16,21,28,0.85)'; ctx.fill();
      text(ctx, '한 번 더 누르면 게임 모음으로', W - 91, ty + 13.5, 11, '#ffffff', 'center', 0, '700');
    }
    if (game.paused) drawPaused(ctx, H);
  }

  G.render = { resize: resize, draw: draw, view: view, toWorld: toWorld, ui: ui, inRect: inRect };
})();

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
    // HP 바
    var k = Math.max(0, b.hp / b.maxHp);
    rr(ctx, -hw + 14, hh - 22, b.w - 28, 12, 6); ctx.fillStyle = 'rgba(16,21,28,0.5)'; ctx.fill();
    rr(ctx, -hw + 14, hh - 22, (b.w - 28) * k, 12, 6); ctx.fillStyle = P.accent; ctx.fill();
    text(ctx, '' + Math.ceil(b.hp), 0, 20, 18, '#fff', 'center', 4);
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
  function drawBalls(ctx, w) {
    var balls = w.balls;
    ctx.lineCap = 'round';
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = b.color; ctx.lineWidth = b.r * 1.4;
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = b.color; ctx.fill();
      ctx.lineWidth = 1.8; ctx.strokeStyle = P.ink; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3, 0, Math.PI * 2); ctx.fill();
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
    for (var i = 0; i < ps.length; i++) {
      var q = ps[i];
      var a = Math.min(1, q.life / q.max * 2);
      ctx.globalAlpha = a;
      ctx.fillStyle = q.c;
      if (q.k === 'spark') { ctx.beginPath(); ctx.arc(q.x, q.y, q.s, 0, Math.PI * 2); ctx.fill(); }
      else {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
        ctx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s * (q.k === 'confetti' ? 0.5 : 1));
        if (q.k === 'shard') { ctx.lineWidth = 1; ctx.strokeStyle = P.ink; ctx.strokeRect(-q.s / 2, -q.s / 2, q.s, q.s); }
        ctx.restore();
      }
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
    text(ctx, '💥' + w.destroyed, 250, 52, 11, P.ink, 'left', 0, '700');
    // 음소거
    var m = ui.mute();
    rr(ctx, m.x, m.y, m.w, m.h, 10); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    drawSpeaker(ctx, m.x + m.w / 2, m.y + m.h / 2, G.audio.isMuted());
    if (w.combo >= 3) text(ctx, '×' + w.combo, W - 56, 20, 15, P.accent, 'right', 4);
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

  function drawCards(ctx, w, game, H) {
    dim(ctx, H, 0.5);
    var rects = ui.cards(H), cards = game.cards;
    var k = Math.min(1, game.cardT / 0.25);
    text(ctx, '레벨 업!', W / 2, rects[0].y - 56, 34 * (0.7 + 0.3 * k), P.coin, 'center', 6);
    text(ctx, '하나를 골라요', W / 2, rects[0].y - 22, 15, '#ffffff', 'center', 4);
    for (var i = 0; i < cards.length; i++) {
      var r = rects[i], c = cards[i];
      var pop = Math.min(1, Math.max(0, (game.cardT - i * 0.06) / 0.18));
      var sc = pop < 1 ? 0.6 + 0.5 * pop : 1;
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc);
      ctx.globalAlpha = pop;
      rr(ctx, -r.w / 2, -r.h / 2 + 5, r.w, r.h, 16); ctx.fillStyle = 'rgba(16,21,28,0.35)'; ctx.fill();
      rr(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 16);
      ctx.fillStyle = c.evolve ? '#fff0f7' : P.cream; ctx.fill();
      ctx.lineWidth = c.evolve ? 4 : 3; ctx.strokeStyle = c.evolve ? P.accent : P.ink; ctx.stroke();
      if (c.evolve) {
        rr(ctx, -r.w / 2 + 10, -r.h / 2 - 11, r.w - 20, 22, 11); ctx.fillStyle = P.accent; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
        text(ctx, '진화!', 0, -r.h / 2, 13, '#fff');
      }
      ctx.beginPath(); ctx.arc(0, -r.h / 2 + 50, 28, 0, Math.PI * 2);
      ctx.fillStyle = c.evolve ? P.accent : P.xp; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
      text(ctx, c.icon, 0, -r.h / 2 + 51, 24, '#fff', 'center', 4);
      text(ctx, c.name, 0, 4, 16, P.ink);
      wrapText(ctx, c.desc, 0, 30, r.w - 14, 12, 16);
      if (c.id !== 'coins' && G.world.CARDS[c.id]) {
        var lv = w.cards[c.id];
        for (var d = 0; d < 2; d++) {
          ctx.beginPath(); ctx.arc(-8 + d * 16, r.h / 2 - 14, 5, 0, Math.PI * 2);
          ctx.fillStyle = d < lv + 1 ? P.accent : 'rgba(16,21,28,0.18)'; ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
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
    G.sprites.draw(ctx, 'buggi', W / 2, top + 120, Math.sin(game.clock * 3) * 0.08);
    for (var i = 0; i < w.friends.length; i++) G.sprites.draw(ctx, w.friends[i].kind, W / 2 + (i % 2 ? -1 : 1) * (40 + Math.floor(i / 2) * 32), top + 120, Math.sin(game.clock * 3 + i) * 0.08, 1, 0.8);
    text(ctx, '버틴 시간 ' + fmtTime(game.lastTime) + '  ·  파괴 ' + w.destroyed + '개', W / 2, top + 146, 16, P.ink);
    var nb = game.newBest;
    text(ctx, (nb ? '★ 새 최고 기록! ' : '최고 기록 ') + fmtTime(game.best), W / 2, top + 172, 15, nb ? P.accent : '#3a4250');
    // 다음 목표
    var goal;
    if (cleared) goal = '다음 목표: 더 빨리 보스 깨기!';
    else if (!nb && game.best > game.lastTime) goal = '최고까지 ' + (game.best - game.lastTime) + '초!';
    else if (game.lastTime < C.bossAt) goal = '다음 목표: 보스까지 ' + (C.bossAt - game.lastTime) + '초 더!';
    else goal = '다음 목표: 보스 격파!';
    rr(ctx, 40, top + 190, W - 80, 34, 17); ctx.fillStyle = P.accent; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, goal, W / 2, top + 207, 16, '#fff', 'center', 4);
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
    drawBalls(ctx, w);
    drawSquad(ctx, w, game);
    drawParticles(ctx);
    drawPopups(ctx);
    drawHud(ctx, w, game);
    if (w.bossWarnT > 0 && Math.floor(game.clock * 5) % 2 === 0) text(ctx, '⚠ 보스 블록 등장! ⚠', W / 2, H * 0.38, 26, P.danger, 'center', 6);
    if (fx.flashScreen > 0) { ctx.globalAlpha = Math.min(0.6, fx.flashScreen * 3); dim(ctx, H, 0); ctx.fillStyle = fx.flashColor; ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H); ctx.globalAlpha = 1; }
    if (game.phase === 'play' && game.onboardStart >= 0) drawOnboarding(ctx, w, game);
    if (game.phase === 'levelup') drawCards(ctx, w, game, H);
    if (game.phase === 'over' || game.phase === 'clear') drawOver(ctx, w, game, H);
    if (game.paused) drawPaused(ctx, H);
  }

  G.render = { resize: resize, draw: draw, view: view, toWorld: toWorld, ui: ui, inRect: inRect };
})();

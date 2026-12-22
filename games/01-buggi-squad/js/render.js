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
    // HUD 1줄: 시간·점수 + 오른쪽 버튼 3개 (집·일시정지·음소거)
    mute: function () { return { x: W - 36, y: 4, w: 30, h: 30 }; },
    pause: function () { return { x: W - 70, y: 4, w: 30, h: 30 }; },
    home: function () { return { x: W - 104, y: 4, w: 30, h: 30 }; },   // 게임 모음(허브)으로
    cards: function (H) {
      var cw = 108, ch = 196, gap = 8, x0 = (W - (cw * 3 + gap * 2)) / 2, y = H * 0.5 - ch / 2 + 10;
      return [0, 1, 2].map(function (i) { return { x: x0 + i * (cw + gap), y: y, w: cw, h: ch }; });
    },
    reroll: function (H) { return { x: W / 2 - 80, y: H * 0.5 + 124, w: 160, h: 40 }; },
    energy: function (H) { var y = H * 0.5 - 70; return [{ x: 22, y: y, w: 152, h: 170 }, { x: W - 174, y: y, w: 152, h: 170 }]; },
    gifts: function (H) { var y = H * 0.5 - 14, w = 104, g = 8, x0 = (W - w * 3 - g * 2) / 2; return [0, 1, 2].map(function (i) { return { x: x0 + i * (w + g), y: y, w: w, h: 86 }; }); },
    stageArrows: function (H) { var y = H * 0.5 - 4; return [{ x: 60, y: y, w: 50, h: 44 }, { x: W - 110, y: y, w: 50, h: 44 }]; },
    upgrades: function (H) {
      var y = H * 0.5 + 54;
      return { magazine: { x: 24, y: y, w: W - 48, h: 52 }, damage: { x: 24, y: y + 60, w: W - 48, h: 52 } };
    },
    restart: function (H) { return { x: 50, y: H * 0.5 + 190, w: W - 100, h: 58 }; }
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
    var blink = Math.floor(game.clock * 6) % 2 === 0, t = game.clock;
    for (var i = 0; i < w.blocks.length; i++) {
      var b = w.blocks[i];
      if (b.y > w.H || b.y + b.h < w.ceilY - 4) continue;
      var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      var sq = b.squash > 0 ? Math.sin(b.squash / C.squashTime * Math.PI) * C.squashAmount : 0;
      ctx.save();
      ctx.translate(cx, cy);
      if (b.kind === 'boss') G.sprites.boss(ctx, b, t);
      else G.sprites.block(ctx, b, t, sq);
      var hw = b.w / 2, hh = b.h / 2;
      if (b.kind !== 'bubble' && b.kind !== 'boss' && b.y + b.h >= w.dangerY - C.warnDistance && blink) {
        rr(ctx, -hw, -hh, b.w, b.h, 10);
        ctx.fillStyle = 'rgba(255,59,59,0.3)'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = P.warn; ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBossBar(ctx, w, game) {
    var b = w.mid || w.boss, name = w.mid ? '왕방울' : '철통 대장';
    if (!b || (b.dead && !w.winning)) return;
    var y = C.hudHeight + 1, h = 12, k = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = 'rgba(16,21,28,0.75)'; ctx.fillRect(0, y, W, h);
    var g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, w.mid ? C.midColor : P.warn); g.addColorStop(1, P.accent);
    ctx.fillStyle = g; ctx.fillRect(2, y + 2, (W - 4) * k, h - 4);
    if (b.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(2, y + 2, (W - 4) * k, h - 4); }
    var extra = w.mid && w.mid.state === 'fight' ? '  ·  도망까지 ' + Math.ceil(w.mid.escapeT) + '초' : '';
    text(ctx, name + ' ' + Math.ceil(Math.max(0, b.hp)) + ' / ' + b.maxHp + extra, W / 2, y + h / 2 + 0.5, 9, '#ffffff', 'center', 3);
  }

  /* 보스 등장 연출: 붉은 비네트 + 노란 버기가 깃발 소품을 흔들며 뛰어든다 */
  function drawBossIntro(ctx, w, game, H) {
    if (w.midIntroT > 0) { // 중간보스 등장: 비네트만 짧게
      var mk = w.midIntroT / 1.2, mg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
      mg.addColorStop(0, 'rgba(183,155,255,0)'); mg.addColorStop(1, C.bossVignette);
      ctx.globalAlpha = Math.min(1, mk * 2); ctx.fillStyle = mg; ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H); ctx.globalAlpha = 1;
    }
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

  /* ───────── 적: 예고(빨간 조준 그림자) · 젤리탄 · 중간보스 ───────── */
  function drawThreats(ctx, w, game) {
    var t = game.clock, i, b;
    ctx.lineCap = 'round';
    // 도화선 푸딩 조준: 몸에서 잠근 지점까지 빨간 그림자 + 바닥 표적
    for (i = 0; i < w.blocks.length; i++) {
      b = w.blocks[i];
      if (b.dead || b.kind !== 'pud' || b.aimT <= 0) continue;
      var k = 1 - b.aimT / b.aimDur, sx = b.x + b.w / 2, sy = b.y + b.h * 0.6;
      ctx.strokeStyle = C.aimShadowColor; ctx.lineWidth = 4 + k * 6;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(b.aimX, b.aimY); ctx.stroke();
      ctx.beginPath(); ctx.arc(b.aimX, b.aimY, 22 - k * 8, 0, Math.PI * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,59,59,' + (0.4 + k * 0.5) + ')'; ctx.stroke();
    }
    var m = w.mid;
    if (m && m.aimT > 0 && m.angles) {
      var mk = 1 - m.aimT / m.aimDur;
      ctx.strokeStyle = C.aimShadowColor; ctx.lineWidth = 4 + mk * 6;
      for (i = 0; i < m.angles.length; i++) {
        var a = m.angles[i];
        ctx.beginPath(); ctx.moveTo(m.x + Math.cos(a) * m.r, m.y + Math.sin(a) * m.r); ctx.lineTo(m.x + Math.cos(a) * (m.r + 220 + mk * 200), m.y + Math.sin(a) * (m.r + 220 + mk * 200)); ctx.stroke();
      }
    }
    // 내려찍기 경고: 열 하나가 빨갛게
    if (w.slam) {
      var sk = 1 - w.slam.t / w.slam.max, x0 = w.slam.col * w.cell;
      ctx.fillStyle = 'rgba(255,59,59,' + (0.12 + 0.25 * sk + (Math.floor(t * 10) % 2 ? 0.08 : 0)) + ')';
      ctx.fillRect(x0, w.boss ? w.boss.y + w.boss.h : w.ceilY, w.cell, w.H);
      text(ctx, '쾅!', x0 + w.cell / 2, w.feetY - 90, 16 + sk * 6, P.warn, 'center', 4);
    }
    if (m) { ctx.save(); ctx.translate(m.x, m.y); G.sprites.mid(ctx, m, t); ctx.restore(); }
    for (i = 0; i < w.ebullets.length; i++) G.sprites.bullet(ctx, w.ebullets[i], t);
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
        G.sprites.bakedBall(ctx, b, t);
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
    for (var kk = 0; kk < w.knocked.length; kk++) { // 튕겨 나간 친구 (2초 안에 주우면 복귀)
      var kn = w.knocked[kk];
      ctx.globalAlpha = kn.t < 0.6 && Math.floor(t * 10) % 2 ? 0.4 : 1;
      G.sprites.draw(ctx, kn.kind, kn.x, kn.y, kn.landed ? Math.sin(t * 8) * 0.15 : t * 9);
      ctx.globalAlpha = 1;
      if (kn.landed) text(ctx, '줍기!', kn.x, kn.y - 58, 11, P.accent, 'center', 3);
    }
    ctx.fillStyle = 'rgba(16,21,28,0.18)';
    ctx.beginPath(); ctx.ellipse(pl.x, w.feetY + 3, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
    // 발밑 HP 반원 링
    var hk = w.hp / w.maxHp;
    ctx.lineCap = 'round'; ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(16,21,28,0.2)'; ctx.beginPath(); ctx.arc(pl.x, w.feetY + 2, 24, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.strokeStyle = hk > 0.4 ? P.buggi : P.accent; ctx.beginPath(); ctx.arc(pl.x, w.feetY + 2, 24, 0.85 * Math.PI - 0.7 * Math.PI * hk, 0.85 * Math.PI); ctx.stroke();
    // 피격 무적: 투명도 100 ↔ 40% 6회 깜빡임
    var inv = w.invulnT > 0 && w.lastHitBy, blinkA = inv ? (Math.floor((1 - w.invulnT / C.invulnTime) * 12) % 2 ? 0.4 : 1) : 1;
    ctx.globalAlpha = blinkA;
    G.sprites.draw(ctx, 'buggi', pl.x, w.feetY, pl.tilt - pl.recoil * 0.05);
    ctx.globalAlpha = 1;
    var hy = w.feetY - C.buggiHeight * 0.45;
    if (w.bubbleShield || w.practice) { // 비눗방울 방패(#8fd3ff 40%, 육각 무늬) / 연습 보호막(흰 점선)
      var R0 = 40 + Math.sin(t * 3) * 1.5;
      ctx.beginPath(); ctx.arc(pl.x, hy, R0, 0, Math.PI * 2);
      if (w.bubbleShield) {
        ctx.fillStyle = C.shieldColor; ctx.fill();
        ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2;
        for (var hx = -3; hx <= 3; hx++) for (var hy2 = -3; hy2 <= 3; hy2++) {
          var cx = pl.x + hx * 14 + (hy2 % 2 ? 7 : 0), cy = hy + hy2 * 12;
          ctx.beginPath(); for (var e = 0; e < 6; e++) { var an = e / 6 * Math.PI * 2; ctx[e ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * 7, cy + Math.sin(an) * 7); } ctx.closePath(); ctx.stroke();
        }
        ctx.restore();
        ctx.beginPath(); ctx.arc(pl.x, hy, R0, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(42,143,214,0.8)'; ctx.stroke();
      } else { ctx.setLineDash([5, 5]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke(); ctx.setLineDash([]); }
    }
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
    // 1줄: 스테이지·시간 / 점수 / 버튼
    text(ctx, 'S' + w.stage + '  ' + fmtTime(w.t), 10, 18, 17, P.ink, 'left');
    var ev = G.stage.nextEvent(w);
    text(ctx, ev ? ev.name + ' ' + fmtTime(Math.max(0, ev.t)) : '보스전!', 92, 19, 10, ev && ev.name === '중간보스' ? '#7a5cd6' : P.danger, 'left', 0, '800');
    text(ctx, '' + Math.floor(w.score), 222, 18, 15, P.ink, 'right');
    text(ctx, '점', 224, 19, 9, '#3a4250', 'left', 0, '800');
    // 2줄: 하트 세그먼트 바 (찬 칸 #00e07a, 잃은 칸 #ff4f9a 테두리)
    var n = w.maxHp, segW = Math.min(26, 150 / n), x0 = 10, y = 38;
    for (var i = 0; i < n; i++) {
      var fill = Math.max(0, Math.min(1, w.hp - i));
      rr(ctx, x0 + i * (segW + 3), y, segW, 11, 4);
      ctx.fillStyle = 'rgba(16,21,28,0.08)'; ctx.fill();
      if (fill > 0) { ctx.save(); ctx.clip(); ctx.fillStyle = P.buggi; ctx.fillRect(x0 + i * (segW + 3), y, segW * fill, 11); ctx.restore(); }
      rr(ctx, x0 + i * (segW + 3), y, segW, 11, 4);
      ctx.lineWidth = fill > 0 ? 1.6 : 2; ctx.strokeStyle = fill > 0 ? P.ink : P.accent; ctx.stroke();
    }
    var hx = x0 + n * (segW + 3) + 2;
    if (w.practice) text(ctx, '연습막', hx, y + 6, 9, '#3a8fd6', 'left', 0, '800');
    else if (w.cheer) text(ctx, '응원!', hx, y + 6, 9, P.accent, 'left', 0, '900');
    // 레벨 + 경험치
    var lx = 196, lw = W - lx - 10;
    text(ctx, 'Lv' + (w.level + 1), lx, y + 6, 11, P.ink, 'left');
    rr(ctx, lx + 34, y + 1, lw - 34, 9, 4.5); ctx.fillStyle = 'rgba(16,21,28,0.15)'; ctx.fill();
    rr(ctx, lx + 34, y + 1, Math.max(9, (lw - 34) * Math.min(1, w.xp / w.need)), 9, 4.5); ctx.fillStyle = P.xp; ctx.fill();
    // 3줄: 에너지 바 6px (#ffd36b, 가득 차면 반짝)
    var ek = Math.min(1, w.energy / w.energyNeed), ey = 53;
    rr(ctx, 10, ey, W - 20, 6, 3); ctx.fillStyle = 'rgba(16,21,28,0.15)'; ctx.fill();
    rr(ctx, 10, ey, Math.max(6, (W - 20) * ek), 6, 3); ctx.fillStyle = '#ffd36b'; ctx.fill();
    if (ek > 0.9 || w.pendingEnergy > 0) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(game.clock * 12); rr(ctx, 10, ey, (W - 20) * ek, 6, 3); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.globalAlpha = 1; }
    rr(ctx, 10, ey, W - 20, 6, 3); ctx.lineWidth = 1.2; ctx.strokeStyle = P.ink; ctx.stroke();
    // 버튼
    var m = ui.mute();
    rr(ctx, m.x, m.y, m.w, m.h, 9); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.save(); ctx.translate(m.x + m.w / 2, m.y + m.h / 2); ctx.scale(0.8, 0.8); drawSpeaker(ctx, 0, 0, G.audio.isMuted()); ctx.restore();
    var pz = ui.pause();
    rr(ctx, pz.x, pz.y, pz.w, pz.h, 9); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.fillStyle = P.ink; ctx.fillRect(pz.x + 10, pz.y + 9, 4, 12); ctx.fillRect(pz.x + 17, pz.y + 9, 4, 12);
    if (w.combo >= 3) text(ctx, '×' + w.combo, W - 10, hh + 26, 13, P.accent, 'right', 4);
    drawHome(ctx, game);
  }

  /** 허브로 돌아가는 작은 집 버튼. 판 도중에는 두 번 눌러야 나간다 */
  function drawHome(ctx, game) {
    var r = ui.home(), cx = r.x + r.w / 2, cy = r.y + r.h / 2 + 1, armed = game.homeArmT > 0;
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
      G.sprites.ball(ctx, x - 9, y + 3, r * 0.8, col, look, t, t * 14, 0, -1);
      G.sprites.ball(ctx, x + 9, y - 3, r * 0.8, col, look, t, t * 14 + 1, 0, -1);
      return;
    }
    if (look & L.twin) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 11, y + 3); ctx.lineTo(x + 11, y - 3); ctx.stroke();
      G.sprites.ball(ctx, x - 11, y + 3, r * 0.75, col, look, t, t * 14, 0, -1);
      G.sprites.ball(ctx, x + 11, y - 3, r * 0.75, col, look, t, t * 14 + 1, 0, -1);
      return;
    }
    if (c.id === 'pierce' && c.lv === 0 && !(look & L.drill)) { // 관통: 공이 블록을 뚫는 그림
      rr(ctx, x - 5, y - 13, 10, 26, 3); ctx.fillStyle = P.cream; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.ink; ctx.stroke();
      G.sprites.ball(ctx, x + 2, y, r * 0.85, col, look, t, t * 14, -1, 0);
      return;
    }
    if (c.id === 'split' && c.lv === 0 && !(look & L.split)) {
      G.sprites.ball(ctx, x - 4, y + 4, r * 0.85, col, look, t, 0, 0, -1);
      G.sprites.ball(ctx, x + 12, y - 9, r * 0.55, col, look, t, 0, 0, -1);
      return;
    }
    if (c.id === 'explode' && c.lv === 0 && !(look & L.bomb)) {
      ctx.beginPath(); ctx.arc(x, y, 18 + Math.sin(t * 8) * 2, 0, Math.PI * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff9f1c'; ctx.stroke();
    }
    if (c.id === 'rate') {
      ctx.strokeStyle = 'rgba(16,21,28,0.35)'; ctx.lineWidth = 2;
      for (var s = 0; s < 3; s++) { ctx.beginPath(); ctx.moveTo(x - 22 + s * 4, y + 6 - s * 6); ctx.lineTo(x - 13 + s * 4, y + 6 - s * 6); ctx.stroke(); }
    }
    G.sprites.ball(ctx, x, y, r * (look ? 1.2 : 1.1), col, look, t, t * 14, 0, 1);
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

  function drawEnergy(ctx, w, game, H) {
    dim(ctx, H, 0.5);
    var k = Math.min(1, game.energyT / 0.25), er = ui.energy(H);
    text(ctx, '에너지 가득!', W / 2, er[0].y - 46, 30 * (0.7 + 0.3 * k), '#ffd36b', 'center', 6);
    text(ctx, '공격? 방어?', W / 2, er[0].y - 16, 15, '#ffffff', 'center', 4);
    var opts = [
      { icon: '⚔', name: '창', l1: '스킬 1개 +1레벨', l2: '(없으면 화력 +15%)', col: '#ffd36b' },
      { icon: '🛡', name: '방패', l1: '하트 1칸 회복', l2: '+ 비눗방울 방패', col: '#8fd3ff' }
    ];
    for (var i = 0; i < 2; i++) {
      var r = er[i], o = opts[i], chosen = game.energyResult && game.energyResult.kind === (i ? 'shield' : 'spear');
      var pop = Math.min(1, Math.max(0, (game.energyT - i * 0.06) / 0.18)), sc = (0.6 + 0.4 * pop) * (chosen ? 1.08 : 1);
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc); ctx.globalAlpha = game.energyResult && !chosen ? 0.35 : pop;
      rr(ctx, -r.w / 2, -r.h / 2 + 5, r.w, r.h, 18); ctx.fillStyle = 'rgba(16,21,28,0.35)'; ctx.fill();
      rr(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 18); ctx.fillStyle = P.cream; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r.h / 2 + 50, 32, 0, Math.PI * 2); ctx.fillStyle = o.col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
      text(ctx, o.icon, 0, -r.h / 2 + 52, 30, P.ink, 'center', 0);
      text(ctx, o.name, 0, 16, 20, P.ink);
      text(ctx, o.l1, 0, 42, 12, '#3a4250', 'center', 0, '800');
      text(ctx, o.l2, 0, 60, 11, '#3a4250', 'center', 0, '700');
      ctx.restore();
    }
    if (game.energyResult) text(ctx, game.energyResult.text, W / 2, er[0].y + er[0].h + 34, 20, P.accent, 'center', 5);
    else text(ctx, '하트 ' + (Math.round(w.hp * 10) / 10) + ' / ' + w.maxHp, W / 2, er[0].y + er[0].h + 34, 14, '#ffffff', 'center', 4);
  }

  var REASON = { pud: '도화선 푸딩의 젤리탄', mid: '왕방울의 부채꼴 젤리탄', slam: '철통 대장 내려찍기' };
  function reasonText(w) {
    var r = w.overBy || '';
    if (r === 'line:boss') return '철통 대장이 바닥선에 닿았어';
    if (r.indexOf('line:') === 0) return '바닥선에 닿은 ' + (C.monsterNames[r.slice(5)] || '몬스터') + ' (하트 0)';
    return (REASON[r] || '공격') + ' (하트 0)';
  }

  function drawOver(ctx, w, game, H) {
    if (game.phase === 'over') { drawGift(ctx, w, game, H); return; }
    dim(ctx, H, 0.45);
    var k = Math.min(1, game.overClock / 0.3);
    var top = H * 0.5 - 250;
    ctx.save(); ctx.translate(0, (1 - k) * 40); ctx.globalAlpha = k;
    rr(ctx, 14, top, W - 28, 520, 22); ctx.fillStyle = P.cream; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke();
    var res = game.endRes || {};
    text(ctx, '스테이지 ' + w.stage + ' 클리어!', W / 2, top + 32, 24, P.accent);
    G.sprites.draw(ctx, 'buggi', W / 2, top + 106, Math.sin(game.clock * 3) * 0.08);
    for (var i = 0; i < w.friends.length; i++) G.sprites.draw(ctx, w.friends[i].kind, W / 2 + (i % 2 ? -1 : 1) * (40 + Math.floor(i / 2) * 32), top + 106, Math.sin(game.clock * 3 + i) * 0.08, 1, 0.8);
    var sp = w.scoreParts, nb = game.newBest;
    text(ctx, '점수 ' + game.lastScore + (nb ? '  ★ 최고!' : ''), W / 2, top + 128, 20, nb ? P.accent : P.ink);
    text(ctx, '파괴 ' + sp.destroy + ' + 클리어 ' + sp.clear + ' + 시간 ' + sp.time + '  ·  ' + fmtTime(game.lastTime), W / 2, top + 150, 10, '#3a4250', 'center', 0, '700');
    text(ctx, res.unlockedNow ? '스테이지 ' + res.unlockedNow + ' 열림!' : '최고 점수 ' + game.best, W / 2, top + 176, 15, res.unlockedNow ? '#7a5cd6' : '#3a4250');
    // 스테이지 선택
    var ar = ui.stageArrows(H), sel = G.meta.selected(), un = G.meta.unlocked();
    for (var a = 0; a < 2; a++) {
      var r = ar[a], on = a ? sel < un : sel > 1;
      rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.4)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = on ? P.ink : 'rgba(16,21,28,0.3)'; ctx.stroke();
      text(ctx, a ? '▶' : '◀', r.x + r.w / 2, r.y + r.h / 2 + 1, 18, on ? P.ink : 'rgba(16,21,28,0.3)');
    }
    text(ctx, '스테이지 ' + sel, W / 2, ar[0].y + 16, 20, P.ink);
    text(ctx, '몬스터 HP ×' + Math.pow(C.stageHpGrowth, sel - 1).toFixed(2), W / 2, ar[0].y + 36, 10, '#3a4250', 'center', 0, '700');
    text(ctx, '+' + Math.floor(game.runCoins) + ' 코인  (보유 ' + Math.floor(game.bankCoins) + ')', W / 2, ar[0].y + 54, 12, '#8a6a00');
    var ups = ui.upgrades(H);
    ups.magazine.y += 18; ups.damage.y += 18;
    drawUpgrade(ctx, ups.magazine, 'magazine', game, '●', '시작 연사량 +1');
    drawUpgrade(ctx, ups.damage, 'damage', game, '⚔', '공 공격력 +1');
    var rs = ui.restart(H);
    bigButton(ctx, rs, '다음 판!', P.buggi, game);
    ctx.restore();
  }

  function bigButton(ctx, rs, label, color, game) {
    var pulse = 1 + Math.sin(game.clock * 5) * 0.03;
    ctx.save(); ctx.translate(rs.x + rs.w / 2, rs.y + rs.h / 2); ctx.scale(pulse, pulse);
    rr(ctx, -rs.w / 2, -rs.h / 2 + 4, rs.w, rs.h, 18); ctx.fillStyle = 'rgba(16,21,28,0.3)'; ctx.fill();
    rr(ctx, -rs.w / 2, -rs.h / 2, rs.w, rs.h, 18); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = P.ink; ctx.stroke();
    text(ctx, label, 0, 1, 22, '#fff', 'center', 5);
    ctx.restore();
  }

  /* 실패 화면: "GAME OVER" 대신 크림 배경 "다음 판 선물!" — 노란 버카가 선물상자를 건넨다 (3번 흔들림 → 1.2초에 열림) */
  function drawGift(ctx, w, game, H) {
    var bg = -view.offsetX / view.scale - 2;
    ctx.globalAlpha = Math.min(1, game.overClock / 0.25);
    ctx.fillStyle = P.cream; ctx.fillRect(bg, 0, view.cssW / view.scale + 4, H);
    ctx.globalAlpha = 1;
    var res = game.endRes || {}, top = H * 0.5 - 270, oc = game.overClock;
    var gifted = !!res.gifts;
    text(ctx, gifted ? '다음 판 선물!' : '조금만 더 버티면 선물!', W / 2, top + 28, 26, P.accent);
    text(ctx, reasonText(w), W / 2, top + 58, 13, '#3a4250', 'center', 0, '800');
    text(ctx, '점수 ' + game.lastScore + '  ·  ' + fmtTime(game.lastTime) + '  ·  최고 ' + game.best, W / 2, top + 80, 12, P.ink, 'center', 0, '800');
    // 노란 버카 + 선물상자 (버카 몸은 그대로, 상자는 소품)
    var bx = W / 2 - 50, by = top + 196;
    G.sprites.draw(ctx, 'buka', bx, by, Math.sin(game.clock * 3) * 0.06);
    var gx = W / 2 + 26, gy = by - 30, open = gifted && oc > 1.2, shake = !open && oc > 0.2 ? Math.sin(oc * 30) * 0.25 * (Math.floor(oc / 0.33) % 2 ? 1 : 0) : 0;
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(shake);
    rr(ctx, -26, -18, 52, 40, 6); ctx.fillStyle = gifted ? P.accent : '#b79bff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.fillStyle = '#ffd36b'; ctx.fillRect(-5, -18, 10, 40);
    ctx.save(); if (open) { ctx.translate(-30, -16); ctx.rotate(-0.6); ctx.translate(30, 16); ctx.translate(0, -6); }
    rr(ctx, -30, -28, 60, 12, 4); ctx.fillStyle = gifted ? '#ff7ab3' : '#c9b6ff'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd36b'; ctx.fillRect(-5, -28, 10, 12);
    ctx.restore();
    ctx.restore();
    if (open && gifted && oc < 2) G.fx.sparks(gx, gy - 20, '#ffd36b', 1);
    var y2 = top + 226;
    if (!gifted) {
      text(ctx, '1:30 넘게 버티면 다음 판 선물을 받아요', W / 2, y2, 13, '#3a4250', 'center', 0, '800');
      text(ctx, '(이번 판 ' + fmtTime(game.lastTime) + ')', W / 2, y2 + 20, 12, '#3a4250', 'center', 0, '700');
    } else if (open) {
      text(ctx, '연속 ' + res.tier + '번째 도전 선물 — 하나 골라요', W / 2, y2, 13, P.ink, 'center', 0, '800');
      var gr = ui.gifts(H), ch = res.choice || 0;
      for (var i = 0; i < gr.length; i++) {
        var r = gr[i], g = res.gifts[i], on = i === ch;
        rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fillStyle = on ? '#fff0f7' : '#ffffff'; ctx.fill(); ctx.lineWidth = on ? 3.5 : 2; ctx.strokeStyle = on ? P.accent : P.ink; ctx.stroke();
        text(ctx, g.icon, r.x + r.w / 2, r.y + 22, 20, on ? P.accent : P.ink);
        text(ctx, g.name, r.x + r.w / 2, r.y + 50, 13, P.ink, 'center', 0, '900');
        text(ctx, g.desc, r.x + r.w / 2, r.y + 69, 10, '#3a4250', 'center', 0, '700');
      }
      var extras = [];
      if (res.pending.rerolls) extras.push('🍀 럭키 재뽑기 ×' + res.pending.rerolls);
      if (res.pending.cheer) extras.push('응원 버프: 받는 피해 −10%, 몬스터 HP −15%');
      if (res.pending.revenge) extras.push('복수대: 구한 친구가 처음부터 합류');
      for (var e = 0; e < extras.length; e++) text(ctx, '+ ' + extras[e], W / 2, gr[0].y + gr[0].h + 18 + e * 17, 11, '#7a5cd6', 'center', 0, '800');
    }
    var rs = ui.restart(H);
    if (game.overClock > C.restartDelay) bigButton(ctx, rs, gifted ? '선물 들고 다시!' : '다시!', P.accent, game);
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
    drawThreats(ctx, w, game);
    drawSquad(ctx, w, game);
    drawParticles(ctx);
    drawPopups(ctx);
    drawHud(ctx, w, game);
    drawBossBar(ctx, w, game);
    drawBossIntro(ctx, w, game, H);
    if (w.bossWarnT > 0 && Math.floor(game.clock * 5) % 2 === 0) text(ctx, '⚠ 철통 대장 등장! ⚠', W / 2, H * 0.38, 26, P.danger, 'center', 6);
    if (w.midIntroT > 0 && Math.floor(game.clock * 5) % 2 === 0) text(ctx, '⚠ 중간보스 왕방울! ⚠', W / 2, H * 0.42, 24, '#7a5cd6', 'center', 6);
    if (w.hurtT > 0) { // 피격: 화면 가장자리 #ff4f9a 비네트 20%
      var hg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      hg.addColorStop(0, 'rgba(255,79,154,0)'); hg.addColorStop(1, C.hurtVignette);
      ctx.globalAlpha = w.hurtT / C.hurtVignetteTime; ctx.fillStyle = hg; ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H); ctx.globalAlpha = 1;
    }
    if (fx.flashScreen > 0) { ctx.globalAlpha = Math.min(0.6, fx.flashScreen * 3); dim(ctx, H, 0); ctx.fillStyle = fx.flashColor; ctx.fillRect(-view.offsetX / view.scale - 2, 0, view.cssW / view.scale + 4, H); ctx.globalAlpha = 1; }
    if (game.phase === 'play' && game.onboardStart >= 0) drawOnboarding(ctx, w, game);
    if (game.phase === 'levelup') drawCards(ctx, w, game, H);
    if (game.phase === 'energy') drawEnergy(ctx, w, game, H);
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

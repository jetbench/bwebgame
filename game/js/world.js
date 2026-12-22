/* 게임 규칙: 내려오는 블록 벽, 공 연사·반사(서브스텝), 스쿼드, 경험치/코인 구슬, 카드, 구출, 보스. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;
  var fx = G.fx;
  var DEG = Math.PI / 180;

  /* ───────── 카드 ───────── */
  var CARDS = {
    multi: { icon: '●+', names: ['공 +1', '쌍둥이 공'], descs: ['탄창 +1발', '탄창 +1, 한 번에 2발씩'] },
    pierce: { icon: '➜', names: ['관통', '드릴 공'], descs: ['블록 1개를 뚫고 지나감', '블록 3개까지 뚫음'] },
    split: { icon: '⁂', names: ['분열', '세포 분열'], descs: ['첫 명중 때 35%로 2개로 갈라짐', '첫 명중 때 항상 3개로'] },
    explode: { icon: '✸', names: ['폭발', '대폭발'], descs: ['블록이 깨지면 주변에 피해', '범위·피해 2배'] },
    damage: { icon: '⚔', names: ['공격력 +1', '강철 공'], descs: ['모든 공 피해 +1', '피해 +2 더 (총 +3)'] },
    rate: { icon: '⚡', names: ['연사 속도', '기관총'], descs: ['발사·재장전 25% 빠르게', '총 45% 빠르게'] }
  };
  var CARD_IDS = Object.keys(CARDS);
  var COIN_CARD = { id: 'coins', icon: '¢', name: '코인 주머니', desc: '코인 +15', evolve: false };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function newWorld(H, perm) {
    var cell = C.worldWidth / C.cols;
    var w = {
      t: 0, H: H,
      cell: cell, bs: cell - C.blockGap,
      blocks: [], balls: [], orbs: [], rescues: [], explosions: [],
      rowCounts: {}, nextRowId: 1, topRowY: 0,
      fallSpeed: C.fallSpeedStart,
      perm: perm,
      player: { x: C.worldWidth / 2, ax: 0.26, ay: -0.966, ammo: 0, fireT: 0, reloadT: 0, recoil: 0, tilt: 0, lastX: C.worldWidth / 2 },
      friends: [],
      xp: 0, level: 0, need: 0, pendingLevels: 0,
      cards: { multi: 0, pierce: 0, split: 0, explode: 0, damage: 0, rate: 0 },
      combo: 0, comboT: 0, maxCombo: 0,
      destroyed: 0, coinsRun: 0, rowsCleared: 0, rescued: 0,
      nextBubbleAt: C.bubbleFirstAt, bubbleCount: 0,
      bossSpawned: false, boss: null, bossWarnT: 0,
      warn: false, warnBeepT: 0,
      over: false, cleared: false,
      coinSoundT: 0, coinPopup: null, coinPopupSum: 0
    };
    w.need = xpNeed(0);
    w.player.ammo = magazine(w);
    layout(w);
    // 미리 깔린 줄 (아래 줄일수록 약함 → 3초 안에 파괴감)
    var y0 = C.hudHeight + H * C.startRowTop - cell * 0.5;
    for (var i = 0; i < C.startRows; i++) {
      var hp = C.firstRowsHp[C.startRows - 1 - i] || 2;
      spawnRow(w, y0 + i * cell, hp);
    }
    w.topRowY = y0;
    fillRows(w);
    return w;
  }

  function layout(w) {
    w.ceilY = C.hudHeight;
    w.dangerY = w.H - C.dangerFromBottom;
    w.feetY = w.H - C.buggiFeetFromBottom;
  }

  function xpNeed(lv) { return Math.round(C.xpNeedBase + C.xpNeedLin * lv + C.xpNeedQuad * lv * lv); }
  function magazine(w) { return C.baseMagazine + w.perm.magazine + (w.cards.multi >= 1 ? 1 : 0) + (w.cards.multi >= 2 ? 1 : 0); }
  function damage(w) { return 1 + w.perm.damage + (w.cards.damage >= 1 ? 1 : 0) + (w.cards.damage >= 2 ? 2 : 0); }
  function rateMul(w) { return w.cards.rate >= 2 ? 0.55 : w.cards.rate >= 1 ? 0.75 : 1; }
  function baseHp(t) { var m = t / 60; return C.hpStart + C.hpPerSec * t + C.hpQuad * m * m + C.hpCubic * m * m * m; }

  /* ───────── 블록 벽 ───────── */
  function addBlock(w, b) {
    w.blocks.push(b);
    w.rowCounts[b.row] = (w.rowCounts[b.row] || 0) + 1;
  }

  function spawnRow(w, y, fixedHp) {
    var cols = C.cols, row = w.nextRowId++;
    var n = Math.floor(rand(C.rowFillMin, C.rowFillMax + 1));
    var slots = [];
    for (var i = 0; i < cols; i++) slots.push(i);
    for (var j = slots.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var tmp = slots[j]; slots[j] = slots[k]; slots[k] = tmp; }
    var used = slots.slice(0, n), free = slots.slice(n);
    var base = baseHp(w.t);
    for (var u = 0; u < used.length; u++) {
      var hp = fixedHp || Math.max(1, Math.round(base * (1 + C.hpJitter * (Math.random() * 2 - 1)) * (Math.random() < C.toughChance ? 2 : 1)));
      addBlock(w, mkBlock(w, used[u], y, hp, 'block', row));
    }
    // 구출 방울
    if (!fixedHp && w.t >= w.nextBubbleAt && free.length && squadCount(w) + bubblesAlive(w) < C.maxFriends) {
      w.nextBubbleAt = w.t + C.bubbleInterval;
      var bb = mkBlock(w, free[0], y, Math.round(C.bubbleHpBase + C.bubbleHpPerSec * w.t), 'bubble', row);
      bb.friend = (w.bubbleCount++ % 2 === 0) ? 'buka' : 'ybuggi';
      addBlock(w, bb);
    }
  }

  function mkBlock(w, col, y, hp, kind, row) {
    return { x: col * w.cell + C.blockGap / 2, y: y, w: w.bs, h: w.bs, hp: hp, maxHp: hp, kind: kind, row: row,
      flash: -1, squash: 0, dead: false, popT: 0, wob: Math.random() * 6.28 };
  }

  function fillRows(w) {
    if (w.bossSpawned) return;
    var guard = 0;
    while (w.topRowY > w.ceilY - w.cell && guard++ < 40) {
      w.topRowY -= w.cell;
      spawnRow(w, w.topRowY);
    }
  }

  function spawnBoss(w) {
    w.bossSpawned = true;
    var bw = C.bossCols * w.cell - C.blockGap, bh = C.bossRows * w.cell - C.blockGap;
    var y = Math.min(w.topRowY, w.ceilY) - bh - C.blockGap;
    var row = w.nextRowId++;
    var b = { x: (C.worldWidth - bw) / 2, y: y, w: bw, h: bh, hp: C.bossHp, maxHp: C.bossHp, kind: 'boss', row: row,
      flash: -1, squash: 0, dead: false, popT: 0, wob: 0 };
    addBlock(w, b);
    w.boss = b;
    w.bossWarnT = 2.2;
    G.audio.boss();
    fx.flash(P.danger, 0.25);
  }

  function squadCount(w) { return w.friends.length + w.rescues.length; }
  function bubblesAlive(w) {
    var n = 0;
    for (var i = 0; i < w.blocks.length; i++) if (w.blocks[i].kind === 'bubble' && !w.blocks[i].dead) n++;
    return n;
  }

  /* ───────── 피해 / 파괴 ───────── */
  function hitBlock(w, b, dmg, x, y, fromExplosion) {
    if (b.dead) return;
    b.hp -= dmg;
    if (b.flash < -C.flashTime) { b.flash = C.flashTime; b.squash = C.squashTime; } // 계속 맞아도 깜빡임이 보이게 간격을 둠
    if (!fromExplosion) {
      G.audio.pop(w.combo);
      fx.sparks(x, y, '#ffffff', 2);
      if (C.shakeHit > 0) fx.shake(C.shakeHit, 0.08);
      if (b.popT <= 0) { fx.popup(x, y - 6, '' + dmg, P.ink, 12); b.popT = 0.3; }
    }
    if (b.hp <= 0) destroyBlock(w, b);
  }

  function destroyBlock(w, b) {
    b.dead = true;
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (b.kind === 'boss') { bossDown(w, b); return; }
    if (b.kind === 'bubble') { popBubble(w, b, true); return; }
    w.destroyed++;
    // 콤보 = 짧은 간격으로 이어진 파괴 수 (뽁 음높이도 같이 오름)
    w.combo++; w.comboT = C.comboWindow;
    if (w.combo > w.maxCombo) w.maxCombo = w.combo;
    if (w.combo % C.comboPopupEvery === 0) {
      fx.popup(clamp(cx, 60, C.worldWidth - 60), cy - 22, '×' + w.combo + ' 콤보', P.accent, 18 + Math.min(10, w.combo / 5));
    }
    fx.debris(cx, cy, tierColor(b.maxHp), b.w);
    fx.shake(C.shakeBreak, C.shakeBreakTime);
    fx.stop(C.hitStop);
    G.audio.crash(false);
    var xp = 1 + Math.floor(Math.sqrt(b.maxHp) / 2);
    spawnOrbs(w, cx, cy, 'xp', xp, Math.min(4, xp));
    var coins = (w.destroyed <= 3 || Math.random() < C.coinChance ? 1 : 0) + (Math.random() < C.coinBonusChance ? 1 : 0);
    if (coins) spawnOrbs(w, cx, cy, 'coin', coins, coins);
    if (w.cards.explode) w.explosions.push({ x: cx, y: cy, src: b });
    // 줄 파괴
    w.rowCounts[b.row]--;
    if (w.rowCounts[b.row] === 0) {
      delete w.rowCounts[b.row];
      w.rowsCleared++;
      fx.shake(C.shakeRow, C.shakeRowTime);
      fx.popup(C.worldWidth / 2, cy, '줄 와르르! +3', P.accent, 20);
      spawnOrbs(w, cx, cy, 'coin', 3, 3);
      G.audio.crash(true);
    }
  }

  function popBubble(w, b, rescued) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    w.rowCounts[b.row]--;
    if (w.rowCounts[b.row] === 0) delete w.rowCounts[b.row];
    fx.sparks(cx, cy, '#ffffff', 14);
    if (!rescued) { fx.popup(cx, cy, '놓쳤다…', P.danger, 14); return; }
    fx.confetti(cx, cy, 26);
    fx.stop(C.hitStop * 1.6);
    fx.shake(C.shakeBreak, C.shakeBreakTime);
    G.audio.rescue();
    w.rescued++;
    if (w.friends.length + w.rescues.length < C.maxFriends) {
      w.rescues.push({ kind: b.friend, x: cx, y: cy, sx: cx, sy: cy, t: 0, dur: 1.0, rot: 0 });
      fx.popup(cx, cy - 20, '구출!', P.accent, 22);
    } else {
      fx.popup(cx, cy - 20, '구출! +10', P.accent, 20);
      spawnOrbs(w, cx, cy, 'coin', 10, 5);
    }
  }

  function bossDown(w, b) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    w.destroyed++;
    for (var i = 0; i < 4; i++) fx.debris(cx + rand(-b.w / 3, b.w / 3), cy + rand(-b.h / 3, b.h / 3), P.danger, 60);
    fx.confetti(cx, cy, 60);
    fx.shake(C.shakeRow * 1.5, C.shakeRowTime * 2);
    fx.flash('#ffffff', 0.3);
    G.audio.crash(true);
    G.audio.win();
    w.coinsRun += C.bossCoinReward;
    fx.popup(cx, cy, '보스 격파! +' + C.bossCoinReward, P.accent, 26);
    w.cleared = true;
  }

  function spawnOrbs(w, x, y, type, value, n) {
    n = Math.max(1, n);
    var per = value / n;
    for (var i = 0; i < n; i++) {
      if (w.orbs.length >= C.maxOrbs) { collect(w, type, per, x, y); continue; }
      var a = rand(-Math.PI, 0), sp = rand(60, 200);
      w.orbs.push({ type: type, val: per, x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0 });
    }
  }

  function collect(w, type, val, x, y) {
    if (type === 'xp') {
      w.xp += val;
      while (w.xp >= w.need) { w.xp -= w.need; w.level++; w.need = xpNeed(w.level); w.pendingLevels++; }
    } else {
      w.coinsRun += val;
      if (w.coinSoundT <= 0) { G.audio.coin(); w.coinSoundT = 0.07; }
      // 짧은 시간에 들어온 코인은 팝업 하나로 합친다
      var cp = w.coinPopup;
      if (cp && cp.life > cp.max - 0.3 && fx.popups.indexOf(cp) >= 0) { w.coinPopupSum += val; cp.t = '+' + Math.round(w.coinPopupSum) + ' 코인'; cp.x = w.player.x; }
      else { w.coinPopupSum = val; w.coinPopup = fx.popup(w.player.x, w.feetY - C.buggiHeight - 6, '+' + Math.round(val) + ' 코인', '#b88a00', 13); }
    }
  }

  function tierColor(hp) {
    var t = C.hpTiers, c = t[0].color;
    for (var i = 0; i < t.length; i++) if (hp >= t[i].min) c = t[i].color;
    return c;
  }

  /* ───────── 조준 / 사격 ───────── */
  function muzzle(w, x) { return { x: x, y: w.feetY - C.buggiHeight * 0.62 }; }

  function setAimToward(w, tx, ty) {
    var m = muzzle(w, w.player.x);
    var dx = tx - m.x, dy = ty - m.y;
    if (dy > -24) return false; // 손가락이 버기 높이 근처/아래면 마지막 조준 유지
    var a = Math.atan2(-dy, dx);         // 0 = 오른쪽, π/2 = 위
    a = clamp(a, C.minAimDeg * DEG, Math.PI - C.minAimDeg * DEG);
    w.player.ax = Math.cos(a); w.player.ay = -Math.sin(a);
    return true;
  }

  function fireBall(w, x, y, ax, ay, color, owner) {
    if (w.balls.length >= C.maxBalls) return;
    var p = w.cards.pierce >= 2 ? 3 : w.cards.pierce >= 1 ? 1 : 0;
    w.balls.push({ x: x, y: y, vx: ax * C.ballSpeed, vy: ay * C.ballSpeed, r: C.ballRadius, dmg: damage(w),
      pierce: p, canSplit: w.cards.split > 0, color: color, life: C.ballLife, last: null, owner: owner, trail: [] });
  }

  function shoot(w, x, color, owner) {
    var m = muzzle(w, x), ax = w.player.ax, ay = w.player.ay;
    if (w.cards.multi >= 2) {
      var a = Math.atan2(ay, ax);
      fireBall(w, m.x, m.y, Math.cos(a - 4 * DEG), Math.sin(a - 4 * DEG), color, owner);
      fireBall(w, m.x, m.y, Math.cos(a + 4 * DEG), Math.sin(a + 4 * DEG), color, owner);
    } else fireBall(w, m.x, m.y, ax, ay, color, owner);
  }

  function updateShooting(w, dt) {
    var pl = w.player, rm = rateMul(w), mag = magazine(w);
    if (pl.reloadT > 0) {
      pl.reloadT -= dt;
      if (pl.reloadT <= 0) pl.ammo = mag;
    } else {
      pl.fireT -= dt;
      if (pl.fireT <= 0 && pl.ammo > 0) {
        shoot(w, pl.x, C.buggiBallColor, -1);
        pl.ammo--; pl.fireT = C.fireInterval * rm; pl.recoil = 1;
        if (pl.ammo <= 0) pl.reloadT = C.reloadTime * rm;
      }
    }
    var fmag = C.friendMagazine + w.cards.multi;
    for (var i = 0; i < w.friends.length; i++) {
      var f = w.friends[i];
      if (f.reloadT > 0) { f.reloadT -= dt; if (f.reloadT <= 0) f.ammo = fmag; continue; }
      f.fireT -= dt;
      if (f.fireT <= 0 && f.ammo > 0) {
        shoot(w, f.x, f.color, i);
        f.ammo--; f.fireT = C.fireInterval * rm; f.recoil = 1;
        if (f.ammo <= 0) f.reloadT = C.friendReloadTime * rm;
      }
    }
  }

  /* ───────── 공 물리 (서브스텝, 반사, 최소 각도) ───────── */
  function fixAngle(b) {
    var sp = C.ballSpeed;
    var minVy = Math.sin(C.minBallAngleDeg * DEG) * sp, minVx = Math.sin(C.minBallVxDeg * DEG) * sp;
    if (Math.abs(b.vy) < minVy) b.vy = (b.vy > 0 ? 1 : -1) * minVy;
    if (Math.abs(b.vx) < minVx) b.vx = (b.vx >= 0 ? 1 : -1) * minVx;
    var s = Math.hypot(b.vx, b.vy) || 1;
    b.vx = b.vx / s * sp; b.vy = b.vy / s * sp;
  }

  function updateBalls(w, dt) {
    var balls = w.balls, blocks = w.blocks, W = C.worldWidth;
    var spawned = [];
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      b.life -= dt;
      var dist = Math.hypot(b.vx, b.vy) * dt;
      var n = Math.max(1, Math.ceil(dist / C.maxSubstep));
      var sdt = dt / n;
      for (var s = 0; s < n && !b.gone; s++) {
        b.x += b.vx * sdt; b.y += b.vy * sdt;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); fixAngle(b); }
        else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); fixAngle(b); }
        if (b.y < w.ceilY + b.r) { b.y = w.ceilY + b.r; b.vy = Math.abs(b.vy); fixAngle(b); }
        if (b.y > w.H + b.r * 2) { b.gone = true; break; }
        for (var j = 0; j < blocks.length; j++) {
          var k = blocks[j];
          if (k.dead) continue;
          var cx = clamp(b.x, k.x, k.x + k.w), cy = clamp(b.y, k.y, k.y + k.h);
          var dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
          if (d2 >= b.r * b.r) continue;
          if (b.last === k) { if (b.pierceHold) continue; }
          var nx, ny;
          if (d2 > 1e-6) { var d = Math.sqrt(d2); nx = dx / d; ny = dy / d; }
          else { // 중심이 블록 안: 가장 얕은 축으로 밀어냄
            var l = b.x - k.x, r = k.x + k.w - b.x, t = b.y - k.y, bt = k.y + k.h - b.y, mn = Math.min(l, r, t, bt);
            nx = mn === l ? -1 : mn === r ? 1 : 0; ny = mn === t ? -1 : mn === bt ? 1 : 0;
            if (nx && ny) ny = 0;
            cx = nx < 0 ? k.x : nx > 0 ? k.x + k.w : b.x; cy = ny < 0 ? k.y : ny > 0 ? k.y + k.h : b.y;
          }
          var wasLast = b.last === k;
          b.last = k;
          if (b.pierce > 0 && k.kind !== 'boss' && !wasLast) {
            // 관통: 튕기지 않고 지나감 (같은 블록은 다시 안 맞음)
            b.pierce--; b.pierceHold = true;
            hitBlock(w, k, b.dmg, cx, cy);
          } else {
            b.pierceHold = false;
            b.x = cx + nx * (b.r + 0.01); b.y = cy + ny * (b.r + 0.01);
            var vn = b.vx * nx + b.vy * ny;
            if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
            fixAngle(b);
            if (!wasLast || vn < 0) hitBlock(w, k, b.dmg, cx, cy);
          }
          // 분열
          if (b.canSplit) {
            b.canSplit = false;
            var cnt = w.cards.split >= 2 ? 2 : (Math.random() < C.splitChance ? 1 : 0);
            var base = Math.atan2(b.vy, b.vx);
            for (var q = 0; q < cnt; q++) {
              var a = base + (q === 0 ? 0.45 : -0.45);
              spawned.push({ x: b.x, y: b.y, vx: Math.cos(a) * C.ballSpeed, vy: Math.sin(a) * C.ballSpeed, r: b.r * 0.8,
                dmg: Math.max(1, Math.ceil(b.dmg * 0.6)), pierce: 0, canSplit: false, color: b.color, life: C.ballLife, last: k, owner: b.owner, trail: [] });
            }
          }
          break; // 서브스텝당 한 번만 처리
        }
        if (b.last && b.pierceHold) { // 관통 중인 블록을 벗어나면 해제
          var L = b.last;
          if (L.dead || b.x + b.r < L.x || b.x - b.r > L.x + L.w || b.y + b.r < L.y || b.y - b.r > L.y + L.h) { b.pierceHold = false; b.last = null; }
        }
      }
      if (b.life <= 0) b.gone = true;
    }
    for (var z = 0; z < spawned.length && balls.length < C.maxBalls; z++) { fixAngle(spawned[z]); balls.push(spawned[z]); }
    var keep = 0;
    for (var m = 0; m < balls.length; m++) if (!balls[m].gone) balls[keep++] = balls[m];
    balls.length = keep;
  }

  function updateExplosions(w) {
    var guard = 0;
    while (w.explosions.length && guard++ < 60) {
      var e = w.explosions.shift();
      var evo = w.cards.explode >= 2;
      var rad = (evo ? C.explodeRadiusEvo : C.explodeRadius) * w.cell;
      var dmg = damage(w) * (evo ? 2 : 1);
      fx.sparks(e.x, e.y, '#ff9f1c', 8);
      for (var i = 0; i < w.blocks.length; i++) {
        var k = w.blocks[i];
        if (k.dead || k === e.src || k.kind === 'bubble') continue;
        var cx = clamp(e.x, k.x, k.x + k.w), cy = clamp(e.y, k.y, k.y + k.h);
        if (Math.hypot(e.x - cx, e.y - cy) <= rad) hitBlock(w, k, dmg, k.x + k.w / 2, k.y + k.h / 2, true);
      }
    }
    w.explosions.length = 0;
  }

  /* ───────── 스쿼드 ───────── */
  var SLOT = [1, -1, 2, -2];
  function updateSquad(w, dt) {
    var pl = w.player, W = C.worldWidth;
    pl.recoil = Math.max(0, pl.recoil - dt * 10);
    var vx = (pl.x - pl.lastX) / Math.max(dt, 1e-4);
    pl.tilt += (clamp(vx / 900, -0.22, 0.22) - pl.tilt) * Math.min(1, dt * 12);
    pl.lastX = pl.x;
    for (var i = 0; i < w.friends.length; i++) {
      var f = w.friends[i];
      var tx = clamp(pl.x + SLOT[i] * C.squadSpacing, 16, W - 16);
      var px = f.x;
      f.x += (tx - f.x) * Math.min(1, dt * 10);
      f.tilt += (clamp((f.x - px) / Math.max(dt, 1e-4) / 900, -0.22, 0.22) - f.tilt) * Math.min(1, dt * 12);
      f.recoil = Math.max(0, f.recoil - dt * 10);
      f.join = Math.max(0, f.join - dt);
    }
    // 구출 연출: 위로 톡 튀고 한 바퀴 돌며 자리로 날아옴
    for (var r = w.rescues.length - 1; r >= 0; r--) {
      var q = w.rescues[r];
      q.t += dt;
      var k = Math.min(1, q.t / q.dur);
      var slot = w.friends.length;
      var tx2 = clamp(pl.x + SLOT[Math.min(slot, 3)] * C.squadSpacing, 16, W - 16);
      var e = k * k * (3 - 2 * k);
      q.x = q.sx + (tx2 - q.sx) * e;
      q.y = q.sy + (w.feetY - q.sy) * e - Math.sin(k * Math.PI) * 90;
      q.rot = k * Math.PI * 2;
      if (k >= 1) {
        w.rescues.splice(r, 1);
        if (w.friends.length < C.maxFriends) {
          var idx = w.friends.length;
          w.friends.push({ kind: q.kind, x: tx2, color: C.friendColors[idx % C.friendColors.length], ammo: 0, fireT: 0,
            reloadT: 0.2 + idx * 0.27, recoil: 0, tilt: 0, join: 0.6 });
          fx.confetti(tx2, w.feetY - 30, 14);
          fx.popup(tx2, w.feetY - 64, '합류!', P.accent, 16);
          G.audio.pick(false);
        }
      }
    }
  }

  /* ───────── 구슬 ───────── */
  function updateOrbs(w, dt) {
    var tx = w.player.x, ty = w.feetY - C.buggiHeight * 0.5;
    var orbs = w.orbs, keep = 0;
    for (var i = 0; i < orbs.length; i++) {
      var o = orbs[i];
      o.age += dt;
      if (o.age < C.orbHomeDelay) { o.vx *= 0.92; o.vy *= 0.92; }
      else {
        var dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy) || 1;
        if (d < C.orbCollectDist) { collect(w, o.type, o.val, o.x, o.y); continue; }
        o.vx += dx / d * C.orbAccel * dt; o.vy += dy / d * C.orbAccel * dt;
        var sp = Math.hypot(o.vx, o.vy);
        if (sp > C.orbMaxSpeed) { o.vx *= C.orbMaxSpeed / sp; o.vy *= C.orbMaxSpeed / sp; }
        // 빙빙 돌지 않게: 지나치면 바로 모음
        if (o.age > 1.6) { collect(w, o.type, o.val, o.x, o.y); continue; }
      }
      o.x += o.vx * dt; o.y += o.vy * dt;
      orbs[keep++] = o;
    }
    orbs.length = keep;
  }

  /* ───────── 한 스텝 ───────── */
  function step(w, dt, H) {
    if (H && H !== w.H) { w.H = H; layout(w); }
    w.t += dt;
    if (w.comboT > 0) { w.comboT -= dt; if (w.comboT <= 0) w.combo = 0; }
    if (w.coinSoundT > 0) w.coinSoundT -= dt;
    if (w.bossWarnT > 0) w.bossWarnT -= dt;

    // 하강
    var lowest = -1e9;
    for (var i = 0; i < w.blocks.length; i++) { var k = w.blocks[i]; if (!k.dead && k.kind !== 'bubble') lowest = Math.max(lowest, k.y + k.h); }
    var target = w.bossSpawned ? C.bossFallSpeed : C.fallSpeedStart + C.fallSpeedPerMin * w.t / 60;
    if (lowest < w.ceilY + (w.H - w.ceilY) * C.catchupLine) target *= C.fallCatchup;
    w.fallSpeed += (target - w.fallSpeed) * Math.min(1, dt * 2);
    var dy = w.fallSpeed * dt;
    for (var j = 0; j < w.blocks.length; j++) {
      var b = w.blocks[j];
      b.y += dy;
      if (b.flash > -1) b.flash -= dt;
      if (b.squash > 0) b.squash -= dt;
      if (b.popT > 0) b.popT -= dt;
      b.wob += dt * 3;
    }
    w.topRowY += dy;
    if (!w.bossSpawned && w.t >= C.bossAt) spawnBoss(w);
    fillRows(w);

    updateShooting(w, dt);
    updateBalls(w, dt);
    updateExplosions(w);
    updateSquad(w, dt);
    updateOrbs(w, dt);

    // 정리 + 위험/게임오버 판정
    var keep = 0, warn = false;
    for (var m = 0; m < w.blocks.length; m++) {
      var q = w.blocks[m];
      if (q.dead) continue;
      var bottom = q.y + q.h;
      if (q.kind === 'bubble') {
        if (bottom >= w.dangerY) { q.dead = true; popBubble(w, q, false); continue; }
      } else {
        if (bottom >= w.dangerY) w.over = true;
        if (bottom >= w.dangerY - C.warnDistance) warn = true;
      }
      w.blocks[keep++] = q;
    }
    w.blocks.length = keep;
    w.warn = warn;
    if (warn) { w.warnBeepT -= dt; if (w.warnBeepT <= 0) { G.audio.warn(); w.warnBeepT = 0.6; } }
    else w.warnBeepT = 0;
  }

  /* ───────── 카드 ───────── */
  function rollCards(w) {
    var pool = [];
    for (var i = 0; i < CARD_IDS.length; i++) if (w.cards[CARD_IDS[i]] < 2) pool.push(CARD_IDS[i]);
    for (var j = pool.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var t = pool[j]; pool[j] = pool[k]; pool[k] = t; }
    var out = [];
    for (var n = 0; n < pool.length && out.length < 3; n++) {
      var id = pool[n], lv = w.cards[id], d = CARDS[id];
      out.push({ id: id, icon: d.icon, name: d.names[lv], desc: d.descs[lv], evolve: lv === 1 });
    }
    while (out.length < 3) out.push(COIN_CARD);
    return out;
  }

  function applyCard(w, card) {
    if (card.id === 'coins') { w.coinsRun += 15; return false; }
    w.cards[card.id] = Math.min(2, w.cards[card.id] + 1);
    if (card.id === 'multi') { w.player.ammo = Math.max(w.player.ammo, magazine(w)); }
    return card.evolve;
  }

  G.world = {
    newWorld: newWorld, step: step, setAimToward: setAimToward, muzzle: muzzle,
    rollCards: rollCards, applyCard: applyCard, tierColor: tierColor,
    magazine: magazine, damage: damage, CARDS: CARDS
  };
})();

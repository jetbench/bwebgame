/* 게임 규칙: 공 연사·반사(서브스텝, 칸별 충돌), 조준, 스쿼드, 구슬, 카드(진화·합성), 한 스텝.
 * 블록 벽·폭발·보스·점수는 blocks.js (v0.2 분리). */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;
  var fx = G.fx;
  var B = G.blocks;
  var DEG = Math.PI / 180;

  /* ───────── 카드 ───────── */
  // look: 공 모양 비트 (render 가 공 실물 미리보기·공 그리기에 같이 씀)
  var LOOK = { twin: 1, drill: 2, split: 4, bomb: 8, steel: 16, drillbomb: 32, steelsplit: 64 };
  var CARDS = {
    multi: { names: ['공 +1', '쌍둥이 공'], descs: ['탄창 +1발', '2발씩 발사'], evoLook: LOOK.twin },
    pierce: { names: ['관통', '드릴 공'], descs: ['블록 1개 뚫기', '3개까지 뚫기'], evoLook: LOOK.drill },
    split: { names: ['분열', '세포 분열'], descs: ['35% 두 갈래', '항상 세 갈래'], evoLook: LOOK.split },
    explode: { names: ['폭발', '대폭발'], descs: ['깨지면 펑', '펑 범위·피해×2'], evoLook: LOOK.bomb },
    damage: { names: ['공격력 +1', '강철 공'], descs: ['피해 +1', '피해 +2 더'], evoLook: LOOK.steel },
    rate: { names: ['연사 속도', '기관총'], descs: ['연사 25% 빨리', '연사 45% 빨리'], evoLook: 0 }
  };
  var CARD_IDS = Object.keys(CARDS);
  // 합성: 진화(2단계) 카드 두 개를 합친다. 레시피는 재료 카드에 미리 보여 준다.
  var FUSIONS = {
    drillbomb: { name: '드릴폭탄', desc: '뚫을 때마다 펑', needs: ['pierce', 'explode'], look: LOOK.drill | LOOK.bomb | LOOK.drillbomb },
    steelsplit: { name: '강철 분열', desc: '갈래도 풀피해', needs: ['damage', 'split'], look: LOOK.steel | LOOK.split | LOOK.steelsplit }
  };
  var FUSION_IDS = Object.keys(FUSIONS);
  var COIN_CARD = { id: 'coins', type: 'coins', name: '코인 주머니', desc: '코인 +15', evolve: false, lv: 0, look: 0 };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /** opts: { stage, practice, item, rerolls, cheer, revenge, lift } (v0.3) */
  function newWorld(H, perm, opts) {
    opts = opts || {};
    var cell = C.worldWidth / C.cols;
    var stage = Math.max(1, opts.stage || 1), cheer = !!opts.cheer;
    var w = {
      t: 0, H: H,
      cell: cell, bs: cell - C.blockGap,
      blocks: [], balls: [], orbs: [], rescues: [], explosions: [], grid: null,
      rowCounts: {}, nextRowId: 1, topRowY: 0,
      fallSpeed: C.stageFallBase + stage,
      stage: stage, cheer: cheer, cheerMul: cheer ? C.cheerHpMul : 1, cheerDmg: cheer ? C.cheerDamageMul : 1,
      hpMul: Math.pow(C.stageHpGrowth, stage - 1) * (cheer ? C.cheerHpMul : 1),
      hp: C.heartsStart, maxHp: C.heartsStart, invulnT: 0, hurtT: 0, practice: !!opts.practice, bubbleShield: false,
      ebullets: [], knocked: [], slam: null, lastHitBy: null, overBy: null, lift: opts.lift || 0,
      energy: 0, energyIdx: 0, energyNeed: C.energyNeeds[0], pendingEnergy: 0, energyPicks: 0, spearPicks: 0, shieldPicks: 0, fireMul: 1,
      spawnOn: true, waveB: false, phase: 'A', mid: null, midDone: false, midWarned: false, midResult: null, midSpawnAt: -1, midIntroT: 0,
      rerolls: opts.rerolls || 0, magnet: false, item: opts.item || null, kills: 0, seenPud: false,
      stats: { hits: 0, blocked: 0, friendHits: 0, friendBack: 0, shots: 0, cancelled: 0, minTele: 99, maxBulletSpeed: 0, offscreen: 0,
        midAt: -1, midFirstHit: -1, midKilled: false, midEscaped: false, lineHits: 0 },
      perm: perm,
      player: { x: C.worldWidth / 2, ax: 0.26, ay: -0.966, ammo: 0, fireT: 0, reloadT: 0, recoil: 0, tilt: 0, lastX: C.worldWidth / 2 },
      friends: [],
      xp: 0, level: 0, need: 0, pendingLevels: 0, firstLevelAt: -1,
      cards: { multi: 0, pierce: 0, split: 0, explode: 0, damage: 0, rate: 0, drillbomb: 0, steelsplit: 0 },
      evolutions: 0, fusions: 0,
      combo: 0, comboT: 0, maxCombo: 0,
      destroyed: 0, coinsRun: 0, rowsCleared: 0, rescued: 0,
      score: 0, scoreParts: { destroy: 0, clear: 0, time: 0 },
      nextBubbleAt: C.bubbleFirstAt, bubbleCount: 0,
      seenHard: false, seenBomb: false, bombsPopped: 0, chains: 0, curBlast: null, maxBlastQueue: 0,
      jackpots: 0, jackpotPopT: 0, ballsBlocked: 0,
      dmgBuckets: new Array(C.dpsWindow).fill(0), dmgHead: 0, dmgNow: 0, dmgClock: 0,
      bossSpawned: false, boss: null, bossWarnT: 0, bossIntroT: 0, bossFirstHitAt: -1, bossKilledAt: -1,
      winning: false, clearT: 0,
      warn: false, warnBeepT: 0,
      over: false, cleared: false,
      coinSoundT: 0, coinPopup: null, coinPopupSum: 0
    };
    w.need = xpNeed(0);
    // 시작 선물 (실패 보상 1판)
    var it = opts.item;
    if (it === 'heart') { w.maxHp = w.hp = C.heartsStart + 1; }
    else if (it === 'magnet') w.magnet = true;
    else if (it && it.indexOf('skill:') === 0 && CARDS[it.slice(6)]) w.cards[it.slice(6)] = 1;
    w.player.ammo = magazine(w);
    layout(w);
    if (opts.revenge) { // 복수대: 지난 판에 구한 친구가 처음부터 합류
      w.friends.push({ kind: opts.revenge, x: w.player.x + C.squadSpacing, color: C.friendColors[0], ammo: 0, fireT: 0, reloadT: 0.4, recoil: 0, tilt: 0, join: 0.6 });
    }
    // 미리 깔린 줄 (아래 줄일수록 약함 → 3초 안에 파괴감). 둘째 줄에 폭발 블록 하나 → 첫 연쇄를 일찍 맛봄
    var y0 = C.hudHeight + H * C.startRowTop - cell * 0.5;
    for (var i = 0; i < C.startRows; i++) {
      var hp = C.firstRowsHp[C.startRows - 1 - i] || 2;
      B.spawnRow(w, y0 + i * cell, hp, i === 1 ? ['bomb'] : null);
    }
    w.topRowY = y0;
    B.fillRows(w);
    return w;
  }

  function layout(w) {
    w.ceilY = C.hudHeight;
    w.dangerY = w.H - C.dangerFromBottom - (w.lift ? C.touchDangerLift : 0);
    w.feetY = w.H - C.buggiFeetFromBottom - (w.lift || 0); // 터치: 엄지에 가리지 않게 위로
  }

  function setLift(w, lift) { w.lift = lift; layout(w); }
  function xpNeed(lv) { return Math.round(C.xpNeedBase + C.xpNeedLin * lv + C.xpNeedQuad * lv * lv); }
  function magazine(w) { return C.baseMagazine + w.perm.magazine + (w.cards.multi >= 1 ? 1 : 0) + (w.cards.multi >= 2 ? 1 : 0); }
  function damage(w) { return (1 + w.perm.damage + (w.cards.damage >= 1 ? 1 : 0) + (w.cards.damage >= 2 ? 2 : 0)) * w.fireMul; }
  function rateMul(w) { return w.cards.rate >= 2 ? 0.55 : w.cards.rate >= 1 ? 0.75 : 1; }
  function ballLook(w) {
    var c = w.cards, k = 0;
    if (c.multi >= 2) k |= LOOK.twin;
    if (c.pierce >= 2) k |= LOOK.drill;
    if (c.split >= 2) k |= LOOK.split;
    if (c.explode >= 2) k |= LOOK.bomb;
    if (c.damage >= 2) k |= LOOK.steel;
    if (c.drillbomb) k |= LOOK.drillbomb;
    if (c.steelsplit) k |= LOOK.steelsplit;
    return k;
  }

  /* ───────── 조준 / 사격 ───────── */
  function muzzle(w, x) { return { x: x, y: w.feetY - C.buggiHeight * 0.62 }; }

  /** 손가락이 총구보다 충분히 위: 그쪽으로 조준. 아니면 false (엄지 영역은 steerAim 이 처리) */
  function setAimToward(w, tx, ty) {
    var m = muzzle(w, w.player.x);
    var dx = tx - m.x, dy = ty - m.y;
    if (dy > C.aimLowZone) return false;
    var a = Math.atan2(-dy, dx);         // 0 = 오른쪽, π/2 = 위
    setAimAngle(w, a);
    return true;
  }
  function setAimAngle(w, a) {
    a = clamp(a, C.minAimDeg * DEG, Math.PI - C.minAimDeg * DEG);
    w.player.ax = Math.cos(a); w.player.ay = -Math.sin(a);
  }
  /** 엄지 영역(버기 근처/아래) 드래그: 좌우로 민 만큼 조준이 그쪽으로 돈다 (예전엔 고정돼 버림) */
  function steerAim(w, dx) {
    var a = Math.atan2(-w.player.ay, w.player.ax);
    setAimAngle(w, a - dx * C.aimSteerDegPerUnit * DEG);
  }

  function fireBall(w, x, y, ax, ay, color, owner, look) {
    if (w.balls.length >= C.maxBalls) { w.ballsBlocked++; return null; }
    var p = w.cards.drillbomb ? 4 : w.cards.pierce >= 2 ? 3 : w.cards.pierce >= 1 ? 1 : 0;
    var b = { x: x, y: y, vx: ax * C.ballSpeed, vy: ay * C.ballSpeed, r: C.ballRadius, dmg: damage(w),
      pierce: p, canSplit: w.cards.split > 0, color: color, life: C.ballLife, last: null, owner: owner,
      look: look, twin: null, ceil: 0, ceilAge: -1, spin: Math.random() * 6.28, gone: false };
    w.balls.push(b);
    return b;
  }

  /** 쏜 공 수를 돌려준다. 0 이면 탄을 쓰지 않는다 (공 120개 상한) */
  function shoot(w, x, color, owner) {
    var m = muzzle(w, x), ax = w.player.ax, ay = w.player.ay, look = ballLook(w);
    if (w.cards.multi >= 2) {
      if (w.balls.length + 2 > C.maxBalls) { w.ballsBlocked++; return 0; }
      var a = Math.atan2(ay, ax);
      var b1 = fireBall(w, m.x, m.y, Math.cos(a - 4 * DEG), Math.sin(a - 4 * DEG), color, owner, look);
      var b2 = fireBall(w, m.x, m.y, Math.cos(a + 4 * DEG), Math.sin(a + 4 * DEG), color, owner, look);
      b1.twin = b2; b2.twin = b1;
      return 2;
    }
    return fireBall(w, m.x, m.y, ax, ay, color, owner, look) ? 1 : 0;
  }

  function updateShooting(w, dt) {
    var pl = w.player, rm = rateMul(w), mag = magazine(w);
    if (pl.reloadT > 0) {
      pl.reloadT -= dt;
      if (pl.reloadT <= 0) pl.ammo = mag;
    } else {
      pl.fireT -= dt;
      if (pl.fireT <= 0 && pl.ammo > 0) {
        if (shoot(w, pl.x, C.buggiBallColor, -1)) {
          pl.ammo--; pl.fireT = C.fireInterval * rm; pl.recoil = 1;
          if (pl.ammo <= 0) pl.reloadT = C.reloadTime * rm;
        } else pl.fireT = C.fireInterval * rm; // 상한: 탄은 그대로, 잠시 뒤 다시 시도
      }
    }
    var fmag = C.friendMagazine + w.cards.multi;
    for (var i = 0; i < w.friends.length; i++) {
      var f = w.friends[i];
      if (f.reloadT > 0) { f.reloadT -= dt; if (f.reloadT <= 0) f.ammo = fmag; continue; }
      f.fireT -= dt;
      if (f.fireT <= 0 && f.ammo > 0) {
        if (shoot(w, f.x, f.color, i)) {
          f.ammo--; f.fireT = C.fireInterval * rm; f.recoil = 1;
          if (f.ammo <= 0) f.reloadT = C.friendReloadTime * rm;
        } else f.fireT = C.fireInterval * rm;
      }
    }
  }

  /* ───────── 공 물리 (서브스텝, 반사, 최소 각도, 칸별 충돌) ───────── */
  function fixAngle(b) {
    var sp = C.ballSpeed;
    var minVy = Math.sin(C.minBallAngleDeg * DEG) * sp, minVx = Math.sin(C.minBallVxDeg * DEG) * sp;
    if (Math.abs(b.vy) < minVy) b.vy = (b.vy > 0 ? 1 : -1) * minVy;
    if (Math.abs(b.vx) < minVx) b.vx = (b.vx >= 0 ? 1 : -1) * minVx;
    var s = Math.hypot(b.vx, b.vy) || 1;
    b.vx = b.vx / s * sp; b.vy = b.vy / s * sp;
  }

  function jackpot(w, b) {
    b.gone = true;
    w.jackpots++;
    fx.sparks(b.x, b.y, P.coin, 10);
    fx.sparks(b.x, b.y, '#ffffff', 4);
    if (w.jackpotPopT <= 0) { fx.popup(b.x, b.y + 14, '잭팟!', '#b88a00', 13); w.jackpotPopT = 0.4; G.audio.jackpot(); }
    B.spawnOrbs(w, b.x, b.y + 6, 'coin', 1, 1);
  }

  function faceOf(nx, ny) { return Math.abs(nx) >= Math.abs(ny) ? (nx < 0 ? 'left' : 'right') : (ny < 0 ? 'top' : 'bottom'); }

  function updateBalls(w, dt) {
    var balls = w.balls, W = C.worldWidth, grid = w.grid, cell = w.cell, cols = C.cols;
    var spawned = [];
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      b.life -= dt;
      b.spin += dt * 14;
      if (b.ceilAge >= 0) { b.ceilAge += dt; if (b.ceilAge > C.ceilLifeAfterFirst) { jackpot(w, b); continue; } }
      var dist = Math.hypot(b.vx, b.vy) * dt;
      var n = Math.max(1, Math.ceil(dist / C.maxSubstep));
      var sdt = dt / n;
      for (var s = 0; s < n && !b.gone; s++) {
        b.x += b.vx * sdt; b.y += b.vy * sdt;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); fixAngle(b); }
        else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); fixAngle(b); }
        if (b.y < w.ceilY + b.r) {
          b.y = w.ceilY + b.r; b.vy = Math.abs(b.vy); fixAngle(b);
          b.ceil++;
          if (b.ceilAge < 0) b.ceilAge = 0;
          if (b.ceil > C.maxCeilBounces) { jackpot(w, b); break; }
        }
        if (b.y > w.H + b.r * 2) { b.gone = true; break; }
        var c0 = Math.max(0, Math.floor((b.x - b.r) / cell)), c1 = Math.min(cols - 1, Math.floor((b.x + b.r) / cell));
        var hitK = null, cx = 0, cy = 0, nx = 0, ny = 0, d2 = 0;
        for (var col = c0; col <= c1 && !hitK; col++) {
          var list = grid[col];
          for (var j = 0; j < list.length; j++) {
            var k = list[j];
            if (k.dead) continue;
            cx = clamp(b.x, k.x, k.x + k.w); cy = clamp(b.y, k.y, k.y + k.h);
            var dx = b.x - cx, dy = b.y - cy;
            d2 = dx * dx + dy * dy;
            if (d2 >= b.r * b.r) continue;
            if (b.last === k && b.pierceHold) continue;
            if (d2 > 1e-6) { var d = Math.sqrt(d2); nx = dx / d; ny = dy / d; }
            else { // 중심이 블록 안: 가장 얕은 축으로 밀어냄
              var l = b.x - k.x, r = k.x + k.w - b.x, t = b.y - k.y, bt = k.y + k.h - b.y, mn = Math.min(l, r, t, bt);
              nx = mn === l ? -1 : mn === r ? 1 : 0; ny = mn === t ? -1 : mn === bt ? 1 : 0;
              if (nx && ny) ny = 0;
              cx = nx < 0 ? k.x : nx > 0 ? k.x + k.w : b.x; cy = ny < 0 ? k.y : ny > 0 ? k.y + k.h : b.y;
            }
            hitK = k;
            break;
          }
        }
        if (!hitK && w.mid && G.stage.ballHit(w, b)) { fixAngle(b); continue; }
        if (hitK) {
          k = hitK;
          var wasLast = b.last === k;
          b.last = k;
          var face = k.kind === 'boss' ? faceOf(nx, ny) : null;
          if (k.kind === 'boss' && w.bossFirstHitAt < 0) w.bossFirstHitAt = w.t;
          if (b.pierce > 0 && k.kind !== 'boss' && !wasLast) {
            // 관통: 튕기지 않고 지나감 (같은 블록은 다시 안 맞음)
            b.pierce--; b.pierceHold = true;
            B.hitBlock(w, k, b.dmg, cx, cy, 'ball');
            if (w.cards.drillbomb) w.explosions.push({ kind: 'drill', x: cx, y: cy, src: k, depth: 0, kills: 0 });
          } else {
            b.pierceHold = false;
            b.x = cx + nx * (b.r + 0.01); b.y = cy + ny * (b.r + 0.01);
            var vn = b.vx * nx + b.vy * ny;
            if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
            fixAngle(b);
            if (!wasLast || vn < 0) B.hitBlock(w, k, b.dmg, cx, cy, 'ball', face);
          }
          // 분열
          if (b.canSplit) {
            b.canSplit = false;
            var ss = w.cards.steelsplit;
            var cnt = ss ? 3 : w.cards.split >= 2 ? 2 : (Math.random() < C.splitChance ? 1 : 0);
            var base = Math.atan2(b.vy, b.vx);
            for (var q = 0; q < cnt; q++) {
              var a = base + (q === 0 ? 0.45 : q === 1 ? -0.45 : 0.9);
              spawned.push({ x: b.x, y: b.y, vx: Math.cos(a) * C.ballSpeed, vy: Math.sin(a) * C.ballSpeed, r: b.r * (ss ? 0.9 : 0.8),
                dmg: ss ? b.dmg : Math.max(1, Math.ceil(b.dmg * 0.6)), pierce: 0, canSplit: false, color: b.color, life: C.ballLife,
                last: k, owner: b.owner, look: b.look & ~LOOK.twin, twin: null, ceil: b.ceil, ceilAge: b.ceilAge, spin: 0, gone: false });
            }
          }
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
        if (d < (w.magnet ? C.magnetDist : C.orbCollectDist)) { B.collect(w, o.type, o.val); continue; }
        o.vx += dx / d * C.orbAccel * dt; o.vy += dy / d * C.orbAccel * dt;
        var sp = Math.hypot(o.vx, o.vy);
        if (sp > C.orbMaxSpeed) { o.vx *= C.orbMaxSpeed / sp; o.vy *= C.orbMaxSpeed / sp; }
        // 빙빙 돌지 않게: 지나치면 바로 모음
        if (o.age > (w.magnet ? 0.5 : 1.6)) { B.collect(w, o.type, o.val); continue; }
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
    if (w.jackpotPopT > 0) w.jackpotPopT -= dt;
    if (w.bossWarnT > 0) w.bossWarnT -= dt;
    if (w.bossIntroT > 0) w.bossIntroT -= dt;
    B.tickDps(w, dt);
    G.stage.update(w, dt);

    // 하강
    var lowest = -1e9;
    for (var i = 0; i < w.blocks.length; i++) { var k = w.blocks[i]; if (!k.dead && k.kind !== 'bubble') lowest = Math.max(lowest, k.y + k.h); }
    var target = w.bossSpawned ? C.bossFallSpeed : C.stageFallBase + w.stage + C.fallSpeedPerMin * w.t / 60;
    if (w.mid) target *= 0.5; // 중간보스전: 벽은 천천히
    if (w.winning || w.bossIntroT > 0) target = 0;  // 보스 등장 연출 중·격파 뒤에는 벽이 멈춘다
    else if (!w.bossSpawned && lowest < w.ceilY + (w.H - w.ceilY) * C.catchupLine) target *= C.fallCatchup; // 보스전엔 빨리 내려오기 없음
    w.fallSpeed += (target - w.fallSpeed) * Math.min(1, dt * 2);
    var dy = w.fallSpeed * dt;
    for (var j = 0; j < w.blocks.length; j++) {
      var b = w.blocks[j];
      b.y += dy;
      if (b.numT > 0) b.numT -= dt;
      if (b.flash > -1) b.flash -= dt;
      if (b.squash > 0) b.squash -= dt;
      if (b.popT > 0) b.popT -= dt;
      b.wob += dt * 3;
    }
    w.topRowY += dy;
    if (!w.bossSpawned && w.t >= C.bossAt) B.spawnBoss(w);
    B.fillRows(w);
    B.updateBoss(w, dt);

    B.buildGrid(w);
    updateShooting(w, dt);
    updateBalls(w, dt);
    B.updateExplosions(w);
    G.combat.step(w, dt);
    updateSquad(w, dt);
    updateOrbs(w, dt);

    // 정리 + 위험선 판정
    var keep = 0, warn = false;
    w.lineHitThisStep = false;
    for (var m = 0; m < w.blocks.length; m++) {
      var q = w.blocks[m];
      if (q.dead) continue;
      var bottom = q.y + q.h;
      if (q.kind === 'bubble') {
        if (bottom >= w.dangerY) { q.dead = true; B.popBubble(w, q, false); continue; }
      } else if (!w.winning) {
        if (bottom >= w.dangerY) {
          if (q.kind === 'boss') { w.over = true; w.overBy = 'line:boss'; w.hp = 0; }
          else { // 위험선에 닿은 몬스터: 하트 2칸, 그 몬스터는 사라짐 (즉사 없음)
            q.dead = true;
            B.rowDec(w, q, q.x + q.w / 2, q.y + q.h / 2, true);
            fx.debris(q.x + q.w / 2, q.y + q.h / 2, C.monsterColors[q.kind] || C.hardColor, q.w);
            fx.popup(q.x + q.w / 2, q.y, '쿵!', P.warn, 16);
            w.stats.lineHits++;
            w.invulnT = 0; // 줄 피해는 무적과 상관없이 들어온다 (같은 줄 여러 마리는 아래에서 한 번만)
            if (!w.lineHitThisStep) G.combat.hurt(w, C.lineDamage, 'line:' + q.kind);
            w.lineHitThisStep = true;
            continue;
          }
        }
        if (bottom >= w.dangerY - C.warnDistance) warn = true;
      }
      w.blocks[keep++] = q;
    }
    w.blocks.length = keep;
    w.warn = warn;
    if (warn) { w.warnBeepT -= dt; if (w.warnBeepT <= 0) { G.audio.warn(); w.warnBeepT = 0.6; } }
    else w.warnBeepT = 0;
    if (w.winning) { w.clearT -= dt; if (w.clearT <= 0) w.cleared = true; }
  }

  /* ───────── 카드 ───────── */
  function fusionReady(w, id) {
    var f = FUSIONS[id];
    return !w.cards[id] && w.cards[f.needs[0]] >= 2 && w.cards[f.needs[1]] >= 2;
  }
  /** 이 카드가 재료인 합성 레시피 (카드에 미리 보여 줌) */
  function recipeFor(w, id) {
    for (var i = 0; i < FUSION_IDS.length; i++) {
      var f = FUSIONS[FUSION_IDS[i]];
      if (w.cards[FUSION_IDS[i]]) continue;
      var at = f.needs.indexOf(id);
      if (at >= 0) return { fusion: FUSION_IDS[i], name: f.name, other: f.needs[1 - at], look: f.look };
    }
    return null;
  }
  function makeCard(w, id) {
    var d = CARDS[id], lv = w.cards[id];
    return { id: id, type: lv === 1 ? 'evolve' : 'card', name: d.names[lv], desc: d.descs[lv], evolve: lv === 1, lv: lv,
      look: lv === 1 ? (ballLook(w) | d.evoLook) : ballLook(w), recipe: recipeFor(w, id) };
  }

  function rollCards(w) {
    var out = [];
    // 합성 가능하면 맨 앞에 반드시 보여 준다
    for (var f = 0; f < FUSION_IDS.length && out.length < 1; f++) {
      var fid = FUSION_IDS[f];
      if (fusionReady(w, fid)) {
        var fd = FUSIONS[fid];
        out.push({ id: fid, type: 'fusion', name: fd.name, desc: fd.desc, evolve: true, lv: 0, look: ballLook(w) | fd.look,
          needs: fd.needs, recipe: null });
      }
    }
    var pool = [], evo = [];
    for (var i = 0; i < CARD_IDS.length; i++) {
      var id = CARD_IDS[i];
      if (w.cards[id] >= 2) continue;
      (w.cards[id] === 1 ? evo : pool).push(id);
    }
    shuffle(pool); shuffle(evo);
    // 진화할 수 있는 카드가 있으면 하나는 꼭 섞는다 (평균 판에서 진화 1회 이상)
    if (evo.length && out.length < 3) out.push(makeCard(w, evo.shift()));
    var rest = pool.concat(evo); shuffle(rest);
    for (var n = 0; n < rest.length && out.length < 3; n++) out.push(makeCard(w, rest[n]));
    while (out.length < 3) out.push(COIN_CARD);
    shuffle(out);
    return out;
  }
  function shuffle(a) { for (var j = a.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var t = a[j]; a[j] = a[k]; a[k] = t; } return a; }

  /** 진화·합성이면 true */
  function applyCard(w, card) {
    if (card.id === 'coins') { w.coinsRun += 15; return false; }
    if (card.type === 'fusion') { w.cards[card.id] = 1; w.fusions++; return true; }
    w.cards[card.id] = Math.min(2, w.cards[card.id] + 1);
    if (card.id === 'multi') { w.player.ammo = Math.max(w.player.ammo, magazine(w)); }
    if (card.evolve) w.evolutions++;
    return card.evolve;
  }

  G.world = {
    newWorld: newWorld, step: step, setLift: setLift, setAimToward: setAimToward, steerAim: steerAim, muzzle: muzzle,
    rollCards: rollCards, applyCard: applyCard, tierColor: B.tierColor, xpNeed: xpNeed, rateMul: rateMul,
    magazine: magazine, damage: damage, ballLook: ballLook, CARDS: CARDS, FUSIONS: FUSIONS, LOOK: LOOK
  };
})();

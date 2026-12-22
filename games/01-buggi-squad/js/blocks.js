/* 블록: 벽 생성(몬스터 4종·상자 2종·방울), 피해/파괴, 폭발 연쇄, 최종보스, 점수, 구슬 보상, 칸(열)별 충돌 목록.
 * v0.3: 숫자 블록 → 칸에 고정된 젤리 몬스터. 몰랑이(기본)·깡통이(HP×2)·날개사탕(HP×0.5)·도화선 푸딩(사수). 상자는 약 15%. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;
  var fx = G.fx;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function baseHp(t) { var m = t / 60; return C.hpStart + C.hpPerSec * t + C.hpQuad * m * m + C.hpCubic * m * m * m; }
  var MONSTERS = { mol: 1, can: 1, wing: 1, pud: 1 };
  function isMonster(k) { return MONSTERS[k] === 1; }
  function shooterRatio(w) { return Math.min(C.shooterMax, C.shooterBase + C.shooterPerStage * (w.stage - 1)); }
  function pickMonster(w) {
    var r = Math.random(), sr = shooterRatio(w);
    if (r < sr) return 'pud';
    r = (r - sr) / (1 - sr);
    return r < C.canChance ? 'can' : r < C.canChance + C.wingChance ? 'wing' : 'mol';
  }
  function kindHp(w, kind, hp) {
    var m = kind === 'can' ? C.canHpMul : kind === 'wing' ? C.wingHpMul : kind === 'hard' ? C.hardHpMul : kind === 'bomb' ? C.bombHpMul : 1;
    return Math.max(kind === 'hard' ? 3 : 1, Math.round(hp * m));
  }

  function tierColor(hp) {
    var t = C.hpTiers, c = t[0].color;
    for (var i = 0; i < t.length; i++) if (hp >= t[i].min) c = t[i].color;
    return c;
  }

  /* ───────── 생성 ───────── */
  function addBlock(w, b) {
    w.blocks.push(b);
    w.rowCounts[b.row] = (w.rowCounts[b.row] || 0) + 1;
  }

  function mkBlock(w, col, y, hp, kind, row) {
    return { x: col * w.cell + C.blockGap / 2, y: y, w: w.bs, h: w.bs, hp: hp, maxHp: hp, kind: kind, row: row,
      col: col, span: 1, flash: -1, squash: 0, dead: false, popT: 0, wob: Math.random() * 6.28,
      numT: 0, aimT: 0, shootT: C.shootInterval * (0.5 + Math.random() * 0.6), aimX: 0, aimY: 0 };
  }

  /** startKinds: 시작 줄에 미리 넣을 종류 (예: ['bomb']) */
  function spawnRow(w, y, fixedHp, startKinds) {
    var cols = C.cols, row = w.nextRowId++;
    var dens = w.waveB ? C.waveBDensity : 1;
    var lo = Math.min(cols, Math.round(C.rowFillMin * dens)), hi = Math.min(cols, Math.round(C.rowFillMax * dens));
    var n = Math.floor(rand(lo, hi + 1));
    var slots = [];
    for (var i = 0; i < cols; i++) slots.push(i);
    for (var j = slots.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var tmp = slots[j]; slots[j] = slots[k]; slots[k] = tmp; }
    var used = slots.slice(0, n), free = slots.slice(n);
    var base = baseHp(w.t) * w.hpMul;
    // 1분 안에 상자 두 종류·사수가 반드시 보이게: 정해진 시간 뒤 첫 줄에 하나씩 강제
    var forceHard = !fixedHp && !w.seenHard && w.t >= C.firstHardAt;
    var forceBomb = !fixedHp && !w.seenBomb && w.t >= C.firstBombAt;
    var forcePud = !fixedHp && !w.seenPud && w.t >= C.firstShooterAt;
    for (var u = 0; u < used.length; u++) {
      var kind = 'mol';
      if (startKinds && startKinds[u]) kind = startKinds[u];
      else if (!fixedHp) {
        if (forceBomb && u === 0) kind = 'bomb';
        else if (forceHard && u === 1) kind = 'hard';
        else if (forcePud && u === 2) kind = 'pud';
        else { // 상자(단단함·폭발)는 약 15%, 나머지는 몬스터
          var hc = C.hardChance * Math.min(1, w.t / C.hardRampTime), r = Math.random();
          kind = r < C.bombChance ? 'bomb' : r < C.bombChance + hc ? 'hard' : pickMonster(w);
        }
      }
      var hp = fixedHp ? Math.max(1, Math.round(fixedHp * w.hpMul)) : Math.max(1, Math.round(base * (1 + C.hpJitter * (Math.random() * 2 - 1))));
      if (!fixedHp || kind !== 'mol') hp = kindHp(w, kind, hp);
      if (kind === 'hard') w.seenHard = true; else if (kind === 'bomb') w.seenBomb = true; else if (kind === 'pud') w.seenPud = true;
      addBlock(w, mkBlock(w, used[u], y, hp, kind, row));
    }
    // 구출 방울
    if (!fixedHp && w.t >= w.nextBubbleAt && free.length && squadCount(w) + bubblesAlive(w) < C.maxFriends) {
      w.nextBubbleAt = w.t + C.bubbleInterval;
      var bb = mkBlock(w, free[0], y, Math.round(C.bubbleHpBase + C.bubbleHpPerSec * w.t), 'bubble', row);
      bb.friend = (w.bubbleCount++ % 2 === 0) ? 'buka' : 'ybuggi';
      addBlock(w, bb);
    }
  }

  function fillRows(w) {
    if (w.bossSpawned || !w.spawnOn) return;
    var guard = 0;
    while (w.topRowY > w.ceilY - w.cell && guard++ < 40) {
      w.topRowY -= w.cell;
      spawnRow(w, w.topRowY);
    }
  }

  function squadCount(w) { return w.friends.length + w.rescues.length; }
  function bubblesAlive(w) {
    var n = 0;
    for (var i = 0; i < w.blocks.length; i++) if (w.blocks[i].kind === 'bubble' && !w.blocks[i].dead) n++;
    return n;
  }

  /* ───────── 칸(열)별 충돌 목록 ───────── */
  function buildGrid(w) {
    var g = w.grid;
    if (!g) { g = w.grid = []; for (var c = 0; c < C.cols; c++) g.push([]); }
    for (var i = 0; i < C.cols; i++) g[i].length = 0;
    for (var j = 0; j < w.blocks.length; j++) {
      var b = w.blocks[j];
      if (b.dead) continue;
      for (var s = 0; s < b.span; s++) { var cc = b.col + s; if (cc >= 0 && cc < C.cols) g[cc].push(b); }
    }
    return g;
  }

  /* ───────── 초당 피해 기록 (보스 HP 맞춤) ───────── */
  function trackDamage(w, dmg) { w.dmgNow += dmg; }
  function tickDps(w, dt) {
    w.dmgClock += dt;
    while (w.dmgClock >= 1) {
      w.dmgClock -= 1;
      w.dmgBuckets[w.dmgHead] = w.dmgNow;
      w.dmgHead = (w.dmgHead + 1) % w.dmgBuckets.length;
      w.dmgNow = 0;
    }
  }
  function recentDps(w) {
    var s = 0, n = 0;
    for (var i = 0; i < w.dmgBuckets.length; i++) { s += w.dmgBuckets[i]; if (w.dmgBuckets[i] > 0) n++; }
    return s / Math.max(1, Math.min(w.dmgBuckets.length, Math.max(n, Math.floor(w.t))));
  }

  /* ───────── 피해 / 파괴 ───────── */
  /** src: 'ball' | 'blast'. face: 보스 명중 면('left'|'right'|'top'|'bottom') */
  function hitBlock(w, b, dmg, x, y, src, face) {
    if (b.dead) return;
    var weak = false;
    if (b.kind === 'boss' && face && face === b.weak) { dmg *= C.bossWeakMul; weak = true; }
    // 보스 HP 맞춤: 공 명중으로 실제로 깎은 HP (넘친 피해·폭발 블록 피해 제외 = 보스에게도 그대로 들어갈 화력)
    if (src === 'ball') trackDamage(w, Math.min(dmg, Math.max(0, b.hp)));
    b.hp -= dmg;
    if (b.flash < -C.flashTime) { b.flash = C.flashTime; b.squash = C.squashTime; } // 계속 맞아도 깜빡임이 보이게 간격을 둠
    b.numT = 0.18; // 배 숫자 톡 튐
    if (src !== 'blast') {
      var metal = b.kind === 'hard' || b.kind === 'can' || b.kind === 'boss';
      if (metal) G.audio.clank(); else G.audio.pop(w.combo);
      fx.sparks(x, y, metal ? '#dfe7f5' : weak ? P.coin : '#ffffff', weak ? 4 : 2);
      if (C.shakeHit > 0) fx.shake(C.shakeHit, 0.08);
      if (b.popT <= 0) {
        if (weak) fx.popup(x, y - 8, '약점 ' + dmg + '!', P.coin, 15);
        else fx.popup(x, y - 6, '' + dmg, P.ink, 12);
        b.popT = 0.3;
      }
    }
    if (b.hp <= 0) destroyBlock(w, b);
  }

  function addScore(w, n, part) { w.score += n; w.scoreParts[part || 'destroy'] += n; }

  function destroyBlock(w, b) {
    b.dead = true;
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (w.curBlast) w.curBlast.kills++;
    if (b.kind === 'boss') { bossDown(w, b); return; }
    if (b.kind === 'bubble') { popBubble(w, b, true); return; }
    w.destroyed++;
    addScore(w, C.scoreBlockBase + Math.round(Math.sqrt(b.maxHp) * C.scorePerSqrtHp));
    // 콤보 = 짧은 간격으로 이어진 파괴 수 (뽁 음높이도 같이 오름)
    w.combo++; w.comboT = C.comboWindow;
    if (w.combo > w.maxCombo) w.maxCombo = w.combo;
    if (w.combo % C.comboPopupEvery === 0) {
      fx.popup(clamp(cx, 60, C.worldWidth - 60), cy - 22, '×' + w.combo + ' 콤보', P.accent, 18 + Math.min(10, w.combo / 5));
    }
    var col = b.kind === 'hard' ? C.hardColor : b.kind === 'bomb' ? C.bombColor : C.monsterColors[b.kind] || tierColor(b.maxHp);
    fx.debris(cx, cy, col, b.w);
    if (isMonster(b.kind)) { w.kills++; G.audio.pop(w.combo + 2); }
    fx.shake(C.shakeBreak, C.shakeBreakTime);
    fx.stop(C.hitStop);
    G.audio.crash(false);
    var hpm = b.kind === 'hard' ? C.hardHpMul : b.kind === 'can' ? C.canHpMul : 1;
    var xp = 1 + Math.floor(Math.sqrt(b.maxHp / hpm / w.hpMul) / 2); // 단단한 것·높은 스테이지도 경험치는 비슷하게
    spawnOrbs(w, cx, cy, 'xp', xp, Math.min(4, xp));
    var coins = (w.destroyed <= 3 || Math.random() < C.coinChance ? 1 : 0) + (Math.random() < C.coinBonusChance ? 1 : 0);
    if (b.kind === 'hard') coins = Math.max(1, coins) * C.hardCoinMul;
    if (coins) spawnOrbs(w, cx, cy, 'coin', coins, coins);
    if (isMonster(b.kind) && Math.random() < C.energyDropChance) spawnOrbs(w, cx, cy, 'en', 1, 1); // 에너지: 몬스터만, 1개씩 (드롭 확률로 판당 4~6번 고르기)
    var depth = w.curBlast ? w.curBlast.depth + 1 : 0;
    if (b.kind === 'bomb' || b.kind === 'pud') { // 폭발 상자·도화선 푸딩은 터질 때 주변 피해 (연쇄)
      w.bombsPopped++;
      w.explosions.push({ kind: 'bomb', x: cx, y: cy, src: b, depth: depth, kills: 0 });
    }
    if (w.cards.explode) w.explosions.push({ kind: 'card', x: cx, y: cy, src: b, depth: depth, kills: 0 });
    rowDec(w, b, cx, cy);
  }

  /** 줄의 남은 칸 수를 줄이고, 0이 되면 줄 보너스 (방울이 마지막 칸이어도 보너스) */
  function rowDec(w, b, cx, cy, noBonus) {
    w.rowCounts[b.row]--;
    if (w.rowCounts[b.row] > 0) return;
    delete w.rowCounts[b.row];
    if (noBonus) return;
    w.rowsCleared++;
    addScore(w, C.scoreRow);
    fx.shake(C.shakeRow, C.shakeRowTime);
    fx.popup(C.worldWidth / 2, cy, '줄 와르르! +3', P.accent, 20);
    spawnOrbs(w, cx, cy, 'coin', 3, 3);
    G.audio.crash(true);
  }

  function popBubble(w, b, rescued) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    fx.sparks(cx, cy, '#ffffff', 14);
    if (!rescued) { rowDec(w, b, cx, cy, true); fx.popup(cx, cy, '놓쳤다…', P.danger, 14); return; }
    fx.confetti(cx, cy, 26);
    fx.stop(C.hitStop * 1.6);
    fx.shake(C.shakeBreak, C.shakeBreakTime);
    G.audio.rescue();
    w.rescued++;
    addScore(w, C.scoreRescue);
    if (w.friends.length + w.rescues.length < C.maxFriends) {
      w.rescues.push({ kind: b.friend, x: cx, y: cy, sx: cx, sy: cy, t: 0, dur: 1.0, rot: 0 });
      fx.popup(cx, cy - 20, '구출!', P.accent, 22);
    } else {
      fx.popup(cx, cy - 20, '구출! +10', P.accent, 20);
      spawnOrbs(w, cx, cy, 'coin', 10, 5);
    }
    rowDec(w, b, cx, cy);
  }

  /* ───────── 폭발 (카드 폭발·폭발 블록·드릴폭탄) ───────── */
  function updateExplosions(w) {
    var q = w.explosions, i = 0, wcell = w.cell;
    // 한 스텝 최대 explodePerStep 개. 남은 것은 다음 스텝으로 넘긴다 (예전처럼 60개에서 버리지 않음)
    for (; i < q.length && i < C.explodePerStep; i++) {
      var e = q[i];
      w.curBlast = e;
      var blocks = w.blocks;
      if (e.kind === 'bomb') {
        // 주변 8칸 (가로·세로 1.5칸 안의 블록 중심)
        var dmg = Math.round(baseHp(w.t) * C.bombDmgMul) + G.world.damage(w);
        fx.ring(e.x, e.y, wcell * 0.3, wcell * 1.6, C.bombRingTime, C.bombColor);
        fx.sparks(e.x, e.y, '#ffb703', 14);
        fx.shake(C.shakeBreak * 1.5, C.shakeBreakTime * 1.5);
        G.audio.boom();
        for (var a = 0; a < blocks.length; a++) {
          var k = blocks[a];
          if (k.dead || k === e.src || k.kind === 'bubble') continue;
          var kx = clamp(e.x, k.x, k.x + k.w), ky = clamp(e.y, k.y, k.y + k.h);
          if (Math.abs(kx - e.x) <= wcell * 1.05 && Math.abs(ky - e.y) <= wcell * 1.05) hitBlock(w, k, dmg, k.x + k.w / 2, k.y + k.h / 2, 'blast');
        }
        if (e.kills >= 2 || e.depth > 0) {
          w.chains++;
          fx.popup(clamp(e.x, 70, C.worldWidth - 70), e.y - 26, '연쇄 와르르! ×' + (e.kills + 1), C.bombColor, 20);
        }
      } else {
        var evo = w.cards.explode >= 2;
        var rad = e.kind === 'drill' ? 0.9 * wcell : (evo ? C.explodeRadiusEvo : C.explodeRadius) * wcell;
        var d2 = G.world.damage(w) * (e.kind !== 'drill' && evo ? 2 : 1);
        fx.sparks(e.x, e.y, '#ff9f1c', e.kind === 'drill' ? 5 : 8);
        if (e.kind === 'drill') fx.ring(e.x, e.y, 4, rad, 0.16, '#ff9f1c');
        for (var c = 0; c < blocks.length; c++) {
          var m = blocks[c];
          if (m.dead || m === e.src || m.kind === 'bubble') continue;
          var mx = clamp(e.x, m.x, m.x + m.w), my = clamp(e.y, m.y, m.y + m.h);
          if ((e.x - mx) * (e.x - mx) + (e.y - my) * (e.y - my) <= rad * rad) hitBlock(w, m, d2, m.x + m.w / 2, m.y + m.h / 2, 'blast');
        }
      }
      w.curBlast = null;
    }
    if (i > 0) q.splice(0, i);
    w.maxBlastQueue = Math.max(w.maxBlastQueue, q.length);
  }

  /* ───────── 보스 ───────── */
  function spawnBoss(w) {
    w.bossSpawned = true;
    var cols = C.bossCols, col0 = Math.floor((C.cols - cols) / 2);
    var bw = cols * w.cell - C.blockGap, bh = C.bossRows * w.cell - C.blockGap;
    var y = w.ceilY + C.bossTopGap;     // 화면 안(천장 바로 아래)에서 등장 → 1초 안에 맞힐 수 있음
    // 비운 블록은 「퐁」 사라진다(보상 없음). 방울 친구는 구출로 처리
    for (var i = 0; i < w.blocks.length; i++) {
      var k = w.blocks[i];
      // 보스 자리·그 위, 그리고 양쪽 끝 칸(옆 약점면으로 가는 길)을 비운다 → 등장 1초 안에 맞힐 수 있음
      var lane = k.col === 0 || k.col === C.cols - 1;
      if (k.dead || (k.y > y + bh + 2 && !lane)) continue;
      k.dead = true;
      if (k.kind === 'bubble') { popBubble(w, k, true); continue; }
      fx.sparks(k.x + k.w / 2, k.y + k.h / 2, '#ffffff', 6);
      rowDec(w, k, k.x + k.w / 2, k.y + k.h / 2, true);
    }
    w.bossDps = recentDps(w);
    var hp = Math.round(clamp(w.bossDps * C.bossHpSeconds, C.bossHpMin, C.bossHpMax) * w.cheerMul);
    var row = w.nextRowId++;
    var b = { x: col0 * w.cell + C.blockGap / 2, y: y, w: bw, h: bh, hp: hp, maxHp: hp, kind: 'boss', row: row,
      col: col0, span: cols, flash: -1, squash: 0, dead: false, popT: 0, wob: 0, weak: 'left', weakT: 0, spawnT: w.t,
      numT: 0, slamT: C.bossIntroTime + 2 };
    addBlock(w, b);
    w.boss = b;
    w.bossIntroT = C.bossIntroTime;
    w.bossWarnT = C.bossIntroTime;
    G.audio.boss(); G.audio.drum();
    fx.flash(C.warn, 0.2);
    fx.shake(C.bossShake, 0.8);
  }

  var WEAK_ORDER = ['left', 'top', 'right'];
  function updateBoss(w, dt) {
    var b = w.boss;
    if (!b || b.dead) return;
    b.weakT += dt;
    if (b.weakT >= C.bossWeakCycle) {
      b.weakT = 0;
      b.weak = WEAK_ORDER[(WEAK_ORDER.indexOf(b.weak) + 1) % WEAK_ORDER.length];
    }
  }

  function bossDown(w, b) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    w.destroyed++;
    w.bossKilledAt = w.t;
    for (var i = 0; i < 4; i++) fx.debris(cx + rand(-b.w / 3, b.w / 3), cy + rand(-b.h / 3, b.h / 3), P.danger, 60);
    fx.confetti(cx, cy, C.bossKillConfetti);
    fx.shake(C.shakeRow * 1.5, C.shakeRowTime * 2);
    fx.flash('#ffffff', 0.3);
    fx.forceStop(C.bossKillStop);
    fx.slow(C.bossKillSlow, C.bossKillSlowTime);
    G.audio.crash(true);
    G.audio.win();
    w.coinsRun += C.bossCoinReward;
    addScore(w, C.scoreClear, 'clear');
    addScore(w, Math.max(0, Math.round((C.scoreTimePar - w.t) * C.scorePerSecLeft)), 'time');
    fx.popup(cx, cy, '보스 격파! +' + C.bossCoinReward, P.accent, 26);
    w.winning = true;
    w.clearT = C.clearDelay;
    rowDec(w, b, cx, cy, true);
  }

  /* ───────── 구슬 ───────── */
  function spawnOrbs(w, x, y, type, value, n) {
    n = Math.max(1, n);
    var per = value / n;
    for (var i = 0; i < n; i++) {
      if (w.orbs.length >= C.maxOrbs) { collect(w, type, per, x, y); continue; }
      var a = rand(-Math.PI, 0), sp = rand(60, 200);
      w.orbs.push({ type: type, val: per, x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0 });
    }
  }

  function collect(w, type, val) {
    if (type === 'xp') {
      w.xp += val;
      while (w.xp >= w.need) { w.xp -= w.need; w.level++; w.need = G.world.xpNeed(w.level); w.pendingLevels++; if (w.firstLevelAt < 0) w.firstLevelAt = w.t; }
    } else if (type === 'en') {
      w.energy += val;
      while (w.energy >= w.energyNeed) {
        w.energy -= w.energyNeed; w.pendingEnergy++; w.energyIdx++;
        w.energyNeed = C.energyNeeds[Math.min(w.energyIdx, C.energyNeeds.length - 1)];
      }
    } else {
      w.coinsRun += val;
      if (w.coinSoundT <= 0) { G.audio.coin(); w.coinSoundT = 0.07; }
      // 짧은 시간에 들어온 코인은 팝업 하나로 합친다
      var cp = w.coinPopup;
      if (cp && cp.life > cp.max - 0.3 && fx.popups.indexOf(cp) >= 0) { w.coinPopupSum += val; cp.t = '+' + Math.round(w.coinPopupSum) + ' 코인'; cp.x = w.player.x; }
      else { w.coinPopupSum = val; w.coinPopup = fx.popup(w.player.x, w.feetY - C.buggiHeight - 6, '+' + Math.round(val) + ' 코인', '#b88a00', 13); }
    }
  }

  G.blocks = {
    baseHp: baseHp, tierColor: tierColor, addBlock: addBlock, spawnRow: spawnRow, fillRows: fillRows,
    buildGrid: buildGrid, hitBlock: hitBlock, destroyBlock: destroyBlock, popBubble: popBubble,
    updateExplosions: updateExplosions, spawnBoss: spawnBoss, updateBoss: updateBoss,
    spawnOrbs: spawnOrbs, collect: collect, tickDps: tickDps, recentDps: recentDps, squadCount: squadCount,
    isMonster: isMonster, mkBlock: mkBlock, kindHp: kindHp, rowDec: rowDec, addScore: addScore
  };
})();

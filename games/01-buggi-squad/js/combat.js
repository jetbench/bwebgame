/* 전투 (v0.3): 버기 하트·피격, 도화선 푸딩 사수의 젤리탄, 친구 방패, 최종보스 내려찍기, 에너지 2택.
 * 공정성 규칙: 모든 공격은 0.6초 이상 예고(빨간 조준 그림자), 탄속 ≤ 버기 이동속도의 60%,
 * 화면 밖/HUD 뒤에서 발사 금지, 같은 몬스터 다음 공격까지 1초 이상. 기록은 w.stats 에 남겨 시뮬이 검증한다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;
  var fx = G.fx;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function bulletSpeed(w) { return Math.min(C.bulletSpeedBase + C.bulletSpeedPerStage * w.stage, C.keyMoveSpeed * C.bulletSpeedCapK); }
  /** 버기 피격 원: 몸 가운데, 반지름 = 키의 절반 × 0.6 */
  function hitCircle(w) { return { x: w.player.x, y: w.feetY - C.buggiHeight * 0.45, r: C.buggiHeight * 0.5 * C.hitRadiusK }; }

  /* ───────── 피격 ───────── */
  /** amount 칸 피해. src = 패배 이유 표시용 ('pud' | 'mid' | 'slam' | 'line:<kind>') */
  function hurt(w, amount, src, x, y) {
    if (w.over || w.winning || w.invulnT > 0) return false;
    var pl = w.player, hy = w.feetY - C.buggiHeight * 0.5;
    w.invulnT = C.invulnTime; // 막아도 짧게 무적 (연속 피해 방지)
    if (w.practice) {
      w.practice = false; w.stats.blocked++;
      fx.ring(pl.x, hy, 10, 60, 0.35, '#ffffff');
      fx.popup(pl.x, hy - 40, '연습 보호막이 막았어!', P.accent, 15);
      G.audio.shieldPop();
      return false;
    }
    if (w.bubbleShield) {
      w.bubbleShield = false; w.stats.blocked++;
      fx.ring(pl.x, hy, 20, 70, 0.3, '#8fd3ff');
      fx.popup(pl.x, hy - 40, '퐁!', '#2a8fd6', 18);
      G.audio.shieldPop();
      return false;
    }
    if (w.friends.length && (src === 'pud' || src === 'mid')) { // 친구 방패: 젤리탄만 친구 1명이 대신 맞고 튕겨 나감 (바닥선·내려찍기는 하트로)
      var f = w.friends.pop();
      w.stats.friendHits++;
      w.knocked.push({ kind: f.kind, color: f.color, x: f.x, y: w.feetY - 30, vx: (f.x < pl.x ? -1 : 1) * 110, vy: -300, t: C.friendKnockTime, landed: false });
      fx.popup(f.x, w.feetY - 70, '친구가 막았다!', P.accent, 15);
      fx.shake(C.hurtShake, C.hurtShakeTime);
      G.audio.hurt();
      return false;
    }
    var dmg = amount * w.cheerDmg;
    w.hp = Math.max(0, w.hp - dmg);
    w.stats.hits++;
    w.lastHitBy = src;
    w.hurtT = C.hurtVignetteTime;
    fx.ring(pl.x, hy, 12, 64, 0.35, '#ffffff');
    fx.shake(C.hurtShake, C.hurtShakeTime);
    fx.popup(pl.x, hy - 44, '-' + (Math.round(dmg * 10) / 10) + '♥', P.warn, 18);
    G.audio.hurt();
    if (w.hp <= 0.001) { w.hp = 0; w.over = true; w.overBy = src; }
    return true;
  }

  /* ───────── 사수 (도화선 푸딩) ───────── */
  function onScreen(w, b) { return b.y >= w.ceilY + 2 && b.y + b.h <= w.dangerY - 4 && b.x >= 0 && b.x + b.w <= C.worldWidth; }

  function updateShooters(w, dt) {
    var live = w.ebullets.length, aiming = 0, i, b;
    for (i = 0; i < w.blocks.length; i++) { b = w.blocks[i]; if (!b.dead && b.kind === 'pud' && b.aimT > 0) aiming++; }
    var hc = hitCircle(w);
    for (i = 0; i < w.blocks.length; i++) {
      b = w.blocks[i];
      if (b.dead || b.kind !== 'pud') continue;
      if (b.aimT > 0) {
        b.aimT -= dt;
        if (b.aimT <= 0) {
          // 발사 순간에도 화면 안이어야 한다 (HUD 뒤·바닥선 아래 금지). 아니면 취소
          if (!onScreen(w, b) || w.ebullets.length >= C.maxEnemyBullets) { b.shootT = C.shootMinGap; w.stats.cancelled++; continue; }
          fire(w, b.x + b.w / 2, b.y + b.h * 0.6, b.aimX, b.aimY, 'pud', b.aimDur);
          b.shootT = Math.max(C.shootInterval, C.shootMinGap);
          b.lastShot = w.t;
        }
        continue;
      }
      b.shootT -= dt;
      if (b.shootT > 0 || !onScreen(w, b) || w.winning) continue;
      if (live + aiming >= C.maxEnemyBullets) { b.shootT = 0.4; continue; }
      if (b.lastShot != null && w.t - b.lastShot < C.shootMinGap) continue;
      // 조준 시작: 지금 버기 위치를 잠그고 0.7초 예고
      b.aimT = b.aimDur = C.shootTelegraph;
      b.aimX = hc.x; b.aimY = hc.y;
      aiming++;
    }
  }

  function fire(w, x, y, tx, ty, src, tele) {
    var dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1, sp = bulletSpeed(w);
    w.ebullets.push({ x: x, y: y, vx: dx / d * sp, vy: dy / d * sp, r: C.bulletRadius, src: src });
    var st = w.stats;
    st.shots++;
    st.minTele = Math.min(st.minTele, tele);
    st.maxBulletSpeed = Math.max(st.maxBulletSpeed, sp);
    if (y < w.ceilY || y > w.dangerY || x < 0 || x > C.worldWidth) st.offscreen++;
    G.audio.shoot();
  }

  function updateBullets(w, dt) {
    var hc = hitCircle(w), q = w.ebullets, keep = 0;
    for (var i = 0; i < q.length; i++) {
      var b = q[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > w.H + 20 || b.x < -20 || b.x > C.worldWidth + 20 || b.y < w.ceilY - 20) continue;
      var dx = b.x - hc.x, dy = b.y - hc.y, rr = b.r + hc.r;
      if (dx * dx + dy * dy < rr * rr && w.invulnT <= 0) {
        fx.sparks(b.x, b.y, '#ff5a3c', 10);
        hurt(w, C.bulletDamage, b.src, b.x, b.y);
        continue;
      }
      q[keep++] = b;
    }
    q.length = keep;
  }

  /* ───────── 튕겨 나간 친구 (2초 안에 주우면 복귀) ───────── */
  function updateKnocked(w, dt) {
    var pl = w.player;
    for (var i = w.knocked.length - 1; i >= 0; i--) {
      var k = w.knocked[i];
      k.t -= dt;
      if (!k.landed) {
        k.vy += 900 * dt; k.x += k.vx * dt; k.y += k.vy * dt;
        k.x = clamp(k.x, 16, C.worldWidth - 16);
        if (k.y >= w.feetY && k.vy > 0) { k.y = w.feetY; k.landed = true; }
      }
      if (k.landed && Math.abs(k.x - pl.x) < 26 && w.friends.length < C.maxFriends) {
        w.knocked.splice(i, 1);
        w.friends.push({ kind: k.kind, x: k.x, color: k.color, ammo: 0, fireT: 0, reloadT: 0.2, recoil: 0, tilt: 0, join: 0.6 });
        fx.popup(k.x, w.feetY - 64, '복귀!', P.accent, 15);
        G.audio.pick(false);
        w.stats.friendBack++;
        continue;
      }
      if (k.t <= 0) {
        w.knocked.splice(i, 1);
        fx.sparks(k.x, k.y - 20, '#ffffff', 10);
        fx.popup(k.x, k.y - 40, '친구가 떠났어…', P.danger, 13);
      }
    }
  }

  /* ───────── 최종보스 내려찍기: 버기가 있는 열을 1초 경고 후 2칸 피해 ───────── */
  function updateSlam(w, dt) {
    var b = w.boss;
    if (!b || b.dead || w.winning || w.bossIntroT > 0) { w.slam = null; return; }
    if (w.slam) {
      w.slam.t -= dt;
      if (w.slam.t <= 0) {
        var x0 = w.slam.col * w.cell, x1 = x0 + w.cell, hc = hitCircle(w);
        fx.shake(8, 0.25);
        fx.ring((x0 + x1) / 2, w.feetY - 10, 10, 60, 0.3, '#ffd36b');
        G.audio.slam();
        if (hc.x + hc.r * 0.6 > x0 && hc.x - hc.r * 0.6 < x1) hurt(w, C.slamDamage, 'slam', hc.x, hc.y);
        w.slam = null;
      }
      return;
    }
    b.slamT -= dt;
    if (b.slamT <= 0) {
      b.slamT = C.slamEvery;
      w.slam = { col: clamp(Math.floor(w.player.x / w.cell), 0, C.cols - 1), t: C.slamWarn, max: C.slamWarn };
      w.stats.minTele = Math.min(w.stats.minTele, C.slamWarn);
      w.stats.shots++;
    }
  }

  /* ───────── 에너지 2택 ───────── */
  /** ⚔ 창: 보유 스킬 1개 +1레벨 (없으면 화력 +15%). 돌려주는 값: 결과 글 */
  function pickSpear(w) {
    var owned = [];
    for (var id in G.world.CARDS) if (w.cards[id] === 1) owned.push(id);
    w.energyPicks++; w.spearPicks++;
    if (owned.length) {
      var id2 = owned[Math.floor(Math.random() * owned.length)];
      w.cards[id2] = 2; w.evolutions++;
      return { text: '진화! ' + G.world.CARDS[id2].names[1], evolve: true };
    }
    w.fireMul *= C.energyFireMul;
    return { text: '화력 +15%', evolve: false };
  }
  /** 🛡 방패: 하트 1칸 회복(가득이면 최대 +1) + 비눗방울 방패 */
  function pickShield(w) {
    w.energyPicks++; w.shieldPicks++;
    if (w.hp >= w.maxHp - 0.001 && w.maxHp < C.heartsMax) { w.maxHp++; w.hp = w.maxHp; }
    else w.hp = Math.min(w.maxHp, w.hp + 1);
    w.bubbleShield = true;
    return { text: '♥+1 · 비눗방울 방패', evolve: false };
  }

  function step(w, dt) {
    if (w.invulnT > 0) w.invulnT -= dt;
    if (w.hurtT > 0) w.hurtT -= dt;
    updateShooters(w, dt);
    updateBullets(w, dt);
    updateKnocked(w, dt);
    updateSlam(w, dt);
  }

  G.combat = { step: step, hurt: hurt, fire: fire, hitCircle: hitCircle, bulletSpeed: bulletSpeed, pickSpear: pickSpear, pickShield: pickShield, onScreen: onScreen };
})();

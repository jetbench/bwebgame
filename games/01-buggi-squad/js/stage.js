/* 스테이지 타임라인 (v0.3): 0:00~1:10 웨이브 A → 1:15 중간보스 왕방울 → 웨이브 B(밀도 +40%, ~2:25) → 2:30 최종보스 철통 대장.
 * 왕방울: 화면 폭 40% 젤리 원, 머리 볼록 3개, 등(위쪽) 약점 ×2, 4초마다 부채꼴 젤리탄 5발(예고), 8초마다 몰랑이 2마리,
 * HP 50%에 작은 몰랑이 3마리로 분열, 20초 안에 못 잡으면 도망 + 벽 1줄. 처치: 카드 3택1 보장 + 에너지 10 + 친구 1명 구출. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;
  var fx = G.fx, B = G.blocks;
  var DEG = Math.PI / 180;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function phaseOf(w) {
    if (w.bossSpawned) return 'boss';
    if (w.mid) return 'mid';
    if (w.t < C.waveAEnd) return 'A';
    if (!w.midDone) return w.t < C.midAt ? 'midwarn' : 'mid';
    return w.t < C.waveBEnd ? 'B' : 'bosswarn';
  }

  /** 다음 사건까지 (HUD 표시용) */
  function nextEvent(w) {
    if (!w.midDone && !w.mid) return { name: '중간보스', t: C.midAt - w.t };
    if (!w.bossSpawned) return { name: '최종보스', t: C.bossAt - w.t };
    return null;
  }

  function update(w, dt) {
    var ph = phaseOf(w);
    w.phase = ph;
    w.waveB = ph === 'B';
    w.spawnOn = ph === 'A' || ph === 'B';
    if (!w.midWarned && !w.midDone && w.t >= C.midAt - C.midWarn) {
      w.midWarned = true;
      fx.popup(C.worldWidth / 2, w.H * 0.36, '⚠ 10초 뒤 중간보스!', C.midColor, 20);
      G.audio.warn();
    }
    if (!w.mid && !w.midDone && w.t >= C.midAt) spawnMid(w);
    if (w.mid) updateMid(w, dt);
  }

  /* ───────── 왕방울 ───────── */
  function spawnMid(w) {
    var r = C.worldWidth * C.midRadiusK;
    var hp = Math.round(clamp(B.recentDps(w) * C.midHpSeconds, C.midHpMin, C.midHpMax) * w.cheerMul);
    w.mid = { kind: 'mid', x: C.worldWidth / 2, y: w.ceilY - r, ty: w.ceilY + r + 16, r: r, hp: hp, maxHp: hp, t: 0, state: 'enter',
      fanT: 2.2, sumT: C.midSummonEvery * 0.6, aimT: 0, aimDur: 0, angles: null, split: false, flash: -1, numT: 0, popT: 0, escapeT: C.midEscapeTime };
    w.midSpawnAt = w.t;
    w.stats.midAt = w.t;
    w.bossIntroT = 0;
    // 등장 자리의 블록은 「퐁」 사라짐 (방울 친구는 구출)
    clearCircle(w, w.mid.x, w.mid.ty, r + 10);
    fx.shake(C.bossShake, 0.5);
    G.audio.drum();
    w.midIntroT = 1.2;
  }

  function clearCircle(w, x, y, r) {
    for (var i = 0; i < w.blocks.length; i++) {
      var k = w.blocks[i];
      if (k.dead || k.kind === 'boss') continue;
      var cx = clamp(x, k.x, k.x + k.w), cy = clamp(y, k.y, k.y + k.h);
      if ((cx - x) * (cx - x) + (cy - y) * (cy - y) > r * r && k.y + k.h > w.ceilY) continue;
      k.dead = true;
      if (k.kind === 'bubble') { B.popBubble(w, k, true); continue; }
      fx.sparks(k.x + k.w / 2, k.y + k.h / 2, '#ffffff', 6);
      B.rowDec(w, k, k.x + k.w / 2, k.y + k.h / 2, true);
    }
  }

  /** 빈 칸에 몬스터 놓기 (소환·분열). y 줄 기준으로 비어 있는 열을 고른다 */
  function placeMonsters(w, n, y, hpK, avoidX) {
    var row = w.nextRowId++, cols = [], placed = 0;
    for (var c = 0; c < C.cols; c++) {
      var x0 = c * w.cell, free = true;
      if (avoidX != null && Math.abs(x0 + w.cell / 2 - avoidX) < w.mid.r * 0.9) continue;
      for (var i = 0; i < w.blocks.length; i++) {
        var k = w.blocks[i];
        if (!k.dead && k.col <= c && c < k.col + k.span && k.y < y + w.cell && k.y + k.h > y) { free = false; break; }
      }
      if (free) cols.push(c);
    }
    for (var j = cols.length - 1; j > 0; j--) { var q = Math.floor(Math.random() * (j + 1)); var t = cols[j]; cols[j] = cols[q]; cols[q] = t; }
    var hp = Math.max(1, Math.round(B.baseHp(w.t) * w.hpMul * hpK));
    for (var m = 0; m < cols.length && placed < n; m++, placed++) {
      var b = B.mkBlock(w, cols[m], y, hp, 'mol', row);
      B.addBlock(w, b);
      fx.sparks(b.x + b.w / 2, b.y + b.h / 2, C.monsterColors.mol, 8);
    }
    return placed;
  }

  function updateMid(w, dt) {
    var m = w.mid;
    m.t += dt;
    if (m.flash > -1) m.flash -= dt;
    if (m.numT > 0) m.numT -= dt;
    if (m.popT > 0) m.popT -= dt;
    if (w.midIntroT > 0) w.midIntroT -= dt;
    if (m.state === 'enter') {
      m.y += (m.ty - m.y) * Math.min(1, dt * 4);
      if (Math.abs(m.y - m.ty) < 2) { m.y = m.ty; m.state = 'fight'; }
      return;
    }
    if (m.state === 'escape') {
      m.y -= 260 * dt;
      if (m.y < w.ceilY - m.r * 2) {
        w.mid = null; w.midDone = true; w.midResult = 'escape';
        // 벽 1줄 추가 (천장 바로 아래)
        B.spawnRow(w, w.ceilY + 2);
        fx.popup(C.worldWidth / 2, w.ceilY + 60, '벽 +1줄!', P.danger, 18);
      }
      return;
    }
    // 좌우로 둥실
    m.x = C.worldWidth / 2 + Math.sin(m.t * 0.6) * (C.worldWidth / 2 - m.r - 6);
    m.escapeT -= dt;
    if (m.escapeT <= 0) {
      m.state = 'escape'; m.aimT = 0;
      w.stats.midEscaped = true;
      fx.popup(m.x, m.y, '왕방울이 도망갔다!', P.danger, 20);
      G.audio.warn();
      return;
    }
    // 부채꼴 젤리탄 (예고 0.7초 → 5발)
    if (m.aimT > 0) {
      m.aimT -= dt;
      if (m.aimT <= 0) {
        for (var i = 0; i < m.angles.length; i++) {
          var a = m.angles[i], sx = m.x + Math.cos(a) * m.r * 0.9, sy = m.y + Math.sin(a) * m.r * 0.9;
          G.combat.fire(w, sx, sy, sx + Math.cos(a) * 100, sy + Math.sin(a) * 100, 'mid', m.aimDur);
        }
        m.angles = null;
      }
    } else {
      m.fanT -= dt;
      if (m.fanT <= 0) {
        m.fanT = C.midFanEvery;
        var hc = G.combat.hitCircle(w), base = Math.atan2(hc.y - m.y, hc.x - m.x), n = C.midFanCount, sp = C.midFanSpreadDeg * DEG;
        m.angles = [];
        for (var k = 0; k < n; k++) m.angles.push(base + (k / (n - 1) - 0.5) * sp);
        m.aimT = m.aimDur = C.shootTelegraph;
      }
    }
    // 소환
    m.sumT -= dt;
    if (m.sumT <= 0) {
      m.sumT = C.midSummonEvery;
      if (placeMonsters(w, 2, w.ceilY + 4, 0.7, m.x)) fx.popup(m.x, m.y + m.r + 10, '몰랑이 소환!', C.midColor, 14);
    }
  }

  /** 공이 왕방울에 닿았는지 (원). 닿았으면 반사 + 피해. 등(위쪽)에서 맞으면 약점 ×2 */
  function ballHit(w, b) {
    var m = w.mid;
    if (!m || m.state === 'escape') return false;
    var dx = b.x - m.x, dy = b.y - m.y, rr = m.r + b.r, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) return false;
    var d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d;
    b.x = m.x + nx * (rr + 0.01); b.y = m.y + ny * (rr + 0.01);
    var vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
    b.last = null; b.pierceHold = false;
    var weak = ny < -0.55, dmg = b.dmg * (weak ? C.midWeakMul : 1);
    if (w.stats.midFirstHit < 0) w.stats.midFirstHit = w.t - w.midSpawnAt;
    damageMid(w, dmg, m.x + nx * m.r, m.y + ny * m.r, weak);
    return true;
  }

  function damageMid(w, dmg, x, y, weak) {
    var m = w.mid;
    m.hp -= dmg;
    if (m.flash < -C.flashTime) m.flash = C.flashTime;
    m.numT = 0.18;
    G.audio.pop(w.combo);
    fx.sparks(x, y, weak ? P.coin : '#ffffff', weak ? 4 : 2);
    if (m.popT <= 0) { fx.popup(x, y - 8, weak ? '약점 ' + dmg + '!' : '' + dmg, weak ? P.coin : P.ink, weak ? 15 : 12); m.popT = 0.3; }
    if (!m.split && m.hp <= m.maxHp * 0.5) { // 분열: 작은 몰랑이 3마리
      m.split = true;
      m.r *= 0.85;
      placeMonsters(w, 3, m.y + m.r + 8, 0.35, null);
      fx.popup(m.x, m.y, '분열!', C.midColor, 20);
      fx.shake(5, 0.2);
      G.audio.crash(true);
    }
    if (m.hp <= 0) killMid(w);
  }

  function killMid(w) {
    var m = w.mid;
    w.mid = null; w.midDone = true; w.midResult = 'kill';
    w.stats.midKilled = true;
    for (var i = 0; i < 3; i++) fx.debris(m.x + (Math.random() - 0.5) * m.r, m.y + (Math.random() - 0.5) * m.r, C.midColor, 50);
    fx.confetti(m.x, m.y, 40);
    fx.shake(C.shakeRow, C.shakeRowTime * 1.5);
    fx.forceStop(0.08);
    fx.flash('#ffffff', 0.25);
    G.audio.crash(true); G.audio.win();
    B.addScore(w, C.scoreMid);
    fx.popup(m.x, m.y - 20, '왕방울 처치!', P.accent, 24);
    // 보상: 카드 3택1 보장 + 에너지 10 + 갇힌 친구 1명 구출
    w.pendingLevels++;
    B.collect(w, 'en', C.midEnergy);
    fx.popup(m.x, m.y + 10, '에너지 +' + C.midEnergy, '#b88a00', 15);
    if (w.friends.length + w.rescues.length < C.maxFriends) {
      w.rescues.push({ kind: (w.bubbleCount++ % 2 === 0) ? 'buka' : 'ybuggi', x: m.x, y: m.y, sx: m.x, sy: m.y, t: 0, dur: 1.0, rot: 0 });
      w.rescued++;
      fx.popup(m.x, m.y + 34, '친구 구출!', P.accent, 18);
      G.audio.rescue();
    } else B.spawnOrbs(w, m.x, m.y, 'coin', 10, 5);
  }

  G.stage = { update: update, ballHit: ballHit, damageMid: damageMid, nextEvent: nextEvent, phaseOf: phaseOf };
})();

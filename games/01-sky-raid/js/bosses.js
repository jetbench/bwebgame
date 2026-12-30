/* 보스 정의와 패턴. 패턴은 고정(난수 없음) → 외워서 공략 가능. 큰 공격은 0.8초 전 주황 점선 예고.
 * 패턴 run(w, b, t, dt, d, pd): t = 패턴 시작 뒤 초, d = 스테이지 번호(강화 단계), pd = 패턴마다 새 메모.
 * 부위(parts)는 몸통 앞쪽(아래)·옆에 붙어 있어 먼저 노릴 수 있다. 부수면 강탈 부품이 떨어진다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, SW = C.W, SH = C.H, PI = Math.PI, TAU = PI * 2;
  var at = function (t, dt, x) { return t >= x && t - dt < x; };
  function every(t, dt, period, start, end) {
    if (t < start || t - dt >= end) return false;
    var a = Math.floor((t - start) / period), b = Math.floor((t - dt - start) / period);
    return t - dt < start || a !== b;
  }
  function extra(d) { return Math.floor((d - 1) / 3); } // 0..3
  var TELE = 0.8;

  function partPos(b, q) { return { x: b.x + q.dx, y: b.y + q.dy }; }

  G.PATTERNS = {
    /* 포탑(gun) 부위에서 3갈래 조준 3번. 포탑이 다 부서지면 몸통에서 1발씩 */
    aimBurst: { dur: 2.4, run: function (w, b, t, dt, d) {
      if (!(at(t, dt, 0.2) || at(t, dt, 0.9) || at(t, dt, 1.6))) return;
      var guns = w.partsAlive('gun');
      if (!guns.length) { var a0 = w.aim(b.x, b.y + b.hh); w.eshot(b.x, b.y + b.hh, a0, 170, 0, 1, b.id + '-aim'); return; }
      var n = 3 + ((b.role === 'mid' && d <= 2) || d >= 7 ? 2 : 0);
      for (var g = 0; g < guns.length; g++) {
        var p = partPos(b, guns[g]), a = w.aim(p.x, p.y);
        for (var i = 0; i < n; i++) w.eshot(p.x, p.y, a + (i - (n - 1) / 2) * 0.2, 175, 0, 1, b.id + '-aim');
      }
    } },
    /* 입에서 부채꼴 (주황 동그라미) */
    fan: { dur: 2.6, run: function (w, b, t, dt, d) {
      var per = b.role === 'mid' ? (d <= 2 ? 0.42 : 0.5) : d <= 2 ? 0.75 : 0.55;
      if (!every(t, dt, per, 0.1, 2.3)) return;
      var k = Math.round((t - 0.1) / per), n = (b.role !== 'mid' && d <= 2 ? 5 : 6) + extra(d), spread = 1.15;
      for (var i = 0; i < n; i++) {
        var a = PI / 2 + (i - (n - 1) / 2) * (spread / (n - 1)) + (k % 2 ? 0.07 : -0.07);
        w.eshot(b.x, b.y + b.hh * 0.7, a, 130, 1, 0, b.id + '-fan');
      }
    } },
    /* 태엽 열쇠에서 톱니 고리: 느리게 나왔다가 빨라짐 */
    gears: { dur: 2.4, need: 'key', run: function (w, b, t, dt, d) {
      if (!(at(t, dt, 0.3) || at(t, dt, 1.4))) return;
      var q = w.partAlive('key'); if (!q) return;
      var p = partPos(b, q), n = 12 + extra(d) * 2, off = t > 1 ? PI / n : 0;
      for (var i = 0; i < n; i++) {
        var s = w.eshot(p.x, p.y, off + i * TAU / n, 50, 1, 0, b.id + '-gears');
        if (s) { s.acc = 120; s.max = 165 * w.diff.bulletSpeed; }
      }
    } },
    /* 큰 공격: 고래 물줄기. 기체 위치 기준 3줄 예고 → 위에서 쌀알 비 */
    spout: { dur: 2.9, big: true, run: function (w, b, t, dt, d, pd) {
      if (at(t, dt, 0.0001) || !pd.lanes) {
        var px = Math.max(40, Math.min(SW - 40, w.player.x));
        pd.lanes = [px, px - 110, px + 110].filter(function (x) { return x > 20 && x < SW - 20; });
        for (var i = 0; i < pd.lanes.length; i++) w.warn({ shape: 'lane', x: pd.lanes[i], w: 44 }, TELE);
        pd.k = 0;
      }
      if (t >= TELE && t < TELE + 1.1 && every(t, dt, 0.085 - Math.min(0.02, d * 0.002), TELE, TELE + 1.1)) {
        pd.k++;
        for (var j = 0; j < pd.lanes.length; j++) w.eshot(pd.lanes[j] + ((pd.k * 13 + j * 7) % 30) - 15, -8, PI / 2, 270, 0, 1, b.id + '-spout');
      }
    } },
    /* 큰 공격: 공장 피스톤. 두 줄 예고 → 빠른 기둥 */
    piston: { dur: 2.6, big: true, run: function (w, b, t, dt, d, pd) {
      if (!pd.lanes) {
        var px = Math.max(40, Math.min(SW - 40, w.player.x));
        pd.lanes = Math.abs(px - SW / 2) < 50 ? [px] : [px, SW - px];
        for (var i = 0; i < pd.lanes.length; i++) w.warn({ shape: 'lane', x: pd.lanes[i], w: 50 }, TELE);
      }
      if (every(t, dt, 0.06, TELE, TELE + 0.7)) {
        for (var j = 0; j < pd.lanes.length; j++) {
          w.eshot(pd.lanes[j] - 12, b.y + b.hh, PI / 2, 300, 0, 1, b.id + '-piston');
          w.eshot(pd.lanes[j] + 12, b.y + b.hh, PI / 2, 300, 0, 1, b.id + '-piston');
        }
      }
    } },
    /* 굴뚝 층: 살아 있는 굴뚝마다 조준 연기탄 (부술수록 약해짐) */
    chimney: { run: function (w, b, t, dt, d) {
      var cs = w.partsAlive('chimney');
      if (!cs.length) return;
      var period = d <= 2 ? 3.0 : 2.0 - Math.min(0.75, d * 0.07);
      for (var c = 0; c < cs.length; c++) {
        if (!every(t + c * 0.4, dt, period, 0.5, 9999)) continue;
        var p = partPos(b, cs[c]), a = w.aim(p.x, p.y);
        if (d <= 2) { w.eshot(p.x, p.y + 8, a - 0.13, 112, 1, 0, b.id + '-chimney'); w.eshot(p.x, p.y + 8, a + 0.13, 112, 1, 0, b.id + '-chimney'); }
        else for (var i = -1; i <= 1; i++) w.eshot(p.x, p.y + 8, a + i * 0.22, 118, 1, 0, b.id + '-chimney');
      }
    } },
    /* 나선 */
    spiral: { dur: 3.2, run: function (w, b, t, dt, d) {
      if (!every(t, dt, d <= 2 ? 0.14 : 0.11, 0.1, 3.0)) return;
      var arms = 3 + (d >= 4 ? 1 : 0) + (d >= 9 ? 1 : 0);
      for (var i = 0; i < arms; i++) w.eshot(b.x, b.y + 6, t * 2.1 + i * TAU / arms, 115, i % 2, 0, b.id + '-spiral');
    } },
    /* 유도탄: 잠깐 따라오다 곧게 */
    homing: { dur: 2.8, run: function (w, b, t, dt, d) {
      if (!(at(t, dt, 0.3) || at(t, dt, 1.4))) return;
      var n = 5 + extra(d);
      for (var i = 0; i < n; i++) {
        var s = w.eshot(b.x + (i - (n - 1) / 2) * 22, b.y + b.hh * 0.6, PI / 2 + (i - (n - 1) / 2) * 0.35, 105, 0, 0, b.id + '-homing');
        if (s) { s.home = 1.3; s.turn = 1.5; }
      }
    } },
    /* 큰 공격: 틈 하나 압박. 탄 벽 3장, 틈 위치를 예고(점선 줄 + 밝은 틈) */
    gapWall: { dur: 4.6, big: true, run: function (w, b, t, dt, d, pd) {
      var gw = Math.max(62, 112 - d * 4.5);
      var gaps = [SW * 0.32, SW * 0.68, SW * 0.5];
      for (var k = 0; k < 3; k++) {
        var t0 = k * 1.35;
        if (at(t, dt, t0 + 0.0001) || (k === 0 && !pd.started)) {
          pd.started = true;
          w.warn({ shape: 'wall', y: b.y + b.hh + 14, gx: gaps[k], gw: gw }, TELE);
        }
        if (at(t, dt, t0 + TELE)) {
          for (var x = 8; x < SW; x += 15) {
            if (Math.abs(x - gaps[k]) < gw / 2) continue;
            w.eshot(x, b.y + b.hh + 14, PI / 2, 100 + d * 3, k % 2, 0, b.id + '-wall');
          }
        }
      }
    } },
    /* 주전자 김 고리 */
    steamRing: { dur: 2.4, run: function (w, b, t, dt, d) {
      if (!every(t, dt, 0.6, 0.2, 2.2)) return;
      var lid = w.partAlive('lid');
      var n = (lid ? 14 : 10) + extra(d) * 2, off = Math.round(t / 0.6) * 0.2;
      for (var i = 0; i < n; i++) w.eshot(b.x, b.y, off + i * TAU / n, 108, 1, 0, b.id + '-steam');
    } },
    /* 큰 공격: 번개 기둥 */
    lightning: { dur: 2.6, big: true, run: function (w, b, t, dt, d, pd) {
      if (!pd.lanes) {
        var px = Math.max(40, Math.min(SW - 40, w.player.x));
        pd.lanes = [px, px < SW / 2 ? px + 120 : px - 120];
        for (var i = 0; i < 2; i++) w.warn({ shape: 'lane', x: pd.lanes[i], w: 40 }, TELE);
        pd.k = 0;
      }
      if (every(t, dt, 0.07, TELE, TELE + 0.75)) {
        pd.k++;
        for (var j = 0; j < 2; j++) w.eshot(pd.lanes[j] + (pd.k % 2 ? -7 : 7), -8, PI / 2, 330, 0, 1, b.id + '-lightning');
      }
    } },
    /* 등대 빛줄기: 두 팔이 천천히 도는 쌀알 줄 */
    beam: { dur: 3.4, run: function (w, b, t, dt, d) {
      if (!every(t, dt, 0.075, 0.1, 3.3)) return;
      var arms = 2 + (d >= 7 ? 1 : 0);
      for (var i = 0; i < arms; i++) w.eshot(b.x, b.y - 10, PI / 2 + Math.sin(t * 0.9) * 1.1 + i * TAU / arms, 150, 0, 1, b.id + '-beam');
    } },
    ring: { dur: 2.6, run: function (w, b, t, dt, d) {
      if (!every(t, dt, 0.55, 0.2, 2.4)) return;
      var n = 16 + extra(d) * 2, off = Math.round(t / 0.55) * (PI / n);
      for (var i = 0; i < n; i++) w.eshot(b.x, b.y, off + i * TAU / n, 112, 1, 0, b.id + '-ring');
    } }
  };

  G.BOSSES = {
    whale: {
      name: '태엽 고래 비행선', hp: 1200, hw: 64, hh: 30, y: 128, sway: 50, escape: 34,
      parts: [
        { id: 'turret', name: '배 포탑', dx: -30, dy: 30, r: 14, hp: 110, role: 'gun', steal: 'twin' },
        { id: 'key', name: '태엽 열쇠', dx: 74, dy: -4, r: 15, hp: 120, role: 'key', steal: 'saw' }
      ],
      phases: [{ seq: ['aimBurst', 'fan', 'gears', 'spout'] }]
    },
    factory: {
      name: '톱니 구름 공장', hp: 1600, hw: 82, hh: 40, y: 122, sway: 36,
      parts: [
        { id: 'chimL', name: '왼쪽 굴뚝', dx: -56, dy: 40, r: 15, hp: 110, role: 'chimney', steal: 'mortar' },
        { id: 'chimC', name: '가운데 굴뚝', dx: 0, dy: 46, r: 15, hp: 110, role: 'chimney', steal: 'saw' },
        { id: 'chimR', name: '오른쪽 굴뚝', dx: 56, dy: 40, r: 15, hp: 110, role: 'chimney', steal: 'twin' }
      ],
      phases: [
        { seq: ['fan', 'piston', 'fan'], layer: 'chimney' },        // 1: 부채꼴 + 포탑(굴뚝)
        { seq: ['spiral', 'homing'], layer: 'chimney' },            // 2: 나선 + 유도
        { seq: ['gapWall', 'spiral', 'gapWall', 'homing'] }         // 3: 틈 하나 압박
      ]
    },
    kettle: {
      name: '번개 주전자', hp: 760, hw: 54, hh: 40, y: 130, sway: 60, escape: 34,
      parts: [
        { id: 'spout', name: '주둥이', dx: 50, dy: 22, r: 14, hp: 120, role: 'gun', steal: 'zap' },
        { id: 'lid', name: '손잡이', dx: -66, dy: 0, r: 15, hp: 120, role: 'lid', steal: 'twin' }
      ],
      phases: [{ seq: ['steamRing', 'aimBurst', 'lightning'] }]
    },
    lighthouse: {
      name: '회전 등대 요새', hp: 1800, hw: 60, hh: 50, y: 126, sway: 30,
      parts: [
        { id: 'canL', name: '왼쪽 대포', dx: -62, dy: 34, r: 15, hp: 160, role: 'gun', steal: 'mortar' },
        { id: 'canR', name: '오른쪽 대포', dx: 62, dy: 34, r: 15, hp: 160, role: 'gun', steal: 'zap' }
      ],
      phases: [
        { seq: ['beam', 'aimBurst'] },
        { seq: ['ring', 'homing', 'aimBurst'] },
        { seq: ['gapWall', 'beam'] }
      ]
    }
  };
})();

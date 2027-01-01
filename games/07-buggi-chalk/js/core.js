/* 버기 분필길 수비대 — DOM 없는 순수 규칙 (node 봇이 그대로 쓴다). 상태 = 객체 하나, 시드 난수.
 *
 * 길(path) = 점 목록 pts + 이웃 점 사이 칸 seg[i] (pts[i]→pts[i+1]) = {alive, color, len, paid}.
 *   첫 점 = 굴뚝. 몹은 굴뚝에서 길을 따라 길이 위치 s 로 간다.
 *   규칙 하나: **길이 끊긴 곳(죽은 칸 또는 길 끝)에 닿으면 거기서 집으로 직선**.
 *   (v0.2) 몹은 자기가 밟은 칸(객체)을 기억한다 → 비 구멍을 이미 지난 몹은 남은 길을 계속 따라간다(구멍에 닿은 몹만 직진).
 *   직진 몹은 길을 다시 그으면(획 끝·되돌리기) rejoinR 안 가장 가까운 「살아 있는 칸이 나가는 점」으로 걸어가 길로 돌아간다.
 *   b = 끊긴 곳 = 앞에서부터 살아 있는 칸이 이어지는 마지막 점 번호. 새 획은 언제나 pts[b](분필 끝 ●)에서 시작한다.
 *   획 끝이 b 뒤쪽 살아 있는 점과 joinR 안이면 이어 붙이고(사이 칸은 버림·남은 분필 반환), 아니면 뒤쪽은 그대로 남기고 빈 칸(gap)으로 둔다.
 * 비: 시드로 웨이브별 원을 미리 정함(plan). 진격 rainAt 초에 원 안(칸 가운데 점 기준)의 살아 있는 칸을 지우고 paid 를 100% 돌려준다.
 * 크레용: w 흰 · r 빨강(피해) · b 파랑(감속) · p 보라(빨강×파랑 교차, 둘 다). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
  function chalkMax() { return C.W * C.chalkK; }

  /** 시드 → 그 판의 비 원(웨이브별)과 몹 순서. 처음 하는 사람 여부와 상관없이 같은 난수 순서로 만들고, 쓰는 쪽에서 끈다 */
  function plan(seed) {
    var R = rng(seed), F = C.field, rc = C.rain, rain = [], mobs = [];
    for (var w = 1; w <= C.waves; w++) {
      var n = w >= C.rainTwoAt ? 2 : 1, list = [];
      for (var k = 0; k < n; k++) {
        var cx, cy, r, tries = 0;
        do {
          r = rc.r0 + R() * (rc.r1 - rc.r0);
          cx = F.x + rc.marginX + R() * (F.w - rc.marginX * 2);
          cy = F.y + rc.marginY + R() * (F.h - rc.marginY * 2);
          tries++;
        } while (tries < 60 && (list.some(function (o) { return dist(o.x, o.y, cx, cy) < o.r + r + 10; }) ||
          dist(cx, cy, C.spawn.x, C.spawn.y) < r + rc.keepSpawn || dist(cx, cy, C.home.x, C.home.y) < r + rc.keepHome));
        list.push({ x: Math.round(cx), y: Math.round(cy), r: Math.round(r) });
      }
      rain.push(list);
      var cnt = C.waveMobs[w - 1], zig = Math.round(cnt * C.zigShare[w - 1]), order = [];
      for (var i = 0; i < cnt; i++) order.push(i < zig ? 'zig' : 'round');
      for (i = order.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
      if (w === 1) order[0] = 'round';
      mobs.push(order);
    }
    return { rain: rain, mobs: mobs };
  }

  function newGame(seed, opts) {
    opts = opts || {};
    var P = plan(seed);
    var st = {
      seed: seed >>> 0, daily: opts.daily || null, firstTime: !!opts.firstTime,
      plan: P, rainFrom: opts.firstTime ? C.rainFromFirst : C.rainFrom,
      wave: 1, phase: 'draw', t: 0, time: 0, hp: C.hp,
      chalk: chalkMax(), chalkMax: chalkMax(),
      path: { pts: [{ x: C.spawn.x, y: C.spawn.y }], seg: [] }, b: 0, run: [0], complete: false,
      undo: null, undoUsed: false, stroke: null,
      turrets: [], tokens: C.turretStart, mobs: [], shots: [], nextId: 1,
      spawnIdx: 0, spawnT: 0, rained: false,
      kills: 0, firstKillAt: -1, mixes: [], events: [],
      ledger: { spent: 0, refunded: 0, recharged: 0 }, rainLog: [],
      waveLog: [], waveHit: 0, over: false, win: false, score: 0,
      runAll: [0], brk: [0], picks: [], pick: null, wet: 0, stains: [], wetCount: 0, chalkBonus: 0,
      mods: { rate: 1, red: 1, range: 1, undoN: 1, recharge: C.recharge, rainR: 1, refund: 1, puddle: 0, wetBoom: 0, wetDps: 0 }, undoLeft: 1
    };
    // 굴뚝 옆 시작 별 1장 (첫 처치 5초 안)
    placeTurret(st, C.starter.x, C.starter.y, C.starter.type, true);
    return st;
  }

  // ───── 길 ─────
  /** 앞에서부터 살아 있는 칸 → b, 누적 길이표 run[0..b], complete */
  function recompute(st) {
    var pts = st.path.pts, seg = st.path.seg, run = [0], b = 0;
    while (b < seg.length && seg[b].alive) { run.push(run[b] + seg[b].len); b++; }
    st.b = b; st.run = run;
    st.complete = dist(pts[b].x, pts[b].y, C.home.x, C.home.y) < 1;
    // 길 전체 누적 길이(죽은 칸 포함) + 칸마다 「앞으로 처음 끊긴 곳」
    var ra = [0], brk = new Array(seg.length + 1), i;
    for (i = 0; i < seg.length; i++) ra.push(ra[i] + seg[i].len);
    brk[seg.length] = seg.length;
    for (i = seg.length - 1; i >= 0; i--) brk[i] = seg[i].alive ? brk[i + 1] : i;
    st.runAll = ra; st.brk = brk;
    // (v0.3) 폴짝표: 점 i 에서 hopR 안에 있는 훨씬 뒤쪽(길로 hopGain 이상) 살아 있는 점 → 지그재그 낙서가 건너뜀. 접힌 길(지그재그)일수록 많다
    var hop = new Array(seg.length).fill(-1), HR = C.hop.r * C.hop.r;
    if (C.hop.r > 0) for (i = 0; i < seg.length; i++) {
      if (!seg[i].alive) continue;
      var bj = -1, bg = C.hop.gain;
      for (var j = i + 2; j < seg.length; j++) {
        if (!seg[j].alive) continue;
        var dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y;
        if (dx * dx + dy * dy > HR) continue;
        var gain = ra[j] - ra[i] - Math.sqrt(dx * dx + dy * dy);
        if (gain >= bg) { bg = gain; bj = j; }
      }
      hop[i] = bj;
    }
    st.hop = hop;
    // (v0.3) 서두름: 살아 있는 길이 hurry.L0 보다 길면 그만큼 낙서가 서두른다 (긴 길 = 늘 이기는 길이 되지 않게). 길이는 앞에서부터 이어진 길 기준
    var L = run[b]; st.hurry = Math.min(C.hurry.max, 1 + C.hurry.k * Math.max(0, L / C.hurry.L0 - 1));
    // 길 위 몹: 밟고 있던 칸이 그대로 살아 있으면 계속 그 길(번호만 고침), 없어졌거나 지워졌으면 그 자리에서 직선
    for (i = 0; i < st.mobs.length; i++) {
      var m = st.mobs[i];
      if (m.mode === 'path') {
        var k = m.g ? seg.indexOf(m.g) : -1;
        if (k < 0 || !seg[k].alive) toDirect(st, m, k >= 0 ? seg[k] : null);
        else { m.si = k; m.s = ra[k] + m.k * seg[k].len; }
      } else if (m.mode === 'seek') {
        var q = seg.indexOf(m.seekG);
        if (q < 0 || !seg[q].alive) { m.mode = 'direct'; m.seekG = null; }
      }
    }
  }
  /** 직진 몹 → 가장 가까운 길 점(그 점에서 살아 있는 칸이 나가고, 떠난 자리보다 뒤쪽)이 rejoinR 안이면 거기로 걸어가 길로 복귀 */
  function rejoin(st) {
    var pts = st.path.pts, seg = st.path.seg;
    for (var i = 0; i < st.mobs.length; i++) {
      var m = st.mobs[i]; if (m.mode !== 'direct' || m.hp <= 0) continue;
      // 떠난 점 = 막힌 칸 번호(leftEnd 1) 또는 마지막 칸 + 1(길 끝, leftEnd 2) → 그보다 뒤 점에만. 막힌 칸이 새 획에 덮여 없어졌으면 어디든
      var li = m.leftG ? seg.indexOf(m.leftG) : -1, from = li < 0 ? 0 : li + (m.leftEnd || 1), best = -1, bd = C.rejoinR + 0.001;
      for (var j = Math.max(0, from); j < seg.length; j++) {
        if (!seg[j].alive) continue;
        var d = dist(m.x, m.y, pts[j].x, pts[j].y);
        if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0) { m.mode = 'seek'; m.seekG = seg[best]; st.events.push({ type: 'rejoin', x: m.x, y: m.y }); }
    }
  }
  function aliveLen(st) { var s = 0; st.path.seg.forEach(function (g) { if (g.alive) s += g.len; }); return s; }
  function runLen(st) { return st.run[st.b]; }
  function endPoint(st) { return st.path.pts[st.b]; }
  function unlocked(st, col) { return st.wave >= C.crayon[col].unlock; }
  function canStart(st, x, y) {
    if (st.over || st.complete || st.chalk < 1) return false;
    var e = endPoint(st); return dist(x, y, e.x, e.y) <= C.startR;
  }
  /** 되돌리기용: 칸 객체는 그대로 두고 값만 적어 둔다 (몹이 기억한 칸이 되돌린 뒤에도 같은 칸이게) */
  function snapshot(st) { return { pts: st.path.pts.map(function (p) { return { x: p.x, y: p.y }; }), seg: st.path.seg.slice(), vals: st.path.seg.map(function (g) { return { alive: g.alive, color: g.color, len: g.len, paid: g.paid, gap: g.gap }; }), chalk: st.chalk, mixes: st.mixes.slice(), ledger: { spent: st.ledger.spent, refunded: st.ledger.refunded, recharged: st.ledger.recharged } }; }

  function strokeBegin(st, x, y, color) {
    if (!canStart(st, x, y)) return false;
    if (!C.crayon[color] || color === 'p' || !unlocked(st, color)) color = 'w';
    var e = endPoint(st);
    st.stroke = { color: color, pts: [{ x: e.x, y: e.y }], segs: [], snap: snapshot(st), last: { x: e.x, y: e.y } };
    return true;
  }
  /** 손가락(보정된 점) 위치 → 6px 간격으로 점을 내고 분필을 쓴다. 집에 닿으면 자동으로 끝냄 → 'home' 돌려줌 */
  function strokeAdd(st, x, y) {
    var S = st.stroke; if (!S) return false;
    var F = C.field;
    x = Math.max(F.x + 4, Math.min(F.x + F.w - 4, x)); y = Math.max(F.y + 4, Math.min(F.y + F.h - 4, y));
    var p = S.pts[S.pts.length - 1], d = dist(p.x, p.y, x, y);
    while (d >= C.step && st.chalk > 0.01) {
      var stepLen = Math.min(C.step, st.chalk), k = stepLen / d;
      var q = { x: p.x + (x - p.x) * k, y: p.y + (y - p.y) * k };
      S.pts.push(q); S.segs.push({ alive: true, color: S.color, len: stepLen, paid: stepLen });
      st.chalk -= stepLen; st.ledger.spent += stepLen;
      if (st.chalk < 0.01) st.chalk = 0;
      p = q; d = dist(p.x, p.y, x, y);
      if (dist(q.x, q.y, C.home.x, C.home.y) <= C.homeR) { strokeEnd(st); return 'home'; }
    }
    return true;
  }
  function addSeg(st, list, a, b, color) {
    var len = dist(a.x, a.y, b.x, b.y), paid = Math.min(len, st.chalk);
    st.chalk -= paid; st.ledger.spent += paid;
    list.push({ alive: true, color: color, len: len, paid: paid });
  }
  function refundSeg(st, g) { if (g.alive && g.paid > 0) { st.chalk += g.paid; st.ledger.refunded += g.paid; } }
  /** 획 마치기 → 길에 이어 붙임. 돌려줌 = 'home' | 'join' | 'open' | false(너무 짧음) */
  function strokeEnd(st) {
    var S = st.stroke; if (!S) return false;
    st.stroke = null;
    if (S.pts.length < 2) { return false; }
    var path = st.path, b = st.b, pts = path.pts, seg = path.seg, end = S.pts[S.pts.length - 1];
    var holed = false;   // (v0.3) 비가 지운 칸(gap 아닌 죽은 칸)이 남아 있던 길을 다시 이음 → 「딩」
    for (i = b; i < seg.length; i++) if (!seg[i].alive && !seg[i].gap) { holed = true; break; }
    var nPts = pts.slice(0, b + 1).concat(S.pts.slice(1)), nSeg = seg.slice(0, b).concat(S.segs), how = 'open', i;
    var firstNew = b;  // 새 칸 시작 번호
    if (dist(end.x, end.y, C.home.x, C.home.y) <= C.homeR) {
      addSeg(st, nSeg, end, C.home, S.color); nPts.push({ x: C.home.x, y: C.home.y });
      for (i = b; i < seg.length; i++) refundSeg(st, seg[i]);
      how = 'home';
    } else {
      var best = -1, bd = C.joinR + 0.001;
      for (i = b + 1; i < pts.length; i++) {
        if (!((i < seg.length && seg[i].alive) || (seg[i - 1] && seg[i - 1].alive))) continue;   // 살아 있는 칸에 붙은 점만
        var dd = dist(end.x, end.y, pts[i].x, pts[i].y);
        if (dd < bd) { bd = dd; best = i; }
      }
      if (best > 0) {
        for (i = b; i < best; i++) refundSeg(st, seg[i]);
        if (bd > 0.5) { addSeg(st, nSeg, end, pts[best], S.color); nPts.push({ x: pts[best].x, y: pts[best].y }); }
        nPts = nPts.concat(pts.slice(best + 1)); nSeg = nSeg.concat(seg.slice(best));
        how = 'join';
      } else if (b + 1 < pts.length) {
        // 뒤쪽 길은 그대로 남김: 빈 칸(gap) 하나로 잇는다 (몹은 여기서 집으로 직선)
        nSeg.push({ alive: false, color: 'w', len: dist(end.x, end.y, pts[b + 1].x, pts[b + 1].y), paid: 0, gap: true });
        nPts = nPts.concat(pts.slice(b + 1)); nSeg = nSeg.concat(seg.slice(b + 1));
      }
    }
    path.pts = nPts; path.seg = nSeg;
    var nNew = S.segs.length + (how === 'home' || (how === 'join' && bd > 0.5) ? 1 : 0);
    st.undo = st.undoLeft > 0 ? S.snap : null; st.undoRain = false;
    mixCheck(st, firstNew, firstNew + nNew);
    recompute(st); rejoin(st);
    st.events.push({ type: 'stroke', how: how, color: S.color, fixed: holed && (how === 'join' || how === 'home'), x: end.x, y: end.y });
    return how;
  }
  /** 되돌리기 (웨이브당 1회, 「지우개 하나 더」면 2회): 마지막 획을 없애고 그 획에 쓴 분필을 돌려줌. 비가 오면 되돌릴 수 없음 */
  function undo(st) {
    if (!st.undo || st.undoLeft <= 0 || st.stroke) return false;
    var s = st.undo;
    s.seg.forEach(function (g, i) { var v = s.vals[i]; g.alive = v.alive; g.color = v.color; g.len = v.len; g.paid = v.paid; g.gap = v.gap; });
    st.path.pts = s.pts; st.path.seg = s.seg; st.chalk = s.chalk; st.mixes = s.mixes;
    st.ledger.spent = s.ledger.spent; st.ledger.refunded = s.ledger.refunded;   // 그 획이 없었던 것처럼 (쓴 분필 그대로 돌려받음)
    st.undo = null; st.undoLeft--; st.undoUsed = st.undoLeft <= 0;
    recompute(st); rejoin(st);
    st.events.push({ type: 'undo' });
    return true;
  }

  function segInter(a, b, c, d) {
    var r1x = b.x - a.x, r1y = b.y - a.y, r2x = d.x - c.x, r2y = d.y - c.y, den = r1x * r2y - r1y * r2x;
    if (Math.abs(den) < 1e-9) return null;
    var t = ((c.x - a.x) * r2y - (c.y - a.y) * r2x) / den, u = ((c.x - a.x) * r1y - (c.y - a.y) * r1x) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: a.x + r1x * t, y: a.y + r1y * t };
  }
  /** 새 칸 [i0, i1) 이 빨강↔파랑으로 다른 칸과 교차하면 교차점 앞뒤 mixReach 칸을 보라로. 결정적(번호 순서대로) */
  function mixCheck(st, i0, i1) {
    var pts = st.path.pts, seg = st.path.seg, R = C.mixReach;
    function other(c) { return c === 'r' ? 'b' : c === 'b' ? 'r' : null; }
    var hits = [];
    for (var i = i0; i < i1 && i < seg.length; i++) {
      var ci = seg[i].color, want = other(ci);
      if (!want || !seg[i].alive) continue;
      for (var j = 0; j < seg.length; j++) {
        if (Math.abs(j - i) <= 1 || !seg[j].alive || (seg[j].color !== want && seg[j].color !== 'p')) continue;
        var x = segInter(pts[i], pts[i + 1], pts[j], pts[j + 1]);
        if (x) hits.push({ i: i, j: j, x: x.x, y: x.y });
      }
    }
    hits.forEach(function (h) {
      [h.i, h.j].forEach(function (k) {
        for (var q = k - R; q <= k + R; q++) if (q >= 0 && q < seg.length && seg[q].alive && seg[q].color !== 'w') seg[q].color = 'p';
      });
      if (!st.mixes.some(function (m) { return dist(m.x, m.y, h.x, h.y) < 14; })) {
        st.mixes.push({ x: Math.round(h.x * 10) / 10, y: Math.round(h.y * 10) / 10 });
        st.events.push({ type: 'mix', x: h.x, y: h.y });
      }
    });
  }

  /** 길 위 길이 위치 s → 좌표, 칸 번호 */
  function posAt(st, s, hint) {
    var run = st.runAll, b = st.path.seg.length, pts = st.path.pts;
    if (b === 0) return { x: pts[0].x, y: pts[0].y, i: -1 };
    var i = Math.max(0, Math.min(b - 1, hint | 0));
    while (i > 0 && run[i] > s) i--;
    while (i < b - 1 && run[i + 1] < s) i++;
    var g = st.path.seg[i], k = g.len > 0 ? Math.max(0, Math.min(1, (s - run[i]) / g.len)) : 0;
    return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k, i: i };
  }

  // ───── 포탑 ─────
  function turretCheck(st, x, y) {
    var F = C.field;
    if (x < F.x + 14 || x > F.x + F.w - 14 || y < F.y + 14 || y > F.y + F.h - 14) return 'out';
    if (dist(x, y, C.home.x, C.home.y) < 30 || dist(x, y, C.spawn.x, C.spawn.y) < 24) return 'out';
    for (var k = 0; k < st.turrets.length; k++) if (dist(x, y, st.turrets[k].x, st.turrets[k].y) < C.turretGap) return 'crowd';
    var pts = st.path.pts, seg = st.path.seg, near = dist(x, y, C.spawn.x, C.spawn.y) <= C.turretNear + 10;
    for (var i = 0; i < pts.length; i++) {
      var alive = (i < seg.length && seg[i].alive) || (i > 0 && seg[i - 1].alive);
      if (!alive) continue;
      var d = dist(x, y, pts[i].x, pts[i].y);
      if (d < C.turretOffPath) return 'onpath';
      if (d <= C.turretNear) near = true;
    }
    return near ? 'ok' : 'far';
  }
  function placeTurret(st, x, y, type, free) {
    if (!C.turrets[type]) return 'bad';
    if (!free && st.tokens <= 0) return 'tokens';
    var why = free ? 'ok' : turretCheck(st, x, y);
    if (why !== 'ok') return why;
    if (!free) st.tokens--;
    st.turrets.push({ x: x, y: y, type: type, cd: 0, rot: ((x * 7 + y * 13) % 30 - 15) * Math.PI / 180, id: st.nextId++ });
    st.events.push({ type: 'turret', x: x, y: y });
    return 'ok';
  }

  // ───── 몹 ─────
  /** 직선 모드로. dead = 막힌 칸(그 칸 객체, 길 끝이면 마지막 칸) → 복귀는 그 뒤쪽 점에만 (같은 구멍으로 되돌아가 맴돌지 않게) */
  function toDirect(st, m, dead) { m.mode = 'direct'; m.g = null; m.seekG = null; if (dead) { m.leftG = dead; m.leftEnd = 1; } }
  function spawnMob(st, kind) {
    var T = C.mobs[kind], hp = T.hp + Math.round(C.hpPerWave[st.wave - 1] * (st.firstTime ? C.firstHpK : 1));   // 처음 하는 사람 첫 판은 체력 덜 오름
    if (st.wave === 1 && st.spawnIdx === 0) hp = C.firstMobHp;
    var g0 = st.path.seg[0];
    var m = { id: st.nextId++, kind: kind, hp: hp, max: hp, s: 0, si: 0, k: 0, g: g0, hops: 0, hopT: 0, x: C.spawn.x, y: C.spawn.y, mode: 'path', slow: 0, hurt: 0, age: 0, leftG: null, leftEnd: null, seekG: null };
    if (!g0 || !g0.alive) { m.mode = 'direct'; m.g = null; }
    st.mobs.push(m);
  }
  /** src = 'basic' | 'big' (포탑 명중, v0.3.2 손맛 이벤트용) · 없으면 길·비 피해 */
  function hurt(st, m, dmg, flash, src) {
    if (m.hp <= 0) return;
    m.hp -= dmg; if (flash) m.hurt = 0.15;
    if (m.hp <= 1e-6) {
      m.hp = 0; st.kills++;
      if (st.firstKillAt < 0) st.firstKillAt = st.time;
      st.events.push({ type: 'kill', x: m.x, y: m.y, kind: m.kind, color: m.mode === 'path' && m.g ? m.g.color : 'w', src: src || null });
    }
  }
  function moveMob(st, m, dt) {
    var T = C.mobs[m.kind], v = T.speed * (st.hurry || 1), on = null, seg = st.path.seg, pts = st.path.pts, ra = st.runAll;
    m.age += dt;
    if (st.wet > 0) v *= C.pickFx.puddleSlow;   // 「미끄러운 물웅덩이」: 비 온 뒤 잠깐 모두 느릿
    if (st.mods.wetDps > 0 && st.stains.length && inStain(st, m.x, m.y)) hurt(st, m, st.mods.wetDps * dt);   // 「젖은 분필」: 비가 지운 얼룩 위 따끔
    if (m.mode === 'path') {
      var i = m.si, g = seg[i];
      if (!g || g !== m.g || !g.alive) { toDirect(st, m, g && !g.alive ? g : null); return; }
      on = g.color;
      if (on === 'b' || on === 'p') v *= C.crayon.b.slow;
      if (on === 'r' || on === 'p') hurt(st, m, C.crayon.r.dps * st.mods.red * dt);
      m.slow = (on === 'b' || on === 'p') ? 1 : 0; m.burn = (on === 'r' || on === 'p') ? 1 : 0;
      m.s += v * dt;
      while (m.s >= ra[i + 1]) {
        i++;
        if (T.hop && i < seg.length && st.hop[i] >= 0 && seg[i].alive && m.hops < C.hop.max) {   // 지그재그 낙서: 가까운 뒤쪽 길로 폴짝
          var hj = st.hop[i]; m.hops++;
          m.x = pts[i].x; m.y = pts[i].y; m.mode = 'seek'; m.seekG = seg[hj]; m.g = null; m.hopT = 0.35;
          st.events.push({ type: 'hop', x: m.x, y: m.y, tx: pts[hj].x, ty: pts[hj].y });
          return;
        }
        if (i >= seg.length || !seg[i].alive) {   // 길 끝 또는 끊긴 칸: 그 점에서 집으로 직선 (길 끝이 집 문이면 도착)
          m.s = ra[i]; m.x = pts[i].x; m.y = pts[i].y;
          if (i >= seg.length && dist(m.x, m.y, C.home.x, C.home.y) < 1) { arrive(st, m); return; }
          toDirect(st, m, i < seg.length ? seg[i] : seg[i - 1]);
          if (i >= seg.length) m.leftEnd = 2;
          return;
        }
      }
      g = seg[i]; m.si = i; m.g = g; m.k = g.len > 0 ? (m.s - ra[i]) / g.len : 0;
      m.x = pts[i].x + (pts[i + 1].x - pts[i].x) * m.k; m.y = pts[i].y + (pts[i + 1].y - pts[i].y) * m.k;
    } else if (m.mode === 'seek') {   // 다시 이어진 길로 걸어감 (또는 폴짝 건너뜀)
      m.slow = 0; m.burn = 0; if (m.hopT > 0) { m.hopT -= dt; v *= C.hop.speed; }
      var q = seg.indexOf(m.seekG);
      if (q < 0 || !seg[q].alive) { m.mode = 'direct'; m.seekG = null; return; }
      var tx = pts[q].x - m.x, ty = pts[q].y - m.y, td = Math.sqrt(tx * tx + ty * ty);
      if (td <= v * dt + 0.5) { m.x = pts[q].x; m.y = pts[q].y; m.mode = 'path'; m.si = q; m.g = seg[q]; m.k = 0; m.s = ra[q]; m.seekG = null; m.hopT = 0; }
      else { m.x += tx / td * v * dt; m.y += ty / td * v * dt; }
    } else {
      m.slow = 0; m.burn = 0;
      var dx = C.home.x - m.x, dy = C.home.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d <= v * dt + 2) { arrive(st, m); return; }
      m.x += dx / d * v * dt; m.y += dy / d * v * dt;
    }
  }
  function arrive(st, m) {
    if (m.hp <= 0) return;
    m.hp = 0; m.arrived = true; st.hp = Math.max(0, st.hp - 1); st.waveHit++;
    st.events.push({ type: 'hit', x: C.home.x, y: C.home.y });
  }
  /** 집까지 남은 길(가까울수록 먼저 쏨) */
  function leftTo(st, m) {
    if (m.mode !== 'path') return dist(m.x, m.y, C.home.x, C.home.y);
    var k = st.brk[m.si] == null ? st.path.seg.length : st.brk[m.si], p = st.path.pts[k];
    return (st.runAll[k] - m.s) + dist(p.x, p.y, C.home.x, C.home.y);
  }

  function stepTurrets(st, dt) {
    for (var k = 0; k < st.turrets.length; k++) {
      var t = st.turrets[k], T = C.turrets[t.type];
      t.cd -= dt; if (t.cd > 0) continue;
      var tgt = null, bl = 1e9;
      for (var i = 0; i < st.mobs.length; i++) {
        var m = st.mobs[i]; if (m.hp <= 0) continue;
        if (dist(t.x, t.y, m.x, m.y) > T.range * st.mods.range) continue;
        var l = leftTo(st, m); if (l < bl) { bl = l; tgt = m; }
      }
      if (!tgt) { t.cd = 0; continue; }
      t.cd = T.rate * st.mods.rate; t.aim = Math.atan2(tgt.y - t.y, tgt.x - t.x);
      st.shots.push({ x: t.x, y: t.y, to: tgt.id, tx: tgt.x, ty: tgt.y, type: t.type, life: 1.5 });
      st.events.push({ type: 'shot', kind: t.type });
    }
    for (var s = st.shots.length - 1; s >= 0; s--) {
      var sh = st.shots[s], TT = C.turrets[sh.type], mm = null;
      for (var j = 0; j < st.mobs.length; j++) if (st.mobs[j].id === sh.to) { mm = st.mobs[j]; break; }
      if (mm && mm.hp > 0) { sh.tx = mm.x; sh.ty = mm.y; }
      var dx = sh.tx - sh.x, dy = sh.ty - sh.y, d = Math.sqrt(dx * dx + dy * dy), sp = TT.speed * dt;
      sh.life -= dt;
      if (d <= sp + 3) {
        if (TT.splash > 0) {
          for (j = 0; j < st.mobs.length; j++) { var o = st.mobs[j]; if (o.hp > 0 && dist(o.x, o.y, sh.tx, sh.ty) <= TT.splash) { st.events.push({ type: 'thit', x: o.x, y: o.y, big: true }); hurt(st, o, TT.dmg, true, sh.type); } }
          st.events.push({ type: 'boom', x: sh.tx, y: sh.ty, r: TT.splash });
        } else if (mm && mm.hp > 0) { st.events.push({ type: 'thit', x: mm.x, y: mm.y, big: sh.type === 'big' }); hurt(st, mm, TT.dmg, true, sh.type); }   // (v0.3.2) 명중 이벤트: 같은 프레임 번쩍임
        st.shots.splice(s, 1);
      } else if (sh.life <= 0) st.shots.splice(s, 1);
      else { sh.x += dx / d * sp; sh.y += dy / d * sp; }
    }
  }

  // ───── 비 ─────
  function rainOn(st, w) { return w >= st.rainFrom && w <= C.waves; }
  /** 웨이브 w 의 비 원 목록 (예고와 실제 모두 이 함수 하나) */
  function rainFor(st, w) {
    if (!rainOn(st, w)) return [];
    var k = st.mods.rainR, list = st.plan.rain[w - 1];
    return k === 1 ? list : list.map(function (o) { return { x: o.x, y: o.y, r: Math.round(o.r * k) }; });
  }
  /** 지금 화면에 보여 줄 예고: 이번 웨이브 비가 아직 안 왔으면 이번 것, 왔으면 다음 웨이브 것 (1턴 전부터 보임) */
  function forecast(st) {
    if (st.over) return { wave: 0, list: [] };
    if (!st.rained && rainFor(st, st.wave).length) return { wave: st.wave, list: rainFor(st, st.wave) };
    return { wave: st.wave + 1, list: rainFor(st, st.wave + 1) };
  }
  /** 비가 지운 자리(얼룩): 지운 칸 가운데 점 목록 — 다음 웨이브 끝까지 남는다 */
  function inStain(st, x, y) { var R2 = C.wetR * C.wetR; for (var i = 0; i < st.stains.length; i++) { var o = st.stains[i], dx = o.x - x, dy = o.y - y; if (dx * dx + dy * dy <= R2) return true; } return false; }
  function inRain(list, x, y) { for (var i = 0; i < list.length; i++) if (dist(x, y, list[i].x, list[i].y) <= list[i].r) return true; return false; }
  function doRain(st) {
    st.rained = true;
    var list = rainFor(st, st.wave);
    if (!list.length) return;
    if (st.stroke) strokeEnd(st);
    var pts = st.path.pts, seg = st.path.seg, erased = [], back = 0, before = st.chalk;
    for (var i = 0; i < seg.length; i++) {
      var g = seg[i]; if (!g.alive) continue;
      var mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      if (inRain(list, mx, my)) {
        var give = g.paid * st.mods.refund;   // 「물받이」: 지운 분필 × pickFx.bucket (170%)
        st.ledger.extra = (st.ledger.extra || 0) + (give - g.paid);   // 돌려받은 것 중 원래 쓴 것보다 많은 몫 = 새로 받은 분필
        back += give; st.chalk += give; st.ledger.refunded += give; g.alive = false; erased.push({ x: mx, y: my, len: g.len, paid: give, i: i, ax: pts[i].x, ay: pts[i].y, bx: pts[i + 1].x, by: pts[i + 1].y, color: g.color });
      }
    }
    if (st.mods.puddle > 0) st.wet = st.mods.puddle;
    if (erased.length) {
      st.wetCount++;
      erased.forEach(function (e) { st.stains.push({ x: e.x, y: e.y, ax: e.ax, ay: e.ay, bx: e.bx, by: e.by, wave: st.wave }); });
      if (st.mods.wetBoom > 0) {   // 「젖은 분필」: 지워지는 순간 분필 폭발 (낙서마다 한 번)
        for (var q = 0; q < st.mobs.length; q++) {
          var mm = st.mobs[q]; if (mm.hp <= 0) continue;
          for (var z = 0; z < erased.length; z++) if (dist(mm.x, mm.y, erased[z].x, erased[z].y) <= C.wetBoomR) { hurt(st, mm, st.mods.wetBoom, true); break; }
        }
        st.events.push({ type: 'wetboom', list: erased });
      }
    }
    st.undoRain = !!st.undo; st.undo = null;   // 비가 오면 되돌리기 못 함 (지운 분필이 살아나지 않게) → 취소 누르면 「비가 지운 획은 되돌릴 수 없어요」
    st.mixes = st.mixes.filter(function (m) { return !inRain(list, m.x, m.y); });
    st.rainLog.push({ wave: st.wave, list: list, erased: erased, back: back, chalkBefore: before, chalkAfter: st.chalk });
    recompute(st);
    st.events.push({ type: 'rain', list: list, erased: erased, back: back });
  }

  // ───── 진행 ─────
  function drawSec(st) { return st.wave === 1 ? C.drawSecFirst : C.drawSec; }
  function go(st) { if (st.phase !== 'draw' || st.over) return false; st.phase = 'go'; st.t = 0; st.spawnIdx = 0; st.spawnT = 0; st.rained = false; st.events.push({ type: 'go', wave: st.wave }); return true; }
  function logWave(st, lost) {
    if (st.waveLog.length && st.waveLog[st.waveLog.length - 1].wave === st.wave) return;
    st.waveLog.push({ wave: st.wave, rain: rainFor(st, st.wave).length, hit: st.waveHit, lost: !!lost });
    st.waveHit = 0;
  }
  function nextWave(st) {
    logWave(st, false);
    if (st.wave >= C.waves) { finish(st, st.hp > 0); return; }
    var done = st.wave;
    st.wave++; st.phase = 'draw'; st.t = 0; st.rained = false; st.wet = 0;
    st.stains = st.stains.filter(function (o) { return o.wave >= done; });   // 얼룩: 다음 웨이브 끝까지
    var add = Math.min(st.chalkMax * st.mods.recharge, Math.max(0, st.chalkMax - st.chalk));
    st.chalk += add; st.ledger.recharged += add;
    st.tokens += C.turretGain[st.wave - 1] | 0;
    // (v0.3) 분필 아낀 상: 웨이브가 끝났을 때(충전 전) 통에 saveStar.at 이상 남아 있으면 별 스티커 +1 (판마다 saveStar.max 장까지) → 짧은 길의 보상
    if (C.saveStar.max > 0 && (st.saveStars | 0) < C.saveStar.max && st.chalk - add >= st.chalkMax * C.saveStar.at) { st.saveStars = (st.saveStars | 0) + 1; st.tokens++; st.events.push({ type: 'saveStar' }); }
    st.undo = null; st.undoLeft = st.mods.undoN; st.undoUsed = false; st.undoRain = false;
    if (C.pickAfter.indexOf(done) >= 0) { st.phase = 'pick'; st.pick = { after: done, cards: pickCards(st, done) }; st.events.push({ type: 'pick', after: done }); }
    st.events.push({ type: 'wave', wave: st.wave, unlock: st.wave === C.crayon.r.unlock ? 'r' : st.wave === C.crayon.b.unlock ? 'b' : null });
    var fc = rainFor(st, st.wave + 1);
    if (fc.length) st.events.push({ type: 'forecast', wave: st.wave + 1 });
  }
  // ───── 3택1 강화 ─────
  /** 웨이브 after 가 끝난 뒤 카드 3장: 공격·길·비 축마다 1장. 시드 난수(데일리 = 모두 같은 카드), 이미 고른 카드는 빼고 */
  function pickCards(st, after) {
    var R = rng(((st.seed ^ 0x5bd1e995) + after * 7919) >>> 0), out = [];
    ['atk', 'path', 'rain'].forEach(function (ax) {
      // (v0.3) 공격 카드는 다시 나올 수 있음(두 번째는 효과 70%), 길·비 카드는 고른 것 빼고
      var pool = C.picks[ax].filter(function (c) { return ax === 'atk' || st.picks.indexOf(c.id) < 0; });
      var c = pool[Math.floor(R() * pool.length)], again = st.picks.indexOf(c.id) >= 0;
      out.push({ id: c.id, axis: ax, name: c.name, desc: again ? c.desc2 || c.desc : c.desc, icon: c.icon, again: again, num: again ? c.num2 || c.num : c.num });
    });
    for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }   // 자리 섞기 (시드 → 데일리 모두 같음)
    return out;
  }
  function choose(st, idx) {
    if (st.phase !== 'pick' || !st.pick) return false;
    var c = st.pick.cards[idx]; if (!c) return false;
    var X = C.pickFx, M = st.mods, k = st.picks.indexOf(c.id) >= 0 ? X.again : 1;   // 같은 공격 카드 두 번째 = 효과 70%
    if (c.id === 'rapid') M.rate *= 1 - (1 - X.rapid) * k;
    else if (c.id === 'hot') M.red *= 1 + (X.hot - 1) * k;
    else if (c.id === 'scope') M.range *= 1 + (X.scope - 1) * k;
    else if (c.id === 'long') { var add = st.chalkMax * (X.long - 1); st.chalkMax += add; st.chalk += add; st.ledger.recharged += add; M.red *= X.longRed; }
    else if (c.id === 'eraser') { M.undoN = X.eraser; st.undoLeft = X.eraser; }
    else if (c.id === 'refill') M.recharge = X.refill;
    else if (c.id === 'umbrella') M.rainR *= X.umbrella;
    else if (c.id === 'bucket') { M.refund = X.bucket; st.tokens += X.bucketStar; }
    else if (c.id === 'puddle') M.puddle = X.puddle;
    else if (c.id === 'wetchalk') { M.wetBoom = X.wetBoom; M.wetDps = X.wetDps; }
    st.picks.push(c.id); st.pick = null; st.phase = 'draw'; st.t = 0;
    st.events.push({ type: 'picked', id: c.id, axis: c.axis });
    var fc = rainFor(st, st.wave + 1);
    if (fc.length) st.events.push({ type: 'forecast', wave: st.wave + 1 });
    return true;
  }

  function finish(st, win) {
    st.over = true; st.win = win; st.phase = 'over'; st.stroke = null;
    // (v0.3) 점수 = 처치 + HP × 5 + 분필 절약(남은 분필 % × chalkBonusK) → 만점 동점을 깬다
    // 진 판은 지킨 웨이브만큼만 (일찍 져서 분필이 남은 판이 절약 점수를 다 받지 않게)
    st.chalkBonus = Math.round(savedPct(st) * C.chalkBonusK * (win ? 1 : (st.wave - 1) / C.waves));
    st.score = st.kills + st.hp * C.hpBonus + st.chalkBonus;
    st.events.push({ type: 'over', win: win });
  }
  function step(st, dt) {
    if (st.over) return;
    if (st.phase === 'pick') return;   // 카드 고르는 동안 시간이 흐르지 않음
    st.time += dt; st.t += dt;
    if (st.wet > 0) st.wet = Math.max(0, st.wet - dt);
    if (st.phase === 'draw') {
      if (st.t >= drawSec(st)) go(st);
    } else if (st.phase === 'go') {
      var order = st.plan.mobs[st.wave - 1];
      st.spawnT -= dt;
      if (st.spawnIdx < order.length && st.spawnT <= 0) { spawnMob(st, order[st.spawnIdx]); st.spawnIdx++; st.spawnT = C.spawnGap[st.wave - 1]; }
      if (!st.rained && st.t >= C.rainAt) doRain(st);
    }
    for (var i = 0; i < st.mobs.length; i++) if (st.mobs[i].hp > 0) moveMob(st, st.mobs[i], dt);
    stepTurrets(st, dt);
    for (i = st.mobs.length - 1; i >= 0; i--) { var m = st.mobs[i]; if (m.hurt > 0) m.hurt -= dt; if (m.hp <= 0) st.mobs.splice(i, 1); }
    if (st.hp <= 0) { logWave(st, true); finish(st, false); return; }   // 진 웨이브도 기록 (공유 글 💧)
    if (st.phase === 'go' && st.rained && st.spawnIdx >= st.plan.mobs[st.wave - 1].length && !st.mobs.length) nextWave(st);
  }
  /** 남은 분필 % — 비가 돌려준 분필로 통이 넘치면 100 보다 큰 값 그대로 (화면은 「100%+」) */
  function chalkPct(st) { return Math.round(100 * st.chalk / st.chalkMax); }
  /** (v0.3) 남은 분필 % (점수·공유) = 이 판에 받은 분필 전부(처음 통 + 웨이브 충전 + 긴 분필 + 물받이 덤) 중 안 쓰고 남은 몫. 0~100 */
  function savedPct(st) { var got = C.W * C.chalkK + st.ledger.recharged + (st.ledger.extra || 0); return got > 0 ? Math.max(0, Math.min(100, Math.round(100 * st.chalk / got))) : 0; }

  G.core = {
    rng: rng, dist: dist, plan: plan, newGame: newGame, step: step, go: go, drawSec: drawSec,
    canStart: canStart, strokeBegin: strokeBegin, strokeAdd: strokeAdd, strokeEnd: strokeEnd, undo: undo,
    turretCheck: turretCheck, placeTurret: placeTurret, unlocked: unlocked,
    rainFor: rainFor, forecast: forecast, inRain: inRain, inStain: inStain, posAt: posAt, endPoint: endPoint,
    aliveLen: aliveLen, runLen: runLen, chalkPct: chalkPct, savedPct: savedPct, recompute: recompute, rejoin: rejoin,
    pickCards: pickCards, choose: choose
  };
})(typeof window !== 'undefined' ? window : globalThis);

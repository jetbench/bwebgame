/* 버기 분필길 수비대 — DOM 없는 순수 규칙 (node 봇이 그대로 쓴다). 상태 = 객체 하나, 시드 난수.
 *
 * 길(path) = 점 목록 pts + 이웃 점 사이 칸 seg[i] (pts[i]→pts[i+1]) = {alive, color, len, paid}.
 *   첫 점 = 굴뚝. 몹은 굴뚝에서 길을 따라 길이 위치 s 로 간다.
 *   규칙 하나: **길이 끊긴 곳(죽은 칸 또는 길 끝)에 닿으면 거기서 집으로 직선**.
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
        } while (tries < 20 && list.some(function (o) { return dist(o.x, o.y, cx, cy) < o.r + r + 10; }));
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
      waveLog: [], waveHit: 0, over: false, win: false, score: 0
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
    // 길 위 몹: 끊긴 곳보다 앞이면 직선으로
    var end = run[b];
    for (var i = 0; i < st.mobs.length; i++) { var m = st.mobs[i]; if (m.mode === 'path' && m.s > end) toDirect(st, m); }
  }
  function aliveLen(st) { var s = 0; st.path.seg.forEach(function (g) { if (g.alive) s += g.len; }); return s; }
  function runLen(st) { return st.run[st.b]; }
  function endPoint(st) { return st.path.pts[st.b]; }
  function unlocked(st, col) { return st.wave >= C.crayon[col].unlock; }
  function canStart(st, x, y) {
    if (st.over || st.complete || st.chalk < 1) return false;
    var e = endPoint(st); return dist(x, y, e.x, e.y) <= C.startR;
  }
  function snapshot(st) { return { pts: st.path.pts.map(function (p) { return { x: p.x, y: p.y }; }), seg: st.path.seg.map(function (g) { return { alive: g.alive, color: g.color, len: g.len, paid: g.paid, gap: g.gap }; }), chalk: st.chalk, mixes: st.mixes.slice(), ledger: { spent: st.ledger.spent, refunded: st.ledger.refunded, recharged: st.ledger.recharged } }; }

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
    st.undo = st.undoUsed ? null : S.snap;
    mixCheck(st, firstNew, firstNew + nNew);
    recompute(st);
    st.events.push({ type: 'stroke', how: how });
    return how;
  }
  /** 되돌리기 (웨이브당 1회): 마지막 획을 없애고 그 획에 쓴 분필을 돌려줌. 비가 오면 되돌릴 수 없음 */
  function undo(st) {
    if (!st.undo || st.undoUsed || st.stroke) return false;
    var s = st.undo;
    st.path.pts = s.pts; st.path.seg = s.seg; st.chalk = s.chalk; st.mixes = s.mixes;
    st.ledger.spent = s.ledger.spent; st.ledger.refunded = s.ledger.refunded;   // 그 획이 없었던 것처럼 (쓴 분필 그대로 돌려받음)
    st.undo = null; st.undoUsed = true;
    recompute(st);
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
    var run = st.run, b = st.b, pts = st.path.pts;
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
  function toDirect(st, m) { m.mode = 'direct'; }
  function spawnMob(st, kind) {
    var T = C.mobs[kind], hp = T.hp + C.hpPerWave[st.wave - 1];
    if (st.wave === 1 && st.spawnIdx === 0) hp = C.firstMobHp;
    var m = { id: st.nextId++, kind: kind, hp: hp, max: hp, s: 0, si: 0, x: C.spawn.x, y: C.spawn.y, mode: 'path', slow: 0, hurt: 0, age: 0 };
    if (st.b === 0) m.mode = 'direct';
    st.mobs.push(m);
  }
  function hurt(st, m, dmg, flash) {
    if (m.hp <= 0) return;
    m.hp -= dmg; if (flash) m.hurt = 0.15;
    if (m.hp <= 1e-6) {
      m.hp = 0; st.kills++;
      if (st.firstKillAt < 0) st.firstKillAt = st.time;
      st.events.push({ type: 'kill', x: m.x, y: m.y, kind: m.kind });
    }
  }
  function moveMob(st, m, dt) {
    var T = C.mobs[m.kind], v = T.speed, on = null;
    m.age += dt;
    if (m.mode === 'path') {
      var p0 = posAt(st, m.s, m.si);
      if (p0.i >= 0) on = st.path.seg[p0.i].color;
      if (on === 'b' || on === 'p') v *= C.crayon.b.slow;
      if (on === 'r' || on === 'p') hurt(st, m, C.crayon.r.dps * dt);
      m.slow = (on === 'b' || on === 'p') ? 1 : 0; m.burn = (on === 'r' || on === 'p') ? 1 : 0;
      m.s += v * dt;
      var end = st.run[st.b];
      if (m.s >= end) {
        m.s = end; var pe = endPoint(st); m.x = pe.x; m.y = pe.y;
        if (st.complete) { arrive(st, m); return; }
        toDirect(st, m);
      } else { var p = posAt(st, m.s, m.si); m.si = Math.max(0, p.i); m.x = p.x; m.y = p.y; }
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
  function leftTo(st, m) { return m.mode === 'path' ? (st.run[st.b] - m.s) + dist(endPoint(st).x, endPoint(st).y, C.home.x, C.home.y) : dist(m.x, m.y, C.home.x, C.home.y); }

  function stepTurrets(st, dt) {
    for (var k = 0; k < st.turrets.length; k++) {
      var t = st.turrets[k], T = C.turrets[t.type];
      t.cd -= dt; if (t.cd > 0) continue;
      var tgt = null, bl = 1e9;
      for (var i = 0; i < st.mobs.length; i++) {
        var m = st.mobs[i]; if (m.hp <= 0) continue;
        if (dist(t.x, t.y, m.x, m.y) > T.range) continue;
        var l = leftTo(st, m); if (l < bl) { bl = l; tgt = m; }
      }
      if (!tgt) { t.cd = 0; continue; }
      t.cd = T.rate; t.aim = Math.atan2(tgt.y - t.y, tgt.x - t.x);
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
          for (j = 0; j < st.mobs.length; j++) { var o = st.mobs[j]; if (o.hp > 0 && dist(o.x, o.y, sh.tx, sh.ty) <= TT.splash) hurt(st, o, TT.dmg, true); }
          st.events.push({ type: 'boom', x: sh.tx, y: sh.ty, r: TT.splash });
        } else if (mm && mm.hp > 0) hurt(st, mm, TT.dmg, true);
        st.shots.splice(s, 1);
      } else if (sh.life <= 0) st.shots.splice(s, 1);
      else { sh.x += dx / d * sp; sh.y += dy / d * sp; }
    }
  }

  // ───── 비 ─────
  function rainOn(st, w) { return w >= st.rainFrom && w <= C.waves; }
  /** 웨이브 w 의 비 원 목록 (예고와 실제 모두 이 함수 하나) */
  function rainFor(st, w) { return rainOn(st, w) ? st.plan.rain[w - 1] : []; }
  /** 지금 화면에 보여 줄 예고: 이번 웨이브 비가 아직 안 왔으면 이번 것, 왔으면 다음 웨이브 것 (1턴 전부터 보임) */
  function forecast(st) {
    if (st.over) return { wave: 0, list: [] };
    if (!st.rained && rainFor(st, st.wave).length) return { wave: st.wave, list: rainFor(st, st.wave) };
    return { wave: st.wave + 1, list: rainFor(st, st.wave + 1) };
  }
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
      if (inRain(list, mx, my)) { back += g.paid; refundSeg(st, g); g.alive = false; erased.push({ x: mx, y: my, len: g.len, paid: g.paid }); }
    }
    st.undo = null;   // 비가 오면 되돌리기 못 함 (지운 분필이 살아나지 않게)
    st.mixes = st.mixes.filter(function (m) { return !inRain(list, m.x, m.y); });
    st.rainLog.push({ wave: st.wave, list: list, erased: erased, back: back, chalkBefore: before, chalkAfter: st.chalk });
    recompute(st);
    st.events.push({ type: 'rain', list: list, erased: erased, back: back });
  }

  // ───── 진행 ─────
  function drawSec(st) { return st.wave === 1 ? C.drawSecFirst : C.drawSec; }
  function go(st) { if (st.phase !== 'draw' || st.over) return false; st.phase = 'go'; st.t = 0; st.spawnIdx = 0; st.spawnT = 0; st.rained = false; st.events.push({ type: 'go', wave: st.wave }); return true; }
  function nextWave(st) {
    st.waveLog.push({ wave: st.wave, rain: rainFor(st, st.wave).length, hit: st.waveHit });
    st.waveHit = 0;
    if (st.wave >= C.waves) { finish(st, st.hp > 0); return; }
    st.wave++; st.phase = 'draw'; st.t = 0; st.rained = false;
    var add = Math.min(st.chalkMax * C.recharge, Math.max(0, st.chalkMax - st.chalk));
    st.chalk += add; st.ledger.recharged += add;
    st.tokens += C.turretGain[st.wave - 1] | 0; st.undo = null; st.undoUsed = false;
    st.events.push({ type: 'wave', wave: st.wave, unlock: st.wave === C.crayon.r.unlock ? 'r' : st.wave === C.crayon.b.unlock ? 'b' : null });
    var fc = rainFor(st, st.wave + 1);
    if (fc.length) st.events.push({ type: 'forecast', wave: st.wave + 1 });
  }
  function finish(st, win) {
    st.over = true; st.win = win; st.phase = 'over'; st.stroke = null;
    st.score = st.kills + st.hp * C.hpBonus;
    st.events.push({ type: 'over', win: win });
  }
  function step(st, dt) {
    if (st.over) return;
    st.time += dt; st.t += dt;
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
    if (st.hp <= 0) { finish(st, false); return; }
    if (st.phase === 'go' && st.rained && st.spawnIdx >= st.plan.mobs[st.wave - 1].length && !st.mobs.length) nextWave(st);
  }
  /** 남은 분필 % (비가 돌려준 분필로 통이 넘쳐도 100 까지만 보여 줌) */
  function chalkPct(st) { return Math.min(100, Math.round(100 * st.chalk / st.chalkMax)); }

  G.core = {
    rng: rng, dist: dist, plan: plan, newGame: newGame, step: step, go: go, drawSec: drawSec,
    canStart: canStart, strokeBegin: strokeBegin, strokeAdd: strokeAdd, strokeEnd: strokeEnd, undo: undo,
    turretCheck: turretCheck, placeTurret: placeTurret, unlocked: unlocked,
    rainFor: rainFor, forecast: forecast, inRain: inRain, posAt: posAt, endPoint: endPoint,
    aliveLen: aliveLen, runLen: runLen, chalkPct: chalkPct, recompute: recompute
  };
})(typeof window !== 'undefined' ? window : globalThis);

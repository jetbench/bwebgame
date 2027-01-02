/* 코스 만들기 (DOM 없음 → node 봇도 그대로 씀). 도시 데이터(cities.js)의 꼭짓점을 원호로 깎아 3m 간격 점으로 만들고,
 * 그 옆에 건물·가로등·나무·네온을 시드 난수로 놓는다(같은 도시 = 늘 같은 거리).
 * 점: {x, y, a(진행 방향), nx, ny(오른쪽 법선), k(곡률, +면 오른쪽으로 굽음), w(폭), s(누적 거리), tag} */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var STEP = 3;

  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(str) { var h = 0x811C9DC5; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
  function inPoly(x, y, p) {
    var c = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
      if (((p[i][1] > y) !== (p[j][1] > y)) && (x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) c = !c;
    }
    return c;
  }

  /** 꼭짓점 → 직선 + 원호 점열 (닫힌 코스). 시작 = 0번 꼭짓점 원호가 끝나는 곳 */
  function fillet(corners) {
    var n = corners.length, arcs = [];
    for (var i = 0; i < n; i++) {
      var A = corners[(i - 1 + n) % n], P = corners[i], B = corners[(i + 1) % n];
      var ux = P[0] - A[0], uy = P[1] - A[1], la = Math.hypot(ux, uy); ux /= la; uy /= la;
      var vx = B[0] - P[0], vy = B[1] - P[1], lb = Math.hypot(vx, vy); vx /= lb; vy /= lb;
      var cr = ux * vy - uy * vx, dot = ux * vx + uy * vy;
      var phi = Math.acos(Math.max(-1, Math.min(1, dot)));
      var r = P[2], t = r * Math.tan(phi / 2), tmax = Math.min(la, lb) * 0.48;
      if (t > tmax) { t = tmax; r = t / Math.tan(phi / 2); }
      var sx = P[0] - ux * t, sy = P[1] - uy * t, ex = P[0] + vx * t, ey = P[1] + vy * t;
      var side = cr >= 0 ? 1 : -1;      // y 아래 좌표: cross > 0 = 오른쪽(시계) 회전
      var nx = -uy * side, ny = ux * side;   // 회전 쪽 법선
      arcs.push({ sx: sx, sy: sy, ex: ex, ey: ey, cx: sx + nx * r, cy: sy + ny * r, r: r, phi: phi, side: side, a0: Math.atan2(uy, ux), opt: P[3] || {} });
    }
    var pts = [];
    function push(x, y, a, k, opt, cor) { pts.push({ x: x, y: y, a: a, k: k, opt: opt, cor: cor }); }
    for (var j = 0; j < n; j++) {
      var c0 = arcs[j], c1 = arcs[(j + 1) % n];
      // 0번 원호의 끝 → 직선 → 1번 원호
      var dx = c1.sx - c0.ex, dy = c1.sy - c0.ey, L = Math.hypot(dx, dy), m = Math.max(1, Math.round(L / STEP)), a = Math.atan2(dy, dx);
      for (var q = 0; q < m; q++) push(c0.ex + dx * q / m, c0.ey + dy * q / m, a, 0, c0.opt, -1);
      var arcLen = c1.r * c1.phi, ma = Math.max(2, Math.round(arcLen / STEP));
      for (var w = 0; w < ma; w++) {
        var f = w / ma, aa = c1.a0 + c1.side * c1.phi * f;
        // 원 위 점: 중심에서 (회전 반대 법선) 방향
        var px = c1.cx + Math.sin(aa) * c1.side * c1.r, py = c1.cy - Math.cos(aa) * c1.side * c1.r;
        push(px, py, aa, c1.side / c1.r, f < 0.5 ? c0.opt : c1.opt, (j + 1) % n);
      }
    }
    return pts;
  }

  function build(city) {
    var raw = fillet(city.corners), n = raw.length, baseW = city.width || 14;
    // 출발선 = 0번 꼭짓점 원호 끝에서 city.start(m) 앞 (첫 넓은 코너가 출발 5초 안에 오게)
    if (city.start) {
      var acc = 0, cut = 0;
      for (var r0 = 0; r0 < n - 1; r0++) { acc += Math.hypot(raw[r0 + 1].x - raw[r0].x, raw[r0 + 1].y - raw[r0].y); if (acc >= city.start) { cut = r0 + 1; break; } }
      raw = raw.slice(cut).concat(raw.slice(0, cut));
    }
    var pts = new Array(n), s = 0;
    for (var i = 0; i < n; i++) {
      var p = raw[i], q = raw[(i + 1) % n];
      var tag = p.opt.tag || 'street', w = p.opt.w || baseW;
      pts[i] = { x: p.x, y: p.y, a: p.a, nx: -Math.sin(p.a), ny: Math.cos(p.a), k: p.k, w: w, s: s, tag: tag, i: i, cor: p.cor, gim: p.opt.gim ? 1 : 0 };
      s += Math.hypot(q.x - p.x, q.y - p.y);
    }
    // (v0.4) 도시 기믹 구간: gimC = 그 꼭짓점 원호 + 앞뒤 m 미터
    city.corners.forEach(function (cr, ci) {
      var o = cr[3] || {}; if (!o.gimC) return;
      var mk = Math.round(o.gimC / STEP);
      for (var a0 = 0; a0 < n; a0++) if (pts[a0].cor === ci) for (var d0 = -mk; d0 <= mk; d0++) pts[((a0 + d0) % n + n) % n].gim = 1;
    });
    if (!city.gimmick) pts.forEach(function (p) { p.gim = 0; });
    // 폭 부드럽게 (바뀌는 곳 약 24m 에 걸쳐)
    for (var pass = 0; pass < 4; pass++) {
      var ws = pts.map(function (p) { return p.w; });
      for (var k = 0; k < n; k++) pts[k].w = (ws[(k - 2 + n) % n] + ws[(k - 1 + n) % n] + ws[k] * 2 + ws[(k + 1) % n] + ws[(k + 2) % n]) / 6;
    }
    var T = { city: city, pts: pts, n: n, L: s };
    // 기믹 구간 목록 [{s0, s1}] (s1 < s0 이면 출발선을 넘는 구간) · 헤어핀 코너 [{s0(원호 시작), sign}]
    T.gimZones = []; T.gimCorners = [];
    var z0 = -1;
    for (var zi = 0; zi < n; zi++) {
      var on = pts[zi].gim, prevOn = pts[(zi - 1 + n) % n].gim;
      if (on && !prevOn) z0 = zi;
      if (!on && prevOn && z0 >= 0) { T.gimZones.push({ s0: pts[z0].s, s1: pts[zi].s }); z0 = -1; }
      if (pts[zi].cor >= 0 && pts[zi].cor !== pts[(zi - 1 + n) % n].cor && (pts[zi].gim || pts[(zi + 2) % n].gim) && Math.abs(pts[zi].k) > 0.03) T.gimCorners.push({ s0: pts[zi].s, sign: pts[zi].k > 0 ? 1 : -1, i: zi });
    }
    if (z0 >= 0) { for (var zj = 0; zj < n; zj++) if (!pts[zj].gim) { T.gimZones.push({ s0: pts[z0].s, s1: pts[zj].s }); break; } }
    // 공간 격자 (20m 칸) → 가까운 점 찾기
    var cell = 20, grid = {};
    pts.forEach(function (p) { var key = Math.floor(p.x / cell) + ',' + Math.floor(p.y / cell); (grid[key] = grid[key] || []).push(p.i); });
    T.cell = cell; T.grid = grid;
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    pts.forEach(function (p) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); });
    T.box = { x0: minX, y0: minY, x1: maxX, y1: maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
    T.nearest = function (x, y, hint) { return nearest(T, x, y, hint); };
    T.at = function (sv) { return at(T, sv); };
    T.curvAhead = function (sv, dist) { return curvAhead(T, sv, dist); };
    T.limitSpeed = function (sv, lat, brake, dist, gimLat) { return limitSpeed(T, sv, lat, brake, dist, gimLat); };
    T.gimAt = function (sv) { return T.pts[at(T, sv).i].gim; };
    /** s 에서 앞으로 다음 기믹 구간 시작까지 거리 (구간 안이면 0, 없으면 1e9) */
    T.gimAhead = function (sv) { if (T.pts[at(T, sv).i].gim) return 0; var b = 1e9; T.gimZones.forEach(function (z) { var d = z.s0 - sv; if (d < 0) d += T.L; if (d < b) b = d; }); return b; };
    T.roadDist = function (x, y, extra) { return roadDist(T, x, y, extra); };
    scenery(T);
    return T;
  }

  /** 가장 가까운 점 (hint 가 있으면 그 둘레 ±40 점만) → {i, off(오른쪽 +), along, s} */
  function nearest(T, x, y, hint) {
    var pts = T.pts, n = T.n, best = -1, bd = 1e18, i, p, d;
    if (hint != null && hint >= 0) {
      for (var o = -40; o <= 40; o++) { i = ((hint + o) % n + n) % n; p = pts[i]; d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < bd) { bd = d; best = i; } }
      if (bd > 60 * 60) hint = null;
    }
    if (hint == null || hint < 0) { for (i = 0; i < n; i++) { p = pts[i]; d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < bd) { bd = d; best = i; } } }
    p = pts[best];
    var tx = Math.cos(p.a), ty = Math.sin(p.a), dx = x - p.x, dy = y - p.y;
    var along = dx * tx + dy * ty;
    // 점 사이 보간 (앞/뒤 점 쪽으로)
    var j = along >= 0 ? best : (best - 1 + n) % n, pj = pts[j], pk = pts[(j + 1) % n];
    var sx = pk.x - pj.x, sy = pk.y - pj.y, sl = Math.hypot(sx, sy) || 1, f = Math.max(0, Math.min(1, ((x - pj.x) * sx + (y - pj.y) * sy) / (sl * sl)));
    var cx = pj.x + sx * f, cy = pj.y + sy * f, ux = sx / sl, uy = sy / sl;
    var off = (x - cx) * -uy + (y - cy) * ux;
    var sv = pj.s + sl * f; if (sv >= T.L) sv -= T.L;
    return { i: best, off: off, s: sv, a: Math.atan2(uy, ux), nx: -uy, ny: ux, w: pj.w + (pk.w - pj.w) * f, tag: pj.tag, gim: pj.gim };
  }
  /** 거리 s 의 코스 위 자리 (보간) */
  function at(T, sv) {
    var L = T.L, n = T.n; sv = ((sv % L) + L) % L;
    var lo = 0, hi = n - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (T.pts[mid].s <= sv) lo = mid; else hi = mid - 1; }
    var p = T.pts[lo], q = T.pts[(lo + 1) % n], seg = (lo + 1 < n ? q.s : L) - p.s, f = seg > 0 ? (sv - p.s) / seg : 0;
    var a = p.a + angDiff(q.a, p.a) * f;
    return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, a: a, nx: -Math.sin(a), ny: Math.cos(a), w: p.w + (q.w - p.w) * f, k: p.k + (q.k - p.k) * f, i: lo, tag: p.tag };
  }
  /** s 부터 dist 앞까지 가장 큰 |곡률| 과 부호 */
  function curvAhead(T, sv, dist) {
    var p = at(T, sv), i = p.i, n = T.n, best = 0, sign = 0, steps = Math.ceil(dist / STEP);
    for (var k = 0; k < steps; k++) { var q = T.pts[(i + k) % n]; if (Math.abs(q.k) > best) { best = Math.abs(q.k); sign = q.k > 0 ? 1 : -1; } }
    return { k: best, sign: sign };
  }
  /** s 에서 낼 수 있는 속도: 앞 dist 안 코너마다 sqrt(lat/k) 에 제동 거리(v² = vc² + 2·brake·d)를 더해 가장 작은 값 */
  function limitSpeed(T, sv, lat, brake, dist, gimLat) {
    var p = at(T, sv), i = p.i, n = T.n, best = 1e9, steps = Math.ceil(dist / STEP);
    for (var k = 0; k < steps; k++) {
      var q = T.pts[(i + k) % n], ak = Math.abs(q.k); if (ak < 1e-4) continue;
      var vc2 = lat * (gimLat && q.gim ? gimLat : 1) / ak, d = k * STEP, v = Math.sqrt(vc2 + 2 * brake * d);
      if (v < best) best = v;
    }
    return best;
  }
  /** 점 (x,y) 에서 가장 가까운 도로 가장자리까지 거리 (음수 = 도로 안). 격자로 가까운 점만 */
  function roadDist(T, x, y, extra) {
    var c = T.cell, gx = Math.floor(x / c), gy = Math.floor(y / c), best = 1e9, R = Math.ceil(((extra || 0) + 20) / c) + 1;
    for (var a = -R; a <= R; a++) for (var b = -R; b <= R; b++) {
      var list = T.grid[(gx + a) + ',' + (gy + b)]; if (!list) continue;
      for (var k = 0; k < list.length; k++) { var p = T.pts[list[k]], d = Math.hypot(p.x - x, p.y - y) - p.w / 2; if (d < best) best = d; }
    }
    return best;
  }

  // ───── 거리 풍경 (시드 = 도시 id) ─────
  function scenery(T) {
    var city = T.city, S = city.scenery, R = rng(hash('buggi8:' + city.id)), pal = city.pal;
    var blds = [], lamps = [], trees = [], neons = [], props = [], rails = [];
    var grounds = city.grounds || [];
    function inGround(x, y, kind) { for (var i = 0; i < grounds.length; i++) if ((!kind || grounds[i].kind === kind) && inPoly(x, y, grounds[i].poly)) return grounds[i].kind; return null; }
    // 고가 구간에 가까운 바닥은 낮게 (도시가 발밑)
    function baseZ(x, y) {
      if (!S.elevDrop) return 0;
      var nr = T.nearest(x, y, null);
      return T.pts[nr.i].tag === 'elevated' ? -S.elevDrop : 0;
    }
    // 건물: 코스 양쪽으로 줄지어 (두 줄: 길가 + 뒤쪽)
    var sAcc = 0, pts = T.pts;
    for (var side = -1; side <= 1; side += 2) {
      for (var row = 0; row < 2; row++) {
        var sv = R() * 10;
        while (sv < T.L) {
          var p = T.at(sv), tag = p.tag;
          var fw = 10 + R() * 14;                        // 길 따라 폭
          var fd = S.depth[0] + R() * (S.depth[1] - S.depth[0]);
          if (tag === 'alley') { fw = 7 + R() * 6; fd = 8 + R() * 6; }
          var setback = p.w / 2 + 4 + row * (fd + 6) + (tag === 'elevated' ? 6 : 0);
          var cx = p.x + p.nx * side * (setback + fd / 2), cy = p.y + p.ny * side * (setback + fd / 2);
          var ok = !inGround(cx, cy) && T.roadDist(cx, cy, 30) > Math.max(fw, fd) * 0.72 + 2.5;
          if (ok && (tag !== 'bridge')) {
            var h;
            if (tag === 'alley' && row === 0) h = S.alleyH[0] + R() * (S.alleyH[1] - S.alleyH[0]);
            else h = S.hMin + Math.pow(R(), 1.6) * (S.hMax - S.hMin) * (row ? 1.15 : 0.85);
            var b = { x: cx, y: cy, a: p.a, hw: fw / 2, hd: fd / 2, h: h, z0: baseZ(cx, cy), col: pal.blds[(R() * pal.blds.length) | 0], apt: R() < (S.apt || 0), tank: R() < (S.tank || 0), seed: (R() * 1e9) | 0, side: side };
            b.lit = R();       // 밤 창문 켜짐 정도
            blds.push(b);
            // 네온 간판 (길 쪽 벽)
            if (row === 0 && R() < S.neon) {
              var nz = b.z0 + 4 + R() * Math.max(2, Math.min(h - 8, 18));
              neons.push({ x: cx - p.nx * side * (fd / 2 + 0.3), y: cy - p.ny * side * (fd / 2 + 0.3), a: p.a, z: nz, w: 3 + R() * 5, h: 2 + R() * 4, col: pal.neon[(R() * pal.neon.length) | 0], vert: R() < 0.5, side: side, ph: R() * 6 });
            }
          }
          sv += fw + S.gap * (0.6 + R() * 0.8);
        }
      }
    }
    // 가로등 (양쪽 번갈아) · 나무 · 다리 난간 기둥
    var lg = S.lampGap || 28;
    for (var ls = 6, idx = 0; ls < T.L; ls += lg, idx++) {
      var q = T.at(ls), sd = idx % 2 ? 1 : -1, off = q.w / 2 + 1.2;
      var lx = q.x + q.nx * sd * off, ly = q.y + q.ny * sd * off;
      if (T.roadDist(lx, ly, 4) < 0.6) continue;
      lamps.push({ x: lx, y: ly, a: q.a, side: sd, z0: 0, tag: q.tag });
    }
    if (S.tree) {
      for (var ts = 3; ts < T.L; ts += 9) {
        if (R() > S.tree) continue;
        var tq = T.at(ts), tsd = R() < 0.5 ? -1 : 1, toff = tq.w / 2 + 2.6;
        var tx = tq.x + tq.nx * tsd * toff, ty = tq.y + tq.ny * tsd * toff;
        if (tq.tag === 'bridge' || tq.tag === 'elevated' || inGround(tx, ty, 'water') || T.roadDist(tx, ty, 4) < 1.6) continue;
        trees.push({ x: tx, y: ty, r: 1.8 + R() * 1.2, h: 5 + R() * 3, z0: 0 });
      }
    }
    // 공원 안 나무
    grounds.forEach(function (g) {
      if (g.kind !== 'park') return;
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      g.poly.forEach(function (v) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); });
      var count = Math.min(70, ((x1 - x0) * (y1 - y0)) / 140) | 0;
      for (var t = 0; t < count; t++) {
        var px = x0 + R() * (x1 - x0), py = y0 + R() * (y1 - y0);
        if (!inPoly(px, py, g.poly) || T.roadDist(px, py, 6) < 3) continue;
        trees.push({ x: px, y: py, r: 2 + R() * 1.6, h: 5 + R() * 4, z0: 0 });
      }
    });
    // 먼 스카이라인 (큰 원 위, 실루엣만)
    var sky = [], cx0 = T.box.cx, cy0 = T.box.cy;
    for (var f = 0; f < 70; f++) {
      var ang = f / 70 * Math.PI * 2 + R() * 0.05, rad = 420 + R() * 260;
      var fx = cx0 + Math.cos(ang) * rad, fy = cy0 + Math.sin(ang) * rad;
      if (inGround(fx, fy, 'water')) continue;
      sky.push({ x: fx, y: fy, a: ang + Math.PI / 2, hw: 12 + R() * 16, hd: 12 + R() * 14, h: S.hMin + R() * (S.hMax * 1.5), z0: 0, col: pal.blds[(R() * pal.blds.length) | 0], far: true, seed: (R() * 1e9) | 0, lit: R() });
    }
    T.scene = { blds: blds, lamps: lamps, trees: trees, neons: neons, props: props, sky: sky, rails: rails, grounds: grounds };
  }

  G.track = { build: build, rng: rng, hash: hash, angDiff: angDiff, inPoly: inPoly, STEP: STEP };
})(typeof window !== 'undefined' ? window : globalThis);

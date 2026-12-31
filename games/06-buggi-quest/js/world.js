/* 버기 모험단 — 하나로 이어진 월드맵 만들기 (DOM 없음, 봇·화면 같은 코드). 시드가 같으면 언제나 같은 땅.
 * 타일 T: 0 바닥, 1 길, 2 마을 바닥, 3 용암(걸을 수 있음, 피해), 4 쉼터 바닥 | 10 물, 11 큰 나무·선인장 등(그림), 12 바위·언덕, 13 세상 끝 절벽
 * 지역 R: 0..5 = config.regions 순서, 6 = 마을.
 * 순서: 지역 나누기(노이즈로 흔든 보로노이 → 경계가 자연스럽게 섞임) → 막힌 지형 → 마을·쉼터 비우기 → 길 파기 → 마을에서 못 가는 빈 땅은 메우기.
 * 그래서 「마을에서 어느 지역이든 걸어서 갈 수 있다」가 만들 때부터 맞고, tools/world-check.js 가 BFS 로 다시 확인한다. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var TOWN = 6;

  function hash(x, y, s) {
    var h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s) { return vnoise(x, y, s) * 0.65 + vnoise(x * 2.1, y * 2.1, s + 7) * 0.35; }

  function gen(C) {
    var WC = C.world, cols = WC.cols, rows = WC.rows, N = cols * rows, seed = WC.seed;
    var T = new Uint8Array(N), R = new Uint8Array(N), regs = C.regions, tw = C.town;
    var x, y, i, k;
    function id(xx, yy) { return yy * cols + xx; }
    // 1) 지역
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
      i = id(x, y);
      var wx = x + (fbm(x / 11, y / 11, seed + 1) - 0.5) * 22, wy = y + (fbm(x / 11, y / 11, seed + 2) - 0.5) * 22;
      var td = Math.hypot(x - tw.x, y - tw.y) + (fbm(x / 5, y / 5, seed + 3) - 0.5) * 4;
      if (td < tw.r) { R[i] = TOWN; continue; }
      var best = 0, bd = 1e9;
      for (k = 0; k < regs.length; k++) { var d = Math.hypot(wx - regs[k].seed[0], wy - regs[k].seed[1]); if (d < bd) { bd = d; best = k; } }
      R[i] = best;
    }
    // 2) 막힌 지형
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
      i = id(x, y);
      var edge = Math.min(x, y, cols - 1 - x, rows - 1 - y) - fbm(x / 6, y / 6, seed + 4) * 4;
      if (edge < 2) { T[i] = 13; continue; }
      if (R[i] === TOWN) { T[i] = 2; continue; }
      var rg = regs[R[i]], n = fbm(x / 7, y / 7, seed + 10 + R[i]);
      if (n > rg.blockAt) T[i] = rg.block === 'pond' || rg.block === 'icewater' ? 10 : rg.block === 'trees' ? 11 : 12;
      else if (rg.lavaAt && n > rg.lavaAt && n < rg.blockAt - 0.02) T[i] = 3;
      else if (hash(x, y, seed + 20) < rg.tallAt) T[i] = 11;
      else T[i] = 0;
    }
    // 3) 쉼터 (마을 + 지역마다 1곳)
    var camps = [{ x: tw.x, y: tw.y, region: TOWN, name: tw.name }];
    regs.forEach(function (rg, ri) { camps.push({ x: rg.camp[0], y: rg.camp[1], region: ri, name: rg.name + ' 쉼터' }); });
    function clear(cx, cy, r, code) {
      for (var yy = cy - r; yy <= cy + r; yy++) for (var xx = cx - r; xx <= cx + r; xx++) {
        if (xx < 2 || yy < 2 || xx >= cols - 2 || yy >= rows - 2) continue;
        if (Math.hypot(xx - cx, yy - cy) <= r + 0.3) { var j = id(xx, yy); if (code != null) T[j] = code; else if (T[j] >= 10 || T[j] === 3) T[j] = R[j] === TOWN ? 2 : 0; }
      }
    }
    camps.forEach(function (c, ci) { if (ci > 0) clear(c.x, c.y, 3, 4); });
    // 4) 길 (흔들리는 선, 넓이 2)
    function carve(ax, ay, bx, by, s) {
      var len = Math.ceil(Math.hypot(bx - ax, by - ay)), px = -(by - ay) / (len || 1), py = (bx - ax) / (len || 1);
      for (var t = 0; t <= len; t++) {
        var f = t / (len || 1), wob = Math.sin(f * Math.PI) * (fbm(f * 4, s, seed + 30) - 0.5) * 18;
        var cx = Math.round(ax + (bx - ax) * f + px * wob), cy = Math.round(ay + (by - ay) * f + py * wob);
        for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
          if (Math.abs(ox) + Math.abs(oy) > 1) continue;
          var xx = cx + ox, yy = cy + oy; if (xx < 2 || yy < 2 || xx >= cols - 2 || yy >= rows - 2) continue;
          var j = id(xx, yy);
          if (T[j] === 2 || T[j] === 4) continue;
          T[j] = 1;   // 길 (용암·물·바위가 있어도 길이 이김)
        }
      }
    }
    function center(name) { if (name === 'town') return [tw.x, tw.y]; for (var q = 0; q < regs.length; q++) if (regs[q].id === name) return regs[q].seed; return null; }
    C.roads.forEach(function (rd, ri) { var a = center(rd[0]), b = center(rd[1]); carve(a[0], a[1], b[0], b[1], ri * 3.7); });
    regs.forEach(function (rg, ri) { carve(rg.camp[0], rg.camp[1], rg.seed[0], rg.seed[1], 50 + ri); });
    var ds = C.daily.stone; clear(ds[0], ds[1], 4, 2); carve(tw.x, tw.y, ds[0], ds[1], 90);
    // 5) 마을에서 못 가는 빈 땅 → 막힌 땅으로 (막다른 섬 없음)
    var dist0 = bfs({ cols: cols, rows: rows, T: T }, tw.x, tw.y), filled = 0;
    for (i = 0; i < N; i++) if (T[i] < 10 && dist0[i] < 0) { T[i] = R[i] === TOWN ? 12 : (regs[R[i]].block === 'trees' ? 11 : 12); filled++; }
    var Wd = { cols: cols, rows: rows, tile: WC.tile, chunk: WC.chunk, T: T, R: R, camps: camps, town: tw, filled: filled, TOWN: TOWN, stone: ds };
    return Wd;
  }

  function walk(Wd, tx, ty) { if (tx < 0 || ty < 0 || tx >= Wd.cols || ty >= Wd.rows) return false; return Wd.T[ty * Wd.cols + tx] < 10; }
  /** 타일 BFS (상하좌우). 돌려줌 Int32Array 거리 (못 가면 −1) */
  function bfs(Wd, sx, sy, mask) {
    var cols = Wd.cols, rows = Wd.rows, N = cols * rows, D = new Int32Array(N).fill(-1), Q = new Int32Array(N), h = 0, t = 0;
    var s = sy * cols + sx; if (Wd.T[s] >= 10) return D;
    D[s] = 0; Q[t++] = s;
    while (h < t) {
      var c = Q[h++], cx = c % cols, cy = (c - cx) / cols, nd = D[c] + 1;
      if (cx > 0) { var a = c - 1; if (D[a] < 0 && Wd.T[a] < 10 && (!mask || mask[a])) { D[a] = nd; Q[t++] = a; } }
      if (cx < cols - 1) { var b = c + 1; if (D[b] < 0 && Wd.T[b] < 10 && (!mask || mask[b])) { D[b] = nd; Q[t++] = b; } }
      if (cy > 0) { var u = c - cols; if (D[u] < 0 && Wd.T[u] < 10 && (!mask || mask[u])) { D[u] = nd; Q[t++] = u; } }
      if (cy < rows - 1) { var w = c + cols; if (D[w] < 0 && Wd.T[w] < 10 && (!mask || mask[w])) { D[w] = nd; Q[t++] = w; } }
    }
    return D;
  }

  G.world = { gen: gen, bfs: bfs, walk: walk, hash: hash, fbm: fbm, TOWN: TOWN };
})(typeof window !== 'undefined' ? window : globalThis);

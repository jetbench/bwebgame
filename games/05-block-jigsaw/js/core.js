/* 버기 블록 직소 — DOM 없는 순수 규칙 (node 봇·검증 스크립트가 그대로 쓴다).
 * 퍼즐 만드는 순서: ① 그림 마스크(틀 칸) → ② 시드로 해답 타일링(2~5칸 조각으로 틀을 빈틈없이 나눔) → ③ 그 조각들을 무작위로 돌려 섞어 트레이에.
 * 해답이 먼저 있고 조각은 해답에서 뽑으므로, 모든 퍼즐은 해답이 반드시 있다 (tools/verify.js 가 그림 12장 × 시드 수백 개로 다시 확인).
 * 판 상태(run) = JSON 하나: {pid, seed, daily, rot[], place[], hintUsed, hintPiece, t, done, moves} */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var picCache = {};
  /** 그림 → {w, h, mask[], color[] (글자), count} */
  function picture(pid) {
    if (picCache[pid]) return picCache[pid];
    var P = C.pictures[pid], rows = P.rows, h = rows.length, w = 0, i, x, y;
    for (i = 0; i < h; i++) w = Math.max(w, rows[i].length);
    var mask = [], color = [], count = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var ch = rows[y].charAt(x) || '.';
      var on = ch !== '.';
      mask.push(on); color.push(on ? ch : null); if (on) count++;
    }
    return (picCache[pid] = { w: w, h: h, mask: mask, color: color, count: count, diff: P.diff });
  }

  /** 칸 목록 r번(시계 방향 90도씩) 돌리고 왼쪽 위를 0,0 으로 */
  function rot(cells, r) {
    r = ((r % 4) + 4) % 4;
    var out = cells.map(function (c) {
      var x = c[0], y = c[1];
      for (var k = 0; k < r; k++) { var t = x; x = -y; y = t; }
      return [x, y];
    });
    var mx = Infinity, my = Infinity;
    out.forEach(function (c) { mx = Math.min(mx, c[0]); my = Math.min(my, c[1]); });
    return out.map(function (c) { return [c[0] - mx, c[1] - my]; });
  }
  function bbox(cells) {
    var w = 0, h = 0;
    cells.forEach(function (c) { w = Math.max(w, c[0] + 1); h = Math.max(h, c[1] + 1); });
    return { w: w, h: h };
  }

  function pickSize(R, sizes) {
    var tot = 0, k;
    for (k in sizes) tot += sizes[k];
    var v = R() * tot;
    for (k in sizes) { v -= sizes[k]; if (v < 0) return +k; }
    return 4;
  }

  /** 빈 칸들이 모두 2칸 이상 덩어리인가 (1칸 고립 = 못 채움) */
  function noSingles(pic, own) {
    var W = pic.w, H = pic.h, seen = {};
    for (var i = 0; i < W * H; i++) {
      if (!pic.mask[i] || own[i] >= 0 || seen[i]) continue;
      var st = [i], n = 0; seen[i] = 1;
      while (st.length) {
        var j = st.pop(); n++;
        var x = j % W, y = (j / W) | 0;
        var nb = [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1];
        for (var q = 0; q < 4; q++) { var t = nb[q]; if (t >= 0 && pic.mask[t] && own[t] < 0 && !seen[t]) { seen[t] = 1; st.push(t); } }
      }
      if (n < 2) return false;
    }
    return true;
  }

  /** 해답 타일링: 틀을 2~5칸 조각으로 나눈다. 맨 위·왼쪽 빈 칸에서 조각을 무작위로 키우고, 1칸 고립이 생기면 다시 */
  function tile(pic, R, sizes) {
    var W = pic.w, H = pic.h, N = W * H;
    for (var attempt = 0; attempt < 400; attempt++) {
      var own = [], pieces = [], ok = true, i;
      for (i = 0; i < N; i++) own.push(-1);
      for (;;) {
        var start = -1;
        for (i = 0; i < N; i++) if (pic.mask[i] && own[i] < 0) { start = i; break; }
        if (start < 0) break;
        var placed = false;
        for (var k = 0; k < 30 && !placed; k++) {
          var target = pickSize(R, sizes), S = [start], inS = {};
          inS[start] = 1;
          while (S.length < target) {
            var cand = [];
            for (var s = 0; s < S.length; s++) {
              var j = S[s], x = j % W, y = (j / W) | 0;
              var nb = [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1];
              for (var q = 0; q < 4; q++) { var t = nb[q]; if (t >= 0 && pic.mask[t] && own[t] < 0 && !inS[t]) cand.push(t); }
            }
            if (!cand.length) break;
            var pick = cand[Math.floor(R() * cand.length)];
            inS[pick] = 1; S.push(pick);
          }
          if (S.length < 2) continue;
          if (S.length < target && k < 20) continue;   // 원하는 크기가 안 되면 몇 번 더 (마지막엔 작은 조각도 받음)
          var id = pieces.length;
          S.forEach(function (c) { own[c] = id; });
          if (!noSingles(pic, own)) { S.forEach(function (c) { own[c] = -1; }); continue; }
          pieces.push(S); placed = true;
        }
        if (!placed) { ok = false; break; }
      }
      if (ok) return pieces;
    }
    return null;
  }

  var puzCache = {};
  /** 퍼즐 = 그림 + 시드 → {pid, seed, w, h, pieces:[{cells (돌리기 0, 정규화), sol:[x,y], start}]}. 결정적 */
  function generate(pid, seed) {
    var key = pid + ':' + (seed >>> 0);
    if (puzCache[key]) return puzCache[key];
    var pic = picture(pid), R = rng((seed >>> 0) ^ (pid * 0x9E3779B1));
    var D = C.diffs[pic.diff];
    var sets = tile(pic, R, D.sizes);
    if (!sets) sets = tile(pic, R, { 2: 1, 3: 3, 4: 3 });   // 안전망 (verify 에선 한 번도 안 씀)
    var pieces = sets.map(function (S) {
      var cells = S.map(function (j) { return [j % pic.w, (j / pic.w) | 0]; });
      var mx = Infinity, my = Infinity;
      cells.forEach(function (c) { mx = Math.min(mx, c[0]); my = Math.min(my, c[1]); });
      return { cells: cells.map(function (c) { return [c[0] - mx, c[1] - my]; }), sol: [mx, my], start: 0 };
    });
    // 트레이 순서 섞기 (위치 힌트가 안 되게) + 시작 방향 무작위 (모두 0 이면 하나는 돌림)
    for (var i = pieces.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = pieces[i]; pieces[i] = pieces[j]; pieces[j] = t; }
    var any = false;
    pieces.forEach(function (p) { p.start = Math.floor(R() * 4); if (p.start) any = true; });
    if (!any && pieces.length) pieces[0].start = 1;
    return (puzCache[key] = { pid: pid, seed: seed >>> 0, w: pic.w, h: pic.h, pieces: pieces });
  }

  function newRun(pid, seed, daily) {
    var pz = generate(pid, seed);
    return {
      pid: pid, seed: seed >>> 0, daily: daily || null,
      rot: pz.pieces.map(function (p) { return p.start; }),
      place: pz.pieces.map(function () { return null; }),
      hintUsed: false, hintPiece: -1, t: 0, done: false, moves: 0
    };
  }
  function puzzle(run) { return generate(run.pid, run.seed); }

  /** 칸 주인 격자 (-1 = 빔, -2 = 틀 밖) */
  function occ(run, skip) {
    var pz = puzzle(run), pic = picture(run.pid), g = [], i;
    for (i = 0; i < pz.w * pz.h; i++) g.push(pic.mask[i] ? -1 : -2);
    run.place.forEach(function (pl, k) {
      if (!pl || k === skip) return;
      rot(pz.pieces[k].cells, pl.r).forEach(function (c) { g[(pl.y + c[1]) * pz.w + pl.x + c[0]] = k; });
    });
    return g;
  }
  /** 조각 i 를 방향 r, 왼쪽 위 (x,y) 에 놓을 수 있나 (자기 자신은 빼고 겹침·틀 밖 확인) */
  function canPlace(run, i, r, x, y, g) {
    var pz = puzzle(run);
    g = g || occ(run, i);
    var cs = rot(pz.pieces[i].cells, r);
    for (var k = 0; k < cs.length; k++) {
      var cx = x + cs[k][0], cy = y + cs[k][1];
      if (cx < 0 || cy < 0 || cx >= pz.w || cy >= pz.h) return false;
      var o = g[cy * pz.w + cx];
      if (o !== -1 && o !== i) return false;
    }
    return true;
  }
  function place(run, i, r, x, y) {
    if (run.done || !canPlace(run, i, r, x, y)) return false;
    run.place[i] = { x: x, y: y, r: ((r % 4) + 4) % 4 };
    run.rot[i] = run.place[i].r;
    run.moves++;
    if (run.hintPiece === i) run.hintPiece = -1;
    if (isComplete(run)) run.done = true;
    return true;
  }
  function unplace(run, i) { if (run.done) return false; run.place[i] = null; return true; }
  function isComplete(run) {
    var g = occ(run);
    for (var i = 0; i < g.length; i++) if (g[i] === -1) return false;
    return run.place.every(function (p) { return !!p; });
  }
  function placedCount(run) { return run.place.filter(function (p) { return !!p; }).length; }
  /** 해답 자리에 있는가 (모양이 대칭이라 다른 방향으로 같은 칸을 덮어도 맞음) */
  function atSolution(run, i) {
    var pz = puzzle(run), pl = run.place[i];
    if (!pl) return false;
    var a = rot(pz.pieces[i].cells, pl.r).map(function (c) { return (pl.y + c[1]) * pz.w + pl.x + c[0]; }).sort(),
      b = pz.pieces[i].cells.map(function (c) { return (pz.pieces[i].sol[1] + c[1]) * pz.w + pz.pieces[i].sol[0] + c[0]; }).sort();
    return a.join() === b.join();
  }
  /** 힌트: 아직 해답 자리에 없는 조각 하나. 해답 칸이 비어 있는 조각을 먼저 (바로 넣을 수 있게) */
  function hintFor(run) {
    var pz = puzzle(run), g = occ(run), best = -1, bestScore = -1;
    for (var i = 0; i < pz.pieces.length; i++) {
      if (atSolution(run, i)) continue;
      var p = pz.pieces[i], free = 0;
      p.cells.forEach(function (c) { var o = g[(p.sol[1] + c[1]) * pz.w + p.sol[0] + c[0]]; if (o === -1 || o === i) free++; });
      var sc = (free === p.cells.length ? 100 : free * 10) + (run.place[i] ? 0 : 5) - p.sol[1] * 0.01;
      if (sc > bestScore) { bestScore = sc; best = i; }
    }
    return best;
  }
  /** 해답 칸 (힌트 깜빡임용) */
  function solCells(run, i) {
    var p = puzzle(run).pieces[i];
    return p.cells.map(function (c) { return [p.sol[0] + c[0], p.sol[1] + c[1]]; });
  }
  /** 별 3개: [완성, 힌트 없이, 목표 시간 안] */
  function stars(run) {
    var D = C.diffs[picture(run.pid).diff];
    return [!!run.done, !!run.done && !run.hintUsed, !!run.done && run.t <= D.target];
  }
  /** 저장된 판 검사 (모양이 이상하면 null) */
  function validate(o) {
    if (!o || typeof o !== 'object') return null;
    if (!(o.pid >= 0 && o.pid < C.pictures.length) || typeof o.seed !== 'number') return null;
    var pz = generate(o.pid | 0, o.seed);
    if (!Array.isArray(o.rot) || !Array.isArray(o.place) || o.rot.length !== pz.pieces.length || o.place.length !== pz.pieces.length) return null;
    var run = newRun(o.pid | 0, o.seed, typeof o.daily === 'string' ? o.daily : null);
    run.rot = o.rot.map(function (r) { return ((r | 0) % 4 + 4) % 4; });
    run.hintUsed = !!o.hintUsed; run.hintPiece = o.hintPiece | 0; run.t = Math.max(0, +o.t || 0); run.moves = o.moves | 0; run.practice = !!o.practice;
    for (var i = 0; i < o.place.length; i++) {
      var p = o.place[i];
      if (p && !place(run, i, p.r | 0, p.x | 0, p.y | 0)) return null;
    }
    run.moves = o.moves | 0;
    if (run.done) return null;   // 끝난 판은 이어하기 없음
    return run;
  }

  G.core = {
    rng: rng, picture: picture, rot: rot, bbox: bbox, tile: tile, generate: generate, newRun: newRun, puzzle: puzzle,
    occ: occ, canPlace: canPlace, place: place, unplace: unplace, isComplete: isComplete, placedCount: placedCount,
    atSolution: atSolution, hintFor: hintFor, solCells: solCells, stars: stars, validate: validate,
    /** 일반 판 시드: 그림마다 처음엔 고정(같은 판), 「다른 조각으로」 = 새 시드 */
    baseSeed: function (pid) { return 1000 + pid * 7919; }
  };
})(typeof window !== 'undefined' ? window : globalThis);

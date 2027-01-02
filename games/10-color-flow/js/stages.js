/* 버기 컬러 플로우 — 스테이지·오늘의 버기 그림을 판(def)으로 (DOM 없음 → node 봇도 같음).
 *  stage(id)      levels.js 한 칸 → {id, name, W, H, cells, hid, key, cols, pic}
 *  assisted(id)   3연패 도움판: 분대 배치 1곳(열 하나)을 더 풀기 쉬운 순서로 (계산 결과를 기억)
 *  dailyPic(date) KST 날짜 → 12×12 좌우 대칭 사탕 무늬 (정수만)
 *  daily(date)    그 그림 + 분대 (chain 없음 = v0.1 규칙 그대로). 후보 여러 개 중 「풀이 봇 통과 + 처음 봇 실패율 25~45%」 인 첫 후보 (모두 같은 판) */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG, K = G.core, B = G.bots;
  var cache = {}, acache = {}, dcache = {};

  function build(lv) {
    var pic = K.parsePic(lv.pic, lv.keys);
    var cols, keys = lv.keys || [];
    if (lv.cols) { cols = K.parseCols(lv.cols); while (cols.length < C.cols) cols.push([]); }
    else {
      var g = B.gen(pic, lv.gen);
      if (!g) throw new Error('분대 만들기 실패 ' + lv.id);
      cols = g.cols; keys = g.keys;
      pic = K.parsePic(lv.pic, keys);
    }
    return { id: lv.id, name: lv.name, W: pic.W, H: pic.H, cells: pic.cells, hid: pic.hid, key: pic.key, cols: cols, keys: keys, pic: lv.pic, tut: lv.tut || '', rest: !!lv.rest, force: lv.force || null, assist: lv.gen ? lv.gen.assist : null, chain: lv.chain !== false };   // (v0.2) 스테이지 판 = 연쇄 합체 켬
  }
  function stage(id) {
    if (!cache[id]) { var lv = G.LEVELS.filter(function (l) { return l.id === id; })[0]; if (!lv) return null; cache[id] = build(lv); }
    return cache[id];
  }
  function assisted(id) {
    if (acache[id] !== undefined) return acache[id];
    var d = stage(id), a = null;
    if (d && d.assist != null) { var q = B.reorder(d, d.assist); if (q) { var cs = d.cols.slice(); cs[d.assist] = q; a = { col: d.assist, cols: cs }; } }   // tools/bot-sim.js --tune 이 고른 열 하나
    acache[id] = a ? { id: d.id, name: d.name, W: d.W, H: d.H, cells: d.cells, hid: d.hid, key: d.key, cols: a.cols, keys: d.keys, pic: d.pic, tut: '', rest: d.rest, force: null, assist: a.col, chain: d.chain } : null;
    return acache[id];
  }

  // ───── 오늘의 버기 그림 ─────
  /** 12×12 좌우 대칭 사탕 무늬 (정수만). 가득 찬 판 + 색 4~5개 + 층마다 가는 줄무늬·점 → 바깥에 보이는 색이 섞여 있음 */
  function dailyPic(date, pv) {
    var r = K.rng(K.fnv(C.daily.salt + date + ':pic' + (pv ? ':' + pv : ''))), S = C.daily.size, L = C.letters;
    var pal = [1, 2, 3, 4, 5];
    for (var i = pal.length - 1; i > 0; i--) { var j = K.rint(r, i + 1), t = pal[i]; pal[i] = pal[j]; pal[j] = t; }
    var nc = 4 + K.rint(r, 2), cols = pal.slice(0, nc);
    var kind = K.rint(r, 3);                  // 0 둥근 사탕(동심원) · 1 마름모 젤리 · 2 격자 캔디
    var nl = 4 + K.rint(r, 3), hideIn = K.rint(r, 100) < 45, dots = K.rint(r, 100) < 60;
    var rows = [];
    for (var y = 0; y < S; y++) {
      var row = '';
      for (var x = 0; x < S; x++) {
        var hx = x < S / 2 ? x : S - 1 - x;   // 좌우 대칭
        var dx = 2 * hx - (S - 1), dy = 2 * y - (S - 1), ax = dx < 0 ? -dx : dx, ay = dy < 0 ? -dy : dy;
        var m = kind === 0 ? dx * dx + dy * dy : kind === 1 ? (ax + ay) * 11 : (ax > ay ? ax : ay) * (ax > ay ? ax : ay);
        var layer = Math.floor(m * nl / 243);
        if (layer >= nl) layer = nl - 1;
        var wob = K.fnv(date + ':' + (pv || 0) + ':' + hx + ',' + y) % 5;   // 층 경계 흔들기 (대칭 유지)
        if (wob === 0 && layer > 0) layer--; else if (wob === 1 && layer < nl - 1) layer++;
        var c = cols[(layer * 3 + (kind === 2 ? (hx + y) % 2 : 0)) % nc];
        if (dots && (hx * 7 + y * 5) % 11 === 0) c = cols[(layer + 2) % nc];
        var ch = L.charAt(c);
        if (hideIn && layer <= 1 && ax < 6 && ay < 6) ch = ch.toUpperCase();
        row += ch;
      }
      rows.push(row);
    }
    return rows;
  }
  var DP = [{ amin: 9, amax: 15, early: 3, d: 100 }, { amin: 12, amax: 20, early: 3, d: 100 }, { amin: 15, amax: 25, early: 3, d: 100 }, { amin: 12, amax: 20, early: 0, d: 60 },
    { amin: 18, amax: 30, early: 0, d: 100 }, { amin: 10, amax: 16, early: 5, d: 100 }, { amin: 15, amax: 25, early: 0, d: 60 }, { amin: 7, amax: 12, early: 3, d: 100 }];
  /** 그날 그림 pv 장째 + 분대 후보 v → 판 (표와 검색이 같은 함수) */
  function dailyDef(date, pv, v) {
    var D = C.daily, rows = dailyPic(date, pv), pic = K.parsePic(rows), q = DP[v % DP.length];
    var g = B.gen(pic, { seed: K.fnv(D.salt + date + ':' + pv + ':' + v), d: q.d, amin: q.amin, amax: q.amax, early: q.early });
    return g ? { def: { W: pic.W, H: pic.H, cells: pic.cells, hid: pic.hid, key: pic.key, cols: g.cols }, rows: rows } : null;
  }
  function wrap(date, def, rows, pv, v, calib, moves) {
    return { id: 'daily', date: date, name: '오늘의 버기 그림', W: def.W, H: def.H, cells: def.cells, hid: def.hid, key: def.key, cols: def.cols, keys: [], pic: rows, tut: '', v: v, pv: pv, calib: calib, sol: moves || null };
  }
  /** 오늘의 버기 그림: js/daily-table.js 에 그날 [그림 pv, 후보 v, 처음 봇 실패율] 이 있으면 그대로 (tools/daily-table.js 가 정밀 보정·풀이 검증해 둔 표),
   * 표에 없는 날은 아래 검색 (후보 8개 × 그림 최대 5장, 처음 봇 35% 에 가장 가까운 풀리는 판). 같은 날짜 = 기기 무관 같은 판 */
  function daily(date) {
    if (dcache[date]) return dcache[date];
    var T = G.DAILY_TABLE && G.DAILY_TABLE[date];
    if (T) { var t = dailyDef(date, T[0], T[1]); if (t) return (dcache[date] = wrap(date, t.def, t.rows, T[0], T[1], T[2])); }
    return (dcache[date] = search(date));
  }
  function search(date, o) {
    o = o || {};
    var D = C.daily, best = null, NP = o.pics || 5, n1 = o.n1 || 100, n2 = o.n2 || D.calib, ok = o.ok || 4;
    for (var pv = 0; pv < NP && (!best || best.dist > ok); pv++) {   // 그림이 너무 쉽거나 어려우면 같은 날의 다음 그림 (최대 5장)
      var rows = dailyPic(date, pv), cand = [];
      for (var v = 0; v < D.tries; v++) {
        var dd = dailyDef(date, pv, v);
        if (!dd) continue;
        var def = dd.def;
        var f = B.rate(def, 'novice', n1, 101).fail, dist = Math.abs(f - D.aim);   // 1차: 100판으로 거르기
        cand.push({ def: def, v: v, pv: pv, rows: rows, fail: f, dist: dist });
      }
      cand.sort(function (a, b) { return a.dist - b.dist || a.v - b.v; });
      cand = cand.slice(0, 3);
      cand.forEach(function (x) { x.fail = B.rate(x.def, 'novice', n2, 1001).fail; x.dist = Math.abs(x.fail - D.aim); });   // 2차: 가까운 3개만 400판
      cand.sort(function (a, b) { return a.dist - b.dist || a.v - b.v; });
      for (var k = 0; k < cand.length; k++) {
        if (best && cand[k].dist >= best.dist) break;
        var sol = B.solve(cand[k].def, { budget: 4000 });
        if (sol.ok) { best = cand[k]; best.moves = sol.moves; break; }
      }
    }
    if (!best) return null;
    return wrap(date, best.def, best.rows, best.pv, best.v, best.fail, best.moves);
  }

  G.stages = { stage: stage, assisted: assisted, dailyPic: dailyPic, daily: daily, dailyDef: dailyDef, search: search, count: function () { return G.LEVELS.length; } };
})(typeof window !== 'undefined' ? window : globalThis);

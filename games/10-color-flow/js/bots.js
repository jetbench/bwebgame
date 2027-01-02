/* 버기 컬러 플로우 — 분대 만들기 · 풀이 봇 (DOM 없음, 정수 난수만 → 기기 무관 같은 결과).
 * 브라우저(오늘의 버기 그림 만들기·검증)와 node 도구(tools/bot-sim.js)가 같은 파일을 쓴다.
 *  gen(pic, p)      그림 + {seed, d(섞기), amin, amax, locks} → 분대 4열 (색별 탄 합 = 그 색 구슬 수, 정확히)
 *  solve(def, o)    깊이 제한 탐색(기억 + 좋은 수 먼저): 부스터 없이 풀리는 수순이 있는지 → {ok, moves, nodes}
 *  novice(st, r)    「처음 봇」: 바깥에 보이는 같은 색이 많은 분대를 고름 + 30% 는 아무 줄이나 (대기칸 걱정 안 함)
 *  expert(st, r)    「잘하는 봇」: 수마다 한 바퀴를 실제로 돌려 보고(+ 한 수 더 내다봄) 맞힌 수·대기칸으로 고름
 *  play(def, bot, seed) → {win, taps, peak, merges, ticks, left} */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG, K = G.core;
  var NC = C.cols;

  function defOf(pic, cols) { return { W: pic.W, H: pic.H, cells: pic.cells, hid: pic.hid, key: pic.key, cols: cols }; }

  // ───── 분대 만들기 ─────
  /** 이상적인 순서(그때 바깥에 가장 많이 보이는 색부터, 한 바퀴에 다 쓰는 탄)로 분대를 만든 뒤 d 번 섞어 4열에 나눈다 */
  function gen(pic, p) {
    var r = K.rng(p.seed), amin = p.amin || 4, amax = p.amax || 9;
    var st = K.newGame(defOf(pic, [[], [], [], []])); st.ev = null;
    // 1) 벗기기: 그때 한 바퀴에 가장 많이 맞는 색(가끔 둘째 색)을 탄 무한으로 한 바퀴 → 구슬이 지워지는 시간 순서
    var evs = [], guard = 0;
    while (st.left > 0 && guard++ < 400) {
      var best = [];
      for (var c = 1; c <= 5; c++) { var t = K.clone(st); t.ev = null; var h = lapHits(t, c, 999); if (h > 0) best.push({ c: c, h: h }); }
      if (!best.length) return null;
      best.sort(function (a, b) { return b.h - a.h || a.c - b.c; });
      var pick = best.length > 1 && rint(r, 100) < (p.mix == null ? 30 : p.mix) ? best[1] : best[0];
      var t2 = K.clone(st); t2.ev = [];
      lapHits(t2, pick.c, 999);
      t2.ev.forEach(function (e) { if (e.t === 'hit') evs.push({ i: e.i, c: pick.c }); });
      st = t2; st.ev = null;
    }
    // 2) 색마다 지워진 순서대로 탄 amin~amax 묶음 → 묶음의 첫 구슬 시간 순으로 줄 세움 (= 이상적인 순서)
    var seq = [];
    for (var cc = 1; cc <= 5; cc++) {
      var list = [];
      evs.forEach(function (e, k) { if (e.c === cc) list.push({ i: e.i, t: k }); });
      var at = 0;
      while (at < list.length) {
        var n = amin + rint(r, amax - amin + 1);
        if (list.length - at - n < Math.max(2, amin >> 1)) n = list.length - at;   // 남는 꼬리는 붙임
        seq.push({ c: cc, n: n, first: list[at].i, t: list[at].t });
        at += n;
      }
    }
    seq.sort(function (a, b) { return a.t - b.t || a.c - b.c; });
    // (v0.2) deepN: 가장 안쪽 색 분대를 deepN 대 이상이 되게 반씩 쪼갬 (연쇄 판: 빅 버기 + 같은 색 2대가 다시 모이게). 값이 없으면 v0.1 과 똑같이 만듦 (데일리 불변)
    var deepFix = 0;
    if (p.deepN) {
      deepFix = deepest(seq);
      var guard2 = 0;
      while (seq.filter(function (s) { return s.c === deepFix; }).length < p.deepN && guard2++ < 20) {
        var big = null; seq.forEach(function (s) { if (s.c === deepFix && s.n >= 4 && (!big || s.n > big.n)) big = s; });
        if (!big) break;
        var h = big.n >> 1; big.n -= h; seq.push({ c: big.c, n: h, first: big.first, t: big.t + 0.5 });
      }
      seq.sort(function (a, b) { return a.t - b.t || a.c - b.c; });
    }
    // 섞기: d 번, 가까운 둘을 바꿈
    var order = seq.map(function (s, i) { return i; });
    // d = 섞는 세기 (%): 자리마다 d% 확률로 아무 자리와 바꿈 (0 = 이상 순서 그대로, 100 = 완전히 섞음)
    for (var k = 0; k < order.length; k++) {
      if (rint(r, 100) >= (p.d || 0)) continue;
      var j0 = rint(r, order.length), tmp = order[k]; order[k] = order[j0]; order[j0] = tmp;
    }
    // early = 가장 안쪽(가장 늦게 지워지는) 색 분대 몇 대를 줄 맨 앞쪽으로 → 처음엔 못 쏘고 대기칸에 모임 → 같은 색 3대 합체로 뚫는 판
    if (p.early) {
      var deep = deepFix || deepest(seq);
      var picks = [];
      order.forEach(function (si) { if (seq[si].c === deep && picks.length < p.early) picks.push(si); });
      order = order.filter(function (si) { return picks.indexOf(si) < 0; });
      picks.forEach(function (si, k) { order.splice(Math.min(order.length, k * 2 + rint(r, 2)), 0, si); });
    }
    var cols = [[], [], [], []], id = 1;
    order.forEach(function (si, k) { var s = seq[si]; cols[k % NC].push({ id: id++, c: s.c, n: s.n, lock: 0, q: si }); });
    // 잠긴 분대: 열쇠 = 앞쪽(25~45%)에서 지워지는 구슬, 잠김 = 그 뒤(이상 순서로 2칸 이상 뒤) 분대
    var keys = [];
    for (var L = 1; L <= (p.locks || 0); L++) {
      var ks = Math.floor(seq.length * (20 + L * 15) / 100), ki = seq[ks] && seq[ks].first;
      if (ki == null) continue;
      keys.push([ki % pic.W, (ki / pic.W) | 0]);
      var cand = [];
      cols.forEach(function (q) { q.forEach(function (s, pos) { if (s.q >= ks + 2 && !s.lock && pos > 0) cand.push(s); }); });
      if (cand.length) cand[rint(r, Math.min(cand.length, 4))].lock = L;
    }
    return { cols: cols, keys: keys, seq: seq.map(function (s) { return s.c; }), order: order };
  }
  /** 가장 안쪽(평균으로 가장 늦게 지워지는) 색 — 분대 2대 이상인 색 중 */
  function deepest(seq) {
    var late = [0, 0, 0, 0, 0, 0], cnt = [0, 0, 0, 0, 0, 0], deep = 0, dv = -1;
    seq.forEach(function (s) { late[s.c] += s.t; cnt[s.c]++; });
    for (var c3 = 1; c3 <= 5; c3++) if (cnt[c3] >= 2 && late[c3] / cnt[c3] > dv) { dv = late[c3] / cnt[c3]; deep = c3; }
    return deep;
  }
  /** 색 c 분대 하나(탄 n)가 지금 판을 한 바퀴 돌면 몇 개 맞히나 (st 를 바꿈) */
  function lapHits(st, c, n) {
    var before = st.left;
    var s = { id: 1, c: c, n: n, big: 0, lock: 0, pos: 0, et: -1, streak: 0, lh: -99 };
    st.belt.push(s);
    for (var t = 0; t < st.L && st.belt.length; t++) {
      st.tick++;
      s.pos++;
      if (s.pos >= st.L) break;
      var i = K.target(st, s.pos);
      if (i >= 0 && st.cells[i] === c) {
        st.cells[i] = 0; st.hid[i] = 0; st.left--; s.n--;
        if (st.ev) st.ev.push({ t: 'hit', i: i });
        if (st.key[i]) st.open[st.key[i]] = 1;
        exposeAll(st, i);
        if (s.n <= 0) break;
      }
    }
    st.belt.length = 0;
    return before - st.left;
  }
  function exposeAll(st, i) {
    // 숨은 구슬 드러내기 (core 의 removeCell 과 같은 규칙)
    var W = st.W, H = st.H, x = i % W, y = (i / W) | 0, k;
    for (k = 0; k < W; k++) if (st.cells[y * W + k]) { st.hid[y * W + k] = 0; break; }
    for (k = W - 1; k >= 0; k--) if (st.cells[y * W + k]) { st.hid[y * W + k] = 0; break; }
    for (k = 0; k < H; k++) if (st.cells[k * W + x]) { st.hid[k * W + x] = 0; break; }
    for (k = H - 1; k >= 0; k--) if (st.cells[k * W + x]) { st.hid[k * W + x] = 0; break; }
  }
  var rint = K.rint;

  // ───── 봇 ─────
  function novice(st, r) {
    var a = K.actions(st);
    if (!a.length) return null;
    var ex = K.exposedCount(st), cols = a.filter(function (x) { return x.k === 'col'; });
    if (cols.length && rint(r, 100) < 30) return cols[rint(r, cols.length)];
    var w = a.map(function (x) { var v = ex[x.c] * 4 + (x.k === 'col' ? 1 : 0); return v * v; }), sum = 0;
    w.forEach(function (v) { sum += v; });
    if (sum <= 0) return a[rint(r, a.length)];
    var q = rint(r, sum);
    for (var i = 0; i < a.length; i++) { q -= w[i]; if (q < 0) return a[i]; }
    return a[a.length - 1];
  }
  function score1(st, s2) {
    if (s2.status === 'fail') return -100000;
    if (s2.status === 'win') return 100000;
    return (st.left - s2.left) * 10 - K.used(s2) * 7 + (s2.merges - st.merges) * 6;
  }
  function expert(st, r, deep) {
    var a = K.actions(st);
    if (!a.length) return null;
    var best = null, bv = -1e9;
    for (var i = 0; i < a.length; i++) {
      var s2 = K.clone(st); s2.ev = null; K.act(s2, a[i]);
      var v = score1(st, s2) * 2;
      if (deep !== false && s2.status === 'play') {
        var a2 = K.actions(s2), b2 = -100000;
        for (var j = 0; j < a2.length; j++) { var s3 = K.clone(s2); s3.ev = null; K.act(s3, a2[j]); b2 = Math.max(b2, score1(s2, s3)); }
        if (a2.length) v += b2;
      }
      v = v * 4 + rint(r, 4);
      if (v > bv) { bv = v; best = a[i]; }
    }
    return best;
  }
  function play(def, bot, seed, o) {
    o = o || {};
    var st = K.newGame(def); st.ev = null;
    var r = K.rng(seed), n = 0, moves = [];
    while (st.status === 'play' && n++ < 400) {
      var a = bot === 'expert' ? expert(st, r, o.deep) : novice(st, r);
      if (!a) { st.status = 'fail'; st.why = 'stuck'; break; }
      moves.push(a.k.charAt(0) + a.i);
      K.act(st, a);
    }
    return { win: st.status === 'win', why: st.why, taps: st.taps, peak: st.peak, merges: st.merges, ticks: st.tick, left: st.left, moves: moves, chainMax: st.chainMax | 0, chains: st.chains | 0 };
  }
  /** 실패율(%) — 정수 시드 seed0.. 에서 n 판 */
  function rate(def, bot, n, seed0, o) {
    var f = 0, m = 0, ticks = 0, taps = 0, c2 = 0, ch = 0, stk = 0;
    for (var i = 0; i < n; i++) { var g = play(def, bot, (seed0 || 1) + i * 7919, o); if (!g.win) f++; if (g.why === 'stuck') stk++; if (g.merges > 0) m++; if (g.chainMax >= 2) c2++; ch += g.chains; ticks += g.ticks; taps += g.taps; }
    // (v0.2) c2 = 2연쇄 이상이 나온 판 % · chains = 판당 평균 연쇄(2연쇄 이상 합체) 수 · stuck = 막혀서 진 판 % (연쇄 없는 판 정의면 c2·chains = 0)
    return { fail: Math.round(f * 100 / n), merge: Math.round(m * 100 / n), ticks: Math.round(ticks / n), taps: Math.round(taps / n), n: n, c2: Math.round(c2 * 100 / n), chains: +(ch / n).toFixed(2), stuck: Math.round(stk * 100 / n) };
  }

  /** 풀이 탐색: 좋은 수 먼저 깊이 우선 + 같은 판 기억. budget = 살펴볼 판 수 상한 */
  function solve(def, o) {
    o = o || {};
    var budget = o.budget || 20000, nodes = 0, seen = {}, path = [];
    var st0 = K.newGame(def); st0.ev = null;
    function dfs(st, depth) {
      if (st.status === 'win') return true;
      if (st.status !== 'play' || depth <= 0 || nodes > budget) return false;
      var key = K.stateKey(st);
      if (seen[key]) return false;
      seen[key] = 1; nodes++;
      var a = K.actions(st), kids = [];
      for (var i = 0; i < a.length; i++) {
        var s2 = K.clone(st); s2.ev = null; K.act(s2, a[i]);
        if (s2.status === 'fail') continue;
        if (o.noChain && s2.chains > 0) continue;   // (v0.2) 연쇄를 한 번도 안 일으키는 수순만 (연쇄 안 노려도 풀리는가)
        kids.push({ a: a[i], s: s2, v: score1(st, s2) });
      }
      kids.sort(function (x, y) { return y.v - x.v; });
      for (var j = 0; j < kids.length; j++) {
        path.push(kids[j].a.k.charAt(0) + kids[j].a.i);
        if (dfs(kids[j].s, depth - 1)) return true;
        path.pop();
      }
      return false;
    }
    var ok = dfs(st0, o.depth || 120);
    return { ok: ok, moves: ok ? path.slice() : null, nodes: nodes };
  }
  /** 정해진 수순을 그대로 다시 돌림 (같은 입력 = 같은 결과 확인) */
  function replay(def, moves) {
    var st = K.newGame(def); st.ev = null;
    moves.forEach(function (m) { if (st.status === 'play') K.act(st, { k: m.charAt(0) === 'c' ? 'col' : 'wait', i: +m.slice(1) }); });
    return { win: st.status === 'win', hash: K.hash(st), taps: st.taps, peak: st.peak };
  }

  // ───── 3연패 도움: 분대 배치 1곳 정리 ─────
  /** 열 하나를 이상 순서(seq 순서)대로 다시 세우는 것 중, 처음 봇 실패율이 가장 낮아지는 열 하나. 계산은 정수 봇이라 기기 무관 같음 */
  function assist(def, o) {
    o = o || {};
    var n = o.n || 24, base = rate(def, 'novice', n, 77).fail, best = null;
    for (var c = 0; c < NC; c++) {
      var q = def.cols[c];
      if (q.length < 2) continue;
      var cand = greedyOrder(def, c);
      if (!cand || cand.map(function (s) { return s.id; }).join() === q.map(function (s) { return s.id; }).join()) continue;
      var cols = def.cols.slice(); cols[c] = cand;
      var d2 = { W: def.W, H: def.H, cells: def.cells, hid: def.hid, key: def.key, cols: cols };
      var f = rate(d2, 'novice', n, 77).fail;
      if (!best || f < best.f) best = { col: c, f: f, cols: cols };
    }
    return best && best.f < base ? { col: best.col, cols: best.cols, before: base, after: best.f } : null;
  }
  /** 열 c 를 이상 순서(만들 때 순서 q)대로 다시 세움. 잠긴 분대는 맨 앞에 오지 않게 */
  function greedyOrder(def, c) {
    var q = def.cols[c];
    if (!q.every(function (s) { return s.q != null; })) return null;
    var out = q.slice().sort(function (a, b) { return a.q - b.q; });
    if (out[0] && out[0].lock) { var k = 1; while (k < out.length && out[k].lock) k++; if (k < out.length) { var t = out[k]; out.splice(k, 1); out.unshift(t); } }
    return out;
  }

  G.bots = { reorder: greedyOrder, gen: gen, lapHits: lapHits, novice: novice, expert: expert, play: play, rate: rate, solve: solve, replay: replay, assist: assist, defOf: defOf };
})(typeof window !== 'undefined' ? window : globalThis);

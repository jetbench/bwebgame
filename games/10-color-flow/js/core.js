/* 버기 컬러 플로우 — 판 규칙 (DOM 없음, 결정론). 상태 = JSON 하나 → 저장·복원·node 봇이 그대로 쓴다.
 * 컨베이어는 칸 단위 틱: step(st) 한 번 = 모든 분대가 한 칸. 애니메이션은 render 가 틱 사이를 보간한다.
 * 난수는 정수만 (mulberry32, Math.imul) → 기기마다 같은 판·같은 봇 결과.
 *
 * 판: W×H 격자, cells[i] = 0 빈칸 / 1~5 색. hid[i] = 1 이면 「?」 구슬 (바깥에서 보이는 순간 드러남). key[i] = 열쇠 번호 (지우면 그 번호로 잠긴 분대가 풀림)
 * 둘레 컨베이어 칸 p (시계 방향, 0 = 왼쪽 아래 모서리 = 들어가는 곳·돌아오는 곳):
 *   왼쪽(아래→위) 행을 왼쪽에서 · 위(왼→오) 열을 위에서 · 오른쪽(위→아래) 행을 오른쪽에서 · 아래(오→왼) 열을 아래에서 본다. 모서리 4칸은 쏘지 않음.
 *   칸마다 한 발: 보이는 맨 바깥 구슬이 같은 색이면 지운다 (탄 -1). 탄 0 = 바로 퇴장, 한 바퀴 돌고 남으면 대기칸으로.
 * 대기칸 5칸이 다 찼는데 돌아올 분대가 있으면 실패 — 단 같은 색 2대가 대기칸에 있으면 실패보다 합체가 먼저.
 * 합체: 대기칸에 같은 색(빅 아님) 3대 → 0.3초(mergeTicks) 뒤 빅 버기 1대(탄 합). 그 색 구슬이 가장 많은 가로/세로 한 줄을 바깥 여부와 상관없이 지움.
 * (v0.2) 연쇄 합체: 판 정의 def.chain 이 참일 때만 (스테이지 판만 · 오늘의 버기 그림은 v0.1 규칙 그대로 = 빅은 다시 합체 안 함).
 *   빅 버기는 C.chainBig(=2)대 몫으로 센다 → 빅 + 같은 색 1대 = 3대 몫 = 다음 합체 (연쇄 ×2, ×3 …, 빅의 ch + 1). 한 줄을 지운 바로 뒤에도 모임을 다시 살핀다(곧바로 다음 합체).
 *   st.chainMax = 그 판 최고 연쇄, st.chains = 2연쇄 이상 합체 수. 규칙 틱(0.3초 모임)은 v0.1 과 같음 */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  var NC = C.cols, NS = C.slots;
  var MERGE_T = Math.max(1, Math.round(C.mergeDelay / C.tick));   // 0.3초 = 4틱
  var RUSH_T = Math.max(1, Math.round(C.rushGap / C.tick));       // 0.4초 = 6틱 (연속 명중)

  // ───── 정수 난수 ─────
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (t ^ (t >>> 14)) >>> 0;
    };
  }
  function rint(r, n) { return n > 0 ? r() % n : 0; }
  function fnv(str) { var h = 0x811C9DC5; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }

  // ───── 그림 읽기 ─────
  /** rows: ['..oo..', ...] · 소문자 = 색, 대문자 = 숨은 색(「?」) · keys: [[x, y], ...] (1번 열쇠부터) */
  function parsePic(rows, keys) {
    var H = rows.length, W = rows[0].length, cells = [], hid = [], key = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var ch = rows[y].charAt(x) || '.', lo = ch.toLowerCase(), c = C.letters.indexOf(lo);
      if (c < 0) c = 0;
      cells.push(c); hid.push(c && ch !== lo ? 1 : 0); key.push(0);
    }
    (keys || []).forEach(function (k, i) { key[k[1] * W + k[0]] = i + 1; });
    return { W: W, H: H, cells: cells, hid: hid, key: key };
  }
  /** 분대 글: 'o6 s5L1 | y4 ...' (열은 |, 분대는 빈칸, 글자 = 색, 숫자 = 탄, L번호 = 잠김) */
  function parseCols(s) {
    var id = 1;
    return s.split('|').map(function (col) {
      return col.trim().split(/\s+/).filter(Boolean).map(function (t) {
        var m = /^([osypb])(\d+)(?:L(\d+))?$/.exec(t);
        if (!m) throw new Error('분대 글 ' + t);
        return { id: id++, c: C.letters.indexOf(m[1]), n: +m[2], lock: m[3] ? +m[3] : 0 };
      });
    });
  }
  function colsText(cols) {
    return cols.map(function (q) { return q.map(function (s) { return C.letters.charAt(s.c) + s.n + (s.lock ? 'L' + s.lock : ''); }).join(' '); }).join(' | ');
  }

  // ───── 새 판 ─────
  /** def = {W, H, cells, hid, key, cols: [[{id,c,n,lock}]]} → 상태 */
  function newGame(def) {
    var st = {
      v: 1, W: def.W, H: def.H, L: 2 * def.W + 2 * def.H + 4,
      cells: def.cells.slice(), hid: def.hid.slice(), key: def.key.slice(),
      cols: def.cols, ci: [], open: [0],
      wait: [], belt: [], pend: [], mq: [],
      tick: 0, nextId: 1000, taps: 0, peak: 0, status: 'play', why: '', merges: 0, hits: 0,
      chain: def.chain ? 1 : 0, chainMax: 0, chains: 0,
      total: 0, left: 0, ev: [],
      force: def.force && def.force.length ? def.force.slice() : null   // 튜토리얼: 이 순서로만 누를 수 있음 (3스테이지 첫 합체)
    };
    for (var i = 0; i < NC; i++) st.ci.push(0);
    for (var k = 0; k < NS; k++) st.wait.push(null);
    var nk = 0; st.key.forEach(function (v) { if (v > nk) nk = v; });
    for (var j = 1; j <= nk; j++) st.open.push(0);
    st.cells.forEach(function (c) { if (c) st.total++; });
    st.left = st.total;
    for (var y = 0; y < st.H; y++) exposeRow(st, y);
    for (var x = 0; x < st.W; x++) exposeCol(st, x);
    st.ev.length = 0;   // 처음 드러난 것은 사건이 아님
    return st;
  }
  function emit(st, e) { if (st.ev) st.ev.push(e); }

  // ───── 컨베이어 칸 ─────
  /** 칸 p → {x, y, s} (격자 좌표, 그림 밖 -1·W·H). s: 0 모서리 · 1 왼쪽(행) · 2 위(열) · 3 오른쪽(행) · 4 아래(열) */
  function ring(W, H, p) {
    if (p <= 0) return { x: -1, y: H, s: 0 };
    if (p <= H) return { x: -1, y: H - p, s: 1 };
    if (p === H + 1) return { x: -1, y: -1, s: 0 };
    if (p <= H + 1 + W) return { x: p - H - 2, y: -1, s: 2 };
    if (p === H + W + 2) return { x: W, y: -1, s: 0 };
    if (p <= 2 * H + W + 2) return { x: W, y: p - (H + W + 3), s: 3 };
    if (p === 2 * H + W + 3) return { x: W, y: H, s: 0 };
    if (p <= 2 * H + 2 * W + 3) return { x: W - 1 - (p - (2 * H + W + 4)), y: H, s: 4 };
    return { x: -1, y: H, s: 0 };
  }
  /** 칸 p 에서 보이는 맨 바깥 구슬 칸 번호 (없으면 -1) */
  function target(st, p) {
    var r = ring(st.W, st.H, p), W = st.W, H = st.H, c = st.cells, i;
    if (r.s === 1) { for (i = 0; i < W; i++) if (c[r.y * W + i]) return r.y * W + i; }
    else if (r.s === 2) { for (i = 0; i < H; i++) if (c[i * W + r.x]) return i * W + r.x; }
    else if (r.s === 3) { for (i = W - 1; i >= 0; i--) if (c[r.y * W + i]) return r.y * W + i; }
    else if (r.s === 4) { for (i = H - 1; i >= 0; i--) if (c[i * W + r.x]) return i * W + r.x; }
    return -1;
  }
  function reveal(st, i) { if (i >= 0 && st.hid[i]) { st.hid[i] = 0; emit(st, { t: 'reveal', i: i }); } }
  function exposeRow(st, y) {
    var W = st.W, a = -1, b = -1, i;
    for (i = 0; i < W; i++) if (st.cells[y * W + i]) { a = y * W + i; break; }
    for (i = W - 1; i >= 0; i--) if (st.cells[y * W + i]) { b = y * W + i; break; }
    reveal(st, a); reveal(st, b);
  }
  function exposeCol(st, x) {
    var W = st.W, H = st.H, a = -1, b = -1, i;
    for (i = 0; i < H; i++) if (st.cells[i * W + x]) { a = i * W + x; break; }
    for (i = H - 1; i >= 0; i--) if (st.cells[i * W + x]) { b = i * W + x; break; }
    reveal(st, a); reveal(st, b);
  }
  /** 바깥에서 보이는 칸인가 (네 방향 중 하나에서 맨 앞) */
  function exposed(st, i) {
    var W = st.W, H = st.H, x = i % W, y = (i / W) | 0, c = st.cells, k, ok;
    if (!c[i]) return false;
    ok = true; for (k = 0; k < x; k++) if (c[y * W + k]) { ok = false; break; } if (ok) return true;
    ok = true; for (k = W - 1; k > x; k--) if (c[y * W + k]) { ok = false; break; } if (ok) return true;
    ok = true; for (k = 0; k < y; k++) if (c[k * W + x]) { ok = false; break; } if (ok) return true;
    ok = true; for (k = H - 1; k > y; k--) if (c[k * W + x]) { ok = false; break; }
    return ok;
  }
  function removeCell(st, i, by) {
    var c = st.cells[i], W = st.W;
    st.cells[i] = 0; st.hid[i] = 0; st.left--;
    var k = st.key[i];
    if (k && !st.open[k]) { st.open[k] = 1; emit(st, { t: 'unlock', k: k, i: i }); }
    exposeRow(st, (i / W) | 0); exposeCol(st, i % W);
    return c;
  }

  // ───── 분대 ─────
  function front(st, col) { var q = st.cols[col]; return st.ci[col] < q.length ? q[st.ci[col]] : null; }
  function locked(st, s) { return !!(s && s.lock && !st.open[s.lock]); }
  function onBelt(st) { return st.belt.length + st.pend.length; }
  function used(st) { var n = 0; for (var i = 0; i < NS; i++) if (st.wait[i]) n++; return n; }
  function cp(s) { var o = { id: s.id, c: s.c, n: s.n, big: s.big ? 1 : 0, lock: 0, pos: -1, et: -1, streak: 0, lh: -99 }; if (s.ch) o.ch = s.ch; return o; }
  /** 합체에 낄 수 있는 대기칸 분대: v0.1 = 빅 아님 · (v0.2) 연쇄 판 = 빅도 */
  function mergeable(st, w) { return !!(w && !w.merging && (st.chain || !w.big)); }

  /** 탭: k = 'col' | 'wait', i = 열/칸 번호 → {ok, why, id} */
  function tap(st, k, i) {
    if (st.status !== 'play') return { ok: false, why: 'over' };
    if (st.force && st.force[0] !== k.charAt(0) + i) return { ok: false, why: 'guide' };
    var s;
    if (k === 'col') {
      s = front(st, i);
      if (!s) return { ok: false, why: 'empty' };
      if (locked(st, s)) return { ok: false, why: 'locked' };
      if (onBelt(st) >= C.beltCap) return { ok: false, why: 'full' };
      st.ci[i]++; s = cp(s);
    } else {
      s = st.wait[i];
      if (!s) return { ok: false, why: 'empty' };
      if (s.merging) return { ok: false, why: 'busy' };
      if (onBelt(st) >= C.beltCap) return { ok: false, why: 'full' };
      st.wait[i] = null; s = cp(s);
    }
    st.taps++;
    if (st.force) { st.force.shift(); if (!st.force.length) st.force = null; }
    if (entryFree(st)) { s.pos = 0; s.et = st.tick; st.belt.push(s); emit(st, { t: 'enter', id: s.id, from: k, i: i }); }
    else { st.pend.push(s); emit(st, { t: 'queue', id: s.id, from: k, i: i }); }
    return { ok: true, id: s.id };
  }
  function entryFree(st) { for (var i = 0; i < st.belt.length; i++) if (st.belt[i].pos <= 0) return false; return true; }

  /** 한 틱 */
  function step(st) {
    if (st.status !== 'play') return;
    st.tick++;
    if (st.pend.length && entryFree(st)) { var e = st.pend.shift(); e.pos = 0; e.et = st.tick; st.belt.push(e); emit(st, { t: 'enter', id: e.id }); }
    var list = st.belt.slice();
    for (var j = 0; j < list.length && st.status === 'play'; j++) {
      var b = list[j];
      if (b.et === st.tick) continue;
      b.pos++;
      if (b.pos >= st.L) { arrive(st, b); continue; }
      var t = target(st, b.pos);
      if (t >= 0 && st.cells[t] === b.c && !st.hid[t]) {
        removeCell(st, t, b.id); b.n--; st.hits++;
        b.streak = st.tick - b.lh <= RUSH_T ? b.streak + 1 : 1; b.lh = st.tick;
        emit(st, { t: 'hit', id: b.id, i: t, c: b.c, p: b.pos, streak: b.streak, big: b.big });
        if (b.n <= 0) { st.belt.splice(st.belt.indexOf(b), 1); emit(st, { t: 'leave', id: b.id, p: b.pos }); }
      }
    }
    for (var m = 0; m < st.mq.length && st.status === 'play'; m++) if (st.mq[m].at <= st.tick) { resolveMerge(st, st.mq.splice(m, 1)[0]); m--; }
    if (st.status === 'play' && st.left <= 0) { st.status = 'win'; emit(st, { t: 'win' }); }
  }
  function arrive(st, b) {
    st.belt.splice(st.belt.indexOf(b), 1);
    b.pos = -1; b.streak = 0; b.et = -1;
    var slot = st.wait.indexOf(null);
    if (slot < 0) while (st.mq.length) resolveMerge(st, st.mq.shift());   // 가득 참: 기다리던 합체를 먼저
    slot = st.wait.indexOf(null);
    if (slot < 0 && (st.chain || !b.big)) {
      var pick = gatherSlots(st, b.c, units(st, b));
      if (pick) { doMerge(st, pick, b); return; }   // 실패 판정보다 합체 먼저
    }
    if (slot < 0) { st.status = 'fail'; st.why = 'full'; emit(st, { t: 'fail', why: 'full', id: b.id, c: b.c }); return; }
    st.wait[slot] = b;
    st.peak = Math.max(st.peak, used(st));
    emit(st, { t: 'arrive', id: b.id, slot: slot });
    checkMerge(st);
  }
  /** 합체 몫: 보통 1대 = 1 · (v0.2 연쇄 판) 빅 버기 = C.chainBig 대 몫 (3 몫이 모이면 합체) */
  function units(st, w) { return w.big && st.chain ? (C.chainBig || 1) : 1; }
  /** 색 c 로 3 몫을 채울 대기칸들 (빅 먼저 = 연쇄를 잇게). have = 이미 있는 몫(돌아오는 분대). 모자라면 null */
  function gatherSlots(st, c, have) {
    var same = [], i;
    for (i = 0; i < NS; i++) { var w = st.wait[i]; if (mergeable(st, w) && w.c === c) same.push(i); }
    if (st.chain) same.sort(function (a, b) { return (st.wait[b].big ? 1 : 0) - (st.wait[a].big ? 1 : 0) || a - b; });
    var got = have || 0, out = [];
    for (i = 0; i < same.length && got < 3; i++) { out.push(same[i]); got += units(st, st.wait[same[i]]); }
    return got >= 3 ? out.sort(function (a, b) { return a - b; }) : null;
  }
  function checkMerge(st) {
    for (var c = 1; c <= 5; c++) {
      var same = gatherSlots(st, c, 0);
      if (same) {
        same.forEach(function (k) { st.wait[k].merging = 1; });
        st.mq.push({ at: st.tick + MERGE_T, slots: same });
        emit(st, { t: 'gather', slots: same, c: c });
      }
    }
  }
  function resolveMerge(st, m) {
    var ss = m.slots.map(function (k) { return st.wait[k]; }).filter(Boolean), u = 0;
    ss.forEach(function (w) { u += units(st, w); });
    if (ss.length < m.slots.length || u < 3) return;
    m.slots.forEach(function (k) { st.wait[k] = null; });
    bigBuggi(st, ss, m.slots[0], m.slots);
  }
  function doMerge(st, slots, b) {
    var ss = slots.map(function (k) { return st.wait[k]; });
    slots.forEach(function (k) { st.wait[k] = null; });
    bigBuggi(st, ss.concat([b]), slots[0], slots.concat([-1]));
  }
  /** 그 색 구슬(드러난 것)이 가장 많은 한 줄. 같으면 가로 먼저, 위/왼쪽 먼저 → {dir, idx, cells} */
  function bestLine(st, c) {
    var W = st.W, H = st.H, best = null, bn = 0, x, y, n, a;
    for (y = 0; y < H; y++) { a = []; for (x = 0; x < W; x++) { var i = y * W + x; if (st.cells[i] === c && !st.hid[i]) a.push(i); } if (a.length > bn) { bn = a.length; best = { dir: 'row', idx: y, cells: a }; } }
    for (x = 0; x < W; x++) { a = []; for (y = 0; y < H; y++) { var j = y * W + x; if (st.cells[j] === c && !st.hid[j]) a.push(j); } if (a.length > bn) { bn = a.length; best = { dir: 'col', idx: x, cells: a }; } }
    return best;
  }
  function bigBuggi(st, ss, slot, from) {
    var c = ss[0].c, n = 0, ch = 0;
    ss.forEach(function (s) { n += s.n; if (s.big) ch = Math.max(ch, s.ch || 1); });
    ch = st.chain ? ch + 1 : 1;   // (v0.2) 연쇄 번호: 낀 빅의 번호 + 1 (빅이 없으면 1)
    var big = { id: st.nextId++, c: c, n: n, big: 1, lock: 0, pos: -1, et: -1, streak: 0, lh: -99 };
    if (st.chain) { big.ch = ch; st.chainMax = Math.max(st.chainMax | 0, ch); if (ch >= 2) st.chains = (st.chains | 0) + 1; }
    var line = bestLine(st, c), cleared = [];
    if (line) for (var k = 0; k < line.cells.length && big.n > 0; k++) { removeCell(st, line.cells[k], big.id); big.n--; st.hits++; cleared.push(line.cells[k]); }
    st.merges++;
    emit(st, { t: 'merge', id: big.id, c: c, slot: slot, from: from, ids: ss.map(function (s) { return s.id; }), line: line ? { dir: line.dir, idx: line.idx } : null, cleared: cleared, n: big.n, ch: ch });
    if (big.n > 0) { st.wait[slot] = big; st.peak = Math.max(st.peak, used(st)); }
    else emit(st, { t: 'leave', id: big.id, big: 1 });
    if (st.left <= 0 && st.status === 'play') { st.status = 'win'; emit(st, { t: 'win' }); }
    else if (st.chain && st.status === 'play' && big.n > 0) checkMerge(st);   // (v0.2) 한 줄을 지운 바로 뒤: 같은 색 3대가 다시 모였으면 곧바로 다음 합체
  }

  function idle(st) { return !st.belt.length && !st.pend.length && !st.mq.length; }
  /** 지금 누를 수 있는 것 */
  function actions(st) {
    var a = [];
    for (var i = 0; i < NC; i++) { var s = front(st, i); if (s && !locked(st, s)) a.push({ k: 'col', i: i, c: s.c, n: s.n }); }
    for (var j = 0; j < NS; j++) { var w = st.wait[j]; if (w && !w.merging) a.push({ k: 'wait', i: j, c: w.c, n: w.n, big: w.big }); }
    if (st.force) a = a.filter(function (x) { return x.k.charAt(0) + x.i === st.force[0]; });
    return a;
  }
  /** 막힘: 컨베이어가 비었고 분대 줄에서 낼 분대가 없으며(다 잠김/빔), 대기칸 어떤 분대를 보내도 하나도 못 맞히면 */
  function stuck(st) {
    if (st.status !== 'play' || !idle(st)) return false;
    var a = actions(st);
    if (!a.length) return true;
    if (a.some(function (x) { return x.k === 'col'; })) return false;
    for (var i = 0; i < a.length; i++) { var s2 = clone(st); s2.ev = null; act(s2, a[i], 0, true); if (s2.left < st.left || s2.status === 'win') return false; }
    return true;
  }
  /** 봇용 한 수: 누르고 컨베이어가 빌 때까지 (순서대로 한 대씩 = 사람이 할 수 있는 풀이) */
  function act(st, a, maxT, noStuck) {
    var r = tap(st, a.k, a.i);
    if (!r.ok) return r;
    var lim = st.tick + (maxT || st.L * 3 + 20);
    while (st.status === 'play' && !idle(st) && st.tick < lim) step(st);
    if (!noStuck && st.status === 'play' && stuck(st)) { st.status = 'fail'; st.why = 'stuck'; emit(st, { t: 'fail', why: 'stuck' }); }
    return r;
  }
  function cpw(s) { if (!s) return null; var o = {}; for (var k in s) o[k] = s[k]; return o; }
  function clone(st) {
    var o = {};
    for (var k in st) o[k] = st[k];
    o.cells = st.cells.slice(); o.hid = st.hid.slice(); o.ci = st.ci.slice(); o.open = st.open.slice();
    o.wait = st.wait.map(cpw); o.belt = st.belt.map(cpw); o.pend = st.pend.map(cpw);
    o.mq = st.mq.map(function (m) { return { at: m.at, slots: m.slots.slice() }; });
    o.force = st.force ? st.force.slice() : null;
    o.ev = st.ev ? [] : null;
    return o;
  }
  /** 같은 판 판정 (봇 기억): 구슬 + 줄에서 나간 수 + 대기칸(순서 무관) */
  function stateKey(st) {
    var w = st.wait.filter(Boolean).map(function (s) { return s.c + ':' + s.n + (s.big ? 'B' : ''); }).sort().join(',');
    return st.cells.join('') + '|' + st.ci.join(',') + '|' + w;
  }
  /** 바깥에서 보이는 색별 구슬 수 (숨은 것 빼고) */
  function exposedCount(st) {
    var n = [0, 0, 0, 0, 0, 0];
    for (var i = 0; i < st.cells.length; i++) if (st.cells[i] && !st.hid[i] && exposed(st, i)) n[st.cells[i]]++;
    return n;
  }
  function hash(st) { return fnv(stateKey(st) + '|' + st.tick + '|' + st.status + '|' + st.taps); }
  /** 색별 남은 구슬 = 색별 남은 탄 (검사용) */
  function ammoCheck(st) {
    var m = [0, 0, 0, 0, 0, 0], a = [0, 0, 0, 0, 0, 0];
    st.cells.forEach(function (c) { if (c) m[c]++; });
    st.cols.forEach(function (q, i) { for (var k = st.ci[i]; k < q.length; k++) a[q[k].c] += q[k].n; });
    st.wait.concat(st.belt, st.pend).forEach(function (s) { if (s) a[s.c] += s.n; });
    return { marbles: m, ammo: a, ok: m.join() === a.join() };
  }

  G.core = {
    rng: rng, rint: rint, fnv: fnv, parsePic: parsePic, parseCols: parseCols, colsText: colsText,
    newGame: newGame, ring: ring, target: target, exposed: exposed, exposedCount: exposedCount, bestLine: bestLine,
    tap: tap, step: step, act: act, idle: idle, actions: actions, stuck: stuck, front: front, locked: locked, used: used, onBelt: onBelt,
    clone: clone, stateKey: stateKey, mergeable: mergeable, hash: hash, ammoCheck: ammoCheck, MERGE_T: MERGE_T, RUSH_T: RUSH_T
  };
})(typeof window !== 'undefined' ? window : globalThis);

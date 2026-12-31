/* 버기 블록 직소 — 화면 단계(첫 화면·그림 고르기·퍼즐·도감), 입력(끌기·탭 회전·키), 연출(놓기·힌트·완성 공개), 저장, 루프, 자동 일시정지 */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, U = C.ui, K = G.core, R = G.render, A = G.audio, store = G.storage;
  var N = C.pictures.length;

  var KEY = C.keys;
  var S = G.S = {
    screen: 'title', time: 0, run: null, saved: store.getRun(KEY.run), savedDaily: store.getRun(KEY.runDaily), ask: null,
    stars: store.getStars(), best: store.getBest(), dex: store.getDex(), dailyRec: null,
    buttons: [], press: null, pd: null, drag: null, trayPage: 0,
    hint: null, reveal: null, result: null, paused: false, confirm: null, dexOpen: -1,
    toast: null, shake: store.getShake(), shakeT: 0, parts: [], rotAnim: {}, wiggle: {}, pop: {}, onboard: !store.isOnboarded()
  };

  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function newSeed() { return ((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0; }
  function toast(msg, t) { S.toast = { msg: msg, t: t || 1.8 }; }
  function dailyInfo() { var d = G.daily.today(); if (!S.dailyRec || S.dailyRec.date !== d) S.dailyRec = store.getDaily(d); return S.dailyRec; }
  // 옛 저장(v0.1): 오늘의 그림도 buggi5_run 하나에 있었음 → buggi5_run_daily 로 옮김 (아무것도 안 지움)
  if (S.saved && S.saved.daily) {
    if (!S.savedDaily) { store.setRun(S.saved, KEY.runDaily); S.savedDaily = S.saved; }
    store.clearRun(KEY.run); S.saved = null;
  }
  /** 오늘의 그림은 buggi5_run_daily, 일반 그림은 buggi5_run (서로 안 덮음) */
  function saveRun() {
    if (!S.run || S.screen !== 'play' || S.run.done) return;
    if (S.run.daily) { store.setRun(S.run, KEY.runDaily); S.savedDaily = S.run; }
    else { store.setRun(S.run, KEY.run); S.saved = S.run; }
  }
  function placedCells(run) {
    var pz = K.puzzle(run), n = 0, all = 0;
    pz.pieces.forEach(function (p, i) { all += p.cells.length; if (run.place[i]) n += p.cells.length; });
    return [n, all];
  }
  /** 이어하던 판이 정말 사라질 만한지 (조각을 놓음 · 힌트를 씀 · 조각을 돌림 · 시간이 흐름) — v0.1.1: 허브 「이어하기」 기준(t > 0 또는 놓은 조각)과 같게 + 회전 */
  function rotated(run) { try { var pz = K.puzzle(run); return pz.pieces.some(function (p, i) { return run.rot[i] !== p.start; }); } catch (e) { return false; } }
  function hasProgress(run) { return !!run && !run.done && (K.placedCount(run) > 0 || run.hintUsed || (+run.t || 0) > 0 || rotated(run)); }
  /** 새 판이 이어하던 일반 판을 덮어쓸 때: 확인 창 (브라우저 confirm 대신 캔버스 카드). 아무것도 안 지우면 바로 시작 */
  function guard(go) {
    if (hasProgress(S.saved)) { S.ask = { run: S.saved, go: go }; return; }
    go();
  }

  // ───── 판 시작 ─────
  function begin(run) {
    S.run = run; S.screen = 'play'; S.paused = false; S.confirm = null; S.drag = null; S.hint = null; S.reveal = null; S.result = null;
    S.trayPage = 0; S.rotAnim = {}; S.wiggle = {}; S.pop = {}; S.parts = [];
    if (run.hintUsed && run.hintPiece >= 0) S.hint = { i: run.hintPiece, t: 0 };   // 이어하기: 힌트 자리 점선은 남김
    saveRun();
  }
  function startPic(pid, seed) {
    if (seed == null) seed = S.stars[pid] > 0 ? newSeed() : K.baseSeed(pid);
    guard(function () { begin(K.newRun(pid, seed, null)); A.click(); });
  }
  /** 오늘의 그림: 따로 저장된 오늘 판이 있으면 언제 와도(다른 그림을 하고 와도) 같은 판·같은 힌트·같은 시간으로 이어서.
   * 공식 기록은 첫 판만 (끝난 뒤는 연습 판). 일반 판(buggi5_run)은 건드리지 않음 → 허브 #daily 진입이 아무것도 안 지움 */
  function startDaily() {
    var date = G.daily.today(), dz = G.daily.puzzleFor(date), rec = dailyInfo();
    if (S.savedDaily && S.savedDaily.daily === date) { begin(S.savedDaily); return; }   // 하던 오늘의 그림 이어서
    var run = K.newRun(dz.pid, dz.seed, date);
    run.practice = !!rec.done;
    rec.plays++; store.setDaily(rec);
    begin(run);
    A.click();
  }
  /** 날이 바뀐 오늘의 그림 이어하기는 버린다 (기록 없음 — 실패 보상·위로 없음) */
  function staleCheck() {
    var sd = S.savedDaily;
    if (sd && sd.daily !== G.daily.today() && !(S.screen === 'play' && S.run === sd)) { store.clearRun(KEY.runDaily); S.savedDaily = null; }
  }

  // ───── 기록 ─────
  function finish() {
    var run = S.run, pid = run.pid, st = K.stars(run), n = st.filter(Boolean).length;
    var firstCard = !S.dex[pid];
    S.dex[pid] = true; store.setDex(S.dex);
    var newStar = n > S.stars[pid];
    if (newStar) { S.stars[pid] = n; store.setStars(S.stars); }
    var t = Math.max(1, Math.round(run.t)), newBest = !S.best[pid] || t < S.best[pid];
    if (newBest) { S.best[pid] = t; store.setBest(S.best); }
    var daily = null;
    if (run.daily) {
      var rec = store.getDaily(run.daily);
      if (!rec.done && !run.practice) {
        rec.done = true; rec.stars = st; rec.time = t; rec.hint = run.hintUsed; rec.pieces = run.place.length; rec.diff = K.picture(pid).diff; rec.plays = Math.max(1, rec.plays);
        store.setDaily(rec); S.dailyRec = null; daily = rec;
      }
    }
    if (run.daily) { store.clearRun(KEY.runDaily); S.savedDaily = null; } else { store.clearRun(KEY.run); S.saved = null; }
    S.result = { stars: st, n: n, t: t, firstCard: firstCard, newBest: newBest && !firstCard, daily: daily, practice: !!run.practice };
    if (S.onboard) { S.onboard = false; store.setOnboarded(); }
  }

  // ───── 퍼즐 조작 ─────
  function L() { return R.layout(S.run.pid); }
  function trayList() {
    var out = [];
    for (var i = 0; i < S.run.place.length; i++) if (!S.run.place[i] && !(S.drag && S.drag.i === i)) out.push(i);
    return out;
  }
  var T = C.tray, SLOT_W = T.w / T.cols, SLOT_H = (T.h - 16) / T.rows, PER = T.cols * T.rows;
  function pages() { return Math.max(1, Math.ceil(trayList().length / PER)); }
  function slotRect(k) { var col = k % T.cols, row = Math.floor(k / T.cols); return { x: T.x + col * SLOT_W, y: T.y + 8 + row * SLOT_H, w: SLOT_W, h: SLOT_H }; }
  /** 트레이 미니 칸: 판 칸 × 0.72 (슬롯에 안 들어가면 그만큼만 — 긴 막대) */
  function miniSize(cells) { var b = K.bbox(cells); return Math.max(8, Math.min(Math.round(L().cs * T.miniK), Math.floor((SLOT_W - T.pad) / b.w), Math.floor((SLOT_H - T.pad) / b.h))); }
  function trayHit(x, y) {
    var list = trayList(), p = Math.min(S.trayPage, pages() - 1);
    for (var k = 0; k < PER; k++) {
      var i = list[p * PER + k]; if (i == null) break;
      var r = slotRect(k);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
    }
    return -1;
  }
  function boardCell(x, y) {
    var l = L(), cx = Math.floor((x - l.x) / l.cs), cy = Math.floor((y - l.y) / l.cs);
    if (cx < 0 || cy < 0 || cx >= l.gw || cy >= l.gh) return null;
    return [cx, cy];
  }
  function cellsOf(i, r) { return K.rot(K.puzzle(S.run).pieces[i].cells, r); }
  /** 조각 그림 옵션: 제 해답 자리 그림 조각을 지님. 트레이·끄는 중 = 난이도별 tint, 판 위 = max(tint, peekAlpha) */
  function art(i, r, o, onBoard) {
    var p = K.puzzle(S.run).pieces[i], t = C.tint[K.picture(S.run.pid).diff];
    var a = onBoard ? Math.max(t, C.peekAlpha) : t;
    if (a <= 0) return o;
    o.peek = S.run.pid; o.rot = r; o.peekAlpha = a;
    o.src = p.cells.map(function (q) { return [p.sol[0] + q[0], p.sol[1] + q[1]]; });
    return o;
  }

  function shake() { if (S.shake === 'on') S.shakeT = C.shakeMs / 1000; }
  function chips(i) {
    var pl = S.run.place[i], l = L();
    cellsOf(i, pl.r).forEach(function (q) {
      var cx = l.x + (pl.x + q[0] + 0.5) * l.cs, cy = l.y + (pl.y + q[1] + 0.5) * l.cs;
      for (var k = 0; k < 2; k++) S.parts.push({ x: cx, y: cy, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 60, life: 0.45, max: 0.45, col: Math.random() < 0.5 ? U.woodLight : U.grain, size: 2 + Math.random() * 2, g: 260 });
    });
  }
  function onPlaced(i) {
    A.place(K.placedCount(S.run) - 1);
    S.pop[i] = 0.18; chips(i); shake();
    if (S.onboard) { S.onboard = false; store.setOnboarded(); }
    if (S.run.done) { S.reveal = { t: 0 }; S.drag = null; finish(); A.reveal(); }
    else saveRun();
  }
  function startDrag(pd) {
    var run = S.run, i = pd.cand.i, l = L(), cs = l.cs, r, gx, gy, orig = null;
    if (pd.cand.from === 'board') {
      orig = run.place[i]; r = orig.r;
      gx = pd.x - (l.x + orig.x * cs); gy = pd.y - (l.y + orig.y * cs);
      K.unplace(run, i);
    } else {
      r = run.rot[i]; var b = K.bbox(cellsOf(i, r)); gx = b.w * cs / 2; gy = b.h * cs / 2;
    }
    S.drag = { i: i, r: r, from: pd.cand.from, orig: orig, px: pd.x, py: pd.y, gx: gx, gy: gy, lift: pd.type === 'mouse' ? 0 : C.liftTouch, liftT: 0, snap: null };
    A.pick();
    updateSnap();
  }
  function updateSnap() {
    var d = S.drag, l = L(), lift = d.lift * Math.min(1, d.liftT / 0.1);
    var ox = (d.px - d.gx - l.x) / l.cs, oy = (d.py - d.gy - lift - l.y) / l.cs;
    var g = K.occ(S.run, d.i), best = null, bd = 0.75;
    var bx = Math.round(ox), by = Math.round(oy);
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      var x = bx + dx, y = by + dy, dist = Math.hypot(x - ox, y - oy);
      if (dist < bd && K.canPlace(S.run, d.i, d.r, x, y, g)) { bd = dist; best = { x: x, y: y }; }
    }
    d.snap = best;
  }
  function rotateDrag() {
    var d = S.drag; if (!d) return;
    d.r = (d.r + 1) % 4; S.run.rot[d.i] = d.r;
    var b = K.bbox(cellsOf(d.i, d.r)), cs = L().cs; d.gx = b.w * cs / 2; d.gy = b.h * cs / 2;
    A.turn(); updateSnap();
  }
  function drop() {
    var d = S.drag, run = S.run; S.drag = null;
    if (d.snap && K.place(run, d.i, d.r, d.snap.x, d.snap.y)) { onPlaced(d.i); return; }
    var overTray = d.py > T.y - 10;
    if (d.from === 'board' && !overTray && d.orig && K.place(run, d.i, d.orig.r, d.orig.x, d.orig.y)) { A.bad(); S.wiggle[d.i] = 0.3; saveRun(); return; }
    run.rot[d.i] = d.r;
    var list = trayList(), k = list.indexOf(d.i); if (k >= 0) S.trayPage = Math.floor(k / PER);
    A.back(); saveRun();
  }
  function tapTray(i) { S.run.rot[i] = (S.run.rot[i] + 1) % 4; S.rotAnim[i] = 0.12; A.turn(); saveRun(); }
  function tapBoard(i) {
    var run = S.run, pl = run.place[i], nr = (pl.r + 1) % 4;
    var ob = K.bbox(cellsOf(i, pl.r)), nb = K.bbox(cellsOf(i, nr));
    var cx = pl.x + ob.w / 2, cy = pl.y + ob.h / 2, x0 = Math.round(cx - nb.w / 2), y0 = Math.round(cy - nb.h / 2);
    var offs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
    var g = K.occ(run, i);
    for (var k = 0; k < offs.length; k++) {
      if (K.canPlace(run, i, nr, x0 + offs[k][0], y0 + offs[k][1], g)) {
        K.unplace(run, i); K.place(run, i, nr, x0 + offs[k][0], y0 + offs[k][1]);
        S.rotAnim[i] = 0.12; A.turn();
        if (run.done) onPlaced(i); else saveRun();
        return;
      }
    }
    S.wiggle[i] = 0.3; A.bad();
  }
  function useHint() {
    var run = S.run;
    if (!run || run.done) return;
    if (run.hintUsed) {   // v0.1.1: 「힌트 다 씀」 → 이미 쓴 힌트 칸을 다시 반짝 + 토스트 + 짧은 소리
      if (run.hintPiece >= 0 && !K.atSolution(run, run.hintPiece)) {
        S.hint = { i: run.hintPiece, t: C.hintSec };
        var kk = trayList().indexOf(run.hintPiece); if (kk >= 0) S.trayPage = Math.floor(kk / PER);
      }
      toast('오늘 힌트는 다 썼어요', 1.6); A.hintNo();
      if (G.debug) G.debug.hintNo = (G.debug.hintNo || 0) + 1;
      return;
    }
    var i = K.hintFor(run); if (i < 0) return;
    run.hintUsed = true; run.hintPiece = i; S.hint = { i: i, t: C.hintSec };
    var k = trayList().indexOf(i); if (k >= 0) S.trayPage = Math.floor(k / PER);
    A.hint(); saveRun();
  }
  /** 처음부터: 조각만 트레이로. 힌트 사용(hintUsed·hintPiece)·흐른 시간·오늘의 그림 날짜는 그대로 (회의 #16 — 힌트 쓰고 처음부터 해서 「힌트 없이」 별 얻기 막음) */
  function restart() {
    var run = S.run, fresh = K.newRun(run.pid, run.seed, run.daily); fresh.practice = run.practice;
    fresh.hintUsed = run.hintUsed; fresh.hintPiece = run.hintPiece; fresh.t = run.t; fresh.moves = run.moves;
    begin(fresh); A.click();
  }

  // ───── 버튼 ─────
  function goHub() { saveRun(); window.location.href = C.hubUrl; }
  function onButton(id) {
    A.click();
    var m;
    if (id === 'askKeep') { var ar = S.ask && S.ask.run; S.ask = null; if (ar) begin(ar); return; }
    if (id === 'askNew') { var go = S.ask && S.ask.go; S.ask = null; if (go) go(); return; }
    if (id === 'askClose') { S.ask = null; return; }
    if (id === 'askCard') return;
    if (id === 'home') { G.home.press(goHub); return; }
    if (id === 'start') { var first = S.stars.every(function (v) { return !v; }); if (first) startPic(0); else S.screen = 'select'; return; }
    if (id === 'continue') { if (S.saved) begin(S.saved); return; }
    if (id === 'pick') { S.screen = 'select'; return; }
    if (id === 'daily') { startDaily(); return; }
    if (id === 'dex') { S.screen = 'dex'; S.dexOpen = -1; return; }
    if (id === 'back') { S.screen = 'title'; S.dexOpen = -1; return; }
    if (id === 'mute') { A.toggleMute(); return; }
    if (id === 'shake') { S.shake = S.shake === 'on' ? 'off' : 'on'; store.setShake(S.shake); shake(); return; }
    if ((m = /^pic(\d+)$/.exec(id))) { startPic(+m[1]); return; }
    if ((m = /^card(\d+)$/.exec(id))) { S.dexOpen = +m[1]; return; }
    if (id === 'cardClose') { S.dexOpen = -1; return; }
    if (id === 'pause') { S.paused = true; saveRun(); return; }
    if (id === 'resume') { S.paused = false; return; }
    if (id === 'restart') { S.confirm = 'restart'; return; }
    if (id === 'yes') { S.confirm = null; restart(); return; }
    if (id === 'no') { S.confirm = null; return; }
    if (id === 'toSelect') { saveRun(); S.screen = 'select'; S.paused = false; return; }
    if (id === 'menuHome') { G.home.press(goHub); return; }
    if (id === 'hint') { useHint(); return; }
    if (id === 'prev') { S.trayPage = Math.max(0, S.trayPage - 1); return; }
    if (id === 'next') { S.trayPage = Math.min(pages() - 1, S.trayPage + 1); return; }
    if (id === 'nextPic') { startPic((S.run.pid + 1) % N); return; }
    if (id === 'again') { startPic(S.run.pid, newSeed()); return; }
    if (id === 'share') {
      var rec = store.getDaily(S.run.daily);
      G.share.send(G.share.text(rec, S.run.daily), function (how) { if (G.debug) G.debug.lastShare = how; toast(how === 'copied' ? '결과를 복사했어요' : how === 'shared' ? '공유했어요' : how === 'cancel' ? '' : '복사가 안 돼요', 1.8); });
      return;
    }
  }

  // ───── 입력 ─────
  function hitButton(x, y) {
    for (var i = S.buttons.length - 1; i >= 0; i--) { var b = S.buttons[i]; if (x >= b.x && x < b.x + b.w && y >= b.y - 2 && y < b.y + b.h + 4) return b; }
    return null;
  }
  function modal() { return S.ask || S.paused || S.confirm || S.reveal || S.dexOpen >= 0; }
  function onDown(e) {
    A.unlock();
    var p = R.toLogical(e.clientX, e.clientY);
    if (S.drag) { if (e.pointerId !== S.drag.pid) rotateDrag(); return; }   // 끄는 중 다른 손가락 탭 = 돌리기
    if (e.button === 2) return;
    S.pd = { x: p[0], y: p[1], sx: p[0], sy: p[1], t: now(), id: e.pointerId, type: e.pointerType || 'mouse', cand: null };
    var b = hitButton(p[0], p[1]);
    if (b) { S.press = b.id; return; }
    if (S.screen === 'play' && S.run && !S.run.done && !S.paused && !S.confirm) {
      var bc = boardCell(p[0], p[1]);
      if (bc) { var o = K.occ(S.run)[bc[1] * K.puzzle(S.run).w + bc[0]]; if (o >= 0) { S.pd.cand = { from: 'board', i: o }; return; } }
      var ti = trayHit(p[0], p[1]);
      if (ti >= 0) S.pd.cand = { from: 'tray', i: ti };
      else if (p[1] > T.y) S.pd.swipe = true;   // 트레이 빈 곳 좌우 밀기 = 쪽 넘기기
    }
  }
  function onMove(e) {
    var p = R.toLogical(e.clientX, e.clientY), pd = S.pd;
    if (S.drag) { if (pd && e.pointerId !== pd.id) return; S.drag.px = p[0]; S.drag.py = p[1]; updateSnap(); return; }
    if (!pd || e.pointerId !== pd.id) return;
    pd.x = p[0]; pd.y = p[1];
    if (pd.cand && Math.hypot(pd.x - pd.sx, pd.y - pd.sy) > C.tapPx) {
      var sx = pd.x, sy = pd.y; pd.x = pd.sx; pd.y = pd.sy;
      startDrag(pd); S.drag.pid = pd.id; S.drag.px = sx; S.drag.py = sy; updateSnap();
    }
  }
  function onUp(e) {
    var p = R.toLogical(e.clientX, e.clientY), pd = S.pd;
    if (S.drag) { if (e.pointerId !== S.drag.pid) return; S.drag.px = p[0]; S.drag.py = p[1]; updateSnap(); drop(); S.pd = null; return; }
    if (!pd || e.pointerId !== pd.id) { S.pd = null; return; }
    S.pd = null;
    if (S.press) {
      var b = hitButton(p[0], p[1]), id = S.press; S.press = null;
      if (b && b.id === id) onButton(id);
      return;
    }
    if (pd.swipe && Math.abs(p[0] - pd.sx) > 40) { onButton(p[0] < pd.sx ? 'next' : 'prev'); return; }
    if (pd.cand) { if (pd.cand.from === 'tray') tapTray(pd.cand.i); else tapBoard(pd.cand.i); }
  }
  function onCancel() {
    if (S.drag) { S.drag.snap = null; drop(); }
    S.pd = null; S.press = null;
  }
  function onKey(e) {
    var k = e.key;
    if (S.ask) { if (k === 'Enter' || k === ' ') { e.preventDefault(); onButton('askKeep'); } else if (k === 'Escape') onButton('askClose'); return; }
    if (k === 'm' || k === 'M') { A.toggleMute(); return; }
    if (S.screen === 'play' && S.run && !S.run.done) {
      if (k === 'Escape' || k === 'p' || k === 'P') { if (S.confirm) S.confirm = null; else { S.paused = !S.paused; saveRun(); } return; }
      if ((k === 'r' || k === 'R' || k === ' ') && S.drag) { e.preventDefault(); rotateDrag(); return; }
      if ((k === 'h' || k === 'H') && !S.paused) { useHint(); return; }
      if (k === 'ArrowLeft') { onButton('prev'); return; }
      if (k === 'ArrowRight') { onButton('next'); return; }
    }
    if (k === 'Escape') { if (S.dexOpen >= 0) S.dexOpen = -1; else if (S.screen === 'select' || S.screen === 'dex') S.screen = 'title'; }
    if (k === 'Enter' && S.screen === 'title') onButton(S.saved ? 'continue' : 'start');
  }
  function autoPause() {
    if (S.screen === 'play' && S.run && !S.run.done) { S.paused = true; saveRun(); }
    if (S.drag) { S.drag.snap = null; drop(); }
    S.pd = null; S.press = null;
  }

  // ───── 그리기 ─────
  var c;
  function btn(id, x, y, w, h, label, o) {
    o = o || {};
    var b = { id: id, x: x, y: y, w: w, h: h, label: label, fill: o.fill, size: o.size, sub: o.sub, color: o.color, dim: o.dim, r: o.r, lw: o.lw };
    if (!o.noHit) S.buttons.push(b);
    if (!o.noDraw) R.button(b, S.press === id);
    return b;
  }
  function homeBtn(id, x, y, label, w) { var r = G.home.draw(c, x || 12, y || 12, label || '게임랜드', w || 112); S.buttons.push({ id: id || 'home', x: r.x, y: r.y, w: r.w, h: r.h }); }
  function toggles(y) {
    btn('mute', 40, y, 136, 44, A.isMuted() ? '🔇 소리 끔' : '🔊 소리 켬', { size: 15 });
    btn('shake', 184, y, 136, 44, S.shake === 'on' ? '흔들림 약하게' : '흔들림 끔', { size: 15 });
  }
  function dim(a) { c.fillStyle = 'rgba(20,12,6,' + (a == null ? 0.6 : a) + ')'; c.fillRect(0, 0, C.W, C.H); }
  function panel(x, y, w, h) { R.rr(c, x, y + 4, w, h, 20); c.fillStyle = U.ink; c.fill(); R.rr(c, x, y, w, h, 20); c.fillStyle = U.cream; c.fill(); c.lineWidth = 3; c.strokeStyle = U.ink; c.stroke(); }
  function mmss(t) { return G.share.mmss(t); }
  function starsRow(n, cx, y, r, gap) { for (var i = 0; i < 3; i++) R.star(cx + (i - 1) * gap, y, r, i < n); }

  function drawTitle() {
    homeBtn();
    var t = S.time;
    // 떠다니는 조각 장식 (원목 + 크레용)
    var deco = [[[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]]];
    var dpos = [[22, 110], [300, 96], [18, 222], [306, 216]];
    for (var k = 0; k < 4; k++) R.piece(deco[k], dpos[k][0], dpos[k][1] + Math.sin(t * 1.4 + k) * 4, 16, { lift: 3, color: k % 2 ? U.piece : '#f6dca8' });
    // 판 위 버기
    R.rr(c, 70, 84, 220, 196, 28); c.fillStyle = U.wood; c.fill(); c.lineWidth = 3; c.strokeStyle = U.ink; c.stroke();
    R.buggi(180, 186 + Math.sin(t * 2) * 3, 150);
    R.text('버기 블록 직소', 180, 314, 34, U.cream, 'center', 900, 6);
    R.text('조각을 맞추면 그림이 짠!', 180, 350, 15, '#f2d6a2', 'center', 800);
    var y = 376, d = dailyInfo(), got = S.dex.filter(Boolean).length, dMid = !d.done && S.savedDaily && S.savedDaily.daily === d.date;
    if (S.saved) { btn('continue', 40, y, 280, 52, '이어하기 · ' + C.pictures[S.saved.pid].name, { fill: '#bff5d5', size: 17 }); y += 62; }
    var first = S.stars.every(function (v) { return !v; });
    btn('start', 40, y, 280, 56, first ? '시작!' : '그림 고르기', { fill: U.gold, size: 21 }); y += 66;
    btn('daily', 40, y, 280, 52, (d.done ? '✓ ' : '☀ ') + '오늘의 그림' + (dMid ? ' · 이어하기' : '') + (d.done ? '  ' + '⭐'.repeat(d.stars.filter(Boolean).length) + ' ' + mmss(d.time) : ''), { fill: d.done ? '#e8dccb' : '#ffe9a8', size: 17 }); y += 62;
    btn('dex', 40, y, 280, 48, '📒 도감 ' + got + ' / ' + N, { size: 16 }); y += 58;
    toggles(Math.min(y, 584));
    R.text(C.version + ' (가제)', 348, 632, 10, 'rgba(242,214,162,0.55)', 'right', 700);
  }

  function drawSelect() {
    btn('back', 12, 12, 76, 44, '‹ 처음', { size: 15 });
    R.text('그림 고르기', 180, 34, 22, U.cream, 'center', 900, 5);
    var total = S.stars.reduce(function (a, b) { return a + b; }, 0);
    R.text('⭐ ' + total + ' / ' + N * 3, 348, 34, 14, U.gold, 'right', 900);
    for (var d = 0; d < 3; d++) {
      var y0 = 76 + d * 182, D = C.diffs[d];
      R.text(D.name + '  ·  목표 ' + mmss(D.target), 18, y0 + 10, 14, '#f2d6a2', 'left', 900);
      var ids = [];
      C.pictures.forEach(function (p, i) { if (p.diff === d) ids.push(i); });
      ids.forEach(function (pid, k) {
        var x = 12 + k * 86, y = y0 + 26, w = 80, h = 140;
        var b = btn('pic' + pid, x, y, w, h, '', { fill: S.dex[pid] ? U.cream : '#e3c79c' });
        var pr = S.press === b.id ? 2 : 0;
        R.thumb(pid, x + w / 2, y + 48 + pr, 62, S.dex[pid]);
        R.text(S.dex[pid] ? C.pictures[pid].name : '???', x + w / 2, y + 98 + pr, C.pictures[pid].name.length > 6 ? 10 : 12, U.ink, 'center', 900);
        starsRow(S.stars[pid], x + w / 2, y + 120 + pr, 8, 20);
      });
    }
  }

  function drawDex() {
    btn('back', 12, 12, 76, 44, '‹ 처음', { size: 15 });
    R.text('도감', 180, 34, 24, U.cream, 'center', 900, 5);
    var got = S.dex.filter(Boolean).length;
    R.text(got + ' / ' + N, 348, 34, 15, U.gold, 'right', 900);
    for (var i = 0; i < N; i++) {
      var col = i % 3, row = Math.floor(i / 3), x = 14 + col * 113, y = 70 + row * 140, w = 106, h = 132;
      var known = S.dex[i];
      if (known) {
        var b = btn('card' + i, x, y, w, h, '', { fill: U.cream });
        var pr = S.press === b.id ? 2 : 0;
        R.rr(c, x + 8, y + 8 + pr, w - 16, 84, 10); c.fillStyle = '#fbeed5'; c.fill();
        R.thumb(i, x + w / 2, y + 50 + pr, 70, true);
        R.text(C.pictures[i].name, x + w / 2, y + 106 + pr, C.pictures[i].name.length > 6 ? 11 : 13, U.ink, 'center', 900);
        starsRow(S.stars[i], x + w / 2, y + 122 + pr, 6, 15);
      } else {
        R.rr(c, x, y, w, h, 14); c.fillStyle = 'rgba(217,168,108,0.25)'; c.fill();
        c.setLineDash([6, 5]); c.lineWidth = 2; c.strokeStyle = 'rgba(242,214,162,0.6)'; c.stroke(); c.setLineDash([]);
        R.thumb(i, x + w / 2, y + 52, 64, false);
        R.text('?', x + w / 2, y + 108, 20, 'rgba(242,214,162,0.8)', 'center', 900);
      }
    }
    if (S.dexOpen >= 0) {
      var p = S.dexOpen, P = C.pictures[p];
      dim(0.65); panel(24, 110, 312, 420);
      R.rr(c, 48, 132, 264, 236, 16); c.fillStyle = U.wood; c.fill();
      R.thumb(p, 180, 250, 210, true);
      R.text(P.name, 180, 398, 24, U.ink, 'center', 900);
      R.text(P.text, 180, 430, 14, U.sub, 'center', 800);
      starsRow(S.stars[p], 180, 462, 13, 34);
      R.text(C.diffs[P.diff].name + (S.best[p] ? ' · 최고 ' + mmss(S.best[p]) : ''), 180, 490, 13, U.sub, 'center', 800);
      btn('cardClose', 120, 506, 120, 44, '닫기', { size: 16 });
    }
  }

  function drawPlay(dt) {
    var run = S.run, pz = K.puzzle(run), l = L(), B = C.board, P = C.pictures[run.pid], D = C.diffs[P.diff];
    // 상단
    if (run.done) homeBtn(); else drawPauseBtn();
    R.text(run.daily ? '☀ 오늘의 그림' + (run.practice ? ' (연습)' : '') : D.name + ' · ' + (S.dex[run.pid] ? P.name : '새 그림'), 180, 26, 15, U.cream, 'center', 900, 4);
    var over = run.t > D.target;
    R.text(mmss(run.t), 348, 26, 18, over ? '#f2d6a2' : U.gold, 'right', 900, 4);
    R.text('목표 ' + mmss(D.target), 348, 48, 11, 'rgba(242,214,162,0.8)', 'right', 800);
    R.text(K.placedCount(run) + ' / ' + pz.pieces.length + ' 조각', 180, 50, 12, '#f2d6a2', 'center', 800);
    // 판 (놓을 때만 아주 약한 흔들림, 완성 공개엔 없음)
    var sx = 0;
    if (S.shakeT > 0 && S.shake === 'on') sx = Math.sin(S.shakeT * Math.PI * 2 * 18) * C.shakeMax * (S.shakeT / (C.shakeMs / 1000));
    c.save(); c.translate(sx, 0);
    c.drawImage(R.frameImage(run.pid), B.x, B.y, B.w, B.h);
    var rv = S.reveal, rk = rv ? Math.min(1, rv.t / C.revealSec) : 0;
    // 힌트 칸
    if (S.hint && !K.atSolution(run, S.hint.i) && !run.done) {
      var hc = K.solCells(run, S.hint.i), on = S.hint.t > 0, pulse = on ? 0.45 + 0.4 * Math.sin(S.time * 10) : 0.35;
      hc.forEach(function (q) {
        var X = l.x + q[0] * l.cs, Y = l.y + q[1] * l.cs;
        c.fillStyle = 'rgba(255,242,0,' + (on ? pulse * 0.5 : 0.12) + ')'; c.fillRect(X, Y, l.cs, l.cs);
      });
      c.save(); c.setLineDash(on ? [] : [4, 4]); c.lineWidth = on ? 3 : 2; c.strokeStyle = 'rgba(255,242,0,' + (on ? 0.95 : 0.7) + ')';
      hc.forEach(function (q) { c.strokeRect(l.x + q[0] * l.cs + 2, l.y + q[1] * l.cs + 2, l.cs - 4, l.cs - 4); });
      c.restore();
    }
    // 놓인 조각
    run.place.forEach(function (pl, i) {
      if (!pl) return;
      var cells = cellsOf(i, pl.r), x = l.x + pl.x * l.cs, y = l.y + pl.y * l.cs;
      var w = S.wiggle[i] > 0 ? Math.sin(S.wiggle[i] * 40) * 2.5 * (S.wiggle[i] / 0.3) : 0;
      var pop = S.pop[i] > 0 ? 1 + 0.06 * (S.pop[i] / 0.18) : 1;
      c.save();
      if (pop !== 1) { var b = K.bbox(cells), cx = x + b.w * l.cs / 2, cy = y + b.h * l.cs / 2; c.translate(cx, cy); c.scale(pop, pop); c.translate(-cx, -cy); }
      var glow = S.hint && S.hint.i === i && S.hint.t > 0 ? 'rgba(255,242,0,0.9)' : null;
      R.piece(cells, x + w, y, l.cs, art(i, pl.r, { alpha: rv ? Math.max(0, 1 - rk * 1.6) : 1, glow: glow }, true));
      c.restore();
    });
    // 완성 공개: 가운데서부터 물결처럼 색이 번짐
    if (rv) {
      var img = R.picImage(run.pid, l.cs), pic = K.picture(run.pid), mx = pic.w / 2, my = pic.h / 2, maxd = Math.hypot(mx, my);
      var sc2 = img.width / (pic.w * l.cs);
      for (var yy = 0; yy < pic.h; yy++) for (var xx = 0; xx < pic.w; xx++) {
        if (!pic.mask[yy * pic.w + xx]) continue;
        var dd = Math.hypot(xx + 0.5 - mx, yy + 0.5 - my) / maxd, a = Math.max(0, Math.min(1, (rk - dd * 0.45) / 0.45));
        if (a <= 0) continue;
        c.globalAlpha = a;
        c.drawImage(img, xx * l.cs * sc2, yy * l.cs * sc2, l.cs * sc2, l.cs * sc2, l.x + xx * l.cs, l.y + yy * l.cs, l.cs + 0.5, l.cs + 0.5);
      }
      c.globalAlpha = Math.min(1, rk * 1.3);
      R.outline(c, run.pid, l.x, l.y, l.cs, 2.5, U.ink);
      c.globalAlpha = 1;
    }
    // 끌고 있는 조각의 자리 미리보기
    var d = S.drag;
    if (d && d.snap) {
      var gc = cellsOf(d.i, d.r);
      c.fillStyle = 'rgba(255,246,229,0.35)';
      gc.forEach(function (q) { c.fillRect(l.x + (d.snap.x + q[0]) * l.cs, l.y + (d.snap.y + q[1]) * l.cs, l.cs, l.cs); });
      c.save(); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,246,229,0.9)';
      gc.forEach(function (q) { c.strokeRect(l.x + (d.snap.x + q[0]) * l.cs + 1.5, l.y + (d.snap.y + q[1]) * l.cs + 1.5, l.cs - 3, l.cs - 3); });
      c.restore();
    }
    c.restore();

    if (!run.done) drawTray();
    // 끌고 있는 조각 (맨 위)
    if (d) {
      var lift = d.lift * Math.min(1, d.liftT / 0.1);
      R.piece(cellsOf(d.i, d.r), d.px - d.gx, d.py - d.gy - lift, l.cs, art(d.i, d.r, { lift: 5, alpha: 0.95 }, false));
    }
    // 첫 판 안내
    if (S.onboard && !run.done && K.placedCount(run) === 0 && !d && !S.paused) {
      R.rr(c, 30, T.y - 58, 300, 44, 14); c.fillStyle = 'rgba(255,246,229,0.95)'; c.fill(); c.lineWidth = 2; c.strokeStyle = U.ink; c.stroke();
      R.text('조각을 끌어 틀에 넣어요 · 톡 누르면 돌아가요', 180, T.y - 36, 13, U.ink, 'center', 900);
      var list = trayList();
      if (list.length) {
        var r0 = slotRect(0), k2 = (S.time % 1.6) / 1.6, hx = r0.x + r0.w / 2 + 6, hy = r0.y + r0.h / 2 - k2 * 150;
        c.globalAlpha = k2 < 0.85 ? 1 : (1 - k2) / 0.15;
        c.font = '30px ' + R.FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('👆', hx, hy + 18);
        c.globalAlpha = 1;
      }
    }
    if (S.reveal && S.result && S.reveal.t > C.revealSec + 0.2) drawResult(S.reveal.t - C.revealSec - 0.2);
    if (S.paused) drawPause();
    if (S.confirm) {
      dim(0.5); panel(40, 230, 280, 170);
      R.text('처음부터 할까요?', 180, 274, 20, U.ink, 'center', 900);
      R.text('놓은 조각이 모두 트레이로 돌아가요', 180, 300, 13, U.sub, 'center', 800);
      R.text('시간·힌트는 그대로예요', 180, 318, 12, U.sub, 'center', 800);
      btn('no', 60, 330, 110, 48, '아니요', { size: 16 });
      btn('yes', 190, 330, 110, 48, '네', { fill: U.gold, size: 16 });
    }
  }

  function drawTray() {
    var run = S.run, list = trayList(), np = pages();
    if (S.trayPage > np - 1) S.trayPage = np - 1;
    R.rr(c, T.x, T.y, T.w, T.h, 18); c.fillStyle = 'rgba(30,18,10,0.45)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(242,214,162,0.25)'; c.stroke();
    for (var k = 0; k < PER; k++) {
      var i = list[S.trayPage * PER + k]; if (i == null) break;
      var r = slotRect(k), cells = cellsOf(i, run.rot[i]), ms = miniSize(cells), b = K.bbox(cells);
      var x = r.x + (r.w - b.w * ms) / 2, y = r.y + (r.h - b.h * ms) / 2;
      var pressing = S.pd && S.pd.cand && S.pd.cand.i === i && !S.drag;
      c.save();
      if (S.rotAnim[i] > 0 || pressing) {
        var cx = r.x + r.w / 2, cy = r.y + r.h / 2; c.translate(cx, cy);
        if (S.rotAnim[i] > 0) c.rotate(-Math.PI / 2 * (S.rotAnim[i] / 0.12));
        if (pressing) c.scale(1.08, 1.08);
        c.translate(-cx, -cy);
      }
      var glow = S.hint && S.hint.i === i && S.hint.t > 0 ? 'rgba(255,242,0,' + (0.6 + 0.4 * Math.sin(S.time * 10)) + ')' : null;
      R.piece(cells, x, y, ms, art(i, run.rot[i], { lift: 2, glow: glow }, false));
      c.restore();
    }
    if (!list.length && !S.drag) R.text('조각을 다 꺼냈어요', 180, T.y + T.h / 2, 14, 'rgba(242,214,162,0.7)', 'center', 800);
    // 아래 줄: 쪽 넘기기 + 힌트
    var by = T.barY;
    if (np > 1) {
      btn('prev', 12, by, 52, 44, '‹', { size: 22, dim: S.trayPage === 0 });
      R.text((S.trayPage + 1) + ' / ' + np, 94, by + 22, 15, U.cream, 'center', 900);
      btn('next', 124, by, 52, 44, '›', { size: 22, dim: S.trayPage >= np - 1 });
    } else R.text('남은 조각 ' + list.length, 20, by + 22, 13, 'rgba(242,214,162,0.8)', 'left', 800);
    var used = run.hintUsed;
    if (!used) btn('hint', 236, by, 112, 44, '💡 힌트 1', { size: 15, fill: '#fff7a8' });
    else {
      // 다 쓴 힌트: 흐리게 말고 크림 바탕 + 잉크 글자(대비 17:1) + 갈색 점선 테두리 (회의 #16)
      btn('hint', 236, by, 112, 44, '', { noDraw: true });
      R.rr(c, 236, by, 112, 44, 14); c.fillStyle = '#fff6e5'; c.fill();
      c.save(); c.setLineDash([5, 4]); c.lineWidth = 2; c.strokeStyle = '#7a5a40'; c.stroke(); c.restore();
      R.text('힌트 다 씀', 292, by + 23, 15, '#10151c', 'center', 900);
    }
  }

  /** 일시정지: 44px 원 (#fff6e5, 테두리 #10151c 2px, 막대 두 개) */
  function drawPauseBtn() {
    var b = btn('pause', 12, 12, 44, 44, '', { noDraw: true }), dy = S.press === 'pause' ? 2 : 0, cx = 34, cy = 34;
    b.round = true;
    c.beginPath(); c.arc(cx, cy + 3, 22, 0, Math.PI * 2); c.fillStyle = U.ink; c.fill();
    c.beginPath(); c.arc(cx, cy + dy, 21, 0, Math.PI * 2); c.fillStyle = '#fff6e5'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#10151c'; c.stroke();
    c.fillStyle = '#10151c'; R.rr(c, cx - 8, cy - 8 + dy, 5, 16, 2); c.fill(); R.rr(c, cx + 3, cy - 8 + dy, 5, 16, 2); c.fill();
  }

  function drawResult(t) {
    var res = S.result, run = S.run, P = C.pictures[run.pid], D = C.diffs[P.diff];
    var k = Math.min(1, t / 0.35), e = 1 - Math.pow(1 - k, 3), y0 = 388 + (1 - e) * 260;
    panel(10, y0, 340, 244);
    R.text('짠! 「' + P.name + '」', 180, y0 + 30, 22, U.ink, 'center', 900);
    var labels = ['완성', '힌트 없이', mmss(D.target) + ' 안에'];
    for (var i = 0; i < 3; i++) {
      var st = t - 0.35 - i * 0.28, sc = st <= 0 ? 0 : st < 0.25 ? 0.4 + 0.9 * (st / 0.25) : st < 0.4 ? 1.3 - 0.3 * ((st - 0.25) / 0.15) : 1;
      var x = 90 + i * 90, on = res.stars[i];
      if (st > 0 && on && !res['s' + i]) { res['s' + i] = 1; A.star(i); }
      if (sc > 0) R.star(x, y0 + 76, 22, on, sc); else R.star(x, y0 + 76, 22, false, 1);
      R.text(labels[i], x, y0 + 110, 12, on ? U.ink : U.sub, 'center', 900);
    }
    R.text('걸린 시간 ' + mmss(res.t) + (res.newBest ? '  · 최고 기록!' : S.best[run.pid] ? '  · 최고 ' + mmss(S.best[run.pid]) : ''), 180, y0 + 136, 13, U.sub, 'center', 800);
    if (res.firstCard) {
      R.rr(c, 70, y0 + 150, 220, 30, 10); c.fillStyle = '#fff2a8'; c.fill(); c.lineWidth = 2; c.strokeStyle = U.ink; c.stroke();
      R.text('📒 도감 카드 1장 들어왔어요!', 180, y0 + 166, 13, U.ink, 'center', 900);
      if (!res.cardSnd && t > 1.3) { res.cardSnd = 1; A.card(); }
    } else if (run.daily) R.text(res.practice ? '연습 판 · 오늘 기록은 첫 판만' : '오늘의 그림 기록 완료', 180, y0 + 166, 13, U.sub, 'center', 800);
    var by = y0 + 188;
    if (run.daily) {
      btn('share', 20, by, 156, 46, res.practice ? '오늘 기록 공유' : '결과 공유', { fill: U.gold, size: 16 });
      btn('pick', 184, by, 156, 46, '그림 고르기', { size: 16 });
    } else {
      btn('nextPic', 20, by, 108, 46, '다음 그림', { fill: U.gold, size: 15 });
      btn('again', 134, by, 104, 46, '다른 조각', { size: 15 });
      btn('pick', 244, by, 96, 46, '고르기', { size: 15 });
    }
  }

  function drawPause() {
    dim(0.6); panel(40, 110, 280, 440);
    R.text('잠깐 쉬어요', 180, 148, 22, U.ink, 'center', 900);
    btn('resume', 64, 176, 232, 52, '계속하기', { fill: U.gold, size: 18 });
    btn('restart', 64, 238, 232, 48, '처음부터', { size: 16 });
    btn('toSelect', 64, 296, 232, 48, '그림 고르기', { size: 16 });
    btn('mute', 64, 354, 112, 44, A.isMuted() ? '🔇 끔' : '🔊 켬', { size: 15 });
    btn('shake', 184, 354, 112, 44, S.shake === 'on' ? '흔들림 약' : '흔들림 끔', { size: 14 });
    homeBtn('menuHome', 64, 444, '게임랜드로 (판은 저장돼요)', 232);
  }

  /** 확인 창 「이어하던 그림이 있어요」 (디자이너안, 회의 #16): 카드 300px #fff6e5 · 테두리 #10151c 3px · 모서리 18px.
   * 「이어하기」 48px #00e07a(기본 포커스, Enter) · 「새로 시작」 44px 흰 바탕 2px · × 44px · 배경 탭 = 취소(Esc) */
  function drawAsk() {
    var run = S.ask.run, P = C.pictures[run.pid], pc = placedCells(run), x = 30, w = 300, y0 = 180, h = 276;
    S.buttons = [];
    btn('askClose', 0, 0, C.W, C.H, '', { noDraw: true });                      // 배경 탭 = 취소
    dim(0.55);
    btn('askCard', x, y0, w, h, '', { noDraw: true });                          // 카드 몸통은 눌러도 그대로
    R.rr(c, x, y0 + 4, w, h, 18); c.fillStyle = U.ink; c.fill();
    R.rr(c, x, y0, w, h, 18); c.fillStyle = '#fff6e5'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#10151c'; c.stroke();
    R.text('이어하던 그림이 있어요', 180, y0 + 66, 20, '#10151c', 'center', 900);
    R.text(P.name + ' · ' + C.diffs[P.diff].name + ' · ' + pc[0] + '/' + pc[1] + '칸 · ' + mmss(run.t), 180, y0 + 98, 14, '#10151c', 'center', 800);
    R.text('새로 시작하면 이어하던 판은 사라져요', 180, y0 + 124, 13, '#10151c', 'center', 800);
    var kb = btn('askKeep', x + 24, y0 + 146, w - 48, 48, '이어하기', { fill: '#00e07a', size: 18 });
    R.rr(c, kb.x - 4, kb.y - 4, kb.w + 8, kb.h + 11, 17); c.lineWidth = 3; c.strokeStyle = '#ff4f9a'; c.stroke();   // 기본 포커스 표시
    btn('askNew', x + 24, y0 + 208, w - 48, 44, '새로 시작', { fill: '#ffffff', size: 16, lw: 2 });
    btn('askClose', x + w - 48, y0 + 4, 44, 44, '×', { fill: '#fff6e5', size: 22, lw: 2 });
    if (G.debug) G.debug.ask = { title: '이어하던 그림이 있어요', info: P.name + ' · ' + C.diffs[P.diff].name + ' · ' + pc[0] + '/' + pc[1] + '칸 · ' + mmss(run.t) };
  }

  function drawToast() {
    if (!S.toast || S.toast.t <= 0 || !S.toast.msg) return;
    var a = Math.min(1, S.toast.t / 0.3), w = R.measure(S.toast.msg, 14, 900) + 36;
    c.globalAlpha = a; R.rr(c, 180 - w / 2, 300, w, 40, 20); c.fillStyle = U.ink; c.fill();
    R.text(S.toast.msg, 180, 321, 14, U.cream, 'center', 900); c.globalAlpha = 1;
  }

  function drawParts() {
    S.parts.forEach(function (p) {
      c.globalAlpha = Math.max(0, p.life / p.max);
      if (p.star) R.star(p.x, p.y, p.size, true, 1);
      else { c.fillStyle = p.col; c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    });
    c.globalAlpha = 1;
  }

  // ───── 루프 ─────
  var last = 0;
  function loop(ts) {
    var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
    last = ts; S.time += dt;
    var run = S.run;
    if (S.screen === 'play' && run) {
      if (!run.done && !S.paused && !S.confirm && !document.hidden) run.t += dt;
      if (S.drag) { S.drag.liftT += dt; if (S.drag.liftT < 0.12) updateSnap(); }
      if (S.hint && S.hint.t > 0 && !S.paused) S.hint.t -= dt;
      if (S.reveal) {
        var pr = S.reveal.t; S.reveal.t += dt;
        // 반짝이 (흔들림 없음)
        if (S.reveal.t < C.revealSec + 0.6 && Math.random() < dt * 30) {
          var l = L();
          S.parts.push({ x: l.x + Math.random() * l.w, y: l.y + Math.random() * l.h, vx: 0, vy: -24, life: 0.9, max: 0.9, size: 3 + Math.random() * 3, star: true, g: 0 });
        }
        if (pr < 2 && S.reveal.t >= 2 && G.debug) G.debug.revealed = true;
      }
    }
    for (var k in S.rotAnim) if (S.rotAnim[k] > 0) S.rotAnim[k] -= dt;
    for (k in S.wiggle) if (S.wiggle[k] > 0) S.wiggle[k] -= dt;
    for (k in S.pop) if (S.pop[k] > 0) S.pop[k] -= dt;
    if (S.shakeT > 0) S.shakeT = Math.max(0, S.shakeT - dt);
    if (S.toast && S.toast.t > 0) S.toast.t -= dt;
    for (var i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
      if (p.life <= 0) S.parts.splice(i, 1);
    }

    R.begin(); c = R.ctx(); S.buttons = [];
    if (S.screen === 'title') drawTitle();
    else if (S.screen === 'select') drawSelect();
    else if (S.screen === 'dex') drawDex();
    else if (S.screen === 'play') drawPlay(dt);
    if (S.screen === 'play') drawParts(); else S.parts.length = 0;
    if (S.ask) drawAsk(); else if (G.debug) G.debug.ask = null;
    drawToast();
    if (G.debug) G.debug.frames++;
    requestAnimationFrame(loop);
  }

  function boot() {
    var cv = document.getElementById('game');
    R.init(cv); c = R.ctx();
    staleCheck(); dailyInfo();
    window.addEventListener('resize', R.resize);
    setInterval(function () { if (S.screen !== 'play') { staleCheck(); S.dailyRec = null; dailyInfo(); } }, 60000);
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ } onDown(e); });
    cv.addEventListener('pointermove', function (e) { e.preventDefault(); onMove(e); });
    cv.addEventListener('pointerup', function (e) { e.preventDefault(); onUp(e); });
    cv.addEventListener('pointercancel', onCancel);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); if (S.drag) rotateDrag(); });
    cv.addEventListener('wheel', function (e) { if (S.drag) { e.preventDefault(); rotateDrag(); } }, { passive: false });
    document.addEventListener('visibilitychange', function () { if (document.hidden) autoPause(); else { staleCheck(); S.dailyRec = null; } });
    window.addEventListener('blur', autoPause);
    window.addEventListener('pagehide', saveRun);
    window.addEventListener('keydown', onKey);
    requestAnimationFrame(loop);
    if (/^#daily$/.test(window.location.hash || '')) {
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* 무시 */ }
      startDaily();
    }
  }

  // 테스트용 (로컬·file:// 에서만)
  var host = (window.location && window.location.hostname) || '';
  if (window.location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1') {
    G.debug = {
      frames: 0, S: S, press: onButton, startPic: startPic, startDaily: startDaily, useHint: useHint,
      /** 해답 자리에 조각 하나 (n개) 놓기 */
      solve: function (n) {
        var run = S.run, pz = K.puzzle(run), done = 0;
        for (var i = 0; i < pz.pieces.length && done < (n || 999); i++) {
          if (K.atSolution(run, i)) continue;
          if (run.place[i]) K.unplace(run, i);
          if (K.place(run, i, 0, pz.pieces[i].sol[0], pz.pieces[i].sol[1])) { done++; onPlaced(i); if (run.done) break; }
        }
        return done;
      },
      layout: function () { return L(); }, slotRect: slotRect, trayList: trayList,
      tray: function () { return { per: PER, rect: [T.x, T.y, T.w, T.h], pages: pages(), mini: miniSize }; }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

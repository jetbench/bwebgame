/* 10번 버기 컬러 플로우 — 화면·입력·루프. 판 규칙은 core.js(틱 결정론), 이 파일은 시간(틱 길이·보간)과 연출만.
 * 입력: pointerdown 즉시 처리 (명중·탭 반응 같은 프레임). 탭 뒤 150ms 잠금 + 같은 곳 0.3초 안 연타 무시 → 10연타 = 1대.
 * 일시정지(탭 숨김·창 blur·메뉴) 동안 틱·합체 대기·BGM·심장박동이 흐르지 않는다. 판은 0.5초마다·탭마다·숨길 때 저장 → 새로고침하면 그 판 그대로. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, K = G.core, R = G.render, ST = G.storage, A = G.audio;
  var cv = document.getElementById('game');
  G.state = { shake: ST.getShake(), bigShape: ST.getBig() };
  G.feel = window.BuggiFeel ? window.BuggiFeel.create({ stopMax: C.fx.hitstop }) : { step: function (d) { return d; }, hitstop: function () {}, flash: function () {}, flashAlpha: function () { return 0; }, stopping: function () { return false; }, reset: function () {} };

  var S = G.S = {
    screen: 'title', now: 0, dt: 0, buttons: [], st: null, def: null, meta: null, L: null,
    vis: {}, popAt: {}, drops: [], colShake: [0, 0, 0, 0], colRise: [0, 0, 0, 0], stripe: 0, tickF: 0, acc: 0,
    menu: false, confirm: null, result: null, hint: null, finger: null, toast: null, copyMsg: null, dailyCard: null, restored: false,
    shakeT: 0, shakeXY: [0, 0], winFlash: 0, press: null, lockUntil: 0, lastTap: null, saveT: 0, heartT: 0, beatT: 0, frames: [],
    combo: 0, comboTick: -99, chainFx: null, suck: {}, buzzT: 0
  };
  function now() { return performance.now() / 1000; }

  // ───── 시작 ─────
  var NST = function () { return G.LEVELS.length; };   // (v0.2) 스테이지 수 = levels.js 길이 (15 하드코딩 없앰)
  function nextStage() { var st = ST.getStars(), n = NST(); for (var i = 1; i <= n; i++) if (!(st[i] | 0)) return i; return n + 1; }
  function refreshTitle() {
    S.nextStage = nextStage(); S.hasRun = !!ST.getRun('stage');
    S.dailyDone = ST.getDaily(G.daily.today()).done;
  }
  function resetFx() { S.vis = {}; S.popAt = {}; S.drops = []; S.colShake = [0, 0, 0, 0]; S.colRise = [0, 0, 0, 0]; S.acc = 0; S.tickF = 0; S.result = null; S.menu = false; S.hint = null; S.finger = null; S.toast = null; S.winFlash = 0; S.restored = false; S.tut = {}; S.combo = 0; S.comboTick = -99; S.chainFx = null; S.suck = {}; G.feel.reset(); }
  function begin(def, meta) {
    resetFx();
    S.def = def; S.meta = meta; S.st = K.newGame(def); S.st.ev = [];
    S.pic = { cells: def.cells.slice() };
    S.screen = 'play'; S.dailyCard = null;
    saveRun();
    tutStart();
  }
  function startStage(id) {
    var f = ST.getFails(id), def = G.stages.stage(id), assist = false;
    if (f >= C.assistAfter) { var a = G.stages.assisted(id); if (a) { def = a; assist = true; } }
    begin(def, { mode: 'stage', id: id, assist: assist });
    if (assist) say('버카가 줄을 정리했어요', 'buka', 3.2);
  }
  function startDaily() {
    settleOldDaily();
    var date = G.daily.today(), def = G.stages.daily(date);
    if (!def) { toast('오늘 그림을 만들지 못했어요'); return; }
    var run = ST.getRun('daily');
    if (run && run.meta && run.meta.mode === 'daily' && run.meta.date === date) { restore(run); S.menu = false; return; }
    var rec = ST.getDaily(date), official = rec.tries === 0 && !rec.done;
    begin(def, { mode: 'daily', date: date, official: official });   // 판을 먼저 저장하고 (begin → saveRun)
    rec.tries++; ST.setDaily(rec);                                   // 그다음 시도 수 증가 (2번의 「저장 전 tries++」 문제 반복 안 함)
  }
  function defFor(meta) {
    if (meta.mode === 'daily') return G.stages.daily(meta.date);
    return meta.assist ? (G.stages.assisted(meta.id) || G.stages.stage(meta.id)) : G.stages.stage(meta.id);
  }
  function restore(run) {
    var def = defFor(run.meta); if (!def) { ST.clearRun(run.meta && run.meta.mode === 'daily' ? 'daily' : 'stage'); return false; }   // (v0.2) 그 종류 칸만 (데일리 판을 같이 지우지 않음)
    resetFx();
    S.def = def; S.meta = run.meta; S.st = run.st; S.st.ev = []; S.pic = { cells: def.cells.slice() };
    S.screen = 'play'; S.menu = true; S.restored = true; S.dailyCard = null;
    tutResume();
    return true;
  }
  function saveRun() {
    if (!S.st || S.screen !== 'play' || S.result || S.st.status !== 'play') return;
    var ev = S.st.ev; S.st.ev = [];
    ST.setRun({ st: S.st, meta: S.meta, at: Date.now() });   // 스테이지 · 데일리 칸 따로 (storage)
    S.st.ev = ev; S.saveT = 0;
  }
  function quitRun() {   // 판 버리기 (「처음부터 다시」만): 데일리 공식 판이면 그 판으로 기록 끝 (중간에 나감)
    if (S.screen === 'play' && S.st && !S.result && S.meta.mode === 'daily' && S.meta.official && S.st.status === 'play') finishDaily(false, true);
    ST.clearRun(S.meta ? S.meta.mode : null);
  }
  /** (v0.1.1) 판 나가기 규칙 하나로: 게임랜드 · 처음으로 · 스테이지 고르기 = 판을 저장하고 나감 (공식 판도 소모 안 됨 → 다시 오면 이어 하기, 새로고침과 같음).
   *  판을 버리는 건 「처음부터 다시」뿐 (공식 데일리면 확인 창) */
  function leaveRun() { if (S.screen === 'play' && S.st && !S.result && S.st.status === 'play') saveRun(); }
  /** (v0.2) 스테이지 판 버리기 규칙 하나: 「처음부터 다시」든 다른 스테이지 시작이든, 한 번이라도 누른 판을 버리면 실패 1번 (3연패 도움이 똑같이 켜짐).
   *  나가기(게임랜드·처음으로·스테이지 고르기·새로고침)는 버리기가 아님 → 판 저장, 실패 안 셈 */
  function abandonStage(run) {
    if (run && run.meta && run.meta.mode === 'stage' && run.st && run.st.status === 'play' && run.st.taps > 0 && run.meta.id > 0) ST.setFails(run.meta.id, ST.getFails(run.meta.id) + 1);
    ST.clearRun('stage');
  }
  /** (v0.2) 스테이지 고르기에서 N스테이지: 이어하던 판이 같은 스테이지면 이어하기, 다른 스테이지면 확인 창 (판을 버리면 실패 1번) */
  function pickStage(id) {
    var run = ST.getRun('stage');
    if (run && run.meta && run.meta.mode === 'stage' && run.st && run.st.status === 'play') {
      if (run.meta.id === id) { if (restore(run)) return; }
      else if (run.st.taps > 0) { S.confirm = { kind: 'replaceRun', id: id, from: run.meta.id, at: S.now }; return; }
    }
    abandonStage(run); startStage(id);
  }
  /** (v0.2) 지난날(어제 …) 도중에 나간 공식 판: 기록 없이 사라지지 않게 그날 기록을 「중간에 나감」으로 남기고 판 칸을 비움 */
  function settleOldDaily() {
    var d = ST.getRun('daily'), today = G.daily.today();
    if (!d || !d.meta || d.meta.mode !== 'daily' || d.meta.date === today) return null;
    var rec = ST.getDaily(d.meta.date), cur = ST.getDailyAny();
    if (d.meta.official && !rec.done && (!cur || !cur.date || cur.date <= d.meta.date)) {
      rec.done = true; rec.ok = false; rec.quit = true; rec.taps = d.st.taps | 0; rec.free = C.slots - (d.st.peak | 0); rec.left = d.st.left | 0; if (rec.tries < 1) rec.tries = 1;
      ST.setDaily(rec);
    }
    ST.clearRun('daily');
    return d.meta.date;
  }
  function officialLive() { return S.screen === 'play' && S.st && !S.result && S.meta && S.meta.mode === 'daily' && S.meta.official && S.st.status === 'play'; }

  // ───── 튜토리얼 (글 최소, 손가락 안내) ─────
  function say(text, who, sec) { S.hint = { text: text, who: who || 'ybuggi', until: sec ? S.now + sec : 0 }; }
  function toast(text) { S.toast = { text: text, until: S.now + 1.6 }; }
  function bestCol(st) { var ex = K.exposedCount(st), b = -1, bv = -1; for (var i = 0; i < C.cols; i++) { var f = K.front(st, i); if (f && !K.locked(st, f) && ex[f.c] > bv) { bv = ex[f.c]; b = i; } } return b; }
  function tutStart() {
    var t = S.def.tut; S.tut = { kind: t, step: 0 };
    if (S.meta.mode !== 'stage') return;
    if (t === 'first') { say('바깥에 같은 색이 보이는 분대를 톡!'); S.finger = 'col' + bestCol(S.st); }
    else if (t === 'wait') say('탄이 남으면 대기칸으로 와요', null, 4);
    else if (t === 'merge') { say('같은 색 3대를 모아 봐요'); S.finger = 'col' + S.st.force[0].slice(1); }
    else if (t === 'hidden') say('? 구슬은 바깥이 지워지면 색이 드러나요', null, 4.5);
    else if (t === 'lock') say('열쇠 구슬을 지우면 잠긴 분대가 풀려요', null, 4.5);
    if (!ST.isOnboarded() && t !== 'first' && S.meta.id === 1) S.finger = 'col' + bestCol(S.st);
  }
  /** (v0.1.1) 새로고침 뒤 튜토리얼 이어 하기: 복원한 판의 상태로 손가락 안내를 다시 (3스테이지 합체 튜토리얼 중 새로고침 → 막힘 방지) */
  function tutResume() {
    var t = S.def && S.def.tut; S.tut = { kind: t || '', step: 0 }; S.finger = null;
    if (!t || S.meta.mode !== 'stage') return;
    var st = S.st;
    if (t === 'merge') {
      if (st.force) { say('같은 색 3대를 모아 봐요'); S.finger = 'col' + st.force[0].slice(1); }
      else { var bs = -1; for (var i = 0; i < st.wait.length; i++) if (st.wait[i] && st.wait[i].big) bs = i; if (bs >= 0) { S.tut.step = 2; say('빅 버기도 톡!'); S.finger = 'wait' + bs; } else S.tut.step = 3; }
    } else if (t === 'first' && !ST.isOnboarded()) { say('바깥에 같은 색이 보이는 분대를 톡!'); S.finger = 'col' + bestCol(st); }
    else if (t === 'wait') { var ws = -1; for (var j = 0; j < st.wait.length; j++) if (st.wait[j]) ws = j; if (ws >= 0) { S.tut.step = 1; say('대기칸 분대도 톡 하면 다시 출발!'); S.finger = 'wait' + ws; } }
  }
  function tutAfterTap(id) {
    var t = S.tut; if (!t) return;
    if (t.kind === 'first' && t.step === 0) { t.step = 1; S.finger = null; S.hint = null; ST.setOnboarded(); }
    if (t.kind === 'merge' && S.st.force) S.finger = 'col' + S.st.force[0].slice(1);
    else if (t.kind === 'merge' && t.step === 0) { S.finger = null; say('0.3초 뒤 자동 합체!', null, 1.5); t.step = 1; }
    if (t.kind === 'wait' && t.step === 1 && /^wait/.test(id)) { t.step = 2; S.finger = null; S.hint = null; }
    if (t.kind === 'merge' && t.step === 2 && /^wait/.test(id)) { t.step = 3; S.finger = null; S.hint = null; }
  }
  function tutEvent(e) {
    var t = S.tut; if (!t || S.meta.mode !== 'stage') return;
    if (t.kind === 'wait' && t.step === 0 && e.t === 'arrive') { t.step = 1; say('대기칸 분대도 톡 하면 다시 출발!'); S.finger = 'wait' + e.slot; }
    if (t.kind === 'merge' && t.step <= 1 && e.t === 'merge') { t.step = 2; say('빅 버기! 한 줄을 한 번에 지웠어요 · 빅 버기도 톡!'); if (e.n > 0) S.finger = 'wait' + e.slot; }
  }

  // ───── 판 입력 ─────
  function cardXY(id) {
    var m = /^(col|wait)(\d)$/.exec(id); if (!m) return [180, 500];
    if (m[1] === 'col') { var r = R.colRect(+m[2]); return [r.x + r.w / 2, r.y + 60]; }
    var s = R.slotRect(+m[2]); return [s.x + s.w / 2, s.y + s.h - 10];
  }
  function playTap(id) {
    var t = now();
    if (t < S.lockUntil) return 'lock';
    if (S.lastTap && S.lastTap.id === id && t - S.lastTap.t < C.burstGap) { S.lastTap.t = t; return 'burst'; }
    S.lastTap = { id: id, t: t };
    var m = /^(col|wait)(\d)$/.exec(id), st = S.st;
    var r = K.tap(st, m[1], +m[2]);
    if (!r.ok) {
      if (r.why === 'full' || r.why === 'locked' || r.why === 'busy') {
        A.deny(); shake(1.5);
        if (m[1] === 'col') S.colShake[+m[2]] = S.now;
        toast(r.why === 'full' ? '컨베이어가 가득 찼어요 (' + C.beltCap + '대)' : r.why === 'locked' ? '열쇠 구슬을 지우면 풀려요' : '합체하는 중이에요');
      } else if (r.why === 'guide') { A.deny(); toast('손가락이 가리키는 분대를 눌러요'); if (st.force) S.finger = 'col' + st.force[0].slice(1); }   // 손가락이 없어졌어도 다시 보이게
      return r.why;
    }
    S.lockUntil = t + C.inputLock;
    A.tap();
    var xy = cardXY(id);
    S.vis[r.id] = { from: { x: xy[0], y: xy[1], t: S.now } };
    if (m[1] === 'col') S.colRise[+m[2]] = S.now;
    events();
    tutAfterTap(id);
    saveRun();
    return 'ok';
  }

  // ───── 사건 → 연출 ─────
  var revealT = 0;
  function events() {
    var st = S.st, ev = st.ev, L = S.L || R.layout(st);
    if (!ev || !ev.length) return;
    for (var k = 0; k < ev.length; k++) {
      var e = ev[k];
      if (e.t === 'hit') {
        S.popAt[e.i] = { t: S.now, c: e.c };
        var xy = R.cellXY(L, e.i); S.drops.push({ x: xy[0], y: xy[1], c: e.c, t: S.now + C.fx.squash, a: (e.i * 1.7) % 6.28 });
        var v = S.vis[e.id] || (S.vis[e.id] = {}); v.rec = S.now;
        // (v0.2) 팝 음 상승 = 판 전체 콤보 (어느 분대든 0.4초 = RUSH_T 틱 안에 이어 맞히면 한 칸 위, 쉬면 처음 음)
        S.combo = st.tick - S.comboTick <= K.RUSH_T ? S.combo + 1 : 1; S.comboTick = st.tick;
        A.pop(S.combo - 1);
        buzz(C.fx.buzzHit);
        G.feel.last = { kind: 'hit', at: performance.now() };
      } else if (e.t === 'merge') {
        // (v0.2) 합체 3단: ① 가운데로 빨려듦 (gather 때 시작, 0.18s) ② 히트스톱 ≤60ms (입력 됨) ③ 줄 구슬 차례 팝 — 팝 음 오음음계로 올라감 (판 콤보에서 이어서)
        A.thud(); G.feel.hitstop(C.fx.hitstop); G.feel.flash(0.08); shake(2); buzz(C.fx.buzzMerge);
        var fs = (e.from || []).filter(function (k) { return k >= 0; }), mr = R.slotRect(fs.length ? fs[fs.length >> 1] : e.slot), sr = R.slotRect(e.slot), hs = C.fx.hitstop;
        S.vis[e.id] = { born: S.now + hs, x: mr.x + mr.w / 2, y: mr.y + mr.h - 8 };   // 가운데(빨려든 자리)에서 태어나 제 칸으로 미끄러짐
        (e.from || []).forEach(function (k) { delete S.suck[k]; });
        e.cleared.forEach(function (i, n) {
          var at = S.now + hs + n * C.fx.lineGap;
          S.popAt[i] = { t: at, c: e.c };
          var p = R.cellXY(L, i); S.drops.push({ x: p[0], y: p[1], c: e.c, t: at + C.fx.squash, a: n });
        });
        if (e.cleared.length) { A.popRun(e.cleared.length, S.combo, C.fx.lineGap * 2, hs); S.combo += e.cleared.length; S.comboTick = st.tick; }
        if (e.ch >= 2) {   // 연쇄 ×n: 금색 고리 + 글자 (소리 없이도 보임)
          S.chainFx = { t: S.now, n: e.ch, x: mr.x + mr.w / 2, y: mr.y + mr.h / 2 };
          A.chain(e.ch);
        }
      } else if (e.t === 'gather') {
        A.gather();
        var mid = e.slots[e.slots.length >> 1];   // 가운데 칸으로 빨려듦: 모임 0.3초 중 마지막 0.18초
        e.slots.forEach(function (k) { S.suck[k] = { to: mid, t0: S.now + Math.max(0, K.MERGE_T * C.tick - C.fx.suck), dur: C.fx.suck }; });
      }
      else if (e.t === 'arrive') { A.wait(); var sv = S.vis[e.id]; if (sv) { sv.prevPos = null; } }
      else if (e.t === 'leave') A.leave();
      else if (e.t === 'unlock') { A.unlockKey(); toast('잠긴 분대가 풀렸어요!'); }
      else if (e.t === 'reveal') { if (S.now - revealT > 0.15) { A.reveal(); revealT = S.now; } }
      else if (e.t === 'enter') { var en = S.vis[e.id] || (S.vis[e.id] = {}); en.prevPos = null; }
      tutEvent(e);
    }
    ev.length = 0;
    if (st.status !== 'play') over();
  }
  /** (v0.2) 모바일 진동: 명중 10ms · 합체 30ms. 흔들림 설정 끔이면 진동도 끔. 너무 잦으면 건너뜀 (60ms 간격) */
  function buzz(ms) {
    if (G.state.shake !== 'on' || !ms) return;
    var t = performance.now(); if (t - S.buzzT < 60) return; S.buzzT = t;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 무시 */ }
  }
  function shake(px) { if (G.state.shake !== 'on') return; S.shakeT = 0.12; S.shakeA = Math.min(C.shakeMax, Math.max(S.shakeA && S.shakeT > 0 ? S.shakeA : 0, px)); }
  function stars(free) { return free >= 3 ? 3 : free >= 2 ? 2 : 1; }
  function over() {
    var st = S.st, free = C.slots - st.peak;
    ST.clearRun(S.meta.mode);
    S.finger = null; S.hint = null;
    if (S.meta.mode === 'stage' && st.chainMax >= 2) ST.setChainBest(st.chainMax, S.meta.id);
    if (st.status === 'win') {
      A.win(); S.winFlash = 1; G.feel.flash(0.12);
      var R0 = { win: true, free: free, taps: st.taps, stars: stars(free), at: S.now + 0.9 };
      if (S.meta.mode === 'stage') {
        ST.setStar(S.meta.id, R0.stars); ST.setFails(S.meta.id, 0);
        R0.newDex = ST.addDex(S.meta.id); R0.next = S.meta.id < NST() ? S.meta.id + 1 : null; R0.chain = st.chainMax | 0;
      } else finishDaily(true);
      S.result = R0;
    } else {
      A.lose();
      if (S.meta.mode === 'stage') ST.setFails(S.meta.id, ST.getFails(S.meta.id) + 1);
      else finishDaily(false);
      S.result = { win: false, left: st.left, total: st.total, why: st.why, taps: st.taps, chain: st.chainMax | 0, at: S.now + 0.35 };
    }
  }
  function finishDaily(ok, quit) {
    var st = S.st, rec = ST.getDaily(S.meta.date), one = { ok: !!ok, taps: st.taps, free: C.slots - st.peak, left: st.left, quit: !!quit };
    if (S.meta.official && !rec.done) {
      rec.done = true; rec.ok = one.ok; rec.taps = one.taps; rec.free = one.free; rec.left = one.left; if (quit) rec.quit = true;
      if (ok) ST.addDex('d' + S.meta.date);
      if (!quit) ST.stamp(S.meta.date);   // (v0.2) 연속 도장: 공식 판을 끝까지 한 날 (중간에 나감은 도장 없음 · 지난날 소급 없음)
    }
    else if (!rec.prac || (one.ok && (!rec.prac.ok || one.taps < rec.prac.taps))) rec.prac = one;
    if (rec.tries < 1) rec.tries = 1;
    ST.setDaily(rec);
  }
  function shareDaily() {
    var date = S.meta && S.meta.mode === 'daily' ? S.meta.date : G.daily.today(), rec = ST.getDaily(date);
    var text = G.share.text(rec.done ? rec : { ok: false, taps: S.st ? S.st.taps : 0, free: 0, left: S.st ? S.st.left : 0 }, date, { streak: ST.streak(date), chain: ST.getChainBest() });
    G.share.lastText = text;
    G.share.send(text, function (how) {
      G.share.lastHow = how;
      S.copyMsg = { text: how === 'copied' ? '복사됨! 카톡에 붙여 넣어요' : how === 'shared' ? '공유했어요' : how === 'cancel' ? '공유를 닫았어요' : '복사하지 못했어요', until: S.now + 2.2 };
    });
  }
  function openDailyCard() {
    settleOldDaily();
    var date = G.daily.today(), def = G.stages.daily(date), run = ST.getRun('daily');
    S.dailyCard = { date: date, pic: def ? def.pic : null, rec: ST.getDaily(date), noSave: ST.blocked(), err: !def, streak: ST.streak(date) };
    S.dailyMid = !!(run && run.meta && run.meta.mode === 'daily' && run.meta.date === date);
  }

  // ───── 단추 ─────
  function goHome() { saveRun(); G.home.press(function () { window.location.href = C.hubUrl; }); }
  function press(b) {
    var id = b.id; S.press = { id: id, t: S.now };
    A.unlock();
    if (b.play) { playTap(id); return; }
    if (b.dis) return;
    A.click();
    if (S.confirm) {   // (v0.1.1) 공식 데일리 「처음부터 다시」 확인 창
      if (id === 'confirmYes') { var cf = S.confirm; S.confirm = null; if (cf.kind === 'replaceRun') { abandonStage(ST.getRun('stage')); startStage(cf.id); } else { quitRun(); startDaily(); } }
      else if (id === 'confirmNo') S.confirm = null;
      return;
    }
    if (S.dailyCard) {
      if (id === 'dailyGo') startDaily();
      else if (id === 'share') shareDaily();
      else if (id === 'dailyClose') S.dailyCard = null;
      return;
    }
    switch (id) {
      case 'home': leaveRun(); goHome(); break;
      case 'play': { var run = ST.getRun('stage'); if (run && restore(run)) break; var n = nextStage(); if (n > NST()) S.screen = 'select'; else { startStage(n); if (ST.takeStaleRun()) toast('예전 버전(v0.1) 판은 이어 할 수 없어 새로 시작해요'); } break; }
      case 'daily': openDailyCard(); break;
      case 'select': leaveRun(); S.screen = 'select'; S.st = null; refreshTitle(); break;
      case 'dex': S.screen = 'dex'; break;
      case 'title': leaveRun(); S.screen = 'title'; S.st = null; refreshTitle(); break;
      case 'mute': A.toggleMute(); break;
      case 'shake': G.state.shake = G.state.shake === 'on' ? 'off' : 'on'; ST.setShake(G.state.shake); shake(2); break;
      case 'big': G.state.bigShape = !G.state.bigShape; ST.setBig(G.state.bigShape); break;
      case 'pause': S.menu = true; saveRun(); break;
      case 'resume': S.menu = false; S.restored = false; break;
      case 'retry': case 'again':
        if (id === 'retry' && officialLive()) { S.confirm = { kind: 'retryOfficial', at: S.now }; break; }   // 공식 판을 버리기 전에 확인
        if (S.meta.mode === 'daily') { quitRun(); startDaily(); }
        else {
          // (v0.1.1) 판 도중 메뉴 「처음부터 다시」도 실패 1번 (3연패 도움이 똑같이 켜짐). 한 번도 안 눌렀으면 안 셈
          // (v0.2.1) 저장이 막힌 기기에서도 세도록 저장소를 거치지 않고 지금 판(메모리)으로 셈
          if (!S.result && S.st && S.st.status === 'play') abandonStage({ st: S.st, meta: S.meta }); else ST.clearRun('stage');   // (v0.2) 버리기 규칙 하나 (abandonStage)
          startStage(S.meta.id);
        }
        break;
      case 'next': if (S.result && S.result.next) pickStage(S.result.next); break;
      case 'share': shareDaily(); break;
      default:
        var m = /^st(\d+)$/.exec(id); if (m) pickStage(+m[1]);
    }
  }
  function hit(x, y) {
    for (var i = S.buttons.length - 1; i >= 0; i--) { var b = S.buttons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; }
    return null;
  }
  function onDown(e) {
    e.preventDefault();
    var q = R.toLogical(e.clientX, e.clientY), b = hit(q[0], q[1]);
    if (!b) return;
    if (S.confirm) { if (b.id !== 'confirmYes' && b.id !== 'confirmNo') return; }
    else if (S.screen === 'play' && !S.menu && !S.result && !S.dailyCard) { if (!b.play && b.id !== 'pause') return; }
    else if (b.play) return;
    press(b);
  }
  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('keydown', function (e) {
    // (v0.1.1) e.code (자판 위치) — 한글 입력 상태에서도 1~4 · Q~T · M · P 가 그대로 (e.key 는 'ㅂ' 'ㅈ' … 가 됨)
    var k = e.code || '';
    if (k === 'KeyM') { A.unlock(); A.toggleMute(); return; }
    if (S.confirm) { if (k === 'Escape') S.confirm = null; return; }
    if (S.screen !== 'play' || S.result) return;
    if (k === 'Escape' || k === 'KeyP') { S.menu = !S.menu; if (S.menu) saveRun(); return; }
    if (S.menu) return;
    var ci = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(k), wi = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT'].indexOf(k);
    if (ci < 0) ci = ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4'].indexOf(k);
    if (ci >= 0) { A.unlock(); playTap('col' + ci); } else if (wi >= 0) { A.unlock(); playTap('wait' + wi); }
  });
  function pauseNow() { if (S.screen === 'play' && S.st && !S.result) { S.menu = true; saveRun(); } }
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseNow(); });
  window.addEventListener('blur', pauseNow);
  window.addEventListener('pagehide', function () { saveRun(); });

  // ───── 루프 ─────
  function rushOn(st) { for (var i = 0; i < st.belt.length; i++) { var b = st.belt[i]; if (b.streak >= 2 && st.tick - b.lh <= K.RUSH_T) return true; } return false; }
  function update(dt) {
    S.dt = dt; S.now += dt;
    var fdt = G.feel.step(dt);
    if (S.shakeT > 0) { S.shakeT = Math.max(0, S.shakeT - dt); var a = S.shakeA * (S.shakeT / 0.12); S.shakeXY = G.state.shake === 'on' ? [Math.sin(S.now * 90) * a, Math.cos(S.now * 77) * a * 0.6] : [0, 0]; } else S.shakeXY = [0, 0];
    if (S.winFlash > 0) S.winFlash = Math.max(0, S.winFlash - dt / 0.8);
    S.drops = S.drops.filter(function (d) { return S.now - d.t < C.fx.drops; });
    var st = S.st;
    if (S.screen !== 'play' || !st || S.menu || S.confirm || S.result || S.dailyCard || st.status !== 'play') return;
    var rush = rushOn(st), td = C.tick / (rush ? C.rushMul : 1);
    S.rush = rush;
    S.acc += fdt;
    var n = 0;
    while (S.acc >= td && st.status === 'play' && n++ < 8) {
      for (var i = 0; i < st.belt.length; i++) { var v = S.vis[st.belt[i].id] || (S.vis[st.belt[i].id] = {}); v.prevPos = st.belt[i].pos; }
      K.step(st); S.acc -= td;
      events();
    }
    if (S.acc > td * 2) S.acc = 0;
    S.tickF = Math.min(1, S.acc / td);
    S.stripe += fdt * (rush ? 60 : 36);
    // 기다리는 판도 막힘 검사 (컨베이어가 비었을 때만)
    if (st.status === 'play' && K.idle(st) && K.stuck(st)) { st.status = 'fail'; st.why = 'stuck'; over(); return; }
    S.saveT += dt; if (S.saveT > 0.5) saveRun();
    // 위기 심장박동 (0.6초마다) · BGM
    if (K.used(st) >= 4) { S.heartT += dt; if (S.heartT >= C.fx.pulse) { S.heartT = 0; A.heart(); } } else S.heartT = C.fx.pulse;
    var bpm = rush ? C.bpmRush : st.left <= st.total * 0.2 ? C.bpmEnd : C.bpm;
    S.bpm = bpm; S.beatT += dt;
    var bl = 60 / bpm / 2; if (S.beatT >= bl) { S.beatT -= bl; if (S.beatT > bl) S.beatT = 0; A.beat(A.nextBeat()); }
  }
  var last = 0;
  function loop(t) {
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t;
    var t0 = performance.now();
    if (!document.hidden) update(dt);
    R.frame(S);
    var ft = performance.now() - t0; S.frames.push(ft); if (S.frames.length > 240) S.frames.shift();
    requestAnimationFrame(loop);
  }

  // ───── 시작 ─────
  G.sprites.init(); R.init(cv);
  refreshTitle();
  (function boot() {
    if (/#daily/.test(location.hash)) { openDailyCard(); return; }
    // 새로고침: 마지막으로 하던 판 (스테이지 · 오늘의 버기 칸 중 나중 것, 데일리는 오늘 것만)
    settleOldDaily();   // (v0.2) 어제 도중에 나간 공식 판 → 「중간에 나감」 기록
    var a = ST.getRun('stage'), d = ST.getRun('daily');
    if (d && d.meta.date !== G.daily.today()) d = null;
    var run = a && d ? ((d.at || 0) > (a.at || 0) ? d : a) : a || d;
    if (run) restore(run);
  })();
  requestAnimationFrame(loop);

  // 테스트 훅: file://·localhost·127.0.0.1 에서만 (운영 주소에서는 undefined)
  if (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    G.debug = {
      S: S, start: startStage, daily: startDaily, openDaily: openDailyCard, tap: playTap, press: function (id) { var b = S.buttons.filter(function (q) { return q.id === id; })[0]; if (b) press(b); return !!b; },
      step: function (n) { for (var i = 0; i < (n || 1); i++) { K.step(S.st); events(); } }, events: events, save: saveRun, over: over,
      toScreen: R.toScreen, frames: function () { return S.frames.slice(); },
      /** 최대 부하: 14×14 가득 찬 그림 + 분대 40대 (컨베이어 위 24대 + 대기칸 5 + 줄) */
      load: function () {
        var rows = []; for (var y = 0; y < 14; y++) { var r = ''; for (var x = 0; x < 14; x++) r += 'osypb'.charAt((x * 3 + y * 7) % 5); rows.push(r); }
        var pic = K.parsePic(rows), cols = [[], [], [], []], id = 1;
        for (var k = 0; k < 11; k++) for (var c = 0; c < 4; c++) cols[c].push({ id: id++, c: 1 + (k + c) % 5, n: 5, lock: 0 });
        begin({ W: 14, H: 14, cells: pic.cells, hid: pic.hid, key: pic.key, cols: cols, name: '부하', pic: rows, tut: '' }, { mode: 'stage', id: 0 });
        var st = S.st;
        for (var b = 0; b < 26; b++) st.belt.push({ id: 900 + b, c: 1 + b % 5, n: 9, big: b % 7 === 0 ? 1 : 0, lock: 0, pos: b * 2 + 1, et: -1, streak: 0, lh: -99 });
        for (var w = 0; w < 5; w++) st.wait[w] = { id: 950 + w, c: 1 + w, n: 4, big: 0, lock: 0, pos: -1, et: -1, streak: 0, lh: -99 };
        return { marbles: st.left, squads: st.belt.length + 5 + 4 * 2 };
      }
    };
  }
})();

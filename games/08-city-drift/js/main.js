/* 버기 시티 드리프트 — 화면·흐름. 규칙·물리는 core.js, 코스는 track.js, 3D 그림은 render.js, 글자·단추는 ui.js.
 * 화면: title(세계 지도 + 도시·모드 고르기) → race(카운트다운 → 달리기) → result(「한 판 더」가 가장 큼, 1초 안 재시작). 일시정지 메뉴 맨 아래 「게임랜드로」.
 * 키보드(v0.2): ← → 조향 · ↑ 가속 · Shift 드리프트 · Ctrl/X 부스터 · 드리프트 뗀 순간 ↑ 톡 = 순간 부스트.
 * 터치: 자동 가속 · 단추 아닌 곳 좌우 끌기 = 조향(아래로 쓸면 브레이크) · 오른쪽 아래 [드리프트] 꾹 · 그 위 [부스터] 톡
 *   · 드리프트 단추를 뗀 뒤 0.3초 안에 한 번 더 톡 = 순간 부스트 (그 0.3초 동안 자동 가속을 잠깐 멈췄다가 톡 = 가속 키 다시 누름).
 * 첫 판 튜토리얼: 첫 코너 화살표 → 드리프트 → 게이지 → 부스터 저장 → 부스터 쓰기 → 순간 부스트. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, K = G.core, R = G.render, U = G.ui, A = G.audio, store = G.storage, TC = C.touch;
  var c = null;
  var tracks = {};
  function trackOf(id) { if (!tracks[id]) tracks[id] = G.track.build(G.cityById(id)); return tracks[id]; }

  var S = G.S = {
    screen: 'title', city: 'seoul', mode: 'race', st: null, paused: false, buttons: [], mouse: null, press: null,
    shake: store.getShake(), shakeT: 0, shakeA: 0, toast: null, pops: [], fx: { smoke: [], sparks: [] }, time: 0,
    camYaw: 0, camX: 0, camY: 0, camInit: false, result: null, coins: store.getCoins(), best: store.getBest(),
    paint: store.getPaint('kart'), finishHold: 0, chainFx: null, multFx: 0, boostFlash: 0, fps: 60, frameMs: [],
    drag: null, dragSteer: 0, tip: null, stockFx: 0, kickFx: 0, prevTDrift: false, tipT: 0, ghost: null, lastWheel: null, onboard: !store.isOnboarded()
  };
  G.main = {};

  // ───── 기록 · 메달 · 해금 ─────
  function bestOf(id) { var b = S.best[id]; if (!b || typeof b !== 'object') b = S.best[id] = {}; return b; }
  function medalOf(id, mode) {
    var b = bestOf(id), city = G.cityById(id);
    if (mode === 'race') return b.race ? K.medal(city, 'race', b.race) : null;
    if (mode === 'ta') return b.ta ? K.medal(city, 'ta', b.ta) : null;
    return b.drift ? K.medal(city, 'drift', b.drift) : null;
  }
  function anyMedal(id) { return !!(medalOf(id, 'race') || medalOf(id, 'ta') || medalOf(id, 'drift')); }
  function unlocked(id) { var need = C.unlock[id]; return !need || anyMedal(need); }

  // ───── 판 시작 ─────
  function startRace(mode) {
    if (!unlocked(S.city)) return;
    S.mode = mode || S.mode;
    var T = trackOf(S.city), first = !store.isOnboarded();
    var laps = first ? C.lapsFirst : C.laps;
    var gkey = S.city + '_' + S.mode + '_' + laps;
    var gh = S.mode !== 'drift' ? store.getGhost(gkey) : null;
    R.prepare(T); R.clearSkids();
    S.st = K.newRace(T, S.mode, { car: 'kart', paint: S.paint, seed: (Math.random() * 1e9) | 0, first: first && S.mode === 'race', laps: laps });
    S.ghost = gh; S.ghostKey = gkey;
    S.screen = 'race'; S.paused = false; S.result = null; S.finishHold = 0;
    S.pops.length = 0; S.fx.smoke.length = 0; S.fx.sparks.length = 0; S.chainFx = null; S.multFx = 0; S.boostFlash = 0;
    S.camInit = false; S.drag = null; S.dragSteer = 0; S.acc = 0; S.lastWheel = null; S.stockFx = 0; S.kickFx = 0; S.prevTDrift = false; S.tutDone = false;
    S.tip = first ? (G.input.touch() ? '자동으로 달려요 · 빈 곳을 좌우로 끌어 조향' : '↑ 가속 · ← → 조향 · Shift 드리프트') : null; S.tipT = first ? 4 : 0;
    G.input.clear();
    if (G.debug) G.debug.starts++;
  }
  function toTitle() { S.screen = 'title'; S.st = null; S.paused = false; A.silence(); }
  function goHub() { A.silence(); window.location.href = C.hubUrl; }
  function toast(msg, sec) { S.toast = msg ? { msg: msg, t: sec || 1.8, max: sec || 1.8 } : null; }
  function shake(a) { if (S.shake === 'on') { S.shakeT = C.shakeMs / 1000; S.shakeA = Math.min(C.shakePx, Math.max(S.shakeA * 0.3 + a, a)); } }
  function pop(text, col, size, life, y) { var yy = y == null ? 0.36 : y; S.pops = S.pops.filter(function (q) { return Math.abs(q.y - yy) > 0.03; }); S.pops.push({ text: text, col: col || U.CREAM, size: size || 22, t: 0, life: life || 1.1, y: y == null ? 0.36 : y }); if (S.pops.length > 6) S.pops.shift(); }

  // ───── 결과 ─────
  function finishRecord() {
    var st = S.st, city = G.cityById(S.city), b = bestOf(S.city), res = { mode: st.mode, newBest: false };
    if (S.result) return;   // 한 번만 (코인 두 번 지급 금지)
    var laps = st.laps;
    if (st.mode === 'race') {
      res.place = st.place; res.time = st.finishT;
      var winT = Math.min.apply(null, st.ais.map(function (a) { return a.finishT; }).concat([st.finishT]));
      res.gapToWin = st.place === 1 ? 0 : st.finishT - winT;
      if (laps === C.laps && (!b.race || st.place < b.race || (st.place === b.race && st.finishT < (b.raceT || 1e9)))) { b.race = st.place; b.raceT = +st.finishT.toFixed(2); res.newBest = true; }
    } else if (st.mode === 'ta') {
      res.time = st.finishT;
      if (laps === C.laps && (!b.ta || st.finishT < b.ta)) { b.ta = +st.finishT.toFixed(2); res.newBest = true; }
      res.toGold = st.finishT - city.medals.ta[2];
    } else {
      if (!b.drift || st.score > b.drift) { b.drift = st.score; res.newBest = true; }
      res.toGold = city.medals.drift[2] - st.score;
    }
    b.mult = Math.max(b.mult || 1, st.bestMult);
    res.score = st.score; res.mult = st.bestMult; res.laps = st.lapTimes.slice(); res.lapsN = laps;
    res.medal = K.medal(city, st.mode, st.mode === 'race' ? st.place : st.mode === 'ta' ? st.finishT : st.score);
    res.coins = K.coinsFor(city, st);
    if (st.mode !== 'ta' && st.mode !== 'race') res.coins = K.coinsFor(city, st);
    // 고스트: 같은 도시·모드·바퀴 수의 가장 빠른 기록
    if (st.mode !== 'drift') {
      var old = store.getGhost(S.ghostKey);
      if (!old || st.finishT < old.t) { store.setGhost(S.ghostKey, { t: +st.finishT.toFixed(2), f: st.rec }); res.ghostSaved = true; }
      res.ghostT = old ? old.t : null;
    }
    var wasLocked = G.CITIES.filter(function (x) { return !unlocked(x.id); }).map(function (x) { return x.id; });
    store.setBest(S.best);
    S.coins = store.addCoins(res.coins);
    res.unlock = wasLocked.filter(function (id) { return unlocked(id); }).map(function (id) { return G.cityById(id).name; });
    if (!store.isOnboarded()) { store.setOnboarded(); S.onboard = false; res.firstDone = true; }
    S.result = res;
    if (res.coins) setTimeout(function () { A.coin(); }, 450);
  }

  // ───── 입력 ─────
  function driveInput() {
    if (G.debug && G.debug.autoOn) return G.debug.autoDrive(S.st);
    var k = G.input.drive();
    if (G.input.touch() || S.drag) {
      k.gas = !k.brake;
      if (S.drag) {
        k.steer = S.dragSteer;
        if (S.drag.brake) { k.brake = true; k.gas = false; }
      }
      // 순간 부스트 (터치): 드리프트 단추를 뗀 뒤 창 안에서는 자동 가속을 멈춤 → 단추를 다시 톡 = 가속 다시 누름
      var me = S.st && S.st.me, retap = k.drift && !S.prevTDrift;
      if (me && me.kickT > 0 && !retap && !k.brake) k.gas = false;
      S.prevTDrift = k.drift;
    }
    return k;
  }
  function updateDrag(dt) {
    var d = S.drag;
    if (!d) { S.dragSteer = 0; return; }
    var dx = d.x - d.x0, st = Math.max(-1, Math.min(1, dx / TC.full));
    S.dragSteer = st;
    d.brake = d.y - d.y0 > TC.brakeDy && Math.abs(dx) < TC.full * 0.8;
  }
  G.main.buttons = function () { return S.buttons; };
  G.main.hover = function (x, y) { S.mouse = [x, y]; };
  G.main.tap = function (b) {
    if (b.disabled) { A.bad(); return; }
    S.press = { id: b.id, t: performance.now() };
    A.click();
    var id = b.id;
    if (id === 'home') G.home.press(goHub);
    else if (id === 'hubFromPause') G.home.press(goHub);
    else if (id.indexOf('city:') === 0) { var cid = id.slice(5); S.city = cid; if (!unlocked(cid)) toast(G.cityById(C.unlock[cid]).name + '에서 동메달을 따면 열려요', 2); }
    else if (id.indexOf('mode:') === 0) S.mode = id.slice(5);
    else if (id.indexOf('paint:') === 0) { S.paint = b.data; store.setPaint('kart', b.data); }
    else if (id === 'start') startRace();
    else if (id === 'again') startRace();
    else if (id === 'menu') toTitle();
    else if (id === 'pause') { S.paused = true; }
    else if (id === 'resume') { S.paused = false; }
    else if (id === 'restart') startRace();
    else if (id === 'shake') { S.shake = S.shake === 'on' ? 'off' : 'on'; store.setShake(S.shake); if (S.shake === 'on') { S.shakeT = 0.12; S.shakeA = 1.5; } }
    else if (id === 'mute') { A.toggleMute(); }
  };
  G.main.tapEmpty = function (x, y, id) {
    if (S.screen === 'race' && !S.paused && S.st && S.st.phase !== 'done') { S.drag = { id: id, x0: x, y0: y, x: x, y: y, brake: false }; G.input.setTouch(true); }
  };
  G.main.drag = function (p) { if (S.drag && (S.drag.id == null || p.id === S.drag.id)) { S.drag.x = p.x; S.drag.y = p.y; } };
  G.main.release = function (p) { if (!p || !S.drag || S.drag.id == null || p.id === S.drag.id) S.drag = null; };
  G.main.key = function (k) {
    if (k === 'KeyM') { A.toggleMute(); return; }
    if (S.screen === 'title') {
      var list = G.CITIES, i = list.map(function (x) { return x.id; }).indexOf(S.city);
      if (k === 'ArrowRight' || k === 'KeyD') S.city = list[(i + 1) % list.length].id;
      else if (k === 'ArrowLeft' || k === 'KeyA') S.city = list[(i - 1 + list.length) % list.length].id;
      else if (k === 'Digit1') S.mode = 'race'; else if (k === 'Digit2') S.mode = 'ta'; else if (k === 'Digit3') S.mode = 'drift';
      else if (k === 'ArrowUp' || k === 'KeyW') S.mode = ['race', 'ta', 'drift'][(['race', 'ta', 'drift'].indexOf(S.mode) + 2) % 3];
      else if (k === 'ArrowDown' || k === 'KeyS') S.mode = ['race', 'ta', 'drift'][(['race', 'ta', 'drift'].indexOf(S.mode) + 1) % 3];
      else if (k === 'Enter' || k === 'Space') { if (unlocked(S.city)) { A.click(); startRace(); } else A.bad(); }
      else if (k === 'Escape') G.home.press(goHub);
      return;
    }
    if (S.screen === 'race') {
      if (S.result) {
        if (k === 'Enter' || k === 'Space' || k === 'KeyR') { A.click(); startRace(); }
        else if (k === 'Escape') toTitle();
        return;
      }
      if (k === 'Escape' || k === 'KeyP') { S.paused = !S.paused; return; }
      if (S.paused) { if (k === 'KeyR') startRace(); else if (k === 'Enter') S.paused = false; else if (k === 'KeyQ') toTitle(); }
    }
  };

  // ───── 한 프레임 ─────
  var last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;   // 탭에서 돌아와도 큰 dt 없음
    last = now;
    S.time += dt;
    S.frameMs.push(dt * 1000); if (S.frameMs.length > 60) S.frameMs.shift();
    S.buttons = [];
    R.begin();
    if (S.screen === 'title') drawTitle(dt);
    else if (S.screen === 'race') raceFrame(dt);
    if (S.toast) { S.toast.t -= dt; if (S.toast.t <= 0) S.toast = null; else drawToast(); }
    G.input.endFrame();
    autoQuality();
  }
  var slowT = 0, fastT = 0;
  function autoQuality() {
    if (store.getQuality() !== 'auto' || S.screen !== 'race') return;
    var avg = 0; for (var i = 0; i < S.frameMs.length; i++) avg += S.frameMs[i]; avg /= S.frameMs.length || 1;
    S.fps = 1000 / avg;
    if (avg > 20) { slowT += avg / 1000; fastT = 0; } else if (avg < 14) { fastT += avg / 1000; slowT = 0; }
    var sc = R.scale();
    if (slowT > 1.5 && sc > 0.6) { R.setScale(sc > 0.8 ? 0.75 : 0.6); slowT = 0; }
    if (fastT > 6 && sc < 1) { R.setScale(sc < 0.7 ? 0.75 : 1); fastT = 0; }
  }

  function raceFrame(dt) {
    var st = S.st;
    if (!S.paused) {
      updateDrag(dt);
      var inp = driveInput();
      S.lastInp = inp;
      S.acc = Math.min(0.25, (S.acc || 0) + dt);
      var evs = [];
      while (S.acc >= C.dt) { K.step(st, inp, C.dt); S.acc -= C.dt; for (var i = 0; i < st.events.length; i++) evs.push(st.events[i]); inp.reset = false; }
      evs.forEach(handleEvent);
      updateFx(dt);
      if (st.over) { S.finishHold += dt; if (S.finishHold > 1.1 && !S.result) finishRecord(); }
      if (S.tipT > 0) S.tipT -= dt;
    }
    var me = st.me;
    var slip = Math.min(1, Math.abs(me.slip) / 0.6);
    A.update({ on: !S.paused && st.phase !== 'count', spd: me.speed, top: me.def.top, gas: S.lastInp && S.lastInp.gas, slip: slip * (me.speed > 8 ? 1 : 0), boost: me.boostT > 0, boostKind: me.boostKind, rain: G.cityById(S.city).weather === 'rain' });
    drawWorld(dt);
    if (!S.closeup) drawHud(dt);
    if (S.paused) drawPause();
    else if (S.result) drawResult();
  }

  function handleEvent(e) {
    var st = S.st, me = st.me, d = e.d || {};
    switch (e.type) {
      case 'count': A.count(); break;
      case 'go': A.go(); pop('출발!', U.YEL, 44, 0.8, 0.3); if (st.tut === 'drift') { S.tip = G.input.touch() ? '코너에서 끌면서 [드리프트] 꾹!' : '코너에서 ← → + Shift 꾹 = 드리프트!'; S.tipT = 6; } break;
      case 'driftStart': if (st.first && st.firstDriftT < 0) { S.tip = G.input.touch() ? '끌어서 각 조절 · 게이지 충전 · 떼면 펴짐' : '← → 로 각 조절 · 게이지가 차요 · Shift 떼면 바로 펴짐'; S.tipT = 3; } break;
      case 'stock':
        S.stockFx = 0.5; A.stock(); pop('부스터 +1', '#8FDCFF', 28, 0.9, 0.54);
        if (st.tut === 'boost' && !S.tutBoostTip) { S.tutBoostTip = true; S.tip = G.input.touch() ? '부스터 저장! [부스터] 톡 → 쾅' : '부스터 저장! Ctrl (또는 X) → 쾅'; S.tipT = 5; }
        break;
      case 'driftEnd':
        A.bank(d.combo);
        pop('+' + d.pts.toLocaleString('en-US') + (d.mult > 1 ? '  ×' + d.mult : ''), C.drift.sparkCols[d.mult - 1], 30, 1.1, 0.33);
        if (d.grade) { pop(d.grade, U.YEL, 40, 1.0, 0.26); A.grade(); }
        break;
      case 'multUp': S.multFx = 0.12; break;
      case 'chainBreak': S.chainFx = { t: 0.3, mult: d.mult }; A.broke(); break;
      case 'driftFail': pop('쾅! 드리프트 놓침', '#A0A4B0', 26, 1.0, 0.33); A.fail(); shake(1.5); break;
      case 'boost':
        if (d.kick) {   // 순간 부스트 성공
          A.kick(); S.kickFx = 0.45; S.boostFlash = Math.max(S.boostFlash, 0.18); shake(0.8);
          pop('순간 부스트!', '#FFB23F', 32, 0.75, 0.48);
          if (st.first && st.tut === 'done' && !S.tutDone) { S.tutDone = true; S.tip = '완벽해요! 드리프트 → 순간 부스트를 이어 가요'; S.tipT = 3.5; }
        } else {
          A.boost(); S.boostFlash = 0.35; shake(1.6);
          pop('부스터!', '#8FDCFF', 36, 0.7, 0.42);
          if (st.tut === 'kick' && !S.tutKickTip) { S.tutKickTip = true; S.tip = G.input.touch() ? '[드리프트] 뗀 순간 한 번 더 톡 = 순간 부스트' : '다음엔: Shift 뗀 순간 ↑ 다시 톡 = 순간 부스트'; S.tipT = 6; }
        }
        break;
      case 'wall': A.wall(d.v); sparks(d.x, d.y, Math.min(24, 6 + d.v * 1.5), '#FFC860'); if (d.v > 7) shake(Math.min(2, d.v / 8)); break;
      case 'bump': A.bump(); sparks(d.x, d.y, 8, '#FFE0A0'); break;
      case 'lap':
        if (d.lap === st.laps - 1) { A.finalLap(); pop('마지막 바퀴!', U.YEL, 38, 1.4, 0.3); } else if (d.lap < st.laps) { A.lap(); pop('바퀴 ' + (d.lap + 1) + '/' + st.laps, U.CREAM, 30, 1.2, 0.3); }
        break;
      case 'finish':
        if (st.mode === 'race' && st.place === 1) A.win(); else A.finish();
        pop(st.mode === 'drift' ? '시간 끝!' : st.mode === 'race' ? (st.place + '등!') : '골인!', U.YEL, 56, 1.4, 0.34);
        break;
      case 'reset': toast('코스로 돌아왔어요', 1.2); break;
    }
  }
  // ───── 효과 (연기·불꽃·스키드) ─────
  function sparks(x, y, n, col) {
    var sp = S.fx.sparks;
    for (var i = 0; i < n && sp.length < 160; i++) { var a = Math.random() * 6.283, v = 4 + Math.random() * 9; sp.push({ x: x, y: y, z: 0.4 + Math.random() * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 4, life: 0.3 + Math.random() * 0.35, col: col }); }
  }
  function wheelFx(o, id, slipK, drifting, mult) {
    var ca = Math.cos(o.a), sa = Math.sin(o.a), back = -1.35, pos = [];
    for (var s = -1; s <= 1; s += 2) pos.push([o.x + ca * back - sa * 0.8 * s, o.y + sa * back + ca * 0.8 * s]);
    S.lastWheel = S.lastWheel || {};
    var lw = S.lastWheel[id];
    if (slipK > 0.2) {
      if (lw) for (var k = 0; k < 2; k++) { var dx = pos[k][0] - lw[k][0], dy = pos[k][1] - lw[k][1]; if (dx * dx + dy * dy > 0.5 && dx * dx + dy * dy < 16) R.addSkid(lw[k][0], lw[k][1], pos[k][0], pos[k][1], Math.atan2(dy, dx), o.idx || 0); }
      var sm = S.fx.smoke;
      if (sm.length < 90 && Math.random() < 0.24 * slipK + 0.04) for (var q = 0; q < 2; q++) sm.push({ x: pos[q][0], y: pos[q][1], z: 0.35, vx: (Math.random() - 0.5) * 2 - ca * 1.5, vy: (Math.random() - 0.5) * 2 - sa * 1.5, vz: 0.6 + Math.random() * 0.6, r: 0.4, grow: 1.5 + slipK * 0.9, life: 0.7 + Math.random() * 0.4, max: 1.1 });
      if (drifting && S.fx.sparks.length < 140 && Math.random() < 0.5) { var p = pos[(Math.random() * 2) | 0]; S.fx.sparks.push({ x: p[0], y: p[1], z: 0.15, vx: -ca * 6 + (Math.random() - 0.5) * 4, vy: -sa * 6 + (Math.random() - 0.5) * 4, vz: 1.5 + Math.random() * 2, life: 0.22 + Math.random() * 0.2, col: C.drift.sparkCols[(mult || 1) - 1] }); }
      S.lastWheel[id] = pos;
    } else S.lastWheel[id] = slipK > 0.05 ? pos : null;
  }
  function updateFx(dt) {
    var st = S.st, me = st.me;
    var sl = Math.abs(me.slip) / 0.35, braking = S.lastInp && S.lastInp.brake && me.speed > 12;
    wheelFx(me, 'me', me.speed > 8 ? Math.min(1, Math.max(sl - 0.25, braking ? 0.5 : 0)) : 0, me.drifting || me.pts > 0, me.mult);
    st.ais.forEach(function (a) { a.idx = st.T.at(a.s).i; wheelFx(a, 'ai' + a.id, a.drift ? Math.min(1, Math.abs(a.slip) * 2.2) : 0, false, 1); });
    var sm = S.fx.smoke;
    for (var i = sm.length - 1; i >= 0; i--) { var p = sm[i]; p.life -= dt; if (p.life <= 0) { sm.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.grow * dt; p.vx *= 0.96; p.vy *= 0.96; }
    var sp = S.fx.sparks;
    for (var j = sp.length - 1; j >= 0; j--) { var q = sp[j]; q.life -= dt; if (q.life <= 0) { sp.splice(j, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 14 * dt; if (q.z < 0.05) { q.z = 0.05; q.vz *= -0.3; } }
    for (var k = S.pops.length - 1; k >= 0; k--) { S.pops[k].t += dt; if (S.pops[k].t > S.pops[k].life) S.pops.splice(k, 1); }
    if (S.chainFx) { S.chainFx.t -= dt; if (S.chainFx.t <= 0) S.chainFx = null; }
    if (S.multFx > 0) S.multFx -= dt;
    if (S.boostFlash > 0) S.boostFlash -= dt;
    if (S.stockFx > 0) S.stockFx -= dt;
    if (S.kickFx > 0) S.kickFx -= dt;
    if (S.shakeT > 0) S.shakeT -= dt; else S.shakeA = 0;
  }

  // ───── 3D 장면 ─────
  function camFollow(me, dt, W, H) {
    var CAM = C.cam;
    var travel = me.speed > 3 ? Math.atan2(me.vy, me.vx) : me.a;
    var target = me.a + G.track.angDiff(travel, me.a) * 0.6;
    if (!S.camInit) { S.camYaw = target; S.camInit = true; }
    S.camYaw += G.track.angDiff(target, S.camYaw) * Math.min(1, dt * CAM.yawFollow);
    // 부스터: 카메라가 뒤로 빠지고 시야가 넓어짐 + 잔떨림 (순간 부스트는 그 절반쯤)
    var bw = me.boostKind === 'kick' ? CAM.kickFov / CAM.boostFov : 1;
    var boostK = me.boostT > 0 ? Math.min(1, me.boostT / 0.3) * bw : 0;
    S.boostK = (S.boostK || 0) + (boostK - (S.boostK || 0)) * Math.min(1, dt * (boostK > S.boostK ? 9 : 4));
    var spdK = Math.min(1, me.speed / me.def.top);
    var back = CAM.back + S.boostK * CAM.boostBack, lookX = me.x + Math.cos(S.camYaw) * CAM.look, lookY = me.y + Math.sin(S.camYaw) * CAM.look;
    var cx = lookX - Math.cos(S.camYaw) * (back + CAM.look), cy = lookY - Math.sin(S.camYaw) * (back + CAM.look);
    var baseF = Math.min(H, W * 1.15) * CAM.fovK;
    var F = baseF * (1 - CAM.speedFov * spdK - CAM.boostFov * S.boostK);
    var sx = 0, sy = 0;
    if (S.shakeT > 0 && S.shake === 'on') { var k = S.shakeT / (C.shakeMs / 1000); sx = Math.sin(S.time * 90) * S.shakeA * k; sy = Math.cos(S.time * 77) * S.shakeA * k; }
    if (S.shake === 'on' && S.boostK > 0.05) { sx += Math.sin(S.time * 63) * 1.1 * S.boostK; sy += Math.cos(S.time * 71) * 0.9 * S.boostK; }   // 부스터 잔떨림 (약하게 · 흔들림 끔이면 없음)
    if (S.closeup) { var cb = 4.6; R.setCam(me.x - Math.cos(S.camYaw) * cb, me.y - Math.sin(S.camYaw) * cb, 3.0, S.camYaw, 24, baseF, W / 2, H * 0.42); return; }   // 확인용 가까운 카메라 (debug)
    R.setCam(cx, cy, CAM.height, S.camYaw, CAM.pitchDeg, F, W / 2 + sx, H * 0.56 + sy);
  }
  function drawWorld(dt) {
    var st = S.st, me = st.me, sz = R.size(), city = G.cityById(S.city);
    camFollow(me, dt, sz.w, sz.h);
    var cars = [];
    st.ais.forEach(function (a) { cars.push({ x: a.x, y: a.y, a: a.a, paint: a.paint, shape: a.shape, brake: false, boost: a.boostT > 0 ? 1 : 0 }); });
    if (S.ghost && st.phase === 'run' && !st.over) { var g = K.ghostAt(S.ghost.f, st.t); if (g) cars.push({ x: g.x, y: g.y, a: g.a, paint: '#CFE4FF', shape: 'kart', ghost: true }); }
    var inp = S.lastInp || {};
    cars.push({ x: me.x, y: me.y, a: me.a, paint: S.paint, shape: 'kart', brake: inp.brake || me.drifting, boost: me.boostT > 0 ? 1 : 0, driver: true, spd: me.speed, steer: me.steer });
    var env = { t: S.time, night: city.weather !== 'day', rain: city.weather === 'rain', steer: me.steer };
    R.world3d({ cars: cars, fx: S.fx, env: env, me: me });
    R.overlay(env, me.speed, S.boostK || 0);
    if (S.boostFlash > 0) { c.fillStyle = 'rgba(150,220,255,' + (S.boostFlash * 0.6) + ')'; c.fillRect(0, 0, sz.w, sz.h); }
  }

  // ───── HUD ─────
  function fmt(t) { return G.share.fmt(t); }
  function drawHud(dt) {
    var st = S.st, me = st.me, sz = R.size(), W = sz.w, H = sz.h, touch = G.input.touch(), small = W < 520;
    var pad = 12, top = 12;
    // 왼쪽 위: 바퀴 · 순위
    if (st.mode === 'race') {
      U.textOut(String(st.pos || 5), pad + 4, top + 26, small ? 44 : 54, U.YEL, 'left', 900);
      var pw = U.width(String(st.pos || 5), small ? 44 : 54, 900);
      U.textOut('/' + (st.ais.length + 1) + '등', pad + 8 + pw, top + 34, small ? 18 : 22, U.CREAM, 'left', 900);
    }
    if (st.mode !== 'drift') U.textOut('바퀴 ' + Math.min(st.laps, me.lap + 1) + '/' + st.laps, pad + 4, top + (st.mode === 'race' ? 66 : 20), small ? 16 : 19, U.CREAM, 'left', 900);
    else U.textOut('드리프트 점수', pad + 4, top + 18, 15, U.CREAM, 'left', 800);
    if (st.mode === 'drift') U.textOut(st.score.toLocaleString('en-US'), pad + 4, top + 46, small ? 30 : 36, U.YEL, 'left', 900);
    // 오른쪽 위: 시간 + 일시정지
    U.button('pause', W - pad - 44, top, 44, 44, 'Ⅱ', { size: 18, r: 12 });
    var tShow = st.phase === 'count' ? 0 : st.over ? st.finishT : st.t;
    if (st.mode === 'drift') { var left = Math.max(0, C.driftSec - tShow); U.textOut(left.toFixed(1), W - pad - 56, top + 22, small ? 26 : 32, left < 10 ? '#FF7A5A' : U.CREAM, 'right', 900); }
    else {
      U.textOut(fmt(tShow), W - pad - 56, top + 22, small ? 22 : 28, U.CREAM, 'right', 900);
      if (S.ghost && st.phase === 'run' && !st.over) {   // 고스트와 시간 차
        var gt = K.ghostTimeAt(S.ghost.f, me.total);
        if (gt >= 0) { var dlt = st.t - gt; U.textOut((dlt > 0 ? '+' : '−') + Math.abs(dlt).toFixed(2), W - pad - 56, top + 48, 16, dlt > 0 ? '#FF8A6A' : '#6AF0A0', 'right', 900); }
        U.text('👻 내 최고 ' + fmt(S.ghost.t), W - pad - 56, top + 68, 12, 'rgba(255,246,229,0.7)', 'right', 700);
      }
    }
    // 작은 지도 (왼쪽, 순위 아래)
    var mm = small ? 86 : 118;
    var mcars = st.ais.map(function (a) { return { x: a.x, y: a.y, paint: a.paint }; });
    U.minimap(st.T, pad, top + (st.mode === 'race' ? 84 : st.mode === 'drift' ? 66 : 36), mm, mcars, me);
    // 아래: 속도계 + 드리프트 게이지 + 저장된 부스터 (최대 2)
    var btnW = touch ? TC.btn + 20 : 0;
    var gw = Math.min(280, W * 0.5, W - btnW * 2 - 8), gx = W / 2 - gw / 2, gy = H - (touch ? 30 : 34);
    var r0 = small ? 34 : 42;
    U.speedo(W / 2, gy - 34 - r0 * 0.6, r0, me.speed * 3.6, me.def.top * 3.6 * 1.1, me.boostT > 0);
    U.gauge(gx, gy, gw, 14, me.gauge, me.stock, C.boost.stockMax, S.time, me.stock > 0 ? (touch ? '부스터 ×' + me.stock + ' — [부스터] 톡' : '부스터 ×' + me.stock + ' — Ctrl · X') : '드리프트 게이지', S.stockFx);
    if (S.kickFx > 0) { c.save(); c.globalAlpha = Math.min(1, S.kickFx * 3); U.textOut('⚡', W / 2 + r0 + 14, gy - 34 - r0 * 0.6, 26, '#FFB23F', 'center', 900); c.restore(); }
    // 키 안내 (PC: 왼쪽 아래, 첫 10초는 또렷하게)
    if (!touch && !small) {
      var ka = st.phase === 'count' || st.t < 10 ? 0.95 : 0.5, kx = pad + 2, ky = H - 64;
      c.save(); c.globalAlpha = ka;
      U.panel(kx - 2, ky - 18, 250, 68, 'rgba(10,12,20,0.55)', 10);
      U.text('← → 조향 · ↑ 가속 · ↓ 브레이크', kx + 8, ky - 2, 12, U.CREAM, 'left', 800);
      U.text('Shift 드리프트 · Ctrl / X 부스터', kx + 8, ky + 16, 12, U.YEL, 'left', 900);
      U.text('드리프트 뗀 순간 ↑ 다시 톡 = 순간 부스트', kx + 8, ky + 34, 12, '#FFB23F', 'left', 800);
      c.restore();
    }
    // 드리프트 숫자 · 배수 (가운데 위)
    var dy = H * 0.2;
    if (me.pts > 0 || S.chainFx) {
      var mult = S.chainFx ? S.chainFx.mult : me.mult, colr = S.chainFx ? '#8A8F9C' : C.drift.sparkCols[mult - 1];
      var sc = S.multFx > 0 ? 1.3 : 1;
      if (S.chainFx) {   // 회색으로 깨지며 끊김 0.3초
        var k = 1 - S.chainFx.t / 0.3;
        c.save(); c.globalAlpha = 1 - k;
        U.textOut('×' + mult, W / 2 - 6 - k * 16, dy + k * 10, 40, colr, 'center', 900);
        U.textOut('체인 끊김', W / 2 + k * 14, dy + 34 + k * 6, 16, colr, 'center', 800);
        c.restore();
      } else {
        U.textOut(Math.round(me.pts).toLocaleString('en-US'), W / 2, dy, small ? 30 : 36, U.CREAM, 'center', 900);
        if (mult > 1 || me.combo > 0) { c.save(); c.translate(W / 2, dy + 36); c.scale(sc, sc); U.textOut('×' + mult, 0, 0, 30, colr, 'center', 900); c.restore(); }
        // 각도 막대
        var ang = Math.min(1, Math.abs(me.slip) / (C.phys.maxSlipDeg * Math.PI / 180)), bw = 120;   // 차체 각 (좌우 입력으로 조절)
        U.rr(W / 2 - bw / 2, dy + 56, bw, 6, 3); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
        U.rr(W / 2 - bw / 2, dy + 56, bw * ang, 6, 3); c.fillStyle = colr; c.fill();
      }
    } else if (me.combo > 0 && me.comboT > 0) {   // 체인 창 (다음 드리프트까지 남은 시간)
      var f = me.comboT / C.drift.comboSec, m2 = Math.min(C.drift.multMax, 1 + me.combo);
      c.save(); c.translate(W / 2, dy + 20); c.scale(S.multFx > 0 ? 1.3 : 1, S.multFx > 0 ? 1.3 : 1); U.textOut('×' + m2, 0, 0, 34, C.drift.sparkCols[m2 - 1], 'center', 900); c.restore();
      U.rr(W / 2 - 50, dy + 44, 100, 5, 2.5); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
      U.rr(W / 2 - 50, dy + 44, 100 * f, 5, 2.5); c.fillStyle = C.drift.sparkCols[m2 - 1]; c.fill();
    }
    // 떠오르는 글자
    S.pops.forEach(function (p) {
      var k2 = p.t / p.life, a = k2 < 0.15 ? k2 / 0.15 : 1 - Math.max(0, (k2 - 0.6) / 0.4);
      c.save(); c.globalAlpha = Math.max(0, a); U.textOut(p.text, W / 2, H * p.y - k2 * 24, p.size * (k2 < 0.12 ? 0.8 + k2 * 1.6 : 1), p.col, 'center', 900); c.restore();
    });
    // 카운트다운
    if (st.phase === 'count') { var n = Math.ceil(st.count); var f2 = st.count - Math.floor(st.count); U.textOut(String(n), W / 2, H * 0.38, 90 + f2 * 40, U.YEL, 'center', 900, 8); }
    // 도움말
    if (S.tip && S.tipT > 0) {
      var tfs = small ? 15 : 18; while (tfs > 11 && U.width(S.tip, tfs, 900) > W - 48) tfs--;
      var tw = Math.min(W - 24, U.width(S.tip, tfs, 900) + 36), th = small ? 40 : 46, ty = H - (touch ? TC.btn + TC.btnS + 44 : 165) - th;   // 속도계 위 · 터치 단추 위 (차를 가리지 않게)
      c.save(); c.globalAlpha = Math.min(1, S.tipT * 2);
      U.panel(W / 2 - tw / 2, ty, tw, th, 'rgba(16,21,28,0.82)', 14);
      U.text(S.tip, W / 2, ty + th / 2 + 1, tfs, U.YEL, 'center', 900);
      c.restore();
    }
    // 코너 안내 화살표 (첫 판, 드리프트 전)
    if (st.tut === 'drift' && st.phase === 'run') {
      var ca = st.T.curvAhead(me.s + 10, 70);
      if (ca.k > 0.015) { var ax = W / 2 + ca.sign * Math.min(W * 0.3, 150), ay = H * 0.45, bob = Math.sin(S.time * 8) * 6; U.textOut(ca.sign > 0 ? '➜' : '⬅', ax + bob * ca.sign, ay, 56, U.YEL, 'center', 900, 6); }
    }
    // 역주행
    if (me.wrong > 1) U.textOut('역주행! ↺', W / 2, H * 0.45, 34, '#FF6A5A', 'center', 900);
    // 손가락 조향 표시 (터치)
    if (S.drag) {
      var d = S.drag, x0 = d.x0, y0 = d.y0;
      c.strokeStyle = 'rgba(255,246,229,0.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 - TC.full, y0); c.lineTo(x0 + TC.full, y0); c.stroke();
      c.fillStyle = me.drifting ? 'rgba(255,152,0,0.8)' : d.brake ? 'rgba(255,90,78,0.8)' : 'rgba(255,246,229,0.6)';
      c.beginPath(); c.arc(x0 + S.dragSteer * TC.full, y0, 14, 0, 6.283); c.fill();
    }
    // 터치 단추: 오른쪽 아래 [드리프트] (꾹) · 그 위 [부스터] (톡)
    if (touch && !S.result && !S.paused) {
      var bs = TC.btn, bx = W - pad - bs, byy = H - pad - bs - 6;
      var kickOn = me.kickT > 0;
      U.button('drift', bx, byy, bs, bs, '드리프트', { hold: true, r: bs / 2, size: 15, fill: kickOn ? '#FFB23F' : me.drifting ? '#FF9800' : 'rgba(255,246,229,0.82)', holdFill: '#FF9800', sub: kickOn ? '한 번 더 톡!' : '꾹' });
      var ss = TC.btnS, sx2 = W - pad - bs / 2 - ss / 2, sy2 = byy - ss - 12;
      U.button('boost', sx2, sy2, ss, ss, '부스터', { hold: true, r: ss / 2, size: 13, sub: '×' + me.stock, fill: me.stock > 0 ? '#7FD0FF' : 'rgba(120,130,150,0.6)', holdFill: '#CFF0FF', color: me.stock > 0 ? U.INK : '#E0E4EC' });
    }
  }
  function drawToast() {
    var sz = R.size(), t = S.toast, a = Math.min(1, t.t * 3), w = Math.min(sz.w - 24, U.width(t.msg, 16, 900) + 32);
    c.save(); c.globalAlpha = a; U.panel(sz.w / 2 - w / 2, sz.h * 0.12, w, 40, 'rgba(16,21,28,0.9)', 12); U.text(t.msg, sz.w / 2, sz.h * 0.12 + 21, 16, U.CREAM, 'center', 900); c.restore();
  }

  // ───── 일시정지 · 결과 ─────
  function drawPause() {
    var sz = R.size(), W = sz.w, H = sz.h;
    c.fillStyle = 'rgba(6,8,14,0.6)'; c.fillRect(0, 0, W, H);
    var pw = Math.min(320, W - 32), ph = 372, x = W / 2 - pw / 2, y = Math.max(16, H / 2 - ph / 2);
    U.panel(x, y, pw, ph);
    U.text('일시정지', W / 2, y + 32, 24, U.CREAM, 'center', 900);
    var bx = x + 20, bw = pw - 40, by = y + 60;
    U.button('resume', bx, by, bw, 52, '계속 (Esc)', { size: 18, fill: U.YEL }); by += 62;
    U.button('restart', bx, by, bw, 46, '처음부터 (R)', { size: 16 }); by += 56;
    U.button('shake', bx, by, bw / 2 - 5, 44, '흔들림 ' + (S.shake === 'on' ? '약하게' : '끔'), { size: 14 });
    U.button('mute', bx + bw / 2 + 5, by, bw / 2 - 5, 44, '소리 ' + (A.isMuted() ? '끔' : '켬'), { size: 14 }); by += 54;
    U.button('menu', bx, by, bw, 46, '도시 고르기', { size: 16 }); by += 56;
    U.button('hubFromPause', bx, by, bw, 46, '🏠 게임랜드로', { size: 16, fill: '#E8E2D0' });
  }
  function drawResult() {
    var st = S.st, res = S.result, sz = R.size(), W = sz.w, H = sz.h, city = G.cityById(S.city);
    c.fillStyle = 'rgba(6,8,14,0.55)'; c.fillRect(0, 0, W, H);
    var pw = Math.min(420, W - 24), ph = Math.min(H - 80, 470), x = W / 2 - pw / 2, y = Math.max(64, H / 2 - ph / 2 + 20);
    G.home.draw(c, 12, 12, '게임랜드', 112); S.buttons.push({ id: 'home', x: 12, y: 12, w: 112, h: 44 });
    U.panel(x, y, pw, ph);
    var cy = y + 34;
    U.text(city.name + ' · ' + (res.mode === 'race' ? '도시 레이스' : res.mode === 'ta' ? '타임 어택' : '드리프트 챌린지'), W / 2, cy, 16, 'rgba(255,246,229,0.8)', 'center', 800); cy += 48;
    var md = res.medal;
    if (res.mode === 'race') U.textOut(res.place + '등', W / 2, cy, 60, res.place === 1 ? U.YEL : U.CREAM, 'center', 900);
    else if (res.mode === 'ta') U.textOut(fmt(res.time), W / 2, cy, 54, U.YEL, 'center', 900);
    else U.textOut(res.score.toLocaleString('en-US'), W / 2, cy, 54, U.YEL, 'center', 900);
    cy += 46;
    U.text((md ? U.medalIcon(md) + ' ' + (md === 'gold' ? '금메달' : md === 'silver' ? '은메달' : '동메달') : '메달 없음') + (res.newBest ? '  ·  ⭐ 새 기록!' : ''), W / 2, cy, 18, md ? U.medalCol(md) : 'rgba(255,246,229,0.7)', 'center', 900); cy += 30;
    // 금메달까지
    var goal = null;
    if (res.mode === 'ta' && md !== 'gold') goal = '금메달까지 ' + res.toGold.toFixed(1) + '초';
    else if (res.mode === 'drift' && md !== 'gold') goal = '금메달까지 ' + Math.max(0, res.toGold).toLocaleString('en-US') + '점';
    else if (res.mode === 'race' && res.place > 1) goal = '1등까지 ' + res.gapToWin.toFixed(1) + '초';
    if (goal) { U.text(goal, W / 2, cy, 17, '#6AF0A0', 'center', 900); cy += 28; }
    var line2 = (res.mode !== 'drift' ? '⏱ ' + fmt(res.time) + '   ' : '') + '🌀 최고 ×' + res.mult + '   드리프트 ' + res.score.toLocaleString('en-US');
    U.text(line2, W / 2, cy, 14, U.CREAM, 'center', 700); cy += 24;
    if (res.laps.length > 1) { U.text(res.laps.map(function (l, i) { return (i + 1) + '바퀴 ' + fmt(l); }).join('  ·  '), W / 2, cy, 13, 'rgba(255,246,229,0.7)', 'center', 700); cy += 22; }
    U.text('🪙 +' + res.coins + '  (모은 코인 ' + S.coins + ')', W / 2, cy, 15, U.YEL, 'center', 900); cy += 24;
    if (res.ghostSaved) { U.text('👻 내 최고 기록 고스트를 저장했어요', W / 2, cy, 13, '#CFE4FF', 'center', 700); cy += 20; }
    if (res.unlock && res.unlock.length) { U.text('🔓 ' + res.unlock.join('·') + ' 열림!', W / 2, cy, 16, '#6AF0A0', 'center', 900); cy += 24; }
    if (res.firstDone) { U.text('다음 판부터 2바퀴예요', W / 2, cy, 13, 'rgba(255,246,229,0.7)', 'center', 700); cy += 20; }
    var by = y + ph - 132;
    U.button('again', x + 20, by, pw - 40, 66, '한 판 더', { size: 26, fill: U.YEL, sub: 'Enter · R', glow: 'rgba(255,210,63,0.6)' });
    U.button('menu', x + 20, by + 76, pw - 40, 42, '도시 고르기 (Esc)', { size: 15 });
  }

  // ───── 첫 화면: 세계 지도 + 도시 · 모드 ─────
  function wrap(s, maxW, size) {
    var words = s.split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (U.width(t, size, 700) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    return lines;
  }
  function drawTitle(dt) {
    var sz = R.size(), W = sz.w, H = sz.h, land = W > H * 1.15;
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0B1224'); g.addColorStop(1, '#1B1538'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    G.home.draw(c, 12, 12, '게임랜드', 112); S.buttons.push({ id: 'home', x: 12, y: 12, w: 112, h: 44 });
    U.button('mute', W - 12 - 44, 12, 44, 44, A.isMuted() ? '🔇' : '🔊', { size: 18 });
    U.text('🪙 ' + S.coins, W - 66, 34, 16, U.YEL, 'right', 900);
    var titleY = 84;
    U.textOut('버기 시티 드리프트', W / 2, titleY, W < 420 ? 26 : 34, U.CREAM, 'center', 900, 5);
    U.text('(가제) · 세계 도시 도로 레이싱 ' + C.version, W / 2, titleY + 28, 12, 'rgba(255,246,229,0.6)', 'center', 700);
    var mapR, panR;
    if (land) { var mw = Math.min(W * 0.6, (H - 140) * 2.3); mapR = { x: 20, y: 130, w: mw, h: mw / 2.3 }; panR = { x: mapR.x + mapR.w + 16, y: 130, w: W - mapR.w - 56, h: H - 150 }; }
    else { var mw2 = W - 24; mapR = { x: 12, y: 126, w: mw2, h: mw2 / 2.3 }; panR = { x: 12, y: mapR.y + mapR.h + 12, w: W - 24, h: H - mapR.y - mapR.h - 24 }; }
    U.worldMap(mapR, S.time);
    G.CITIES.forEach(function (ct) {
      var pr = U.pin(ct, mapR, S.time, ct.id === S.city, false);
      if (!unlocked(ct.id)) U.text('🔒', pr.x + 14, pr.y - 4, 14, U.CREAM, 'center', 900);
      S.buttons.push({ id: 'city:' + ct.id, x: pr.x - pr.r, y: pr.y - pr.r - 18, w: pr.r * 2, h: pr.r * 2 + 18 });
    });
    if (land) { U.text('← → 도시 · 1 2 3 모드 · Enter 출발', mapR.x + mapR.w / 2, mapR.y + mapR.h + 18, 13, 'rgba(255,246,229,0.55)', 'center', 700); U.text('달리기: ← → 조향 · ↑ 가속 · Shift 드리프트 · Ctrl/X 부스터 · 드리프트 뗀 순간 ↑ 톡 = 순간 부스트', mapR.x + mapR.w / 2, mapR.y + mapR.h + 40, 13, 'rgba(255,210,63,0.8)', 'center', 800); }
    // 도시 패널
    var city = G.cityById(S.city), open = unlocked(S.city), b = bestOf(S.city);
    U.panel(panR.x, panR.y, panR.w, panR.h, 'rgba(14,18,30,0.9)');
    var px = panR.x + 16, pw = panR.w - 32, y = panR.y + 28, compact = panR.h < 380;
    U.text(city.name + ' · ' + city.en, px, y, 24, U.CREAM, 'left', 900);
    U.text(G.share.wIcon(city.weather) + ' ' + city.weatherName, px + pw, y, 14, 'rgba(255,246,229,0.75)', 'right', 800); y += 26;
    if (!compact) { wrap(city.blurb, pw, 13).forEach(function (l) { U.text(l, px, y, 13, 'rgba(255,246,229,0.72)', 'left', 700); y += 18; }); y += 4; }
    var recs = [];
    recs.push('레이스 ' + (b.race ? b.race + '등 ' + U.medalIcon(medalOf(S.city, 'race')) : '-'));
    recs.push('타임 ' + (b.ta ? fmt(b.ta) + ' ' + U.medalIcon(medalOf(S.city, 'ta')) : '-'));
    recs.push('드리프트 ' + (b.drift ? b.drift.toLocaleString('en-US') + ' ' + U.medalIcon(medalOf(S.city, 'drift')) : '-'));
    U.text(recs.join('  ·  '), px, y, 12, U.YEL, 'left', 800); y += 22;
    var modes = [['race', '도시 레이스', 'AI 4대와 ' + (S.onboard ? '1' : '2') + '바퀴'], ['ta', '타임 어택', '고스트와 ' + (S.onboard ? '1' : C.laps) + '바퀴'], ['drift', '드리프트', C.driftSec + '초 점수']];
    var mh = compact ? 48 : 56, gap = 8, mw3 = (pw - gap * 2) / 3;
    modes.forEach(function (m, i) { U.button('mode:' + m[0], px + i * (mw3 + gap), y, mw3, mh, m[1], { size: compact ? 13 : 15, sub: m[2], sel: S.mode === m[0], fill: S.mode === m[0] ? '#FFF1B8' : U.CREAM }); });
    y += mh + 12;
    // 차 색 (버기 카트)
    U.text('버기 카트 색', px, y + 4, 12, 'rgba(255,246,229,0.7)', 'left', 800);
    var sw = Math.min(30, (pw - 90) / C.paints.length - 6);
    C.paints.forEach(function (hex, i) {
      var sx = px + 86 + i * (sw + 6), sy = y - sw / 2 + 4;
      U.rr(sx, sy, sw, sw, 8); c.fillStyle = hex; c.fill(); c.lineWidth = S.paint === hex ? 3 : 1.5; c.strokeStyle = S.paint === hex ? U.YEL : U.INK; c.stroke();
      S.buttons.push({ id: 'paint:' + i, x: sx - 3, y: sy - 6, w: sw + 6, h: sw + 12, data: hex });
    });
    y += 30;
    var bh = Math.max(54, Math.min(72, panR.y + panR.h - y - 14));
    if (open) U.button('start', px, panR.y + panR.h - bh - 14, pw, bh, '출발!', { size: 26, fill: U.YEL, sub: 'Enter', glow: 'rgba(255,210,63,0.5)' });
    else U.button('start', px, panR.y + panR.h - bh - 14, pw, bh, '🔒 ' + G.cityById(C.unlock[S.city]).name + ' 동메달이 필요해요', { size: 15, disabled: true });
    // 버기 (운전사) — 주인 그림 그대로
    if (buggiOk && land) { var bhh = Math.min(120, mapR.h * 0.45); c.drawImage(buggiImg, mapR.x + 14, mapR.y + mapR.h - bhh - 10, bhh * 552 / 656, bhh); }
  }
  var buggiImg = new Image(), buggiOk = false; buggiImg.onload = function () { buggiOk = true; }; buggiImg.src = 'assets/buggi.svg';

  // ───── 자동 일시정지 ─────
  function autoPause() { if (S.screen === 'race' && S.st && !S.st.over && S.st.phase !== 'count') S.paused = true; else if (S.screen === 'race' && S.st && S.st.phase === 'count') S.paused = true; A.silence(); S.drag = null; G.input.clear(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) autoPause(); });
  window.addEventListener('blur', autoPause);
  window.addEventListener('pagehide', function () { try { store.setBest(S.best); } catch (e) { /* 무시 */ } });

  // ───── 시작 ─────
  function boot() {
    var cv = document.getElementById('game');
    R.init(cv); c = R.ctx(); U.init(c);
    G.input.attach(cv);
    if (store.getQuality() === 'low') R.setScale(0.6);
    var firstOpen = G.CITIES.filter(function (x) { return unlocked(x.id); }).pop();
    S.city = 'seoul';
    requestAnimationFrame(frame);
    try { cv.focus(); } catch (e) { /* 무시 */ }
    setupDebug();
  }
  function setupDebug() {
    var L = location, dev = L.protocol === 'file:' || L.hostname === 'localhost' || L.hostname === '127.0.0.1';
    if (!dev) return;
    G.debug = {
      starts: 0,
      start: function (city, mode) { S.city = city; S.mode = mode; startRace(mode); },
      unlockAll: function () { G.CITIES.forEach(function (x) { bestOf(x.id).race = bestOf(x.id).race || 3; }); store.setBest(S.best); },
      state: function () { return S.st; },
      skip: function () { if (S.st && S.st.phase === 'count') { S.st.count = 0.001; } },
      setOnboarded: function () { store.setOnboarded(); S.onboard = false; },
      fps: function () { var a = 0; S.frameMs.forEach(function (m) { a += m; }); return 1000 / (a / (S.frameMs.length || 1)); },
      autoOn: false,
      /** 자동 운전 (봇 bot-sim.js 의 운전자와 같은 방식, 솜씨 0.7) — 실제 화면 부하로 fps 재기 · 드리프트/부스트 스크린샷 */
      autoDrive: function (st) {
        var c = st.me, T = st.T, P = C.phys, nr = T.nearest(c.x, c.y, c.idx), ang = G.track.angDiff, D = G.debug, dt = 1 / 60, sk = 0.7;
        var tp = T.at(nr.s + 6 + c.speed * 0.36), want = Math.atan2(tp.y - c.y, tp.x - c.x), va = c.speed > 3 ? Math.atan2(c.vy, c.vx) : c.a, steer;
        if (c.drifting) { var need = ang(want, va) * (2.2 + sk) * c.dir; steer = c.dir * Math.max(-1, Math.min(1, (need / P.driftTurn - 1) / P.driftSteerK)); }
        else steer = Math.max(-1, Math.min(1, ang(want, c.a) * 2.4));
        var ca = T.curvAhead(nr.s + 1, 3 + c.speed * 0.26), far = T.curvAhead(nr.s + 6, 14 + c.speed * 1.3), th = P.gripLat * (0.95 - 0.2 * sk);
        if (!c.drifting && c.speed * c.speed * ca.k > th && c.speed > P.driftMinSpeed + 2 && Math.abs(nr.off) < nr.w / 2 - 2) { D._dh = 0.2; steer = ca.sign; }
        if (c.drifting && c.speed * c.speed * ca.k > th * 0.55) D._dh = Math.max(D._dh || 0, 0.05);
        var drift = (D._dh = (D._dh || 0) - dt) > 0;
        if (c.drifting && c.driftT > 0.15 && ang(want, va) * (2.2 + sk) * c.dir < P.driftTurn * (1 - P.driftSteerK) * 1.1) { drift = false; D._dh = 0; }
        if (D._was && !c.drifting) D._kw = 0.08;
        D._was = c.drifting;
        var vt = T.limitSpeed(nr.s + 2, 25, 22, 30 + c.speed * 1.6) * (c.drifting ? 1.25 : 1), gas = c.speed < vt + 1 || c.drifting;
        if (D._kw > 0) { D._kw -= dt; gas = D._kw <= 0.02; }
        return { steer: steer, gas: gas, brake: !c.drifting && c.speed > vt + 6, drift: drift, boost: c.stock > 0 && far.k < 0.012 && Math.random() < 0.15 };
      },
      /** 내 차의 화면 자리 (스샷 자르기) */
      carScreen: function () { var m = S.st && S.st.me; if (!m) return null; return R.proj(m.x, m.y, 1); },
      closeup: function (on) { S.closeup = !!on; },
      unlocked: unlocked, coins: function () { return S.coins; }, result: function () { return S.result; },
      S: S
    };
  }
  G.main.startRace = startRace;
  boot();
})();

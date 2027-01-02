/* 버기 시티 드리프트 — 화면·흐름. 규칙·물리는 core.js, 코스는 track.js, 3D 그림은 render.js, 글자·단추는 ui.js.
 * 화면: title(세계 지도 + 도시·모드 고르기) → race(카운트다운 → 달리기) → result(「한 판 더」가 가장 큼, 1초 안 재시작). 일시정지 메뉴 맨 아래 「게임랜드로」.
 * 키보드(v0.3): ← → 조향 · ↑ 가속 · Shift 드리프트 · X / Z / Space 부스터 (Ctrl 없음) · 드리프트 뗀 순간 ↑ 톡 = 순간 부스트.
 * 터치: 자동 가속(끊기지 않음) · 단추 아닌 곳 좌우 끌기 = 조향(아래로 쓸면 브레이크) · 오른쪽 아래 [드리프트] 꾹 · 그 위 [부스터] 톡
 *   · 드리프트 단추를 뗀 뒤 창(0.3~0.5초) 안에 한 번 더 톡 = 순간 부스트 (inp.kick — 그 톡은 드리프트를 다시 시작하지 않음).
 * 첫 판 튜토리얼(모든 모드): 첫 코너 화살표 → 드리프트 → 게이지 → 부스터 저장 → 부스터 쓰기 → 순간 부스트. 본 뒤에만 완료 저장, 일시정지 「튜토리얼 다시 보기」.
 * v0.3: 단계형 부스트(1단 파랑 → 2단 주황 → 3단 분홍 큰 부스트) · 버기 면허 5개(mode 'lic') · 오늘의 도시(S.kind 'daily', 첫 판만 공식) · 공유 글 복사. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, K = G.core, R = G.render, U = G.ui, A = G.audio, store = G.storage, TC = C.touch;
  var c = null;
  var tracks = {};
  function trackOf(id) { if (!tracks[id]) tracks[id] = G.track.build(G.cityById(id)); return tracks[id]; }

  var S = G.S = {
    gimOn: null,   // (v0.4) 확인용: null = config gim.on 그대로, true/false = 이 탭에서 기믹 강제 켬/끔 (G.debug)
    screen: 'title', city: 'seoul', mode: 'race', st: null, paused: false, buttons: [], mouse: null, press: null,
    shake: store.getShake(), shakeT: 0, shakeA: 0, toast: null, pops: [], fx: { smoke: [], sparks: [] }, time: 0,
    camYaw: 0, camX: 0, camY: 0, camInit: false, result: null, coins: store.getCoins(), best: store.getBest(),
    paint: store.getPaint('kart'), finishHold: 0, chainFx: null, multFx: 0, boostFlash: 0, fps: 60, frameMs: [],
    drag: null, dragSteer: 0, tip: null, stockFx: 0, kickFx: 0, prevTDrift: false, tipT: 0, ghost: null, lastWheel: null, onboard: !store.isOnboarded(),
    // v0.3: 판 종류(free 도시 고르기 · daily 오늘의 도시 · lic 면허) · 달리는 도시(rc) · 고른 면허 · 면허 기록 · 공식 판 · 연출 타이머
    kind: 'free', rc: 'seoul', lic: 1, licRec: store.getLic(), official: false, offId: null, dailyDate: null,
    fovT: null, flameT0: -9, shakeMs: C.shakeMs, kickHold: false,
    // v0.4: 여권 도장 · 도장 쾅 연출 {id, t} · 헤어핀 화살표 깜빡임 · 바람 줄무늬 · 기믹 안내
    passport: store.getPassport(), stampFx: null, hpFx: null, windFx: 0, gimFx: 0
  };
  // (v0.3.1 스프린트 #22) 공용 손맛 ../../shared/feel.js — 번쩍임만 (히트스톱 상한 0 = 레이싱은 안 멈춤)
  var FEEL = G.feel = window.BuggiFeel ? window.BuggiFeel.create({ stopMax: 0 }) : { flash: function () { }, flashAlpha: function () { return 0; }, step: function (d) { return d; }, reset: function () { }, stopT: 0 };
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
  function licPassed(n) { var o = S.licRec[n]; return !!(o && o.s > 0); }
  function licOpen(n) { return n <= 1 || licPassed(n - 1); }
  /** 도시 열림 (v0.4): config.unlocks[도시] 조건 중 하나라도 맞으면. 조건 = {medal: 도시} 그 도시 동메달 이상 · {lic: [..]} 면허 모두 통과.
   *  v0.3 사슬(서울 → 도쿄 → 뉴욕, 면허 ①② → 도쿄 · ③④ → 뉴욕) 그대로 + 뉴욕 → 부산 → 제주 → 두바이풍. 저장 키는 그대로라 기존 기록으로 열린 도시는 그대로 */
  function condOk(q) { return q.medal ? anyMedal(q.medal) : q.lic ? q.lic.every(licPassed) : false; }
  function unlocked(id) { var L = C.unlocks[id]; return !L || !L.length || L.some(condOk); }
  function condText(q) { return q.medal ? G.cityById(q.medal).name + ' 동메달' : '면허 ' + q.lic.map(function (n) { return '①②③④⑤'.charAt(n - 1); }).join('') + ' 통과'; }
  function lockText(id) { return (C.unlocks[id] || []).map(condText).join(' 또는 '); }
  // ───── (v0.4) 월드 투어 여권: 도시 메달(동 이상)을 따면 도장 ─────
  function stampCount() { var n = 0; G.CITIES.forEach(function (x) { if (S.passport[x.id]) n++; }); return n; }
  /** 메달이 있는데 도장이 없는 도시에 도장 (v0.3 이전 기록 옮기기는 조용히 · 새로 딴 건 연출) → 새로 찍은 도시 id 목록 */
  function stampNew() {
    var got = [];
    G.CITIES.forEach(function (x) { if (!S.passport[x.id] && anyMedal(x.id)) { S.passport[x.id] = G.daily.today(); got.push(x.id); } });
    if (got.length) store.setPassport(S.passport);
    return got;
  }

  // ───── 오늘의 도시: 첫 판만 공식 (7번과 같은 규칙: 중간에 나가면 공식 판 소모, 다른 탭에서 켜 둔 공식 판도 소모) ─────
  function settleOff(d) { d.off = { live: false, quit: true, city: d.off && d.off.city }; d.done = true; d.best = 0; d.medal = null; d.big = 0; d.laps = []; store.setDaily(d); }
  function abandonOfficial() {
    if (S.kind !== 'daily' || !S.official || !S.st || S.result) return;
    S.official = false;
    var d = store.getDaily(S.dailyDate);
    if (d.off && d.off.live && d.off.id === S.offId) settleOff(d);
  }
  /** 창을 닫았다 다시 열었는데 오늘 공식 판이 live 로 남음(pagehide 못 받음) → 공식 판 소모 */
  function settleStale() { var d = store.getDaily(G.daily.today()); if (d.off && d.off.live) settleOff(d); }

  // ───── 판 시작 ─────
  /** 판 시작. mode: race | ta | drift | lic. how: 'free'(도시 고르기) | 'daily'(오늘의 도시) | 없음(지난 판과 같은 종류 — 한 판 더·처음부터) */
  function startRace(mode, how) {
    if (how) S.kind = how;
    if (mode) S.mode = mode;
    if (S.mode === 'lic') S.kind = 'lic'; else if (S.kind === 'lic') S.kind = 'free';
    if (S.kind === 'free' && !unlocked(S.city)) return;
    if (S.kind === 'lic' && !licOpen(S.lic)) return;
    abandonOfficial();
    var first = !store.isOnboarded(), laps = first ? C.lapsFirst : C.laps, seed = (Math.random() * 1e9) | 0, lic = null, cityId = S.city;
    S.official = false;
    if (S.kind === 'daily') {
      var date = G.daily.today(), d = store.getDaily(date);
      if (d.off && d.off.live) settleOff(d);   // 다른 탭에서 켜 둔 공식 판 = 소모 (두 탭 미리보기 막기)
      S.dailyDate = date; S.mode = 'ta'; cityId = G.daily.cityFor(date).id; seed = G.daily.seedFor(date); laps = C.laps;
      S.official = !d.off && !d.done;
      if (S.official) { S.offId = ((Math.random() * 1e9) | 0).toString(36) + Date.now().toString(36); d.off = { live: true, id: S.offId, city: cityId }; d.city = cityId; }
      d.tries++; store.setDaily(d);
    } else if (S.kind === 'lic') { lic = C.lic[S.lic - 1]; cityId = lic.city; laps = 0; first = false; }
    S.rc = cityId;
    var T = trackOf(cityId);
    var gkey = cityId + '_' + S.mode + '_' + laps;
    var gh = S.mode === 'race' || S.mode === 'ta' ? store.getGhost(gkey) : null;
    R.prepare(T); R.clearSkids();
    S.st = K.newRace(T, S.mode, { car: 'kart', paint: S.paint, seed: seed, first: first, laps: laps, lic: lic, gim: S.gimOn });
    S.ghost = gh; S.ghostKey = gkey;
    S.screen = 'race'; S.paused = false; S.result = null; S.finishHold = 0;
    S.pops.length = 0; S.fx.smoke.length = 0; S.fx.sparks.length = 0; S.chainFx = null; S.multFx = 0; S.boostFlash = 0;
    S.camInit = false; S.drag = null; S.dragSteer = 0; S.acc = 0; S.lastWheel = null; S.stockFx = 0; S.kickFx = 0; S.prevTDrift = false; S.tutDone = false;
    S.fovT = null; S.flameT0 = -9; S.kickHold = false; S.tutBoostTip = false; S.tutKickTip = false; S.tutStageTip = 0;
    S.hpFx = null; S.windFx = 0; S.gimFx = 0; S.fx.trail = []; S.stampFx = null;
    S.tip = first ? (G.input.touch() ? '자동으로 달려요 · 빈 곳을 좌우로 끌어 조향' : '↑ 가속 · ← → 조향 · Shift 드리프트') : null; S.tipT = first ? 4 : 0;
    if (lic) { S.tip = '면허 ' + '①②③④⑤'.charAt(lic.id - 1) + ' ' + lic.goal; S.tipT = 4.5; }
    else if (S.kind === 'daily') { toast(S.official ? '오늘의 도시 — 첫 판만 공식 기록!' : '오늘의 도시 · 연습 (기록은 첫 판)', 2.2); }
    G.input.clear();
    if (G.debug) G.debug.starts++;
  }
  function toTitle() { abandonOfficial(); S.screen = 'title'; S.st = null; S.paused = false; A.silence(); }
  function goHub() { abandonOfficial(); A.silence(); window.location.href = C.hubUrl; }
  function toast(msg, sec) { S.toast = msg ? { msg: msg, t: sec || 1.8, max: sec || 1.8 } : null; }
  /** 흔들림 (흔들림 끔 · prefers-reduced-motion 이면 없음). max px · ms 는 큰 부스트만 키움 */
  function shake(a, ms, max) { if (S.shake === 'on') { S.shakeMs = ms || C.shakeMs; S.shakeT = S.shakeMs / 1000; S.shakeA = Math.min(max || C.shakePx, Math.max(S.shakeA * 0.3 + a, a)); } }
  function pop(text, col, size, life, y) { var yy = y == null ? 0.36 : y; S.pops = S.pops.filter(function (q) { return Math.abs(q.y - yy) > 0.03; }); S.pops.push({ text: text, col: col || U.CREAM, size: size || 22, t: 0, life: life || 1.1, y: y == null ? 0.36 : y }); if (S.pops.length > 6) S.pops.shift(); }

  // ───── 결과 ─────
  function finishRecord() {
    // (v0.4.1) 오늘의 도시 판은 도시 기록(bestOf → 해금·여권 도장)에 안 셈: 빈 기록표에 적고 버림 → 데일리 기록(buggi8_daily)에만. 이미 딴 해금·도장은 그대로
    var st = S.st, city = G.cityById(S.rc), b = S.kind === 'daily' ? {} : bestOf(S.rc), res = { mode: st.mode, newBest: false, kind: S.kind };
    if (S.result) return;   // 한 번만 (코인 두 번 지급 금지)
    var wasLocked = G.CITIES.filter(function (x) { return !unlocked(x.id); }).map(function (x) { return x.id; });
    var laps = st.laps, full = laps === C.laps;
    // v0.3: 레이스·타임어택 1바퀴(첫 판) = 연습 판 → 메달·기록·고스트 없음, 코인 practiceCoins (1바퀴로 금메달 · 90코인 버그 없앰)
    res.practice = (st.mode === 'race' || st.mode === 'ta') && !full;
    res.longest = st.longest; res.big = st.bigKicks; res.score = st.score; res.mult = st.bestMult; res.laps = st.lapTimes.slice(); res.lapsN = laps;
    if (st.mode === 'lic') {
      var L = st.lic, lo = S.licRec, old = lo[L.id] || {};
      res.lic = L; res.pass = st.licPass; res.fail = st.licFail; res.time = st.finishT; res.stars = K.licStars(L, st.licPass, st.finishT);
      res.firstPass = st.licPass && !(old.s > 0);
      if (st.licPass) {
        res.newBest = !old.s || res.stars > old.s || st.finishT < (old.t || 1e9);
        lo[L.id] = { s: Math.max(old.s || 0, res.stars), t: +Math.min(old.t || 1e9, st.finishT).toFixed(2) };
        store.setLic(lo);
      }
      res.coins = res.firstPass ? C.coins.lic : 0;
      res.medal = null;
    } else {
      if (st.mode === 'race') {
        res.place = st.place; res.time = st.finishT;
        var winT = Math.min.apply(null, st.ais.map(function (a) { return a.finishT; }).concat([st.finishT]));
        res.gapToWin = st.place === 1 ? 0 : st.finishT - winT;
        if (full && (!b.race || st.place < b.race || (st.place === b.race && st.finishT < (b.raceT || 1e9)))) { b.race = st.place; b.raceT = +st.finishT.toFixed(2); res.newBest = true; }
      } else if (st.mode === 'ta') {
        res.time = st.finishT;
        if (full && (!b.ta || st.finishT < b.ta)) { b.ta = +st.finishT.toFixed(2); res.newBest = true; }
        res.toGold = st.finishT - city.medals.ta[2];
      } else {
        if (!b.drift || st.score > b.drift) { b.drift = st.score; res.newBest = true; }
        res.toGold = city.medals.drift[2] - st.score;
      }
      b.mult = Math.max(b.mult || 1, st.bestMult);
      res.medal = res.practice ? null : K.medal(city, st.mode, st.mode === 'race' ? st.place : st.mode === 'ta' ? st.finishT : st.score);
      res.coins = K.coinsFor(city, st);
      // 고스트: 같은 도시·모드·바퀴 수의 가장 빠른 기록 (연습 1바퀴 판은 안 남김)
      // (v0.4.2) 오늘의 도시 판은 도시 고스트(cityId_mode_laps)를 고치지 않음 — 도시 기록표와 같은 이유 (읽어서 같이 달리기는 그대로)
      if ((st.mode === 'race' || st.mode === 'ta') && full && S.kind !== 'daily') {
        var old2 = store.getGhost(S.ghostKey);
        if (!old2 || st.finishT < old2.t) { store.setGhost(S.ghostKey, { t: +st.finishT.toFixed(2), f: st.rec }); res.ghostSaved = true; }
        res.ghostT = old2 ? old2.t : null;
      }
      store.setBest(S.best);
    }
    // 오늘의 도시: 이 탭에서 시작한 공식 판이 아직 live 일 때만 공식 기록 (다른 탭·이탈로 소모됐으면 연습)
    if (S.kind === 'daily') {
      var d = store.getDaily(S.dailyDate), off = S.official && d.off && d.off.live && d.off.id === S.offId;
      if (off) {
        d.off = { live: false, city: S.rc, time: +st.finishT.toFixed(2) };
        d.done = true; d.city = S.rc; d.best = +st.finishT.toFixed(2); d.medal = res.medal; d.big = st.bigKicks; d.combo = st.bestCombo; d.drift = st.score;
        d.laps = st.lapTimes.map(function (x) { return +x.toFixed(2); }); d.longest = +st.longest.toFixed(1);
        store.setDaily(d);
      }
      S.official = false;
      // (v0.4.2) 빈 기록표 b={} 에 적어 늘 「새 기록!」 이 뜨던 문제: 데일리 판은 새 기록 표시 안 함 (공식 기록은 첫 판 하나뿐이라 비교 대상 없음)
      res.newBest = false;
      res.official = !!off; res.date = S.dailyDate; res.share = d.done && d.best > 0 ? d : null;
    }
    S.coins = store.addCoins(res.coins);
    res.unlock = wasLocked.filter(function (id) { return unlocked(id); }).map(function (id) { return G.cityById(id).name; });
    var stamped = stampNew();   // (v0.4) 월드 투어 여권: 이 판으로 메달을 처음 딴 도시 → 도장 (결과 화면 · 지도에서 쾅 0.4초)
    if (stamped.length) { res.stamp = stamped[0]; res.stampAt = S.time; S.stampFx = { id: stamped[0], t: -0.5, title: true }; setTimeout(function () { A.stamp(); }, 650); }
    res.stamps = stampCount();
    if (st.first) { store.setOnboarded(); S.onboard = false; res.firstDone = true; }
    S.result = res;
    if (res.coins) setTimeout(function () { A.coin(); }, 450);
  }

  // ───── 입력 ─────
  function driveInput() {
    if (G.debug && G.debug.autoOn) return G.debug.autoDrive(S.st);
    var k = G.input.drive();
    k.touch = false; k.kick = false;
    if (G.input.touch() || S.drag) {
      k.touch = true;
      k.gas = !k.brake;   // 자동 가속 (v0.3: 순간 부스트 창 동안에도 끊지 않음)
      if (S.drag) {
        k.steer = S.dragSteer;
        if (S.drag.brake) { k.brake = true; k.gas = false; }
      }
      // 순간 부스트 (터치): [드리프트]를 뗀 뒤 창 안에 한 번 더 톡 = inp.kick. 그 톡을 누르고 있는 동안은 드리프트 아님 (차체가 휙 돌지 않음)
      var me = S.st && S.st.me, raw = k.drift, tap = raw && !S.prevTDrift;
      if (tap && me && me.kickT > 0) { S.kickHold = true; k.kick = true; }
      if (!raw) S.kickHold = false;
      if (S.kickHold) k.drift = false;
      S.prevTDrift = raw;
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
    else if (id.indexOf('city:') === 0) { var cid = id.slice(5); S.city = cid; if (S.mode === 'lic') S.mode = 'race'; if (!unlocked(cid)) toast(lockText(cid) + ' → 열려요', 2.2); }
    else if (id.indexOf('mode:') === 0) S.mode = id.slice(5);
    else if (id.indexOf('lic:') === 0) { S.lic = +id.slice(4); if (!licOpen(S.lic)) toast('앞 면허를 먼저 통과해요', 1.6); }
    else if (id.indexOf('paint:') === 0) { S.paint = b.data; store.setPaint('kart', b.data); }
    else if (id === 'start') startRace(S.mode, S.mode === 'lic' ? 'lic' : 'free');
    else if (id === 'daily') startRace('ta', 'daily');
    else if (id === 'again') startRace();
    else if (id === 'nextLic') { S.lic = Math.min(C.lic.length, S.lic + 1); startRace('lic'); }
    else if (id === 'share') shareDaily();
    else if (id === 'tutorial') replayTutorial();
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
      var MS = ['race', 'ta', 'drift', 'lic'];
      if (S.mode === 'lic' && (k === 'ArrowRight' || k === 'KeyD' || k === 'ArrowLeft' || k === 'KeyA')) { S.city = list[i].id; S.lic = Math.max(1, Math.min(C.lic.length, S.lic + (k === 'ArrowRight' || k === 'KeyD' ? 1 : -1))); }
      else if (k === 'ArrowRight' || k === 'KeyD') S.city = list[(i + 1) % list.length].id;
      else if (k === 'ArrowLeft' || k === 'KeyA') S.city = list[(i - 1 + list.length) % list.length].id;
      else if (k === 'Digit1') S.mode = 'race'; else if (k === 'Digit2') S.mode = 'ta'; else if (k === 'Digit3') S.mode = 'drift'; else if (k === 'Digit4') S.mode = 'lic';
      else if (k === 'ArrowUp' || k === 'KeyW') S.mode = MS[(MS.indexOf(S.mode) + 3) % 4];
      else if (k === 'ArrowDown' || k === 'KeyS') S.mode = MS[(MS.indexOf(S.mode) + 1) % 4];
      else if (k === 'KeyT') { A.click(); startRace('ta', 'daily'); }
      else if (k === 'Enter' || k === 'Space') { if (S.mode === 'lic' ? licOpen(S.lic) : unlocked(S.city)) { A.click(); startRace(S.mode, S.mode === 'lic' ? 'lic' : 'free'); } else A.bad(); }
      else if (k === 'Escape') G.home.press(goHub);
      return;
    }
    if (S.screen === 'race') {
      if (S.result) {
        if (k === 'Enter' || k === 'KeyR') { A.click(); if (S.result.pass && k === 'Enter' && S.result.lic && S.result.lic.id < C.lic.length) { S.lic++; startRace('lic'); } else startRace(); }   // Space = 부스터라 여기선 안 씀 (결승 직후 연타로 재시작 안 되게)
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
      while (S.acc >= C.dt) { K.step(st, inp, C.dt); S.acc -= C.dt; for (var i = 0; i < st.events.length; i++) evs.push(st.events[i]); inp.reset = false; inp.kick = false; }
      evs.forEach(handleEvent);
      updateFx(dt);
      if (st.over) { S.finishHold += dt; if (S.finishHold > 1.1 && !S.result) finishRecord(); }
      if (S.tipT > 0) S.tipT -= dt;
      if (st.lic && st.phase === 'run' && !st.over && S.licShown !== st.licProg) { if (S.licShown != null && st.licProg > S.licShown) { A.stage(2); pop((st.licProg) + ' / ' + st.lic.need, '#6AF0A0', 30, 0.9, 0.56); } S.licShown = st.licProg; }
    }
    var me = st.me;
    var slip = Math.min(1, Math.abs(me.slip) / 0.6);
    // (v0.4) 차지 단계 → 타이어 소리 반음씩 ↑ (stage) · 모래 미끄러지는 소리 · 옆바람 소리
    A.update({ on: !S.paused && st.phase !== 'count', spd: me.speed, top: me.def.top, gas: S.lastInp && S.lastInp.gas, slip: slip * (me.speed > 8 ? 1 : 0), boost: me.boostT > 0, boostKind: me.boostKind === 'kick' && me.boostLv === 3 ? 'item' : me.boostKind, rain: G.cityById(S.rc).weather === 'rain',
      stage: me.drifting ? me.stage : 0, sand: st.gim === 'sand' && me.inGim ? Math.max(0.35, slip) : 0, wind: st.gim === 'wind' ? Math.max(me.windK, S.windFx) : 0 });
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
      case 'stage':   // 차지 단계 ↑ : 불꽃 색이 바뀌고 짧은 띠링 (2단 988Hz · 3단 1480Hz)
        if (d.n >= 2) { A.stage(d.n); pop(d.n + '단', C.drift.stageCols[d.n - 1], d.n === 3 ? 30 : 24, 0.5, 0.62); }
        if ((st.first || st.lic) && d.n >= 2 && S.tutStageTip < d.n) { S.tutStageTip = d.n; S.tip = d.n === 2 ? '주황 2단! 조금 더 → 분홍 3단 = 큰 부스트' : (G.input.touch() ? '분홍 3단! [드리프트] 떼고 바로 한 번 더 톡!' : '분홍 3단! Shift 떼고 바로 ↑ 톡!'); S.tipT = 2.6; }
        break;
      case 'kickMiss': missPuff(me); break;
      case 'driftStart': if (st.first && st.firstDriftT < 0) { S.tip = G.input.touch() ? '끌어서 각 조절 · 게이지 충전 · 떼면 펴짐' : '← → 로 각 조절 · 게이지가 차요 · Shift 떼면 바로 펴짐'; S.tipT = 3; } break;
      case 'stock':
        S.stockFx = 0.5; A.stock(); pop('부스터 +1', '#8FDCFF', 28, 0.9, 0.54);
        if ((st.tut === 'boost' || (st.lic && st.lic.id === 4)) && !S.tutBoostTip) { S.tutBoostTip = true; S.tip = G.input.touch() ? '부스터 저장! [부스터] 톡 → 쾅' : '부스터 저장! X (또는 Z · Space) → 쾅'; S.tipT = 5; }
        break;
      case 'driftEnd':
        A.bank(d.combo);
        pop('+' + d.pts.toLocaleString('en-US') + (d.mult > 1 ? '  ×' + d.mult : ''), C.drift.sparkCols[d.mult - 1], 30, 1.1, 0.33);
        if (d.grade) { pop(d.grade, U.YEL, 40, 1.0, 0.26); A.grade(); }
        break;
      case 'multUp': S.multFx = 0.12; break;
      case 'chainBreak': S.chainFx = { t: 0.3, mult: d.mult }; A.broke(); break;
      case 'driftFail': pop('쾅! 드리프트 놓침', '#A0A4B0', C.fx.failPx, C.fx.failSec, 0.33); A.fail(); shake(1.5); break;
      case 'boost':
        S.flameT0 = S.time;   // 불꽃 켜는 순간 1.6배 → 200ms 에 돌아옴
        if (d.kick) {   // 순간 부스트 성공 (단계만큼)
          var lv = d.lv || 1, FX = C.fx;
          // (v0.3.1) 공용 손맛: 발동 그 프레임에 흰 번쩍임(단계별 세기) + 단계 음. 히트스톱 없음(레이싱 흐름 유지)
          FEEL.flash(FX.feelFlash[lv - 1]); S.feelA = FX.feelFlashA[lv - 1]; A.tier(lv); S.lastBoost = { at: performance.now(), lv: lv, frame: G.debug ? G.debug.frames : 0 };
          if (lv === 3) {   // 큰 부스트: 흔들림 4px·180ms + FOV 펀치(120ms 넓게 → 600ms 복귀) + 저음 쿵·바람. 히트스톱·슬로 없음
            A.big(); S.kickFx = 0.6; S.boostFlash = Math.max(S.boostFlash, 0.22); shake(FX.bigShakePx, FX.bigShakeMs, FX.bigShakePx); if (S.shake === 'on') S.fovT = 0;
            pop('큰 부스트!!', C.drift.stageCols[2], 40, 0.85, 0.46);
          } else {
            A.kick(); S.kickFx = 0.45; S.boostFlash = Math.max(S.boostFlash, lv === 2 ? 0.16 : 0.1); shake(lv === 2 ? 1 : 0.6);
            pop(lv === 2 ? '부스트!' : '순간 부스트', lv === 2 ? C.drift.stageCols[1] : '#8FDCFF', lv === 2 ? 32 : 26, 0.7, 0.48);
          }
          if (st.first && st.tut === 'done' && !S.tutDone) { S.tutDone = true; S.tip = '완벽해요! 길게 미끄러질수록 부스트가 커져요'; S.tipT = 3.5; store.setOnboarded(); S.onboard = false; }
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
      // ───── (v0.4) 도시 기믹: 보이고 들리게 ─────
      case 'gimCue':   // 구간 0.7초 전: 소리 먼저 (바람 휘잉 · 모래 사락 · 헤어핀 딩)
        if (d.kind === 'wind') { A.gust(); S.windFx = 1; pop('🌬 바람 소리 → 곧 옆으로 밀려요!', '#6BE3FF', st.gimN < 2 ? 22 : 18, 1.2, 0.5); }
        else if (d.kind === 'sand') { A.sandIn(); pop('모래 구간 곧!', C.gim.sand.col, 20, 0.9, 0.5); }
        else if (d.kind === 'hairpin') { A.hpBeep(); pop('헤어핀 구간 곧!', C.gim.hairpin.cueCol, 20, 0.9, 0.5); }
        break;
      case 'gimEnter':
        S.gimFx = 1.2;
        if (d.kind === 'hairpin') pop(d.n <= 2 ? '헤어핀 구간! 드리프트 점수 ×2' : '헤어핀 ×2!', C.gim.hairpin.cueCol, d.n <= 2 ? 28 : 24, 1.3, 0.56);
        else if (d.kind === 'wind') pop(d.n <= 2 ? '옆바람! 바람 반대쪽으로 꺾어요' : '옆바람!', '#6BE3FF', d.n <= 2 ? 26 : 24, 1.3, 0.56);
        else if (d.kind === 'sand') { A.sandIn(); pop(d.n <= 2 ? '모래! 미끄러워요 · 차지 ×1.5' : '모래 ×1.5', C.gim.sand.col, d.n <= 2 ? 26 : 24, 1.3, 0.56); }
        break;
      case 'hpCue': S.hpFx = { t: C.gim.hairpin.cueSec, sign: d.sign }; A.hpBeep(); break;   // 헤어핀 코너 0.5초 전: 노란 화살표 깜빡임 + 딩딩
    }
    if (e.type === 'driftEnd' && d.gx > 1) pop('헤어핀 ×' + d.gx + '!', C.gim.hairpin.cueCol, 24, 0.9, 0.4);
  }
  /** 2·3단 순간 부스트를 놓침 → 뒤에 회색 연기 0.2초 (벌 없음) */
  function missPuff(o) {
    var ca = Math.cos(o.a), sa = Math.sin(o.a), sm = S.fx.smoke, life = C.kick.missSec;
    for (var q = 0; q < 6 && sm.length < 100; q++) sm.push({ x: o.x - ca * 1.6 + (Math.random() - 0.5) * 1.4, y: o.y - sa * 1.6 + (Math.random() - 0.5) * 1.4, z: 0.5, vx: -ca * 2 + (Math.random() - 0.5) * 3, vy: -sa * 2 + (Math.random() - 0.5) * 3, vz: 1.2, r: 0.5, grow: 3, life: life, max: life, grey: true });
  }
  function replayTutorial() {
    store.clearOnboarded(); S.onboard = true;
    if (S.screen === 'race' && S.kind === 'free') { S.paused = false; startRace(); }
    else toast('다음 판에 튜토리얼이 나와요 (1바퀴 연습)', 2);
  }
  function shareDaily() {
    var r = S.result && S.result.share;
    if (!r) { toast('공유는 오늘 공식 첫 판을 끝낸 뒤에', 1.6); return; }
    G.share.copy(G.share.text(r, S.result.date, stampCount()), function (how) { if (G.debug) G.debug.lastShare = how; toast(how === 'copied' ? '복사됨! 카톡에 붙여 넣어요' : '복사가 막혔어요', 1.8); });
  }
  // ───── 효과 (연기·불꽃·스키드) ─────
  function sparks(x, y, n, col) {
    var sp = S.fx.sparks;
    for (var i = 0; i < n && sp.length < 160; i++) { var a = Math.random() * 6.283, v = 4 + Math.random() * 9; sp.push({ x: x, y: y, z: 0.4 + Math.random() * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 4, life: 0.3 + Math.random() * 0.35, col: col }); }
  }
  /** 바퀴 효과. stage = 차지 단계(0~3, 내 차만) → 뒷바퀴 불꽃 3~5개가 단계색. skidK = 자국 종류(0 회색 · 1 가장자리 도시색) */
  function wheelFx(o, id, slipK, drifting, stage, skidK) {
    var ca = Math.cos(o.a), sa = Math.sin(o.a), back = -1.35, pos = [];
    for (var s = -1; s <= 1; s += 2) pos.push([o.x + ca * back - sa * 0.8 * s, o.y + sa * back + ca * 0.8 * s]);
    S.lastWheel = S.lastWheel || {};
    var lw = S.lastWheel[id];
    if (slipK > 0.2) {
      if (lw) for (var k = 0; k < 2; k++) { var dx = pos[k][0] - lw[k][0], dy = pos[k][1] - lw[k][1]; if (dx * dx + dy * dy > 0.5 && dx * dx + dy * dy < 16) R.addSkid(lw[k][0], lw[k][1], pos[k][0], pos[k][1], Math.atan2(dy, dx), o.idx || 0, skidK || 0); }
      var sm = S.fx.smoke;
      if (sm.length < 90 && Math.random() < 0.24 * slipK + 0.04) for (var q = 0; q < 2; q++) sm.push({ x: pos[q][0], y: pos[q][1], z: 0.35, vx: (Math.random() - 0.5) * 2 - ca * 1.5, vy: (Math.random() - 0.5) * 2 - sa * 1.5, vz: 0.6 + Math.random() * 0.6, r: 0.4, grow: 1.5 + slipK * 0.9, life: 0.7 + Math.random() * 0.4, max: 1.1 });
      if (drifting && stage > 0 && S.fx.sparks.length < 140) {   // 단계 불꽃: 늘 3~5개 (1단 3 · 2단 4 · 3단 5)
        var alive = 0; for (var si = 0; si < S.fx.sparks.length; si++) if (S.fx.sparks[si].stg) alive++;
        var want = 2 + stage, scol = C.drift.stageCols[stage - 1];
        for (var sn = alive; sn < want; sn++) { var p = pos[(Math.random() * 2) | 0]; S.fx.sparks.push({ stg: true, x: p[0], y: p[1], z: 0.15, vx: -ca * 6 + (Math.random() - 0.5) * 4, vy: -sa * 6 + (Math.random() - 0.5) * 4, vz: 1.5 + Math.random() * 2, life: 0.22 + Math.random() * 0.2, col: scol }); }
      }
      S.lastWheel[id] = pos;
    } else S.lastWheel[id] = slipK > 0.05 ? pos : null;
  }
  function updateFx(dt) {
    var st = S.st, me = st.me;
    var sl = Math.abs(me.slip) / 0.35, braking = S.lastInp && S.lastInp.brake && me.speed > 12;
    wheelFx(me, 'me', me.speed > 8 ? Math.min(1, Math.max(sl - 0.25, braking ? 0.5 : 0)) : 0, me.drifting, me.drifting ? me.stage : 0, me.drifting && me.driftT >= C.drift.skidCitySec ? 1 : 0);
    st.ais.forEach(function (a) { a.idx = st.T.at(a.s).i; wheelFx(a, 'ai' + a.id, a.drift ? Math.min(1, Math.abs(a.slip) * 2.2) : 0, false, 0, 0); });
    var sm = S.fx.smoke;
    for (var i = sm.length - 1; i >= 0; i--) { var p = sm[i]; p.life -= dt; if (p.life <= 0) { sm.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.grow * dt; p.vx *= 0.96; p.vy *= 0.96; }
    var sp = S.fx.sparks;
    for (var j = sp.length - 1; j >= 0; j--) { var q = sp[j]; q.life -= dt; if (q.life <= 0) { sp.splice(j, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 14 * dt; if (q.z < 0.05) { q.z = 0.05; q.vz *= -0.3; } }
    for (var k = S.pops.length - 1; k >= 0; k--) { S.pops[k].t += dt; if (S.pops[k].t > S.pops[k].life) S.pops.splice(k, 1); }
    if (S.chainFx) { S.chainFx.t -= dt; if (S.chainFx.t <= 0) S.chainFx = null; }
    if (S.multFx > 0) S.multFx -= dt;
    if (S.boostFlash > 0) S.boostFlash -= dt;
    FEEL.step(dt);   // (v0.3.1) 번쩍임 줄이기 (히트스톱 없음: 돌려받는 dt 는 안 씀)
    if (S.stockFx > 0) S.stockFx -= dt;
    if (S.kickFx > 0) S.kickFx -= dt;
    if (S.fovT != null) { S.fovT += dt; if (S.fovT > C.fx.bigFovIn + C.fx.bigFovOut) S.fovT = null; }
    if (S.shakeT > 0) S.shakeT -= dt; else S.shakeA = 0;
    if (S.hpFx) { S.hpFx.t -= dt; if (S.hpFx.t <= 0) S.hpFx = null; }
    if (S.gimFx > 0) S.gimFx -= dt;
    S.windFx = st.gim === 'wind' ? Math.max(me.windK, S.windFx - dt * 0.8) : 0;
    // (v0.4) 드리프트 꼬리 빛줄: 드리프트 중(도시색) · 3단 큰 부스트 중(어디서나 보라). 뒤범퍼에서 trailSec 동안 사라짐
    var tr = S.fx.trail || (S.fx.trail = []), bigOn = me.boostT > 0 && me.boostKind === 'kick' && me.boostLv === 3;
    for (var ti = tr.length - 1; ti >= 0; ti--) { tr[ti].life -= dt; if (tr[ti].life <= 0) tr.splice(ti, 1); }
    if ((me.drifting && me.speed > 8) || bigOn) { tr.push({ x: me.x - Math.cos(me.a) * 1.5, y: me.y - Math.sin(me.a) * 1.5, life: C.fx.trailSec, big: bigOn, stg: me.stage }); if (tr.length > 80) tr.shift(); }
    else if (tr.length && !tr[tr.length - 1].br) tr.push({ br: true, life: C.fx.trailSec });   // 끊김 표시
    // 모래 먼지 (바퀴 뒤)
    if (st.gim === 'sand' && me.inGim && me.speed > 10 && S.fx.smoke.length < 100 && Math.random() < 0.5) S.fx.smoke.push({ x: me.x - Math.cos(me.a) * 1.6 + (Math.random() - 0.5) * 1.6, y: me.y - Math.sin(me.a) * 1.6 + (Math.random() - 0.5) * 1.6, z: 0.3, vx: -Math.cos(me.a) * 3 + (Math.random() - 0.5) * 3, vy: -Math.sin(me.a) * 3 + (Math.random() - 0.5) * 3, vz: 0.8, r: 0.5, grow: 2.2, life: 0.6, max: 0.6, sand: true });
  }

  // ───── 3D 장면 ─────
  function camFollow(me, dt, W, H) {
    var CAM = C.cam;
    var travel = me.speed > 3 ? Math.atan2(me.vy, me.vx) : me.a;
    var target = me.a + G.track.angDiff(travel, me.a) * 0.6;
    if (!S.camInit) { S.camYaw = target; S.camInit = true; }
    S.camYaw += G.track.angDiff(target, S.camYaw) * Math.min(1, dt * CAM.yawFollow);
    // 부스터: 카메라가 뒤로 빠지고 시야가 넓어짐 + 잔떨림 (순간 부스트 1·2단은 그 절반쯤, 3단 큰 부스트는 아래 FOV 펀치로)
    var bw = me.boostKind === 'kick' ? (me.boostLv === 3 ? 0.35 : CAM.kickFov / CAM.boostFov * (me.boostLv === 2 ? 1 : 0.6)) : 1;
    var boostK = me.boostT > 0 ? Math.min(1, me.boostT / 0.3) * bw : 0;
    S.boostK = (S.boostK || 0) + (boostK - (S.boostK || 0)) * Math.min(1, dt * (boostK > S.boostK ? 9 : 4));
    var spdK = Math.min(1, me.speed / me.def.top);
    var back = CAM.back + S.boostK * CAM.boostBack, lookX = me.x + Math.cos(S.camYaw) * CAM.look, lookY = me.y + Math.sin(S.camYaw) * CAM.look;
    var cx = lookX - Math.cos(S.camYaw) * (back + CAM.look), cy = lookY - Math.sin(S.camYaw) * (back + CAM.look);
    var baseF = Math.min(H, W * 1.15) * CAM.fovK;
    // 큰 부스트 FOV 펀치: 120ms 에 +13% 넓게 → 600ms 에 복귀 (흔들림 끔 · 움직임 줄이기면 없음 — fovT 가 안 켜짐)
    var FX = C.fx, punch = 0;
    if (S.fovT != null) punch = S.fovT < FX.bigFovIn ? S.fovT / FX.bigFovIn : Math.max(0, 1 - (S.fovT - FX.bigFovIn) / FX.bigFovOut);
    var F = baseF * (1 - CAM.speedFov * spdK - CAM.boostFov * S.boostK) / (1 + FX.bigFov * punch);
    var sx = 0, sy = 0;
    if (S.shakeT > 0 && S.shake === 'on') { var k = S.shakeT / (S.shakeMs / 1000); sx = Math.sin(S.time * 90) * S.shakeA * k; sy = Math.cos(S.time * 77) * S.shakeA * k; }
    if (S.shake === 'on' && S.boostK > 0.05) { sx += Math.sin(S.time * 63) * 1.1 * S.boostK; sy += Math.cos(S.time * 71) * 0.9 * S.boostK; }   // 부스터 잔떨림 (약하게 · 흔들림 끔이면 없음)
    var SM = C.shakePx; sx = Math.max(-SM, Math.min(SM, sx)); sy = Math.max(-SM, Math.min(SM, sy)); S.lastShake = Math.max(Math.abs(sx), Math.abs(sy));   // (v0.3.1) 흔들림 합계 ≤2px
    if (S.closeup) { var cb = 4.6; R.setCam(me.x - Math.cos(S.camYaw) * cb, me.y - Math.sin(S.camYaw) * cb, 3.0, S.camYaw, 24, baseF, W / 2, H * 0.42); return; }   // 확인용 가까운 카메라 (debug)
    R.setCam(cx, cy, CAM.height, S.camYaw, CAM.pitchDeg, F, W / 2 + sx, H * 0.56 + sy);
  }
  function drawWorld(dt) {
    var st = S.st, me = st.me, sz = R.size(), city = G.cityById(S.rc), fcol = C.fx.cityCol[S.rc] || '#FFC36B';
    camFollow(me, dt, sz.w, sz.h);
    var cars = [];
    st.ais.forEach(function (a) { cars.push({ x: a.x, y: a.y, a: a.a, paint: a.paint, shape: a.shape, brake: false, boost: a.boostT > 0 ? 1 : 0, boostK: 0.75, fcol: fcol }); });
    if (S.ghost && st.phase === 'run' && !st.over) { var g = K.ghostAt(S.ghost.f, st.t); if (g) cars.push({ x: g.x, y: g.y, a: g.a, paint: '#CFE4FF', shape: 'kart', ghost: true }); }
    var inp = S.lastInp || {};
    var bK = me.boostKind === 'kick' ? [0.55, 0.78, 1.2][Math.max(1, me.boostLv) - 1] : 1;   // 불꽃 크기: 1단 작게 · 3단 크게
    cars.push({ x: me.x, y: me.y, a: me.a, paint: S.paint, shape: 'kart', brake: inp.brake || me.drifting, boost: me.boostT > 0 ? 1 : 0, boostK: bK, ign: S.time - S.flameT0, fcol: fcol, driver: true, spd: me.speed, steer: me.steer });
    var wthr = city.weather, big = me.boostT > 0 && me.boostKind === 'kick' && me.boostLv === 3;
    var env = { t: S.time, night: wthr === 'night' || wthr === 'rain' || wthr === 'dusk', rain: wthr === 'rain', dusk: wthr === 'dusk', steer: me.steer, big3: big };
    R.world3d({ cars: cars, fx: S.fx, env: env, me: me, gim: st.gim });
    drawTrail(fcol);
    if (st.gim === 'wind' && S.windFx > 0.02) drawWind(S.windFx, city.wind || [0, -1]);
    R.overlay(env, me.speed, S.boostK || 0);
    if (S.boostFlash > 0) { c.fillStyle = 'rgba(150,220,255,' + (S.boostFlash * 0.6) + ')'; c.fillRect(0, 0, sz.w, sz.h); }
    var fa = FEEL.flashAlpha(S.feelA || 0.3); if (fa > 0) { c.fillStyle = 'rgba(255,255,255,' + fa.toFixed(3) + ')'; c.fillRect(0, 0, sz.w, sz.h); }   // (v0.3.1) 부스트 발동 흰 번쩍임
  }

  /** (v0.4) 드리프트 꼬리: 뒤범퍼 자취를 도시색 빛줄로 (3단 큰 부스트 중 = 보라 big3, 어느 도시든) */
  function drawTrail(fcol) {
    var tr = S.fx.trail; if (!tr || tr.length < 2) return;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.globalCompositeOperation = 'lighter';
    var prev = null;
    for (var i = 0; i < tr.length; i++) {
      var p = tr[i]; if (p.br) { prev = null; continue; }
      var q = R.proj(p.x, p.y, 0.35);
      if (q && prev) {
        var k = p.life / C.fx.trailSec, w = Math.max(1.5, 0.55 * R.cam.F / q[2]);
        c.strokeStyle = R.rgba(p.big ? C.fx.big3 : fcol, (0.75 * k).toFixed(3)); c.lineWidth = w * (0.4 + 0.6 * k);
        c.beginPath(); c.moveTo(prev[0], prev[1]); c.lineTo(q[0], q[1]); c.stroke();
      }
      prev = q;
    }
    c.restore();
  }
  /** (v0.4) 제주 옆바람 줄무늬: 바람 방향(화면에 비친 좌우)으로 흐르는 흰 줄 — 세기 = 밀림 정도 */
  var windR = null;
  function drawWind(k, wd) {
    var sz = R.size(), W = sz.w, H = sz.h, yaw = S.camYaw, side = wd[0] * -Math.sin(yaw) + wd[1] * Math.cos(yaw);   // 화면 오른쪽(+) 으로 미는 정도
    var dir = side >= 0 ? 1 : -1;
    if (!windR) { windR = []; var Rn = G.track.rng(31); for (var i = 0; i < 26; i++) windR.push([Rn(), Rn(), 0.6 + Rn() * 0.8]); }
    c.save(); c.lineCap = 'round';
    for (var j = 0; j < windR.length; j++) {
      var d = windR[j], len = 40 + 70 * d[2], x = ((d[0] * (W + 200) + dir * S.time * 520 * d[2]) % (W + 200) + (W + 200)) % (W + 200) - 100, y = H * (0.12 + d[1] * 0.62);
      c.strokeStyle = 'rgba(235,250,255,' + (0.5 * k * (0.5 + 0.5 * d[2])).toFixed(3) + ')'; c.lineWidth = 2 + d[2] * 1.5;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dir * len * 0.5, y - 5, x + dir * len, y + 2); c.stroke();
    }
    U.textOut(dir > 0 ? '🌬 ➜' : '⬅ 🌬', W / 2 + dir * Math.min(W * 0.3, 140), H * 0.34, 28, '#CFF6FF', 'center', 900, 4);
    c.restore();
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
    if (st.mode === 'lic') {   // 면허: 이름 + 진행 N/목표
      U.textOut('면허 ' + '①②③④⑤'.charAt(st.lic.id - 1) + ' ' + st.lic.name, pad + 4, top + 18, small ? 14 : 16, U.CREAM, 'left', 900);
      U.textOut(Math.min(st.licProg, st.lic.need) + ' / ' + st.lic.need, pad + 4, top + 48, small ? 28 : 32, '#6AF0A0', 'left', 900);
    } else if (st.mode !== 'drift') U.textOut('바퀴 ' + Math.min(st.laps, me.lap + 1) + '/' + st.laps, pad + 4, top + (st.mode === 'race' ? 66 : 20), small ? 16 : 19, U.CREAM, 'left', 900);
    else U.textOut('드리프트 점수', pad + 4, top + 18, 15, U.CREAM, 'left', 800);
    if (st.mode === 'drift') U.textOut(st.score.toLocaleString('en-US'), pad + 4, top + 46, small ? 30 : 36, U.YEL, 'left', 900);
    // 오른쪽 위: 시간 + 일시정지
    U.button('pause', W - pad - 44, top, 44, 44, 'Ⅱ', { size: 18, r: 12 });
    var tShow = st.phase === 'count' ? 0 : st.over ? st.finishT : st.t;
    if (st.mode === 'drift' || st.mode === 'lic') { var left = Math.max(0, (st.mode === 'lic' ? st.lic.limit : C.driftSec) - tShow); U.textOut(left.toFixed(1), W - pad - 56, top + 22, small ? 26 : 32, left < 10 ? '#FF7A5A' : U.CREAM, 'right', 900); }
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
    U.minimap(st.T, pad, top + (st.mode === 'race' ? 84 : st.mode === 'drift' || st.mode === 'lic' ? 66 : 36), mm, mcars, me);
    // 아래: 속도계 + 드리프트 게이지 + 저장된 부스터 (최대 2)
    var btnW = touch ? TC.btn + 20 : 0;
    var gw = Math.min(280, W * 0.5, W - btnW * 2 - 8), gx = W / 2 - gw / 2, gy = H - (touch ? 30 : 34);
    var r0 = small ? 34 : 42;
    U.speedo(W / 2, gy - 34 - r0 * 0.6, r0, me.speed * 3.6, me.def.top * 3.6 * 1.1, me.boostT > 0);
    U.gauge(gx, gy, gw, 14, me.gauge, me.stock, C.boost.stockMax, S.time, me.stock > 0 ? (touch ? '부스터 ×' + me.stock + ' — [부스터] 톡' : '부스터 ×' + me.stock + ' — X · Z · Space') : '부스터 게이지 (큰 부스트로 참)', S.stockFx);
    if (S.kickFx > 0) { c.save(); c.globalAlpha = Math.min(1, S.kickFx * 3); U.textOut('⚡', W / 2 + r0 + 14, gy - 34 - r0 * 0.6, 26, '#FFB23F', 'center', 900); c.restore(); }
    // 키 안내 (PC: 왼쪽 아래, 첫 10초는 또렷하게)
    if (!touch && !small) {
      var ka = st.phase === 'count' || st.t < 10 ? 0.95 : 0.5, kx = pad + 2, ky = H - 64;
      c.save(); c.globalAlpha = ka;
      ky = H - 82;
      U.panel(kx - 2, ky - 18, 262, 86, 'rgba(10,12,20,0.55)', 10);
      U.text('← → 조향 · ↑ 가속 · ↓ 브레이크', kx + 8, ky - 2, 12, U.CREAM, 'left', 800);
      U.text('Shift 드리프트 · X / Z / Space 부스터', kx + 8, ky + 16, 12, U.YEL, 'left', 900);
      U.text('드리프트 뗀 순간 ↑ 다시 톡 = 순간 부스트', kx + 8, ky + 34, 12, '#FFB23F', 'left', 800);
      U.text('길게 미끄러질수록 1단 → 2단 → 3단(큰 부스트)', kx + 8, ky + 52, 12, C.drift.stageCols[2], 'left', 800);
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
        var stc = me.drifting && me.stage > 0 ? C.drift.stageCols[me.stage - 1] : null;
        U.textOut(Math.round(me.pts).toLocaleString('en-US'), W / 2, dy, small ? 30 : 36, stc || U.CREAM, 'center', 900);
        if (mult > 1 || me.combo > 0) { c.save(); c.translate(W / 2, dy + 36); c.scale(sc, sc); U.textOut('×' + mult, 0, 0, 30, colr, 'center', 900); c.restore(); }
        // 각도 막대
        var ang = Math.min(1, Math.abs(me.slip) / (C.phys.maxSlipDeg * Math.PI / 180)), bw = 120;   // 차체 각 (좌우 입력으로 조절)
        U.rr(W / 2 - bw / 2, dy + 56, bw, 6, 3); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
        U.rr(W / 2 - bw / 2, dy + 56, bw * ang, 6, 3); c.fillStyle = stc || colr; c.fill();
        // 차지 단계 점 3개 (1단 파랑 · 2단 주황 · 3단 분홍) + 다음 단계까지 채움
        if (me.drifting) for (var si = 0; si < 3; si++) {
          var px = W / 2 - 24 + si * 24, py = dy + 76, on = me.stage > si, sc0 = C.drift.stageSec;
          c.beginPath(); c.arc(px, py, 7, 0, 6.283); c.fillStyle = on ? C.drift.stageCols[si] : 'rgba(0,0,0,0.45)'; c.fill();
          if (!on && me.stage === si) { var f0 = si ? sc0[si - 1] : 0, fk = Math.max(0, Math.min(1, (me.charge - f0) / (sc0[si] - f0))); c.beginPath(); c.moveTo(px, py); c.arc(px, py, 7, -Math.PI / 2, -Math.PI / 2 + fk * 6.283); c.closePath(); c.fillStyle = C.drift.stageCols[si]; c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1; }
          c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,246,229,0.6)'; c.beginPath(); c.arc(px, py, 7, 0, 6.283); c.stroke();
        }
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
    // (v0.4) 부산 헤어핀: 코너 0.5초 전 노란 화살표 #FFC83D 깜빡임 (8번 깜빡 = 0.5초)
    if (S.hpFx && st.phase === 'run') {
      var on = Math.floor(S.hpFx.t / (C.gim.hairpin.cueSec / 8)) % 2 === 0;
      if (on) { var hx = W / 2 + S.hpFx.sign * Math.min(W * 0.28, 150), hcol = C.gim.hairpin.cueCol; U.textOut(S.hpFx.sign > 0 ? '↱' : '↰', hx, H * 0.42, 72, hcol, 'center', 900, 7); U.textOut('헤어핀!', hx, H * 0.42 + 48, 18, hcol, 'center', 900, 4); }
    }
    if (st.gim && me.inGim && st.phase === 'run') {   // 구간 안: 가운데 위 작은 표
      var gl = st.gim === 'hairpin' ? '헤어핀 구간 · 드리프트 ×2' : st.gim === 'wind' ? '🌬 옆바람 구간' : '모래 구간 · 차지 ×1.5', gc = st.gim === 'hairpin' ? C.gim.hairpin.cueCol : st.gim === 'wind' ? '#6BE3FF' : C.gim.sand.col;
      var gw2 = U.width(gl, 13, 900) + 20, gx2 = small ? W - pad - gw2 : W / 2 - gw2 / 2, gy2 = small ? top + 80 : top + 2;   // 좁은 화면: 오른쪽 시간 아래 (드리프트 숫자·시간과 안 겹침)
      U.panel(gx2, gy2, gw2, 26, 'rgba(16,21,28,0.7)', 10); U.text(gl, gx2 + gw2 / 2, gy2 + 14, 13, gc, 'center', 900);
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
      var kickOn = me.kickT > 0, kc = kickOn ? C.drift.stageCols[Math.max(1, me.kickLv) - 1] : null, dc = me.drifting && me.stage > 0 ? C.drift.stageCols[me.stage - 1] : '#FF9800';
      U.button('drift', bx, byy, bs, bs, '드리프트', { hold: true, r: bs / 2, size: 15, fill: kickOn ? kc : me.drifting ? dc : 'rgba(255,246,229,0.82)', holdFill: dc, sub: kickOn ? '한 번 더 톡!' : me.drifting && me.stage ? me.stage + '단' : '꾹' });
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
    var pw = Math.min(320, W - 32), ph = 426, x = W / 2 - pw / 2, y = Math.max(16, H / 2 - ph / 2);
    U.panel(x, y, pw, ph);
    U.text('일시정지', W / 2, y + 32, 24, U.CREAM, 'center', 900);
    var bx = x + 20, bw = pw - 40, by = y + 60;
    U.button('resume', bx, by, bw, 52, '계속 (Esc)', { size: 18, fill: U.YEL }); by += 62;
    U.button('restart', bx, by, bw, 46, '처음부터 (R)', { size: 16 }); by += 56;
    U.button('shake', bx, by, bw / 2 - 5, 44, '흔들림 ' + (S.shake === 'on' ? '약하게' : '끔'), { size: 14 });
    U.button('mute', bx + bw / 2 + 5, by, bw / 2 - 5, 44, '소리 ' + (A.isMuted() ? '끔' : '켬'), { size: 14 }); by += 54;
    U.button('tutorial', bx, by, bw, 44, '📖 튜토리얼 다시 보기', { size: 15 }); by += 54;
    U.button('menu', bx, by, bw, 46, S.kind === 'lic' ? '면허 고르기' : '도시 고르기', { size: 16 }); by += 56;
    U.button('hubFromPause', bx, by, bw, 46, '🏠 게임랜드로', { size: 16, fill: '#E8E2D0' });
  }
  function circ(n) { return '①②③④⑤'.charAt(n - 1); }
  function starStr(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
  /** 폭에 맞춰 글자 크기 줄이기 (375px 잘림 없음) */
  function fitText(s, x, y, size, maxW, col, align, weight) { var f = size; while (f > 10 && U.width(s, f, weight || 800) > maxW) f--; U.text(s, x, y, f, col, align || 'center', weight || 800); }
  function drawResult() {
    var st = S.st, res = S.result, sz = R.size(), W = sz.w, H = sz.h, city = G.cityById(S.rc), lic = res.lic;
    c.fillStyle = 'rgba(6,8,14,0.55)'; c.fillRect(0, 0, W, H);
    var pw = Math.min(420, W - 24), ph = Math.min(H - 76, 520), x = W / 2 - pw / 2, y = Math.max(64, H / 2 - ph / 2 + 20), iw = pw - 28;
    G.home.draw(c, 12, 12, '게임랜드', 112); S.buttons.push({ id: 'home', x: 12, y: 12, w: 112, h: 44 });
    U.panel(x, y, pw, ph);
    var cy = y + 30;
    var modeName = res.mode === 'race' ? '도시 레이스' : res.mode === 'ta' ? '타임 어택' : '드리프트 챌린지';
    var head = lic ? '🪪 버기 면허 ' + circ(lic.id) + ' · ' + lic.name : city.name + ' · ' + modeName + (res.kind === 'daily' ? (res.official ? ' · ☀ 오늘의 도시 (공식)' : ' · ☀ 오늘의 도시 연습') : res.practice ? ' · 연습 판' : '');
    fitText(head, W / 2, cy, 16, iw, 'rgba(255,246,229,0.85)', 'center', 800); cy += 46;
    if (lic) {
      U.textOut(res.pass ? '통과!' : res.fail === 'wall' ? '벽에 닿았어요' : '시간 끝', W / 2, cy, 46, res.pass ? '#6AF0A0' : U.CREAM, 'center', 900); cy += 44;
      U.textOut(starStr(res.stars), W / 2, cy, 34, U.YEL, 'center', 900); cy += 34;
      var info = res.pass ? '⏱ ' + res.time.toFixed(1) + '초' + (res.newBest ? '  ·  ⭐ 새 기록!' : '') : lic.goal;
      fitText(info, W / 2, cy, 17, iw, U.CREAM, 'center', 900); cy += 26;
      if (res.pass && res.stars < 3) { U.text('★' + (res.stars + 1) + ' 은 ' + lic.stars[res.stars].toFixed(1) + '초 안', W / 2, cy, 15, '#6AF0A0', 'center', 900); cy += 24; }
      else if (!res.pass) { U.text(lic.limit + '초 안에 · 다시 하면 바로 시작', W / 2, cy, 14, '#6AF0A0', 'center', 800); cy += 24; }
    } else {
      var md = res.medal;
      if (res.mode === 'race') U.textOut(res.place + '등', W / 2, cy, 58, res.place === 1 ? U.YEL : U.CREAM, 'center', 900);
      else if (res.mode === 'ta') U.textOut(fmt(res.time), W / 2, cy, 52, U.YEL, 'center', 900);
      else U.textOut(res.score.toLocaleString('en-US'), W / 2, cy, 52, U.YEL, 'center', 900);
      cy += 44;
      var mline = res.practice ? '연습 판 (1바퀴) — 메달·기록은 2바퀴 판부터' : (md ? U.medalIcon(md) + ' ' + (md === 'gold' ? '금메달' : md === 'silver' ? '은메달' : '동메달') : '메달 없음') + (res.newBest ? '  ·  ⭐ 새 기록!' : '');
      fitText(mline, W / 2, cy, 18, iw, md ? U.medalCol(md) : 'rgba(255,246,229,0.75)', 'center', 900); cy += 28;
      var goal = null;
      if (res.practice) goal = null;
      else if (res.mode === 'ta' && md !== 'gold') goal = '금메달까지 ' + res.toGold.toFixed(1) + '초';
      else if (res.mode === 'drift' && md !== 'gold') goal = '금메달까지 ' + Math.max(0, res.toGold).toLocaleString('en-US') + '점';
      else if (res.mode === 'race' && res.place > 1) goal = '1등까지 ' + res.gapToWin.toFixed(1) + '초';
      if (goal) { U.text(goal, W / 2, cy, 16, '#6AF0A0', 'center', 900); cy += 26; }
    }
    // v0.3 크게: 가장 긴 드리프트 · 큰 부스트
    var hx = pw / 4;
    U.text('가장 긴 드리프트', W / 2 - hx, cy, 12, 'rgba(255,246,229,0.7)', 'center', 800);
    U.text('큰 부스트', W / 2 + hx, cy, 12, 'rgba(255,246,229,0.7)', 'center', 800); cy += 26;
    U.textOut(res.longest.toFixed(1) + '초', W / 2 - hx, cy, 28, C.drift.stageCols[res.longest >= C.drift.stageSec[2] ? 2 : res.longest >= C.drift.stageSec[1] ? 1 : 0], 'center', 900);
    U.textOut(res.big + '번', W / 2 + hx, cy, 28, res.big ? C.drift.stageCols[2] : U.CREAM, 'center', 900); cy += 30;
    if (!lic) {
      var line2 = (res.mode !== 'drift' ? '⏱ ' + fmt(res.time) + '   ' : '') + '🌀 최고 ×' + res.mult + '   드리프트 ' + res.score.toLocaleString('en-US');
      fitText(line2, W / 2, cy, 14, iw, U.CREAM, 'center', 700); cy += 22;
      if (res.laps.length > 1) { fitText(res.laps.map(function (l, i) { return (i + 1) + '바퀴 ' + fmt(l); }).join('  ·  '), W / 2, cy, 13, iw, 'rgba(255,246,229,0.7)', 'center', 700); cy += 20; }
    }
    U.text('🪙 +' + res.coins + '  (모은 코인 ' + S.coins + ')', W / 2, cy, 15, U.YEL, 'center', 900); cy += 22;
    if (res.ghostSaved) { U.text('👻 내 최고 기록 고스트를 저장했어요', W / 2, cy, 13, '#CFE4FF', 'center', 700); cy += 20; }
    if (res.unlock && res.unlock.length) { U.text('🔓 ' + res.unlock.join('·') + ' 열림!', W / 2, cy, 16, '#6AF0A0', 'center', 900); cy += 22; }
    if (res.stamp) {   // (v0.4) 여권 도장 쾅 (결과 화면 0.6초 뒤 0.4초)
      var sk2 = Math.max(-1, (S.time - res.stampAt - 0.6) / 0.4);
      U.stampMark(W / 2 - U.width('여권 도장 쾅! ' + G.cityById(res.stamp).name + ' (' + res.stamps + '/' + G.CITIES.length + ')', 15, 900) / 2 - 14, cy, 10, sk2 >= 1 ? null : sk2 < 0 ? -1 : sk2);
      if (sk2 >= 0) U.text('여권 도장 쾅! ' + G.cityById(res.stamp).name + ' (' + res.stamps + '/' + G.CITIES.length + ')', W / 2, cy, 15, '#FF9AA2', 'center', 900);
      cy += 22;
    }
    if (res.firstDone) { U.text('다음 판부터 2바퀴 · 메달·기록이 남아요', W / 2, cy, 13, 'rgba(255,246,229,0.75)', 'center', 700); cy += 20; }
    if (res.kind === 'daily') { fitText(res.official ? '오늘 공식 기록을 남겼어요 · 다음 판부터 연습' : '공식 기록은 오늘 첫 판 (' + (res.share ? fmt(res.share.best) : '완주 못 함') + ')', W / 2, cy, 13, iw, '#FFB547', 'center', 800); cy += 20; }
    var by = y + ph - 132, bw2 = (pw - 50) / 2;
    if (lic) {
      var next = res.pass && lic.id < C.lic.length;
      U.button(next ? 'nextLic' : 'again', x + 20, by, pw - 40, 66, next ? '다음 면허 ' + circ(lic.id + 1) + ' ▶' : '다시 도전', { size: 24, fill: U.YEL, sub: 'Enter', glow: 'rgba(255,210,63,0.6)' });
      if (next) { U.button('menu', x + 20, by + 76, bw2, 42, '면허 고르기', { size: 14 }); U.button('again', x + 30 + bw2, by + 76, bw2, 42, '다시 (R)', { size: 14 }); }
      else U.button('menu', x + 20, by + 76, pw - 40, 42, '면허 고르기 (Esc)', { size: 15 });
    } else {
      U.button('again', x + 20, by, pw - 40, 66, '한 판 더', { size: 26, fill: U.YEL, sub: 'Enter · R', glow: 'rgba(255,210,63,0.6)' });
      if (res.kind === 'daily' && res.share) { U.button('menu', x + 20, by + 76, bw2, 42, '도시 고르기', { size: 14 }); U.button('share', x + 30 + bw2, by + 76, bw2, 42, '📋 공유 글 복사', { size: 14, fill: '#FFB547' }); }
      else U.button('menu', x + 20, by + 76, pw - 40, 42, '도시 고르기 (Esc)', { size: 15 });
    }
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
    U.button('tutorial', W - 12 - 44 - 50, 12, 44, 44, '?', { size: 20 });   // 튜토리얼 다시 보기
    U.text('🪙 ' + S.coins, W - 116, 34, 16, U.YEL, 'right', 900);
    U.text('🛂 ' + stampCount() + '/' + G.CITIES.length, W - 116, 54, 13, '#FF9AA2', 'right', 900);   // (v0.4) 월드 투어 여권
    var titleY = 84;
    U.textOut('버기 시티 드리프트', W / 2, titleY, W < 420 ? 26 : 34, U.CREAM, 'center', 900, 5);
    U.text('(가제) · 세계 도시 도로 레이싱 ' + C.version, W / 2, titleY + 28, 12, 'rgba(255,246,229,0.6)', 'center', 700);
    var mapR, panR;
    if (land) { var mw = Math.min(W * 0.6, (H - 140) * 2.3); mapR = { x: 20, y: 130, w: mw, h: mw / 2.3 }; panR = { x: mapR.x + mapR.w + 16, y: 130, w: W - mapR.w - 56, h: H - 150 }; }
    else { var mw2 = W - 24; mapR = { x: 12, y: 126, w: mw2, h: mw2 / 2.3 }; panR = { x: 12, y: mapR.y + mapR.h + 12, w: W - 24, h: H - mapR.y - mapR.h - 24 }; }
    U.worldMap(mapR, S.time);
    // (v0.4) 핀 밀어내기 (부산·제주·서울 안 겹침) · 여권 도장 · 새 도장 쾅 0.4초
    var lay = U.pinLayout(G.CITIES, mapR); S.pinLay = lay;
    var sfx = S.stampFx; if (sfx) { if (sfx.t <= 0 && sfx.t + dt > 0) A.stamp(); sfx.t += dt; if (sfx.t > 0.8) S.stampFx = null; }
    var dId = G.daily.cityFor(G.daily.today()).id;
    G.CITIES.filter(function (ct) { return ct.id !== S.city; }).concat([G.cityById(S.city)]).forEach(function (ct) {   // 고른 도시를 맨 위에
      var sk = sfx && sfx.id === ct.id ? Math.min(1, sfx.t / 0.4) : null;
      if (sk === 0 && sfx.t <= 0) sk = -1;
      var pr = U.pin(ct, mapR, S.time, ct.id === S.city, ct.id === dId, lay[ct.id], !!S.passport[ct.id], sk);
      if (!unlocked(ct.id)) U.text('🔒', pr.x + 14, pr.y - 4, 14, U.CREAM, 'center', 900);
      var bx0 = lay[ct.id].box; S.buttons.push({ id: 'city:' + ct.id, x: bx0.x, y: bx0.y, w: bx0.w, h: bx0.h + 10 });   // 누름 상자 = 밀어낸 핀 상자 (서로 안 겹침)
    });
    if (land) { U.text('← → 도시 · 1 2 3 4 모드 · T 오늘의 도시 · Enter 출발', mapR.x + mapR.w / 2, mapR.y + mapR.h + 18, 13, 'rgba(255,246,229,0.55)', 'center', 700); fitText('달리기: ← → 조향 · ↑ 가속 · Shift 드리프트 · X/Z/Space 부스터 · 드리프트 뗀 순간 ↑ 톡 = 순간 부스트', mapR.x + mapR.w / 2, mapR.y + mapR.h + 40, 13, mapR.w, 'rgba(255,210,63,0.8)', 'center', 800); }
    // 도시 패널 (면허 모드면 면허 패널)
    var city = G.cityById(S.city), isLic = S.mode === 'lic', open = isLic ? licOpen(S.lic) : unlocked(S.city), b = bestOf(S.city);
    U.panel(panR.x, panR.y, panR.w, panR.h, 'rgba(14,18,30,0.9)');
    var px = panR.x + 16, pw = panR.w - 32, y = panR.y + 28, compact = panR.h < 400;
    if (isLic) {
      var tot = 0; C.lic.forEach(function (L) { tot += (S.licRec[L.id] && S.licRec[L.id].s) || 0; });
      U.text('🪪 버기 면허', px, y, 22, U.CREAM, 'left', 900);
      U.text('★ ' + tot + ' / ' + C.lic.length * 3, px + pw, y, 14, U.YEL, 'right', 900); y += 24;
      fitText('짧은 미션으로 기술 익히기 · ①② → 도쿄 · ③④ → 뉴욕 열림', px, y, 12, pw, 'rgba(255,246,229,0.72)', 'left', 700); y += 20;
    } else {
      U.text(city.name + ' · ' + city.en, px, y, 24, U.CREAM, 'left', 900);
      U.text(G.share.wIcon(city.weather) + ' ' + city.weatherName, px + pw, y, 14, 'rgba(255,246,229,0.75)', 'right', 800); y += 26;
      if (!compact) { wrap(city.blurb, pw, 13).forEach(function (l) { U.text(l, px, y, 13, 'rgba(255,246,229,0.72)', 'left', 700); y += 18; }); y += 4; }
      var stamped = !!S.passport[S.city];
      fitText((city.gimName ? '✨ 기믹: ' + city.gimName + '  ·  ' : '') + (stamped ? '🛂 여권 도장 ✓' : '🛂 메달을 따면 여권 도장'), px, y, 12, pw, stamped ? '#FF9AA2' : 'rgba(255,246,229,0.6)', 'left', 800); y += 18;
      var recs = [];
      recs.push('레이스 ' + (b.race ? b.race + '등 ' + U.medalIcon(medalOf(S.city, 'race')) : '-'));
      recs.push('타임 ' + (b.ta ? fmt(b.ta) + ' ' + U.medalIcon(medalOf(S.city, 'ta')) : '-'));
      recs.push('드리프트 ' + (b.drift ? b.drift.toLocaleString('en-US') + ' ' + U.medalIcon(medalOf(S.city, 'drift')) : '-'));
      fitText(recs.join('  ·  '), px, y, 12, pw, U.YEL, 'left', 800); y += 22;
    }
    var modes = [['race', '레이스', 'AI 4대 ' + (S.onboard ? '1' : '2') + '바퀴'], ['ta', '타임 어택', '고스트 ' + (S.onboard ? '1' : C.laps) + '바퀴'], ['drift', '드리프트', C.driftSec + '초 점수'], ['lic', '🪪 면허', '미션 5개']];
    var mh = compact ? 48 : 56, gap = 6, mw3 = (pw - gap * 3) / 4;
    modes.forEach(function (m, i) { U.button('mode:' + m[0], px + i * (mw3 + gap), y, mw3, mh, m[1], { size: compact || mw3 < 84 ? 13 : 15, sub: m[2], sel: S.mode === m[0], fill: S.mode === m[0] ? '#FFF1B8' : U.CREAM }); });
    y += mh + 10;
    if (isLic) {
      var tg = 6, tw = (pw - tg * 4) / 5, th = compact ? 46 : 54;
      C.lic.forEach(function (L, i) {
        var n = L.id, rec = S.licRec[n], op = licOpen(n);
        U.button('lic:' + n, px + i * (tw + tg), y, tw, th, circ(n), { size: 18, sub: op ? starStr((rec && rec.s) || 0) : '🔒', sel: S.lic === n, fill: S.lic === n ? '#FFF1B8' : op ? U.CREAM : 'rgba(120,130,150,0.7)' });
      });
      y += th + 16;
      var L0 = C.lic[S.lic - 1], r0 = S.licRec[S.lic];
      fitText(circ(S.lic) + ' ' + L0.name + ' · ' + G.cityById(L0.city).name + (r0 && r0.t ? ' · 최고 ' + r0.t.toFixed(1) + '초' : ''), px, y, 14, pw, U.CREAM, 'left', 900); y += 20;
      fitText(L0.goal + ' (' + L0.limit + '초 안)', px, y, 13, pw, 'rgba(255,246,229,0.78)', 'left', 700); y += 18;
      fitText('별: 통과 ★ · ' + L0.stars[1] + '초 ★★ · ' + L0.stars[2] + '초 ★★★', px, y, 12, pw, U.YEL, 'left', 800); y += 14;
    } else {
      // 차 색 (버기 카트)
      U.text('버기 카트 색', px, y + 4, 12, 'rgba(255,246,229,0.7)', 'left', 800);
      var sw = Math.min(30, (pw - 90) / C.paints.length - 6);
      C.paints.forEach(function (hex, i) {
        var sx = px + 86 + i * (sw + 6), sy = y - sw / 2 + 4;
        U.rr(sx, sy, sw, sw, 8); c.fillStyle = hex; c.fill(); c.lineWidth = S.paint === hex ? 3 : 1.5; c.strokeStyle = S.paint === hex ? U.YEL : U.INK; c.stroke();
        S.buttons.push({ id: 'paint:' + i, x: sx - 3, y: sy - 6, w: sw + 6, h: sw + 12, data: hex });
      });
      y += 30;
    }
    // 오늘의 도시 (KST 날짜로 도시 · 타임 어택, 첫 판만 공식, 잠금 없음) + 출발
    var dh = 46, bh = Math.max(50, Math.min(68, panR.y + panR.h - y - 14 - dh - 8)), sy0 = panR.y + panR.h - bh - 14;
    var dDate = G.daily.today(), dCity = G.daily.cityFor(dDate), dd = store.getDaily(dDate);
    var dsub = dd.done ? (dd.best > 0 ? '✓ 공식 ' + fmt(dd.best) + ' ' + U.medalIcon(dd.medal) + ' · 이제 연습' : '✓ 공식 판 끝 · 이제 연습') : '첫 판만 공식 기록 · 모두 같은 도시';
    U.button('daily', px, sy0 - dh - 8, pw, dh, '☀ 오늘의 도시 · ' + dCity.name + ' 타임 어택', { size: 15, sub: dsub, fill: dd.done ? '#FFE3B8' : '#FFB547' });
    if (open) U.button('start', px, sy0, pw, bh, isLic ? '면허 ' + circ(S.lic) + ' 시작!' : '출발!', { size: 26, fill: U.YEL, sub: 'Enter', glow: 'rgba(255,210,63,0.5)' });
    else U.button('start', px, sy0, pw, bh, isLic ? '🔒 면허 ' + circ(S.lic - 1) + ' 을 먼저 통과해요' : '🔒 ' + lockText(S.city), { size: 14, disabled: true });
    // 버기 (운전사) — 주인 그림 그대로
    if (buggiOk && land) { var bhh = Math.min(120, mapR.h * 0.45); c.drawImage(buggiImg, mapR.x + 14, mapR.y + mapR.h - bhh - 10, bhh * 552 / 656, bhh); }
  }
  var buggiImg = new Image(), buggiOk = false; buggiImg.onload = function () { buggiOk = true; }; buggiImg.src = 'assets/buggi.svg';

  // ───── 자동 일시정지 ─────
  function autoPause() { if (S.screen === 'race' && S.st && !S.st.over && S.st.phase !== 'count') S.paused = true; else if (S.screen === 'race' && S.st && S.st.phase === 'count') S.paused = true; A.silence(); S.drag = null; G.input.clear(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) autoPause(); });
  window.addEventListener('blur', autoPause);
  window.addEventListener('pagehide', function () { try { abandonOfficial(); store.setBest(S.best); } catch (e) { /* 무시 */ } });   // 공식 판 중 창 닫기 = 공식 판 소모

  // ───── 시작 ─────
  function boot() {
    var cv = document.getElementById('game');
    R.init(cv); c = R.ctx(); U.init(c);
    G.input.attach(cv);
    if (store.getQuality() === 'low') R.setScale(0.6);
    var firstOpen = G.CITIES.filter(function (x) { return unlocked(x.id); }).pop();
    S.city = 'seoul';
    stampNew();   // (v0.4) 예전 메달 → 여권 도장 (연출 없이)
    settleStale();
    requestAnimationFrame(frame);
    try { cv.focus(); } catch (e) { /* 무시 */ }
    setupDebug();
    if (/^#daily$/.test(location.hash || '')) {   // 허브 「오늘의 버기」 띠에서 옴 → 바로 오늘의 도시
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 무시 */ }
      startRace('ta', 'daily');
    }
  }
  function setupDebug() {
    var L = location, dev = L.protocol === 'file:' || L.hostname === 'localhost' || L.hostname === '127.0.0.1';
    if (!dev) return;
    G.debug = {
      starts: 0,
      event: function (e) { handleEvent(e); },   // (v0.3.1) 검사용: 게임 이벤트 하나를 화면 처리기로 (부스트 번쩍임·단계 음)
      start: function (city, mode, how) { S.city = city; S.mode = mode; startRace(mode, how || (mode === 'lic' ? 'lic' : 'free')); },
      lic: function (n) { S.lic = n; startRace('lic', 'lic'); },
      daily: function () { startRace('ta', 'daily'); },
      licRec: function () { return S.licRec; },
      press: function (id) { G.main.tap({ id: id }); },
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
        if (!drift && c.drifting && c.stage === 2 && c.charge > C.drift.stageSec[2] - 0.25) drift = true;   // 3단 직전이면 조금 더 (봇 숙련 운전자와 같음)
        if (D._was && !c.drifting) D._kw = 0.08;
        D._was = c.drifting;
        var vt = T.limitSpeed(nr.s + 2, 25, 22, 30 + c.speed * 1.6) * (c.drifting ? 1.25 : 1), gas = c.speed < vt + 1 || c.drifting;
        if (D._kw > 0) { D._kw -= dt; gas = D._kw <= 0.02; }
        var dbl = st.lic && st.lic.id === 4, useB = dbl ? (c.stock >= 2 || (c.boostKind === 'item' && c.boostT > 0 && c.boostT < 0.3)) : c.stock > 0 && far.k < 0.012;
        var bst = useB && !D._bh && Math.random() < (dbl ? 0.8 : 0.15); D._bh = bst;
        return { steer: steer, gas: gas, brake: !c.drifting && c.speed > vt + 6, drift: drift, boost: bst };
      },
      /** 내 차의 화면 자리 (스샷 자르기) */
      carScreen: function () { var m = S.st && S.st.me; if (!m) return null; return R.proj(m.x, m.y, 1); },
      closeup: function (on) { S.closeup = !!on; },
      unlocked: unlocked, coins: function () { return S.coins; }, result: function () { return S.result; },
      passport: function () { return S.passport; }, stampCount: stampCount, gim: function (on) { S.gimOn = on == null ? null : !!on; }, lockText: lockText,
      pinLay: function () { return S.pinLay; }, shareText: function (rec, date) { return G.share.text(rec, date, stampCount()); },
      S: S
    };
  }
  G.main.startRace = startRace;
  boot();
})();

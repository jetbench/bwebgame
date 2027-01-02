/* 버기 분필길 수비대 — 화면·흐름. 규칙은 core.js, 그리기는 render.js, 손가락은 input.js.
 * 화면: title(첫 화면) → play(웨이브 6개) → 결과(판 위 겹침, 톡 → 바로 다시). 일시정지 메뉴 맨 아래 「게임랜드로」. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, U = C.ui, K = G.core, R = G.render, store = G.storage, A = G.audio, F = C.field;
  var c = null;

  var S = G.S = {
    screen: 'title', st: null, mode: 'draw', color: 'w', ttype: 'basic', paused: false, menu: false,
    buttons: [], toast: null, parts: [], pops: [], rainFx: [], shake: store.getShake(), shakeT: 0, hitT: 0,
    finger: null, ghost: null, hoverPt: null, result: null, time: 0, dailyDate: null, isDaily: false,
    onboard: !store.isOnboarded(), hint: 0, best: store.getBest(), shotSnd: 0, fps: 60,
    // v0.3: 공식 첫 판 여부 · 비 지우기 연출 · 반짝 별 · 집 닿음 물들기 · 연속 처치 · 획 진동 · 마우스 위치(카드 호버)
    official: false, eraseFx: [], tint: null, combo: { n: 0, t: -9 }, vib: 0, mouse: null, hopSnd: 0
  };
  var PART_MAX = 240;   // 파티클 상한 (60fps 유지)
  // (v0.3.2 스프린트 #22) 공용 손맛 ../../shared/feel.js: 포탑 명중 = 같은 프레임 흰 번쩍임(80ms), 큰 처치 = 히트스톱 50ms(상한 60ms, 입력은 그대로 받음)
  var FEEL = G.feel = window.BuggiFeel ? window.BuggiFeel.create({ stopMax: C.feel.stopMax }) : { hitstop: function () { }, flash: function () { }, step: function (d) { return d; }, reset: function () { }, reduce: false, stopT: 0 };
  S.hitFx = [];   // 명중 번쩍임 [{x, y, t, max, big}]

  function today() { return G.daily.today(); }
  function toast(msg, sec) { S.toast = msg ? { msg: msg, t: sec || 1.8, max: sec || 1.8 } : null; }
  function shake() { if (S.shake === 'on') S.shakeT = C.shakeMs / 1000; }
  function goHub() { window.location.href = C.hubUrl; }

  // ───── 판 시작 ─────
  /** (v0.3) 공식 첫 판을 끝내지 않고 나감(처음부터·첫 화면·게임랜드·창 닫기) → 0점 공식 판으로 굳힘 */
  function abandonOfficial() {
    if (!S.isDaily || !S.official || !S.st || S.st.over) return;
    S.official = false;
    var d = store.getDaily(S.dailyDate);
    if (!d.off || !d.off.live || (d.off.id && d.off.id !== S.offId)) return;   // v0.3.1: 다른 탭의 공식 판은 건드리지 않음
    var st = S.st;
    d.off = { live: false, score: 0, win: false, wave: st.wave, quit: true };
    d.done = true; d.best = 0; d.win = false;
    d.rec = { score: 0, win: false, hp: st.hp, kills: st.kills, chalk: K.savedPct(st), saved: 0, wet: st.wetCount, waves: st.waveLog.map(function (g) { return { hit: g.hit, lost: g.lost }; }), reached: st.wave, quit: true };
    store.setDaily(d);
  }
  /** 창을 닫았다가 다시 열었는데 오늘 공식 판이 live 로 남아 있음 (pagehide 를 못 받음) → 0점 공식 판 */
  function settleStale() {
    var d = store.getDaily(today());
    if (d.off && d.off.live) { d.off = { live: false, score: 0, win: false, wave: d.off.wave | 0 || 1, quit: true }; d.done = true; d.best = 0; d.win = false; d.rec = { score: 0, win: false, hp: 0, kills: 0, chalk: 0, saved: 0, wet: 0, waves: [], reached: d.off.wave, quit: true }; store.setDaily(d); }
  }
  function start(daily) {
    var seed, date = today();
    abandonOfficial();
    S.official = false;
    if (daily) {
      seed = G.daily.seedFor(date);
      var d = store.getDaily(date);
      // v0.3.1: 시작할 때 live 다시 확인 — 다른 탭에서 켜 둔 공식 판이 live 면 그 판은 0점 공식 판으로 굳힘 (두 탭으로 공식 판 미리보기 막기)
      if (d.off && d.off.live) { d.off = { live: false, score: 0, win: false, wave: d.off.wave | 0 || 1, quit: true }; d.done = true; d.best = 0; d.win = false; d.rec = { score: 0, win: false, hp: 0, kills: 0, chalk: 0, saved: 0, wet: 0, waves: [], reached: d.off.wave, quit: true }; }
      // 첫 판만 공식: 오늘 기록이 없으면(첫 판) live 로 표시하고 시작 (v0.2 기록 done 만 있는 날 = 이미 한 판 → 연습)
      S.official = !d.off && !d.done;
      if (S.official) { S.offId = ((Math.random() * 1e9) | 0).toString(36) + Date.now().toString(36); d.off = { live: true, score: 0, win: false, wave: 1, id: S.offId }; }
      d.tries++; store.setDaily(d);
    } else seed = (Math.random() * 4294967296) >>> 0 || 7;
    S.isDaily = !!daily; S.dailyDate = daily ? date : null;
    S.st = K.newGame(seed, { firstTime: !store.isOnboarded(), daily: daily ? date : null });
    S.screen = 'play'; S.mode = 'draw'; S.color = 'w'; S.ttype = 'basic'; S.paused = false; S.menu = false; S.result = null;
    S.parts.length = 0; S.pops.length = 0; S.rainFx.length = 0; S.eraseFx.length = 0; S.tint = null; S.combo = { n: 0, t: -9 }; S.finger = null; S.ghost = null; S.hint = 0; S.pickUi = null; S.pickFlash = null;
    G.input.cancel();
    if (K.rainFor(S.st, 2).length) A.forecast();
    toast(S.onboard ? '● 분필 끝에서 오른쪽 버기 집까지 그어요' : (daily ? (S.official ? '오늘의 비 예보 — 첫 판만 기록돼요' : '오늘의 비 예보 · 연습 (기록은 첫 판)') : '연습 판'), 2.6);
    if (G.debug) G.debug.starts++;
  }
  function restart() { start(S.isDaily); }
  function leaveTo(fn) { abandonOfficial(); fn(); }

  function finishRecord() {
    var st = S.st, weather = [];
    for (var w = 1; w <= C.waves; w++) weather.push(K.rainFor(st, w).length);
    // v0.3 기록: chalk = 남은 분필 %(받은 분필 중), saved = 분필 절약 점수, wet = 비에 지워진 횟수, waves[i].lost = 진 웨이브
    var rec = { score: st.score, win: st.win, hp: st.hp, kills: st.kills, chalk: K.savedPct(st), saved: st.chalkBonus, wet: st.wetCount, waves: st.waveLog.map(function (g) { return { hit: g.hit, lost: g.lost }; }), weather: weather, reached: st.wave };
    var newBest = st.score > S.best, official = S.isDaily && S.official, d = official ? store.getDaily(S.dailyDate) : null;
    // v0.3.1: 끝날 때도 live 다시 확인 — 이 탭이 연 공식 판이 아직 live 일 때만 공식 기록 (다른 탭에서 굳혀졌으면 연습)
    if (official && !(d.off && d.off.live && (!d.off.id || d.off.id === S.offId))) official = false;
    if (newBest) { S.best = st.score; store.setBest(st.score); }
    if (official) {   // 첫 판(공식)만 기록·도장·공유. 두 번째 판부터는 연습 → 오늘 기록 그대로
      d.off = { live: false, score: st.score, win: st.win, wave: st.wave, saved: st.chalkBonus };
      d.done = true; d.win = st.win; d.best = st.score; d.rec = rec;
      store.setDaily(d);
    }
    S.official = false;
    if (!store.isOnboarded()) { store.setOnboarded(); S.onboard = false; }
    S.result = { t: 0, rec: rec, newBest: newBest, official: official, share: S.isDaily ? store.getDaily(S.dailyDate).rec : null }; S.toast = null;
    if (st.win) A.win(); else A.lose();
  }

  // ───── 이벤트 (core → 소리·파티클) ─────
  function burst(x, y, n, col, sp, life, size, g) { n = Math.min(n, PART_MAX - S.parts.length); for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.6); S.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.2, life: life, max: life, size: size * (0.6 + Math.random() * 0.6), col: col, g: g || 0 }); } }
  function pop(x, y, msg, col, size) { if (S.pops.length < 24) S.pops.push({ x: x, y: y, msg: msg, col: col || U.pencil, t: 0, size: size || 0 }); }
  function sparkle(x, y, n) { for (var i = 0; i < n && S.parts.length < PART_MAX; i++) { var a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.9; S.parts.push({ star: true, x: x, y: y, vx: Math.cos(a) * 55, vy: Math.sin(a) * 55, life: 0.6, max: 0.6, size: 7, col: U.gold, g: 60 }); } }
  var DUST = '#E8E2D4';
  function crayonCol(c) { return c === 'w' ? DUST : R.COL[c] || DUST; }
  /** 비 지우기 연출 (v0.3): 빗방울 0.6초 → 지운 칸이 가장자리부터 0.5초 번지며 사라짐 + 분필 가루 12개 + 「쓱」 → 끊긴 칸 가장자리 0.6초 깜빡임 */
  function eraseStart(erased) {
    if (!erased.length) return;
    var list = erased.slice().sort(function (a, b) { return a.i - b.i; }), runs = [], cur = null;
    list.forEach(function (e) { if (!cur || e.i !== cur[cur.length - 1].i + 1) { cur = []; runs.push(cur); } cur.push(e); });
    var segs = [], ends = [];
    runs.forEach(function (r) {
      var n = r.length, half = Math.max(1, Math.floor((n - 1) / 2));
      r.forEach(function (e, k) { var rank = Math.min(k, n - 1 - k); segs.push({ ax: e.ax, ay: e.ay, bx: e.bx, by: e.by, color: e.color, d: 0.6 + 0.5 * Math.min(1, rank / half) }); });
      ends.push({ x: r[0].ax, y: r[0].ay }, { x: r[n - 1].bx, y: r[n - 1].by });
    });
    S.eraseFx.push({ t: 0, segs: segs, ends: ends, dust: false });
  }
  function eraseStep(dt) {
    for (var i = S.eraseFx.length - 1; i >= 0; i--) {
      var fx = S.eraseFx[i], was = fx.t; fx.t += dt;
      if (was < 0.6 && fx.t >= 0.6) {
        A.erase();
        for (var k = 0; k < 12 && S.parts.length < PART_MAX; k++) { var g = fx.segs[Math.floor(Math.random() * fx.segs.length)]; S.parts.push({ x: (g.ax + g.bx) / 2 + (Math.random() - 0.5) * 8, y: (g.ay + g.by) / 2 + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 40, vy: -14 - Math.random() * 24, life: 0.8, max: 0.8, size: 2.4 + Math.random() * 2.4, col: DUST, g: 80, sq: true }); }
      }
      if (fx.t > 1.75) S.eraseFx.splice(i, 1);
    }
  }
  function drawErase() {
    S.eraseFx.forEach(function (fx) {
      c.lineCap = 'round';
      fx.segs.forEach(function (g) {
        var a = fx.t < g.d ? 1 : 1 - Math.min(1, (fx.t - g.d) / 0.15);
        if (a <= 0) return;
        c.globalAlpha = a; c.strokeStyle = R.COL[g.color] || '#FFFFFF'; c.lineWidth = 14 * (0.6 + 0.4 * a);
        c.beginPath(); c.moveTo(g.ax, g.ay); c.lineTo(g.bx, g.by); c.stroke();
      });
      c.globalAlpha = 1;
      if (fx.t >= 1.1 && fx.t < 1.7 && Math.floor((fx.t - 1.1) / 0.1) % 2 === 0) {   // 끊긴 칸 가장자리 깜빡
        fx.ends.forEach(function (p) { c.beginPath(); c.arc(p.x, p.y, 8, 0, Math.PI * 2); c.strokeStyle = U.bad; c.lineWidth = 3; c.stroke(); });
      }
    });
  }
  function events() {
    var st = S.st, ev = st.events;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.type === 'thit') {   // (v0.3.2) 포탑 명중: 이 프레임에 바로 흰 번쩍임 (몹 자리)
        if (S.hitFx.length < 24) S.hitFx.push({ x: e.x, y: e.y, t: C.feel.flashSec, max: C.feel.flashSec, big: !!e.big });
        FEEL.flash(C.feel.flashSec);
        if (S.time - (S.thitSnd || -9) > 0.07) { S.thitSnd = S.time; A.thit && A.thit(e.big); }
      }
      else if (e.type === 'kill') {
        S.combo.n = S.time - S.combo.t < 0.9 ? S.combo.n + 1 : 0; S.combo.t = S.time;   // 연속 처치 → 한 칸씩 높게 (v0.3.2: 반음, 최대 +7)
        burst(e.x, e.y, 9, crayonCol(e.color), 70, 0.5, 2.6, 120); A.kill(S.combo.n);
        if (e.src === 'big' || S.combo.n + 1 >= C.feel.bigCombo) { FEEL.hitstop(C.feel.stopBig); shake(); S.lastBig = { at: performance.now(), combo: S.combo.n + 1, src: e.src }; }   // 큰 처치: 짧은 히트스톱 + 약한 흔들림(설정 존중)
        pop(e.x, e.y - 14, S.combo.n > 0 ? '+1 ×' + (S.combo.n + 1) : '+1', U.pencil, 16);
      }
      else if (e.type === 'hit') { burst(C.home.x, C.home.y, 12, '#3D7FC2', 80, 0.6, 3, 160); shake(); S.hitT = 0.4; A.hit(); pop(C.home.x - 6, C.home.y - 46, '-1 ♥', U.bad); }
      else if (e.type === 'shot') { if (S.time - S.shotSnd > 0.07) { S.shotSnd = S.time; A.shot(e.kind); } }
      else if (e.type === 'boom') { S.parts.push({ ring: true, x: e.x, y: e.y, r: e.r, life: 0.3, max: 0.3 }); A.boom(); }
      else if (e.type === 'mix') { S.parts.push({ ring: true, x: e.x, y: e.y, r: 20, life: 0.45, max: 0.45, col: C.crayon.p.color }); burst(e.x, e.y, 10, C.crayon.p.color, 60, 0.5, 3); pop(e.x, e.y - 18, '퐁! 보라', C.crayon.p.color); A.mix(); }
      else if (e.type === 'rain') {
        S.rainFx.push({ list: e.list, t: 0 });
        eraseStart(e.erased);
        A.rain();
        if (e.back > 0.5) { var pc = Math.round(100 * e.back / st.chalkMax); toast('비가 분필 ' + pc + '% 를 지웠어요 → 분필로 돌려받음', 2.2); pop(e.list[0].x, e.list[0].y, '+' + pc + '% 분필', U.pencil); }
      }
      else if (e.type === 'forecast') A.forecast();
      else if (e.type === 'wave') {
        A.wave();
        if (S.isDaily && S.official) { var dd = store.getDaily(S.dailyDate); if (dd.off && dd.off.live && (!dd.off.id || dd.off.id === S.offId)) { dd.off.wave = e.wave; store.setDaily(dd); } }
        if (e.unlock) toast(e.unlock === 'r' ? '빨강 크레용! 위를 지나는 낙서가 따끔 🔥' : '파랑 크레용! 위를 지나는 낙서가 느릿 〰 · 빨강과 겹치면 보라', 2.8);
        else if (S.onboard && e.wave === 2) toast('★ 별 스티커를 길 옆에 붙여요 (아래 「별」)', 2.6);
      }
      else if (e.type === 'go') A.go();
      else if (e.type === 'turret') { A.place(); burst(e.x, e.y, 6, U.gold, 40, 0.4, 2.5); }
      else if (e.type === 'undo') A.undo();
      else if (e.type === 'stroke') {
        if (e.fixed) { sparkle(e.x, e.y, 3); A.ding(); }   // 비가 끊은 길을 다시 이음: 반짝 별 3개 + 「딩」
        if (e.how === 'home') { S.tint = { t: 0, color: e.color }; if (!e.fixed) A.homeLink(); toast('버기 집까지 이어졌어요!', 1.4); }
      }
      else if (e.type === 'hop') {
        if (S.parts.length < PART_MAX) S.parts.push({ arc: true, x: e.x, y: e.y, tx: e.tx, ty: e.ty, life: 0.35, max: 0.35 });
        if (S.time - S.hopSnd > 0.15) { S.hopSnd = S.time; A.hop(); }
        if (!S.hopTold) { S.hopTold = true; toast('지그재그 낙서는 가까운 길로 폴짝 건너뛰어요!', 2.2); }
      }
      else if (e.type === 'saveStar') { A.saveStar(); toast('분필을 아꼈어요 → 별 스티커 +1 ★', 2.2); pop(C.home.x - 60, F.y + 40, '+1 ★', U.gold); }
      else if (e.type === 'wetboom') { e.list.forEach(function (q, k) { if (k % 2 === 0 && S.parts.length < PART_MAX) S.parts.push({ ring: true, x: q.x, y: q.y, r: C.wetBoomR, life: 0.4, max: 0.4, col: '#9FB3C8' }); }); A.boom(); }
      else if (e.type === 'over') finishRecord();
      else if (e.type === 'pick') { S.pickUi = { t: 0, chosen: -1, ct: 0 }; S.finger = null; S.ghost = null; G.input.cancel(); A.cardIn(); }
      else if (e.type === 'picked') { var pc = C.picks[e.axis].filter(function (q) { return q.id === e.id; })[0]; S.pickFlash = { id: e.id, t: 2.2 }; toast('✔ ' + pc.name + ' — ' + pc.desc, 2.4); }
    }
    ev.length = 0;
  }

  // ───── 입력 (input.js 가 부름) ─────
  function inField(x, y) { return x >= F.x && x <= F.x + F.w && y >= F.y && y <= F.y + F.h; }
  function playing() { return S.screen === 'play' && S.st && !S.st.over && !S.paused && !S.menu; }
  var M = G.main = {
    tapButton: function (x, y) {
      for (var i = S.buttons.length - 1; i >= 0; i--) {
        var b = S.buttons[i];
        if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3) { press(b.id); return true; }
      }
      // 결과 화면: 단추 밖 톡은 아무 일 없음 (v0.2 — 실수 톡으로 오늘 판 수가 오르지 않게, 「↻ 다시」 단추만)
      if (S.screen === 'play' && S.result) return true;
      // v0.3.1: 일시정지 중 빈 곳 톡 = 아무 일 없음 (「▶ 계속하기」·Esc 로만 재개 — 실수 톡으로 풀리지 않게). 카드 단계도 같음
      if (S.menu) return true;
      if (S.screen === 'play' && S.st && S.st.phase === 'pick') return true;
      return false;
    },
    fieldDown: function (x, y, tx, ty, touch) {
      if (!playing() || !inField(x, y)) return null;
      var st = S.st;
      if (S.mode === 'draw') {
        if (K.strokeBegin(st, tx, ty, S.color)) { S.finger = { x: x, y: y, tx: tx, ty: ty, touch: touch }; S.vib = 0; A.scratch(0); return 'draw'; }
        if (st.complete) toast('길이 집까지 이어졌어요 · 비가 끊으면 다시 그어요', 1.8);
        else if (st.chalk < 1) toast('분필이 다 닳았어요 — 다음 웨이브에 40% 채워져요', 1.8);
        else { toast('반짝이는 ● 분필 끝에서 이어 그어요', 1.6); S.hint = 1.2; }
        A.bad(); return null;
      }
      S.ghost = { x: tx, y: ty }; return 'turret';
    },
    drawTo: function (tx, ty, x, y) {
      if (!S.st || !S.st.stroke) return null;
      S.finger = { x: x, y: y, tx: tx, ty: ty, touch: S.finger && S.finger.touch };
      var before = S.st.stroke.segs.length, r = K.strokeAdd(S.st, tx, ty);
      var S2 = S.st.stroke || null, len = (S2 ? S2.segs.length : before) * C.step;
      A.scratch(Math.min(1, len / 360));   // 길어질수록 사각 소리 음이 올라감 (최대 +4반음)
      S.vib += (S2 ? S2.segs.length : before) - before;
      if (S.vib * C.step >= 20) { S.vib = 0; if (S.finger && S.finger.touch) { try { if (navigator.vibrate) navigator.vibrate(8); } catch (er) { /* 무시 */ } } }   // 20px 마다 8ms
      if (r === 'home') { S.finger = null; events(); }
      else if (S.st.chalk <= 0) toast('분필이 다 닳았어요', 1.2);
      return r;
    },
    fingerAt: function (tx, ty, x, y) { if (S.finger) { S.finger.tx = tx; S.finger.ty = ty; S.finger.x = x; S.finger.y = y; } },
    drawEnd: function () { if (S.st && S.st.stroke) { K.strokeEnd(S.st); events(); } S.finger = null; },
    ghostAt: function (tx, ty) { S.ghost = tx == null ? null : { x: tx, y: ty }; },
    placeAt: function (tx, ty) {
      S.ghost = null;
      if (!playing()) return;
      var r = K.placeTurret(S.st, Math.round(tx), Math.round(ty), S.ttype);
      if (r !== 'ok') { A.bad(); toast(r === 'tokens' ? '별 스티커가 없어요 (웨이브 2·3·5 에 1장씩)' : r === 'far' ? '별은 분필 길 가까이에만 붙어요' : r === 'onpath' ? '길 바로 위는 안 돼요, 옆에 붙여요' : r === 'crowd' ? '다른 별과 너무 가까워요' : '여기는 붙일 수 없어요', 1.6); }
      events();
    },
    hover: function (x, y, touch) {
      if (touch) return;
      S.mouse = { x: x, y: y };
      if (S.mode === 'turret' && playing() && inField(x, y)) S.ghost = { x: x, y: y };
      else if (!G.input.active()) S.ghost = null;
    }
  };

  function press(id) {
    var st = S.st;
    A.click();
    if (id === 'home' || id === 'menuHome') { G.home.press(function () { leaveTo(goHub); }); return; }
    if (id === 'daily') { start(true); return; }
    if (id === 'practice') { start(false); return; }
    if (id === 'mute') { A.toggleMute(); return; }
    if (/^pick[012]$/.test(id)) { pickCard(+id.charAt(4)); return; }
    if (id === 'shake') { S.shake = S.shake === 'on' ? 'off' : 'on'; store.setShake(S.shake); shake(); return; }
    if (id === 'pause') { S.menu = true; S.paused = true; G.input.cancel(); return; }
    if (id === 'resume') { S.menu = false; S.paused = false; return; }
    if (id === 'restart') { restart(); return; }
    if (id === 'title') { abandonOfficial(); S.screen = 'title'; S.st = null; S.menu = false; S.paused = false; S.result = null; return; }
    if (id === 'share') {
      var rec = S.result.share || S.result.rec;   // 공유는 늘 오늘 첫 판(공식) 기준
      G.share.send(G.share.text(rec, S.dailyDate), function (how) { if (G.debug) G.debug.lastShare = how; toast(how === 'copied' ? '결과를 복사했어요' : how === 'shared' ? '공유했어요' : how === 'cancel' ? '' : '복사가 안 돼요', 1.8); });
      return;
    }
    if (!st || st.over) return;
    if (id === 'go') { K.go(st); events(); return; }
    if (id === 'modeDraw') { S.mode = 'draw'; return; }
    if (id === 'modeTurret') { S.mode = 'turret'; return; }
    if (id === 'cw' || id === 'cr' || id === 'cb') {
      var col = id.charAt(1);
      if (!K.unlocked(st, col)) { A.bad(); toast(C.crayon[col].name + ' 크레용은 웨이브 ' + C.crayon[col].unlock + '에 열려요', 1.4); return; }
      S.color = col; S.mode = 'draw'; return;
    }
    if (id === 'tbasic' || id === 'tbig') { S.ttype = id === 'tbasic' ? 'basic' : 'big'; S.mode = 'turret'; return; }
    if (id === 'undo') { if (K.undo(st)) { events(); toast('마지막 획을 지웠어요 (분필 돌려받음)', 1.2); } else { A.bad(); toast(st.undoRain ? '비가 지운 획은 되돌릴 수 없어요' : st.undoUsed ? (st.mods.undoN > 1 ? '되돌리기는 웨이브마다 ' + st.mods.undoN + '번' : '되돌리기는 웨이브마다 한 번') : '되돌릴 획이 없어요', 1.4); } return; }
  }

  function onKey(e) {
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.repeat) { if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); return; }   // (v0.3) 길게 눌러도 한 번만 (그리기 단계 건너뜀 막기)
    var k = e.key;
    if (/^Key[A-Z]$/.test(e.code || '')) k = e.code.charAt(3).toLowerCase();   // 한/영 한글 상태여도 Z·T·M·P 동작 (물리 키 기준)
    else if (/^Digit[0-9]$/.test(e.code || '')) k = e.code.charAt(5);
    if (k === 'm' || k === 'M') { A.toggleMute(); return; }
    if (S.screen !== 'play') { if (k === 'Enter' || k === ' ') start(true); return; }
    if (S.result) { if (k === 'Enter') restart(); return; }
    // v0.3.1: 카드 단계에서도 Esc/P 로 일시정지 열고 닫기 (전엔 카드 단계에선 Esc 가 안 먹어 닫기 불편)
    if (k === 'Escape' || k === 'p' || k === 'P') { if (S.menu) press('resume'); else press('pause'); return; }
    if (S.st && S.st.phase === 'pick' && !S.menu) { if (k === '1' || k === '2' || k === '3') pickCard(+k - 1); return; }
    if (S.menu) return;
    if (k === ' ' || k === 'Enter') { press('go'); e.preventDefault(); }
    else if (k === 'z' || k === 'Z') press('undo');
    else if (k === '1') press('cw'); else if (k === '2') press('cr'); else if (k === '3') press('cb');
    else if (k === 't' || k === 'T') S.mode = S.mode === 'draw' ? 'turret' : 'draw';
  }
  function autoPause() { if (S.screen === 'play' && S.st && !S.st.over && !S.menu) { S.menu = true; S.paused = true; G.input.cancel(); if (G.debug) G.debug.autoPaused++; } }

  // ───── 그리기: 공통 ─────
  function btn(id, x, y, w, h, label, o) {
    o = o || {};
    var on = !!o.on, dis = !!o.dis;
    R.rr(c, x, y + 2, w, h, o.r || 12); c.fillStyle = 'rgba(58,53,48,0.25)'; c.fill();
    R.rr(c, x, y, w, h, o.r || 12); c.fillStyle = o.fill || (on ? U.gold : U.cream); c.fill();
    c.lineWidth = on ? 2.6 : 2; c.strokeStyle = U.pencil; c.stroke();
    if (label) R.text(label, x + w / 2, y + h / 2 + 1, o.size || 16, dis ? 'rgba(58,53,48,0.4)' : U.pencil, 'center', o.weight || 800);
    S.buttons.push({ id: id, x: x, y: y, w: w, h: h });
  }
  function homeBtn(x, y) { var r = G.home.draw(c, x || 12, y || 12, '게임랜드', 112); S.buttons.push({ id: 'home', x: r.x, y: r.y, w: r.w, h: r.h }); }
  function heart(x, y, full) {
    c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-11, -2, -6, -11, 0, -5); c.bezierCurveTo(6, -11, 11, -2, 0, 6); c.closePath();
    c.fillStyle = full ? U.bad : 'rgba(58,53,48,0.12)'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = U.pencil; c.stroke(); c.restore();
  }

  // ───── 첫 화면 ─────
  function drawTitle() {
    var t = S.time;
    homeBtn(12, 12);
    R.text('버기', 180, 102, 26, U.pencil, 'center', 900);
    R.text('분필길 수비대', 180, 138, 34, U.pencil, 'center', 900, 6);
    // 예시 길 + 비 예고
    var demo = [], seg = [];
    for (var i = 0; i <= 50; i++) { var x = 40 + i * 5.6; demo.push({ x: x, y: 250 + Math.sin(i / 50 * Math.PI * 2) * 34 }); if (i) seg.push({ alive: true, color: i < 18 ? 'w' : i < 34 ? 'r' : 'b', len: 6 }); }
    R.rainZone({ x: 228, y: 238, r: 34 }, 2, t, false);
    R.path(demo, seg, t);
    R.mob({ kind: 'round', x: 90 + Math.sin(t) * 6, y: 210, id: 1, hp: 1, max: 1, hurt: 0 }, t);
    R.mob({ kind: 'zig', x: 140 + Math.sin(t * 1.3) * 6, y: 300, id: 2, hp: 1, max: 1, hurt: 0 }, t);
    R.turret({ x: 186, y: 292, type: 'basic', rot: 0.2 }, t);
    // 버기 분필 대장
    R.buggi(180, 378, 96); R.chalkProp(180, 378, 96, t);
    R.text('분필로 길을 그으면 낙서들이 그 길로만 와요', 180, 448, 14, U.pencil, 'center', 700);
    R.text('비 예고(빗금 원)는 다음 웨이브에 분필을 지워요', 180, 468, 14, U.pencil, 'center', 700);
    var date = today(), d = store.getDaily(date);
    btn('daily', 40, 494, 280, 54, '☔ 오늘의 비 예보', { on: true, size: 20, weight: 900 });
    R.text(date.replace(/-/g, '.') + (d.done ? ' · 첫 판 ' + d.best + '점 · 이제 연습' : ' · 첫 판만 기록돼요'), 180, 560, 13, U.pencil, 'center', 700);
    btn('practice', 40, 574, 132, 46, '✏️ 연습 판', { size: 16 });
    btn('mute', 182, 574, 62, 46, A.isMuted() ? '🔇' : '🔊', { size: 18 });
    btn('shake', 254, 574, 66, 46, S.shake === 'on' ? '흔들 약' : '흔들끔', { size: 13 });
    R.text((S.best ? '최고 ' + S.best + '점 · ' : '') + C.version, 348, 630, 10, 'rgba(58,53,48,0.5)', 'right', 700);
  }

  // ───── 플레이 ─────
  function drawHud() {
    var st = S.st, t = S.time;
    c.fillStyle = 'rgba(251,246,234,0.92)'; c.fillRect(0, 0, C.W, F.y);
    c.strokeStyle = U.pencil; c.lineWidth = 2; c.beginPath(); c.moveTo(0, F.y - 1); c.lineTo(C.W, F.y - 1); c.stroke();
    // 일시정지
    c.beginPath(); c.arc(30, 30, 21, 0, Math.PI * 2); c.fillStyle = U.cream; c.fill(); c.lineWidth = 2; c.strokeStyle = U.pencil; c.stroke();
    c.fillStyle = U.pencil; c.fillRect(23, 21, 5, 18); c.fillRect(32, 21, 5, 18);
    S.buttons.push({ id: 'pause', x: 8, y: 8, w: 44, h: 44 });
    R.text('웨이브 ' + st.wave + '/' + C.waves, 62, 21, 16, U.pencil, 'left', 900);
    R.text(st.phase === 'draw' ? '그리기 ' + Math.ceil(K.drawSec(st) - st.t) + '초' : st.phase === 'pick' ? '강화 고르기' : '진격!', 62, 41, 13, st.phase === 'go' ? U.bad : U.pencil, 'left', 800);
    // 바로 시작
    if (st.phase === 'draw') {
      var k = 1 - st.t / K.drawSec(st);
      btn('go', 150, 10, 118, 40, '', { on: true });
      c.fillStyle = 'rgba(58,53,48,0.18)'; c.fillRect(156, 42, 106 * k, 4);
      R.text('▶ 바로 시작', 209, 29, 15, U.pencil, 'center', 900);
    }
    for (var i = 0; i < C.hp; i++) heart(290 + i * 24, 26, i < st.hp);
    // 날씨 띠 (6웨이브)
    var fc = K.forecast(st);
    for (var w = 1; w <= C.waves; w++) {
      var x = 8 + (w - 1) * 38, y = 56, n = K.rainFor(st, w).length, cur = w === st.wave, next = fc.list.length && w === fc.wave;
      R.rr(c, x, y, 34, 26, 7); c.fillStyle = next ? 'rgba(91,107,128,0.25)' : w < st.wave ? 'rgba(58,53,48,0.08)' : 'rgba(255,255,255,0.7)'; c.fill();
      c.lineWidth = cur ? 2.4 : 1.2; c.strokeStyle = U.pencil; c.stroke();
      if (next) { R.rr(c, x - 1.5, y - 1.5, 37, 29, 8); c.setLineDash([4, 3]); c.lineDashOffset = -t * 8; c.strokeStyle = U.shadow; c.lineWidth = 2; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; }
      R.cloud(x + 15, y + 11, 0.62, n > 0);
      if (n) R.drops(x + 15, y + 17, 0.8, n + 1);
      R.text(String(w), x + 30, y + 20, 9, U.pencil, 'right', 900);
    }
    // 분필 게이지: 분필 한 자루가 닳아 짧아짐 (숫자 없이 읽힘) + 눈금 4칸
    var gx = 240, gy = 60, gw = 112, gh = 18, f = Math.max(0, Math.min(1, st.chalk / st.chalkMax));
    R.rr(c, gx, gy, gw, gh, 9); c.fillStyle = 'rgba(58,53,48,0.12)'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = U.pencil; c.stroke();
    if (f > 0.005) {
      R.rr(c, gx + 2, gy + 2, Math.max(8, (gw - 4) * f), gh - 4, 7); c.fillStyle = f < 0.2 ? '#FFD6CF' : '#FFFFFF'; c.fill(); c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#E9DFC8'; c.fillRect(gx + 2 + Math.max(8, (gw - 4) * f) - 5, gy + 3, 3, gh - 6);
    }
    c.strokeStyle = 'rgba(58,53,48,0.35)'; c.lineWidth = 1;
    for (var q = 1; q < 4; q++) { c.beginPath(); c.moveTo(gx + gw * q / 4, gy + gh - 4); c.lineTo(gx + gw * q / 4, gy + gh); c.stroke(); }
    if (S.st.stroke) { c.fillStyle = 'rgba(255,201,77,0.6)'; c.fillRect(gx + 2, gy + gh + 1, (gw - 4) * f, 2); }
    // 통보다 많으면 (비가 돌려준 분필) 넘친 만큼 금색 띠 + 「100%+」
    var pct = K.chalkPct(st);
    if (pct > 100) {
      var over = Math.min(1, (pct - 100) / 100);
      R.rr(c, gx + gw - 4 - 40 * over, gy - 5, 40 * over + 4, 5, 2); c.fillStyle = U.gold; c.fill(); c.lineWidth = 1; c.strokeStyle = U.pencil; c.stroke();
      R.text('100%+', gx + gw - 2, gy + gh / 2 + 1, 10, U.pencil, 'right', 900, 3);
    }
  }
  function drawBar() {
    var st = S.st, y = C.bar.y;
    c.fillStyle = 'rgba(201,169,122,0.96)'; c.fillRect(0, F.y + F.h, C.W, C.H - F.y - F.h);
    c.strokeStyle = U.pencil; c.lineWidth = 2; c.beginPath(); c.moveTo(0, F.y + F.h + 1); c.lineTo(C.W, F.y + F.h + 1); c.stroke();
    // 모드 토글
    btn('modeDraw', 8, y, 56, 44, '✏️ 긋기', { on: S.mode === 'draw', size: 13, r: 10 });
    btn('modeTurret', 66, y, 56, 44, '★ 별', { on: S.mode === 'turret', size: 13, r: 10 });
    if (S.mode === 'draw') {
      ['w', 'r', 'b'].forEach(function (col, i) {
        var x = 130 + i * 50, open = K.unlocked(st, col), sel = S.color === col;
        R.rr(c, x, y, 44, 44, 10); c.fillStyle = sel ? U.gold : U.cream; c.fill(); c.lineWidth = sel ? 2.6 : 2; c.strokeStyle = U.pencil; c.stroke();
        // 크레용 한 토막 (무늬 포함)
        var cx = x + 22, cy = y + 22;
        c.save(); c.translate(cx, cy); c.rotate(-0.5);
        R.rr(c, -14, -6, 28, 12, 4); c.fillStyle = open ? R.COL[col] : '#D9D2C6'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = U.pencil; c.stroke();
        if (open && col === 'r') { c.setLineDash([3, 4]); c.strokeStyle = '#FFE08A'; c.lineWidth = 3; c.beginPath(); c.moveTo(-11, 0); c.lineTo(11, 0); c.stroke(); c.setLineDash([]); }
        if (open && col === 'b') { c.strokeStyle = '#CFE6FF'; c.lineWidth = 1.8; c.beginPath(); for (var k = 0; k <= 10; k++) { var xx = -11 + k * 2.2, yy = Math.sin(k / 10 * Math.PI * 3) * 2.5; if (k) c.lineTo(xx, yy); else c.moveTo(xx, yy); } c.stroke(); }
        c.restore();
        if (!open) { R.text('🔒' + C.crayon[col].unlock, cx, y + 37, 10, U.pencil, 'center', 900); }
        S.buttons.push({ id: 'c' + col, x: x, y: y, w: 44, h: 44 });
      });
    } else {
      ['basic', 'big'].forEach(function (tp, i) {
        var x = 130 + i * 75, sel = S.ttype === tp;
        R.rr(c, x, y, 70, 44, 10); c.fillStyle = sel ? U.gold : U.cream; c.fill(); c.lineWidth = sel ? 2.6 : 2; c.strokeStyle = U.pencil; c.stroke();
        R.turret({ x: x + 17, y: y + 22, type: tp, rot: 0 }, S.time);
        R.text(tp === 'basic' ? '연사' : '큰 탄', x + 49, y + 22, 13, U.pencil, 'center', 900);
        S.buttons.push({ id: 't' + tp, x: x, y: y, w: 70, h: 44 });
      });
    }
    // 되돌리기
    var canUndo = !!st.undo && st.undoLeft > 0;
    btn('undo', 286, y, 66, 44, '↶ 취소', { size: 14, dis: !canUndo });
    // 아래 줄 안내
    var msg = S.mode === 'turret' ? '★ 별 스티커 ' + st.tokens + '장 · 분필 길 옆을 톡' : (st.complete ? '집까지 이어짐 · 비가 오면 다시 이어요' : st.undoRain ? '비가 지운 획은 되돌릴 수 없어요' : '● 분필 끝에서 그어요 · 되돌리기 웨이브당 ' + st.mods.undoN + '번');
    R.text(msg, 180, 620, 12, U.pencil, 'center', 800);
  }
  function drawField() {
    var st = S.st, t = S.time, i;
    R.chimney(t);
    // 비 예고 (1턴 전부터, 실제와 같은 원)
    var fc = K.forecast(st);
    fc.list.forEach(function (o) { R.rainZone(o, fc.wave, t, fc.wave === st.wave); });
    // 비 얼룩 (#9FB3C8 25%, 다음 웨이브 끝까지)
    if (st.stains.length) {
      c.lineCap = 'round'; c.strokeStyle = 'rgba(159,179,200,0.25)'; c.lineWidth = 20; c.beginPath();
      st.stains.forEach(function (o) { c.moveTo(o.ax, o.ay); c.lineTo(o.bx, o.by); }); c.stroke();
      if (st.mods.wetDps > 0) { c.fillStyle = 'rgba(159,179,200,0.18)'; st.stains.forEach(function (o, i) { if (i % 3 === 0) { c.beginPath(); c.arc(o.x, o.y, C.wetR, 0, Math.PI * 2); c.fill(); } }); }
    }
    R.path(st.path.pts, st.path.seg, t);
    // 길이 집에 닿는 순간: 길 전체가 0.4초 크레용 색으로 물듦
    if (S.tint) {
      var ta = Math.sin(Math.PI * Math.min(1, S.tint.t / 0.4)), P = st.path, tc = S.tint.color === 'w' ? U.gold : R.COL[S.tint.color];
      c.save(); c.globalAlpha = 0.75 * ta; c.strokeStyle = tc; c.lineWidth = 14 + 6 * ta; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      for (var pi = 0; pi < P.seg.length; pi++) { if (!P.seg[pi].alive) continue; c.moveTo(P.pts[pi].x, P.pts[pi].y); c.lineTo(P.pts[pi + 1].x, P.pts[pi + 1].y); }
      c.stroke(); c.restore();
    }
    drawErase();
    if (st.stroke) {
      var sg = st.stroke.segs, sp = st.stroke.pts;
      R.path(sp, sg, t);
    }
    st.mixes.forEach(function (m) { R.mixBadge(m.x, m.y, t); });
    R.house(st.hp, S.hitT);
    // 버기 분필 대장 (집 앞) + 소품
    var bx = 320, by = 398, raining = S.rainFx.length > 0 || S.eraseFx.length > 0 || (fc.wave === st.wave && st.phase === 'go' && !st.rained);
    R.buggi(bx, by, 50);
    if (raining) R.umbrellaProp(bx, by, 50, t); else R.chalkProp(bx, by, 50, t);
    // 분필 끝 ●
    if (!st.complete && !st.over) { var e = K.endPoint(st); R.endMark(e.x, e.y, t, S.mode === 'draw' && (S.hint > 0 || S.onboard || !st.stroke)); }
    if (S.onboard && st.wave === 1 && !st.stroke && st.b === 0) {   // 첫 판 안내: 점선 화살표
      c.setLineDash([6, 6]); c.lineDashOffset = -t * 20; c.strokeStyle = 'rgba(58,53,48,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(C.spawn.x + 16, C.spawn.y); c.bezierCurveTo(120, 220, 220, 420, C.home.x - 20, C.home.y); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
      var ph = (t * 0.5) % 1, hx = C.spawn.x + 16 + ph * 140, hy = C.spawn.y + Math.sin(ph * Math.PI) * -40;
      R.text('👆', hx, hy + 28, 26, U.pencil, 'center', 400);
    }
    for (i = 0; i < st.turrets.length; i++) R.turret(st.turrets[i], t);
    for (i = 0; i < st.mobs.length; i++) R.mob(st.mobs[i], t);
    for (i = 0; i < st.shots.length; i++) R.shot(st.shots[i]);
    // (v0.3.2) 포탑 명중 흰 번쩍임 (움직임 줄이기면 약하게)
    S.hitFx.forEach(function (h) { var a = (h.t / h.max) * (FEEL.reduce ? 0.4 : 0.9); c.beginPath(); c.arc(h.x, h.y, (h.big ? 14 : 11) + (1 - h.t / h.max) * 6, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; c.fill(); });
    S.rainFx.forEach(function (fx) { fx.list.forEach(function (o) { R.rainFall(o, fx.t / 0.6); }); });
    // 포탑 놓기 미리보기
    if (S.ghost && S.mode === 'turret' && !st.over) {
      var why = K.turretCheck(st, S.ghost.x, S.ghost.y), ok = why === 'ok' && st.tokens > 0;
      R.rangeRing(S.ghost.x, S.ghost.y, C.turrets[S.ttype].range, ok);
      R.turret({ x: S.ghost.x, y: S.ghost.y, type: S.ttype, rot: 0 }, t, true, ok);
    }
    var ringK = S.pickFlash && (S.pickFlash.id === 'scope' || S.pickFlash.id === 'rapid') ? Math.min(1, S.pickFlash.t) : 0;
    if ((S.mode === 'turret' || ringK) && !st.over) st.turrets.forEach(function (tu) { c.beginPath(); c.arc(tu.x, tu.y, C.turrets[tu.type].range * st.mods.range, 0, Math.PI * 2); c.strokeStyle = ringK ? 'rgba(224,72,62,' + (0.6 * ringK) + ')' : 'rgba(58,53,48,0.12)'; c.lineWidth = ringK ? 2 : 1; c.stroke(); });
    // 고른 강화 딱지 (판 오른쪽 위)
    st.picks.forEach(function (id, i) { var ax = axisOf(id), x = F.x + F.w - 24 - i * 26, y = F.y + 6; R.rr(c, x, y, 22, 22, 6); c.fillStyle = U.cream; c.fill(); c.lineWidth = 1.6; c.strokeStyle = PICK_COL[ax]; c.stroke(); drawIcon(cardOf(id).icon, x + 2, y + 2, 18); });
    // 데일리 딱지: 공식 첫 판(live) / 연습 (판 왼쪽 위)
    if (S.isDaily && !st.over) {
      var lab = S.official ? '● 첫 판 기록 중' : '연습 · 기록은 첫 판', lw = R.measure(lab, 11, 900) + 14;
      R.rr(c, F.x + 6, F.y + 6, lw, 20, 10); c.fillStyle = S.official ? 'rgba(224,72,62,0.92)' : 'rgba(58,53,48,0.55)'; c.fill();
      R.text(lab, F.x + 6 + lw / 2, F.y + 16.5, 11, '#FFFFFF', 'center', 900);
    }
    // 긴 길 서두름 딱지 (v0.3): 길이 길면 낙서가 빨라짐을 보여 줌
    if (st.hurry > 1.02 && !st.over) {
      var hl = '💨 긴 길 · 낙서 ×' + st.hurry.toFixed(1), hw = R.measure(hl, 11, 900) + 14, hy = F.y + (S.isDaily ? 30 : 6);
      R.rr(c, F.x + 6, hy, hw, 20, 10); c.fillStyle = 'rgba(91,107,128,0.85)'; c.fill();
      R.text(hl, F.x + 6 + hw / 2, hy + 10.5, 11, '#FFFFFF', 'center', 900);
    }
    // 펜 끝 (손가락보다 위)
    if (S.finger && st.stroke) {
      var f = S.finger;
      if (f.touch) { c.strokeStyle = 'rgba(58,53,48,0.35)'; c.lineWidth = 1.5; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.tx, f.ty + 6); c.stroke(); c.setLineDash([]); }
      c.beginPath(); c.arc(f.tx, f.ty, 7, 0, Math.PI * 2); c.fillStyle = R.COL[st.stroke.color]; c.fill(); c.lineWidth = 2; c.strokeStyle = U.pencil; c.stroke();
    }
  }
  function drawParts(dt) {
    for (var i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i]; p.life -= dt;
      if (p.life <= 0) { S.parts.splice(i, 1); continue; }
      var a = p.life / p.max;
      if (p.ring) { c.beginPath(); c.arc(p.x, p.y, p.r * (1.2 - a * 0.5), 0, Math.PI * 2); c.strokeStyle = p.col || 'rgba(244,143,177,0.9)'; c.globalAlpha = a; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1; continue; }
      if (p.arc) {   // 폴짝: 점선 포물선
        var mx = (p.x + p.tx) / 2, my = (p.y + p.ty) / 2 - 26;
        c.globalAlpha = a; c.setLineDash([3, 4]); c.strokeStyle = U.pencil; c.lineWidth = 1.6; c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo(mx, my, p.tx, p.ty); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; continue;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
      c.globalAlpha = Math.min(1, a * 1.5); c.fillStyle = p.col;
      if (p.star) { c.save(); c.translate(p.x, p.y); c.rotate(S.time * 4); R.starPath(c, p.size, p.size * 0.45); c.fill(); c.lineWidth = 1; c.strokeStyle = U.pencil; c.stroke(); c.restore(); }
      else if (p.sq) c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7); else { c.beginPath(); c.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    }
    for (i = S.pops.length - 1; i >= 0; i--) {
      var q = S.pops[i]; q.t += dt;
      if (q.t > 1) { S.pops.splice(i, 1); continue; }
      c.globalAlpha = 1 - Math.max(0, q.t - 0.6) / 0.4;
      if (q.size) {   // 처치 글자: 16px, 0.15초 동안 1.2배로 튀었다가 1배
        var sc = q.t < 0.15 ? 1 + 0.2 * Math.sin(Math.PI * q.t / 0.15) : 1;
        c.save(); c.translate(q.x, q.y - q.t * 14); c.scale(sc, sc); R.text(q.msg, 0, 0, q.size, q.col, 'center', 900, 4); c.restore();
      } else R.text(q.msg, q.x, q.y - q.t * 18, 14, q.col, 'center', 900, 4);
      c.globalAlpha = 1;
    }
  }
  function drawMenu() {
    c.fillStyle = 'rgba(58,53,48,0.45)'; c.fillRect(0, 0, C.W, C.H);
    R.rr(c, 40, 150, 280, 350, 18); c.fillStyle = U.paper; c.fill(); c.lineWidth = 2.4; c.strokeStyle = U.pencil; c.stroke();
    R.text('잠깐 쉬어요', 180, 184, 22, U.pencil, 'center', 900);
    btn('resume', 64, 210, 232, 50, '▶ 계속하기', { on: true, size: 18, weight: 900 });
    btn('restart', 64, 270, 232, 44, '처음부터', { size: 16 });
    btn('mute', 64, 324, 112, 44, A.isMuted() ? '🔇 소리 끔' : '🔊 소리', { size: 14 });
    btn('shake', 184, 324, 112, 44, S.shake === 'on' ? '흔들림 약하게' : '흔들림 끔', { size: 13 });
    btn('title', 64, 378, 232, 44, '첫 화면으로', { size: 15 });
    var r = G.home.draw(c, 64, 436, '게임랜드로', 232); S.buttons.push({ id: 'menuHome', x: r.x, y: r.y, w: r.w, h: r.h });
  }
  function drawResult() {
    var st = S.st, res = S.result, rec = res.rec, k = Math.min(1, res.t / 0.25);
    c.fillStyle = 'rgba(58,53,48,' + (0.4 * k) + ')'; c.fillRect(0, 0, C.W, C.H);
    c.save(); c.translate(180, 330); c.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); c.translate(-180, -330);
    R.rr(c, 20, 104, 320, 420, 20); c.fillStyle = U.paper; c.fill(); c.lineWidth = 2.6; c.strokeStyle = U.pencil; c.stroke();
    // 제목: 이김 = 초록, 짐 = 갈색 「웨이브 N까지 지켰어요」(N = 끝까지 지킨 웨이브)
    var kept = st.wave - 1;
    R.text(st.win ? '집을 지켰다!' : kept > 0 ? '웨이브 ' + kept + '까지 지켰어요' : '첫 웨이브에서 젖었어요', 180, 140, 24, st.win ? U.good : '#8A5A2B', 'center', 900);
    R.text(S.isDaily ? '오늘의 비 예보 ' + S.dailyDate.replace(/-/g, '.') + (res.official ? ' · 첫 판' : ' · 연습') : '연습 판', 180, 166, 13, U.pencil, 'center', 700);
    R.buggi(62, 240, 56); if (st.win) R.chalkProp(62, 240, 56, S.time); else R.umbrellaProp(62, 240, 56, S.time);
    R.text(String(st.score), 200, 236, 88, U.pencil, 'center', 900);
    R.text('점' + (res.newBest ? ' · 최고 기록!' : ' · 최고 ' + S.best), 200, 292, 13, U.pencil, 'center', 800);
    R.text('처치 ' + st.kills + ' + ♥ ' + st.hp + '×' + C.hpBonus + ' + 분필 절약 +' + st.chalkBonus, 180, 322, 14, U.pencil, 'center', 800);
    // 이모지 한 줄 (웨이브별 🟩 지킴 / 🟥 젖음 / ⬜ 못 감)
    R.text(G.share.grid(rec), 180, 358, 22, U.pencil, 'center', 400);
    R.text('💧×' + (rec.wet | 0) + ' · 남은 분필 ' + rec.chalk + '%', 180, 390, 14, U.pencil, 'center', 800);
    c.restore();
    // 「오늘의 첫 판」 도장 (빨강, −8°, 0.25초 쾅)
    if (res.official) {
      var sk = Math.min(1, Math.max(0, (res.t - 0.3) / 0.25));
      if (sk > 0) {
        var ss = 1.8 - 0.8 * (1 - Math.pow(1 - sk, 3));
        c.save(); c.translate(76, 290); c.rotate(-8 * Math.PI / 180); c.scale(ss, ss); c.globalAlpha = sk;
        R.rr(c, -48, -17, 96, 34, 8); c.lineWidth = 3; c.strokeStyle = U.bad; c.stroke();
        R.rr(c, -44, -13, 88, 26, 6); c.lineWidth = 1.2; c.stroke();
        R.text('오늘의 첫 판', 0, 1, 15, U.bad, 'center', 900);
        c.restore(); c.globalAlpha = 1;
        if (!res.stamped && sk >= 1) { res.stamped = true; A.place(); shake(); }
      }
    }
    if (S.isDaily) btn('share', 60, 414, 240, 46, res.official ? '📋 결과 복사' : '📋 첫 판 결과 복사', { on: true, size: 17, weight: 900 });
    btn('title', 60, 468, 116, 42, '첫 화면', { size: 14 });
    btn('restart', 184, 468, 116, 42, '↻ 다시', { size: 14 });
    homeBtn(12, 12);
    R.text(S.isDaily ? '다음 판부터는 연습 · 기록은 첫 판' : '「↻ 다시」를 누르면 한 판 더', 180, 552, 14, '#FFFFFF', 'center', 900, U.pencil);
  }
  // ───── 3택1 강화 (웨이브 2·4 끝) ─────
  var PICK_COL = { atk: '#E0483E', path: '#3D7FC2', rain: '#F48FB1' };
  var PICK_AX = { atk: '공격', path: '길·분필', rain: '비 대응' };
  function cardOf(id) { var o = null; ['atk', 'path', 'rain'].forEach(function (ax) { C.picks[ax].forEach(function (q) { if (q.id === id) o = q; }); }); return o; }
  function axisOf(id) { var a = null; ['atk', 'path', 'rain'].forEach(function (ax) { C.picks[ax].forEach(function (q) { if (q.id === id) a = ax; }); }); return a; }
  /** SVG 선 아이콘 (48×48, 잉크 선) — 이모지 대신 */
  var SVGI = {
    rapid: '<path d="M18 9l4.5 9 10 1.5-7.2 7 1.7 10L18 31.8 9 36.5l1.7-10L3.5 19.5l10-1.5z"/><path d="M34 14h10M36 22h8M34 30h10"/>',
    flame: '<path d="M24 5c2 8 11 12 11 23a11 11 0 0 1-22 0c0-6 3-9 5-12 1 4 3 6 5 6-2-6-1-12 1-17z"/><path d="M24 43a5 5 0 0 1-5-5c0-3 3-5 5-8 2 3 5 5 5 8a5 5 0 0 1-5 5z"/>',
    scope: '<circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="5"/><path d="M24 3v8M24 37v8M3 24h8M37 24h8"/>',
    chalk: '<path d="M6 32l22-22 8 8-22 22z"/><path d="M28 10l8 8"/><path d="M30 38h14M40 33l5 5-5 5"/>',
    eraser: '<path d="M8 30l16-16 14 14-10 10H16z"/><path d="M17 21l14 14"/><path d="M28 38h14"/>',
    box: '<path d="M7 18l17-8 17 8v18l-17 8-17-8z"/><path d="M7 18l17 8 17-8M24 26v18"/><path d="M15 10l-2-5M24 8V3M33 10l2-5"/>',
    umbrella: '<path d="M5 24a19 17 0 0 1 38 0c-3-2-6-2-9.5 0-3-2-6.5-2-9.5 0-3-2-6.5-2-9.5 0-3.5-2-6.5-2-9.5 0z"/><path d="M24 24v14a4 4 0 0 1-8 0"/><path d="M24 4v3"/>',
    bucket: '<path d="M10 20h28l-3 22H13z"/><path d="M10 20a14 8 0 0 1 28 0"/><path d="M20 6l-2 5M28 4l-2 5M36 7l-2 5"/>',
    puddle: '<ellipse cx="24" cy="36" rx="18" ry="6"/><path d="M14 36c3-2 6 2 10 0s7 2 10 0"/><path d="M16 8v8M24 4v10M32 8v8"/><path d="M10 22c4-3 8 3 12 0s8 3 12 0"/>',
    wet: '<path d="M17 6c-5 8-9 12-9 17a9 9 0 0 0 18 0c0-5-4-9-9-17z"/><path d="M34 22l2-6M40 28l6-2M34 34l5 5M28 14l-1-6"/><path d="M12 42h30"/>'
  };
  var iconImg = {};
  function drawIcon(name, x, y, size) {
    var im = iconImg[name];
    if (!im) {
      im = iconImg[name] = new Image();
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48" fill="none" stroke="#3A3530" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + SVGI[name] + '</svg>');
    }
    if (im.complete && im.naturalWidth) c.drawImage(im, x, y, size, size);
  }
  /** 줄 나누기 (띄어쓰기 기준, 한 낱말이 너무 길면 글자로). 최대 max 줄 (넘치면 마지막 줄 …) */
  function wrap(s, maxW, size, max) {
    var words = s.split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (R.measure(t, size, 700) <= maxW) { cur = t; return; }
      if (cur) lines.push(cur);
      cur = w;
      while (R.measure(cur, size, 700) > maxW && cur.length > 1) { var k = cur.length - 1; while (k > 1 && R.measure(cur.slice(0, k), size, 700) > maxW) k--; lines.push(cur.slice(0, k)); cur = cur.slice(k); }
    });
    if (cur) lines.push(cur);
    if (max && lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = lines[max - 1].replace(/.$/, '…'); }
    return lines;
  }
  /** 카드 (v0.3): 112×168, 간격 8px (논리 폭 360 안: 양옆 4px). 바탕 공격 #FDE3E0 · 길 #E1ECF8 · 비 #FCE4EE */
  var CW = 112, CH = 168, CG = 8, CY = 232;
  var PICK_BG = { atk: '#FDE3E0', path: '#E1ECF8', rain: '#FCE4EE' };
  function cardX(i) { return (C.W - (CW * 3 + CG * 2)) / 2 + i * (CW + CG); }
  function pickCard(i) {
    var st = S.st, P = S.pickUi;
    if (!st || st.phase !== 'pick' || !P || P.chosen >= 0 || P.t < 0.3) return;
    P.chosen = i; P.ct = 0; A.pick();
  }
  /** 고른 카드가 날아갈 자리 = 판 오른쪽 위 강화 딱지 칸 */
  function badgeXY(i) { return { x: F.x + F.w - 24 - i * 26 + 11, y: F.y + 6 + 11 }; }
  function drawPick(dt) {
    var st = S.st, P = S.pickUi, cards = st.pick.cards;
    P.t += dt; if (P.chosen >= 0) P.ct += dt;
    P.sc = P.sc || [1, 1, 1];
    c.fillStyle = 'rgba(58,53,48,0.5)'; c.fillRect(0, 0, C.W, C.H);
    R.text('웨이브 ' + st.pick.after + ' 지켰다! 하나 골라요', 180, 192, 18, '#FFFFFF', 'center', 900, U.pencil);
    R.text('다음 웨이브부터 판 끝까지', 180, 216, 13, '#FFFFFF', 'center', 800, U.pencil);
    var m = S.mouse;
    for (var i = 0; i < 3; i++) {
      var q = cards[i], k = Math.max(0, Math.min(1, (P.t - i * 0.08) / 0.3)), e = 1 - Math.pow(1 - k, 3);
      if (k <= 0) continue;
      var x = cardX(i), y = CY + (1 - e) * 60, col = PICK_COL[q.axis], dim = P.chosen >= 0 && P.chosen !== i;
      // 호버/누름 1.06배 (120ms 로 따라감)
      var hov = P.chosen < 0 && m && m.x >= x && m.x <= x + CW && m.y >= CY && m.y <= CY + CH, want = (P.chosen === i || hov) ? 1.06 : 1;
      P.sc[i] += Math.max(-dt / 0.12 * 0.06, Math.min(dt / 0.12 * 0.06, want - P.sc[i]));
      var sc = P.sc[i], cx = x + CW / 2, cy = y + CH / 2, fly = 0;
      if (P.chosen === i && P.ct > 0.35) {   // 동그라미 뒤 위 칸(강화 딱지)으로 날아감
        fly = Math.min(1, (P.ct - 0.35) / 0.3); var fe = fly * fly * (3 - 2 * fly), b = badgeXY(st.picks.length);
        cx += (b.x - cx) * fe; cy += (b.y - cy) * fe; sc *= 1 - 0.8 * fe;
      }
      c.save(); c.globalAlpha = e * (dim ? 0.5 * Math.max(0, 1 - P.ct / 0.4) + 0.05 : 1);
      c.translate(cx, cy); c.rotate((i - 1) * 2 * Math.PI / 180 * (1 - fly)); c.scale(sc, sc); c.translate(-CW / 2, -CH / 2);
      R.rr(c, 0, 3, CW, CH, 12); c.fillStyle = 'rgba(58,53,48,0.3)'; c.fill();
      R.rr(c, 0, 0, CW, CH, 12); c.fillStyle = PICK_BG[q.axis]; c.fill();
      c.save(); R.rr(c, 0, 0, CW, CH, 12); c.clip(); c.fillStyle = col; c.fillRect(0, 0, CW, 22); c.restore();
      R.rr(c, 0, 0, CW, CH, 12); c.lineWidth = 2.6; c.strokeStyle = '#3A3530'; c.stroke();
      c.beginPath(); c.moveTo(0, 22); c.lineTo(CW, 22); c.lineWidth = 2; c.stroke();
      R.text(PICK_AX[q.axis] + (q.again ? ' · 한 번 더' : ''), CW / 2, 12, 11, '#FFFFFF', 'center', 900, '#3A3530');
      drawIcon(q.icon, CW / 2 - 19, 28, 38);
      R.text(q.num || '', CW / 2, 84, 20, col === '#F48FB1' ? '#C2185B' : col, 'center', 900, 4);
      R.text(q.name, CW / 2, 107, 15, U.pencil, 'center', 900);
      wrap(q.desc, CW - 12, 12, 3).forEach(function (ln, j) { R.text(ln, CW / 2, 127 + j * 15, 12, U.pencil, 'center', 700); });
      if (P.chosen === i && fly < 1) {   // 고르면 크레용 동그라미 (0.35초 동안 그려짐)
        var pr = Math.min(1, P.ct / 0.35);
        c.beginPath(); c.ellipse(CW / 2, CH / 2, CW / 2 + 7, CH / 2 + 7, -0.08, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2.1 * pr);
        c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); c.lineCap = 'butt';
      }
      c.restore();
      if (P.chosen < 0) S.buttons.push({ id: 'pick' + i, x: x, y: CY, w: CW, h: CH });
    }
    R.text('1 · 2 · 3 키로도 골라요', 180, CY + CH + 24, 12, '#FFFFFF', 'center', 800, U.pencil);
    if (P.chosen >= 0 && P.ct >= 0.68) { var ix = P.chosen; S.pickUi = null; K.choose(st, ix); events(); }
  }

  /** v0.3.1: 카드 단계에도 오른쪽 위 Ⅱ (일시정지 열기 — 닫기는 메뉴의 「▶ 계속하기」) */
  function pickPauseBtn() {   // HUD Ⅱ 와 같은 자리·같은 그림
    c.beginPath(); c.arc(30, 30, 21, 0, Math.PI * 2); c.fillStyle = U.cream; c.fill(); c.lineWidth = 2; c.strokeStyle = U.pencil; c.stroke();
    c.fillStyle = U.pencil; c.fillRect(23, 21, 5, 18); c.fillRect(32, 21, 5, 18);
    S.buttons.push({ id: 'pause', x: 8, y: 8, w: 44, h: 44 });
  }
  function drawToast(dt) {
    if (!S.toast) return;
    S.toast.t -= dt; if (S.toast.t <= 0) { S.toast = null; return; }
    var a = Math.min(1, S.toast.t / 0.3, (S.toast.max - S.toast.t) / 0.15 + 0.2);
    c.globalAlpha = a;
    var w = Math.min(344, R.measure(S.toast.msg, 14, 800) + 28), y = S.screen === 'play' ? F.y + 10 : 62;
    R.rr(c, 180 - w / 2, y, w, 34, 17); c.fillStyle = 'rgba(58,53,48,0.9)'; c.fill();
    R.text(S.toast.msg, 180, y + 18, 14, '#FFFFFF', 'center', 800);
    c.globalAlpha = 1;
  }

  // ───── 루프 ─────
  var last = 0, fpsAcc = 0, fpsN = 0;
  function frame(rdt) {
    // (v0.3.2) 히트스톱: 게임 시간·연출이 잠깐(≤60ms) 멈춤. 손가락 입력(그리기·버튼)은 input.js 가 바로 처리 → 막지 않음
    var dt = S.paused ? rdt : FEEL.step(rdt);
    // (v0.3.3) 명중 번쩍임은 일시정지·탭 숨김 중엔 그대로 (멈춘 화면에서 사라지지 않게) — 다시 움직이면 이어서 줄어듦
    if (!S.paused && !document.hidden) for (var hf = S.hitFx.length - 1; hf >= 0; hf--) { S.hitFx[hf].t -= rdt; if (S.hitFx[hf].t <= 0) S.hitFx.splice(hf, 1); }
    S.time += dt;
    var st = S.st;
    if (S.screen === 'play' && st) {
      if (!S.paused && !document.hidden) {
        var n = Math.max(1, Math.ceil(dt / (1 / 60)));
        if (dt > 0) for (var i = 0; i < n; i++) K.step(st, dt / n);
        events();
        if (S.result) S.result.t += dt;
        for (var j = S.rainFx.length - 1; j >= 0; j--) { S.rainFx[j].t += dt; if (S.rainFx[j].t > 0.6) S.rainFx.splice(j, 1); }
        eraseStep(dt);
        if (S.tint) { S.tint.t += dt; if (S.tint.t > 0.4) S.tint = null; }
        if (S.hint > 0) S.hint -= dt;
        if (S.hitT > 0) S.hitT -= dt;
        if (S.pickFlash) { S.pickFlash.t -= dt; if (S.pickFlash.t <= 0) S.pickFlash = null; }
      }
    }
    if (S.shakeT > 0) S.shakeT = Math.max(0, S.shakeT - dt);
    R.begin(); c = R.ctx(); S.buttons = [];
    var sx = 0;
    if (S.shakeT > 0 && S.shake === 'on') sx = Math.sin(S.shakeT * Math.PI * 2 * 18) * C.shakeMax * (S.shakeT / (C.shakeMs / 1000));
    if (S.screen === 'title') drawTitle();
    else if (S.screen === 'buggiShot') {   // 테스트 전용: 버기 + 소품 확대 (주인 확인용 스샷)
      R.buggi(180, 330, 260);
      if (S.shotProp === 'umbrella') R.umbrellaProp(180, 330, 260, 0); else R.chalkProp(180, 330, 260, 0);
      R.text(S.shotProp === 'umbrella' ? '소품: 작은 우산 (비 올 때)' : '소품: 분필 한 자루', 180, 560, 18, U.pencil, 'center', 900);
    }
    else if (S.screen === 'play' && st) {
      if (sx) R.shift(sx, 0);
      drawField(); drawParts(S.paused ? 0 : dt);
      if (sx) R.shift(0, 0);
      drawHud(); drawBar();
      if (S.result) { S.buttons = []; drawResult(); }   // 겹친 창 아래 단추는 눌리지 않게
      else if (S.menu) { S.buttons = []; drawMenu(); }
      else if (st.phase === 'pick' && S.pickUi) { S.buttons = []; drawPick(S.paused ? 0 : dt); pickPauseBtn(); }
    }
    drawToast(dt);
  }
  function loop(ts) {
    var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
    last = ts;
    if (dt > 0) { fpsAcc += dt; fpsN++; if (fpsAcc >= 1) { S.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; } }
    frame(dt);
    if (G.debug) G.debug.frames++;
    requestAnimationFrame(loop);
  }

  function boot() {
    var cv = document.getElementById('game');
    R.init(cv); c = R.ctx();
    window.addEventListener('resize', R.resize);
    G.input.attach(cv);
    document.addEventListener('visibilitychange', function () { if (document.hidden) autoPause(); });
    window.addEventListener('blur', autoPause);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pagehide', abandonOfficial);   // 공식 판 중 창 닫기·게임랜드로 = 0점 공식 판
    settleStale();
    requestAnimationFrame(loop);
    if (/^#daily$/.test(window.location.hash || '')) {
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* 무시 */ }
      start(true);
    }
  }

  // 테스트용 (file://·localhost·127.0.0.1 에서만)
  var host = (window.location && window.location.hostname) || '';
  if (window.location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1') {
    G.debug = {
      frames: 0, starts: 0, autoPaused: 0, S: S, K: K, press: press, start: start, feel: FEEL, events: function () { events(); },
      fps: function () { return S.fps; },
      /** 3택1 카드 고르기 (테스트): 화면 연출 없이 바로 */
      pick: function (i) { var st = S.st; if (st && st.phase === 'pick') { S.pickUi = null; K.choose(st, i); events(); return true; } return false; },
      buggiShot: function (prop) { S.screen = 'buggiShot'; S.shotProp = prop; S.toast = null; },
      /** 게임 시간 sec 만큼 빨리 돌리기 (그리기 단계 포함) */
      ff: function (sec) { var st = S.st; if (!st) return; var n = Math.round(sec * 60); for (var i = 0; i < n && !st.over; i++) { K.step(st, 1 / 60); events(); } events(); },
      /** 논리 좌표 → 화면(CSS) 좌표 */
      toScreen: function (x, y) { var s = Math.min(innerWidth / 360, innerHeight / 640), ox = (innerWidth - 360 * s) / 2, oy = (innerHeight - 640 * s) / 2; return [ox + x * s, oy + y * s]; }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* 11번 버기 스포츠 대회 — 시작·입력·고정 스텝 루프·화면 흐름.
 * 열자마자 오늘의 대회 첫 종목(높이뛰기)이 준비되어 있어 첫 탭 한 번에 시작(메뉴 없음).
 * 입력층: isTrusted 아닌 이벤트 무시 · 멀티터치 손가락별 pointerdown 1번 · pointercancel 은 놓기 없이 지움 · keydown e.repeat 무시 · e.code 사용.
 * 손맛: 발 구르기 멈춤 50ms · 스톤 충돌 멈춤 40ms + "딱" · 결승선 사진 판정 0.3초 · 기록 갱신 숫자 팝 220ms + 오음음계 3음 ·
 *       슬로(0.25배 600ms · 1.15배)는 신기록이거나 바에 아슬아슬할 때만, 탭하면 바로 건너뜀. 흔들림 ≤2px · 끄기, 흰 번쩍임 간격 ≥350ms(≤3Hz). */
(function () {
  'use strict';
  var G = window.G, CF = G.CONFIG, ST = G.storage, SND = G.sound, R = G.R, M = G.MEET, D = G.daily;
  var cv = document.getElementById('game'), g = cv.getContext('2d');
  var F = G.feel = window.BuggiFeel ? window.BuggiFeel.create({ stopMax: 0.06 }) : { step: function (d) { return d; }, hitstop: function () {}, flash: function () {}, flashAlpha: function () { return 0; }, stopping: function () { return false; } };

  var S = G.S = {
    screen: 'event', meet: null, evId: 'hj', st: null, time: 0, buttons: [], paused: false, shake: ST.getShake(), crowd: ST.getCrowd(), mode: ST.getMode(),
    input: { hold: false, dragging: false, flashSide: null, flashAt: -9 }, best: ST.getBest(), daily: null, todayMod: null, resultInfo: null, standings: null,
    slowUntil: 0, slowZoom: 1, slowFocus: null, photo: 0, shakeT: 0, shakeAmp: 0, shakeOff: [0, 0], lastFlash: -9, firstInputAt: null, loadAt: performance.now(),
    restartMs: [], log: []
  };
  SND.crowdOn = S.crowd === 'on';

  /* ───── 화면 크기 (논리 360×640 가운데 맞춤, DPR ≤3) ───── */
  var view = { sc: 1, ox: 0, oy: 0 };
  function resize() {
    var w = innerWidth, h = innerHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    view.sc = Math.min(w / CF.W, h / CF.H); view.ox = (w - CF.W * view.sc) / 2; view.oy = (h - CF.H * view.sc) / 2; view.dpr = dpr;
  }
  addEventListener('resize', resize); resize();
  function toLogic(cx, cy) { return [(cx - view.ox) / view.sc, (cy - view.oy) / view.sc]; }

  /* ───── 대회 · 종목 시작 ───── */
  function todayMeet(forcePractice) {
    var date = D.today();
    S.daily = ST.getDaily(date); S.todayMod = D.modFor(date);
    var official = !forcePractice && S.daily.tries === 0;
    return M.create({ date: date, official: official, seed: D.seedFor(date) + (official ? 0 : (S.daily.tries + 1) * 7919), mod: S.todayMod, at: Date.now() });
  }
  function startMeet(m) { S.meet = m; S.meet.idx = 0; S.meetCounted = false; startEvent(m.order[0]); }
  function ghostFor(id) { var gh = ST.getGhost(id); if (id === 'hj') return S.best.hj ? { score: S.best.hj.score } : null; return gh; }
  function startEvent(id) {
    var t0 = performance.now();
    S.evId = id; S.screen = 'event'; S.paused = false;
    var tries = (S.meet.tries[id] || 0), seed = id === 'cu' ? S.meet.seed : (S.meet.seed ^ Math.imul(tries + 1, 0x9E3779B1)) >>> 0;
    S.st = G.EV[id].init(seed, M.optsFor(S.meet, id, { mode: S.mode, ghost: ghostFor(id) }));
    S.rivalsSp = S.meet.rivals.map(function (r) { return { look: r.look, T: r.rec.sp }; });
    S.acc = 0; S.slowUntil = 0; S.slowZoom = 1; S.photo = 0; S.endT = null; pending.steps.length = 0; pending.press = false; pending.rub = 0; pending.throwIt = false;
    S.input.dragging = false; kb.charge = false;
    var rv = S.st.relayV || S.st.relay || 0;
    S.relayNote = rv ? { t: S.time, text: '📣 응원 릴레이! ' + (id === 'sp' ? '출발 부스트' : '스위핑 +' + Math.round(rv * 100) + '%') } : null;
    S.lastStart = performance.now() - t0;
  }
  function finishEvent() {
    var id = S.evId, E = G.EV[id], res = E.result(S.st), meet = S.meet, prevBest = S.best[id] && S.best[id].score;
    var first = !meet.first[id];
    M.record(meet, id, res);
    ST.bump(id);
    var ghost = id === 'sp' ? S.st.samples.slice(0, 400) : id === 'cu' ? S.st.stones.filter(function (s) { return s.kind === 'mine' && !s.out; }).map(function (s) { return [Math.round(s.x), Math.round(s.y)]; }) : { score: res.score };
    var isBest = ST.setBest(id, res.score, ghost);
    S.best = ST.getBest();
    // 오늘의 기록 도전: 첫 대회의 첫 시도만 공식, 그 뒤 연습
    if (!meet.practice) {
      var d = ST.getDaily(meet.date);
      if (meet.official && first) d.off[id] = { score: res.score };
      else { var pr = d.prac[id]; if (!pr || M.better(id, res.score, pr.score)) d.prac[id] = { score: res.score }; }
      if (meet.official && CF.order.every(function (k) { return d.off[k]; })) d.done = true;
      ST.setDaily(d); S.daily = d;
    }
    var m = M.medal(id, res.score);
    S.resultInfo = { t0: S.time, score: res.score, text: res.text, medal: m, gap: M.gap(id, res.score), isBest: isBest && prevBest != null, firstBest: isBest, best: S.best[id] && S.best[id].score, react: res.react, mode: S.st.mode, official: meet.official && first };
    S.screen = 'result';
    if (isBest && prevBest != null) { SND.record(); }
    else if (m) SND.medal();
    if (m === 'gold') SND.crowd(true);
    S.log.push({ id: id, score: res.score, medal: m, best: isBest });
  }
  function nextFromResult() {
    var meet = S.meet;
    if (meet.practice) { toMenu(); return; }
    if (meet.idx < meet.order.length - 1) { meet.idx++; startEvent(meet.order[meet.idx]); return; }
    // 시상식
    S.standings = M.standings(meet); S.screen = 'podium'; S.podiumT0 = S.time;
    SND.fanfare(); SND.crowd(true);
    ST.bumpMeet(); ST.setOnboard();
  }
  function retry() {
    var t0 = performance.now();
    startEvent(S.evId);
    S.restartMs.push(performance.now() - t0);
  }
  function toMenu() { S.screen = 'menu'; S.paused = false; S.daily = ST.getDaily(D.today()); S.todayMod = D.modFor(D.today()); S.best = ST.getBest(); }
  function goHome() { G.home.press(function () { location.href = '../../index.html'; }); }
  function copyShare() {
    var d = S.screen === 'podium' && S.meet && S.meet.date ? ST.getDaily(S.meet.date) : S.daily;
    var offOk = d && d.off && Object.keys(d.off).length;
    var txt = offOk ? D.shareText(d.date, d.off, false) : D.shareText(S.meet.date, S.meet.res, true);
    S.lastShare = txt; S.copiedAt = S.time;
    var ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).catch(function () { fallback(txt); }); ok = true; } } catch (e) { /* 아래 */ }
    if (!ok) fallback(txt);
    if (G.debug) G.debug.lastCopy = txt;
  }
  function fallback(txt) { try { var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); } catch (e) { /* 무시 */ } }
  function toggleShake() { S.shake = S.shake === 'on' ? 'off' : 'on'; ST.setShake(S.shake); if (S.shake === 'on') shake(2); }
  function shake(a) { if (S.shake !== 'on') return; a = Math.min(CF.feel.shakeMax, a); S.shakeAmp = S.shakeT > 0 ? Math.min(CF.feel.shakeMax, Math.max(S.shakeAmp, a) + Math.min(S.shakeAmp, a) * 0.3) : a; S.shakeT = 0.12; }
  function flash(sec) { var t = performance.now(); if (t - S.lastFlash < CF.feel.flashGapMs) return false; S.lastFlash = t; F.flash(sec || 0.08); S.flashN = (S.flashN || 0) + 1; return true; }

  /* ───── 단추 ───── */
  function press(id) {
    S.pressBtn = id; S.pressAt = S.time; SND.tick();
    switch (id) {
      case 'home': goHome(); break;
      case 'gohome': goHome(); break;
      case 'mute': SND.toggleMute(); break;
      case 'pause': S.paused = true; break;
      case 'resume': S.paused = false; break;
      case 'again': S.paused = false; retry(); break;
      case 'next': nextFromResult(); break;
      case 'tomenu': case 'menu': toMenu(); break;
      case 'meet': startMeet(todayMeet(false)); break;
      case 'again_meet': startMeet(todayMeet(false)); break;
      case 'share': copyShare(); break;
      case 'shake': toggleShake(); break;
      case 'crowd': S.crowd = S.crowd === 'on' ? 'off' : 'on'; ST.setCrowd(S.crowd); SND.crowdOn = S.crowd === 'on'; if (SND.crowdOn) SND.crowd(false); break;
      case 'mode': S.mode = S.mode === 'hold' ? 'tap' : 'hold'; ST.setMode(S.mode); break;
      case 'spin': if (S.st && S.st.aim) S.st.aim.spin = -S.st.aim.spin; break;
      default:
        if (/^prac_/.test(id)) { var ev = id.slice(5); S.meet = M.create({ date: D.today(), official: false, seed: (Date.now() & 0xffffff) + 1, practice: ev }); S.meet.idx = 0; startEvent(ev); }
    }
  }
  function hitBtn(x, y) { for (var i = S.buttons.length - 1; i >= 0; i--) { var b = S.buttons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id; } return null; }

  /* ───── 입력 → 종목 입력 (고정 스텝마다 한 번에 넘김) ───── */
  var pointers = {}, pending = { steps: [], press: false, rub: 0, throwIt: false, aim: null }, kb = { left: false, right: false, charge: false, chargeT: 0, space: false, hold: false };
  function anyHold() { for (var k in pointers) if (pointers[k].game) return true; return kb.hold; }
  function markFirst() { if (S.firstInputAt == null) S.firstInputAt = performance.now() - S.loadAt; }
  function gameDown(x, y, p) {
    markFirst();
    if (S.slowUntil && S.time < S.slowUntil) { endSlow(); return; }   // 슬로는 탭으로 건너뜀 (이 탭은 종목 입력으로 안 감)
    var id = S.evId, st = S.st;
    if (id === 'sp') {
      var side = S.mode === 'hold' ? 'A' : x < 180 ? 'L' : 'R';
      pending.steps.push(side); S.input.flashSide = side; S.input.flashAt = S.time;
    } else if (id === 'cu' && st.phase === 'aim') { p.drag = [x, y]; S.input.dragging = true; }
    pending.press = true;
  }
  function gameMove(p, x, y) {
    if (S.evId === 'cu' && S.st) {
      var st = S.st;
      if (st.phase === 'aim' && p.drag) {
        var dx = x - p.drag[0], dy = y - p.drag[1];
        var pw = Math.max(0, Math.min(1, Math.sqrt(dx * dx + Math.max(0, dy) * Math.max(0, dy)) / 150)) * (dy > 0 ? 1 : 0.3);
        st.aim.power = pw; st.aim.ang = G.U.clamp(Math.atan2(-dx, Math.max(8, dy)), -CF.cu.angMax, CF.cu.angMax);
      } else if (st.phase === 'slide' && p.last) { var mx = x - p.last[0], my = y - p.last[1]; pending.rub += Math.sqrt(mx * mx + my * my); }
    }
    p.last = [x, y];
  }
  function gameUp(p) {
    if (S.evId === 'sp' && S.mode === 'hold') { pending.steps.push('A'); }
    if (S.evId === 'cu' && S.st && S.st.phase === 'aim' && p.drag) { p.drag = null; S.input.dragging = false; if (S.st.aim.power > 0.08) pending.throwIt = true; }
  }
  function onDown(e) {
    if (!e.isTrusted) return;
    e.preventDefault();
    SND.unlock();
    if (pointers[e.pointerId]) return;   // 손가락마다 한 번
    var q = toLogic(e.clientX, e.clientY), p = { x: q[0], y: q[1], last: q, game: false };
    pointers[e.pointerId] = p;
    var b = hitBtn(q[0], q[1]);
    if (b) { p.btn = b; press(b); return; }
    if (S.paused) return;
    if (S.screen === 'event' && q[1] > CF.hud) { p.game = true; gameDown(q[0], q[1], p); }
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
  }
  function onMove(e) { if (!e.isTrusted) return; var p = pointers[e.pointerId]; if (!p || !p.game) return; var q = toLogic(e.clientX, e.clientY); gameMove(p, q[0], q[1]); }
  function onUp(e) { if (!e.isTrusted) return; var p = pointers[e.pointerId]; if (!p) return; delete pointers[e.pointerId]; if (p.game && !S.paused && S.screen === 'event') gameUp(p); }
  function onCancel(e) { var p = pointers[e.pointerId]; if (p && p.drag) S.input.dragging = false; delete pointers[e.pointerId]; }   // 놓기(발) 없이 지움
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onCancel);
  cv.addEventListener('lostpointercapture', function (e) { if (pointers[e.pointerId]) onCancel(e); });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  addEventListener('keydown', function (e) {
    if (!e.isTrusted) return;
    var c = e.code;
    if (c === 'KeyM') { if (!e.repeat) SND.toggleMute(); return; }
    if (c === 'Escape' || c === 'KeyP') { if (!e.repeat && S.screen === 'event') S.paused = !S.paused; return; }
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'Enter'].indexOf(c) >= 0) e.preventDefault();
    if (e.repeat) return;   // 누르고 있는 자동 반복 무시
    SND.unlock();
    if (S.paused) { if (c === 'Space' || c === 'Enter') S.paused = false; return; }
    if (S.screen === 'result') { if (c === 'Space' || c === 'KeyR') press('again'); else if (c === 'Enter' || c === 'ArrowRight') press('next'); return; }
    if (S.screen !== 'event') { if (c === 'Enter' || c === 'Space') { if (S.screen === 'podium') press('menu'); else press('meet'); } return; }
    markFirst();
    if (S.slowUntil && S.time < S.slowUntil) { endSlow(); return; }
    var id = S.evId, st = S.st;
    if (id === 'hj') { if (c === 'Space' || c === 'ArrowUp' || c === 'Enter') { kb.hold = true; pending.press = true; } }
    else if (id === 'sp') {
      if (S.mode === 'hold') { if (c === 'Space' || c === 'Enter') { kb.hold = true; pending.steps.push('A'); } }
      else if (c === 'ArrowLeft' || c === 'KeyA') { pending.steps.push('L'); S.input.flashSide = 'L'; S.input.flashAt = S.time; }
      else if (c === 'ArrowRight' || c === 'KeyD') { pending.steps.push('R'); S.input.flashSide = 'R'; S.input.flashAt = S.time; }
      pending.press = true;
    } else if (id === 'cu') {
      if (st.phase === 'aim') {
        if (c === 'ArrowLeft') kb.left = true; else if (c === 'ArrowRight') kb.right = true;
        else if (c === 'Space') { kb.charge = true; kb.chargeT = 0; st.aim.power = 0; }
        else if (c === 'ArrowUp' || c === 'ArrowDown') st.aim.spin = -st.aim.spin;
      } else if (st.phase === 'slide' && c === 'Space') pending.rub += CF.cu.keyRub;
      else pending.press = true;
    }
  });
  addEventListener('keyup', function (e) {
    if (!e.isTrusted) return;
    var c = e.code;
    if (c === 'ArrowLeft') kb.left = false; if (c === 'ArrowRight') kb.right = false;
    if (c === 'Space' || c === 'ArrowUp' || c === 'Enter') {
      if (S.screen === 'event' && S.evId === 'sp' && S.mode === 'hold' && kb.hold && c !== 'ArrowUp') pending.steps.push('A');
      kb.hold = false;
      if (kb.charge && S.evId === 'cu' && S.st && S.st.phase === 'aim') { kb.charge = false; if (S.st.aim.power > 0.05) pending.throwIt = true; }
    }
  });
  function pause() { if (S.screen === 'event' && S.st && S.st.started && !S.st.done) S.paused = true; pointers = {}; kb.hold = false; kb.charge = false; }
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
  addEventListener('blur', pause);

  /* ───── 종목 이벤트 → 손맛 ───── */
  function endSlow() { S.slowUntil = 0; S.slowZoom = 1; }
  function slow(focus) { S.slowUntil = S.time + CF.slow.ms / 1000; S.slowZoom = CF.slow.zoom; S.slowFocus = focus; S.slowN = (S.slowN || 0) + 1; }
  function handle(ev) {
    var id = S.evId, st = S.st;
    switch (ev.type) {
      case 'run': SND.ready(); break;
      case 'takeoff': F.hitstop(CF.feel.takeoffStop); SND.takeoff(); S.lastStop = { k: 'takeoff', sec: CF.feel.takeoffStop, at: performance.now() }; break;
      case 'arch': if (ev.good) SND.arch(); break;
      case 'clear': case 'knock': {
        var rec = ev.type === 'clear' && S.best.hj && st.bar > S.best.hj.score;   // 신기록 = 전 기록이 있을 때만 (처음 하는 사람은 매번 슬로가 걸리지 않게)
        if (ev.near || rec) slow([G.EV.hj.layout.barX() + 12, G.EV.hj.layout.sy(st.bar)]);
        if (ev.type === 'knock') { SND.knock(); shake(2); } else SND.crowd(false);
        break;
      }
      case 'land': SND.land(); if (!ev.ok) shake(1.5); break;
      case 'late': SND.knock(); break;
      case 'signal': SND.clapper(); S.signalAt = performance.now(); break;
      case 'false': SND.warn(); shake(1); break;
      case 'step': SND.step(ev.kind, ev.streak); break;
      case 'extra': break;
      case 'finish': S.photo = S.time; flash(0.08); SND.crowd(true);
        if (S.best.sp && ev.time < S.best.sp.score) slow([104, 420]);
        break;
      case 'throw': SND.slide(); break;
      case 'hit': { var pw = Math.min(1, ev.power / 380); F.hitstop(CF.feel.stoneStop); SND.hit(pw); if (pw > 0.35) shake(1 + pw); S.lastStop = { k: 'stone', sec: CF.feel.stoneStop, p: pw, at: performance.now() }; break; }
      case 'targetOut': SND.crowd(false); break;
      case 'rest': if (ev.n >= CF.cu.throws && S.best.cu && ev.score > S.best.cu.score) slow([180, 200]); break;
    }
  }

  /* ───── 루프 ───── */
  var last = performance.now();
  function frame(now) {
    var rdt = Math.min(0.05, (now - last) / 1000); last = now;
    S.time += rdt;
    if (!S.paused && S.screen === 'event' && S.st) {
      var dt = F.step(rdt);
      if (S.slowUntil && S.time >= S.slowUntil) endSlow();
      if (S.slowUntil) dt *= CF.slow.scale;
      if (S.photo && S.time - S.photo < CF.feel.photoSec) dt = 0;   // 사진 판정 0.3초 멈춤
      var E = G.EV[S.evId], st = S.st;
      // PC 컬링 조준·세기
      if (S.evId === 'cu' && st.phase === 'aim') {
        if (kb.left) st.aim.ang = Math.max(-CF.cu.angMax, st.aim.ang - 0.35 * rdt);
        if (kb.right) st.aim.ang = Math.min(CF.cu.angMax, st.aim.ang + 0.35 * rdt);
        if (kb.charge) { kb.chargeT += rdt; var ph = (kb.chargeT / 1.2) % 2; st.aim.power = ph < 1 ? ph : 2 - ph; }
      }
      S.acc += dt;
      var n = 0;
      while (S.acc >= CF.dt && n < 12) {
        var inp = { hold: anyHold(), press: pending.press, steps: pending.steps.splice(0), rub: pending.rub, throwIt: pending.throwIt };
        pending.press = false; pending.rub = 0; pending.throwIt = false;
        if (G.debug && G.debug.botOn) { var bi = E.bot(st, G.debug.botSk, G.debug.botR); inp = bi; }
        E.step(st, CF.dt, inp);
        for (var i = 0; i < st.events.length; i++) handle(st.events[i]);
        st.events.length = 0;
        S.acc -= CF.dt; n++;
      }
      if (n >= 12) S.acc = 0;
      if (st.done) {
        if (S.endT == null) S.endT = S.time;
        var wait = S.evId === 'sp' ? 0.9 : S.evId === 'cu' ? 0.6 : 0.15;
        if (S.time - S.endT >= wait && !(S.slowUntil && S.time < S.slowUntil)) finishEvent();
      }
    }
    // 흔들림 (사인 오프셋, ≤2px, 120ms 감쇠)
    if (S.shakeT > 0) { S.shakeT = Math.max(0, S.shakeT - rdt); var k = S.shakeT / 0.12, a = S.shakeAmp * k; S.shakeOff = [Math.sin(S.time * 90) * a, Math.cos(S.time * 77) * a * 0.6]; S.lastShake = Math.max(Math.abs(S.shakeOff[0]), Math.abs(S.shakeOff[1])); } else S.shakeOff = [0, 0];
    S.input.hold = anyHold();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.fillStyle = CF.pal.paper; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(view.dpr * view.sc, 0, 0, view.dpr * view.sc, view.dpr * view.ox, view.dpr * view.oy);
    R.frame(g, S);
    requestAnimationFrame(frame);
  }

  // 시작: 오늘의 대회 첫 종목이 바로 준비됨
  startMeet(todayMeet(false));
  // 대회 첫 입력에서 오늘 도전 횟수 +1 (페이지만 열고 나가면 공식 기회를 쓰지 않음)
  var triesHook = setInterval(function () {
    if (S.meet && !S.meet.practice && !S.meetCounted && S.st && S.st.started) {
      S.meetCounted = true; var d = ST.getDaily(S.meet.date); d.tries = (d.tries | 0) + 1; ST.setDaily(d); S.daily = d;
    }
  }, 100);
  requestAnimationFrame(frame);

  /* ───── 시험 훅 (file://·localhost 에서만) ───── */
  if (D.isDev()) {
    G.debug = {
      S: S, press: press, startEvent: startEvent, finishEvent: finishEvent, retry: retry, toMenu: toMenu, startMeet: startMeet, todayMeet: todayMeet, copyShare: copyShare,
      bot: function (skill, on) { G.debug.botOn = on !== false; G.debug.botSk = skill; G.debug.botR = G.U.rng(12345); },
      view: view, pointers: function () { return Object.keys(pointers).length; }, pending: pending, lastCopy: null, triesHook: triesHook, flash: flash
    };
  }
})();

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
    onboard: !store.isOnboarded(), hint: 0, best: store.getBest(), shotSnd: 0, fps: 60
  };

  function today() { return G.daily.today(); }
  function toast(msg, sec) { S.toast = msg ? { msg: msg, t: sec || 1.8, max: sec || 1.8 } : null; }
  function shake() { if (S.shake === 'on') S.shakeT = C.shakeMs / 1000; }
  function goHub() { window.location.href = C.hubUrl; }

  // ───── 판 시작 ─────
  function start(daily) {
    var seed, date = today();
    if (daily) {
      seed = G.daily.seedFor(date);
      var d = store.getDaily(date); d.tries++; store.setDaily(d);
    } else seed = (Math.random() * 4294967296) >>> 0 || 7;
    S.isDaily = !!daily; S.dailyDate = daily ? date : null;
    S.st = K.newGame(seed, { firstTime: !store.isOnboarded(), daily: daily ? date : null });
    S.screen = 'play'; S.mode = 'draw'; S.color = 'w'; S.ttype = 'basic'; S.paused = false; S.menu = false; S.result = null;
    S.parts.length = 0; S.pops.length = 0; S.rainFx.length = 0; S.finger = null; S.ghost = null; S.hint = 0;
    G.input.cancel();
    if (K.rainFor(S.st, 2).length) A.forecast();
    toast(S.onboard ? '● 분필 끝에서 오른쪽 버기 집까지 그어요' : (daily ? '오늘의 비 예보 ' + date : '연습 판'), 2.6);
    if (G.debug) G.debug.starts++;
  }
  function restart() { start(S.isDaily); }

  function finishRecord() {
    var st = S.st, weather = [];
    for (var w = 1; w <= C.waves; w++) weather.push(K.rainFor(st, w).length);
    var rec = { score: st.score, win: st.win, hp: st.hp, kills: st.kills, chalk: K.chalkPct(st), waves: st.waveLog.map(function (g) { return { hit: g.hit }; }), weather: weather, reached: st.wave };
    var newBest = st.score > S.best;
    if (newBest) { S.best = st.score; store.setBest(st.score); }
    if (S.isDaily) {
      var d = store.getDaily(S.dailyDate);
      var first = !d.done;
      d.done = true; if (st.score > d.best || first) { d.best = Math.max(d.best, st.score); d.win = d.win || st.win; d.rec = rec; }
      store.setDaily(d);
    }
    if (!store.isOnboarded()) { store.setOnboarded(); S.onboard = false; }
    S.result = { t: 0, rec: rec, newBest: newBest }; S.toast = null;
    if (st.win) A.win(); else A.lose();
  }

  // ───── 이벤트 (core → 소리·파티클) ─────
  function burst(x, y, n, col, sp, life, size, g) { for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.6); S.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.2, life: life, max: life, size: size * (0.6 + Math.random() * 0.6), col: col, g: g || 0 }); } }
  function pop(x, y, msg, col) { S.pops.push({ x: x, y: y, msg: msg, col: col || U.pencil, t: 0 }); }
  function events() {
    var st = S.st, ev = st.events;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.type === 'kill') { burst(e.x, e.y, 9, U.pencil, 70, 0.5, 2.4, 120); A.kill(); }
      else if (e.type === 'hit') { burst(C.home.x, C.home.y, 12, '#3D7FC2', 80, 0.6, 3, 160); shake(); S.hitT = 0.4; A.hit(); pop(C.home.x - 6, C.home.y - 46, '-1 ♥', U.bad); }
      else if (e.type === 'shot') { if (S.time - S.shotSnd > 0.07) { S.shotSnd = S.time; A.shot(e.kind); } }
      else if (e.type === 'boom') { S.parts.push({ ring: true, x: e.x, y: e.y, r: e.r, life: 0.3, max: 0.3 }); A.boom(); }
      else if (e.type === 'mix') { S.parts.push({ ring: true, x: e.x, y: e.y, r: 20, life: 0.45, max: 0.45, col: C.crayon.p.color }); burst(e.x, e.y, 10, C.crayon.p.color, 60, 0.5, 3); pop(e.x, e.y - 18, '퐁! 보라', C.crayon.p.color); A.mix(); }
      else if (e.type === 'rain') {
        S.rainFx.push({ list: e.list, t: 0 });
        e.erased.forEach(function (q) { for (var k = 0; k < 2; k++) S.parts.push({ x: q.x + (Math.random() - 0.5) * 10, y: q.y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 20, life: 0.9, max: 0.9, size: 2 + Math.random() * 2.5, col: Math.random() < 0.5 ? U.eraser : '#B9B2A6', g: 90, sq: true }); });
        A.rain();
        if (e.back > 0.5) { var pc = Math.round(100 * e.back / st.chalkMax); toast('비가 분필 ' + pc + '% 를 지웠어요 → 분필로 돌려받음', 2.2); pop(e.list[0].x, e.list[0].y, '+' + pc + '% 분필', U.pencil); }
      }
      else if (e.type === 'forecast') A.forecast();
      else if (e.type === 'wave') {
        A.wave();
        if (e.unlock) toast(e.unlock === 'r' ? '빨강 크레용! 위를 지나는 낙서가 따끔 🔥' : '파랑 크레용! 위를 지나는 낙서가 느릿 〰 · 빨강과 겹치면 보라', 2.8);
        else if (S.onboard && e.wave === 2) toast('★ 별 스티커를 길 옆에 붙여요 (아래 「별」)', 2.6);
      }
      else if (e.type === 'go') A.go();
      else if (e.type === 'turret') { A.place(); burst(e.x, e.y, 6, U.gold, 40, 0.4, 2.5); }
      else if (e.type === 'undo') A.undo();
      else if (e.type === 'stroke' && e.how === 'home') { toast('버기 집까지 이어졌어요!', 1.4); }
      else if (e.type === 'over') finishRecord();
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
      // 결과 화면: 단추 밖 아무 곳 톡 → 바로 다시
      if (S.screen === 'play' && S.result && S.result.t > 0.35) { restart(); return true; }
      if (S.menu) { S.menu = false; S.paused = false; return true; }
      return false;
    },
    fieldDown: function (x, y, tx, ty, touch) {
      if (!playing() || !inField(x, y)) return null;
      var st = S.st;
      if (S.mode === 'draw') {
        if (K.strokeBegin(st, tx, ty, S.color)) { S.finger = { x: x, y: y, tx: tx, ty: ty, touch: touch }; A.scratch(); return 'draw'; }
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
      var r = K.strokeAdd(S.st, tx, ty);
      A.scratch();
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
      if (S.mode === 'turret' && playing() && inField(x, y)) S.ghost = { x: x, y: y };
      else if (!G.input.active()) S.ghost = null;
    }
  };

  function press(id) {
    var st = S.st;
    A.click();
    if (id === 'home' || id === 'menuHome') { G.home.press(goHub); return; }
    if (id === 'daily') { start(true); return; }
    if (id === 'practice') { start(false); return; }
    if (id === 'mute') { A.toggleMute(); return; }
    if (id === 'shake') { S.shake = S.shake === 'on' ? 'off' : 'on'; store.setShake(S.shake); shake(); return; }
    if (id === 'pause') { S.menu = true; S.paused = true; G.input.cancel(); return; }
    if (id === 'resume') { S.menu = false; S.paused = false; return; }
    if (id === 'restart') { restart(); return; }
    if (id === 'title') { S.screen = 'title'; S.st = null; S.menu = false; S.paused = false; S.result = null; return; }
    if (id === 'share') {
      var rec = S.result.rec;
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
    if (id === 'undo') { if (K.undo(st)) { events(); toast('마지막 획을 지웠어요 (분필 돌려받음)', 1.2); } else { A.bad(); toast(st.undoUsed ? '되돌리기는 웨이브마다 한 번' : '되돌릴 획이 없어요', 1.2); } return; }
  }

  function onKey(e) {
    var k = e.key;
    if (k === 'm' || k === 'M') { A.toggleMute(); return; }
    if (S.screen !== 'play') { if (k === 'Enter' || k === ' ') start(true); return; }
    if (S.result && (k === 'Enter' || k === ' ')) { restart(); return; }
    if (k === 'Escape' || k === 'p' || k === 'P') { if (S.menu) press('resume'); else press('pause'); return; }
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
    R.text(date.replace(/-/g, '.') + (d.done ? ' · 오늘 최고 ' + d.best + '점 · ' + d.tries + '판' : ' · 모두 같은 비가 와요'), 180, 560, 13, U.pencil, 'center', 700);
    btn('practice', 40, 574, 132, 46, '✏️ 연습 판', { size: 16 });
    btn('mute', 182, 574, 62, 46, A.isMuted() ? '🔇' : '🔊', { size: 18 });
    btn('shake', 254, 574, 66, 46, S.shake === 'on' ? '흔들림' : '흔들끔', { size: 13 });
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
    R.text(st.phase === 'draw' ? '그리기 ' + Math.ceil(K.drawSec(st) - st.t) + '초' : '진격!', 62, 41, 13, st.phase === 'draw' ? U.pencil : U.bad, 'left', 800);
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
    var canUndo = !!st.undo && !st.undoUsed;
    btn('undo', 286, y, 66, 44, '↶ 취소', { size: 14, dis: !canUndo });
    // 아래 줄 안내
    var msg = S.mode === 'turret' ? '★ 별 스티커 ' + st.tokens + '장 · 분필 길 옆을 톡' : (st.complete ? '집까지 이어짐 · 비가 오면 다시 이어요' : '● 분필 끝에서 그어요 · 되돌리기 웨이브당 1번');
    R.text(msg, 180, 620, 12, U.pencil, 'center', 800);
  }
  function drawField() {
    var st = S.st, t = S.time, i;
    R.chimney(t);
    // 비 예고 (1턴 전부터, 실제와 같은 원)
    var fc = K.forecast(st);
    fc.list.forEach(function (o) { R.rainZone(o, fc.wave, t, fc.wave === st.wave); });
    R.path(st.path.pts, st.path.seg, t);
    if (st.stroke) {
      var sg = st.stroke.segs, sp = st.stroke.pts;
      R.path(sp, sg, t);
    }
    st.mixes.forEach(function (m) { R.mixBadge(m.x, m.y, t); });
    R.house(st.hp, S.hitT);
    // 버기 분필 대장 (집 앞) + 소품
    var bx = 320, by = 398, raining = S.rainFx.length > 0 || (fc.wave === st.wave && st.phase === 'go' && !st.rained);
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
    S.rainFx.forEach(function (fx) { fx.list.forEach(function (o) { R.rainFall(o, fx.t / 1.4); }); });
    // 포탑 놓기 미리보기
    if (S.ghost && S.mode === 'turret' && !st.over) {
      var why = K.turretCheck(st, S.ghost.x, S.ghost.y), ok = why === 'ok' && st.tokens > 0;
      R.rangeRing(S.ghost.x, S.ghost.y, C.turrets[S.ttype].range, ok);
      R.turret({ x: S.ghost.x, y: S.ghost.y, type: S.ttype, rot: 0 }, t, true, ok);
    }
    if (S.mode === 'turret' && !st.over) st.turrets.forEach(function (tu) { c.beginPath(); c.arc(tu.x, tu.y, C.turrets[tu.type].range, 0, Math.PI * 2); c.strokeStyle = 'rgba(58,53,48,0.12)'; c.lineWidth = 1; c.stroke(); });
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
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
      c.globalAlpha = Math.min(1, a * 1.5); c.fillStyle = p.col;
      if (p.sq) c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7); else { c.beginPath(); c.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    }
    for (i = S.pops.length - 1; i >= 0; i--) {
      var q = S.pops[i]; q.t += dt;
      if (q.t > 1) { S.pops.splice(i, 1); continue; }
      c.globalAlpha = 1 - Math.max(0, q.t - 0.6) / 0.4;
      R.text(q.msg, q.x, q.y - q.t * 18, 14, q.col, 'center', 900, 4);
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
    btn('shake', 184, 324, 112, 44, S.shake === 'on' ? '흔들림 켬' : '흔들림 끔', { size: 14 });
    btn('title', 64, 378, 232, 44, '첫 화면으로', { size: 15 });
    var r = G.home.draw(c, 64, 436, '게임랜드로', 232); S.buttons.push({ id: 'menuHome', x: r.x, y: r.y, w: r.w, h: r.h });
  }
  function drawResult() {
    var st = S.st, res = S.result, rec = res.rec, k = Math.min(1, res.t / 0.25);
    c.fillStyle = 'rgba(58,53,48,' + (0.4 * k) + ')'; c.fillRect(0, 0, C.W, C.H);
    c.save(); c.translate(180, 330); c.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); c.translate(-180, -330);
    R.rr(c, 24, 120, 312, 400, 20); c.fillStyle = U.paper; c.fill(); c.lineWidth = 2.6; c.strokeStyle = U.pencil; c.stroke();
    R.text(st.win ? '집을 지켰다!' : '버기 집이 젖었어요', 180, 156, 26, st.win ? U.good : U.bad, 'center', 900);
    R.text(S.isDaily ? '오늘의 비 예보 ' + S.dailyDate.replace(/-/g, '.') : '연습 판', 180, 184, 13, U.pencil, 'center', 700);
    R.buggi(76, 262, 60); if (st.win) R.chalkProp(76, 262, 60, S.time); else R.umbrellaProp(76, 262, 60, S.time);
    R.text(String(st.score), 214, 226, 44, U.pencil, 'center', 900);
    R.text('점' + (res.newBest ? ' · 최고 기록!' : ' · 최고 ' + S.best), 214, 260, 13, U.pencil, 'center', 800);
    R.text('처치 ' + st.kills + ' + 남은 ♥ ' + st.hp + ' × ' + C.hpBonus, 180, 300, 14, U.pencil, 'center', 700);
    R.text('남은 분필 ' + rec.chalk + '% · ' + (st.win ? '웨이브 6 모두' : '웨이브 ' + st.wave + '에서'), 180, 322, 14, U.pencil, 'center', 700);
    var g = G.share.grid(rec).split('\n');
    R.text(g[0], 180, 358, 22, U.pencil, 'center', 400);
    R.text(g[1], 180, 388, 22, U.pencil, 'center', 400);
    c.restore();
    if (S.isDaily) btn('share', 60, 414, 240, 46, '📋 결과 복사', { on: true, size: 17, weight: 900 });
    btn('title', 60, 466, 116, 40, '첫 화면', { size: 14 });
    btn('restart', 184, 466, 116, 40, '↻ 다시', { size: 14 });
    homeBtn(12, 12);
    var blink = 0.55 + 0.45 * Math.sin(S.time * 5);
    c.globalAlpha = blink; R.text('아무 곳이나 톡 → 바로 다시!', 180, 548, 16, '#FFFFFF', 'center', 900, U.pencil); c.globalAlpha = 1;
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
  function frame(dt) {
    S.time += dt;
    var st = S.st;
    if (S.screen === 'play' && st) {
      if (!S.paused && !document.hidden) {
        var n = Math.max(1, Math.ceil(dt / (1 / 60)));
        for (var i = 0; i < n; i++) K.step(st, dt / n);
        events();
        if (S.result) S.result.t += dt;
        for (var j = S.rainFx.length - 1; j >= 0; j--) { S.rainFx[j].t += dt; if (S.rainFx[j].t > 1.4) S.rainFx.splice(j, 1); }
        if (S.hint > 0) S.hint -= dt;
        if (S.hitT > 0) S.hitT -= dt;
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
      frames: 0, starts: 0, autoPaused: 0, S: S, K: K, press: press, start: start,
      fps: function () { return S.fps; },
      buggiShot: function (prop) { S.screen = 'buggiShot'; S.shotProp = prop; S.toast = null; },
      /** 게임 시간 sec 만큼 빨리 돌리기 (그리기 단계 포함) */
      ff: function (sec) { var st = S.st; if (!st) return; var n = Math.round(sec * 60); for (var i = 0; i < n && !st.over; i++) { K.step(st, 1 / 60); events(); } events(); },
      /** 논리 좌표 → 화면(CSS) 좌표 */
      toScreen: function (x, y) { var s = Math.min(innerWidth / 360, innerHeight / 640), ox = (innerWidth - 360 * s) / 2, oy = (innerHeight - 640 * s) / 2; return [ox + x * s, oy + y * s]; }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

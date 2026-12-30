/* 행성 탐험 (옆에서 보는 2D). 실제 행성 값이 물리로 바뀐다:
 *   중력 g → 낙하 가속도 = 2400px/s² × g (점프 높이는 1/g 배, 체공 시간도 1/g 배)
 *   대기 → 하늘색·바람·글라이드 저항, 온도 → 슈트 전력(히터) 소모
 * 위험은 낮게: 죽지 않는다. 슈트가 바닥나면 모은 표본만 들고 자동 귀환. */
(function () {
  'use strict';
  var SV = window.SV, TAU = Math.PI * 2;
  var E = null;
  var WW = 2600, GPX = 2400, JUMP_V = 339; // 지구에서 점프 24px

  function hash(n) { return SV.art.hash(n); }
  function groundH(x) { // 땅 높이 (위로 +)
    if (!E || E.B.gas) return -9999;
    var s = E.seed;
    var h = 26 * Math.sin(x * 0.0042 + s) + 14 * Math.sin(x * 0.0115 + s * 2.3) + 6 * Math.sin(x * 0.031 + s);
    if (x < 220) h = h * (x / 220) + 0;
    return h;
  }

  function start(body, scanned, done) {
    var B = SV.BODIES[body];
    E = {
      body: body, B: B, mode: B.mode, seed: body.length * 1.7, t: 0, done: done, over: false,
      x: 130, y: 0, vx: 0, vy: 0, on: true, face: 1, cam: 0, camY: 0,
      g: B.g, gpx: (B.mode === 'fly' ? 240 : GPX) * B.g, o2: 100, pw: 100, samples: [], got: 0,
      msg: '', msgT: 0, flash: 0, signal: null, met: false, hazards: [], parts: []
    };
    E.y = groundH(E.x);
    if (B.gas) { E.y = 140; E.on = false; }
    var n = 4;
    for (var i = 0; i < n; i++) {
      var sx = 520 + i * (WW - 800) / (n - 1) + (hash(i + body.length) - 0.5) * 140;
      var top = B.gas ? 60 + hash(i + 3) * 220 : B.mode === 'walk' ? Math.min(jumpHeight() * 0.75, 140) * hash(i + 7) : B.mode === 'jetpack' ? 40 + hash(i + 2) * 170 : B.mode === 'glide' ? 30 + hash(i + 2) * 160 : 0;
      E.samples.push({ x: sx, y: (B.gas ? 0 : groundH(sx)) + 18 + top, got: false });
    }
    if (body === 'europa' && scanned) E.signal = { x: WW - 120, y: groundH(WW - 120) + 6 };
    // 위험 (낮음)
    if (B.hazard === 'dust') for (var d = 0; d < 2; d++) E.hazards.push({ k: 'dust', x: 900 + d * 900, dir: d ? -1 : 1 });
    if (B.hazard === 'plume') for (var p = 0; p < 3; p++) E.hazards.push({ k: 'plume', x: 700 + p * 650, ph: p * 1.3 });
    if (B.hazard === 'storm') for (var q = 0; q < 3; q++) E.hazards.push({ k: 'storm', x: 800 + q * 600, y: 80 + hash(q + 5) * 180, ph: q * 2 });
    var coldW = B.temp < -150 ? 0.55 : B.temp < -80 ? 0.35 : B.temp < 0 ? 0.15 : 0;
    E.o2Rate = B.gas ? 0.55 : 0.85;            // 셔틀 안(가스 행성)은 산소를 덜 씀
    E.pwRate = 0.3 + coldW + (B.mode === 'rover' ? 0.15 : 0) + (B.mode === 'glide' ? 0.1 : 0);
    say(intro(B), 3.2);
  }
  function jumpHeight() { return JUMP_V * JUMP_V / (2 * GPX * E.g); }
  function intro(B) {
    if (B.gas) return B.name + ' 중력 ' + B.g + 'g — ' + (B.g > 1.5 ? '무거워서 위로 오르기 힘들어요!' : '구름 위를 날아요');
    if (B.mode === 'walk') return '중력 ' + B.g + 'g → 점프가 지구의 ' + Math.round(1 / B.g) + '배 높이!';
    if (B.mode === 'rover') return '중력 ' + B.g + 'g · 로버를 타고 달려요';
    if (B.mode === 'jetpack') return '중력 ' + B.g + 'g — 거의 둥둥! 제트팩으로 움직여요';
    return '짙은 공기 + 약한 중력(' + B.g + 'g) → 날개로 날 수 있어요!';
  }
  function say(s, d) { E.msg = s; E.msgT = d || 2.2; }

  function update(dt, inp) {
    if (!E || E.over) return;
    var B = E.B;
    E.t += dt; E.msgT -= dt; E.flash = Math.max(0, E.flash - dt);
    var ax = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (ax) E.face = ax;
    var maxV = E.mode === 'rover' ? 240 : E.mode === 'fly' ? 200 : E.mode === 'glide' ? 190 : E.mode === 'jetpack' ? 170 : 150;
    var acc = B.ice ? 260 : 900;
    if (!E.on && E.mode === 'walk') acc = 360;
    E.vx += ax * acc * dt;
    if (!ax) { var fr = (B.ice && E.on ? 0.6 : E.on ? 6 : 1.2) * dt; E.vx -= E.vx * Math.min(1, fr); }
    E.vx = Math.max(-maxV, Math.min(maxV, E.vx));

    // 세로: 모드별
    var up = inp.up || inp.action;
    if (E.mode === 'walk' || E.mode === 'rover') {
      if (up && E.on) { E.vy = E.mode === 'rover' ? 300 : JUMP_V; E.on = false; }
      E.vy -= E.gpx * dt;
    } else if (E.mode === 'jetpack') {
      E.vy -= E.gpx * dt;
      if (up) E.vy += 240 * dt;
      E.vy *= 1 - 0.4 * dt; E.vy = Math.max(-120, Math.min(140, E.vy));
      E.thrust = up;
    } else if (E.mode === 'glide') { // 짙은 공기: 퍼덕이면 위로, 저항이 커서 천천히 떨어짐
      E.vy -= E.gpx * dt;
      if (up) E.vy += E.gpx * 2.4 * dt;
      E.vy -= E.vy * 2.2 * dt;
      E.thrust = up;
    } else { // fly: 셔틀 추진력 일정, 중력이 세면 잘 안 오름
      E.vy -= E.gpx * dt;
      if (up) E.vy += 800 * dt;
      E.vy -= E.vy * 1.6 * dt;
      E.thrust = up;
    }
    // 위험
    E.hazards.forEach(function (h) {
      if (h.k === 'dust') {
        h.x += h.dir * 60 * dt; if (h.x < 300 || h.x > WW - 100) h.dir *= -1;
        if (Math.abs(h.x - E.x) < 60 && E.y - groundH(E.x) < 90) { E.vx += h.dir * 380 * dt; E.pw -= 2 * dt; if (!h.told) { h.told = 1; say('먼지 회오리! 화성엔 먼지 폭풍이 자주 불어요'); } }
      } else if (h.k === 'plume') {
        var on = Math.sin(E.t * 1.4 + h.ph) > 0.2; h.on = on;
        if (on && Math.abs(h.x - E.x) < 34) { E.vy = Math.max(E.vy, 210); E.on = false; if (!h.told) { h.told = 1; say('얼음 틈에서 물기둥이 솟아요! (실제로 관측된 현상)'); } }
      } else if (h.k === 'storm') {
        var dx = E.x - h.x, dy = E.y - h.y, d = Math.hypot(dx, dy);
        if (d < 90) { E.vx += -dy / (d + 1) * 260 * dt; E.vy += dx / (d + 1) * 260 * dt; if (!h.told) { h.told = 1; say(B.wind > 1 ? '엄청 센 바람! 해왕성 바람은 태양계 최고 속도예요' : '소용돌이 폭풍이에요! 살짝 밀려요'); } }
        h.flash = Math.sin(E.t * 0.9 + h.ph) > 0.97;
        if (h.flash && d < 70 && !h.zap) { h.zap = 1; E.pw -= 4; E.flash = 0.25; if (SV.fx) SV.fx.shake(1.5); say('번쩍! 번개에 스쳤어요 (슈트 전력 -4)'); }
        if (!h.flash) h.zap = 0;
      }
    });
    if (B.hazard === 'rain' && !E.toldRain && E.t > 6) { E.toldRain = 1; say('메탄 비가 내려요. 타이탄은 메탄이 비가 되어 내려요'); }

    E.x += E.vx * dt; E.y += E.vy * dt;
    E.x = Math.max(40, Math.min(WW - 40, E.x));
    if (B.gas) {
      if (E.y < 20) { E.vy += (20 - E.y) * 6 * dt; if (!E.toldDeep) { E.toldDeep = 1; say('더 내려가면 압력이 너무 세요! 자동으로 올라가요'); } }
      if (E.y > 420) { E.y = 420; E.vy = Math.min(0, E.vy); }
    } else {
      var gh = groundH(E.x);
      if (E.y <= gh) { E.y = gh; if (E.vy < 0) E.vy = 0; E.on = true; } else if (E.y > gh + 1) E.on = false;
      var ceil = E.mode === 'jetpack' ? 260 : E.mode === 'glide' ? 280 : 9999;
      if (E.y > gh + ceil) { E.y = gh + ceil; E.vy = Math.min(0, E.vy); }
    }
    // 표본
    E.samples.forEach(function (s) {
      if (!s.got && Math.hypot(s.x - E.x, s.y - (E.y + 22)) < 34) {
        s.got = true; E.got++;
        say(B.samples.icon + ' ' + B.samples.name + ' ' + E.got + '/' + E.samples.length + (E.got === E.samples.length ? ' — 다 모았어요! 착륙선으로 돌아가요' : ''), 2.4);
        for (var k = 0; k < 10; k++) E.parts.push({ x: s.x, y: s.y, vx: Math.cos(k) * 80, vy: Math.sin(k) * 80, life: 0.6 });
      }
    });
    if (E.signal && !E.met && Math.abs(E.signal.x - E.x) < 40 && E.y - groundH(E.x) < 50) { E.met = true; say('얼음 틈에서 빛이 반짝… 누군가 있어요!', 3); }
    E.parts.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
    E.parts = E.parts.filter(function (p) { return p.life > 0; });
    // 슈트
    E.o2 -= E.o2Rate * dt; E.pw -= E.pwRate * dt;
    if (E.o2 <= 0 || E.pw <= 0) { E.o2 = Math.max(0, E.o2); E.pw = Math.max(0, E.pw); finish('슈트가 바닥나 자동으로 귀환했어요'); return; }
    // 귀환
    if (E.got === E.samples.length && E.x < 170 && (B.gas || E.y - groundH(E.x) < 40)) finish('모두 모아 무사히 귀환!');
    if (inp.back) finish('귀환했어요');
    // 카메라
    E.cam += (E.x - E.cam) * Math.min(1, dt * 5);
  }
  function finish(why) { if (E.over) return; E.over = true; E.why = why; var d = E.done; setTimeout(function () { d(E.got, E.met, why); }, 300); }

  function draw(ctx, w, h, t) {
    if (!E) return;
    var B = E.B, gy0 = h * 0.74;
    var camX = Math.max(w / 2, Math.min(WW - w / 2, E.cam)) - w / 2;
    var want = B.gas ? Math.max(0, E.y - h * 0.35) : Math.max(0, E.y - groundH(E.x) - h * 0.35);
    E.camY += (want - E.camY) * 0.1;
    var cy = E.camY;
    var sy = function (y) { return gy0 - (y - cy); };
    SV.art.sky(ctx, E.body, w, h, t, camX, sy(0));
    if (!B.gas) {
      ctx.fillStyle = B.ground[0]; ctx.beginPath(); ctx.moveTo(0, h);
      for (var x = 0; x <= w + 10; x += 10) ctx.lineTo(x, sy(groundH(x + camX)));
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = B.ground[1];
      for (var r = 0; r < 40; r++) { var rx = r * 70 + hash(r) * 50 - camX; if (rx < -30 || rx > w + 30) continue; ctx.beginPath(); ctx.ellipse(rx, sy(groundH(rx + camX)) + 8 + hash(r + 2) * 30, 6 + hash(r + 1) * 12, 3 + hash(r + 3) * 3, 0, 0, TAU); ctx.fill(); }
      if (B.ice) { ctx.strokeStyle = 'rgba(150,110,80,0.35)'; ctx.lineWidth = 1.2; for (var c = 0; c < 12; c++) { var cx2 = c * 230 - camX; ctx.beginPath(); ctx.moveTo(cx2, sy(groundH(cx2 + camX)) + 4); ctx.lineTo(cx2 + 60, sy(groundH(cx2 + camX + 60)) + 14); ctx.stroke(); } }
      if (E.body === 'titan') { for (var L = 0; L < 3; L++) { var lx = 600 + L * 700 - camX; ctx.fillStyle = 'rgba(30,22,18,0.75)'; ctx.beginPath(); ctx.ellipse(lx, sy(groundH(lx + camX)) + 18, 80, 10, 0, 0, TAU); ctx.fill(); } }
    }
    // 착륙선
    var lx0 = 120 - camX, ly0 = B.gas ? sy(150) : sy(groundH(120));
    lander(ctx, lx0, ly0, B.gas, t);
    if (E.got === E.samples.length && !E.over) { ctx.fillStyle = '#ffe14d'; ctx.font = '900 20px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⬇ 귀환', lx0, ly0 - 70 + Math.sin(t * 5) * 4); }
    // 위험
    E.hazards.forEach(function (hz) {
      var hx = hz.x - camX;
      if (hx < -120 || hx > w + 120) return;
      if (hz.k === 'dust') { ctx.fillStyle = 'rgba(210,140,90,0.35)'; for (var i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(hx + Math.sin(t * 6 + i) * (8 + i * 4), sy(groundH(hz.x)) - i * 14, 14 + i * 5, 5, 0, 0, TAU); ctx.fill(); } }
      else if (hz.k === 'plume') { var gyp = sy(groundH(hz.x)); ctx.strokeStyle = 'rgba(150,90,60,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx - 14, gyp + 2); ctx.lineTo(hx + 14, gyp + 4); ctx.stroke(); if (hz.on) { var pg = ctx.createLinearGradient(0, gyp, 0, gyp - 190); pg.addColorStop(0, 'rgba(230,245,255,0.85)'); pg.addColorStop(1, 'rgba(230,245,255,0)'); ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo(hx - 10, gyp); ctx.lineTo(hx - 26, gyp - 190); ctx.lineTo(hx + 26, gyp - 190); ctx.lineTo(hx + 10, gyp); ctx.fill(); } }
      else { var syy = sy(hz.y); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; for (var j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(hx, syy, 30 + j * 22, t * (2 + j) , t * (2 + j) + 3.6); ctx.stroke(); } if (hz.flash) { ctx.strokeStyle = '#fffbd0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx, syy - 80); ctx.lineTo(hx - 12, syy - 30); ctx.lineTo(hx + 8, syy - 20); ctx.lineTo(hx - 4, syy + 30); ctx.stroke(); } }
    });
    // 신호 (유로파)
    if (E.signal) { var gx = E.signal.x - camX, gyy = sy(E.signal.y); var gl = ctx.createRadialGradient(gx, gyy, 2, gx, gyy, 50); gl.addColorStop(0, 'rgba(140,255,230,' + (0.7 + Math.sin(t * 4) * 0.3) + ')'); gl.addColorStop(1, 'rgba(140,255,230,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(gx, gyy, 50, 0, TAU); ctx.fill(); if (E.met) SV.art.muri(ctx, gx, gyy - 40, 1, t); }
    // 표본
    E.samples.forEach(function (s, i) {
      if (s.got) return;
      var x = s.x - camX, y = sy(s.y) + Math.sin(t * 3 + i) * 4;
      var g = ctx.createRadialGradient(x, y, 1, x, y, 22); g.addColorStop(0, 'rgba(255,250,200,0.9)'); g.addColorStop(1, 'rgba(255,230,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.fill();
      ctx.font = '20px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(B.samples.icon, x, y); ctx.textBaseline = 'alphabetic';
    });
    E.parts.forEach(function (p) { ctx.fillStyle = 'rgba(255,240,160,' + p.life + ')'; ctx.fillRect(p.x - camX, sy(p.y), 3, 3); });
    // 버기
    var px = E.x - camX, py = sy(E.y);
    if (E.mode === 'rover') { rover(ctx, px, py, t, E.vx); SV.buggi.draw(ctx, px - 4, py - 20, 40, { helmet: true }); }
    else if (E.mode === 'fly') { SV.art.ship(ctx, px, py - 10, 0.5, t, { thrust: E.thrust ? 1 : 0.1, rot: E.vy * -0.0015 }); }
    else {
      var bob = E.on && Math.abs(E.vx) > 20 ? Math.abs(Math.sin(t * 12)) * 2 : 0;
      if (E.mode === 'glide') wings(ctx, px, py - 28, t, E.thrust);
      SV.buggi.draw(ctx, px, py - bob, 46, { helmet: true, jetpack: E.mode === 'jetpack', flame: E.thrust, rot: E.on ? 0 : E.vx * 0.0006 });
    }
    // 큰 점프 높이 자 (교육용)
    if (!B.gas && E.mode === 'walk' && !E.on) {
      var top = E.y - groundH(E.x);
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('높이 ' + (top / 24).toFixed(1) + '× 지구 점프', px + 30, py - 40);
    }
    if (E.flash > 0) { ctx.fillStyle = 'rgba(255,255,230,' + E.flash * 2 + ')'; ctx.fillRect(0, 0, w, h); }
  }
  function lander(ctx, x, y, gas, t) {
    if (gas) { SV.art.ship(ctx, x, y - 30, 0.7, t, { thrust: 0.1 }); return; }
    ctx.strokeStyle = '#10151c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 14, y - 18); ctx.moveTo(x + 22, y); ctx.lineTo(x + 14, y - 18); ctx.stroke();
    ctx.fillStyle = '#e9edf7'; SV.buggi.rr(ctx, x - 20, y - 46, 40, 30, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7fd6ff'; ctx.beginPath(); ctx.arc(x, y - 33, 7, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff7a59'; ctx.fillRect(x - 20, y - 22, 40, 4);
  }
  function rover(ctx, x, y, t, vx) {
    ctx.strokeStyle = '#10151c'; ctx.lineWidth = 2;
    ctx.fillStyle = '#f3f0e8'; SV.buggi.rr(ctx, x - 30, y - 24, 60, 14, 5); ctx.fill(); ctx.stroke();
    for (var i = -1; i <= 1; i++) { ctx.fillStyle = '#3a3f4f'; ctx.beginPath(); ctx.arc(x + i * 22, y - 6, 7, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#9aa3b8'; ctx.beginPath(); var a = (t * vx * 0.1); ctx.moveTo(x + i * 22, y - 6); ctx.lineTo(x + i * 22 + Math.cos(a) * 6, y - 6 + Math.sin(a) * 6); ctx.stroke(); ctx.strokeStyle = '#10151c'; }
    ctx.beginPath(); ctx.moveTo(x + 22, y - 24); ctx.lineTo(x + 26, y - 40); ctx.stroke(); ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.arc(x + 26, y - 42, 3, 0, TAU); ctx.fill();
  }
  function wings(ctx, x, y, t, flap) {
    var a = flap ? Math.sin(t * 18) * 0.5 : 0.15;
    ctx.fillStyle = 'rgba(255,220,160,0.85)'; ctx.strokeStyle = '#10151c'; ctx.lineWidth = 1.5;
    for (var sd = -1; sd <= 1; sd += 2) { ctx.save(); ctx.translate(x, y); ctx.rotate(sd * a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sd * 30, -26, sd * 52, -4); ctx.quadraticCurveTo(sd * 30, 2, 0, 6); ctx.fill(); ctx.stroke(); ctx.restore(); }
  }

  SV.explore = { start: start, update: update, draw: draw, cur: function () { return E; }, stop: function () { E = null; }, jumpHeight: function (g) { return JUMP_V * JUMP_V / (2 * GPX * g); } };
})();

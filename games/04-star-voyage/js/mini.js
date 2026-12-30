/* 위기 미니게임 3종 (짧고 쉽게, 점수 0~1). 캔버스에 그리고 입력은 main.js 가 넘겨 준다.
 *  meteor — 방어막 돌려 알갱이 막기 (드래그/터치 위치 또는 ←→)
 *  fire   — 불난 칸 눌러 끄기 (터치 또는 1~6 키, 스페이스 = 가장 큰 불)
 *  fix    — 초록 칸에서 멈추기 3번 (탭 또는 스페이스) */
(function () {
  'use strict';
  var SV = window.SV, TAU = Math.PI * 2;
  var M = null;

  function start(kind, done) {
    M = { kind: kind, t: 0, done: done, over: false, score: 0, info: '' };
    if (kind === 'meteor') {
      M.dur = 7; M.ang = 0; M.rocks = []; M.spawnT = 0.5; M.total = 0; M.blocked = 0; M.hit = 0; M.flash = 0;
      M.info = '방어막을 돌려 날아오는 알갱이를 막아요! (드래그·탭 또는 ← →)';
    } else if (kind === 'fire') {
      M.dur = 7; M.cells = []; for (var i = 0; i < 6; i++) M.cells.push({ fire: 0, puff: 0 }); M.nextT = 0.2; M.burn = 0; M.maxBurn = 0;
      M.info = '불이 난 칸을 눌러 꺼요! (터치 또는 1~6 키)';
    } else {
      M.dur = 99; M.tries = 0; M.hits = 0; M.ph = 0; M.speed = 1.6; M.zone = 0.2; M.zc = 0.5 + (Math.random() - 0.5) * 0.4; M.marks = []; M.wait = 0;
      M.info = '바늘이 초록 칸에 올 때 탭! (스페이스) — 3번';
    }
  }

  function update(dt, inp, w, h) {
    if (!M || M.over) return;
    M.t += dt;
    var cx = w / 2, cy = h * 0.52;
    if (M.kind === 'meteor') {
      if (inp.pointer) M.ang = Math.atan2(inp.py - cy, inp.px - cx);
      if (inp.left) M.ang -= 3.2 * dt; if (inp.right) M.ang += 3.2 * dt;
      M.spawnT -= dt;
      if (M.spawnT <= 0 && M.t < M.dur - 1.2) {
        M.spawnT = 0.55 + Math.random() * 0.35;
        var a = (Math.random() - 0.5) * Math.PI * 1.3, R = Math.max(w, h) * 0.6;
        M.rocks.push({ a: a, d: R, sp: 150 + Math.random() * 60, r: 5 + Math.random() * 4 });
        M.total++;
      }
      var sr = Math.min(w, h) * 0.2;
      for (var i = M.rocks.length - 1; i >= 0; i--) {
        var r = M.rocks[i]; r.d -= r.sp * dt;
        if (r.d <= sr + 4 && !r.checked) {
          r.checked = true;
          var da = Math.atan2(Math.sin(r.a - M.ang), Math.cos(r.a - M.ang));
          if (Math.abs(da) < 0.68) { M.blocked++; M.rocks.splice(i, 1); M.flash = 0.15; continue; }
        }
        if (r.d <= 26) { M.hit++; M.rocks.splice(i, 1); if (SV.fx) SV.fx.shake(1.5); }
      }
      M.flash = Math.max(0, M.flash - dt);
      if (M.t >= M.dur && !M.rocks.length) finish(M.total ? M.blocked / M.total : 1);
    } else if (M.kind === 'fire') {
      M.nextT -= dt;
      if (M.nextT <= 0 && M.t < M.dur - 1.5) {
        M.nextT = 0.7 + Math.random() * 0.5;
        var free = []; M.cells.forEach(function (c, k) { if (c.fire <= 0) free.push(k); });
        if (free.length) M.cells[free[Math.floor(Math.random() * free.length)]].fire = 0.3;
      }
      M.cells.forEach(function (c) {
        if (c.fire > 0) { c.fire = Math.min(1, c.fire + dt * 0.35); M.burn += c.fire * dt; }
        c.puff = Math.max(0, c.puff - dt);
      });
      M.maxBurn += dt * 1.2;
      if (inp.tap) { var k = cellAt(inp.px, inp.py, w, h); if (k >= 0) extinguish(k); }
      if (inp.key >= 1 && inp.key <= 6) extinguish(inp.key - 1);
      if (inp.action) { var big = -1, bv = 0; M.cells.forEach(function (c, k2) { if (c.fire > bv) { bv = c.fire; big = k2; } }); if (big >= 0) extinguish(big); }
      if (M.t >= M.dur) finish(Math.max(0, 1 - M.burn / Math.max(1, M.maxBurn * 0.5)));
    } else {
      if (M.wait > 0) { M.wait -= dt; if (M.wait <= 0) { if (M.tries >= 3) { finish(M.hits / 3); return; } M.zc = 0.25 + Math.random() * 0.5; M.speed += 0.25; } return; }
      M.ph += dt * M.speed;
      var pos = 0.5 + 0.5 * Math.sin(M.ph * 2);
      M.pos = pos;
      if (inp.tap || inp.action) {
        M.tries++;
        var dz = Math.abs(pos - M.zc), good = dz <= M.zone / 2 ? 1 : dz <= M.zone ? 0.5 : 0;
        M.hits += good; M.marks.push({ pos: pos, good: good }); M.wait = 0.55;
      }
    }
  }
  function extinguish(k) { var c = M.cells[k]; if (c && c.fire > 0) { c.fire = 0; c.puff = 0.5; } }
  function grid(w, h) { var gw = Math.min(w * 0.9, 380), gh = gw * 0.62; return { x: (w - gw) / 2, y: h * 0.52 - gh / 2, w: gw, h: gh }; }
  function cellAt(px, py, w, h) {
    var g = grid(w, h);
    if (px < g.x || py < g.y || px > g.x + g.w || py > g.y + g.h) return -1;
    return Math.floor((py - g.y) / (g.h / 2)) * 3 + Math.floor((px - g.x) / (g.w / 3));
  }
  function finish(sc) { if (M.over) return; M.over = true; M.score = Math.max(0, Math.min(1, sc)); var d = M.done; setTimeout(function () { d(M.score); }, 450); }

  function draw(ctx, w, h, t) {
    if (!M) return;
    SV.art.space(ctx, w, h, t, t * 20, 0.3);
    var cx = w / 2, cy = h * 0.52;
    if (M.kind === 'meteor') {
      var sr = Math.min(w, h) * 0.2;
      SV.art.ship(ctx, cx, cy, 0.55, t, { thrust: false });
      ctx.lineCap = 'round'; ctx.lineWidth = 9;
      ctx.strokeStyle = M.flash > 0 ? '#ffffff' : 'rgba(120,230,255,0.9)';
      ctx.beginPath(); ctx.arc(cx, cy, sr, M.ang - 0.68, M.ang + 0.68); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,230,255,0.25)'; ctx.beginPath(); ctx.arc(cx, cy, sr, 0, TAU); ctx.stroke();
      M.rocks.forEach(function (r) {
        var x = cx + Math.cos(r.a) * r.d, y = cy + Math.sin(r.a) * r.d;
        ctx.strokeStyle = 'rgba(255,190,120,0.5)'; ctx.lineWidth = r.r; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(r.a) * 26, y + Math.sin(r.a) * 26); ctx.stroke();
        ctx.fillStyle = '#c9a27e'; ctx.beginPath(); ctx.arc(x, y, r.r, 0, TAU); ctx.fill();
      });
      label(ctx, w, '막음 ' + M.blocked + ' · 맞음 ' + M.hit, h);
    } else if (M.kind === 'fire') {
      var g = grid(w, h), cw = g.w / 3, ch = g.h / 2;
      for (var k = 0; k < 6; k++) {
        var x = g.x + (k % 3) * cw, y = g.y + Math.floor(k / 3) * ch, c = M.cells[k];
        ctx.fillStyle = 'rgba(30,40,70,0.85)'; SV.buggi.rr(ctx, x + 4, y + 4, cw - 8, ch - 8, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(160,190,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = 'rgba(200,215,255,0.5)'; ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.fillText(String(k + 1), x + 12, y + 22);
        if (c.fire > 0) { // 무중력 불꽃: 동그란 공 모양
          var R = 10 + c.fire * Math.min(cw, ch) * 0.28, fx = x + cw / 2, fy = y + ch / 2;
          var gr = ctx.createRadialGradient(fx, fy, 1, fx, fy, R); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.35, '#ffb43c'); gr.addColorStop(0.7, 'rgba(90,140,255,0.8)'); gr.addColorStop(1, 'rgba(90,140,255,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(fx, fy, R * (1 + Math.sin(t * 20 + k) * 0.05), 0, TAU); ctx.fill();
        }
        if (c.puff > 0) { ctx.fillStyle = 'rgba(255,255,255,' + c.puff + ')'; for (var p = 0; p < 6; p++) { ctx.beginPath(); ctx.arc(x + cw / 2 + Math.cos(p) * (1 - c.puff) * 40, y + ch / 2 + Math.sin(p) * (1 - c.puff) * 30, 8, 0, TAU); ctx.fill(); } }
      }
      label(ctx, w, '남은 시간 ' + Math.max(0, Math.ceil(M.dur - M.t)) + '초', h);
    } else {
      var bw = Math.min(w * 0.82, 340), bx = (w - bw) / 2, by = h * 0.5;
      ctx.fillStyle = 'rgba(20,30,60,0.9)'; SV.buggi.rr(ctx, bx, by - 18, bw, 36, 18); ctx.fill();
      ctx.fillStyle = '#3ddc84'; ctx.fillRect(bx + bw * (M.zc - M.zone / 2), by - 14, bw * M.zone, 28);
      ctx.fillStyle = 'rgba(61,220,132,0.35)'; ctx.fillRect(bx + bw * (M.zc - M.zone), by - 14, bw * M.zone * 2, 28);
      M.marks.forEach(function (m) { ctx.fillStyle = m.good >= 1 ? '#ffffff' : m.good > 0 ? '#ffe14d' : '#ff6b6b'; ctx.fillRect(bx + bw * m.pos - 2, by - 22, 4, 44); });
      if (M.pos !== undefined) { ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.moveTo(bx + bw * M.pos, by - 26); ctx.lineTo(bx + bw * M.pos - 8, by - 38); ctx.lineTo(bx + bw * M.pos + 8, by - 38); ctx.fill(); ctx.fillRect(bx + bw * M.pos - 2, by - 26, 4, 52); }
      // 공구 든 버기
      SV.buggi.draw(ctx, w / 2, by - 50, 64, { helmet: false });
      label(ctx, w, (M.tries) + ' / 3', h);
    }
  }
  function label(ctx, w, s, h) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '800 16px system-ui,sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(s, w / 2, h * 0.86);
  }

  SV.mini = { start: start, update: update, draw: draw, cur: function () { return M; }, stop: function () { M = null; } };
})();

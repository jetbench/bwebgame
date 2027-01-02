/* 버기 모험단 — 화면 그리기 (캔버스). 논리 화면 360×640, 카메라가 버기를 따라감.
 * 성능: 보이는 청크(512×512)만 drawImage, 키 큰 것은 보이는 타일만 훑음, 몬스터는 core 가 둘레 청크 것만 들고 있음.
 * 흔들림: 큰 피해·보스 내려찍기 때만 ≤2px·≤120ms (끄기 가능). 레벨업 연출은 흔들림 없음. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, P = C.palette, INK = P.ink, TS = C.world.tile, A, K;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var VW = 360, VH = 640, hoverId = 0, altOn = false, cv, ctx, cam = { x: 0, y: 0, init: false }, dark = 0, darkCv = null, darkKey = "", fogCv = null, fogG = null;
  var lavaL = [], MOOD = !!(C.mood && C.mood.on), ambS = -1, moodCv = null, vigCv = null, vigKey = '', dust = [], fogs = [], fogImg = null;
  var fx = { stains: [], beams: [], circles: [], waves: [], corpses: [], slashes: [], gusts: [], ghosts: [], pool: [], parts: [], texts: [], dmgs: [], agg: null, lights: [], hw: null, rings: [], arcs: [], chains: [], flies: [], banner: null, lvup: null, shakeT: 0, shakeA: 0, popup: null };

  function light(x, y, r, col, life) { fx.lights.push({ x: x, y: y, r: r, col: col || '#FFD8A0', t: 0, life: life || 0.35 }); if (fx.lights.length > 24) fx.lights.shift(); }
  /** v0.5 데미지 숫자: 동시에 최대 8개 (일반 20px #E8E2D0 · 치명타 30px #FFCF4A + 검은 외곽선 3px, 0.55초 떠오르며 사라짐). 넘치면 「×N 합계 X」 한 줄 */
  function dmg(x, y, v, crit) {
    var D = fx.dmgs;
    if (D.length >= 8) {
      var g = fx.agg; if (!g || g.t >= 0.45) g = fx.agg = { x: x, y: y - 20, n: 0, sum: 0, t: 0, crit: 0 };
      g.n++; g.sum += v; g.t = Math.min(g.t, 0.08); if (crit) g.crit = 1; return;
    }
    D.push({ x: x, y: y, v: v, crit: !!crit, t: 0 });
  }
  /** v0.6 정예·대장 처치 순간: 가장자리 어둠이 0.15초 조였다 풀림 + 횃불 빛 한 번 깜박 (횃불 어둠 안에서만, 어둠 「끄기」면 그리지 않음) */
  var kp = { t: 9, on: false };
  function killPulse() { if (!(darkLv() > 0)) return; kp.t = 0; kp.on = true; kp.n = (kp.n || 0) + 1; }
  function kpEnv() { return kp.on && kp.t < C.look.pulse.t ? Math.sin(Math.PI * kp.t / C.look.pulse.t) : 0; }
  function kpFlick() { var T = C.look.pulse.flick; return kp.on && kp.t < T ? Math.sin(Math.PI * 2 * kp.t / T) : 0; }   // 어두워졌다 → 밝아짐 한 번
  function hookWarn(t, r) { fx.hw = { t: 0, life: t, r: r, a: Math.random() * 6 }; }
  function init(canvas) { cv = canvas; ctx = cv.getContext('2d'); A = G.art; K = G.core; }

  // ---------- 효과 만들기 (main 이 사건을 보고 부름) ----------
  function text(x, y, s, col, size, life, rise) { fx.texts.push({ x: x, y: y, s: s, col: col || '#fff', size: size || 13, t: 0, life: life || 0.8, rise: rise == null ? 34 : rise }); }
  function ring(x, y, r, col, life, w) { fx.rings.push({ x: x, y: y, r: r, col: col, t: 0, life: life || 0.35, w: w || 3 }); }
  function burst(x, y, col, n, spd, life, up) {
    // 입자는 다 쓴 것을 다시 씀 (모바일 60fps: 새 객체를 계속 만들지 않음), 최대 260개
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = spd * (0.4 + Math.random() * 0.6), q = fx.pool.pop() || {};
      q.x = x; q.y = y; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v - (up || 0); q.t = 0; q.life = life * (0.6 + Math.random() * 0.4); q.col = col; q.r = 1.5 + Math.random() * 2; q.sh = 0;
      fx.parts.push(q);
    }
    if (fx.parts.length > 260) fx.pool.push.apply(fx.pool, fx.parts.splice(0, fx.parts.length - 260));
  }
  // 마법진: 땅에 그려졌다가 돌며 사라짐
  function circle(x, y, r, col, life) { fx.circles.push({ x: x, y: y, r: r, col: col, t: 0, life: life || 0.6 }); if (fx.circles.length > 8) fx.circles.shift(); }
  // 큰 폭발: 섬광 + 충격파 + 불꽃 + 연기 (흔들림 없음)
  function blast(x, y, r, col, big) {
    light(x, y, r * (big ? 2.6 : 2), col, 0.35);   // v0.5 폭발 빛: 어둠을 뚫고 0.35초
    fx.waves.push({ x: x, y: y, r: r * (big ? 2.2 : 1.7), col: col, t: 0, life: big ? 0.5 : 0.36, big: !!big });
    burst(x, y - 8, col, big ? 22 : 12, big ? 200 : 130, 0.55, 30);
    burst(x, y - 8, '#FFF7E6', big ? 10 : 5, big ? 120 : 80, 0.4, 20);
    if (big) for (var i = 0; i < 6; i++) { var a = i / 6 * Math.PI * 2; fx.parts.push({ x: x + Math.cos(a) * r * 0.5, y: y + Math.sin(a) * r * 0.3, vx: Math.cos(a) * 20, vy: -40, t: 0, life: 0.9, col: 'rgba(80,70,60,.5)', r: 9 }); }
  }
  // 직업별 타격 불꽃: 기사 = 흰 베기 조각, 마법사 = 보라 별가루, 요정 = 초록 잎
  // 쓰러진 몬스터: 밀린 쪽으로 튕겨 날아가며 납작해지고, 젤리 조각이 흩어짐
  // v0.6: 쓰러진 몸은 공격 반대 방향(때린 쪽에서 멀어지게)으로 0.1초 동안 밀림 (밀림 방향이 없으면 버기 → 몹 방향), 그 뒤 빠르게 멈춤
  function corpse(e, d, from) {
    var kx = e.kx || 0, ky = e.ky || 0; if (!(kx * kx + ky * ky > 1e-6) && from) { kx = e.x - from.x; ky = e.y - from.y; }
    var kl = Math.sqrt(kx * kx + ky * ky) || 1, CP = C.look.corpse, sp = (e.boss ? CP.boss : e.elite ? CP.elite : CP.norm) / CP.push;
    fx.corpses.push({ type: e.type, x: e.x, y: e.y, vx: kx / kl * sp, vy: ky / kl * sp * 0.5, pt: 0, z: 0, vz: e.boss ? 0 : 160, t: 0, life: e.boss ? 0.9 : 0.42, rot: (e.kx >= 0 ? 1 : -1) * (6 + Math.random() * 6), sc: e.elite ? 1.25 : 1 });
    if (fx.corpses.length > 14) fx.corpses.shift();
    for (var i = 0; i < (e.elite || e.boss ? 10 : 5); i++) { var a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 120, q = fx.pool.pop() || {}; q.x = e.x; q.y = e.y - d.r; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v - 90; q.t = 0; q.life = 0.6; q.col = MOOD ? C.mood.ink[i % 3] : d.color; q.r = 4 + Math.random() * 3; q.sh = 0; fx.parts.push(q); }
    if (MOOD) { inkStain(e.x, e.y, d.r * (e.boss ? 2.2 : e.elite ? 1.5 : 1.1)); shards(e.x, e.y - d.r, e.boss ? 14 : e.elite ? 8 : 3); }
    deathFx(e, d);
  }
  /** v0.4 처치 연출 (몬스터 계열별): 뼈 = 흩어져 튀는 뼈 조각 · 연기 = 검은 연기 · 불씨 = 튀어 오르는 불티 · 서리 = 얼음 조각. 피·잔혹 묘사 없음 */
  function deathFx(e, d) {
    var k = d.fx || 'smoke', big = e.boss ? 2.4 : e.elite ? 1.6 : 1, n, i, q, a, v;
    function P(sh, col, r, life, vx, vy) { q = fx.pool.pop() || {}; q.x = e.x + (Math.random() - 0.5) * d.r; q.y = e.y - d.r * (0.6 + Math.random() * 0.8); q.vx = vx; q.vy = vy; q.t = 0; q.life = life; q.col = col; q.r = r; q.sh = sh; q.gy = e.y + (Math.random() - 0.3) * 10; q.rot = Math.random() * 6; fx.parts.push(q); }
    if (k === 'bone') for (n = Math.round(7 * big), i = 0; i < n; i++) { a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4; v = 120 + Math.random() * 170; P(2, i % 3 ? '#D6CDB8' : '#8C8371', 2 + Math.random() * 2.5 * Math.min(1.6, big), 0.9 + Math.random() * 0.5, Math.cos(a) * v, Math.sin(a) * v); }
    if (k === 'ember') for (n = Math.round(12 * big), i = 0; i < n; i++) { a = -Math.PI / 2 + (Math.random() - 0.5) * 2.8; v = 80 + Math.random() * 200; P(4, i % 2 ? '#FF6A2A' : '#FFC04A', 1.5 + Math.random() * 2, 0.6 + Math.random() * 0.6, Math.cos(a) * v, Math.sin(a) * v); }
    if (k === 'frost') for (n = Math.round(8 * big), i = 0; i < n; i++) { a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6; v = 110 + Math.random() * 160; P(1, i % 2 ? '#CFEFFF' : '#9FE8FF', 2 + Math.random() * 2.5, 0.5 + Math.random() * 0.4, Math.cos(a) * v, Math.sin(a) * v); }
    for (n = Math.round((k === 'smoke' ? 6 : 3) * big), i = 0; i < n; i++) P(3, k === 'ember' ? 'rgba(40,24,20,.9)' : 'rgba(14,10,18,.9)', d.r * (0.35 + Math.random() * 0.3), 0.7 + Math.random() * 0.5, (Math.random() - 0.5) * 60, -20 - Math.random() * 30);
  }
  // 피 대신: 땅에 번졌다 마르는 먹물 자국 + 위로 흩어지는 빛 조각 (전 연령)
  function inkStain(x, y, r) { fx.stains.push({ x: x, y: y, r: r, t: 0, life: 2.6, a: Math.random() * 3 }); if (fx.stains.length > 18) fx.stains.shift(); }
  function shards(x, y, n) {
    for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 90 + Math.random() * 150, q = fx.pool.pop() || {}; q.x = x; q.y = y; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v; q.t = 0; q.life = 0.5 + Math.random() * 0.4; q.col = C.mood.shard[i % 3]; q.r = 2.5 + Math.random() * 2.5; q.sh = 1; fx.parts.push(q); }
  }
  function beam(e) { fx.beams.push({ x: e.x, y: e.y, a: e.a, len: e.len, w: e.w, col: e.color || '#fff', t: 0, life: 0.28 }); if (fx.beams.length > 12) fx.beams.shift(); }
  function slash(x, y, r) { fx.slashes.push({ x: x, y: y, r: r, t: 0, life: 0.35 }); }
  function gust(x, y, r) { fx.gusts.push({ x: x, y: y, r: r, t: 0, life: 0.4, a: Math.random() * 6 }); burst(x, y - 20, '#C8F5A0', 10, 180, 0.5); }
  function afterimage(e) {
    var n = 5; for (var i = 0; i < n; i++) { var k = i / (n - 1); fx.ghosts.push({ cls: e.cls, x: e.x + (e.tx - e.x) * k, y: e.y + (e.ty - e.y) * k, t: -k * 0.08, life: 0.32, face: e.tx >= e.x ? 1 : -1 }); }
    if (e.cls === 'mage') { ring(e.x, e.y - 20, 30, '#C9B5FF', 0.3, 3); ring(e.tx, e.ty - 20, 36, '#FFF7E6', 0.35, 3); burst(e.tx, e.ty - 24, '#C9B5FF', 10, 120, 0.35); }
    else burst(e.x, e.y - 4, e.cls === 'knight' ? '#C9A26A' : '#C8F5A0', 8, 90, 0.35);
  }
  function spark(x, y, cls) {
    var col = cls === 'knight' ? '#FFF7E6' : cls === 'mage' ? '#C9B5FF' : '#9CF0B0';
    burst(x, y - 14, col, cls === 'knight' ? 5 : 4, cls === 'knight' ? 140 : 90, 0.28);
  }
  function shake(a) { if (G.state.shake !== 'on') return; var s = Math.min(C.shakeMax, a); fx.shakeA = Math.min(C.shakeMax, Math.max(fx.shakeA, s) + Math.min(fx.shakeA, s) * 0.3); fx.shakeT = 0.12; }
  function fly(x, y, col, kind) { fx.flies.push({ x: x, y: y, t: 0, col: col, kind: kind, d: 0.35 + Math.random() * 0.25 }); }
  function lvup(lv) { fx.lvup = { t: 0, lv: lv }; }
  function popup(title, sub, col, first) { fx.popup = { t: 0, title: title, sub: sub, col: col || INK, first: !!first }; }
  function banner(s, col, life) { fx.banner = { t: 0, s: s, col: col || P.danger, life: life || 3 }; }

  function rr(x, y, w, h, r) { A.rr(ctx, x, y, w, h, r); }
  function outText(s, x, y, size, col, w) { ctx.font = '900 ' + size + 'px ' + FONT; ctx.lineWidth = w || Math.max(3, size * 0.22); ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y); }

  // ---------- 한 프레임 ----------
  var eyeList = [], dtF = 0.016, auraC = {};
  function auraImg(col) { if (auraC[col]) return auraC[col]; var c = document.createElement('canvas'); c.width = 96; c.height = 32; var g = c.getContext('2d'), gr = g.createRadialGradient(48, 16, 2, 48, 16, 48); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.setTransform(1, 0, 0, 1 / 3, 0, 0); g.fillStyle = gr; g.fillRect(0, 0, 96, 96); return (auraC[col] = c); }
  /** 어둠 위에 그리는 눈빛 (어둠 속에서도 보이는 눈): 정예·대장 = 붉고 크게, 공격 예고 중엔 더 밝게 */
  function drawEyes() {
    if (!eyeList.length) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < eyeList.length; i += 5) { var x = eyeList[i], y = eyeList[i + 1], s = eyeList[i + 2], c = eyeList[i + 3], w = eyeList[i + 4], R = s * (c ? 4.2 : 2.6) * (1 + w * 0.8);
      ctx.globalAlpha = (c ? 0.75 : 0.32) + w * 0.4; ctx.drawImage(dotImg(c || '#CFE8C0'), x - R, y - R, R * 2, R * 2); }
    ctx.restore(); eyeList.length = 0;
  }
  var dotC = {};
  var shImg = null, crowd = 0;
  function shadowImg() { if (shImg) return shImg; var c = document.createElement('canvas'); c.width = 64; c.height = 24; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(10,6,16,.62)'); gr.addColorStop(0.7, 'rgba(10,6,16,.4)'); gr.addColorStop(1, 'rgba(10,6,16,0)'); g.setTransform(1, 0, 0, 24 / 64, 0, 0); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (shImg = c); }
  function dotImg(col) { if (dotC[col]) return dotC[col]; var c = document.createElement('canvas'); c.width = c.height = 32; var g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.18, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return (dotC[col] = c); }
  function frame(S, W, V, dt, ui) {
    eyeList.length = 0; dtF = dt || 0; if (kp.on) { kp.t += dt || 0; if (kp.t > 1) kp.on = false; }
    var dpr = V.dpr, sc = V.scale, p = W.p, Wd = W.wd, wpx = Wd.cols * TS, hpx = Wd.rows * TS;
    VW = V.vw || 360; VH = V.vh || 640; hoverId = ui.hover || 0; altOn = !!ui.alt;   // PC: 창 크기에 맞춘 논리 화면 (높이 600 기준)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = (MOOD ? '#141019' : '#3B4A33'); ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * V.ox, dpr * V.oy);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.clip();
    // 카메라 (버기를 화면 가운데보다 조금 아래에) — v0.6: 감쇠 반응 ~0.22초(프레임 시간 기반, 주사율과 무관) · 앞서 보기 최대 20px · 전투 중 무리 쪽으로 살짝 끌림
    var CM = C.cam, lk = 1 - Math.exp(-dt / CM.leadTau), lax = p.dead > 0 ? 0 : Math.max(-CM.lead, Math.min(CM.lead, p.vx * CM.leadK)), lay = p.dead > 0 ? 0 : Math.max(-CM.lead, Math.min(CM.lead, p.vy * CM.leadK));
    cam.lx = (cam.lx || 0) + (lax - (cam.lx || 0)) * lk; cam.ly = (cam.ly || 0) + (lay - (cam.ly || 0)) * lk;
    // 전투 끌림: 반경 pullR 안 살아 있는 몹 무리 중심 쪽으로 최대 30%, 길이 상한 40px, 끌림 자체도 0.4초 감쇠 (몹이 없어지면 부드럽게 0으로)
    var pn = 0, pcx = 0, pcy = 0, PR2 = CM.pullR * CM.pullR;
    for (var mi = 0; mi < W.mobs.length; mi++) { var mo = W.mobs[mi]; if (mo.hp <= 0) continue; var mdx = mo.x - p.x, mdy = mo.y - p.y; if (mdx * mdx + mdy * mdy < PR2) { pcx += mdx; pcy += mdy; pn++; } }
    var pgx = 0, pgy = 0; if (pn && p.dead <= 0) { pgx = pcx / pn * CM.pull; pgy = pcy / pn * CM.pull; var pl = Math.sqrt(pgx * pgx + pgy * pgy); if (pl > CM.pullMax) { pgx *= CM.pullMax / pl; pgy *= CM.pullMax / pl; } }
    // (v0.6.1) 걷는 중엔 끌림에서 「진행 방향 반대」 성분을 뺀다: 무리에게서 도망칠 때 카메라가 뒤(무리)로 끌리지 않고 가는 쪽 시야가 트임. 목표만 바뀌고 아래 0.4초 감쇠를 그대로 거쳐 프레임당 변화 ≤2px
    var pvl = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (pvl > 20 && (pgx || pgy)) { var pux = p.vx / pvl, puy = p.vy / pvl, pdot = pgx * pux + pgy * puy; if (pdot < 0) { pgx -= pdot * pux * CM.walkBack; pgy -= pdot * puy * CM.walkBack; } }
    var pk = 1 - Math.exp(-dt / CM.pullTau); cam.px = (cam.px || 0) + (pgx - (cam.px || 0)) * pk; cam.py = (cam.py || 0) + (pgy - (cam.py || 0)) * pk;
    var tx = Math.max(0, Math.min(wpx - VW, p.x - VW / 2 + cam.lx + cam.px)), ty = Math.max(0, Math.min(hpx - VH, p.y - VH * 0.55 + cam.ly + cam.py));
    if (wpx < VW) tx = (wpx - VW) / 2; if (hpx < VH) ty = (hpx - VH) / 2;   // 던전처럼 지도가 화면보다 작으면 가운데
    // 순간이동(resetCam): 가까우면(화면 1.2배 안) 부드럽게 따라가고, 멀면(귀환·던전 입장) 바로 옮김
    if (cam.init && cam.jump) { cam.jump = false; if (Math.abs(tx - cam.x) > VW * CM.snapK || Math.abs(ty - cam.y) > VH * CM.snapK) cam.init = false; }
    if (!cam.init) { cam.x = tx; cam.y = ty; cam.init = true; cam.lx = cam.ly = cam.px = cam.py = 0; }
    var k = 1 - Math.exp(-dt / CM.tau); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    var sx = 0, sy = 0;
    if (fx.shakeT > 0) { fx.shakeT -= dt; var e = Math.max(0, fx.shakeT / 0.12), rt = performance.now() / 1000; sx = Math.sin(rt * 90) * fx.shakeA * e; sy = Math.cos(rt * 70) * fx.shakeA * e; if (fx.shakeT <= 0) fx.shakeA = 0; }
    var pxk = dpr * sc, cx0 = Math.round(cam.x * pxk) / pxk, cy0 = Math.round(cam.y * pxk) / pxk;   // 기기 픽셀에 맞춰 반올림 (타일 경계 떨림 없음)
    ctx.save(); ctx.translate(-cx0 + sx, -cy0 + sy);

    // 땅: 보이는 청크만
    var miss = 0, CP = Wd.chunk * TS, c0 = Math.floor(cx0 / CP), c1 = Math.floor((cx0 + VW) / CP), r0 = Math.floor(cy0 / CP), r1 = Math.floor((cy0 + VH) / CP);
    for (var cy = r0; cy <= r1; cy++) for (var cx = c0; cx <= c1; cx++) {
      if (cx < 0 || cy < 0 || cx >= Wd.ccols || cy >= Wd.crows) continue;
      if (!A.hasChunk(cx, cy, Wd)) miss++;
      ctx.drawImage(A.chunk(Wd, cx, cy), cx * CP, cy * CP, CP, CP);
    }
    // 유휴 프레임: 곧 보일 이웃 청크를 한 프레임에 1장만 미리 그림 (경계를 넘을 때 즉석 그리기로 끊기지 않게)
    if (!miss) {
      var M = 200, best = null, bd = 1e18, pc0 = Math.floor((cx0 - M) / CP), pc1 = Math.floor((cx0 + VW + M) / CP), pr0 = Math.floor((cy0 - M) / CP), pr1 = Math.floor((cy0 + VH + M) / CP);
      for (cy = pr0; cy <= pr1; cy++) for (cx = pc0; cx <= pc1; cx++) {
        if (cx < 0 || cy < 0 || cx >= Wd.ccols || cy >= Wd.crows || A.hasChunk(cx, cy, Wd)) continue;
        var dd = Math.pow((cx + 0.5) * CP - p.x, 2) + Math.pow((cy + 0.5) * CP - p.y, 2);
        if (dd < bd) { bd = dd; best = [cx, cy]; }
      }
      if (best) A.chunk(Wd, best[0], best[1], true);
    }
    // 용암 일렁임 (보이는 용암 칸)
    var tx0 = Math.max(0, Math.floor(cx0 / TS) - 1), tx1 = Math.min(Wd.cols - 1, Math.floor((cx0 + VW) / TS) + 1), ty0 = Math.max(0, Math.floor(cy0 / TS) - 1), ty1 = Math.min(Wd.rows - 1, Math.floor((cy0 + VH) / TS) + 2);
    var list = [], i, j, o;
    ctx.globalAlpha = 0.35 + Math.sin(W.t * 3) * 0.15; ctx.fillStyle = '#FFE38A';
    var lv = 0; lavaL.length = 0;   // 용암 반짝임은 한 경로로 모아 한 번만 칠함 (화산 60fps)
    for (j = ty0; j <= ty1; j++) for (i = tx0; i <= tx1; i++) {
      var t = Wd.T[j * Wd.cols + i];
      if (t === 3) { if (lavaL.length < 400) lavaL.push(i, j); if (!lv) { ctx.beginPath(); lv = 1; } var lx = (i + 0.5) * TS, ly = (j + 0.5) * TS, lr = 7 + Math.sin(W.t * 4 + i * 1.7 + j) * 3; ctx.moveTo(lx + lr, ly); ctx.arc(lx, ly, lr, 0, Math.PI * 2); }
      else if (t === 11) list.push({ y: (j + 0.85) * TS, k: 'tall', i: i, j: j });
    }
    if (lv) ctx.fill();
    ctx.globalAlpha = 1;
    // 쉼터·마을·도전의 돌
    Wd.camps.forEach(function (c, ci) {
      var q = K.campPx(c); if (q.x < cx0 - 120 || q.x > cx0 + 480 || q.y < cy0 - 120 || q.y > cy0 + 760) return;
      list.push({ y: q.y, k: 'fire', x: q.x });
      list.push({ y: q.y - 6, k: 'npc', kind: 'buka', x: q.x - 40, label: '상점' });
      list.push({ y: q.y - 6, k: 'npc', kind: 'ybuggi', x: q.x + 40, label: '강화' });
      if (ci === 0) { [[-150, -110], [130, -120], [-170, 70], [160, 80]].forEach(function (h, hi) { list.push({ y: q.y + h[1], k: 'house', x: q.x + h[0], v: hi }); }); }
      else list.push({ y: q.y - 50, k: 'tent', x: q.x });
    });
    var sp = K.stonePx();
    if (!W.dg && Math.abs(sp.x - cx0 - VW / 2) < VW / 2 + 220 && Math.abs(sp.y - cy0 - VH / 2) < VH / 2 + 180) list.push({ y: sp.y, k: 'stone', x: sp.x });
    // 던전 입구 (월드) · 던전 안 횃불·상자·출구
    if (!W.dg) K.dgEntrances().forEach(function (e, ei) { if (Math.abs(e.x - cx0 - VW / 2) < VW / 2 + 120 && Math.abs(e.y - cy0 - VH / 2) < VH / 2 + 100) list.push({ y: e.y, k: 'dgDoor', x: e.x, e: e, rest: K.dgRest(W, ei) }); });
    else {
      W.dg.map.torches.forEach(function (q) { if (Math.abs(q.x - cx0 - VW / 2) < VW / 2 + 80 && Math.abs(q.y - cy0 - VH / 2) < VH / 2 + 80) list.push({ y: q.y, k: 'torch', x: q.x }); });
      if (W.dg.chest) list.push({ y: W.dg.chest.y, k: 'chest', x: W.dg.chest.x, open: W.dg.chest.open });
      if (W.dg.exit) list.push({ y: W.dg.exit.y - 30, k: 'exit', x: W.dg.exit.x, y0: W.dg.exit.y });
    }
    // 보스 빨간 원 (땅 위)
    W.zones.forEach(function (z) {
      var f = 1 - z.t / z.t0;
      if (z.k === 'slam') {
        ctx.fillStyle = 'rgba(226,72,59,' + (0.14 + f * 0.18) + ')'; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(226,72,59,.9)'; ctx.stroke();
        ctx.fillStyle = 'rgba(226,72,59,.35)'; ctx.beginPath(); ctx.arc(z.x, z.y, z.r * f, 0, Math.PI * 2); ctx.fill();
      } else if (z.k === 'meteor' || z.k === 'rain') {
        ctx.lineWidth = 2.5; ctx.strokeStyle = z.k === 'meteor' ? 'rgba(255,227,138,.9)' : 'rgba(242,226,138,.8)'; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        if (z.k === 'meteor' && z.mine && Math.random() < 0.08) circle(z.x, z.y, z.r * 0.9, '#FFB36A', 0.5);
        if (z.k === 'meteor') { var my = z.y - 260 * (1 - f); ctx.fillStyle = '#FFE38A'; ctx.beginPath(); ctx.arc(z.x + 60 * (1 - f), my, 12, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
      }
    });
    // 스킬 장판: 불 장판(일렁이는 주황) · 칼날 폭풍(돌아가는 칼 3개) · 별빛 구슬(빛 공 + 꼬리)
    W.zones.forEach(function (z) {
      if (z.k === 'efire') {   // 정예 불씨 발자국 (빨강 테두리 = 적의 불)
        var ef = Math.min(1, z.t / 0.6, (z.t0 - z.t) / 0.25);
        ctx.globalAlpha = ef * (0.32 + Math.sin(W.t * 11 + z.x) * 0.08); ctx.fillStyle = '#E2483B'; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = ef * 0.9; ctx.strokeStyle = '#FF7A3C'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#FFD36A'; for (var fi = 0; fi < 3; fi++) { var fa = W.t * 3 + fi * 2.1 + z.y; ctx.beginPath(); ctx.ellipse(z.x + Math.cos(fa) * z.r * 0.45, z.y + Math.sin(fa) * z.r * 0.2 - 4 - Math.abs(Math.sin(W.t * 8 + fi)) * 7, 2.5, 5.5, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
      } else if (z.k === 'burn') {
        ctx.globalAlpha = 0.28 + Math.sin(W.t * 9 + z.x) * 0.08; ctx.fillStyle = '#FF8A3C'; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.7; ctx.fillStyle = '#FFE38A'; for (var bi = 0; bi < 4; bi++) { var ba = W.t * 2 + bi * 1.6 + z.x; ctx.beginPath(); ctx.ellipse(z.x + Math.cos(ba) * z.r * 0.5, z.y + Math.sin(ba) * z.r * 0.25 - Math.abs(Math.sin(W.t * 7 + bi)) * 8, 3, 6, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
      } else if (z.k === 'aura') {
        ctx.save(); ctx.translate(z.x, z.y - 16);
        for (var ai = 0; ai < 3; ai++) { var aa = W.t * 9 + ai * 2.094; ctx.save(); ctx.translate(Math.cos(aa) * z.r * 0.75, Math.sin(aa) * z.r * 0.4); ctx.rotate(aa + 1.57); A.poly(ctx, [[0, -14], [5, 0], [0, 14], [-5, 0]], '#E8EEF5', 2); ctx.restore(); }
        ctx.globalAlpha = 0.35; ctx.strokeStyle = '#FFF7E6'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, z.r * 0.75, z.r * 0.4, 0, W.t * 9, W.t * 9 + 4); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.restore();
      } else if (z.k === 'orb') {
        ctx.globalAlpha = 0.25; ctx.fillStyle = '#B79CFF'; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.5; ctx.fillStyle = '#E4DAFF'; ctx.beginPath(); ctx.arc(z.x - z.vx * 0.08, z.y - 24 - z.vy * 0.08, 9, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        A.el(ctx, z.x, z.y - 24, 11, 11, '#C9B5FF', 2.5); A.el(ctx, z.x - 3, z.y - 27, 4, 4, '#fff');
        if (Math.random() < 0.5) burst(z.x, z.y - 24, '#E4DAFF', 1, 40, 0.4);
      }
    });
    // 한 방 범위 (마법사 은하 폭발 · 요정 숲바람): 땅에 큰 원
    W.zones.forEach(function (z) {
      if (z.k !== 'ult') return;
      ctx.lineWidth = 3; ctx.strokeStyle = S.cls === 'mage' ? 'rgba(183,156,255,.9)' : 'rgba(156,240,176,.85)'; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      if (S.cls === 'mage' && Math.random() < 0.5) circle(z.x, z.y, z.r * (0.4 + Math.random() * 0.5), '#C9B5FF', 0.4);
    });
    // 먹물 자국 (땅 위, 번졌다가 마름)
    for (i = fx.stains.length - 1; i >= 0; i--) {
      o = fx.stains[i]; o.t += dt; var se = o.t / o.life; if (se >= 1) { fx.stains.splice(i, 1); continue; }
      var sr = o.r * (se < 0.12 ? se / 0.12 : 1); ctx.globalAlpha = (se > 0.6 ? (1 - se) / 0.4 : 1) * 0.6; ctx.fillStyle = C.mood.ink[0];
      ctx.beginPath(); ctx.ellipse(o.x, o.y, sr, sr * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      for (var sk = 0; sk < 4; sk++) { var sa2 = o.a + sk * 1.7; ctx.beginPath(); ctx.ellipse(o.x + Math.cos(sa2) * sr * 1.15, o.y + Math.sin(sa2) * sr * 0.5, sr * 0.2, sr * 0.1, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    // 체력·마나 구슬
    for (i = 0; i < W.orbs.length; i++) { o = W.orbs[i]; var ob = Math.sin(W.t * 5 + i) * 2, oc = o.k === 'hp' ? '#FF6A7A' : '#6AA8FF'; ctx.globalAlpha = 0.35; ctx.fillStyle = oc; ctx.beginPath(); ctx.arc(o.x, o.y - 10 + ob, 10, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; A.el(ctx, o.x, o.y - 10 + ob, 5.5, 5.5, oc, 2); A.el(ctx, o.x - 1.5, o.y - 12 + ob, 1.6, 1.6, '#fff'); }
    // 쓰러진 몬스터 (날아가며 사라짐)
    for (i = fx.corpses.length - 1; i >= 0; i--) {
      o = fx.corpses[i];
      var held = o.hold && performance.now() < o.hold, cdt = held ? 0 : dt;   // (v0.6) 처치 멈춤: 정예·대장 50ms · 일반 25ms 그 자리에 멈춤 (그림만 · 입력·계산 그대로)
      if (held) { if (!o.hold0) o.hold0 = performance.now(); o.hold1 = performance.now(); }   // 멈춰 그린 첫 프레임 ~ 마지막 프레임 (6번 타격 정지 재기와 같음)
      if (!held && o.hold0 && !o.holdDone) { o.holdDone = 1; if (G.killStop) G.killStop(o.hold1 - o.hold0, o.big); }
      o.t += cdt; var ce = o.t / o.life; if (ce >= 1) { fx.corpses.splice(i, 1); continue; }
      var pdt = Math.max(0, Math.min(cdt, C.look.corpse.push - o.pt)); o.pt += cdt;   // 밀림은 0.1초 동안만 (멈춤 시간은 빼고)
      o.x += o.vx * pdt; o.y += o.vy * pdt; o.z += o.vz * cdt; o.vz -= 700 * cdt; if (o.z < 0) { o.z = 0; o.vz = 0; }
      var cs = A.mobSprite(o.type); ctx.save(); ctx.translate(o.x, o.y - o.z); ctx.rotate(o.rot * o.t * 0.25); ctx.scale(o.sc * (1 + ce * 0.3), o.sc * (1 - ce * 0.6)); ctx.globalAlpha = 1 - ce;
      ctx.drawImage(cs.cv, -cs.ax, -cs.ay, cs.w, cs.h); ctx.restore(); ctx.globalAlpha = 1;
    }
    // 땅에 떨어진 장비: 등급 색 빛기둥 + 아이콘 (가까이 가면 저절로 주움)
    for (i = 0; i < W.drops.length; i++) { o = W.drops[i]; if (Math.abs(o.x - cx0 - VW / 2) < VW / 2 + 40 && Math.abs(o.y - cy0 - VH / 2) < VH / 2 + 40) drawDrop(o, W); }
    // 캐릭터들
    crowd = 0; for (i = 0; i < W.mobs.length; i++) { o = W.mobs[i]; if (Math.abs(o.x - cx0 - VW / 2) < VW / 2 + 80 && Math.abs(o.y - cy0 - VH / 2) < VH / 2 + 60) { list.push({ y: o.y, k: 'mob', o: o }); crowd++; } }
    list.push({ y: p.y, k: 'me' });
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) drawItem(list[i], S, W);
    // 정령·탄
    W.spirits.forEach(function (s) {
      var big = s.k === 'bigspirit', sx2 = s.x, sy2 = s.y + Math.sin(W.t * 5) * 3;
      ctx.fillStyle = big ? 'rgba(255,242,168,.35)' : 'rgba(200,245,160,.35)'; ctx.beginPath(); ctx.arc(sx2, sy2, big ? 14 : 10, 0, Math.PI * 2); ctx.fill();
      A.el(ctx, sx2 - 6, sy2 - 3, 5, 3, '#C8F5A0', 1.5, -0.5); A.el(ctx, sx2 + 6, sy2 - 3, 5, 3, '#C8F5A0', 1.5, 0.5);
      A.el(ctx, sx2, sy2, big ? 7 : 5, big ? 7 : 5, big ? '#FFF2A8' : '#E8FFD0', 2);
      if (s.t < 2 && Math.floor(W.t * 8) % 2) { ctx.globalAlpha = 0.4; A.el(ctx, sx2, sy2, 8, 8, '#fff'); ctx.globalAlpha = 1; }
    });
    W.shots.forEach(function (s) {
      var a = Math.atan2(s.ty - s.y, s.tx - s.x);
      if (s.kind === 'arrow') { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a); A.line(ctx, [[-12, 0], [4, 0]], 4); A.line(ctx, [[-12, 0], [4, 0]], 2, '#F6E7C8'); A.poly(ctx, [[8, 0], [2, -4], [2, 4]], s.color, 1.5); ctx.restore(); }
      else { var r = s.kind === 'fire' ? 8 : s.kind === 'mote' ? 4 : 6; ctx.fillStyle = s.color; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(s.x - Math.cos(a) * 8, s.y - Math.sin(a) * 8, r * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; A.el(ctx, s.x, s.y, r, r, s.color, 2); }
    });
    W.eshots.forEach(function (e) {
      if (e.kind === 'shard') { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(W.t * 6); A.poly(ctx, [[0, -6], [5, 0], [0, 6], [-5, 0]], '#C9F1FF', 2); ctx.restore(); }
      else { ctx.fillStyle = 'rgba(255,200,90,.35)'; ctx.beginPath(); ctx.arc(e.x, e.y, 8, 0, Math.PI * 2); ctx.fill(); A.el(ctx, e.x, e.y, 4.5, 4.5, '#FFD36A', 2); }
    });
    drawFx(W, dt);
    ctx.restore();   // 카메라

    // 동굴: 좁은 시야
    var here = K.regionAt(p.x, p.y), wantDark = !W.dg && C.regions[here] && C.regions[here].fx === 'dark' ? 1 : 0;
    dark += (wantDark - dark) * Math.min(1, dt * 2.5);
    var DL = darkLv();
    if (W.dg) drawDgDark(W, cx0 - sx, cy0 - sy, DL);
    else if (DL > 0) drawTorch(S, W, p.x - cx0 + sx, p.y - cy0 - 20 + sy, cx0 - sx, cy0 - sy, here, dt, DL);
    else if (!MOOD && dark > 0.02) drawDark(p.x - cx0 + sx, p.y - cy0 - 20 + sy, V);
    ctx.save(); ctx.translate(-cx0 + sx, -cy0 + sy);   // 어둠 위: 빛기둥 · 눈 · 글자·숫자
    drawLit(W, cx0, cy0, DL); if (eyeList.length) drawEyes(); drawTexts(W, dt);
    ctx.restore();
    if (MOOD) drawAir(W, dt, cx0, cy0);

    V0 = V; drawHud(S, W, dt, ui, cx0, cy0);
    // (v0.6.1) 치명타·궁극기 1프레임 흰 번쩍임 (흔들림 끔이면 없음)
    if (fx.flashF > 0) { fx.flashF = 0; fx.flashN = (fx.flashN || 0) + 1; ctx.save(); ctx.globalAlpha = C.flashA; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
    ctx.restore();
  }
  /** (v0.6.1) 흰 번쩍임 1프레임 요청. 흔들림 끔(움직임 줄이기 포함)이면 켜지지 않음 · (v0.6.2) 「입자 끔」(효과 끄기)에서도 꺼짐 ·
   *  0.35초 안 거듭 요청은 무시 → 최대 약 2.9Hz (접근성 ≤3Hz, v0.6.1 은 250ms = 4Hz 였음) */
  function flash() { if (G.state.shake !== 'on') return false; if (G.state.parts === 'off') return false; var t = performance.now(); if (t - (fx.flashAt || -1e9) < (C.flashGapMs || 350)) return false; fx.flashAt = t; fx.flashF = 1; return true; }

  function drawItem(it, S, W) {
    var o, d, sp, x, y;
    if (it.k === 'tall') {
      var ri = W.wd.R[it.j * W.wd.cols + it.i], kind = A.tallKind(ri, it.i, it.j); sp = A.tallSprite(kind, G.world.hash(it.i, it.j, 3) < 0.5);
      x = (it.i + 0.5) * TS + (G.world.hash(it.i, it.j, 8) - 0.5) * 8; y = (it.j + 0.85) * TS;
      ctx.drawImage(shadowImg(), x - 17, y - 6, 34, 12);
      ctx.drawImage(sp.cv, x - sp.ax, y - sp.ay, sp.w, sp.h);
    } else if (it.k === 'mob') {
      o = it.o; d = C.mobs[o.type]; sp = A.mobSprite(o.type);
      var fly = /moth|ashwing|wraith/.test(d.look), heavy = d.boss || /treant|golem2|frostbrute|lavabeast/.test(d.look);
      var bob = o.st === 'chase' || o.st === 'idle' ? (fly ? Math.sin(W.t * 4 + o.id) * 3 + 3 : Math.abs(Math.sin(W.t * (heavy ? 4.5 : 7) + o.id)) * (heavy ? 2.5 : 1.5)) : fly ? 3 : 0;
      // v0.4 공격 예고: 뒤로 젖히며 몸을 키움 (빨간 예고선) → 앞으로 덮침. 맞으면 움찔
      var wk = o.st === 'wind' ? Math.max(0, Math.min(1, 1 - o.t / (d.wind || 0.5))) : 0, cdT = d.cd * (o.cdM || 1), lunge = o.st === 'cool' && cdT - o.t < 0.16 ? 1 - (cdT - o.t) / 0.16 : 0;
      var lean = -0.26 * wk + 0.24 * lunge + (o.flash > 0 ? -0.12 : 0), wob = o.st === 'wind' ? Math.sin(W.t * 50) * 0.8 * wk : 0, pop = o.flash > 0 ? 1.06 : 1, sq = 1 + wk * 0.08 - lunge * 0.05;
      var esc = o.elite ? 1.28 : 1, headY = o.y + (sp.top || -d.r * 2.4) * esc * (o.sm || 1) - bob;
      if (wk > 0) {   // 땅의 빨간 예고: 근접 = 앞쪽 부채꼴, 원거리 = 겨누는 선
        var pa = Math.atan2(W.p.y - o.y, W.p.x - o.x), rr2 = d.rng + d.r + 22;
        ctx.save(); ctx.globalAlpha = 0.18 + wk * 0.4; ctx.fillStyle = '#C8241C'; ctx.strokeStyle = '#FF4A3A'; ctx.lineWidth = 1.5;
        if (d.shot) { ctx.globalAlpha = 0.25 + wk * 0.5; ctx.beginPath(); ctx.moveTo(o.x, o.y - 10); ctx.lineTo(o.x + Math.cos(pa) * 260, o.y - 10 + Math.sin(pa) * 260); ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]); }
        else { ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.ellipse(o.x, o.y, rr2, rr2 * 0.5, 0, pa - 0.7, pa + 0.7); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 0.5 + wk * 0.4; ctx.stroke(); }
        ctx.restore();
      }
      if (o.elite || o.boss) {   // 정예·대장: 발밑 붉은 기운 + 피어오르는 불씨
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 + Math.sin(W.t * 5 + o.id) * 0.06; ctx.drawImage(auraImg(o.boss ? '#FF5A2A' : '#E0242A'), o.x - d.r * 2.4 * esc, o.y - d.r * 1.3 * esc, d.r * 4.8 * esc, d.r * 1.6 * esc); ctx.restore();
        if (Math.random() < (o.boss ? 0.5 : 0.25) * dtF * 60) { var q0 = fx.pool.pop() || {}; q0.x = o.x + (Math.random() - 0.5) * d.r * 2 * esc; q0.y = o.y - Math.random() * d.r; q0.vx = (Math.random() - 0.5) * 20; q0.vy = -40 - Math.random() * 40; q0.t = 0; q0.life = 0.9; q0.col = Math.random() < 0.5 ? '#FF6A2A' : '#FFB04A'; q0.r = 1.5 + Math.random() * 1.5; q0.sh = 4; fx.parts.push(q0); }
      }
      if (MOOD) {   // 오염된 몸: 발밑에 번지는 먹 그림자 + 피어오르는 검은 김 (오리지널)
        ctx.drawImage(shadowImg(), o.x - d.r * 1.25, o.y - d.r * 0.45, d.r * 2.5, d.r * 0.9);   // 구운 그림자 1장 (경로 칠하기 대신)
        ctx.fillStyle = 'rgba(18,12,26,.22)';
        if (o.elite || o.boss || crowd < 24) for (var wi = 0; wi < 2; wi++) { var wt = (W.t * 0.7 + o.id * 0.37 + wi * 0.5) % 1, wx = o.x + Math.sin(o.id + wi * 2.3 + W.t) * d.r * 0.6; ctx.globalAlpha = 1 - wt; ctx.beginPath(); ctx.ellipse(wx, o.y - wt * d.r * 1.6, d.r * (0.22 + wt * 0.2), d.r * (0.16 + wt * 0.12), 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
      } else { ctx.fillStyle = 'rgba(43,33,24,.2)'; ctx.beginPath(); ctx.ellipse(o.x, o.y, d.r * 0.95, d.r * 0.32, 0, 0, Math.PI * 2); ctx.fill(); }
      if (hoverId === o.id) { ctx.strokeStyle = o.boss || o.elite ? '#FF9AE0' : '#FFD36A'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(o.x, o.y, d.r * 1.25, d.r * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.save(); ctx.translate(o.x + wob, o.y - bob);
      if (o.face < 0) ctx.scale(-1, 1);   // 몬스터만 좌우 뒤집음 (버기는 뒤집지 않음)
      if (o.sm) ctx.scale(o.sm, o.sm);
      if (lean) ctx.rotate(lean);
      if (o.elite) { ctx.scale(1.28, 1.28); ctx.globalAlpha = 0.5 + Math.sin(W.t * 6) * 0.2; ctx.drawImage(eliteGlow(o.type, '#E0242A'), -sp.ax - 8, -sp.ay - 8, sp.w + 16, sp.h + 16); ctx.globalAlpha = 1; }
      ctx.scale(pop, pop * sq);
      if (sp.eyes && sp.eyes.length) { var ec = o.elite || o.boss ? '#FF3A2A' : null, cs2 = Math.cos(lean), sn2 = Math.sin(lean), fs = (o.face < 0 ? -1 : 1), k3 = esc * (o.sm || 1) * pop;
        for (var ei = 0; ei < sp.eyes.length; ei++) { var ex = sp.eyes[ei][0] * k3, ey = sp.eyes[ei][1] * k3 * sq; eyeList.push(o.x + wob + fs * (ex * cs2 - ey * sn2), o.y - bob + (ex * sn2 + ey * cs2), sp.eyes[ei][2] * k3, ec, wk); } }
      if (o.stun > 0) ctx.globalAlpha = 0.85;
      ctx.drawImage(sp.cv, -sp.ax, -sp.ay, sp.w, sp.h);
      if (o.hitAt) {   // v0.5 맞은 순간: 몸 실루엣 그대로 흰빛 번쩍 (첫 프레임 진하게 → 60ms 안에 사라짐, 실제 시간)
        var fk = performance.now() - o.hitAt;
        if (fk < 60) { ctx.globalAlpha = fk < 17 ? 0.92 : 0.92 * (1 - (fk - 17) / 43); ctx.drawImage(whiteSil(o.type), -sp.ax, -sp.ay, sp.w, sp.h); }
        else o.hitAt = 0;
      }
      ctx.restore(); ctx.globalAlpha = 1;
      if (o.st === 'wind' && wk > 0.35) { ctx.textAlign = 'center'; outText('!', o.x, headY - 6, 14 + wk * 6, '#FF6A4A', 3); ctx.textAlign = 'left'; }
      if (o.boss) for (var zi = 0; zi < W.zones.length; zi++) { var bz = W.zones[zi]; if (bz.k !== 'slam' || bz.src !== o.id) continue;   // v0.6 대장 큰 공격 전조: 몸에 붉은 기운이 차오르고 머리 위 「!!」 + 붉은 원까지 이어진 선
        var bf = 1 - bz.t / bz.t0; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 + bf * 0.45; ctx.drawImage(auraImg('#FF3A2A'), o.x - d.r * 3, o.y - d.r * 1.6, d.r * 6, d.r * 2.2); ctx.restore();
        ctx.save(); ctx.globalAlpha = 0.35 + bf * 0.4; ctx.strokeStyle = '#FF4A3A'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(o.x, o.y - d.r); ctx.lineTo(bz.x, bz.y); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        ctx.textAlign = 'center'; outText('!!', o.x, headY - 14 - bf * 4, 16 + bf * 8, bf > 0.6 && Math.floor(W.t * 12) % 2 ? '#FFE38A' : '#FF5A3A', 4); ctx.textAlign = 'left'; break; }
      if (o.stun > 0) for (var s = 0; s < 3; s++) { var a = W.t * 4 + s * 2.1; A.el(ctx, o.x + Math.cos(a) * d.r * 0.7, o.y - d.r * 2 + Math.sin(a) * 3, 2.5, 2.5, '#FFE38A', 1); }
      if (o.slowT > 0) { ctx.strokeStyle = 'rgba(168,223,245,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(o.x, o.y, d.r, d.r * 0.35, 0, 0, Math.PI * 2); ctx.stroke(); }
      if (!o.boss && o.hp < o.max) { var bw = d.r * 2; ctx.fillStyle = INK; ctx.fillRect(o.x - bw / 2 - 1, o.y + 4, bw + 2, 5); ctx.fillStyle = '#E25A4E'; ctx.fillRect(o.x - bw / 2, o.y + 5, bw * Math.max(0, o.hp / o.max), 3); }
      if (o.elite) {
        ctx.textAlign = 'center'; outText('★ ' + o.ename, o.x, headY - 10, 10, '#FF6A5A', 3);
        if (o.tr) { var TR = C.feel.traits, tw = o.tr.length * 12; o.tr.forEach(function (k, ti2) { A.el(ctx, o.x - tw / 2 + 6 + ti2 * 12, headY - 1, 4.5, 4.5, TR[k].col, 1.5); }); }
        ctx.textAlign = 'left';
        if (o.shield > 0) { var sa2 = Math.min(1, o.shield * 3); ctx.globalAlpha = 0.28 * sa2; ctx.fillStyle = '#D9C4FF'; ctx.beginPath(); ctx.arc(o.x, o.y - d.r, d.r * 1.9, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 0.85 * sa2; ctx.strokeStyle = '#B48CFF'; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 0.7 * sa2; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(o.x - d.r * 0.8, o.y - d.r * 2, d.r * 0.35, d.r * 0.2, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
        if (o.cdM && (o.st === 'chase')) { ctx.strokeStyle = 'rgba(95,211,245,.8)'; ctx.lineWidth = 2; for (var li = 0; li < 3; li++) { var ly = o.y - d.r * (0.6 + li * 0.5); ctx.beginPath(); ctx.moveTo(o.x - o.face * (d.r + 4), ly); ctx.lineTo(o.x - o.face * (d.r + 14 + li * 3), ly); ctx.stroke(); } }
      }
      if (o.lv - S.lv >= 4 && !o.boss) outText('Lv' + o.lv, o.x - 10, o.y + 18, 9, '#FF9A8A', 2.5);
      if (o.subT > 0) {   // 무력화: 빛 사슬 고리 세 겹 + 남은 시간 호 (봉인 장치 X 로 격리)
        var sr = d.r * 1.7, sf = o.subT / (o.subT0 || 1), cy = o.y - d.r;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(184,214,255,.75)'; ctx.lineWidth = 2;
        for (var ci = 0; ci < 3; ci++) { var ca = W.t * (1.4 + ci * 0.5) + ci * 2.1; ctx.beginPath(); ctx.ellipse(o.x, cy, sr, sr * 0.34, ca % Math.PI, 0, Math.PI * 2); ctx.stroke(); }
        for (var ck = 0; ck < 8; ck++) { var kk = W.t * 1.8 + ck * Math.PI / 4; A.el(ctx, o.x + Math.cos(kk) * sr, cy + Math.sin(kk) * sr * 0.34, 3, 2, '#DDEBFF', 1); }
        ctx.restore();
        ctx.strokeStyle = 'rgba(14,16,18,.85)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(o.x, o.y - d.r * 2.9 - 18, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = sf > 0.35 ? '#B8D6FF' : '#FF7A6A'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(o.x, o.y - d.r * 2.9 - 18, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sf); ctx.stroke();
        ctx.textAlign = 'center'; outText('⛓', o.x, o.y - d.r * 2.9 - 14, 11, '#DDEBFF', 3);
        var LOe = G.LORE && G.LORE.byType[o.type], capOk = W.capOn !== false && (S.scrolls.cap || 0) > 0;
        if (capOk && !(W.p.cap && W.p.cap.id === o.id)) {   // v0.6 봉인 가능: 바닥에 차가운 빛 원(맥박) + 「⛓ 봉인 가능 · X」 — 때리지 말고 격리로
          var pu = 0.5 + 0.5 * Math.sin(W.t * 6);
          ctx.save(); ctx.globalAlpha = 0.18 + pu * 0.14; ctx.fillStyle = '#7FD8FF'; ctx.beginPath(); ctx.ellipse(o.x, o.y, d.r * 1.9, d.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.7 + pu * 0.3; ctx.strokeStyle = '#DFF6FF'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -W.t * 20; ctx.stroke(); ctx.setLineDash([]); ctx.restore();
          outText('⛓ 봉인 가능 · X', o.x, o.y + 24, 11, '#9FE8FF', 3);
        } else if (LOe) outText(LOe.code + ' · 무력화' + (capOk ? '' : ' (봉인 장치 없음)'), o.x, o.y + 22, 10, capOk ? '#B8D6FF' : '#9A9AA6', 3);
        if (W.p.cap && W.p.cap.id === o.id) { var cpf = 1 - W.p.cap.t / W.p.cap.t0; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#DDEBFF'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W.p.x, W.p.y - 24); ctx.lineTo(o.x, cy); ctx.stroke(); ctx.globalAlpha = 0.25 + cpf * 0.5; ctx.fillStyle = '#B8D6FF'; ctx.beginPath(); ctx.ellipse(o.x, cy, sr * (1.2 - cpf * 0.6), sr * (1.2 - cpf * 0.6), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        ctx.textAlign = 'left';
      } else if (o.enr) { ctx.strokeStyle = 'rgba(255,90,74,' + (0.5 + Math.sin(W.t * 9) * 0.3) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(o.x, o.y, d.r * 1.3, d.r * 0.48, 0, 0, Math.PI * 2); ctx.stroke(); }
    } else if (it.k === 'me') {
      var p = W.p, kind2 = S.cls;
      if (p.wall > 0) { ctx.strokeStyle = 'rgba(233,185,73,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y - 22, 30, 0, Math.PI * 2); ctx.stroke(); }
      if (p.roar > 0) { ctx.fillStyle = 'rgba(226,90,78,.15)'; ctx.beginPath(); ctx.arc(p.x, p.y - 20, 28, 0, Math.PI * 2); ctx.fill(); }
      var al = p.dead > 0 ? 0.45 : p.inv > 0 && p.hurtT <= 0 && Math.floor(W.t * 14) % 2 ? 0.6 : 1, HA = C.heroAnim[kind2];
      if (S.morphType && S.buff.morph > 0) { drawMorph(S, W, p, al); return; }
      // 직업 캐릭터 (js/heroes.js): 대기·걷기·공격·시전·맞음·레벨업 모션이 직업마다 다름
      G.heroes.draw(ctx, kind2, p.x, p.y, {
        t: W.t, walk: p.moving && p.dead <= 0, face: p.face,
        atk: p.atkA > 0 ? 1 - p.atkA / p.atkDur : -1, cast: p.castT > 0 ? 1 - p.castT / HA.cast : -1,
        hurt: p.hurtT > 0 ? 1 - p.hurtT / HA.hurt : -1, lv: fx.lvup && fx.lvup.t < 1.4 ? fx.lvup.t / 1.4 : -1, dead: p.dead > 0, gear: S.gear
      }, 1, al);
      if (p.cap) { var cq = 1 - p.cap.t / p.cap.t0; ctx.strokeStyle = 'rgba(14,16,18,.85)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(p.x, p.y - 22, 34, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = '#DDEBFF'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y - 22, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cq); ctx.stroke(); ctx.textAlign = 'center'; outText('격리 중 ' + Math.round(cq * 100) + '%', p.x, p.y - 64, 11, '#DDEBFF', 3); ctx.textAlign = 'left'; }
    } else if (it.k === 'npc') {
      ctx.fillStyle = 'rgba(43,33,24,.2)'; ctx.beginPath(); ctx.ellipse(it.x, it.y + 6, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
      G.sprites.draw(ctx, it.kind, it.x, it.y + 6 - Math.abs(Math.sin(W.t * 2 + it.x)) * 1.5, 0, 1, 0.85);
      ctx.font = '800 10px ' + FONT; ctx.textAlign = 'center'; var w = ctx.measureText(it.label).width + 10;
      ctx.fillStyle = 'rgba(16,18,21,.9)'; ctx.fillRect(it.x - w / 2, it.y - 56, w, 15); ctx.lineWidth = 1; ctx.strokeStyle = '#C9A227'; ctx.strokeRect(it.x - w / 2 + 0.5, it.y - 55.5, w - 1, 14);
      ctx.fillStyle = '#E9C46A'; ctx.fillText(it.label, it.x, it.y - 45); ctx.textAlign = 'left';
    } else if (it.k === 'fire') {
      x = it.x; y = it.y;
      [[-10, 4], [10, 4], [0, 8], [-6, -4], [6, -4]].forEach(function (s2) { A.el(ctx, x + s2[0], y + s2[1], 5, 3, '#A9A39A', 1.5); });
      var fl = Math.sin(W.t * 10) * 2;
      A.poly(ctx, [[x - 8, y], [x - 2, y - 18 - fl], [x + 2, y - 8], [x + 6, y - 20 + fl], [x + 9, y]], '#F2A83E', 2);
      A.poly(ctx, [[x - 4, y], [x, y - 10 - fl], [x + 4, y]], '#FFE38A');
      ctx.fillStyle = 'rgba(255,200,90,.12)'; ctx.beginPath(); ctx.arc(x, y - 6, 34, 0, Math.PI * 2); ctx.fill();
    } else if (it.k === 'house') {
      x = it.x; y = it.y; var roofs = ['#C9774A', '#5E9C4A', '#4E86E2', '#B66BE8'];
      A.poly(ctx, [[x - 30, y], [x - 30, y - 30], [x + 30, y - 30], [x + 30, y]], '#F6E7C8', 2.5);
      A.poly(ctx, [[x - 38, y - 28], [x, y - 60], [x + 38, y - 28]], roofs[it.v % 4], 2.5);
      A.poly(ctx, [[x - 7, y], [x - 7, y - 16], [x + 7, y - 16], [x + 7, y]], '#8E5A39', 2);
      A.poly(ctx, [[x + 14, y - 22], [x + 14, y - 12], [x + 24, y - 12], [x + 24, y - 22]], '#FFE38A', 2);
    } else if (it.k === 'tent') {
      x = it.x; y = it.y;
      A.poly(ctx, [[x - 30, y], [x, y - 40], [x + 30, y]], '#E9B949', 2.5); A.poly(ctx, [[x - 8, y], [x, y - 24], [x + 8, y]], '#8E5A39', 2);
      A.line(ctx, [[x, y - 40], [x, y - 50]], 2); A.poly(ctx, [[x, y - 50], [x + 12, y - 46], [x, y - 42]], '#E2483B', 1.5);
    } else if (it.k === 'dgDoor') {   // 던전 입구: 바위 아치 + 어두운 굴 + 빛나는 글자 돌
      x = it.x; y = it.y; var ch = it.e.kind === 'ch', rc = ch ? '#FFD36A' : '#9FE3FF';
      A.poly(ctx, [[x - 44, y + 6], [x - 38, y - 30], [x - 18, y - 50], [x + 18, y - 50], [x + 38, y - 30], [x + 44, y + 6]], ch ? '#8E7A5A' : '#7A7268', 3);
      A.poly(ctx, [[x - 26, y + 4], [x - 22, y - 24], [x - 8, y - 36], [x + 8, y - 36], [x + 22, y - 24], [x + 26, y + 4]], '#1C1626', 2.5);
      ctx.globalAlpha = it.rest ? 0.25 : 0.5 + Math.sin(W.t * 3) * 0.2; ctx.fillStyle = rc; ctx.beginPath(); ctx.ellipse(x, y - 8, 14, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      if (ch) { A.poly(ctx, [[x - 7, y - 30], [x + 7, y - 30], [x, y - 20]], '#FFE38A', 1.5); A.poly(ctx, [[x - 7, y - 8], [x + 7, y - 8], [x, y - 18]], '#FFE38A', 1.5); }
      else for (var rq = 0; rq < 3; rq++) A.el(ctx, x - 32 + rq * 32, y - 40 + (rq === 1 ? -8 : 6), 3, 3, rc, 1.2);
      ctx.textAlign = 'center'; outText((ch ? '⏳ ' : '⛏ ') + it.e.name, x, y - 58, 11, it.rest ? '#B9B2A6' : rc, 3);
      if (it.rest) outText('쉬는 중 ' + K.fmtT(it.rest), x, y + 22, 10, '#E8E1D4', 3);
      ctx.textAlign = 'left';
    } else if (it.k === 'torch') {
      x = it.x; y = it.y; var fl = Math.sin(W.t * 13 + x) * 2;
      A.line(ctx, [[x, y], [x, y - 26]], 5); A.line(ctx, [[x, y], [x, y - 26]], 3, '#8E5A39');
      A.el(ctx, x, y - 32 + fl * 0.3, 6, 9 + fl, '#FF8A3C', 2); A.el(ctx, x, y - 30, 3, 5, '#FFE38A');
    } else if (it.k === 'chest') {
      x = it.x; y = it.y;
      if (!it.open) { ctx.globalAlpha = 0.35 + Math.sin(W.t * 4) * 0.15; ctx.fillStyle = '#FFD36A'; ctx.beginPath(); ctx.ellipse(x, y, 40, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
      A.rr(ctx, x - 22, y - 26, 44, 26, 5); ctx.fillStyle = '#B9773E'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      if (it.open) A.poly(ctx, [[x - 22, y - 26], [x - 18, y - 46], [x + 18, y - 46], [x + 22, y - 26]], '#8E5A39', 3);
      else { A.rr(ctx, x - 24, y - 40, 48, 16, 7); ctx.fillStyle = '#C98A4E'; ctx.fill(); ctx.stroke(); }
      A.rr(ctx, x - 5, y - 30, 10, 10, 2); ctx.fillStyle = '#FFD36A'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      if (!it.open) { ctx.textAlign = 'center'; outText('보상 상자', x, y - 50, 11, '#FFE38A', 3); ctx.textAlign = 'left'; }
    } else if (it.k === 'exit') {
      x = it.x; y = it.y0;
      for (var pq = 0; pq < 3; pq++) { ctx.globalAlpha = 0.5 - pq * 0.12; ctx.strokeStyle = pq % 2 ? '#C8F5A0' : '#9FE3FF'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y - 4, 26 - pq * 7, 12 - pq * 3, 0, W.t * (3 + pq), W.t * (3 + pq) + 4.4); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.textAlign = 'center'; outText('출구', x, y - 26, 11, '#C8F5A0', 3); ctx.textAlign = 'left';
    } else if (it.k === 'stone') {
      x = it.x; y = it.y;
      for (var q = 0; q < 6; q++) { var an = q / 6 * Math.PI * 2, qx = x + Math.cos(an) * 46, qy = y + Math.sin(an) * 22; A.poly(ctx, [[qx - 7, qy], [qx - 6, qy - 22], [qx, qy - 27], [qx + 6, qy - 22], [qx + 7, qy]], '#A9A39A', 2); }
      var glow = 0.4 + Math.sin(W.t * 3) * 0.2; ctx.fillStyle = 'rgba(233,185,73,' + glow + ')'; ctx.beginPath(); ctx.ellipse(x, y, 26, 11, 0, 0, Math.PI * 2); ctx.fill();
      outText('오늘의 보스', x - 30, y - 38, 11, '#FFE38A', 3);
    }
  }

  // 흉내(변신): 잡았던 몬스터 그림 + 분홍 빛 테두리 + 머리 위 직업 표시 (공격 때 앞으로 튀어나옴)
  function drawMorph(S, W, p, al) {
    var d = C.mobs[S.morphType], sp = A.mobSprite(S.morphType), atk = p.atkA > 0 ? 1 - p.atkA / p.atkDur : -1;
    var hop = p.moving ? Math.abs(Math.sin(W.t * 12)) * 4 : Math.abs(Math.sin(W.t * 3)) * 1.5, lunge = atk >= 0 ? Math.sin(atk * Math.PI) * 10 : 0, sq = atk >= 0 ? 1 - Math.sin(atk * Math.PI) * 0.12 : 1;
    ctx.fillStyle = 'rgba(43,33,24,.22)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, d.r * 1.3, d.r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(p.x + p.face * lunge, p.y - hop); if (p.face < 0) ctx.scale(-1, 1); ctx.scale(1.35 / sq, 1.35 * sq); ctx.globalAlpha = al;
    ctx.globalAlpha = al * (0.5 + Math.sin(W.t * 5) * 0.15); ctx.drawImage(eliteGlow(S.morphType, '#7CFFB2'), -sp.ax - 4, -sp.ay - 4, sp.w + 8, sp.h + 8); ctx.globalAlpha = al;
    ctx.drawImage(sp.cv, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore(); ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; outText('나 🎭 ' + Math.ceil(S.buff.morph / 60) + '분', p.x, p.y - d.r * 3 - 8, 11, '#B8FFD0', 3); ctx.textAlign = 'left';
  }
  var glowC = {};
  function eliteGlow(type, col) {   // 정예 테두리 빛: 몬스터 그림 모양 그대로 분홍빛으로 (흉내 낸 나는 초록빛, 한 번만 만들어 둠)
    col = col || '#FF7AD9'; var key = type + col; if (glowC[key]) return glowC[key];
    var sp = A.mobSprite(type), c = document.createElement('canvas'); c.width = sp.cv.width + 16; c.height = sp.cv.height + 16; var g = c.getContext('2d');
    for (var a = 0; a < 8; a++) g.drawImage(sp.cv, 8 + Math.cos(a / 8 * Math.PI * 2) * 6, 8 + Math.sin(a / 8 * Math.PI * 2) * 6);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    return (glowC[key] = c);
  }
  var silC = {};
  function whiteSil(type) {   // 맞았을 때 번쩍이는 흰 실루엣 (몹 그림 모양 그대로, 한 번만 만들어 둠)
    if (silC[type]) return silC[type];
    var sp = A.mobSprite(type), c = document.createElement('canvas'); c.width = sp.cv.width; c.height = sp.cv.height; var g = c.getContext('2d');
    g.drawImage(sp.cv, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#FFF8EC'; g.fillRect(0, 0, c.width, c.height);
    return (silC[type] = c);
  }
  var pillarC = {};
  function pillarImg(col) {   // 등급 색 빛기둥 그라디언트는 한 번만 만들어 둠
    if (pillarC[col]) return pillarC[col];
    var c = document.createElement('canvas'); c.width = 24; c.height = 120; var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, col);
    g.fillStyle = gr; g.fillRect(0, 0, 24, 120); g.globalAlpha = 0.8; g.fillStyle = '#fff'; g.fillRect(9, 30, 6, 90);
    return (pillarC[col] = c);
  }
  function drawDrop(d, W) {
    var gr = C.gear.grades[d.it.grade], col = gr.color, b = Math.sin(W.t * 4 + d.id) * 2 - (d.z || 0), h = pillarH(d);
    if (h) { ctx.globalAlpha = 0.45 + Math.sin(W.t * 3 + d.id) * 0.12; ctx.drawImage(pillarImg(col), d.x - (d.it.grade >= 3 ? 14 : 10), d.y - h, d.it.grade >= 3 ? 28 : 20, h); ctx.globalAlpha = 1; }   // v0.5: 빛기둥은 영웅(짧게)·전설(길게)만
    else if (d.it.grade === 1) { ctx.globalAlpha = 0.5; ctx.drawImage(glowImg(col), d.x - 18, d.y - 22, 36, 28); ctx.globalAlpha = 1; }   // 희귀: 바닥 파란 빛만
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(d.x, d.y + 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    A.el(ctx, d.x, d.y - 8 + b, 9, 9, '#FFF7E6', 2.5); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(d.x, d.y - 8 + b, 6.5, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '11px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(G.ui && G.ui.itemIcon ? G.ui.itemIcon(d.it) : '⚔️', d.x, d.y - 8 + b); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    if ((altOn || d.it.grade >= 2 && !(d.z > 0)) && G.ui && G.ui.itemLabel) {   // Alt: 바닥 장비 이름 (등급 색 띠) · v0.5 영웅 이상은 늘 보임
      var lb = G.ui.itemLabel(d.it); ctx.font = '800 10px ' + FONT; var lw = ctx.measureText(lb).width + 10;
      rr(d.x - lw / 2, d.y - 34 + b, lw, 15, 5); ctx.fillStyle = 'rgba(16,12,22,.82)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.stroke();
      ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.fillText(lb, d.x, d.y - 23 + b); ctx.textAlign = 'left';
    }
  }

  function drawFx(W, dt) {
    var i, f, p0x = W.p.x, p0y = W.p.y;
    // 마법진 (땅 위, 회전하는 두 겹 원 + 별)
    for (i = fx.circles.length - 1; i >= 0; i--) {
      f = fx.circles[i]; f.t += dt; var ec = f.t / f.life; if (ec >= 1) { fx.circles.splice(i, 1); continue; }
      var rr0 = f.r * (ec < 0.2 ? ec / 0.2 : 1), al0 = ec > 0.6 ? (1 - ec) / 0.4 : 1;
      ctx.save(); ctx.translate(f.x, f.y); ctx.scale(1, 0.45); ctx.rotate(W.t * 2.2); ctx.globalAlpha = al0 * 0.9; ctx.strokeStyle = f.col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, rr0, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, rr0 * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); for (var si = 0; si <= 5; si++) { var sa = si * Math.PI * 4 / 5 - Math.PI / 2; if (si) ctx.lineTo(Math.cos(sa) * rr0 * 0.72, Math.sin(sa) * rr0 * 0.72); else ctx.moveTo(Math.cos(sa) * rr0 * 0.72, Math.sin(sa) * rr0 * 0.72); } ctx.stroke();
      ctx.fillStyle = f.col; for (si = 0; si < 8; si++) { var ta = si * Math.PI / 4; ctx.fillRect(Math.cos(ta) * rr0 * 0.86 - 2, Math.sin(ta) * rr0 * 0.86 - 2, 4, 4); }
      ctx.globalAlpha = al0 * 0.18; ctx.beginPath(); ctx.arc(0, 0, rr0, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // 꿰뚫기 (얼음 창·꿰뚫는 화살): 빛줄기
    for (i = fx.beams.length - 1; i >= 0; i--) {
      f = fx.beams[i]; f.t += dt; var eb = f.t / f.life; if (eb >= 1) { fx.beams.splice(i, 1); continue; }
      var bx = f.x + Math.cos(f.a) * f.len * Math.min(1, eb * 3), by = f.y + Math.sin(f.a) * f.len * Math.min(1, eb * 3);
      ctx.globalAlpha = (1 - eb) * 0.45; ctx.strokeStyle = f.col; ctx.lineCap = 'round'; ctx.lineWidth = f.w * 1.4; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(bx, by); ctx.stroke();
      ctx.globalAlpha = 1 - eb; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.stroke(); ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
      A.poly(ctx, [[bx + Math.cos(f.a) * 12, by + Math.sin(f.a) * 12], [bx + Math.cos(f.a + 2.6) * 8, by + Math.sin(f.a + 2.6) * 8], [bx + Math.cos(f.a - 2.6) * 8, by + Math.sin(f.a - 2.6) * 8]], f.col, 2);
    }
    // 이동기 잔상
    for (i = fx.ghosts.length - 1; i >= 0; i--) {
      f = fx.ghosts[i]; f.t += dt; if (f.t < 0) continue; var eg = f.t / f.life; if (eg >= 1) { fx.ghosts.splice(i, 1); continue; }
      G.heroes.draw(ctx, f.cls, f.x, f.y, { t: W.t, face: f.face, shadow: false, walk: true }, 1, (1 - eg) * 0.35);
      if (f.cls !== 'mage') { ctx.globalAlpha = (1 - eg) * 0.7; ctx.strokeStyle = '#FFF7E6'; ctx.lineWidth = 2; ctx.beginPath(); for (var gl = 0; gl < 3; gl++) { var gy = f.y - 14 - gl * 14; ctx.moveTo(f.x - f.face * 8, gy); ctx.lineTo(f.x - f.face * (30 + gl * 6), gy); } ctx.stroke(); ctx.globalAlpha = 1; }
    }
    // 기사 한 방: 둘레를 도는 큰 칼자국
    for (i = fx.slashes.length - 1; i >= 0; i--) {
      f = fx.slashes[i]; f.t += dt; var es = f.t / f.life; if (es >= 1) { fx.slashes.splice(i, 1); continue; }
      ctx.save(); ctx.translate(f.x, f.y - 18); ctx.scale(1, 0.55); ctx.globalAlpha = 1 - es; ctx.fillStyle = '#FFF7E6';
      var a0 = es * Math.PI * 3; ctx.beginPath(); ctx.arc(0, 0, f.r, a0, a0 + 2.4); ctx.arc(0, 0, f.r * 0.78, a0 + 2.4, a0, true); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFE38A'; ctx.beginPath(); ctx.arc(0, 0, f.r * 1.08, a0 + Math.PI, a0 + Math.PI + 1.8); ctx.arc(0, 0, f.r * 0.92, a0 + Math.PI + 1.8, a0 + Math.PI, true); ctx.closePath(); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // 요정 한 방: 화살 바람 소용돌이
    for (i = fx.gusts.length - 1; i >= 0; i--) {
      f = fx.gusts[i]; f.t += dt; var eu = f.t / f.life; if (eu >= 1) { fx.gusts.splice(i, 1); continue; }
      ctx.save(); ctx.translate(f.x, f.y - 16); ctx.scale(1, 0.55); ctx.globalAlpha = 1 - eu;
      for (var ga = 0; ga < 10; ga++) { var aa = f.a + ga / 10 * Math.PI * 2 + eu * 4, rr1 = f.r * (0.3 + eu * 0.7); ctx.save(); ctx.rotate(aa); ctx.translate(rr1, 0); ctx.rotate(Math.PI / 2); A.line(ctx, [[-10, 0], [8, 0]], 3.5); A.line(ctx, [[-10, 0], [8, 0]], 1.6, '#F6E7C8'); A.poly(ctx, [[12, 0], [6, -4], [6, 4]], '#9CF0B0', 1.2); ctx.restore(); }
      ctx.lineWidth = 3; ctx.strokeStyle = '#C8F5A0'; ctx.beginPath(); ctx.arc(0, 0, f.r * (0.3 + eu * 0.7), eu * 5, eu * 5 + 4); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // 충격파 + 섬광
    for (i = fx.waves.length - 1; i >= 0; i--) {
      f = fx.waves[i]; f.t += dt; var ew = f.t / f.life; if (ew >= 1) { fx.waves.splice(i, 1); continue; }
      var rw = f.r * (0.25 + 0.75 * Math.sqrt(ew));
      if (ew < 0.35) { ctx.globalAlpha = (0.35 - ew) / 0.35 * 0.7; ctx.fillStyle = '#FFF7E6'; ctx.beginPath(); ctx.ellipse(f.x, f.y - 6, rw * 0.6, rw * 0.36, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = (1 - ew) * 0.35; ctx.fillStyle = f.col; ctx.beginPath(); ctx.ellipse(f.x, f.y, rw, rw * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1 - ew; ctx.lineWidth = f.big ? 6 : 4; ctx.strokeStyle = f.col; ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#FFF7E6'; ctx.beginPath(); ctx.ellipse(f.x, f.y, rw * 0.85, rw * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (i = fx.rings.length - 1; i >= 0; i--) { f = fx.rings[i]; f.t += dt; var e = f.t / f.life; if (e >= 1) { fx.rings.splice(i, 1); continue; } ctx.globalAlpha = 1 - e; ctx.lineWidth = f.w; ctx.strokeStyle = f.col; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.4 + e * 0.6), f.r * (0.4 + e * 0.6) * 0.55, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 1;
    for (i = fx.arcs.length - 1; i >= 0; i--) {
      f = fx.arcs[i]; f.t += dt; var e2 = f.t / 0.16; if (e2 >= 1) { fx.arcs.splice(i, 1); continue; }
      ctx.save(); ctx.translate(f.x, f.y - 16); ctx.rotate(f.a); ctx.globalAlpha = 1 - e2;
      ctx.beginPath(); ctx.arc(0, 0, 30, -1.1 + e2 * 0.6, 1.1 + e2 * 0.6); ctx.arc(0, 0, 20, 1.1 + e2 * 0.6, -1.1 + e2 * 0.6, true); ctx.closePath();
      ctx.fillStyle = '#FFF7E6'; ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
    }
    for (i = fx.chains.length - 1; i >= 0; i--) {
      f = fx.chains[i]; f.t += dt; if (f.t > 0.25) { fx.chains.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - f.t / 0.25; ctx.strokeStyle = '#E8F4FF'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x, f.y);
      f.pts.forEach(function (q) { var mx = (q[0] + f.x) / 2 + (Math.random() - 0.5) * 14, my = (q[1] + f.y) / 2 + (Math.random() - 0.5) * 14; ctx.lineTo(mx, my); ctx.lineTo(q[0], q[1] - 12); });
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    for (i = fx.parts.length - 1; i >= 0; i--) { f = fx.parts[i]; f.t += dt; if (f.t >= f.life) { fx.pool.push(f); fx.parts[i] = fx.parts[fx.parts.length - 1]; fx.parts.pop(); continue; } f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 60 * dt; ctx.globalAlpha = 1 - f.t / f.life; ctx.fillStyle = f.col; if (f.sh === 2) { f.vy += 140 * dt; if (f.y > f.gy) { f.y = f.gy; f.vy *= -0.35; f.vx *= 0.6; } f.rot = (f.rot || 0) + f.vx * dt * 0.08; ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.fillRect(-f.r, -f.r * 0.32, f.r * 2, f.r * 0.64); ctx.fillRect(-f.r * 1.15, -f.r * 0.5, f.r * 0.5, f.r); ctx.fillRect(f.r * 0.65, -f.r * 0.5, f.r * 0.5, f.r); ctx.restore(); } else if (f.sh === 3) { f.vy -= 75 * dt; f.vx *= 0.97; var sk = f.t / f.life; ctx.globalAlpha = (1 - sk) * 0.55; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1 + sk * 2.2), 0, 6.283); ctx.fill(); } else if (f.sh === 4) { f.vy -= 70 * dt; ctx.globalCompositeOperation = 'lighter'; ctx.fillRect(f.x - f.r / 2, f.y - f.r / 2, f.r, f.r); ctx.globalCompositeOperation = 'source-over'; } else if (f.sh) { f.vy -= 40 * dt; ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.moveTo(f.x, f.y - f.r * 1.6); ctx.lineTo(f.x + f.r * 0.6, f.y); ctx.lineTo(f.x, f.y + f.r * 1.6); ctx.lineTo(f.x - f.r * 0.6, f.y); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; } else ctx.fillRect(f.x - f.r / 2, f.y - f.r / 2, f.r, f.r); }
    ctx.globalAlpha = 1;
    // 줍기: 골드·재료가 버기에게 날아옴
    var p = W.p;
    for (i = fx.flies.length - 1; i >= 0; i--) {
      f = fx.flies[i]; f.t += dt; var e3 = Math.min(1, f.t / f.d); if (e3 >= 1) { fx.flies.splice(i, 1); continue; }
      var x = f.x + (p.x - f.x) * e3 * e3, y = f.y + (p.y - 24 - f.y) * e3 * e3 - Math.sin(e3 * Math.PI) * 30;
      if (f.kind === 'mat') A.poly(ctx, [[x, y - 5], [x + 4, y], [x, y + 5], [x - 4, y]], '#9FE7FF', 1.5); else A.el(ctx, x, y, 3.5, 3.5, P.gold, 1.5);
    }
    // 레벨업: 금빛 기둥 + 고리 (흔들림 없음)
    if (fx.lvup) {
      var L = fx.lvup; L.t += dt; var e4 = L.t / 1.6;
      if (e4 >= 1) fx.lvup = null;
      else {
        var g = ctx.createLinearGradient(0, p.y - 140, 0, p.y);
        g.addColorStop(0, 'rgba(255,227,138,0)'); g.addColorStop(1, 'rgba(255,227,138,' + (0.55 * (1 - e4)) + ')');
        ctx.fillStyle = g; ctx.fillRect(p.x - 22 - e4 * 8, p.y - 140, 44 + e4 * 16, 140);
        for (var rI = 0; rI < 3; rI++) { var ee = Math.min(1, Math.max(0, (L.t - rI * 0.18) / 0.8)); if (ee <= 0 || ee >= 1) continue; ctx.globalAlpha = 1 - ee; ctx.lineWidth = 4; ctx.strokeStyle = rI % 2 ? '#FFF7E6' : P.gold; ctx.beginPath(); ctx.ellipse(p.x, p.y - ee * 30, 18 + ee * 50, (18 + ee * 50) * 0.4, 0, 0, Math.PI * 2); ctx.stroke(); }
        ctx.globalAlpha = 1;
        if (Math.random() < 0.6) fx.parts.push({ x: p.x + (Math.random() - 0.5) * 40, y: p.y - Math.random() * 20, vx: 0, vy: -70 - Math.random() * 40, t: 0, life: 0.8, col: Math.random() < 0.5 ? P.gold : '#FFF7E6', r: 3 });
      }
    }
    // 매복 예고: 버기 둘레 땅이 붉게 갈라짐 (v0.5 첫 훅)
    if (fx.hw) {
      var H = fx.hw; H.t += dt; var eh = H.t / H.life; if (eh >= 1) fx.hw = null;
      else {
        ctx.save(); ctx.translate(p0x, p0y); ctx.scale(1, 0.55); ctx.globalAlpha = 0.25 + eh * 0.55; ctx.strokeStyle = '#E0242A'; ctx.lineWidth = 3 + eh * 2;
        ctx.beginPath(); for (var hk = 0; hk < 13; hk++) { var ha = H.a + hk / 13 * Math.PI * 2, r0 = H.r * (1 - 0.25 * eh), r1 = H.r * (0.55 + 0.2 * Math.sin(hk * 1.7)); ctx.moveTo(Math.cos(ha) * r0, Math.sin(ha) * r0); ctx.lineTo(Math.cos(ha + 0.12) * (r0 + r1) / 2, Math.sin(ha + 0.12) * (r0 + r1) / 2); ctx.lineTo(Math.cos(ha - 0.05) * r1 * eh + Math.cos(ha) * r0 * (1 - eh), Math.sin(ha - 0.05) * r1 * eh + Math.sin(ha) * r0 * (1 - eh)); } ctx.stroke();
        ctx.globalAlpha = 0.18 + eh * 0.3; ctx.fillStyle = '#140A10'; ctx.beginPath(); ctx.arc(0, 0, H.r * 1.1, 0, Math.PI * 2); ctx.arc(0, 0, H.r * 0.8, 0, Math.PI * 2, true); ctx.fill();
        ctx.restore(); ctx.globalAlpha = 1;
      }
    }
  }

  // 던전: 짙은 어둠 + 버기 둘레 빛 원 + 횃불·불·상자·출구 불빛 (구멍 뚫기) + 따뜻한 불빛 덧칠
  var dgCv = null;
  // 떠오르는 글자·데미지 숫자: 어둠 위에 그림 (v0.5)
  function drawTexts(W, dt) {
    var i, f;
    ctx.textAlign = 'center';
    for (i = fx.texts.length - 1; i >= 0; i--) {
      f = fx.texts[i]; f.t += dt; var e5 = f.t / f.life; if (e5 >= 1) { fx.texts.splice(i, 1); continue; }
      ctx.globalAlpha = e5 > 0.7 ? (1 - e5) / 0.3 : 1;
      var pop = e5 < 0.12 ? 1 + (0.12 - e5) * 3 : 1;
      outText(f.s, f.x, f.y - f.rise * e5, Math.round(f.size * pop), f.col);
    }
    var D = fx.dmgs, DL = 0.55; ctx.lineJoin = 'round';
    for (i = D.length - 1; i >= 0; i--) {
      f = D[i]; f.t += dt; var e6 = f.t / DL; if (e6 >= 1) { D.splice(i, 1); continue; }
      ctx.globalAlpha = e6 > 0.6 ? (1 - e6) / 0.4 : 1;
      var y6 = f.y - 34 * (1 - (1 - e6) * (1 - e6)), s6 = f.crit && e6 < 0.1 ? 1 + (0.1 - e6) * 3 : 1;
      if (f.crit) { ctx.font = '900 ' + Math.round(30 * s6) + 'px ' + FONT; ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.strokeText(f.v, f.x, y6); ctx.fillStyle = '#FFCF4A'; ctx.fillText(f.v, f.x, y6); }
      else { ctx.font = '800 20px ' + FONT; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(f.v, f.x, y6); ctx.fillStyle = '#E8E2D0'; ctx.fillText(f.v, f.x, y6); }
    }
    var g = fx.agg;
    if (g) { g.t += dt; var e7 = g.t / DL; if (e7 >= 1) fx.agg = null; else { ctx.globalAlpha = e7 > 0.6 ? (1 - e7) / 0.4 : 1; var s7 = '×' + g.n + ' 합계 ' + g.sum; ctx.font = '900 18px ' + FONT; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(s7, g.x, g.y - 20 * e7); ctx.fillStyle = g.crit ? '#FFCF4A' : '#E8E2D0'; ctx.fillText(s7, g.x, g.y - 20 * e7); } }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
  function drawDgDark(W, ox, oy, DL) {
    var w = Math.ceil(VW / 2), h = Math.ceil(VH / 2), L = C.dungeon.light, p = W.p, g, holes = [], dk = L.dark * (DL == null ? 1 : DL > 0.7 ? 1 : DL > 0 ? 0.75 : 0.45);   // 설정 「어둠」 약하게·끄기 = 던전도 옅게
    if (!dgCv || dgCv.width !== w || dgCv.height !== h) { dgCv = document.createElement('canvas'); dgCv.width = w; dgCv.height = h; }
    g = dgCv.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(10,7,20,' + dk + ')'; g.fillRect(0, 0, w, h);
    holes.push([p.x, p.y - 20, L.r * (1 + Math.sin(W.t * 2) * 0.02) * (1 - C.look.pulse.squeeze * kpEnv() - C.look.pulse.flickA * 0.25 * kpFlick()), 1]);
    W.dg.map.torches.forEach(function (q) { holes.push([q.x, q.y - 30, L.torch * (0.92 + Math.sin(W.t * 11 + q.x) * 0.06), 0.95]); });
    if (W.dg.chest) holes.push([W.dg.chest.x, W.dg.chest.y - 14, 90, 0.9]);
    if (W.dg.exit) holes.push([W.dg.exit.x, W.dg.exit.y, 80, 0.9]);
    W.zones.forEach(function (z) { if (z.k === 'burn' || z.k === 'efire' || z.k === 'slam' || z.k === 'meteor') holes.push([z.x, z.y, z.r * 1.4, 0.7]); });
    W.shots.forEach(function (s) { if (s.kind === 'fire' || s.kind === 'bolt') holes.push([s.x, s.y, 34, 0.6]); });
    g.globalCompositeOperation = 'destination-out';
    holes.forEach(function (hq) {
      var x = (hq[0] - ox) / 2, y = (hq[1] - oy) / 2, r = hq[2] / 2; if (x < -r || y < -r || x > w + r || y > h + r) return;
      var gr = g.createRadialGradient(x, y, r * 0.3, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,' + hq[3] + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    });
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(dgCv, 0, 0, w * 2, h * 2);
    // 따뜻한 불빛 (횃불)
    ctx.globalCompositeOperation = 'lighter';
    W.dg.map.torches.forEach(function (q) {
      var x = q.x - ox, y = q.y - 30 - oy; if (x < -80 || y < -80 || x > VW + 80 || y > VH + 80) return;
      var gr = ctx.createRadialGradient(x, y, 2, x, y, 60); gr.addColorStop(0, 'rgba(255,150,60,' + (0.28 + Math.sin(W.t * 9 + q.x) * 0.05) + ')'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 60, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';
  }
  // ---------- v0.5 횃불 빛 + 가장자리 어둠 (회의 #19): 어둠 한 겹 #07060A · 버기 둘레 반지름 r 밝고 바깥 fall 감쇠 · 직업 빛 색 · 0.9초 주기 ±4% 흔들림 ----------
  // 어둠을 뚫는 것: 주문 폭발(0.35초) · 용암 · 정예/대장 붉은 오라 · 드롭 빛기둥 · 쉼터 모닥불. 네 모서리 비네트 · 지역 색 살짝. 그라디언트는 한 번만 만들어 캐시 (반 해상도 캔버스 1장)
  var torchCv = null, holeImg = null, softImg = null, glowC2 = {}, vig2 = null, vig2Key = '', regC = [58, 74, 58], lvS = -1, regT = { cur: null };
  /** v0.6 색 보간: 목표 색이 바뀌면 그때의 색에서 C.look.fade(1.5초)에 걸쳐 부드럽게 (smoothstep). st = { cur, from, to, t } */
  function colTo(st, to, dt) {
    var n = to.length, i, same = !!st.to;
    if (!st.cur) { st.cur = to.slice(); st.from = to.slice(); st.to = to.slice(); st.t = 1e9; return st.cur; }
    for (i = 0; i < n && same; i++) if (st.to[i] !== to[i]) same = false;
    if (!same) { st.from = st.cur.slice(); st.to = to.slice(); st.t = 0; }
    st.t += dt || 0; var f = Math.min(1, st.t / C.look.fade); f = f * f * (3 - 2 * f);
    for (i = 0; i < n; i++) st.cur[i] = st.from[i] + (st.to[i] - st.from[i]) * f;
    return st.cur;
  }
  function darkLv() { var m = G.state && G.state.dark, D = C.dark; return m === 'off' ? 0 : m === 'weak' ? D.weak : D.a; }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function holeCv() {   // 버기 빛 구멍: 가운데 ~ r 까지 완전히 밝고, r ~ r+fall 에서 부드럽게 (반 해상도)
    if (holeImg) return holeImg; var D = C.dark, R = (D.r + D.fall) / 2, c = document.createElement('canvas'); c.width = c.height = Math.ceil(R * 2); var g = c.getContext('2d'), gr = g.createRadialGradient(R, R, 0, R, R, R);
    var k = D.r / (D.r + D.fall); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(k * 0.55, 'rgba(0,0,0,1)'); gr.addColorStop(k, 'rgba(0,0,0,0.86)'); gr.addColorStop(k + (1 - k) * 0.45, 'rgba(0,0,0,0.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)');   // 반지름 안도 가장자리로 갈수록 아주 살짝 (횃불 느낌)
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); return (holeImg = c);
  }
  function softCv() { if (softImg) return softImg; var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (softImg = c); }
  function glowImg(col) { if (glowC2[col]) return glowC2[col]; var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); var q = hexRgb(col); gr.addColorStop(0, 'rgba(' + q + ',1)'); gr.addColorStop(0.5, 'rgba(' + q + ',0.45)'); gr.addColorStop(1, 'rgba(' + q + ',0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (glowC2[col] = c); }
  function vignette2() {   // 네 모서리 #000 0.55 (반 해상도, 창 크기가 바뀔 때만 다시)
    var key = VW + 'x' + VH; if (vig2Key === key) return vig2; vig2Key = key;
    vig2 = document.createElement('canvas'); vig2.width = Math.ceil(VW / 4); vig2.height = Math.ceil(VH / 4);
    var g = vig2.getContext('2d'), w = vig2.width, h = vig2.height, gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.hypot(w, h) / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + C.dark.vig + ')'); g.fillStyle = gr; g.fillRect(0, 0, w, h); return vig2;
  }
  function drawTorch(S, W, px, py, ox, oy, here, dt, DL) {
    var D = C.dark, w = Math.ceil(VW / 2), h = Math.ceil(VH / 2), now = performance.now() / 1000, i, q;
    if (!torchCv || torchCv.width !== w || torchCv.height !== h) { torchCv = document.createElement('canvas'); torchCv.width = w; torchCv.height = h; }
    lvS = lvS < 0 ? DL : lvS + (DL - lvS) * Math.min(1, dt * 4);
    var g = torchCv.getContext('2d'), RC = hexRgb(D.tint[here] || D.tint[6]);
    colTo(regT, RC, dt); regC = regT.cur;   // v0.6 지역 색: 바뀌면 1.5초에 걸쳐 보간
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h);
    g.fillStyle = D.col; g.globalAlpha = lvS; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgb(' + (regC[0] | 0) + ',' + (regC[1] | 0) + ',' + (regC[2] | 0) + ')'; g.globalAlpha = D.tintA; g.fillRect(0, 0, w, h);
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out';
    var KE = kpEnv(), KF = kpFlick(), fl = 1 + D.flick * Math.sin(now * Math.PI * 2 / D.per) + D.flick * 0.35 * Math.sin(now * 7.3) - C.look.pulse.flickA * 0.5 * KF, HI = holeCv(), HR = HI.width / 2 * fl * (here === 3 ? D.caveK : 1) * (1 - C.look.pulse.squeeze * KE);   // 동굴은 빛이 좁음 · v0.6 처치 조임
    g.drawImage(HI, px / 2 - HR, py / 2 - HR, HR * 2, HR * 2);
    var SI = softCv();
    function hole(x, y, r, a) { x = (x - ox) / 2; y = (y - oy) / 2; r /= 2; if (x < -r || y < -r || x > w + r || y > h + r) return; g.globalAlpha = a; g.drawImage(SI, x - r, y - r, r * 2, r * 2); }
    W.wd.camps.forEach(function (c) { var cp = K.campPx(c); hole(cp.x, cp.y - 10, C.mood.campR * 1.3 * (0.95 + Math.sin(now * 9 + cp.x) * 0.04), 0.95); });
    if (lavaL.length) { g.globalAlpha = 0.6; g.fillStyle = '#000'; g.beginPath(); for (var li = 0; li < lavaL.length; li += 2) { var lx = ((lavaL[li] + 0.5) * TS - ox) / 2, ly = ((lavaL[li + 1] + 0.5) * TS - oy) / 2; g.moveTo(lx + TS * 0.5, ly); g.arc(lx, ly, TS * 0.5, 0, Math.PI * 2); } g.fill(); }   // 용암은 스스로 빛남
    W.zones.forEach(function (z) { if (z.k === 'burn' || z.k === 'efire' || z.k === 'meteor' || z.k === 'ult') hole(z.x, z.y, z.r * 1.5, 0.7); });
    for (i = fx.lights.length - 1; i >= 0; i--) { q = fx.lights[i]; q.t += dt; if (q.t >= q.life) { fx.lights.splice(i, 1); continue; } hole(q.x, q.y, q.r, (1 - q.t / q.life) * 0.9); }
    for (i = 0; i < W.mobs.length; i++) { q = W.mobs[i]; if ((q.elite || q.boss) && q.hp > 0) hole(q.x, q.y - 10, MDr(q) * 6, 0.55); }
    for (i = 0; i < W.drops.length; i++) { q = W.drops[i]; if (q.it.grade >= 2) hole(q.x, q.y - 40, q.it.grade >= 3 ? 170 : 110, q.it.grade >= 3 ? 0.85 : 0.65); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(vignette2(), 0, 0, w, h);
    ctx.drawImage(torchCv, 0, 0, w * 2, h * 2);
    // 빛 색: 직업 횃불 색을 살짝 더함 (흔들림 같이) · 모닥불 · 폭발
    ctx.globalCompositeOperation = 'lighter';
    var TR = D.r + D.fall, tg = glowImg(D.torch[S.cls] || D.torch.knight); ctx.globalAlpha = Math.max(0, D.glowA * (0.9 + 0.1 * Math.sin(now * Math.PI * 2 / D.per)) * Math.min(1, lvS / D.a + 0.3) * (1 + C.look.pulse.flickA * KF));
    ctx.drawImage(tg, px - TR * fl, py - TR * fl, TR * 2 * fl, TR * 2 * fl);
    var cg = glowImg('#FF9A3C');
    W.wd.camps.forEach(function (c) { var cp = K.campPx(c), x = cp.x - ox, y = cp.y - 10 - oy; if (x < -140 || y < -140 || x > VW + 140 || y > VH + 140) return; ctx.globalAlpha = 0.2 + Math.sin(now * 9 + x) * 0.04; ctx.drawImage(cg, x - 120, y - 120, 240, 240); });
    for (i = 0; i < fx.lights.length; i++) { q = fx.lights[i]; var x2 = q.x - ox, y2 = q.y - oy; if (x2 < -q.r || y2 < -q.r || x2 > VW + q.r || y2 > VH + q.r) continue; ctx.globalAlpha = (1 - q.t / q.life) * 0.35; ctx.drawImage(glowImg(q.col.length === 7 ? q.col : '#FFD8A0'), x2 - q.r * 0.7, y2 - q.r * 0.7, q.r * 1.4, q.r * 1.4); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    void S;
  }
  function MDr(o) { var d = C.mobs[o.type]; return d ? d.r : 14; }
  // 어둠 위에 한 번 더: 영웅·전설 빛기둥 (어둠을 뚫고 빛남) · 정예 붉은 오라 빛
  function drawLit(W, cx0, cy0, DL) {
    var i, q; if (!(DL > 0) || W.dg) return;
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < W.drops.length; i++) { q = W.drops[i]; if (q.it.grade < 2 || Math.abs(q.x - cx0 - VW / 2) > VW / 2 + 40 || Math.abs(q.y - cy0 - VH / 2) > VH / 2 + 300) continue; var col = C.gear.grades[q.it.grade].color, hh = pillarH(q); ctx.globalAlpha = 0.35 + Math.sin(W.t * 3 + q.id) * 0.08; ctx.drawImage(pillarImg(col), q.x - (q.it.grade >= 3 ? 14 : 10), q.y - hh, q.it.grade >= 3 ? 28 : 20, hh); }
    for (i = 0; i < W.mobs.length; i++) { q = W.mobs[i]; if (!(q.elite || q.boss) || q.hp <= 0 || Math.abs(q.x - cx0 - VW / 2) > VW / 2 + 80 || Math.abs(q.y - cy0 - VH / 2) > VH / 2 + 80) continue; var rr = MDr(q) * 3.2; ctx.globalAlpha = 0.16 + Math.sin(W.t * 5 + q.id) * 0.05; ctx.drawImage(glowImg(q.boss ? '#FF5A2A' : '#E0242A'), q.x - rr, q.y - rr * 0.9, rr * 2, rr * 1.4); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function pillarH(d) { var h = d.it.grade >= 3 ? 260 : d.it.grade >= 2 ? 110 : 0; return d.z > 0 ? h * 0.4 : h; }
  // 들판 어둠: 지역마다 다른 짙기 + 버기 둘레 빛 원 + 쉼터 모닥불 빛 (반 해상도 캔버스)
  // 지역 색조: [어둠 색 r,g,b, 덧칠 색 r,g,b] — 초원 잿빛 녹색 · 숲 짙은 청록 · 사막 황토 먼지 · 동굴 검푸름 · 얼음 창백한 청색 · 화산 붉은 재 · 마을 따뜻한 불빛
  var TINT = [[12, 16, 10, 120, 132, 104], [4, 16, 16, 60, 120, 116], [22, 14, 6, 190, 150, 90], [4, 6, 22, 50, 70, 140], [10, 16, 28, 150, 180, 220], [26, 6, 4, 200, 80, 50], [20, 12, 6, 230, 170, 110]], tintC = [12, 16, 10, 120, 132, 104];
  function drawMood(S, W, px, py, ox, oy, here, dt) {
    var M = C.mood, w = Math.ceil(VW / 2), h = Math.ceil(VH / 2), want = here === 3 ? 0.8 : (M.amb[here] == null ? 0.36 : M.amb[here]);
    want = Math.max(want, 0.8 * dark);
    ambS = ambS < 0 ? want : ambS + (want - ambS) * Math.min(1, dt * 2.5);
    if (!moodCv || moodCv.width !== w || moodCv.height !== h) { moodCv = document.createElement('canvas'); moodCv.width = w; moodCv.height = h; }
    var g = moodCv.getContext('2d'), R = (here === 3 ? C.terrain.darkR : M.lightR) / 2, camps = [];
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    var TT = TINT[here] || TINT[6]; for (var ti = 0; ti < 6; ti++) tintC[ti] += (TT[ti] - tintC[ti]) * Math.min(1, dt * 1.5);   // 지역 색조 (부드럽게 바뀜)
    g.fillStyle = 'rgba(' + (tintC[0] | 0) + ',' + (tintC[1] | 0) + ',' + (tintC[2] | 0) + ',' + ambS.toFixed(3) + ')'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    function hole(x, y, r, a) { if (x < -r || y < -r || x > w + r || y > h + r) return; var gr = g.createRadialGradient(x, y, r * 0.3, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    hole(px / 2, py / 2, R * (1 + Math.sin(W.t * 2) * 0.015), 1);
    W.wd.camps.forEach(function (c) { var q = K.campPx(c), x = q.x - ox, y = q.y - oy - 10; if (x > -200 && y > -200 && x < VW + 200 && y < VH + 200) { camps.push([x, y]); hole(x / 2, y / 2, M.campR / 2 * (0.95 + Math.sin(W.t * 9 + q.x) * 0.04), 0.95); } });
    if (lavaL.length) { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); for (var li = 0; li < lavaL.length; li += 2) { var lx = ((lavaL[li] + 0.5) * TS - ox) / 2, ly = ((lavaL[li + 1] + 0.5) * TS - oy) / 2; g.moveTo(lx + TS * 0.45, ly); g.arc(lx, ly, TS * 0.45, 0, Math.PI * 2); } g.fill(); }   // 용암은 스스로 빛남
    W.zones.forEach(function (z) { if (z.k === 'burn' || z.k === 'efire' || z.k === 'meteor') hole((z.x - ox) / 2, (z.y - oy) / 2, z.r * 0.7, 0.6); });
    g.globalCompositeOperation = 'source-over';
    g.drawImage(vignette(), 0, 0, w, h);   // 가장자리 어둠도 같은 캔버스에 (전체 화면 그리기 1번)
    ctx.drawImage(moodCv, 0, 0, w * 2, h * 2);
    { ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.32; ctx.fillStyle = 'rgb(' + (tintC[3] | 0) + ',' + (tintC[4] | 0) + ',' + (tintC[5] | 0) + ')'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    ctx.globalCompositeOperation = 'lighter';
    camps.forEach(function (q) { var gr = ctx.createRadialGradient(q[0], q[1], 2, q[0], q[1], 110); gr.addColorStop(0, 'rgba(255,150,60,' + (0.22 + Math.sin(W.t * 9 + q[0]) * 0.04) + ')'); gr.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q[0], q[1], 110, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalCompositeOperation = 'source-over';
    void S;
  }
  // 공기: 천천히 흐르는 안개(지역 색, 1.5초 보간) · v0.6 지역 입자(화산 재 · 얼음 눈 · 숲/동굴 포자 …, 화면 최대 40개, 불투명 0.25~0.4, 낙하 8~15px/s) · 가장자리 어둠(비네트)
  var fogT = { cur: null }, fogKey = '', partT = { cur: null };
  function fogTint(rgb) {   // 안개 덩어리 그림: 색이 바뀔 때만 다시 (보간 중엔 4단계로 묶어 가끔)
    var key = ((rgb[0] >> 2) << 2) + ',' + ((rgb[1] >> 2) << 2) + ',' + ((rgb[2] >> 2) << 2); if (fogImg && key === fogKey) return fogImg; fogKey = key;
    if (!fogImg) { fogImg = document.createElement('canvas'); fogImg.width = fogImg.height = 128; }
    var fg = fogImg.getContext('2d'), gr = fg.createRadialGradient(64, 64, 4, 64, 64, 64); fg.clearRect(0, 0, 128, 128); gr.addColorStop(0, 'rgba(' + key + ',1)'); gr.addColorStop(1, 'rgba(' + key + ',0)'); fg.fillStyle = gr; fg.fillRect(0, 0, 128, 128); return fogImg;
  }
  function partsOn() { return !(G.state && G.state.parts === 'off'); }
  function drawAir(W, dt, cx0, cy0) {
    var M = C.mood, L = C.look, i, q, here = W.dg ? 3 : K.regionAt(W.p.x, W.p.y), ri = L.fog[here] ? here : 6;
    var fi = fogTint(colTo(fogT, hexRgb(L.fog[ri]), dt));
    while (fogs.length < M.fog) fogs.push({ x: Math.random() * 1.4 - 0.2, y: Math.random(), s: 260 + Math.random() * 260, v: 0.006 + Math.random() * 0.008, ph: Math.random() * 6 });
    for (i = 0; i < fogs.length; i++) {   // 안개: 화면 비율 좌표, 카메라와 조금 다르게 흘러 깊이감
      q = fogs[i]; q.x += q.v * dt; if (q.x > 1.3) { q.x = -0.3; q.y = Math.random(); }
      var fx0 = ((q.x * VW - cx0 * 0.15) % (VW * 1.6) + VW * 1.6) % (VW * 1.6) - VW * 0.3, fy0 = ((q.y * VH - cy0 * 0.15) % (VH * 1.4) + VH * 1.4) % (VH * 1.4) - VH * 0.2;
      ctx.globalAlpha = M.fogA * (0.7 + Math.sin(W.t * 0.4 + q.ph) * 0.3); ctx.drawImage(fi, fx0 - q.s, fy0 - q.s * 0.45, q.s * 2, q.s * 0.9);
    }
    // 지역 입자: 어두운 톤이 천천히 떨어짐 (다크 판타지 · 빛나지 않음). 설정 「입자 끄기」·움직임 줄이기면 그리지 않음
    var PT = L.parts, pc = colTo(partT, hexRgb(PT.col[here] || PT.col[6]), dt), pcs = 'rgb(' + (pc[0] | 0) + ',' + (pc[1] | 0) + ',' + (pc[2] | 0) + ')';
    if (partsOn()) {
      while (dust.length < PT.n) dust.push({ x: Math.random(), y: Math.random(), ph: Math.random() * 6, k: Math.random(), a: Math.random() });
      ctx.fillStyle = pcs;
      for (i = 0; i < PT.n; i++) {
        q = dust[i]; var vy = PT.vy[0] + (PT.vy[1] - PT.vy[0]) * q.k, sw = Math.sin(W.t * 0.7 + q.ph) * PT.sway;
        q.x += (PT.vx + sw) * dt / VW; q.y += vy * dt / VH;
        if (q.y > 1.03) { q.y = -0.03; q.x = Math.random(); } if (q.x < -0.03) q.x = 1.03; if (q.x > 1.03) q.x = -0.03;
        var rr = PT.r[0] + (PT.r[1] - PT.r[0]) * q.k;
        ctx.globalAlpha = PT.a[0] + (PT.a[1] - PT.a[0]) * q.a;
        ctx.fillRect(q.x * VW - rr / 2, q.y * VH - rr / 2, rr, rr);
      }
    }
    ctx.globalAlpha = 1;
    if (W.dg) ctx.drawImage(vignette(), 0, 0, VW, VH);
  }
  function vignette() {
    var key = VW + 'x' + VH;
    if (vigKey !== key) {
      vigKey = key; vigCv = document.createElement('canvas'); vigCv.width = Math.ceil(VW / 4); vigCv.height = Math.ceil(VH / 4);
      var vg = vigCv.getContext('2d'), cw = vigCv.width, ch = vigCv.height, gr2 = vg.createRadialGradient(cw / 2, ch * 0.55, Math.min(cw, ch) * 0.35, cw / 2, ch * 0.55, Math.hypot(cw, ch) * 0.58);
      gr2.addColorStop(0, 'rgba(4,2,10,0)'); gr2.addColorStop(1, 'rgba(4,2,10,' + C.mood.vig + ')'); vg.fillStyle = gr2; vg.fillRect(0, 0, cw, ch);
    }
    return vigCv;
  }
  function drawDark(px, py, V) {
    var w = Math.ceil(VW / 2), h = Math.ceil(VH / 2);
    if (!darkCv || darkCv.width !== w || darkCv.height !== h) { darkCv = document.createElement('canvas'); darkCv.width = w; darkCv.height = h; darkKey = ''; }
    var key = Math.round(px / 2) + ',' + Math.round(py / 2) + ',' + Math.round(dark * 40);
    if (key !== darkKey) {   // 어둠 그라데이션은 버기 화면 위치·짙기가 바뀔 때만 다시 그림 (평소엔 캐시)
    darkKey = key;
    var g = darkCv.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(14,10,26,' + (0.78 * dark) + ')'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    var R = C.terrain.darkR / 2, gr = g.createRadialGradient(px / 2, py / 2, R * 0.35, px / 2, py / 2, R);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(px / 2, py / 2, R, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(darkCv, 0, 0, w * 2, h * 2);
    void V;
  }

  // ---------- 캔버스 HUD: 미니맵·보스 바·화살표·팝업·조이스틱 ----------
  function drawMinimap(S, W, x, y, sz) {
    var Wd = W.wd, img = A.mapImage(Wd), fd = K.fogDims(), f = C.world.fogCell;
    if (!fogCv) { fogCv = document.createElement('canvas'); fogCv.width = fd.w; fogCv.height = fd.h; fogG = fogCv.getContext('2d'); W.fogDirty = true; }
    if (W.fogDirty) {
      var im = fogG.createImageData(fd.w, fd.h), d = im.data;
      for (var i = 0; i < W.fog.length; i++) { d[i * 4] = 40; d[i * 4 + 1] = 34; d[i * 4 + 2] = 30; d[i * 4 + 3] = W.fog[i] ? 0 : 140; }   // 안 가 본 곳 어둡기 55%
      fogG.putImageData(im, 0, 0); W.fogDirty = false;
    }
    var span = 70, ptx = W.p.x / TS, pty = W.p.y / TS, sx0 = Math.max(0, Math.min(Wd.cols - span, ptx - span / 2)), sy0 = Math.max(0, Math.min(Wd.rows - span, pty - span / 2)), k = sz / span;
    ctx.save();
    rr(x, y, sz, sz, 10); ctx.fillStyle = '#2B2118'; ctx.fill(); ctx.save(); rr(x, y, sz, sz, 10); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, sx0, sy0, span, span, x, y, sz, sz);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fogCv, sx0 / f, sy0 / f, span / f, span / f, x, y, sz, sz);
    Wd.camps.forEach(function (c, ci) { var mx = x + (c.x - sx0) * k, my = y + (c.y - sy0) * k; if (W.fog[Math.floor(c.y / f) * fd.w + Math.floor(c.x / f)]) { A.el(ctx, mx, my, ci ? 2.5 : 3.5, ci ? 2.5 : 3.5, ci ? '#E9B949' : '#FFF7E6', 1.2); } });
    var B = W.boss; if (B.state === 'alive') for (var j = 0; j < W.mobs.length; j++) if (W.mobs[j].id === B.id) { var bm = W.mobs[j]; A.el(ctx, x + (bm.x / TS - sx0) * k, y + (bm.y / TS - sy0) * k, 3.5, 3.5, '#E2483B', 1.2); }
    var pmx = x + (ptx - sx0) * k, pmy = y + (pty - sy0) * k;
    A.el(ctx, pmx, pmy, 3.5, 3.5, P.buggi, 1.5);
    ctx.restore();
    rr(x, y, sz, sz, 10); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  var V0 = {};
  function drawHud(S, W, dt, ui, cx0, cy0) {
    var p = W.p;
    if (!ui.hideMini && !W.dg && !ui.tab) drawMinimap(S, W, VW - 12 - 150, 62, 150);
    if (ui.tab && !W.dg) drawTabMap(S, W);
    // 보스: 이름·체력 바 + 화면 밖이면 화살표
    var B = W.boss, boss = null, i;
    for (i = 0; i < W.mobs.length; i++) if (W.mobs[i].boss && (W.mobs[i].id === B.id || W.mobs[i].arena)) boss = W.mobs[i];
    if (boss) {
      var d = C.mobs[boss.type], bw = 340, bx = VW / 2 - 170, by = fx.popup ? 196 : 108;   // 지역 배너가 떠 있으면 그 아래로
      ctx.font = '900 12px ' + FONT; ctx.textAlign = 'center';
      outText((boss.arena ? '오늘의 보스 · ' : '') + d.name + ' Lv' + boss.lv, VW / 2, by - 6, 13, '#FFF7E6', 3);
      rr(bx, by, bw, 10, 5); ctx.fillStyle = INK; ctx.fill();
      rr(bx + 2, by + 2, (bw - 4) * Math.max(0, boss.hp / boss.max), 6, 3); ctx.fillStyle = '#E2483B'; ctx.fill();
      ctx.textAlign = 'left';
      var bsx = boss.x - cx0, bsy = boss.y - cy0;
      if (bsx < 10 || bsx > VW - 10 || bsy < 40 || bsy > VH - 40) {
        var ang = Math.atan2(bsy - VH / 2, bsx - VW / 2), ax = VW / 2 + Math.cos(ang) * (VW / 2 - 60), ay = VH / 2 + Math.sin(ang) * (VH / 2 - 70);
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); A.poly(ctx, [[14, 0], [-8, -10], [-4, 0], [-8, 10]], '#E2483B', 2.5); ctx.restore();
      }
    }
    // 다음 목표 방향 화살표: 버기 둘레(반지름 56)에 금색 화살표, 목표가 140 보다 멀 때만
    var gl = ui.goal;
    if (gl && gl.x != null && !(boss && gl.id === 'boss')) {
      var gdx = gl.x - p.x, gdy = gl.y - p.y, gd = Math.sqrt(gdx * gdx + gdy * gdy);
      if (gd > 140) {
        var ga = Math.atan2(gdy, gdx), gx = p.x - cx0 + Math.cos(ga) * 56, gy = p.y - cy0 - 22 + Math.sin(ga) * 56, bob = Math.sin(W.t * 5) * 3;
        ctx.save(); ctx.translate(gx + Math.cos(ga) * bob, gy + Math.sin(ga) * bob); ctx.rotate(ga); ctx.globalAlpha = 0.92;
        A.poly(ctx, [[12, 0], [-6, -9], [-2, 0], [-6, 9]], P.gold, 2.5); ctx.restore(); ctx.globalAlpha = 1;
      }
    }
    // 지역 배너: HUD 바로 아래(위 150), 0.2초 나타나 1.5초 머문 뒤 0.3초 사라짐. 처음 온 곳이면 배너 안에 한 줄 더
    if (fx.popup) {
      var Pp = fx.popup; Pp.t += dt; var e = Pp.t;
      if (e > 2.0) fx.popup = null;
      else {
        var a = e < 0.2 ? e / 0.2 : e > 1.7 ? (2.0 - e) / 0.3 : 1, hh = Pp.first ? 72 : 56, y0 = 100 - (1 - Math.min(1, e / 0.2)) * 6, px0 = VW / 2 - 110;
        ctx.globalAlpha = a; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(16,18,21,.94)'; ctx.fillRect(px0, y0, 220, hh); ctx.lineWidth = 1; ctx.strokeStyle = '#3A3F44'; ctx.strokeRect(px0 + 0.5, y0 + 0.5, 219, hh - 1);   // 다크 UI: 각진 강철 판 + 경고띠
        ctx.save(); ctx.beginPath(); ctx.rect(px0, y0, 220, 4); ctx.clip(); ctx.fillStyle = '#0B0C0E'; ctx.fillRect(px0, y0, 220, 4); ctx.fillStyle = '#C9A227'; for (var wq = -4; wq < 224; wq += 14) { ctx.beginPath(); ctx.moveTo(px0 + wq, y0 + 4); ctx.lineTo(px0 + wq + 4, y0); ctx.lineTo(px0 + wq + 11, y0); ctx.lineTo(px0 + wq + 7, y0 + 4); ctx.fill(); } ctx.restore();
        ctx.fillStyle = Pp.col === INK ? '#E9C46A' : Pp.col; ctx.font = '900 21px ' + FONT; ctx.fillText(Pp.title, VW / 2, y0 + 30);
        ctx.fillStyle = '#9AA1A9'; ctx.font = '700 12px ' + FONT; ctx.fillText(Pp.sub, VW / 2, y0 + 46);
        if (Pp.first) { ctx.fillStyle = '#C07A12'; ctx.font = '900 12px ' + FONT; ctx.fillText('✨ 처음 와 본 곳!', VW / 2, y0 + 62); }
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }
    }
    // 띠 (보스 예고 등)
    if (fx.banner) {
      var Bn = fx.banner; Bn.t += dt; if (Bn.t > Bn.life) fx.banner = null;
      else { var ba = Bn.t < 0.2 ? Bn.t / 0.2 : Bn.t > Bn.life - 0.4 ? (Bn.life - Bn.t) / 0.4 : 1; ctx.globalAlpha = ba; ctx.textAlign = 'center'; rr(VW / 2 - 210, 66, 420, 30, 12); ctx.fillStyle = 'rgba(43,33,24,.85)'; ctx.fill(); ctx.fillStyle = Bn.col; ctx.font = '900 13px ' + FONT; ctx.fillText(Bn.s, VW / 2, 86); ctx.globalAlpha = 1; ctx.textAlign = 'left'; }
    }
    // 레벨업 글자 (가운데 위, 흔들림 없이 커졌다 자리 잡음)
    if (fx.lvup) {
      var t = fx.lvup.t, s = t < 0.25 ? 0.6 + t / 0.25 * 0.5 : t < 0.4 ? 1.1 - (t - 0.25) / 0.15 * 0.1 : 1, al = t > 1.3 ? (1.6 - t) / 0.3 : 1;
      ctx.save(); ctx.globalAlpha = Math.max(0, al); ctx.translate(VW / 2, VH * 0.34); ctx.scale(s, s); ctx.textAlign = 'center';
      outText('LEVEL UP!', 0, 0, 30, P.gold, 6); outText('Lv ' + fx.lvup.lv, 0, 30, 20, '#FFF7E6', 5);
      ctx.restore(); ctx.textAlign = 'left';
    }
    // 조이스틱
    var J = ui.joy;
    if (J && J.on && !V0.pc) {
      ctx.globalAlpha = 0.5; A.el(ctx, J.ox, J.oy, 44, 44, 'rgba(255,247,230,.35)'); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(43,33,24,.6)'; ctx.stroke();
      ctx.globalAlpha = 0.85; A.el(ctx, J.ox + J.dx * 40, J.oy + J.dy * 40, 18, 18, P.paper, 2.5); ctx.globalAlpha = 1;
    }
    if (p.dead > 0) { ctx.textAlign = 'center'; outText('쓰러졌어요…', VW / 2, VH * 0.42, 26, '#FFF7E6', 5); outText(Math.ceil(p.dead) + '초 뒤 가까운 쉼터에서 일어나요 (잃는 것 없음)', VW / 2, VH * 0.42 + 28, 12, '#FFF7E6', 3); ctx.textAlign = 'left'; }
  }

  // Tab: 화면 위에 큰 지도를 반투명하게 겹쳐 봄 (걸으면서 길 찾기)
  function drawTabMap(S, W) {
    var Wd = W.wd, img = A.mapImage(Wd), fd = K.fogDims(), sz = Math.min(VW, VH) * 0.82, x = (VW - sz) / 2, y = (VH - sz) / 2, k = sz / Wd.cols;
    ctx.save(); ctx.globalAlpha = 0.62; ctx.imageSmoothingEnabled = false; ctx.drawImage(img, x, y, sz, sz); ctx.imageSmoothingEnabled = true;
    if (fogCv) ctx.drawImage(fogCv, 0, 0, fd.w, fd.h, x, y, sz, sz);
    ctx.globalAlpha = 1;
    K.dgEntrances().forEach(function (e) { var f = C.world.fogCell; if (W.fog[Math.floor(e.ty / f) * fd.w + Math.floor(e.tx / f)]) A.el(ctx, x + e.tx * k, y + e.ty * k, 3.5, 3.5, e.kind === 'ch' ? '#FFD36A' : '#9FE3FF', 1.2); });
    Wd.camps.forEach(function (c, ci) { A.el(ctx, x + c.x * k, y + c.y * k, ci ? 3 : 4, ci ? 3 : 4, ci ? '#E9B949' : '#FFF7E6', 1.2); });
    A.el(ctx, x + W.p.x / TS * k, y + W.p.y / TS * k, 5, 5, P.buggi, 2);
    ctx.textAlign = 'center'; outText('Tab: 지도 겹쳐 보기 · ● 금색 쉼터 · ● 하늘 던전 · ● 노랑 도전 던전', VW / 2, y + sz + 18, 12, '#FFF7E6', 3); ctx.textAlign = 'left';
    ctx.restore();
  }
  /** 전체 지도 (지도 창 캔버스에) */
  function drawWorldMap(c, S, W, size, t) {
    var Wd = W.wd, img = A.mapImage(Wd), fd = K.fogDims(), k = size / Wd.cols;
    c.clearRect(0, 0, size, size);
    c.imageSmoothingEnabled = false; c.drawImage(img, 0, 0, size, size); c.imageSmoothingEnabled = true;
    if (fogCv) c.drawImage(fogCv, 0, 0, fd.w, fd.h, 0, 0, size, size);
    c.textAlign = 'center';
    C.regions.forEach(function (rg, ri) {
      var seen = S.seen & (1 << ri), x = rg.seed[0] * k, y = rg.seed[1] * k;
      c.font = '900 ' + (seen ? 12 : 11) + 'px ' + FONT; c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round';
      var s = seen ? rg.name : '???'; c.strokeText(s, x, y); c.fillStyle = seen ? '#FFF7E6' : '#B8AFA0'; c.fillText(s, x, y);
      c.font = '700 9px ' + FONT; var s2 = 'Lv ' + rg.lv[0] + '~' + rg.lv[1]; c.strokeText(s2, x, y + 12); c.fillStyle = '#FFE38A'; c.fillText(s2, x, y + 12);
    });
    Wd.camps.forEach(function (cp, ci) { if (W.fog[Math.floor(cp.y / C.world.fogCell) * fd.w + Math.floor(cp.x / C.world.fogCell)]) A.el(c, cp.x * k, cp.y * k, ci ? 3 : 4.5, ci ? 3 : 4.5, ci ? '#E9B949' : '#FFF7E6', 1.5); });
    c.font = '900 10px ' + FONT; c.lineWidth = 3; c.strokeText(C.town.name, Wd.town.x * k, Wd.town.y * k + 14); c.fillStyle = '#FFF7E6'; c.fillText(C.town.name, Wd.town.x * k, Wd.town.y * k + 14);
    // 대장을 잡아 열린 다음 지역 입구: 금빛으로 밝게 (t = 지도 연 뒤 초, 고리가 퍼졌다 모임)
    C.regions.forEach(function (rg, ri) {
      if (!(S.stats.opened & (1 << ri))) return;
      var en = K.entrance(ri); if (!en) return;
      var ex = en.x / TS * k, ey = en.y / TS * k, pu = 0.5 + 0.5 * Math.sin((t || 0) * 4);
      var gr = c.createRadialGradient(ex, ey, 0, ex, ey, 22); gr.addColorStop(0, 'rgba(255,236,150,' + (0.75 + pu * 0.2) + ')'); gr.addColorStop(1, 'rgba(255,236,150,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(ex, ey, 22, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(ex, ey, 7 + pu * 5, 0, Math.PI * 2); c.lineWidth = 2.5; c.strokeStyle = '#FFE38A'; c.stroke();
      c.font = '900 9px ' + FONT; c.lineWidth = 3; c.strokeStyle = INK; c.textAlign = 'center';
      c.strokeText(rg.name + ' 입구 열림!', ex, ey - 13); c.fillStyle = '#FFE38A'; c.fillText(rg.name + ' 입구 열림!', ex, ey - 13);
    });
    A.el(c, W.p.x / TS * k, W.p.y / TS * k, 5, 5, P.buggi, 2);
    c.textAlign = 'left';
  }

  G.render = { inkStain: inkStain, shards: shards, beam: beam, init: init, frame: frame, text: text, ring: ring, burst: burst, corpse: corpse, slash: slash, gust: gust, afterimage: afterimage, circle: circle, blast: blast, light: light, dmg: dmg, hookWarn: hookWarn, killPulse: killPulse, kpState: function () { return { t: kp.t, on: kp.on, n: kp.n || 0 }; }, spark: spark, shake: shake, flash: flash, fly: fly, lvup: lvup, popup: popup, banner: banner, fx: fx, drawWorldMap: drawWorldMap, resetCam: function (hard) { if (hard || !cam.init) cam.init = false; else cam.jump = true; }, cam: function () { return cam; } };
})();

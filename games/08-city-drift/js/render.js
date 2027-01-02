/* 그리기: 캔버스 2D 에 직접 만든 원근 투영(기울어진 추적 카메라). 외부 라이브러리 없음.
 * 순서: 하늘·먼 산·랜드마크(방위각 실루엣) → 바닥(물·공원) → [코스 조각(12m)·건물·가로등·나무·차·연기] 먼 것부터(화가 알고리즘) → 비·속도선·비네트.
 * 코스 조각의 깊이는 가장 먼 모서리 기준, 차는 −8m 보정 → 길바닥이 차를 덮지 않음. 가까운 면은 카메라 앞 평면(near)으로 잘라 그림.
 * 안개: 깊이에 따라 도시 안개색으로 섞음(16단계 캐시). 밤 = 창문 띠·가로등 빛웅덩이·전조등, 비 = 젖은 노면 거울 반사(네온·가로등을 z→−z 로 다시 그림). */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, CAM = C.cam;
  var cv = null, c = null, W = 0, H = 0, DPR = 1, renderScale = 1;
  var cam = { x: 0, y: 0, z: 10, yaw: 0, cs: 1, sn: 0, cp: 1, sp: 0, F: 500, cx: 0, cy: 0, hy: 0, far: CAM.far };

  // ───── 색 ─────
  var rgbCache = {}, mixCache = {};
  function rgb(hex) {
    var v = rgbCache[hex]; if (v) return v;
    var h = hex.replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    v = rgbCache[hex] = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; return v;
  }
  var fogHex = '#000000';
  /** hex 를 밝기 k(0~2) 로 바꾸고 안개 f(0~1) 와 섞음 → 'rgb()' (캐시) */
  function col(hex, k, f) {
    var fi = f <= 0 ? 0 : f >= 1 ? 16 : Math.round(f * 16), ki = Math.round((k == null ? 1 : k) * 20);
    var key = hex + '|' + ki + '|' + fi + '|' + fogHex, s = mixCache[key];
    if (s) return s;
    var a = rgb(hex), b = rgb(fogHex), kk = ki / 20, ff = fi / 16;
    var r = Math.min(255, a[0] * kk), g = Math.min(255, a[1] * kk), bl = Math.min(255, a[2] * kk);
    s = 'rgb(' + ((r + (b[0] - r) * ff) | 0) + ',' + ((g + (b[1] - g) * ff) | 0) + ',' + ((bl + (b[2] - bl) * ff) | 0) + ')';
    mixCache[key] = s; return s;
  }
  function mixHex(a, b, k) { var p = rgb(a), q = rgb(b); function h(v) { v = Math.round(v); return (v < 16 ? '0' : '') + v.toString(16); } return '#' + h(p[0] + (q[0] - p[0]) * k) + h(p[1] + (q[1] - p[1]) * k) + h(p[2] + (q[2] - p[2]) * k); }
  function rgba(hex, a) { var v = rgb(hex); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }
  function fogOf(d) { var f = (d - cam.far * 0.3) / (cam.far * 0.7); return f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f); }

  // ───── 카메라 ─────
  function setCam(x, y, z, yaw, pitchDeg, F, cx, cy) {
    cam.x = x; cam.y = y; cam.z = z; cam.yaw = yaw; cam.cs = Math.cos(yaw); cam.sn = Math.sin(yaw);
    var p = pitchDeg * Math.PI / 180; cam.cp = Math.cos(p); cam.sp = Math.sin(p); cam.F = F; cam.cx = cx; cam.cy = cy;
    cam.hy = cy - F * Math.tan(p);
    cam.tanH = (W / 2) / F;
  }
  // 카메라 공간: out[0] = 오른쪽, out[1] = 깊이, out[2] = 위
  var T3 = [0, 0, 0];
  function tc(wx, wy, wz, out) {
    var dx = wx - cam.x, dy = wy - cam.y, f = dx * cam.cs + dy * cam.sn, r = -dx * cam.sn + dy * cam.cs, zr = wz - cam.z;
    out[0] = r; out[1] = f * cam.cp - zr * cam.sp; out[2] = f * cam.sp + zr * cam.cp; return out;
  }
  function depthOf(wx, wy, wz) { var dx = wx - cam.x, dy = wy - cam.y, f = dx * cam.cs + dy * cam.sn; return f * cam.cp - (wz - cam.z) * cam.sp; }
  /** 화면 안일 수 있나 (중심·반지름) */
  function inView(wx, wy, wz, rad) {
    tc(wx, wy, wz, T3);
    if (T3[1] < -rad || T3[1] > cam.far + rad) return false;
    var lim = (T3[1] + rad) * cam.tanH * 1.15 + rad;
    return Math.abs(T3[0]) < lim;
  }
  // 다각형: 카메라 공간 점 목록 → near 자르기 → 경로에 더함 (여러 개를 한 번에 칠하기)
  var PA = new Float64Array(96), PB = new Float64Array(96);
  var polyN = 0;
  function polyBegin() { polyN = 0; }
  function polyPt(wx, wy, wz) { tc(wx, wy, wz, T3); PA[polyN * 3] = T3[0]; PA[polyN * 3 + 1] = T3[1]; PA[polyN * 3 + 2] = T3[2]; polyN++; }
  function polyPath() {
    var n = polyN, near = CAM.near, m = 0, i;
    var allIn = true;
    for (i = 0; i < n; i++) if (PA[i * 3 + 1] < near) { allIn = false; break; }
    var src = PA;
    if (!allIn) {
      for (i = 0; i < n; i++) {
        var j = (i + 1) % n, ai = i * 3, bj = j * 3, da = PA[ai + 1], db = PA[bj + 1];
        if (da >= near) { PB[m * 3] = PA[ai]; PB[m * 3 + 1] = da; PB[m * 3 + 2] = PA[ai + 2]; m++; }
        if ((da >= near) !== (db >= near)) {
          var t = (near - da) / (db - da);
          PB[m * 3] = PA[ai] + (PA[bj] - PA[ai]) * t; PB[m * 3 + 1] = near; PB[m * 3 + 2] = PA[ai + 2] + (PA[bj + 2] - PA[ai + 2]) * t; m++;
        }
      }
      if (m < 3) return false;
      src = PB; n = m;
    }
    var F = cam.F, cx = cam.cx, cy = cam.cy;
    c.moveTo(cx + src[0] / src[1] * F, cy - src[2] / src[1] * F);
    for (i = 1; i < n; i++) c.lineTo(cx + src[i * 3] / src[i * 3 + 1] * F, cy - src[i * 3 + 2] / src[i * 3 + 1] * F);
    c.closePath();
    return true;
  }
  function proj(wx, wy, wz) { tc(wx, wy, wz, T3); if (T3[1] < CAM.near) return null; return [cam.cx + T3[0] / T3[1] * cam.F, cam.cy - T3[2] / T3[1] * cam.F, T3[1]]; }
  function quad(x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4) { polyBegin(); polyPt(x1, y1, z1); polyPt(x2, y2, z2); polyPt(x3, y3, z3); polyPt(x4, y4, z4); return polyPath(); }
  function fillQuad(style, x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4) { c.beginPath(); if (quad(x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4)) { c.fillStyle = style; c.fill(); } }

  // ───── 차 모양 (볼록 부품: 점 + 면, 면 바깥 = 면 가운데 − 부품 가운데) ─────
  function boxPart(x0, x1, y0, y1, z0, z1, key, ins) {
    ins = ins || [0, 0, 0];   // 윗면 줄임: 앞, 뒤, 옆
    var v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0 + ins[1], y0 + ins[2], z1], [x1 - ins[0], y0 + ins[2], z1], [x1 - ins[0], y1 - ins[2], z1], [x0 + ins[1], y1 - ins[2], z1]];
    return part(v, [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], key);
  }
  function part(v, f, key) {
    var cx = 0, cy = 0, cz = 0; v.forEach(function (p) { cx += p[0]; cy += p[1]; cz += p[2]; });
    cx /= v.length; cy /= v.length; cz /= v.length;
    var faces = f.map(function (ix) {
      var fx = 0, fy = 0, fz = 0; ix.forEach(function (i) { fx += v[i][0]; fy += v[i][1]; fz += v[i][2]; });
      fx /= ix.length; fy /= ix.length; fz /= ix.length;
      var nx = fx - cx, ny = fy - cy, nz = fz - cz, l = Math.hypot(nx, ny, nz) || 1;
      return { ix: ix, c: [fx, fy, fz], n: [nx / l, ny / l, nz / l] };
    });
    return { v: v, faces: faces, key: key };
  }
  var MESH = {};
  function buildMeshes() {
    function wheels(L, Wd) { var r = []; [[L, 1], [L, -1], [-L, 1], [-L, -1]].forEach(function (q) { var x = q[0], s = q[1]; r.push(boxPart(x - 0.36, x + 0.36, s > 0 ? Wd - 0.3 : -Wd, s > 0 ? Wd : -Wd + 0.3, 0, 0.66, 'tire')); }); return r; }
    // 버기 카트: 지붕 없는 운전석 (버기가 앉아 보임) — 앞 유리 낮게 + 등받이 + 뒤 날개
    MESH.kart = { L: 3.7, W: 1.86, seat: [-0.55, 0, 0.72], parts: wheels(1.15, 0.93).concat([
      boxPart(-1.85, 1.85, -0.88, 0.88, 0.24, 0.72, 'paint', [0.5, 0.05, 0.08]),
      boxPart(0.15, 0.45, -0.7, 0.7, 0.72, 1.02, 'glass', [0.22, 0, 0.06]),
      boxPart(-1.32, -1.08, -0.5, 0.5, 0.72, 1.16, 'dark'),
      boxPart(-1.9, -1.55, -0.85, 0.85, 0.95, 1.05, 'paint2'),
      boxPart(-1.78, -1.66, -0.6, -0.5, 0.72, 0.95, 'dark'), boxPart(-1.78, -1.66, 0.5, 0.6, 0.72, 0.95, 'dark')
    ]), tail: [-1.86, 0.55, 0.5], head: [1.86, 0.6, 0.48], exh: [-1.9, 0.35, 0.35] };
    MESH.gt = { L: 4.7, W: 1.96, parts: wheels(1.5, 0.98).concat([
      boxPart(-2.35, 2.35, -0.96, 0.96, 0.22, 0.66, 'paint', [0.7, 0.1, 0.1]),
      boxPart(-1.45, 0.25, -0.78, 0.78, 0.66, 1.1, 'glass', [0.6, 0.45, 0.18])
    ]), tail: [-2.36, 0.6, 0.48], head: [2.36, 0.62, 0.42], exh: [-2.4, 0.4, 0.3] };
    MESH.wagon = { L: 4.5, W: 1.9, parts: wheels(1.42, 0.95).concat([
      boxPart(-2.25, 2.25, -0.93, 0.93, 0.28, 0.8, 'paint', [0.55, 0.02, 0.06]),
      boxPart(-2.1, 0.6, -0.8, 0.8, 0.8, 1.4, 'glass', [0.5, 0.05, 0.12]),
      boxPart(-2.0, 0.4, -0.7, 0.7, 1.4, 1.48, 'paint2')
    ]), tail: [-2.26, 0.62, 0.62], head: [2.26, 0.62, 0.55], exh: [-2.3, 0.45, 0.35] };
    var wedge = part([[-2.2, -0.95, 0.25], [2.25, -0.9, 0.25], [2.25, 0.9, 0.25], [-2.2, 0.95, 0.25], [-2.1, -0.9, 0.9], [2.2, -0.82, 0.42], [2.2, 0.82, 0.42], [-2.1, 0.9, 0.9]],
      [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], 'paint');
    MESH.rocket = { L: 4.5, W: 1.95, parts: wheels(1.45, 0.97).concat([
      wedge,
      boxPart(-1.1, 0.4, -0.6, 0.6, 0.78, 1.15, 'glass', [0.55, 0.2, 0.12]),
      boxPart(-2.35, -1.75, -1.0, 1.0, 1.18, 1.3, 'paint2'),
      boxPart(-2.1, -1.95, -0.55, -0.45, 0.85, 1.2, 'dark'), boxPart(-2.1, -1.95, 0.45, 0.55, 0.85, 1.2, 'dark')
    ]), tail: [-2.21, 0.7, 0.75], head: [2.26, 0.6, 0.35], exh: [-2.3, 0.0, 0.45] };
  }
  buildMeshes();
  var LIGHT = [-0.35, -0.55, 0.76];   // 해 방향 (y 아래 좌표에서 북서 위)
  function shadeOf(n) { var d = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]; return 0.62 + 0.42 * Math.max(0, d); }

  var WV = [];   // 차 점 월드 좌표 버퍼
  /** 차 한 대. car = {x, y, a, paint, shape, brake, boost, slip}. night = 불빛 */
  function drawCar(o, env) {
    var m = MESH[o.shape] || MESH.kart, ca = Math.cos(o.a), sa = Math.sin(o.a), x = o.x, y = o.y, z0 = o.z || 0;
    var d = depthOf(x, y, 0), fog = fogOf(d), alpha = o.ghost ? 0.38 : 1;
    if (alpha < 1) c.globalAlpha = alpha;
    // 그림자
    var sh = m.L / 2 + 0.2, sw = m.W / 2 + 0.15;
    c.beginPath();
    if (quad(x + ca * sh - sa * -sw, y + sa * sh + ca * -sw, z0 + 0.02, x + ca * sh - sa * sw, y + sa * sh + ca * sw, z0 + 0.02, x - ca * sh - sa * sw, y - sa * sh + ca * sw, z0 + 0.02, x - ca * sh - sa * -sw, y - sa * sh + ca * -sw, z0 + 0.02)) { c.fillStyle = 'rgba(0,0,0,' + (env.night ? 0.45 : 0.32) + ')'; c.fill(); }
    var cr = [0, 0, 0];
    var paint = o.paint || '#00C46A';
    for (var p = 0; p < m.parts.length; p++) {
      var pt = m.parts[p], v = pt.v;
      for (var f = 0; f < pt.faces.length; f++) {
        var fc = pt.faces[f], n = fc.n;
        // 면 바깥 방향(월드)과 카메라 → 보이는 면만
        var wnx = n[0] * ca - n[1] * sa, wny = n[0] * sa + n[1] * ca, wnz = n[2];
        var fcx = x + fc.c[0] * ca - fc.c[1] * sa, fcy = y + fc.c[0] * sa + fc.c[1] * ca, fcz = z0 + fc.c[2];
        if ((fcx - cam.x) * wnx + (fcy - cam.y) * wny + (fcz - cam.z) * wnz >= 0) continue;
        polyBegin();
        for (var k = 0; k < fc.ix.length; k++) { var q = v[fc.ix[k]]; polyPt(x + q[0] * ca - q[1] * sa, y + q[0] * sa + q[1] * ca, z0 + q[2]); }
        c.beginPath();
        if (!polyPath()) continue;
        var sh2 = shadeOf([wnx, wny, wnz]) * (env.night ? 0.72 : 1);
        var key = pt.key, hex = key === 'paint' ? paint : key === 'paint2' ? paint : key === 'glass' ? (env.night ? '#1B2433' : '#2A3B52') : key === 'tire' ? '#15161A' : '#22252C';
        if (key === 'paint2') sh2 *= 0.78;
        if (key === 'glass' && wnz > 0.5) sh2 *= 1.25;
        c.fillStyle = col(hex, sh2, fog * 0.8); c.fill();
        if (key === 'paint' && d < 60) { c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.stroke(); }
      }
    }
    // 뒷불 · 전조등 · 부스터 불꽃
    var tl = m.tail, hd = m.head;
    var tails = [[tl[0], tl[1], tl[2]], [tl[0], -tl[1], tl[2]]];
    for (var i = 0; i < 2; i++) {
      var tp = proj(x + tails[i][0] * ca - tails[i][1] * sa, y + tails[i][0] * sa + tails[i][1] * ca, z0 + tails[i][2]);
      if (!tp) continue;
      var rr = Math.max(1.5, 0.16 * cam.F / tp[2]) * (o.brake ? 1.35 : 1);
      c.fillStyle = o.brake ? '#FF3B30' : '#D0202A'; c.beginPath(); c.arc(tp[0], tp[1], rr, 0, 6.283); c.fill();
      if (env.night || o.brake) { c.fillStyle = 'rgba(255,40,40,' + (o.brake ? 0.35 : 0.18) + ')'; c.beginPath(); c.arc(tp[0], tp[1], rr * 3.2, 0, 6.283); c.fill(); }
    }
    if (o.boost > 0) {   // v0.3 부스터 불꽃: 3겹 원뿔 (안 흰색 · 가운데 #FFC36B · 바깥 도시색), 길이 ±15% 60ms 흔들림, 켜는 순간 1.6배 80ms → 200ms 복귀
      var FX = G.CONFIG.fx, ex = m.exh, now = performance.now(), ig = o.ign == null ? 9 : o.ign * 1000;
      var ign = ig < FX.flameIgniteMs ? FX.flameIgnite : ig < FX.flameIgniteMs + FX.flameBackMs ? FX.flameIgnite - (FX.flameIgnite - 1) * (ig - FX.flameIgniteMs) / FX.flameBackMs : 1;
      var prev = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
      for (var b = 0; b < 2; b++) {
        var ey = b ? ex[1] : -ex[1];
        var jit = 1 + FX.flameJit * (2 * hrand(b + 3, Math.floor(now / FX.flameJitMs)) - 1);
        var len = 1.7 * (o.boostK || 1) * jit * ign;
        var bx0 = x + (ex[0] - 0.1) * ca - ey * sa, by0 = y + (ex[0] - 0.1) * sa + ey * ca;
        var fp = proj(bx0, by0, z0 + ex[2]);
        if (!fp) continue;
        var rad = 0.26 * Math.min(1.5, Math.sqrt(o.boostK || 1)) * cam.F / fp[2];
        [[1, 1, o.fcol || '#FFC36B', 0.6], [0.72, 0.66, FX.flameMid, 0.8], [0.45, 0.36, FX.flameIn, 0.95]].forEach(function (ly) {
          var tp = proj(bx0 - ca * len * ly[0], by0 - sa * len * ly[0], z0 + ex[2] + 0.05);
          if (tp) flameCone(fp[0], fp[1], tp[0], tp[1], rad * ly[1], ly[2], ly[3]);
        });
      }
      c.globalAlpha = 1; c.globalCompositeOperation = prev;
    }
    if (o.driver && m.seat) drawDriver(o, m, env, ca, sa, fog);
    if (alpha < 1) c.globalAlpha = 1;
  }
  /** 원뿔 불꽃 한 겹 (화면 좌표): 밑 원(bx,by,r) → 끝(tx,ty) */
  function flameCone(bx, by, tx, ty, r, color, a) {
    var dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy);
    if (L < 0.5) L = 0.5;
    var nx = -dy / L, ny = dx / L, th = Math.atan2(dy, dx);
    c.globalAlpha = a; c.fillStyle = color; c.beginPath();
    c.moveTo(bx + nx * r, by + ny * r);
    c.quadraticCurveTo(bx + dx * 0.45 + nx * r * 0.95, by + dy * 0.45 + ny * r * 0.95, tx, ty);
    c.quadraticCurveTo(bx + dx * 0.45 - nx * r * 0.95, by + dy * 0.45 - ny * r * 0.95, bx - nx * r, by - ny * r);
    c.arc(bx, by, r, th - Math.PI / 2, th + Math.PI / 2, true);
    c.closePath(); c.fill();
  }
  /** 운전사 버기 (뒤에서 본 모습: 초록 동그란 머리·몸, 더듬이 2개, 노란 삼각 스카프 — 얼굴은 앞쪽이라 안 보임). 스카프 꼬리가 속도만큼 뒤로 날림 */
  var BG = '#00E07A', BG2 = '#00BD7C', SC = '#FFF200', SC2 = '#E6D200';
  function drawDriver(o, m, env, ca, sa, fog) {
    var st = m.seat, lx = st[0], z0 = (o.z || 0) + st[2];
    function w(x, y, z) { return proj(o.x + x * ca - y * sa, o.y + x * sa + y * ca, z0 + z); }
    var body = w(lx, 0, 0.32), head = w(lx + 0.05, 0, 0.92), neck = w(lx, 0, 0.6);
    if (!body || !head || !neck) return;
    var u = cam.F / head[2];   // 1m 의 화면 크기
    var lean = -(o.steer || 0) * 0.08;
    c.lineJoin = 'round';
    // 몸 (아래 동그라미, 운전석 안에 반쯤 숨음)
    c.fillStyle = BG2; c.strokeStyle = '#10151C'; c.lineWidth = Math.max(1, 0.04 * u);
    c.beginPath(); c.ellipse(body[0], body[1], 0.5 * u, 0.42 * u, 0, 0, 6.283); c.fill(); c.stroke();
    // 스카프 꼬리 (뒤로 날림)
    var spd = Math.min(1, (o.spd || 0) / 45), t = env.t * (6 + spd * 10), len = 0.35 + spd * 0.9;
    c.fillStyle = SC; c.beginPath();
    var p0 = w(lx - 0.1, 0.12, 0.6); if (p0) c.moveTo(p0[0], p0[1]);
    var tips = [];
    for (var k = 1; k <= 4; k++) { var f = k / 4, q = w(lx - 0.15 - len * f, 0.12 + Math.sin(t - k * 1.2) * 0.12 * f * (0.4 + spd), 0.6 - 0.05 * f + Math.cos(t * 0.7 - k) * 0.06 * f); if (q) { c.lineTo(q[0], q[1]); tips.push(q); } }
    var p1 = w(lx - 0.1, -0.02, 0.56); if (p1) c.lineTo(p1[0], p1[1]);
    c.closePath(); c.fill(); c.lineWidth = Math.max(1, 0.03 * u); c.stroke();
    // 목 스카프 (노란 삼각 + 접힌 면)
    c.fillStyle = SC; c.beginPath(); c.moveTo(neck[0] - 0.42 * u, neck[1] - 0.04 * u); c.lineTo(neck[0] + 0.42 * u, neck[1] - 0.04 * u); c.lineTo(neck[0], neck[1] + 0.22 * u); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = SC2; c.beginPath(); c.moveTo(neck[0], neck[1] - 0.04 * u); c.lineTo(neck[0] + 0.42 * u, neck[1] - 0.04 * u); c.lineTo(neck[0], neck[1] + 0.22 * u); c.closePath(); c.fill();
    // 머리 (뒤통수) + 더듬이 2개
    var hx = head[0] + lean * u, hy = head[1], hr = 0.42 * u;
    c.strokeStyle = BG; c.lineCap = 'round'; c.lineWidth = Math.max(1.5, 0.07 * u);
    c.beginPath(); c.moveTo(hx - 0.16 * u, hy - hr * 0.82); c.lineTo(hx - 0.3 * u, hy - hr * 1.4); c.moveTo(hx + 0.16 * u, hy - hr * 0.82); c.lineTo(hx + 0.3 * u, hy - hr * 1.4); c.stroke();
    c.lineCap = 'butt';
    c.fillStyle = BG; c.strokeStyle = '#10151C'; c.lineWidth = Math.max(1, 0.04 * u);
    c.beginPath(); c.arc(hx, hy, hr, 0, 6.283); c.fill(); c.stroke();
    c.fillStyle = BG2; c.beginPath(); c.arc(hx, hy, hr, 0.15 * Math.PI, 0.85 * Math.PI); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(hx - hr * 0.42, hy - hr * 0.42, hr * 0.13, 0, 6.283); c.fill();
  }

  // ───── 코스 조각 · 장면 준비 ─────
  var CH = 4, world = null, LOOK = {};
  function prepare(T) {
    var nch = Math.ceil(T.n / CH), chunks = [];
    for (var k = 0; k < nch; k++) {
      var i0 = k * CH, i1 = Math.min(T.n, i0 + CH), pm = T.pts[(i0 + ((i1 - i0) >> 1)) % T.n];
      var gm = 0; for (var gi = i0; gi < i1; gi++) if (T.pts[gi].gim) gm = 1;
      chunks.push({ k: k, i0: i0, i1: i1, x: pm.x, y: pm.y, tag: pm.tag, lamps: [], neons: [], skid: [], gim: gm && T.city.gimmick ? T.city.gimmick : null });
    }
    var sc = T.scene;
    sc.lamps.forEach(function (l) { var nr = T.nearest(l.x, l.y, null); chunks[Math.floor(nr.i / CH)].lamps.push(l); });
    sc.neons.forEach(function (ne) { var nr = T.nearest(ne.x, ne.y, null); chunks[Math.floor(nr.i / CH)].neons.push(ne); });
    // 고가 기둥 (30m 마다)
    var pillars = [];
    if (T.city.scenery.elevDrop) for (var s = 0; s < T.L; s += 30) { var p = T.at(s); if (p.tag === 'elevated') pillars.push({ x: p.x, y: p.y, a: p.a, z0: -T.city.scenery.elevDrop }); }
    // 다리 기둥 (물 위) — (v0.4) 도시 이름 분기 대신 데이터(look.bridgePillars)
    var LK = T.city.look || {};
    if (LK.bridgePillars) for (var s2 = 0; s2 < T.L; s2 += 24) { var q = T.at(s2); if (q.tag === 'bridge') pillars.push({ x: q.x, y: q.y, a: q.a, z0: -9, bridge: true }); }
    world = { T: T, chunks: chunks, pillars: pillars, city: T.city, skidN: 0 }; LOOK = LK;
    fogHex = T.city.pal.fog;
    return world;
  }
  /** 스키드 자국 더하기 (월드 좌표 선분, 조각 바구니에) */
  var SKID_MAX = 1400, skidAll = [];
  function addSkid(x1, y1, x2, y2, a, idx, kind) {
    if (!world) return;
    var ch = world.chunks[Math.floor(idx / CH) % world.chunks.length];
    var s = { x1: x1, y1: y1, x2: x2, y2: y2, a: a, ch: ch, k: kind || 0 };
    ch.skid.push(s); skidAll.push(s);
    if (skidAll.length > SKID_MAX) { var o = skidAll.shift(); var arr = o.ch.skid, ix = arr.indexOf(o); if (ix >= 0) arr.splice(ix, 1); }
  }
  function clearSkids() { skidAll.length = 0; if (world) world.chunks.forEach(function (ch) { ch.skid.length = 0; }); }

  function drawChunk(ch, env) {
    var T = world.T, pal = world.city.pal, pts = T.pts, n = T.n;
    var i0 = ch.i0, i1 = ch.i1, i, p, q;
    var d = depthOf(ch.x, ch.y, 0), fog = fogOf(d);
    var elev = ch.tag === 'elevated', bridge = ch.tag === 'bridge', alley = ch.tag === 'alley';
    var walk = elev || bridge ? 1.2 : alley ? 1.6 : 3.2;
    // 고가·다리: 옆면 (아래로)
    function edgeQuad(o1, o2, z1, z2, style) {
      c.beginPath(); var any = false;
      for (i = i0; i < i1; i++) {
        p = pts[i]; q = pts[(i + 1) % n];
        var w1 = p.w / 2, w2 = q.w / 2;
        any = quad(p.x + p.nx * (w1 + o1), p.y + p.ny * (w1 + o1), z1, q.x + q.nx * (w2 + o1), q.y + q.ny * (w2 + o1), z1, q.x + q.nx * (w2 + o2), q.y + q.ny * (w2 + o2), z2, p.x + p.nx * (w1 + o2), p.y + p.ny * (w1 + o2), z2) || any;
      }
      if (any) { c.fillStyle = style; c.fill(); }
    }
    function band(oa, ob, z, style, sideBoth) {
      c.beginPath(); var any = false;
      for (i = i0; i < i1; i++) {
        p = pts[i]; q = pts[(i + 1) % n];
        var w1 = p.w / 2, w2 = q.w / 2;
        for (var sd = -1; sd <= 1; sd += 2) {
          if (!sideBoth && sd < 0) continue;
          var a1 = sideBoth ? (w1 + oa) * sd : oa, b1 = sideBoth ? (w1 + ob) * sd : ob, a2 = sideBoth ? (w2 + oa) * sd : oa, b2 = sideBoth ? (w2 + ob) * sd : ob;
          any = quad(p.x + p.nx * a1, p.y + p.ny * a1, z, q.x + q.nx * a2, q.y + q.ny * a2, z, q.x + q.nx * b2, q.y + q.ny * b2, z, p.x + p.nx * b1, p.y + p.ny * b1, z) || any;
        }
      }
      if (any) { c.fillStyle = style; c.fill(); }
    }
    if (elev || bridge) {
      var drop = elev ? world.city.scenery.elevDrop || 8 : 3;
      edgeQuad(walk, walk, 0, -drop * 0.35, col('#3A3F4C', env.night ? 0.8 : 1.2, fog));
    }
    // 인도/갓길 (양쪽) + 도로
    band(0, walk, 0.02, col(pal.walk, 1, fog), true);
    c.beginPath(); var any = false;
    for (i = i0; i < i1; i++) {
      p = pts[i]; q = pts[(i + 1) % n];
      any = quad(p.x - p.nx * p.w / 2, p.y - p.ny * p.w / 2, 0, q.x - q.nx * q.w / 2, q.y - q.ny * q.w / 2, 0, q.x + q.nx * q.w / 2, q.y + q.ny * q.w / 2, 0, p.x + p.nx * p.w / 2, p.y + p.ny * p.w / 2, 0) || any;
    }
    var sandOn = ch.gim === 'sand' && env.gimOn;
    if (any) { c.fillStyle = col(sandOn ? (ch.k % 2 ? G.CONFIG.gim.sand.col : '#DDB36C') : ch.k % 2 ? pal.asphalt : pal.asphalt2, 1, fog); c.fill(); }
    if (sandOn && d < 160) {   // (v0.4) 모래 물결 무늬 (길을 가로지르는 짙은 줄)
      c.beginPath(); any = false; p = pts[i0];
      for (var rw = -2; rw <= 2; rw++) { var ro = rw * p.w / 5.5, ux0 = Math.cos(p.a), uy0 = Math.sin(p.a), wv = Math.sin(ch.k * 1.7 + rw) * 1.2;
        any = quad(p.x + p.nx * (ro - 1.1) + ux0 * wv, p.y + p.ny * (ro - 1.1) + uy0 * wv, 0.025, p.x + p.nx * (ro + 1.1) + ux0 * (wv + 0.8), p.y + p.ny * (ro + 1.1) + uy0 * (wv + 0.8), 0.025, p.x + p.nx * (ro + 1.1) + ux0 * (wv + 1.3), p.y + p.ny * (ro + 1.1) + uy0 * (wv + 1.3), 0.025, p.x + p.nx * (ro - 1.1) + ux0 * (wv + 0.5), p.y + p.ny * (ro - 1.1) + uy0 * (wv + 0.5), 0.025) || any; }
      if (any) { c.fillStyle = col('#B88A4A', 1, fog); c.fill(); }
    }
    // 연석 (빨강·흰 띠: 코너만) / 가장자리 선
    var corner = Math.abs(pts[i0].k) > 0.02;
    if (ch.gim === 'hairpin' && env.gimOn) band(-1.0, 0, 0.03, col(ch.k % 2 ? G.CONFIG.gim.hairpin.cueCol : '#2A2230', 1, fog), true);   // (v0.4) 헤어핀 구간 = 노랑·검정 주의 띠
    else if (corner && !alley) band(-0.9, 0, 0.03, col(ch.k % 2 ? '#E04848' : '#F2EEE6', env.night ? 0.75 : 1, fog), true);
    else band(-0.55, -0.3, 0.03, col(pal.edge, 0.95, fog), true);
    // 가운데 점선 (조각마다 하나 건너)
    if (d < 180 && !corner) {
      c.beginPath(); any = false;
      p = pts[i0]; q = pts[Math.min(i1, n) % n];
      var lanes = p.w > 13 ? [-p.w / 6, p.w / 6] : [0];
      for (var L = 0; L < lanes.length; L++) {
        var o = lanes[L], mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, ux = Math.cos(p.a), uy = Math.sin(p.a);
        any = quad(mx - ux * 2.2 + p.nx * (o - 0.12), my - uy * 2.2 + p.ny * (o - 0.12), 0.03, mx + ux * 2.2 + p.nx * (o - 0.12), my + uy * 2.2 + p.ny * (o - 0.12), 0.03, mx + ux * 2.2 + p.nx * (o + 0.12), my + uy * 2.2 + p.ny * (o + 0.12), 0.03, mx - ux * 2.2 + p.nx * (o + 0.12), my - uy * 2.2 + p.ny * (o + 0.12), 0.03) || any;
      }
      if (any) { c.fillStyle = col(pal.line, env.night ? 0.8 : 1, fog); c.fill(); }
    }
    // 출발선 (체크 무늬)
    if (ch.k === 0) drawStartLine(env, fog);
    // 스키드 자국
    // v0.3: 자국 색 #3A3A44 (짧은 드리프트), 1.2초 넘게 이어진 드리프트는 가장자리에 도시색 30% (k = 1)
    if (ch.skid.length && d < 200) {
      var DR = G.CONFIG.drift, mixCol = mixHex(DR.skidPlain, G.CONFIG.fx.cityCol[world.city.id] || '#FFC36B', DR.skidMix);
      var skidPass = function (wantK, half, style) {
        c.beginPath(); var anyS = false;
        for (var s = 0; s < ch.skid.length; s++) {
          var sk = ch.skid[s]; if (wantK >= 0 && sk.k !== wantK) continue;
          var nx = -Math.sin(sk.a) * half, ny = Math.cos(sk.a) * half;
          anyS = quad(sk.x1 - nx, sk.y1 - ny, 0.04, sk.x2 - nx, sk.y2 - ny, 0.04, sk.x2 + nx, sk.y2 + ny, 0.04, sk.x1 + nx, sk.y1 + ny, 0.04) || anyS;
        }
        if (anyS) { c.fillStyle = style; c.fill(); }
      };
      var fa = env.rain ? 0.6 : 0.85;
      skidPass(0, 0.16, rgba(DR.skidPlain, fa));
      skidPass(1, 0.19, rgba(mixCol, fa));
      skidPass(1, 0.09, rgba(DR.skidPlain, fa));
    }
    // 밤: 가로등 빛웅덩이 · 비: 거울 반사
    if ((env.night || env.rain) && d < 240) {
      var prev = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
      for (var l = 0; l < ch.lamps.length; l++) {
        var lp = ch.lamps[l], px = lp.x - Math.sin(lp.a) * lp.side * 3.2 * -1, py = lp.y + Math.cos(lp.a) * lp.side * 3.2 * -1;
        groundDisc(px, py, 7, 0.16 * (1 - fog));
        if (env.rain) reflectLamp(lp, pal, fog);
      }
      if (env.rain) for (var e = 0; e < ch.neons.length; e++) reflectNeon(ch.neons[e], fog, env);
      c.globalCompositeOperation = prev;
    }
    // 벽·난간 (길 가장자리 세운 면)
    // 길 가장자리 벽 (부딪히는 자리 = 보이는 자리): 고가 = 콘크리트 벽, 다리 = 난간, 거리 = 낮은 연석 벽
    if (elev) { edgeQuad(0.1, 0.1, 0, 1.0, col('#6A6F7C', env.night ? 0.8 : 1, fog)); edgeQuad(0.1, 0.1, 1.0, 1.15, col('#A9AFBC', env.night ? 0.9 : 1.1, fog)); }
    else if (bridge) { edgeQuad(0.1, 0.1, 0, 0.35, col('#5E6472', env.night ? 0.8 : 1, fog)); edgeQuad(0.1, 0.1, 0.85, 1.0, col(pal.rail, 1.1, fog)); }
    else if (LOOK.stoneWall) { edgeQuad(0.1, 0.1, 0, 0.5, col(LOOK.stoneWall, 1, fog)); edgeQuad(0.1, 0.1, 0.5, 1.0, col(ch.k % 2 ? '#48484F' : '#2E2E34', 1, fog)); }   // (v0.4) 제주 현무암 돌담 (울퉁불퉁 두 겹)
    else { edgeQuad(0.1, 0.1, 0, 0.45, col(pal.curb, env.night ? 0.85 : 1, fog)); edgeQuad(0.1, 0.1, 0.45, 0.55, col('#E8E2D0', env.night ? 0.6 : 1, fog)); }
  }
  // 가운데 벽·난간은 조각 안에서 그리므로, 차가 벽 옆을 달릴 때 차가 나중(앞)에 그려짐
  /** 바닥 빛웅덩이: 원근 타원 + 부드러운 가장자리 (방사형 그라데이션) */
  function groundDisc(x, y, r, a) {
    var p = proj(x, y, 0.05); if (!p || p[2] < 6) return;
    var q = proj(x + cam.cs * r, y + cam.sn * r, 0.05), rx = r * cam.F / p[2], ry = q ? Math.max(2, Math.abs(p[1] - q[1])) : rx * 0.4;
    c.save(); c.translate(p[0], p[1]); c.scale(1, ry / rx);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, rgba(world.city.pal.lamp, a)); g.addColorStop(1, rgba(world.city.pal.lamp, 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 6.283); c.fill(); c.restore();
  }
  function reflectLamp(lp, pal, fog) {
    var hx = lp.x - Math.sin(lp.a) * lp.side * 1.6 * -1, hy = lp.y + Math.cos(lp.a) * lp.side * 1.6 * -1;
    var a = proj(hx, hy, -7.5), b = proj(hx, hy, -0.2);
    if (!a || !b) return;
    var w = Math.max(1, 0.9 * cam.F / b[2]);
    c.fillStyle = rgba(pal.lamp, 0.16 * (1 - fog));
    c.fillRect(b[0] - w / 2, b[1], w, Math.max(2, a[1] - b[1]));
  }
  function reflectNeon(ne, fog, env) {
    var ux = Math.cos(ne.a), uy = Math.sin(ne.a), hw = ne.vert ? 0.8 : ne.w / 2, hh = ne.vert ? ne.w / 2 + 1 : ne.h / 2, zc = ne.z;
    c.beginPath();
    if (quad(ne.x - ux * hw, ne.y - uy * hw, -(zc - hh), ne.x + ux * hw, ne.y + uy * hw, -(zc - hh), ne.x + ux * hw, ne.y + uy * hw, -(zc + hh) * 1.4, ne.x - ux * hw, ne.y - uy * hw, -(zc + hh) * 1.4)) {
      c.fillStyle = rgba(ne.col, (0.14 + 0.05 * Math.sin(env.t * 2 + ne.ph)) * (1 - fog)); c.fill();
    }
  }
  function drawStartLine(env, fog) {
    var T = world.T, p = T.pts[0], w = p.w, ux = Math.cos(p.a), uy = Math.sin(p.a), cells = 10, cw = w / cells;
    for (var r = 0; r < 2; r++) for (var k = 0; k < cells; k++) {
      var o1 = -w / 2 + k * cw, o2 = o1 + cw, f1 = r * 1.1, f2 = f1 + 1.1;
      c.beginPath();
      if (quad(p.x + ux * f1 + p.nx * o1, p.y + uy * f1 + p.ny * o1, 0.04, p.x + ux * f2 + p.nx * o1, p.y + uy * f2 + p.ny * o1, 0.04, p.x + ux * f2 + p.nx * o2, p.y + uy * f2 + p.ny * o2, 0.04, p.x + ux * f1 + p.nx * o2, p.y + uy * f1 + p.ny * o2, 0.04)) {
        c.fillStyle = (k + r) % 2 ? col('#F4F1EA', env.night ? 0.85 : 1, fog) : col('#15161A', 1, fog); c.fill();
      }
    }
  }

  // ───── 건물 ─────
  function hrand(seed, i) { var h = (seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
  function drawBuilding(b, env) {
    var ca = Math.cos(b.a), sa = Math.sin(b.a), hw = b.hw, hd = b.hd, z0 = b.z0, z1 = b.z0 + b.h;
    var d = depthOf(b.x, b.y, 0), fog = fogOf(d);
    // 네 모서리 (길 따라 = u, 옆 = n)
    var X = [], Y = [];
    var cs = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    for (var k = 0; k < 4; k++) { X[k] = b.x + ca * cs[k][0] - sa * cs[k][1]; Y[k] = b.y + sa * cs[k][0] + ca * cs[k][1]; }
    var night = env.night;
    var base = b.col;
    for (var f = 0; f < 4; f++) {
      var j = (f + 1) % 4, mx = (X[f] + X[j]) / 2, my = (Y[f] + Y[j]) / 2;
      var nx = mx - b.x, ny = my - b.y, nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
      if ((mx - cam.x) * nx + (my - cam.y) * ny >= 0) continue;
      var sh = night ? 0.55 + 0.18 * Math.max(0, nx * LIGHT[0] + ny * LIGHT[1]) : shadeOf([nx, ny, 0]);
      c.beginPath();
      if (!quad(X[f], Y[f], z0, X[j], Y[j], z0, X[j], Y[j], z1, X[f], Y[f], z1)) continue;
      c.fillStyle = col(base, sh, fog); c.fill();
      // 창문 띠
      if (d < 210 && !b.far) windows(b, X[f], Y[f], X[j], Y[j], z0, z1, f, env, fog, sh);
    }
    // 지붕
    if (cam.z > z1) {
      c.beginPath();
      if (quad(X[0], Y[0], z1, X[1], Y[1], z1, X[2], Y[2], z1, X[3], Y[3], z1)) { c.fillStyle = col(world.city.pal.roof, night ? 0.9 : 1.05, fog); c.fill(); }
      if (b.tank && d < 180) tank(b, z1, fog, env);
    }
    if (night && b.h > 45 && d < 300) {   // 꼭대기 빨간 항공등
      var tp = proj(b.x, b.y, z1 + 0.5);
      if (tp && Math.sin(env.t * 3 + b.seed) > 0.2) { c.fillStyle = 'rgba(255,60,60,0.9)'; c.beginPath(); c.arc(tp[0], tp[1], Math.max(1.2, 0.5 * cam.F / tp[2]), 0, 6.283); c.fill(); }
    }
  }
  function windows(b, x1, y1, x2, y2, z0, z1, face, env, fog, sh) {
    var h = z1 - z0, floorH = b.apt ? 2.9 : 3.6, rows = Math.min(22, Math.floor((h - 3) / floorH));
    if (rows < 1) return;
    var step = (h - 3) / rows, inset = 0.08, pal = world.city.pal;
    var ax = x1 + (x2 - x1) * inset, ay = y1 + (y2 - y1) * inset, bx = x2 - (x2 - x1) * inset, by = y2 - (y2 - y1) * inset;
    var night = env.night, lit = night ? 0.25 + b.lit * 0.6 : 1;
    // 기둥처럼 세로로 나눔 (아파트 = 3칸, 탑 = 띠)
    var cols = b.apt ? 3 : 1;
    c.beginPath(); var any = false;
    var c2Path = [];
    for (var r = 0; r < rows; r++) {
      var za = z0 + 2.2 + r * step, zb = za + step * (b.apt ? 0.48 : 0.58);
      for (var k = 0; k < cols; k++) {
        var rv = hrand(b.seed + face * 131, r * 7 + k);
        if (night && rv > lit) continue;
        var f0 = k / cols + (cols > 1 ? 0.04 : 0), f1 = (k + 1) / cols - (cols > 1 ? 0.04 : 0);
        var px = ax + (bx - ax) * f0, py = ay + (by - ay) * f0, qx = ax + (bx - ax) * f1, qy = ay + (by - ay) * f1;
        if (night && rv > lit * 0.82) { c2Path.push([px, py, qx, qy, za, zb]); continue; }
        any = quad(px, py, za, qx, qy, za, qx, qy, zb, px, py, zb) || any;
      }
    }
    if (any) { c.fillStyle = night ? col(pal.win, 1, fog * 0.6) : col(pal.win, sh * 1.05, fog); c.fill(); }
    if (c2Path.length) {
      c.beginPath(); any = false;
      c2Path.forEach(function (w) { any = quad(w[0], w[1], w[4], w[2], w[3], w[4], w[2], w[3], w[5], w[0], w[1], w[5]) || any; });
      if (any) { c.fillStyle = col(pal.win2, 0.9, fog * 0.6); c.fill(); }
    }
  }
  function tank(b, z1, fog, env) {   // 지붕 물탱크 (낮 뉴욕 느낌)
    var x = b.x + Math.cos(b.a) * b.hw * 0.4, y = b.y + Math.sin(b.a) * b.hw * 0.4, r = 1.6;
    var p0 = proj(x, y, z1), p1 = proj(x, y, z1 + 4.2), p2 = proj(x, y, z1 + 6);
    if (!p0 || !p1 || !p2) return;
    var w = r * cam.F / p0[2];
    c.fillStyle = col('#7A5A40', 1, fog); c.fillRect(p1[0] - w, p1[1], w * 2, p0[1] - p1[1]);
    c.fillStyle = col('#5B4230', 1, fog); c.beginPath(); c.moveTo(p1[0] - w * 1.1, p1[1]); c.lineTo(p2[0], p2[1]); c.lineTo(p1[0] + w * 1.1, p1[1]); c.closePath(); c.fill();
  }
  function drawNeon(ne, env) {
    var nx = -Math.sin(ne.a) * -ne.side, ny = Math.cos(ne.a) * -ne.side;   // 길 쪽
    if ((ne.x - cam.x) * nx + (ne.y - cam.y) * ny >= 0) return;
    var d = depthOf(ne.x, ne.y, ne.z), fog = fogOf(d);
    var ux = Math.cos(ne.a), uy = Math.sin(ne.a), hw = ne.vert ? 0.8 : ne.w / 2, hh = ne.vert ? ne.w / 2 + 1 : ne.h / 2;
    var fl = 0.82 + 0.18 * Math.sin(env.t * 2.3 + ne.ph);
    var x = ne.x + nx * 0.2, y = ne.y + ny * 0.2;
    c.beginPath();
    if (!quad(x - ux * hw, y - uy * hw, ne.z - hh, x + ux * hw, y + uy * hw, ne.z - hh, x + ux * hw, y + uy * hw, ne.z + hh, x - ux * hw, y - uy * hw, ne.z + hh)) return;
    c.fillStyle = col(ne.col, fl * 1.05, fog * 0.7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - fog)) + ')'; c.lineWidth = 1; c.stroke();
    if (env.night && d < 200) {
      var prev = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
      c.beginPath();
      if (quad(x - ux * hw * 1.8, y - uy * hw * 1.8, ne.z - hh * 1.8, x + ux * hw * 1.8, y + uy * hw * 1.8, ne.z - hh * 1.8, x + ux * hw * 1.8, y + uy * hw * 1.8, ne.z + hh * 1.8, x - ux * hw * 1.8, y - uy * hw * 1.8, ne.z + hh * 1.8)) { c.fillStyle = rgba(ne.col, 0.16 * fl * (1 - fog)); c.fill(); }
      c.globalCompositeOperation = prev;
    }
  }
  function drawLamp(lp, env) {
    var pal = world.city.pal, d = depthOf(lp.x, lp.y, 0), fog = fogOf(d);
    var a = proj(lp.x, lp.y, lp.z0), b = proj(lp.x, lp.y, lp.z0 + 7.5);
    if (!a || !b) return;
    var hx = lp.x - Math.sin(lp.a) * lp.side * 1.6 * -1, hy = lp.y + Math.cos(lp.a) * lp.side * 1.6 * -1, h = proj(hx, hy, lp.z0 + 7.4);
    c.strokeStyle = col('#4A4F5C', env.night ? 0.9 : 1.2, fog); c.lineWidth = Math.max(1, 0.22 * cam.F / a[2]);
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); if (h) c.lineTo(h[0], h[1]); c.stroke();
    if (h && (env.night || env.rain)) {
      var r = Math.min(7, Math.max(1.5, 0.45 * cam.F / h[2]));
      var prev = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
      c.fillStyle = rgba(pal.lamp, 0.14 * (1 - fog)); c.beginPath(); c.arc(h[0], h[1], r * 2.6, 0, 6.283); c.fill();
      c.fillStyle = rgba(pal.lamp, 0.9 * (1 - fog * 0.7)); c.beginPath(); c.arc(h[0], h[1], r, 0, 6.283); c.fill();
      c.globalCompositeOperation = prev;
    }
  }
  function drawTree(t, env) {
    var d = depthOf(t.x, t.y, 0), fog = fogOf(d);
    var a = proj(t.x, t.y, t.z0), b = proj(t.x, t.y, t.z0 + t.h);
    if (!a || !b) return;
    var r = t.r * cam.F / b[2];
    c.strokeStyle = col('#5A4030', env.night ? 0.6 : 1, fog); c.lineWidth = Math.max(1, 0.35 * cam.F / a[2]);
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    c.fillStyle = col('#3F8A46', env.night ? 0.45 : 1, fog); c.beginPath(); c.arc(b[0], b[1], r, 0, 6.283); c.fill();
    c.fillStyle = col('#5FAE5A', env.night ? 0.45 : 1, fog); c.beginPath(); c.arc(b[0] - r * 0.25, b[1] - r * 0.3, r * 0.6, 0, 6.283); c.fill();
    var fr = world.city.scenery.fruit;   // (v0.4) 제주 귤나무: 주황 열매 점
    if (fr && r > 2) { c.fillStyle = col(fr, 1, fog); for (var q = 0; q < 5; q++) { var fa = q * 1.3 + (t.x % 3), fd = r * (0.35 + 0.1 * q % 0.5); c.beginPath(); c.arc(b[0] + Math.cos(fa) * fd, b[1] + Math.sin(fa) * fd * 0.8, Math.max(1, r * 0.16), 0, 6.283); c.fill(); } }
  }
  function drawPillar(pl, env) {
    var d = depthOf(pl.x, pl.y, 0), fog = fogOf(d), ca = Math.cos(pl.a), sa = Math.sin(pl.a), hw = 1.1, hd = pl.bridge ? 4 : 2.2;
    var X = [], Y = [], cs = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    for (var k = 0; k < 4; k++) { X[k] = pl.x + ca * cs[k][0] - sa * cs[k][1]; Y[k] = pl.y + sa * cs[k][0] + ca * cs[k][1]; }
    for (var f = 0; f < 4; f++) {
      var j = (f + 1) % 4, mx = (X[f] + X[j]) / 2, my = (Y[f] + Y[j]) / 2, nx = mx - pl.x, ny = my - pl.y;
      if ((mx - cam.x) * nx + (my - cam.y) * ny >= 0) continue;
      fillQuad(col('#555A66', env.night ? 0.7 : 1.1, fog), X[f], Y[f], pl.z0, X[j], Y[j], pl.z0, X[j], Y[j], -0.4, X[f], Y[f], -0.4);
    }
  }
  function drawSmoke(p, env) {
    var pr = proj(p.x, p.y, p.z);
    if (!pr) return;
    var r = Math.min(1.7, p.r) * cam.F / pr[2], a = p.life / p.max * Math.max(0, Math.min(1, (pr[2] - 7) / 9));
    if (r < 0.5 || a <= 0.01) return;
    c.fillStyle = p.sand ? 'rgba(214,170,100,' + (0.45 * a) + ')' : p.grey ? 'rgba(150,152,160,' + (0.5 * a) + ')' : env.night ? 'rgba(190,195,215,' + (0.15 * a) + ')' : 'rgba(235,235,238,' + (0.24 * a) + ')';
    c.beginPath(); c.arc(pr[0], pr[1], r, 0, 6.283); c.fill();
  }
  function drawSpark(p) {
    var a = proj(p.x, p.y, p.z), b = proj(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.z - p.vz * 0.03);
    if (!a || !b) return;
    c.strokeStyle = 'rgba(255,' + (190 + (p.life * 60 | 0)) + ',90,' + Math.min(1, p.life * 3) + ')'; c.lineWidth = Math.max(1, 0.08 * cam.F / a[2]);
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  }

  // ───── 하늘 · 먼 풍경 ─────
  var stars = null;
  function drawSky(env) {
    var pal = world.city.pal, hy = cam.hy;
    if (hy > 0) {
      var g = c.createLinearGradient(0, 0, 0, hy + 2);
      g.addColorStop(0, pal.sky[0]); g.addColorStop(0.6, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
      c.fillStyle = g; c.fillRect(0, 0, W, hy + 2);
      if (LOOK.sunLow) {   // (v0.4) 노을: 지평선 가까이 큰 해 + 번짐 (별 없음)
        var laz = angN(-2.35 - cam.yaw);
        if (Math.abs(laz) < 1.1) { var lx = cam.cx + Math.tan(laz) * cam.F, ly = hy * 0.86, lg = c.createRadialGradient(lx, ly, 6, lx, ly, 160); lg.addColorStop(0, 'rgba(255,236,190,0.95)'); lg.addColorStop(0.25, 'rgba(255,190,120,0.55)'); lg.addColorStop(1, 'rgba(255,140,100,0)'); c.fillStyle = lg; c.fillRect(lx - 160, ly - 160, 320, 320); c.fillStyle = LOOK.sunLow; c.beginPath(); c.arc(lx, ly, 22, 0, 6.283); c.fill(); }
      } else if (env.night && !env.rain) {
        if (!stars) { stars = []; var R = G.track.rng(77); for (var i = 0; i < 90; i++) stars.push([R() * 6.283, R(), R()]); }
        c.fillStyle = 'rgba(255,255,255,0.7)';
        for (var s = 0; s < stars.length; s++) {
          var az = angN(stars[s][0] - cam.yaw); if (Math.abs(az) > 1.2) continue;
          var sx = cam.cx + Math.tan(az) * cam.F, sy = hy * stars[s][1] * 0.95;
          c.fillRect(sx, sy, stars[s][2] > 0.8 ? 2 : 1, stars[s][2] > 0.8 ? 2 : 1);
        }
        // 달
        var maz = angN(-2.2 - cam.yaw);
        if (Math.abs(maz) < 1.1) { var mx = cam.cx + Math.tan(maz) * cam.F; c.fillStyle = '#FFF3D0'; c.beginPath(); c.arc(mx, hy * 0.3, 16, 0, 6.283); c.fill(); c.fillStyle = pal.sky[0]; c.beginPath(); c.arc(mx + 7, hy * 0.3 - 4, 14, 0, 6.283); c.fill(); }
      }
      if (!env.night) {
        var saz = angN(-2.35 - cam.yaw);
        if (Math.abs(saz) < 1.1) { var sx2 = cam.cx + Math.tan(saz) * cam.F, sg = c.createRadialGradient(sx2, hy * 0.25, 4, sx2, hy * 0.25, 90); sg.addColorStop(0, 'rgba(255,252,235,0.95)'); sg.addColorStop(1, 'rgba(255,252,235,0)'); c.fillStyle = sg; c.fillRect(sx2 - 90, hy * 0.25 - 90, 180, 180); }
        // 구름
        c.fillStyle = 'rgba(255,255,255,0.75)';
        for (var k = 0; k < 7; k++) {
          var caz = angN(k * 0.9 + 0.3 - cam.yaw); if (Math.abs(caz) > 1.2) continue;
          var cx = cam.cx + Math.tan(caz) * cam.F, cy = hy * (0.25 + (k % 3) * 0.18);
          c.beginPath(); c.ellipse(cx, cy, 60 + k * 9, 12 + (k % 2) * 5, 0, 0, 6.283); c.fill();
        }
      }
    }
    // 땅 (지평선 아래 전체, 지평선 쪽은 안개색)
    var gy = Math.max(0, hy);
    var gg = c.createLinearGradient(0, gy, 0, Math.min(H, gy + H * 0.5));
    gg.addColorStop(0, pal.fog); gg.addColorStop(1, env.elevGround || pal.ground);
    c.fillStyle = gg; c.fillRect(0, gy, W, H - gy);
  }
  function angN(a) { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; }
  /** 먼 산맥 · 랜드마크 · 스카이라인 (방위각 → 화면 x, 거리 → 크기) */
  function drawFar(env) {
    var pal = world.city.pal, L = world.city.landmarks || [], hy = cam.hy;
    L.forEach(function (lm) {
      if (lm.kind === 'mountains') {
        var R = G.track.rng(lm.seed || 1), pts = [];
        for (var k = 0; k <= 72; k++) pts.push(0.35 + R() * 0.65);
        c.fillStyle = col(pal.blds[0], env.night ? 0.55 : 0.9, 0.72);
        c.beginPath(); var started = false;
        for (var a = -1.25; a <= 1.25; a += 0.05) {
          var az = cam.yaw + a, idx = Math.floor(((az % 6.283) + 6.283) % 6.283 / 6.283 * 72), f = pts[idx] * 0.7 + pts[(idx + 1) % 72] * 0.3;
          var sx = cam.cx + Math.tan(a) * cam.F, sy = hy - (lm.h * f / lm.r) * cam.F;
          if (!started) { c.moveTo(sx, hy + 2); started = true; }
          c.lineTo(sx, sy);
        }
        c.lineTo(cam.cx + Math.tan(1.25) * cam.F, hy + 2); c.closePath(); c.fill();
      } else if (lm.kind === 'hillhouses' || lm.kind === 'dunes') {   // (v0.4) 산비탈 마을(불 켜진 작은 집 점) · 사구(부드러운 모래 물결)
        var R2 = G.track.rng(lm.seed || 1), hp = [];
        for (var k2 = 0; k2 <= 72; k2++) hp.push(0.45 + R2() * 0.55);
        var dune = lm.kind === 'dunes';
        c.fillStyle = dune ? col('#D9AE68', 1, 0.35) : col('#4A3A58', 1, 0.3);
        c.beginPath(); var st2 = false, tops = [];
        for (var a2 = -1.25; a2 <= 1.25; a2 += 0.04) {
          var az2 = cam.yaw + a2, f2 = ((az2 % 6.283) + 6.283) % 6.283 / 6.283 * 72, i2 = Math.floor(f2), fr2 = f2 - i2, sm = fr2 * fr2 * (3 - 2 * fr2);
          var hv = hp[i2 % 72] * (1 - sm) + hp[(i2 + 1) % 72] * sm;
          var sx2 = cam.cx + Math.tan(a2) * cam.F, sy2 = hy - (lm.h * hv / lm.r) * cam.F;
          if (!st2) { c.moveTo(sx2, hy + 2); st2 = true; }
          c.lineTo(sx2, sy2); tops.push([sx2, sy2, az2]);
        }
        c.lineTo(cam.cx + Math.tan(1.25) * cam.F, hy + 2); c.closePath(); c.fill();
        if (dune) { c.strokeStyle = 'rgba(255,240,200,0.5)'; c.lineWidth = 1.5; c.beginPath(); tops.forEach(function (q, qi) { if (qi) c.lineTo(q[0], q[1] + 1); else c.moveTo(q[0], q[1] + 1); }); c.stroke(); }
        else { for (var hq = 0; hq < tops.length; hq++) { var tq = tops[hq], dep = hy - tq[1]; for (var hr2 = 0; hr2 < 3; hr2++) { var hf = hrand((hq * 7 + hr2) | 0, 3); if (hf < 0.55) continue; c.fillStyle = hf > 0.85 ? 'rgba(255,214,140,0.9)' : 'rgba(255,170,120,0.75)'; c.fillRect(tq[0] + hr2 * 4 - 4, tq[1] + dep * (0.2 + 0.25 * hr2), 2.5, 2); } } }
      }
    });
    // 스카이라인 (먼 건물 실루엣)
    var sky = world.T.scene.sky;
    for (var i = 0; i < sky.length; i++) {
      var b = sky[i], dx = b.x - cam.x, dy = b.y - cam.y, dist = Math.hypot(dx, dy), az = angN(Math.atan2(dy, dx) - cam.yaw);
      if (Math.abs(az) > 1.2 || dist < 200) continue;
      var sx = cam.cx + Math.tan(az) * cam.F, sc = cam.F / (dist * Math.cos(az)), w = b.hw * 2 * sc, h = b.h * sc;
      var gyb = groundY(dist * Math.cos(az));
      c.fillStyle = col(b.col, env.night ? 0.5 : 0.85, 0.6);
      c.fillRect(sx - w / 2, gyb - h, w, h);
      if (env.night && b.lit > 0.4) { c.fillStyle = 'rgba(255,220,150,0.35)'; for (var r = 1; r < 6; r++) if (hrand(b.seed, r) < b.lit) c.fillRect(sx - w * 0.35, gyb - h * r / 6, w * 0.7, Math.max(1, h * 0.03)); }
    }
    L.forEach(function (lm) { if (lm.kind !== 'mountains') landmark(lm, env); });
  }
  function groundY(fwd) {   // 평지 z=0, 앞 거리 fwd 의 화면 y
    var zr = -cam.z, dep = fwd * cam.cp - zr * cam.sp, up = fwd * cam.sp + zr * cam.cp;
    return cam.cy - up / dep * cam.F;
  }
  function landmark(lm, env) {
    var pal = world.city.pal;
    var dx = lm.x - cam.x, dy = lm.y - cam.y, dist = Math.hypot(dx, dy), az = angN(Math.atan2(dy, dx) - cam.yaw);
    if (Math.abs(az) > 1.15) return;
    var fwd = dist * Math.cos(az), sx = cam.cx + Math.tan(az) * cam.F, sc = cam.F / fwd, gy = groundY(fwd);
    var dark = col(pal.blds[1], env.night ? 0.45 : 0.75, 0.45);
    c.save();
    if (lm.kind === 'hilltower') {   // 언덕 위 전망탑 (일반적 실루엣)
      var hw = lm.hill * 3.2 * sc, hh = lm.hill * sc;
      c.fillStyle = col('#2A3A35', env.night ? 0.6 : 1, 0.5);
      c.beginPath(); c.moveTo(sx - hw, gy); c.quadraticCurveTo(sx, gy - hh * 2, sx + hw, gy); c.closePath(); c.fill();
      var top = gy - hh, th = lm.h * sc, tw = Math.max(2, 7 * sc);
      c.fillStyle = dark; c.fillRect(sx - tw / 2, top - th, tw, th);
      c.beginPath(); c.ellipse(sx, top - th * 0.78, tw * 2.6, tw * 1.2, 0, 0, 6.283); c.fill();
      c.fillRect(sx - tw * 0.2, top - th * 1.25, tw * 0.4, th * 0.3);
      if (env.night) { c.fillStyle = 'rgba(255,170,220,0.8)'; c.beginPath(); c.ellipse(sx, top - th * 0.78, tw * 2.3, tw * 0.5, 0, 0, 6.283); c.fill(); c.fillStyle = '#FF4040'; c.fillRect(sx - 1.5, top - th * 1.25 - 3, 3, 3); }
    } else if (lm.kind === 'lattice') {   // 격자 철탑 (빨강·흰 띠, 일반적 실루엣)
      var h = lm.h * sc, bw = 46 * sc, base = gy;
      c.strokeStyle = env.night ? 'rgba(255,120,60,0.9)' : '#D0442E'; c.lineWidth = Math.max(1, 2.2 * sc);
      c.beginPath(); c.moveTo(sx - bw, base); c.quadraticCurveTo(sx - bw * 0.2, base - h * 0.5, sx, base - h); c.quadraticCurveTo(sx + bw * 0.2, base - h * 0.5, sx + bw, base); c.stroke();
      for (var k = 1; k < 8; k++) { var yy = base - h * k / 8, ww = bw * Math.pow(1 - k / 8, 1.6); c.beginPath(); c.moveTo(sx - ww, yy); c.lineTo(sx + ww, yy); c.stroke(); }
      c.fillStyle = env.night ? 'rgba(255,180,90,0.85)' : '#E8E2D0'; c.fillRect(sx - bw * 0.3, base - h * 0.38, bw * 0.6, Math.max(2, 7 * sc)); c.fillRect(sx - bw * 0.14, base - h * 0.64, bw * 0.28, Math.max(2, 5 * sc));
    } else if (lm.kind === 'spires') {   // 뾰족 탑 빌딩 무리
      for (var i = 0; i < lm.n; i++) {
        var ox = (i - lm.n / 2) * 38 * sc, hh2 = (190 + ((i * 53) % 110)) * sc, ww2 = (20 + (i % 3) * 6) * sc;
        c.fillStyle = col(pal.blds[i % pal.blds.length], env.night ? 0.5 : 0.8, 0.5);
        c.fillRect(sx + ox - ww2 / 2, gy - hh2, ww2, hh2);
        c.beginPath(); c.moveTo(sx + ox - ww2 * 0.3, gy - hh2); c.lineTo(sx + ox, gy - hh2 - ww2 * 1.6); c.lineTo(sx + ox + ww2 * 0.3, gy - hh2); c.fill();
      }
    } else if (lm.kind === 'suspension') {   // 현수교 (일반적 실루엣)
      var L = lm.len * sc, th2 = 80 * sc;
      c.strokeStyle = col('#5A6070', env.night ? 0.6 : 0.9, 0.4); c.lineWidth = Math.max(1, 3 * sc);
      c.beginPath(); c.moveTo(sx - L / 2, gy - 18 * sc); c.lineTo(sx + L / 2, gy - 18 * sc); c.stroke();
      [-0.25, 0.25].forEach(function (f) { c.fillStyle = c.strokeStyle; c.fillRect(sx + f * L - 4 * sc, gy - th2, 8 * sc, th2); });
      c.lineWidth = Math.max(1, 1.4 * sc); c.beginPath(); c.moveTo(sx - L / 2, gy - 20 * sc); c.quadraticCurveTo(sx - L * 0.375, gy - 30 * sc, sx - L * 0.25, gy - th2);
      c.quadraticCurveTo(sx, gy - 10 * sc, sx + L * 0.25, gy - th2); c.quadraticCurveTo(sx + L * 0.375, gy - 30 * sc, sx + L / 2, gy - 20 * sc); c.stroke();
    }
    c.restore();
  }
  function drawGrounds(env) {
    var gs = world.T.scene.grounds, pal = world.city.pal, drop = world.city.scenery.elevDrop || 0;
    for (var i = 0; i < gs.length; i++) {
      var g = gs[i], z = g.kind === 'water' ? -(drop ? drop + 1 : 3) : (drop ? -drop : 0.01);
      polyBegin();
      // 큰 다각형은 잘게 나눠 near 자르기가 잘 되게
      var P = g.poly;
      for (var k = 0; k < P.length; k++) {
        var a = P[k], b = P[(k + 1) % P.length], seg = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 150));
        for (var s = 0; s < seg && polyN < 30; s++) polyPt(a[0] + (b[0] - a[0]) * s / seg, a[1] + (b[1] - a[1]) * s / seg, z);
      }
      c.beginPath();
      if (!polyPath()) continue;
      c.fillStyle = g.kind === 'water' ? pal.water : g.kind === 'park' ? pal.park : pal.walk; c.fill();
      if (g.kind === 'water') {   // 물결 반짝
        c.save(); c.clip();
        c.fillStyle = rgba(pal.waterHi, env.night ? 0.35 : 0.5);
        var t = env.t;
        for (var w = 0; w < 26; w++) {
          var wx = cam.x + Math.cos(cam.yaw) * (40 + w * 11) + Math.sin(w * 7.3) * 60, wy = cam.y + Math.sin(cam.yaw) * (40 + w * 11) + Math.cos(w * 5.1) * 60;
          var pp = proj(wx + Math.sin(t + w) * 2, wy, z); if (!pp) continue;
          var ww = 3.5 * cam.F / pp[2]; c.fillRect(pp[0] - ww, pp[1], ww * 2, Math.max(1, ww * 0.12));
        }
        c.restore();
      }
    }
  }

  // ───── 한 프레임 ─────
  var items = [];
  /** view = {st, camState, fx:{smoke, sparks}, env} */
  function world3d(view) {
    var env = view.env, T = world.T, t = env.t; env.gimOn = !!view.gim;
    c.fillStyle = world.city.pal.ground; c.fillRect(0, 0, W, H);
    drawSky(env);
    drawFar(env);
    drawGrounds(env);
    items.length = 0;
    var chunks = world.chunks, k, o;
    for (k = 0; k < chunks.length; k++) {
      var ch = chunks[k];
      tc(ch.x, ch.y, 0, T3);
      if (T3[1] < -30 || T3[1] > cam.far + 20 || Math.abs(T3[0]) > (Math.max(0, T3[1]) + 30) * cam.tanH * 1.2 + 30) continue;
      // 가장 먼 모서리 깊이
      var p0 = T.pts[ch.i0], p1 = T.pts[(ch.i1) % T.n], dm = Math.max(depthOf(p0.x, p0.y, 0), depthOf(p1.x, p1.y, 0)) + p0.w * 0.3;
      items.push({ d: dm, kind: 0, o: ch });
    }
    var sc = T.scene;
    for (k = 0; k < sc.blds.length; k++) { o = sc.blds[k]; if (inView(o.x, o.y, o.z0 + o.h * 0.5, Math.max(o.hw, o.hd) + o.h * 0.6)) items.push({ d: depthOf(o.x, o.y, 0) + Math.min(o.hw, o.hd) * 0.5, kind: 1, o: o }); }
    for (k = 0; k < sc.lamps.length; k++) { o = sc.lamps[k]; if (inView(o.x, o.y, 4, 6)) items.push({ d: depthOf(o.x, o.y, 0) - 0.5, kind: 2, o: o }); }
    for (k = 0; k < sc.trees.length; k++) { o = sc.trees[k]; if (inView(o.x, o.y, 4, 6)) items.push({ d: depthOf(o.x, o.y, 0), kind: 3, o: o }); }
    for (k = 0; k < sc.neons.length; k++) { o = sc.neons[k]; if (inView(o.x, o.y, o.z, 8)) items.push({ d: depthOf(o.x, o.y, 0) - 1.5, kind: 4, o: o }); }
    for (k = 0; k < world.pillars.length; k++) { o = world.pillars[k]; if (inView(o.x, o.y, -4, 8)) items.push({ d: depthOf(o.x, o.y, 0) + 3, kind: 5, o: o }); }
    var cars = view.cars;
    for (k = 0; k < cars.length; k++) { o = cars[k]; if (inView(o.x, o.y, 1, 4)) items.push({ d: depthOf(o.x, o.y, 0) - 8, kind: 6, o: o }); }
    var fx = view.fx;
    for (k = 0; k < fx.smoke.length; k++) { o = fx.smoke[k]; items.push({ d: depthOf(o.x, o.y, 0) - 8.5, kind: 7, o: o }); }
    for (k = 0; k < fx.sparks.length; k++) { o = fx.sparks[k]; items.push({ d: depthOf(o.x, o.y, 0) - 9, kind: 8, o: o }); }
    items.sort(function (a, b) { return b.d - a.d; });
    // 전조등 (밤, 내 차 앞 길바닥) — 길 조각 다음, 차 앞에
    var me = view.me, headDone = false;
    for (k = 0; k < items.length; k++) {
      var it = items[k];
      if (!headDone && env.night && me && it.d < depthOf(me.x, me.y, 0) + 30 && it.kind !== 0) { headlights(me, env); headDone = true; }
      switch (it.kind) {
        case 0: drawChunk(it.o, env); break;
        case 1: drawBuilding(it.o, env); break;
        case 2: drawLamp(it.o, env); break;
        case 3: drawTree(it.o, env); break;
        case 4: drawNeon(it.o, env); break;
        case 5: drawPillar(it.o, env); break;
        case 6: drawCar(it.o, env); break;
        case 7: drawSmoke(it.o, env); break;
        case 8: drawSpark(it.o); break;
      }
    }
    if (!headDone && env.night && me) headlights(me, env);
  }
  function headlights(me, env) {
    var ca = Math.cos(me.a), sa = Math.sin(me.a), x = me.x + ca * 2.2, y = me.y + sa * 2.2;
    var far = 34, fw = 9;
    var a = proj(x, y, 0.05), b = proj(x + ca * far, y + sa * far, 0.05);
    if (!a || !b) return;
    var prev = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
    var g = c.createLinearGradient(a[0], a[1], b[0], b[1]);
    g.addColorStop(0, 'rgba(255,244,210,0.28)'); g.addColorStop(1, 'rgba(255,244,210,0)');
    c.fillStyle = g; c.beginPath();
    if (quad(x - sa * 0.9, y + ca * 0.9, 0.05, x + ca * far - sa * fw, y + sa * far + ca * fw, 0.05, x + ca * far + sa * fw, y + sa * far - ca * fw, 0.05, x + sa * 0.9, y - ca * 0.9, 0.05)) c.fill();
    c.globalCompositeOperation = prev;
  }

  // ───── 화면 효과 (비 · 속도선 · 비네트 · 부스터) ─────
  var rain = null;
  function overlay(env, spd, boost) {
    if (env.rain) {
      if (!rain) { rain = []; var R = G.track.rng(5); for (var i = 0; i < 160; i++) rain.push([R(), R(), 0.6 + R() * 0.8]); }
      c.strokeStyle = 'rgba(190,210,255,0.28)'; c.lineWidth = 1; c.beginPath();
      var t = env.t, sl = 14 + spd * 0.5, tilt = -env.steer * 6;
      for (var r = 0; r < rain.length; r++) {
        var d = rain[r], x = ((d[0] * W + t * 40 * d[2]) % W + W) % W, y = ((d[1] * H + t * 900 * d[2]) % H);
        c.moveTo(x, y); c.lineTo(x + tilt, y + sl * d[2]);
      }
      c.stroke();
    }
    // 속도선 (v0.3): 부스트 중 = 가장자리 속도선 24개 (2px, 불투명 0.35) · 그 밖엔 빠를 때 가는 선
    var FXc = G.CONFIG.fx;
    if (boost > 0.05) {
      var vx0 = cam.cx, vy0 = cam.hy + (cam.cy - cam.hy) * 0.55, Rb = G.track.rng(((env.t * 30) | 0) + 7), MX = Math.max(W, H);
      c.strokeStyle = 'rgba(235,245,255,' + (FXc.lineA * Math.min(1, boost * 1.4)).toFixed(3) + ')'; c.lineWidth = FXc.lineW; c.beginPath();
      for (var jb = 0; jb < FXc.lines; jb++) {
        var angb = (jb + Rb() * 0.8) / FXc.lines * 6.283, rb0 = MX * (0.42 + Rb() * 0.12), rb1 = rb0 + 50 + 110 * Rb();
        c.moveTo(vx0 + Math.cos(angb) * rb0, vy0 + Math.sin(angb) * rb0 * 0.8); c.lineTo(vx0 + Math.cos(angb) * rb1, vy0 + Math.sin(angb) * rb1 * 0.8);
      }
      c.stroke();
    }
    var k = Math.max(0, (spd - 30) / 25);
    if (k > 0.05 && boost <= 0.05) {
      var vx = cam.cx, vy = cam.hy + (cam.cy - cam.hy) * 0.55, n = Math.min(44, (k * 26) | 0), R2 = G.track.rng(((env.t * 30) | 0) + 1);
      c.strokeStyle = boost > 0 ? 'rgba(160,220,255,' + Math.min(0.5, 0.18 + k * 0.15) + ')' : 'rgba(255,255,255,' + Math.min(0.35, k * 0.18) + ')';
      c.lineWidth = boost > 0 ? 2 : 1.3; c.beginPath();
      for (var j = 0; j < n; j++) {
        var ang = R2() * 6.283, r0 = Math.max(W, H) * (0.34 + R2() * 0.2), r1 = r0 + 40 + k * 90 * R2();
        c.moveTo(vx + Math.cos(ang) * r0, vy + Math.sin(ang) * r0 * 0.8); c.lineTo(vx + Math.cos(ang) * r1, vy + Math.sin(ang) * r1 * 0.8);
      }
      c.stroke();
    }
    // 비네트 (가장자리 어둡게, 부스터 = 파랑)
    var vg = c.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, boost > 0 ? (env.big3 ? rgba(G.CONFIG.fx.big3, (0.42 * Math.max(0.5, boost)).toFixed(3)) : 'rgba(20,70,160,' + (0.35 * boost) + ')') : env.night ? 'rgba(0,0,10,0.45)' : 'rgba(0,0,0,0.18)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }

  G.render = {
    init: function (canvas) { cv = canvas; c = cv.getContext('2d', { alpha: false }); G.render.resize(); window.addEventListener('resize', G.render.resize); },
    resize: function () {
      var w = window.innerWidth, h = window.innerHeight;
      DPR = Math.min(window.devicePixelRatio || 1, 2) * renderScale;
      cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      W = w; H = h;
    },
    setScale: function (s) { if (s !== renderScale) { renderScale = s; G.render.resize(); } },
    scale: function () { return renderScale; },
    size: function () { return { w: W, h: H, dpr: DPR }; },
    ctx: function () { return c; },
    begin: function () { c.setTransform(DPR, 0, 0, DPR, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; },
    prepare: prepare, world: function () { return world; },
    setCam: setCam, cam: cam, proj: proj,
    world3d: world3d, overlay: overlay, drawCar: drawCar,
    addSkid: addSkid, clearSkids: clearSkids,
    col: col, rgba: rgba
  };
})();

/* 화면 글자·단추·세계 지도(오리지널 그림)·HUD 조각. 캔버스에 직접. 단추는 그리는 프레임마다 G.S.buttons 에 등록(누름 판정 = 그 상자). */
(function () {
  'use strict';
  var G = window.G;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var INK = '#10151C', CREAM = '#FFF6E5', YEL = '#FFD23F', MINT = '#00E07A';
  var c = null;

  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function text(s, x, y, size, color, align, weight, base) {
    c.font = (weight || 800) + ' ' + size + 'px ' + FONT; c.fillStyle = color || CREAM; c.textAlign = align || 'left'; c.textBaseline = base || 'middle';
    c.fillText(s, x, y);
  }
  function textOut(s, x, y, size, color, align, weight, lw) {
    c.font = (weight || 900) + ' ' + size + 'px ' + FONT; c.textAlign = align || 'left'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = lw || Math.max(3, size * 0.16); c.strokeStyle = 'rgba(8,10,16,0.85)'; c.strokeText(s, x, y);
    c.fillStyle = color || CREAM; c.fillText(s, x, y);
  }
  function width(s, size, weight) { c.font = (weight || 800) + ' ' + size + 'px ' + FONT; return c.measureText(s).width; }
  /** 단추. o = {fill, color, size, hold, disabled, sel, r, sub, icon} */
  function button(id, x, y, w, h, label, o) {
    o = o || {};
    var S = G.S, hov = S.mouse && S.mouse[0] >= x && S.mouse[0] <= x + w && S.mouse[1] >= y && S.mouse[1] <= y + h;
    var held = o.hold && G.input.held(id), press = S.press && S.press.id === id && performance.now() - S.press.t < 120;
    var sc = press || held ? 0.93 : hov && !o.disabled ? 1.03 : 1;
    c.save(); c.translate(x + w / 2, y + h / 2); c.scale(sc, sc); c.translate(-(x + w / 2), -(y + h / 2));
    rr(x, y, w, h, o.r == null ? 12 : o.r);
    c.fillStyle = o.disabled ? 'rgba(60,64,76,0.85)' : held ? (o.holdFill || '#FFE98A') : o.fill || CREAM; c.fill();
    c.lineWidth = o.sel ? 3.5 : 2; c.strokeStyle = o.sel ? YEL : (o.stroke || INK); c.stroke();
    if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = 16; c.stroke(); c.shadowBlur = 0; }
    var col = o.disabled ? '#A0A4B0' : o.color || INK, size = o.size || 16;
    if (o.sub) { text(label, x + w / 2, y + h / 2 - size * 0.38, size, col, 'center', 900); text(o.sub, x + w / 2, y + h / 2 + size * 0.62, Math.max(11, size * 0.62), col, 'center', 700); }
    else text(label, x + w / 2, y + h / 2 + 1, size, col, 'center', 900);
    c.restore();
    var b = { id: id, x: x, y: y, w: w, h: h, hold: !!o.hold, disabled: !!o.disabled, data: o.data };
    S.buttons.push(b);
    return b;
  }
  function panel(x, y, w, h, fill, r) { rr(x, y, w, h, r || 16); c.fillStyle = fill || 'rgba(14,18,30,0.86)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,246,229,0.18)'; c.stroke(); }

  // ───── 세계 지도 (오리지널 단순 그림, 경도·위도 근사 다각형) ─────
  var LANDS = [
    [[-168, 66], [-140, 70], [-110, 72], [-85, 70], [-65, 62], [-55, 52], [-66, 45], [-75, 38], [-81, 31], [-80, 25], [-90, 29], [-97, 26], [-97, 20], [-88, 15], [-83, 9], [-78, 8], [-85, 12], [-95, 16], [-105, 20], [-112, 30], [-118, 34], [-124, 40], [-125, 48], [-135, 57], [-150, 60], [-165, 60]],
    [[-52, 72], [-22, 72], [-20, 68], [-40, 60], [-52, 64]],
    [[-78, 8], [-60, 10], [-50, 0], [-35, -6], [-40, -22], [-48, -28], [-58, -38], [-62, -40], [-72, -40], [-72, -20], [-80, -5], [-80, 2]],
    [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [5, 58], [10, 63], [20, 70], [30, 71], [40, 68], [45, 60], [40, 48], [30, 45], [28, 41], [23, 38], [20, 40], [15, 38], [12, 44], [8, 44], [3, 42], [-5, 36]],
    [[-6, 50], [2, 51], [-2, 56], [-5, 58], [-6, 54]],
    [[-17, 21], [-10, 30], [-5, 36], [10, 37], [20, 32], [32, 31], [35, 28], [43, 12], [51, 11], [40, -3], [40, -15], [35, -25], [30, -33], [20, -35], [15, -28], [12, -15], [13, -5], [9, 4], [-5, 5], [-15, 10]],
    [[28, 41], [40, 48], [45, 60], [40, 68], [60, 70], [80, 72], [110, 72], [140, 72], [170, 68], [178, 64], [160, 58], [155, 50], [140, 52], [135, 45], [130, 42], [129, 36], [127, 34.5], [126, 35], [126, 37.5], [124.5, 39.8], [121, 39], [121, 37], [119, 35], [122, 31], [120, 26], [117, 23], [110, 20], [108, 12], [104, 9], [100, 13], [98, 8], [100, 3], [98, 18], [92, 21], [88, 22], [80, 15], [77, 8], [72, 20], [66, 25], [57, 25], [50, 30], [48, 30], [58, 22], [52, 16], [44, 13], [35, 28], [32, 31], [36, 36]],
    [[130, 31], [132, 34], [136, 35], [140, 36], [141, 40], [141, 45], [145, 44], [142, 40], [141, 37], [140, 35], [135, 33], [131, 33]],
    [[114, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -26], [151, -34], [146, -39], [138, -35], [132, -32], [124, -34], [115, -34], [113, -26]],
    [[95, 5], [105, -6], [114, -8], [118, -8], [110, -2], [104, 1]]
  ];
  var MAP = { lon0: -135, lon1: 160, lat0: 72, lat1: -42 };
  function mapXY(lon, lat, r) { return [r.x + (lon - MAP.lon0) / (MAP.lon1 - MAP.lon0) * r.w, r.y + (MAP.lat0 - lat) / (MAP.lat0 - MAP.lat1) * r.h]; }
  function worldMap(r, t) {
    c.save();
    rr(r.x, r.y, r.w, r.h, 18); c.clip();
    var g = c.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, '#0F2E5C'); g.addColorStop(1, '#0A1E3F');
    c.fillStyle = g; c.fillRect(r.x, r.y, r.w, r.h);
    // 물결 격자
    c.strokeStyle = 'rgba(120,180,255,0.08)'; c.lineWidth = 1;
    for (var lon = -120; lon <= 150; lon += 30) { var a = mapXY(lon, 72, r); c.beginPath(); c.moveTo(a[0], r.y); c.lineTo(a[0], r.y + r.h); c.stroke(); }
    for (var lat = -30; lat <= 60; lat += 30) { var b = mapXY(0, lat, r); c.beginPath(); c.moveTo(r.x, b[1]); c.lineTo(r.x + r.w, b[1]); c.stroke(); }
    // 땅 (둥근 테두리 + 그림자)
    LANDS.forEach(function (L) {
      c.beginPath();
      L.forEach(function (p, i) { var q = mapXY(p[0], p[1], r); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      c.closePath();
      c.save(); c.translate(0, 3); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fill(); c.restore();
      c.fillStyle = '#3E8F63'; c.fill();
      c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#10151C'; c.stroke();
    });
    // 점 무늬 (땅 위 반짝)
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (var i = 0; i < 60; i++) c.fillRect(r.x + ((i * 97) % r.w), r.y + ((i * 53) % r.h), 2, 2);
    c.restore();
    c.lineWidth = 2; c.strokeStyle = INK; rr(r.x, r.y, r.w, r.h, 18); c.stroke();
  }
  /** (v0.4) 핀 밀어내기: 도시 자리(앵커)는 그대로, 핀 머리+이름표 상자끼리 겹치지 않게 벌림 (부산·제주가 서울과 안 겹치게).
   *  상자 = 이름표 폭 × (이름표 + 핀 머리) 높이. 지도 안으로 자르고 30번 반복 → {id: {ax, ay(앵커), x, y(핀 끝), box}} */
  function pinLayout(cities, r) {
    var P = cities.map(function (ct) {
      var q = mapXY(ct.map[0], ct.map[1], r), lw = width(ct.name, 13, 900) + 14;
      return { id: ct.id, ax: q[0], ay: q[1], x: q[0], y: q[1], w: Math.max(lw, 24) + 6, h: 50 };
    });
    function clampP(p) { p.x = Math.max(r.x + p.w / 2 + 2, Math.min(r.x + r.w - p.w / 2 - 2, p.x)); p.y = Math.max(r.y + p.h + 2, Math.min(r.y + r.h - 14, p.y)); }
    P.forEach(clampP);
    for (var it = 0; it < 60; it++) {
      var moved = false;
      for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
        var a = P[i], b = P[j], ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = a.h - Math.abs(a.y - b.y);
        if (ox > 0 && oy > 0) {
          moved = true;
          // 덜 겹친 쪽(가로/세로)으로 반씩 밀기. 같은 자리면 앵커 차이 방향
          if (ox < oy * 1.4) { var sx = (a.x === b.x ? (a.ax <= b.ax ? -1 : 1) : (a.x < b.x ? -1 : 1)); a.x += sx * ox / 2; b.x -= sx * ox / 2; }
          else { var sy = (a.y === b.y ? (a.ay <= b.ay ? -1 : 1) : (a.y < b.y ? -1 : 1)); a.y += sy * oy / 2; b.y -= sy * oy / 2; }
          clampP(a); clampP(b);
        }
      }
      if (!moved) break;
    }
    var out = {}; P.forEach(function (p) { out[p.id] = { ax: p.ax, ay: p.ay, x: p.x, y: p.y, box: { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h } }; });
    return out;
  }
  /** 도시 핀. sel = 고른 도시, daily = 오늘의 도시. pos = pinLayout 자리 (없으면 도시 자리 그대로).
   *  밀려난 핀은 도시 자리에 작은 점 + 가는 선. stamp = 여권 도장 있음 · stampK = 도장 쾅 연출 (0~1, 0.4초) */
  function pin(city, r, t, sel, daily, pos, stamp, stampK) {
    var q = mapXY(city.map[0], city.map[1], r), x = pos ? pos.x : q[0], y = pos ? pos.y : q[1];
    var col = city.weather === 'night' ? '#8C7BFF' : city.weather === 'rain' ? '#27D3FF' : city.weather === 'dusk' ? '#FF8A5C' : city.weather === 'morning' ? '#6BE3FF' : city.weather === 'desert' ? '#FFD27A' : '#FFB020';
    var bob = sel ? Math.sin(t * 4) * 3 : 0;
    if (pos && Math.hypot(pos.x - q[0], pos.y - q[1]) > 3) {   // 밀려난 핀: 진짜 자리 점 + 선
      c.strokeStyle = 'rgba(255,246,229,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(x, y + bob); c.stroke();
      c.fillStyle = col; c.beginPath(); c.arc(q[0], q[1], 3.5, 0, 6.283); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke();
    }
    if (sel) { c.strokeStyle = 'rgba(255,210,63,' + (0.5 + 0.3 * Math.sin(t * 5)) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 14 + 4 * Math.sin(t * 3), 0, 6.283); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x, y + 2, 7, 3, 0, 0, 6.283); c.fill();
    c.beginPath(); c.moveTo(x, y + bob); c.lineTo(x - 9, y - 16 + bob); c.arc(x, y - 18 + bob, 9.5, Math.PI * 0.82, Math.PI * 0.18, false); c.closePath();
    c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    c.fillStyle = CREAM; c.beginPath(); c.arc(x, y - 18 + bob, 4, 0, 6.283); c.fill();
    var lw = width(city.name, 13, 900) + 14, lx = x - lw / 2, ly = y - 46 + bob;
    rr(lx, ly, lw, 20, 8); c.fillStyle = sel ? YEL : CREAM; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    text(city.name, x, ly + 10.5, 13, INK, 'center', 900);
    if (stamp) stampMark(x + lw / 2 - 1, ly + 1, 8, stampK);
    if (daily) { textOut('☀ 오늘', x, y + 9, 11, YEL, 'center', 900, 3); }
    return { x: x, y: y - 20, r: 26 };
  }
  /** (v0.4) 여권 도장 (빨간 동그라미 + ✓). k = 쾅 연출 진행 0~1 (없으면 다 찍힘): 크게(2.4배)·투명 → 제자리 0.4초, 끝에 살짝 눌림 */
  function stampMark(x, y, rad, k) {
    var sc = 1, a = 1;
    if (k != null && k < 1) { if (k < 0) return; var e = k < 0.75 ? k / 0.75 : 1; sc = 2.4 - 1.4 * e * e + (k >= 0.75 ? -0.12 * Math.sin((k - 0.75) / 0.25 * Math.PI) : 0); a = Math.min(1, 0.25 + e); }
    c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-0.25); c.scale(sc, sc);
    c.fillStyle = 'rgba(214,40,52,0.92)'; c.beginPath(); c.arc(0, 0, rad, 0, 6.283); c.fill();
    c.lineWidth = 1.6; c.strokeStyle = '#FFF6E5'; c.beginPath(); c.arc(0, 0, rad - 2.2, 0, 6.283); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(-rad * 0.42, 0); c.lineTo(-rad * 0.08, rad * 0.34); c.lineTo(rad * 0.45, -rad * 0.36); c.stroke();
    c.restore();
  }
  function medalCol(m) { return m === 'gold' ? '#FFD23F' : m === 'silver' ? '#D6DCE8' : m === 'bronze' ? '#E09A5A' : '#6A7080'; }
  function medalIcon(m) { return m === 'gold' ? '🥇' : m === 'silver' ? '🥈' : m === 'bronze' ? '🥉' : ''; }

  // ───── HUD 조각 ─────
  function speedo(x, y, r, kmh, top, boost) {
    c.lineCap = 'round';
    c.lineWidth = r * 0.16; c.strokeStyle = 'rgba(10,12,20,0.55)';
    c.beginPath(); c.arc(x, y, r, Math.PI * 0.8, Math.PI * 2.2); c.stroke();
    var f = Math.min(1, kmh / top);
    c.strokeStyle = boost ? '#5FD0FF' : f > 0.85 ? '#FF6A3D' : MINT;
    c.beginPath(); c.arc(x, y, r, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * f)); c.stroke();
    c.lineCap = 'butt';
    textOut(String(Math.round(kmh)), x, y - r * 0.05, r * 0.62, CREAM, 'center', 900);
    text('km/h', x, y + r * 0.42, Math.max(10, r * 0.2), 'rgba(255,246,229,0.75)', 'center', 800);
  }
  /** 드리프트 게이지 한 줄 (0~100) + 저장된 부스터 칸 (최대 max 개). 가득 차면 칸이 반짝 */
  function gauge(x, y, w, h, v, stock, max, t, label, pulse) {
    var slot = h + 12, gap = 6, bw = w - (slot + gap) * max;
    rr(x, y, bw, h, h / 2); c.fillStyle = 'rgba(10,12,20,0.6)'; c.fill();
    var f = Math.max(0, Math.min(1, v / 100));
    if (f > 0) { c.save(); rr(x, y, bw, h, h / 2); c.clip(); var g = c.createLinearGradient(x, 0, x + bw, 0); g.addColorStop(0, '#FF7A2E'); g.addColorStop(1, '#FFD23F'); c.fillStyle = g; c.fillRect(x, y, bw * f, h); c.restore(); }
    rr(x, y, bw, h, h / 2); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    for (var i = 0; i < max; i++) {
      var sx = x + bw + gap + i * (slot + gap), sy = y + h / 2 - slot / 2, on = i < stock;
      rr(sx, sy, slot, slot, 8); c.fillStyle = on ? (pulse > 0 && i === stock - 1 ? '#FFFFFF' : '#3DB8FF') : 'rgba(10,12,20,0.6)'; c.fill();
      c.lineWidth = 2; c.strokeStyle = on ? '#CFF0FF' : INK; c.stroke();
      if (on) textOut('»', sx + slot / 2, sy + slot / 2 + 1, slot * 0.7, '#FFFFFF', 'center', 900, 3);
    }
    if (label) textOut(label, x + w / 2, y - 12, 13, stock > 0 ? '#8FDcFF' : 'rgba(255,246,229,0.75)', 'center', 900, 3);
  }
  function minimap(T, x, y, size, cars, me) {
    var b = T.box, sc = size / Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.86, ox = x + size / 2 - (b.cx) * sc, oy = y + size / 2 - (b.cy) * sc;
    rr(x, y, size, size, 12); c.fillStyle = 'rgba(8,10,18,0.55)'; c.fill();
    c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(255,246,229,0.25)';
    c.beginPath(); T.pts.forEach(function (p, i) { if (i % 3) return; var px = ox + p.x * sc, py = oy + p.y * sc; if (i) c.lineTo(px, py); else c.moveTo(px, py); }); c.closePath(); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,246,229,0.8)'; c.stroke();
    var p0 = T.pts[0]; c.fillStyle = '#FFFFFF'; c.fillRect(ox + p0.x * sc - 3, oy + p0.y * sc - 3, 6, 6);
    cars.forEach(function (o) { c.fillStyle = o.ghost ? 'rgba(200,220,255,0.6)' : o.paint; c.beginPath(); c.arc(ox + o.x * sc, oy + o.y * sc, 3.5, 0, 6.283); c.fill(); });
    if (me) { c.fillStyle = YEL; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(ox + me.x * sc, oy + me.y * sc, 5, 0, 6.283); c.fill(); c.stroke(); }
  }

  G.ui = {
    init: function (ctx) { c = ctx; },
    rr: rr, text: text, textOut: textOut, width: width, button: button, panel: panel,
    worldMap: worldMap, pin: pin, pinLayout: pinLayout, stampMark: stampMark, mapXY: mapXY, medalCol: medalCol, medalIcon: medalIcon,
    speedo: speedo, gauge: gauge, minimap: minimap,
    FONT: FONT, INK: INK, CREAM: CREAM, YEL: YEL, MINT: MINT
  };
})();

/* 11번 그리기 — 「운동회 리소 포스터」: 남색 잉크 외곽선·글자, 형광 주황 트랙, 청록, 회백 종이, 핑크 응원석, 망점 그림자, 1px 판 어긋남.
 * 버기: 주인 벡터(assets/buggi.svg, 몸·얼굴·더듬이·스카프)를 그대로 굽고, 팔다리는 가는 같은 굵기 선(몸 너비의 6.6%)으로 각도만 움직임.
 *   몸은 늘이거나 찌그러뜨리거나 뒤집지 않는다 — 넘어짐은 위치·회전만, 찌그러짐은 매트·먼지 같은 주변에만. 번호표·수영모 같은 몸 소품 없음(빗자루는 손에 든 소품).
 * 라이벌: 노란 버기·버카(주인 승인, 원본 그림 색) · 도토리·솜솜(오리지널). */
(function () {
  'use strict';
  var G = window.G, CF = G.CONFIG, P = CF.pal, INK = P.ink;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  var IMG = {}, LOOKS = { green: 'assets/buggi.svg', yellow: 'assets/buggi-yellow.svg', bukka: 'assets/bukka.svg' };
  var LIMB = { green: '#00e07a', yellow: '#e6ec5c', bukka: '#e6ec5c' };
  Object.keys(LOOKS).forEach(function (k) { var im = new Image(); im.onload = function () { im.ok = true; }; im.src = LOOKS[k]; IMG[k] = im; });

  var R = {};
  R.FONT = FONT;
  R.rrPath = function (g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  /** 리소 판 어긋남: 색 판은 (+1,+1) 어긋나게, 잉크 외곽선은 제자리 */
  R.riso = function (g, path, fill, lw) {
    g.save(); g.translate(1, 1); g.beginPath(); path(); g.fillStyle = fill; g.fill(); g.restore();
    g.beginPath(); path(); g.strokeStyle = INK; g.lineWidth = lw || 2; g.lineJoin = 'round'; g.stroke();
  };
  var dotPat = null;
  R.halftone = function (g, x, y, w, h, a) {
    if (!dotPat && typeof document !== 'undefined') {
      var c = document.createElement('canvas'); c.width = c.height = 6; var q = c.getContext('2d'); q.fillStyle = INK; q.beginPath(); q.arc(1.5, 1.5, 1.1, 0, Math.PI * 2); q.fill(); q.beginPath(); q.arc(4.5, 4.5, 1.1, 0, Math.PI * 2); q.fill();
      dotPat = g.createPattern(c, 'repeat');
    }
    if (!dotPat) return;
    g.save(); g.globalAlpha = a == null ? 0.25 : a; g.fillStyle = dotPat; g.fillRect(x, y, w, h); g.restore();
  };
  R.label = function (g, s, x, y, size, align, alpha, color, bold) {
    g.save(); g.globalAlpha = alpha == null ? 1 : Math.max(0, Math.min(1, alpha));
    g.font = '900 ' + size + 'px ' + FONT; g.textAlign = align || 'center'; g.textBaseline = 'middle';
    if (bold) { g.lineWidth = 4; g.strokeStyle = P.paper; g.lineJoin = 'round'; g.strokeText(s, x, y); }
    g.fillStyle = color || INK; g.fillText(s, x, y); g.restore();
  };
  /** 핑크 응원석 (망점 + 작은 머리들) */
  R.stands = function (g, y, h) {
    R.riso(g, function () { g.rect(-4, y, 368, h); }, P.pink);
    R.halftone(g, 0, y + h * 0.55, 360, h * 0.45, 0.22);
    for (var i = 0; i < 24; i++) { var hx = 8 + i * 15 + (i % 2) * 4, hy = y + 16 + (i % 3) * 14; g.beginPath(); g.arc(hx, hy, 5, 0, Math.PI * 2); g.fillStyle = i % 4 === 0 ? P.teal : i % 4 === 2 ? P.paper : P.white; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); }
    g.fillStyle = INK; g.fillRect(0, y + h - 3, 360, 3);
  };
  /** 운동회 깃발 줄 (삼각 깃발, 주황·청록·핑크 번갈아 — 버기 초록·노랑은 안 씀) */
  R.pennants = function (g, y, T) {
    g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(180, y + 18, 360, y); g.stroke();
    var cols = [P.orange, P.teal, P.pink, P.paper];
    for (var i = 0; i < 12; i++) {
      var x = 10 + i * 30, t = x / 360, yy = y + 18 * 2 * t * (1 - t) * 2 * 0.5 + 0, sw = Math.sin(T * 2 + i) * 1.5;
      R.riso(g, function () { g.moveTo(x, yy); g.lineTo(x + 18, yy); g.lineTo(x + 9 + sw, yy + 20); g.closePath(); }, cols[i % 4], 1.2);
    }
  };
  R.dust = function (g, x, y, k, T) {
    if (k <= 0.05) return;
    for (var i = 0; i < 4; i++) { var ph = (T * 3 + i * 0.25) % 1, r = 3 + ph * 6 * k; g.globalAlpha = (1 - ph) * 0.45 * k; g.beginPath(); g.ellipse(x - ph * 26, y - 3 - ph * 6, r * 1.4, r * 0.8, 0, 0, Math.PI * 2); g.fillStyle = P.paper; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); }
    g.globalAlpha = 1;
  };
  R.stars3 = function (g, x, y, t) {
    for (var i = 0; i < 3; i++) {
      var a = t * 4 + i * Math.PI * 2 / 3, sx = x + Math.cos(a) * 18, sy = y + Math.sin(a) * 5;
      g.save(); g.translate(sx, sy); g.rotate(t * 3); g.beginPath();
      for (var k = 0; k < 10; k++) { var rr = k % 2 ? 2.6 : 6, aa = k * Math.PI / 5; g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
      g.closePath(); g.fillStyle = P.gold; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); g.restore();
    }
  };

  /* ───── 자세 (팔다리 각도만). 각 0 = 아래, +π/2 = 오른쪽. 팔: a, 다리: 허벅지 l + 무릎 k ───── */
  R.POSE = {
    stand: function (t) { var w = Math.sin((t || 0) * 3) * 0.15; return { aL: -0.9, aR: 2.3 + w, lL: -0.12, kL: -0.9, lR: 0.08, kR: 0 }; },
    run: function (ph) { var s = Math.sin(ph), c = Math.cos(ph); return { aL: -0.6 - s * 0.9, aR: 0.6 + s * 0.9, lL: 0.7 * s, kL: 0.7 * s - 0.9 * Math.max(0, -c), lR: -0.7 * s, kR: -0.7 * s - 0.9 * Math.max(0, c) }; },
    crouch: { aL: -0.3, aR: 0.3, lL: -0.9, kL: 0.4, lR: 0.9, kR: -0.4 },
    air: { aL: -2.5, aR: 2.5, lL: -0.5, kL: 0.5, lR: 0.5, kR: -0.5 },
    arch: { aL: -2.9, aR: 2.9, lL: 0.6, kL: 1.6, lR: 0.7, kR: 1.8 },
    sit: { aL: -1.4, aR: 1.4, lL: -1.3, kL: -1.0, lR: 1.3, kR: 1.0 },
    push: { aL: -0.2, aR: 0.2, lL: -0.6, kL: 0.2, lR: 0.5, kR: -0.3 },
    cheer: function (t) { var w = Math.sin(t * 6) * 0.2; return { aL: -2.6 + w, aR: 2.6 - w, lL: -0.15, kL: -0.15, lR: 0.15, kR: 0.15 }; },
    sweep: function (ph) { var s = Math.sin(ph); return { aL: -2.0 + s * 0.3, aR: -1.6 + s * 0.3, lL: -0.4, kL: -0.2, lR: 0.4, kR: 0.2 }; }
  };
  function limb(g, x, y, a, len) { var ex = x + Math.sin(a) * len, ey = y + Math.cos(a) * len; g.lineTo(ex, ey); return [ex, ey]; }
  /** 버기 (look: green | yellow | bukka). (x,y) = 그림 가운데, h = 그림 높이, rot = 회전(라디안) */
  R.buggi = function (g, look, x, y, h, rot, pose, alpha) {
    var im = IMG[look] || IMG.green, w = h * 552 / 656, lw = Math.max(1.6, w * 0.064);
    pose = typeof pose === 'function' ? pose(0) : (pose || R.POSE.stand(0));
    g.save(); if (alpha != null && alpha < 1) g.globalAlpha *= alpha;
    g.translate(x, y); if (rot) g.rotate(rot);
    var ox = -w / 2, oy = -h / 2;
    g.strokeStyle = LIMB[look] || LIMB.green; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
    // 팔 (몸 양옆 0.06 / 0.94, 높이 0.62) — 팔꿈치 살짝
    var al = w * 0.34, sL = [ox + w * 0.07, oy + h * 0.63], sR = [ox + w * 0.93, oy + h * 0.63];
    g.beginPath(); g.moveTo(sL[0], sL[1]); var m = limb(g, sL[0], sL[1], pose.aL, al * 0.55); limb(g, m[0], m[1], pose.aL - 0.35, al * 0.45); g.stroke();
    g.beginPath(); g.moveTo(sR[0], sR[1]); m = limb(g, sR[0], sR[1], pose.aR, al * 0.55); limb(g, m[0], m[1], pose.aR + 0.35, al * 0.45); g.stroke();
    // 다리 (몸 아래 0.37 / 0.65) — 허벅지 + 정강이
    var ll = w * 0.2, hL = [ox + w * 0.38, oy + h * 0.9], hR = [ox + w * 0.64, oy + h * 0.9];
    g.beginPath(); g.moveTo(hL[0], hL[1]); m = limb(g, hL[0], hL[1], pose.lL, ll); limb(g, m[0], m[1], pose.kL, ll * 0.95); g.stroke();
    g.beginPath(); g.moveTo(hR[0], hR[1]); m = limb(g, hR[0], hR[1], pose.lR, ll); limb(g, m[0], m[1], pose.kR, ll * 0.95); g.stroke();
    if (im && im.ok) g.drawImage(im, ox, oy, w, h);
    else { g.fillStyle = LIMB[look] || LIMB.green; g.beginPath(); g.arc(0, oy + h * 0.33, w * 0.3, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(0, oy + h * 0.68, w * 0.45, h * 0.3, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  };
  /** 라이벌 (노란 버기·버카 = 버기 그림 판, 도토리·솜솜 = 오리지널) */
  R.char = function (g, look, x, y, h, rot, pose, alpha) {
    if (look === 'green' || look === 'yellow' || look === 'bukka') return R.buggi(g, look, x, y, h, rot, pose, alpha);
    pose = typeof pose === 'function' ? pose(0) : (pose || R.POSE.stand(0));
    var w = h * 0.8, lw = Math.max(1.4, w * 0.06);
    g.save(); if (alpha != null && alpha < 1) g.globalAlpha *= alpha; g.translate(x, y); if (rot) g.rotate(rot);
    g.strokeStyle = INK; g.lineWidth = lw; g.lineCap = 'round';
    var m;
    g.beginPath(); g.moveTo(-w * 0.36, h * 0.05); m = limb(g, -w * 0.36, h * 0.05, pose.aL, w * 0.32); g.stroke();
    g.beginPath(); g.moveTo(w * 0.36, h * 0.05); m = limb(g, w * 0.36, h * 0.05, pose.aR, w * 0.32); g.stroke();
    g.beginPath(); g.moveTo(-w * 0.14, h * 0.3); m = limb(g, -w * 0.14, h * 0.3, pose.lL, w * 0.2); limb(g, m[0], m[1], pose.kL, w * 0.18); g.stroke();
    g.beginPath(); g.moveTo(w * 0.14, h * 0.3); m = limb(g, w * 0.14, h * 0.3, pose.lR, w * 0.2); limb(g, m[0], m[1], pose.kR, w * 0.18); g.stroke();
    if (look === 'acorn') {   // 도토리: 동색 둥근 몸 + 남색 모자
      R.riso(g, function () { g.ellipse(0, h * 0.05, w * 0.42, h * 0.36, 0, 0, Math.PI * 2); }, P.bronze, 1.6);
      R.riso(g, function () { g.ellipse(0, -h * 0.24, w * 0.46, h * 0.16, 0, Math.PI, 0); g.closePath(); }, INK, 1.6);
      g.fillStyle = INK; g.fillRect(-1.5, -h * 0.46, 3, h * 0.08);
    } else {   // 솜솜: 흰 구름 몸 + 분홍 볼
      R.riso(g, function () { for (var i = 0; i < 6; i++) { var a = i / 6 * Math.PI * 2; g.moveTo(Math.cos(a) * w * 0.26 + w * 0.2, Math.sin(a) * h * 0.22); g.arc(Math.cos(a) * w * 0.26, Math.sin(a) * h * 0.22, w * 0.2, 0, Math.PI * 2); } g.moveTo(w * 0.34, 0); g.arc(0, 0, w * 0.34, 0, Math.PI * 2); }, P.white, 1.4);
      g.fillStyle = P.pink; g.beginPath(); g.arc(-w * 0.2, h * 0.05, w * 0.07, 0, Math.PI * 2); g.arc(w * 0.2, h * 0.05, w * 0.07, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = INK; g.beginPath(); g.arc(-w * 0.12, -h * 0.04, w * 0.045, 0, Math.PI * 2); g.arc(w * 0.12, -h * 0.04, w * 0.045, 0, Math.PI * 2); g.fill();
    g.lineWidth = 1.4; g.beginPath(); g.arc(0, h * 0.02, w * 0.08, 0.2, Math.PI - 0.2); g.stroke();
    g.restore();
  };
  R.stone = function (g, x, y, r, col, rot) {
    g.save(); g.translate(x, y);
    g.beginPath(); g.arc(1.5, 2, r, 0, Math.PI * 2); g.fillStyle = 'rgba(31,42,107,0.25)'; g.fill();
    R.riso(g, function () { g.arc(0, 0, r, 0, Math.PI * 2); }, P.silver, 1.5);
    g.rotate(rot || 0); g.beginPath(); g.arc(0, 0, r * 0.62, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = INK; g.fillRect(-r * 0.5, -1.5, r, 3);
    g.restore();
  };
  R.broom = function (g, x, y, sw) {
    g.save(); g.translate(x, y); g.rotate(-0.5 + Math.sin(Date.now() / 60) * 0.25 * sw);
    g.strokeStyle = P.bronze; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(18, 22); g.stroke();
    R.riso(g, function () { g.ellipse(0, -2, 9, 4, -0.6, 0, Math.PI * 2); }, P.teal, 1.2);
    g.restore();
  };
  /** 큰 누름 판 (조작 영역) */
  R.bigPad = function (g, x, y, w, h, label, pressed, col) {
    var d = pressed ? 3 : 0;
    g.fillStyle = INK; g.beginPath(); R.rrPath(g, x + 3, y + 4, w, h, 16); g.fill();
    R.riso(g, function () { R.rrPath(g, x + d, y + d, w, h, 16); }, col || P.orange, 2.5);
    R.halftone(g, x + d + 8, y + d + h - 18, w - 16, 10, 0.18);
    R.label(g, label, x + d + w / 2, y + d + h / 2, w > 200 ? 20 : 17, 'center', 1, INK);
  };
  /** 박자 링: ring 1 → 0 (0 = 박자) */
  R.beatRing = function (g, cx, cy, ring, perfect) {
    g.save();
    g.beginPath(); g.arc(cx, cy, 24, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.arc(cx, cy, 24 + 34 * ring, 0, Math.PI * 2); g.strokeStyle = perfect ? P.gold : P.teal; g.lineWidth = 5; g.globalAlpha = 0.5 + 0.5 * (1 - ring); g.stroke();
    if (perfect) { g.globalAlpha = 0.5; g.beginPath(); g.arc(cx, cy, 24, 0, Math.PI * 2); g.fillStyle = P.gold; g.fill(); }
    g.restore();
  };
  R.powerBar = function (g, x, y, w, h, v) {
    R.riso(g, function () { R.rrPath(g, x, y, w, h, 8); }, P.paper2);
    g.fillStyle = P.orange; g.fillRect(x + 4, y + 4, (w - 8) * Math.max(0, Math.min(1, v)), h - 8);
    R.label(g, '세기 ' + Math.round(v * 100) + '%', x + w / 2, y + h / 2, 13, 'center');
  };
  /** 단추 (눌림 판정 상자는 S.buttons 에) */
  R.btn = function (g, S, id, x, y, w, h, label, col, opt) {
    opt = opt || {};
    S.buttons.push({ id: id, x: x, y: y, w: w, h: h });
    var pr = S.pressBtn === id && S.time - S.pressAt < 0.12, s = pr ? 0.94 : 1;
    g.save(); g.translate(x + w / 2, y + h / 2); g.scale(s, s); g.translate(-(x + w / 2), -(y + h / 2));
    if (opt.dim) g.globalAlpha = 0.5;
    g.fillStyle = INK; g.beginPath(); R.rrPath(g, x + 2, y + 3, w, h, 12); g.fill();
    R.riso(g, function () { R.rrPath(g, x, y, w, h, 12); }, col || P.paper, 2);
    R.label(g, label, x + w / 2, y + h / 2 + 1, opt.size || (h >= 56 ? 18 : 15), 'center', 1, opt.color || INK);
    g.restore();
  };
  R.medal = function (g, x, y, r, m, t) {
    var col = m === 'gold' ? P.gold : m === 'silver' ? P.silver : m === 'bronze' ? P.bronze : P.paper2;
    g.save(); g.translate(x, y);
    g.fillStyle = P.teal; g.beginPath(); g.moveTo(-r * 0.5, -r * 2.2); g.lineTo(-r * 0.1, -r * 0.8); g.lineTo(r * 0.1, -r * 0.8); g.lineTo(r * 0.5, -r * 2.2); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    R.riso(g, function () { g.arc(0, 0, r, 0, Math.PI * 2); }, col, 2);
    g.beginPath(); g.arc(0, 0, r * 0.7, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
    R.label(g, m === 'gold' ? '금' : m === 'silver' ? '은' : m === 'bronze' ? '동' : '–', 0, 1, r * 0.8, 'center');
    g.restore();
  };

  /* ───────── 화면 ───────── */
  function hud(g, S) {
    R.riso(g, function () { g.rect(-4, -4, 368, CF.hud + 4); }, P.paper);
    g.fillStyle = INK; g.fillRect(0, CF.hud - 3, 360, 3);
    var playing = S.screen === 'event' && S.st && S.st.started && !S.st.done;
    if (!playing) { var hb = G.home.draw(g, 8, 6, '', 44); S.buttons.push({ id: 'home', x: hb.x, y: hb.y, w: hb.w, h: hb.h }); }
    else R.btn(g, S, 'pause', 8, 6, 44, 44, 'Ⅱ', P.paper, { size: 18 });
    R.btn(g, S, 'mute', 308, 6, 44, 44, G.sound.isMuted() ? '🔇' : '🔊', P.paper, { size: 18 });
    var t1 = '', t2 = '';
    if (S.screen === 'event' && S.st) {
      var E = G.EV[S.evId];
      t1 = CF.emoji[S.evId] + ' ' + E.name + (S.meet.practice ? ' · 연습' : ' · ' + (S.meet.idx + 1) + '/3');
      t2 = E.hud(S.st);
    } else if (S.screen === 'result') { t1 = CF.emoji[S.evId] + ' ' + G.EV[S.evId].name + ' 결과'; t2 = S.meet.practice ? '연습' : S.meet.official ? '오늘의 기록 도전 · 공식' : '대회 · 연습 판'; }
    else if (S.screen === 'podium') { t1 = '🏆 버기 컵 시상식'; t2 = S.meet.date; }
    else { t1 = '버기 스포츠 대회'; t2 = '버기 컵 · ' + CF.version; }
    R.label(g, t1, 180, 20, 15, 'center');
    R.label(g, t2, 180, 40, 12, 'center', 0.8);
  }
  function bg(g) { g.fillStyle = P.paper; g.fillRect(0, 0, 360, 640); R.halftone(g, 0, 600, 360, 40, 0.08); }

  function drawEvent(g, S) {
    var E = G.EV[S.evId], st = S.st;
    g.save();
    g.beginPath(); g.rect(0, CF.hud, 360, CF.ctrlY - CF.hud); g.clip();
    var z = S.slowZoom || 1;
    if (z !== 1) { var fx = S.slowFocus ? S.slowFocus[0] : 180, fy = S.slowFocus ? S.slowFocus[1] : 300; g.translate(fx, fy); g.scale(z, z); g.translate(-fx, -fy); }
    E.draw(g, st, R, S);
    if (S.photo && S.time - S.photo < CF.feel.photoSec) {   // 결승선 사진 판정 0.3초
      g.strokeStyle = INK; g.lineWidth = 3; var m = 18;
      [[m, 80], [342 - m, 80], [m, 490], [342 - m, 490]].forEach(function (c, i) { g.beginPath(); var sx = i % 2 ? -1 : 1, sy = i < 2 ? 1 : -1; g.moveTo(c[0] + (i % 2 ? 18 : 0), c[1] + sy * 18); g.lineTo(c[0] + (i % 2 ? 18 : 0), c[1]); g.lineTo(c[0] + (i % 2 ? 0 : 18) + sx * 0, c[1]); g.stroke(); });
      R.label(g, '📷 사진 판정', 180, 100, 16, 'center', 1, INK, true);
    }
    g.restore();
    // 조작 영역
    g.fillStyle = P.paper2; g.fillRect(0, CF.ctrlY, 360, 640 - CF.ctrlY); g.fillStyle = INK; g.fillRect(0, CF.ctrlY, 360, 3);
    E.drawCtrl(g, st, R, S);
    if (S.slowUntil && S.time < S.slowUntil) R.label(g, '슬로 · 탭하면 건너뛰기', 180, CF.hud + 16, 11, 'center', 0.7);
    if (S.meet && !S.meet.practice && S.meet.mod && st && !st.started) {
      var mt = '오늘의 조건 ' + S.meet.mod.icon + ' ' + S.meet.mod.name + ' — ' + S.meet.mod.desc;
      g.fillStyle = P.paper; g.fillRect(14, CF.hud + 6, 332, 22); g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(14, CF.hud + 6, 332, 22);
      R.label(g, mt, 180, CF.hud + 17, 11, 'center');
    }
    if (S.relayNote && S.time - S.relayNote.t < 2.5) R.label(g, S.relayNote.text, 180, CF.hud + 34, 13, 'center', 1, P.teal, true);
  }

  function drawResult(g, S) {
    var I = S.resultInfo, E = G.EV[S.evId], k = Math.min(1, (S.time - I.t0) / 0.35);
    // 메달
    R.medal(g, 180, 150 - (1 - k) * 30, 34, I.medal, S.time);
    // 기록 숫자 (기록 갱신: 1 → 1.25 → 1, 220ms)
    var pe = (S.time - I.t0 - 0.3) * 1000, sc = I.isBest && pe > 0 && pe < CF.feel.popMs ? 1 + 0.25 * Math.sin(pe / CF.feel.popMs * Math.PI) : 1;
    g.save(); g.translate(180, 226); g.scale(sc, sc); R.label(g, I.text, 0, 0, 40, 'center', 1, INK, true); g.restore();
    if (I.isBest) R.label(g, '🎉 내 최고 기록!', 180, 262, 16, 'center', 1, P.orange);
    else if (I.best != null) R.label(g, '내 최고 ' + E.fmt(I.best), 180, 262, 14, 'center', 0.8);
    // 다음 메달까지 (크게)
    if (I.gap && I.gap.next) {
      R.riso(g, function () { R.rrPath(g, 30, 284, 300, 56, 14); }, P.orange);
      R.label(g, I.gap.text, 180, 313, 24, 'center', 1, INK);
    } else {
      R.riso(g, function () { R.rrPath(g, 30, 284, 300, 56, 14); }, P.gold);
      R.label(g, '금메달! 🥇', 180, 313, 24, 'center', 1, INK);
    }
    if (I.react != null) R.label(g, '출발 반응 ' + Math.round(I.react * 1000) + 'ms' + (I.react <= CF.sp.react.gold ? ' ✨' : ''), 180, 356, 13, 'center', 1, I.react <= CF.sp.react.gold ? P.bronze : INK);
    if (S.evId === 'sp' && I.mode === 'hold') R.label(g, '꾹 누르기 리듬 모드', 180, 374, 11, 'center', 0.7);
    // 라이벌과 종목 순위
    if (!S.meet.practice) {
      var rows = [{ n: '버기', v: I.score, me: true }].concat(S.meet.rivals.map(function (r) { return { n: r.name, v: r.rec[S.evId] }; }));
      rows.sort(function (a, b) { return G.MEET.better(S.evId, a.v, b.v) ? -1 : G.MEET.better(S.evId, b.v, a.v) ? 1 : (a.me ? -1 : 1); });
      rows.forEach(function (r, i) {
        var y = 396 + i * 20;
        if (r.me) { g.fillStyle = 'rgba(20,184,196,0.3)'; g.fillRect(60, y - 9, 240, 18); }
        R.label(g, (i + 1) + '위', 80, y, 13, 'left'); R.label(g, r.n, 118, y, 13, 'left'); R.label(g, E.fmt(r.v), 290, y, 13, 'right');
      });
    } else R.label(g, '연습은 기록만 남아요 (고스트 = 내 최고)', 180, 410, 13, 'center', 0.7);
    // 단추: 다시(1탭 1초 안 재시작) · 다음
    var last = S.meet.practice || S.meet.idx >= S.meet.order.length - 1;
    R.btn(g, S, 'again', 20, 528, 156, 64, '↺ 다시', P.teal);
    R.btn(g, S, 'next', 184, 528, 156, 64, S.meet.practice ? '종목 메뉴' : last ? '시상식 ▶' : '다음 종목 ▶', P.orange);
  }

  function drawPodium(g, S) {
    var rows = S.standings, t = S.time - S.podiumT0;
    R.stands(g, 60, 110);
    // 종이 3단 (2위 · 1위 · 3위)
    var tiers = [[1, 60, 330, 80, 90], [0, 140, 300, 80, 120], [2, 220, 350, 80, 70]];
    tiers.forEach(function (tr) {
      var r = rows[tr[0]], x = tr[1], y = tr[2];
      R.riso(g, function () { g.rect(x, y, tr[3], tr[4]); }, tr[0] === 0 ? P.gold : tr[0] === 1 ? P.silver : P.bronze);
      R.halftone(g, x + 4, y + tr[4] - 20, tr[3] - 8, 16, 0.2);
      R.label(g, String(tr[0] + 1), x + tr[3] / 2, y + 26, 28, 'center');
      if (!r) return;
      R.char(g, r.look, x + tr[3] / 2, y - 32, 56, 0, r.id === 'me' ? R.POSE.cheer(S.time) : R.POSE.stand(S.time), 1);
      R.label(g, r.name, x + tr[3] / 2, y + 54, 12, 'center');
      // 메달이 떨어져 한 번 통통
      var d = t - 0.4 - tr[0] * 0.25;
      if (d > 0) {
        var yy = d < 0.35 ? -60 + (d / 0.35) * (d / 0.35) * 60 : d < 0.6 ? -Math.sin((d - 0.35) / 0.25 * Math.PI) * 10 : 0;
        R.medal(g, x + tr[3] - 13, y - 11 + yy, 9, tr[0] === 0 ? 'gold' : tr[0] === 1 ? 'silver' : 'bronze', S.time);   // 메달은 단 위에 떨어짐 (몸에 거는 소품 아님)
      }
    });
    g.fillStyle = INK; g.fillRect(40, 420, 280, 3);
    rows.forEach(function (r, i) {
      var y = 440 + i * 17, ms = CF.order.map(function (id) { return G.daily.medalEmoji(r.medals[id]) || '·'; }).join('');
      if (r.id === 'me') { g.fillStyle = 'rgba(20,184,196,0.3)'; g.fillRect(40, y - 8, 280, 16); }
      R.label(g, r.place + '위 ' + r.name, 52, y, 12, 'left'); R.label(g, ms, 230, y, 12, 'center'); R.label(g, r.pts + '점', 310, y, 12, 'right');
    });
    R.label(g, '종합 점수 = 금3 · 은2 · 동1', 180, 530, 11, 'center', 0.7);
    var share = S.meet.official || S.meet.date === G.daily.today();
    R.btn(g, S, 'menu', 20, 548, 104, 60, '메뉴', P.paper);
    R.btn(g, S, 'again_meet', 128, 548, 104, 60, '다시 대회', P.teal);
    R.btn(g, S, 'share', 236, 548, 104, 60, S.copiedAt && S.time - S.copiedAt < 2 ? '복사됨 ✓' : '자랑 복사', P.orange);
  }

  function drawMenu(g, S) {
    var D = S.daily, mod = S.todayMod;
    R.stands(g, 56, 60);
    R.buggi(g, 'green', 64, 168, 62, 0, R.POSE.cheer(S.time), 1);
    R.label(g, '버기 컵', 200, 146, 30, 'center', 1, INK, true);
    R.label(g, '오늘의 조건 ' + mod.icon + ' ' + mod.name + ' · ' + mod.desc, 200, 182, 12, 'center', 1, INK);
    R.btn(g, S, 'meet', 20, 214, 320, 64, D.tries ? '대회 다시 하기 (연습)' : '🏁 대회 시작 · 오늘의 기록 도전', P.orange);
    var offT = D.done ? G.daily.shareText(D.date, D.off) : D.tries ? '오늘 공식 기록: 이어서 끝낸 종목만 남았어요' : '첫 대회만 공식 기록이에요';
    R.label(g, offT, 180, 294, 12, 'center', 0.85);
    R.label(g, '종목 연습', 30, 322, 14, 'left');
    var ids = CF.order;
    ids.forEach(function (id, i) {
      var b = S.best[id];
      R.btn(g, S, 'prac_' + id, 20 + i * 108, 336, 100, 64, CF.emoji[id] + ' ' + (id === 'sp' ? '달리기' : id === 'cu' ? '컬링' : '높이뛰기'), P.paper, { size: 14 });
      R.label(g, b ? '최고 ' + G.EV[id].fmt(b.score) : '기록 없음', 70 + i * 108, 410, 11, 'center', 0.75);
    });
    // 수영 = 곧 열림 실루엣
    g.save(); g.globalAlpha = 0.45; R.riso(g, function () { R.rrPath(g, 20, 424, 320, 44, 12); }, P.paper2);
    g.fillStyle = INK; g.beginPath(); g.arc(70, 446, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); for (var x = 90; x < 150; x += 4) g.lineTo(x, 450 + Math.sin(x / 5 + S.time * 3) * 3); g.stroke();
    g.restore(); R.label(g, '🏊 수영 · 곧 열림', 200, 446, 14, 'center', 0.7);
    // 설정
    R.btn(g, S, 'shake', 20, 480, 104, 44, S.shake === 'on' ? '흔들림 켬' : '흔들림 끔', P.paper, { size: 13 });
    R.btn(g, S, 'crowd', 128, 480, 104, 44, S.crowd === 'on' ? '관중 켬' : '관중 끔', P.paper, { size: 13 });
    R.btn(g, S, 'mode', 236, 480, 104, 44, S.mode === 'hold' ? '꾹 누르기' : '좌우 탭', P.paper, { size: 13 });
    R.label(g, '달리기 입력: ' + (S.mode === 'hold' ? '꾹 누르기 리듬 (누름·뗌이 한 발씩)' : '왼쪽·오른쪽 번갈아 탭'), 180, 538, 11, 'center', 0.75);
    if (D.done) R.btn(g, S, 'share', 100, 556, 160, 48, S.copiedAt && S.time - S.copiedAt < 2 ? '복사됨 ✓' : '오늘 기록 자랑 복사', P.teal, { size: 14 });
    if (G.storage.blocked()) R.label(g, '저장하지 못해요 (시크릿 모드?) — 기록이 남지 않아요', 180, 620, 11, 'center', 0.8, P.orange);
  }

  function drawPause(g, S) {
    g.fillStyle = 'rgba(31,42,107,0.55)'; g.fillRect(0, 0, 360, 640);
    R.riso(g, function () { R.rrPath(g, 40, 130, 280, 380, 18); }, P.paper);
    R.label(g, '잠깐 쉬어요', 180, 164, 20, 'center');
    R.btn(g, S, 'resume', 60, 190, 240, 56, '계속', P.orange);
    R.btn(g, S, 'again', 60, 254, 240, 50, '이 종목 다시', P.teal);
    R.btn(g, S, 'tomenu', 60, 312, 240, 50, '대회 메뉴로', P.paper);
    R.btn(g, S, 'shake', 60, 370, 116, 44, S.shake === 'on' ? '흔들림 켬' : '흔들림 끔', P.paper, { size: 13 });
    R.btn(g, S, 'crowd', 184, 370, 116, 44, S.crowd === 'on' ? '관중 켬' : '관중 끔', P.paper, { size: 13 });
    R.btn(g, S, 'gohome', 60, 440, 240, 50, '게임랜드로', P.paper);
  }

  R.frame = function (g, S) {
    S.buttons = [];
    bg(g);
    var sh = S.shakeOff || [0, 0];
    g.save(); g.translate(sh[0], sh[1]);
    if (S.screen === 'event') drawEvent(g, S);
    else if (S.screen === 'result') drawResult(g, S);
    else if (S.screen === 'podium') drawPodium(g, S);
    else drawMenu(g, S);
    g.restore();
    hud(g, S);
    if (S.paused) { S.buttons = S.buttons.filter(function (b) { return b.id === 'mute'; }); drawPause(g, S); }
    var fa = G.feel ? G.feel.flashAlpha(0.45) : 0;
    if (fa > 0) { g.fillStyle = 'rgba(255,255,255,' + fa.toFixed(3) + ')'; g.fillRect(0, 0, 360, 640); }
    if (S.toast && S.time - S.toast.t < 2) R.label(g, S.toast.text, 180, 600, 14, 'center', 1, INK, true);
  };
  G.R = R;
})();

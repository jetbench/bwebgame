/* 6번 직업 캐릭터 3종 — v0.4 다크 판타지 재디자인 (주인 피드백 1/1: 「너무 귀여워, 험악하고 멋지게」).
 * 2등신·동글 체형·큰 눈 폐기 → 7~8등신 비율, 넓은 어깨, 날카로운 실루엣. 얼굴은 투구/후드/가면 그림자 + 빛나는 눈만.
 * 모두 오리지널 (다른 게임 캐릭터를 본뜨지 않음). 버기 본인(마스코트·상인 NPC)은 sprites.js 원래 모습 그대로.
 *  - 기사: 거친 판금 + 찢어진 망토 + 큰 대검 + 등 쪽 연 모양 방패. 무거운 걸음(디딜 때 몸이 꺼짐), 공격 = 머리 위로 들었다 내려베기
 *  - 마법사: 끝이 휜 긴 후드 + 떠 있는 듯한 해진 로브 자락 + 룬 문양 + 몸보다 긴 지팡이(끝 결정 빛) + 빈손의 마력 빛
 *  - 요정: 어둠 숲 사냥꾼. 뿔가지 가면 + 날카로운 반투명 날개 4장 + 키만 한 장궁 + 해진 망토. 낮게 떠서 미끄러짐
 * draw(g, cls, x, feetY, st, scale, alpha)
 *   st = { t, walk, face: ±1, atk: 0~1|−1, cast: 0~1|−1, hurt: 0~1|−1, lv: 0~1|−1, dead, shadow, gear } */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG;
  var INK = '#0D0B10', LW = 1.6, TAU = Math.PI * 2;
  /** 직업별 그림 높이 (발 → 머리/뿔 끝). 직업 선택 카드·페이퍼돌에서 크기 맞출 때 씀 */
  var HEIGHT = { knight: 88, mage: 96, fairy: 92 };

  function stroke(g, lw, col) { g.lineWidth = lw || LW; g.strokeStyle = col || INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function fill(g, col) { g.fillStyle = col; g.fill(); }
  function poly(g, pts, col, lw) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); if (col) fill(g, col); if (lw !== 0) stroke(g, lw); }
  function ell(g, x, y, rx, ry, col, lw, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); if (col) fill(g, col); if (lw !== 0) stroke(g, lw); }
  function line(g, pts, w, col) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); stroke(g, w, col); }
  function ease(k) { return k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k); }
  var glowC = {};
  function glowImg(col) {   // 둥근 빛 (색마다 한 번 구움)
    if (glowC[col]) return glowC[col];
    var c = document.createElement('canvas'); c.width = c.height = 64; var q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
    return (glowC[col] = c);
  }
  function glow(g, x, y, r, col, a) { var ga = g.globalAlpha, op = g.globalCompositeOperation; g.globalAlpha = ga * (a == null ? 1 : a); g.globalCompositeOperation = 'lighter'; g.drawImage(glowImg(col), x - r, y - r, r * 2, r * 2); g.globalAlpha = ga; g.globalCompositeOperation = op; }
  /** 그림자 속에서 빛나는 두 눈 (가늘고 날카롭게) */
  function eyesGlow(g, x, y, gap, col, hurt) {
    if (hurt) { line(g, [[x - gap - 1.6, y], [x - gap + 1.6, y]], 1.1, col); line(g, [[x + gap - 1.6, y], [x + gap + 1.6, y]], 1.1, col); return; }
    glow(g, x, y, 7, col, 0.7);
    poly(g, [[x - gap - 2, y - 0.6], [x - gap + 1.6, y - 0.2], [x - gap + 1.2, y + 0.8]], col, 0);
    poly(g, [[x + gap + 2, y - 0.6], [x + gap - 1.6, y - 0.2], [x + gap - 1.2, y + 0.8]], col, 0);
  }
  /** 찢어진 천: 위 가장자리 (x0..x1, y) 에서 아래로 늘어진 들쭉날쭉 끝 */
  function rag(g, xl, xr, top, bot, n, sway, col, seed) {
    g.beginPath(); g.moveTo(xl, top); g.lineTo(xr, top);
    var wB = (xr - xl), cx = (xl + xr) / 2;
    g.quadraticCurveTo(xr + wB * 0.18 + sway * 0.5, (top + bot) / 2, xr + wB * 0.22 + sway, bot);
    for (var i = n; i >= 0; i--) { var k = i / n, x = cx + (k - 0.5) * wB * 1.44 + sway, y = bot - ((i + seed) % 2 ? 0 : 5 + ((i * 7 + seed) % 4)); g.lineTo(x, y); }
    g.quadraticCurveTo(xl - wB * 0.18 + sway * 0.5, (top + bot) / 2, xl, top); g.closePath(); fill(g, col); stroke(g, 1.2);
  }
  function limb(g, a, b, w, col) { line(g, [a, b], w + 2.2); line(g, [a, b], w, col); }

  // ================= 기사 =================
  var STEEL = '#6E757E', STEEL_D = '#454B53', STEEL_L = '#9AA2AB', TABARD = '#4A1E22', BLADE = 44, EDGE = null, HELM = null, SHIELD = '#2E3238', KEYE = '#FFB04A';
  function knight(g, st) {
    var t = st.t, ph = t * 5.2, w = st.walk;
    var stepK = Math.abs(Math.sin(ph));
    var lift = w ? -stepK * 2.4 : 0, breath = w ? 0 : Math.sin(t * 1.4);
    var hurtK = st.hurt >= 0 ? Math.sin(st.hurt * Math.PI) : 0, lvK = st.lv >= 0 ? ease(st.lv * 3) * (1 - ease((st.lv - 0.8) * 5)) : 0;
    if (w && stepK < 0.22) { g.save(); g.globalAlpha *= (0.22 - stepK) / 0.22 * 0.35; ell(g, -9, -1, 7, 2.2, '#6A6258', 0); ell(g, 9, -1, 7, 2.2, '#6A6258', 0); g.restore(); }
    g.save(); g.rotate(-hurtK * 0.1);
    // 찢어진 망토 (몸 뒤)
    var sw = Math.sin(t * (w ? 5.2 : 1.2)) * (w ? 3 : 1.2);
    g.save(); g.translate(0, lift); rag(g, -13, 13, -60, -10, 7, -sw - (w ? 4 : 0), CAPE_K || '#2A1518', 3); g.restore();
    // 다리 (판금 정강이 + 무릎 덮개 + 뾰족 쇠신)
    var s = w ? Math.sin(ph) * 7 : 0;
    function leg(x0, off, col, dk) {
      var kx = x0 + off * 0.6, ax = x0 + off;
      limb(g, [x0, -36], [kx, -19], 6.5, col); limb(g, [kx, -19], [ax, -4], 5.5, col);
      poly(g, [[kx - 3.5, -22], [kx + 3.5, -22], [kx + 2.5, -16], [kx - 2.5, -16]], dk, 1.1);
      poly(g, [[ax - 4, -5], [ax + 3, -5], [ax + 9, 0], [ax - 5, 0]], dk, 1.2);
    }
    leg(-5, -s, STEEL_D, INK);
    g.translate(0, lift);
    leg(5, s, STEEL, STEEL_D);
    g.save(); g.translate(0, -breath * 0.7);
    var bw = 1 + breath * 0.015;
    // 허리 비늘판 + 찢어진 휘장
    poly(g, [[-12, -38], [12, -38], [14, -27], [-14, -27]], STEEL_D, 1.3);
    line(g, [[-13, -32], [13, -32]], 1, INK);
    poly(g, [[-5, -58], [5, -58], [6, -24], [3, -18], [1, -23], [-2, -16], [-4, -23], [-6, -21]], TABARD, 1.2);
    // 가슴판 (넓은 역삼각)
    poly(g, [[-11, -38], [11, -38], [16 * bw, -52], [18 * bw, -62], [-18 * bw, -62], [-16 * bw, -52]], STEEL, 1.5);
    poly(g, [[-14, -60], [-4, -60], [-6, -44], [-11, -46]], STEEL_L, 0);
    line(g, [[0, -61], [0, -40]], 1.2, STEEL_D); line(g, [[-15, -53], [15, -53]], 1, STEEL_D);
    // 목가리개 + 투구 (큰 통투구, 가로 눈틈 + 세로 숨구멍, 그 속에서 빛나는 눈)
    poly(g, [[-6, -61], [6, -61], [5, -66], [-5, -66]], STEEL_D, 1.2);
    if (HELM && HELM.t >= 2) {   // 투구 장비 단계 3부터: 굽은 뿔
      var hl = 8 + HELM.t * 2;
      g.beginPath(); g.moveTo(-7, -78); g.quadraticCurveTo(-16 - hl * 0.4, -80, -14 - hl * 0.6, -84 - hl); g.quadraticCurveTo(-12, -82, -6, -81); g.closePath(); fill(g, '#CFC6B4'); stroke(g, 1.2);
      g.beginPath(); g.moveTo(7, -78); g.quadraticCurveTo(16 + hl * 0.4, -80, 14 + hl * 0.6, -84 - hl); g.quadraticCurveTo(12, -82, 6, -81); g.closePath(); fill(g, '#CFC6B4'); stroke(g, 1.2);
    }
    poly(g, [[-8, -65], [-9, -78], [-6, -85], [6, -85], [9, -78], [8, -65], [0, -63]], STEEL_D, 1.5);
    poly(g, [[-1.5, -85], [1.5, -85], [1.2, -65], [-1.2, -65]], STEEL, 0);
    if (HELM) poly(g, [[-2, -85], [0, -92 - HELM.g * 2], [2, -85]], HELM.c, 1.1);
    g.fillStyle = '#050407'; g.fillRect(-7, -77.5, 14, 3.2); g.fillRect(-1, -74.5, 2, 6);
    eyesGlow(g, 0, -76, 3.2, KEYE, hurtK > 0.3);
    g.restore();
    // 어깨 판 (겹친 판 + 가시). 뒤쪽 = 어둡게
    poly(g, [[-10, -64], [-25, -62], [-27, -53], [-20, -49], [-11, -54]], STEEL_D, 1.4);
    poly(g, [[-21, -61], [-26, -71], [-17, -63]], STEEL_L, 1.1);
    // 등 쪽 방패 (연 모양, 쇠 테두리 + 문장)
    g.save(); g.translate(-18 - hurtK * 4, -42 - hurtK * 5); g.rotate(-0.12 - hurtK * 0.3);
    poly(g, [[-8, -14], [8, -14], [8, 2], [0, 15], [-8, 2]], SHIELD, 1.5);
    poly(g, [[-5.5, -11], [5.5, -11], [5.5, 1], [0, 10], [-5.5, 1]], null, 1); poly(g, [[-4, -7], [0, -2], [4, -7], [0, 6]], '#6E2424', 0.9); ell(g, 0, -9, 1.4, 1.4, '#6E2424', 0);
    g.restore();
    poly(g, [[10, -64], [25, -62], [28, -53], [21, -49], [11, -54]], STEEL, 1.4);
    poly(g, [[20, -61], [25, -72], [16, -63]], STEEL_L, 1.1);
    line(g, [[13, -60], [25, -57]], 1, STEEL_D);
    // 대검 팔: 쉴 땐 칼끝을 앞 아래로, 공격 = 머리 뒤로 들었다 크게 내려벰, 레벨업 = 하늘로
    var a = 1.25 + breath * 0.03, trail = -1;
    if (st.atk >= 0) { var k = st.atk; if (k < 0.34) a = 1.25 + (-2.6 - 1.25) * ease(k / 0.34); else { var k2 = ease((k - 0.34) / 0.4); a = -2.6 + (1.5 + 2.6) * k2; trail = k2; } }
    if (st.cast >= 0) a = -2.0 + Math.sin(st.cast * Math.PI) * 2.6;
    if (lvK > 0) a = a + (-1.57 - a) * lvK;
    var shx = 16, shy = -57 - breath * 0.7;
    if (trail > 0.05 && trail < 0.98) {
      g.save(); g.globalAlpha *= 0.5 * (1 - trail * 0.7);
      g.beginPath(); g.arc(shx, shy, BLADE + 16, Math.max(-2.6, a - 1.6), a, false); g.arc(shx, shy, BLADE * 0.55, a, Math.max(-2.6, a - 1.6), true); g.closePath(); fill(g, 'rgba(210,205,196,.55)');
      g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke(); g.restore();
    }
    var hx = shx + Math.cos(a) * 13, hy = shy + Math.sin(a) * 13;
    limb(g, [shx, shy], [hx, hy], 6, STEEL_D);
    g.save(); g.translate(hx, hy); g.rotate(a);
    var bw2 = 3.2 + (BLADE - 44) * 0.05;
    poly(g, [[4, -bw2], [BLADE, -bw2 * 0.8], [BLADE + 7, 0], [BLADE, bw2 * 0.8], [4, bw2]], '#B9BEC4', 1.3);
    line(g, [[6, 0], [BLADE + 2, 0]], 0.9, '#6F757C');
    if (EDGE) { g.save(); g.globalAlpha *= 0.9; line(g, [[6, -bw2 * 0.6], [BLADE, -bw2 * 0.5]], 1.4, EDGE); g.restore(); glow(g, BLADE * 0.7, 0, 10, EDGE, 0.35); }
    poly(g, [[1, -9], [4, -9], [4, 9], [1, 9]], '#3B3330', 1.1);
    line(g, [[-9, 0], [1, 0]], 3.6, INK); line(g, [[-9, 0], [1, 0]], 2, '#4A2E26'); ell(g, -10, 0, 2.2, 2.2, '#6F757C', 1);
    g.restore();
    if (lvK > 0.5) glow(g, shx + Math.cos(a) * (BLADE + 12), shy + Math.sin(a) * (BLADE + 12), 16 + Math.sin(t * 20) * 3, '#FFD68A', 0.9);
    g.restore();
  }

  // ================= 마법사 =================
  var ROBE = '#2A2440', ROBE_D = '#1A1629', TRIM = '#8F6BFF', HAT = '#221D35', ORB = '#B79CFF', HATG = null, MEYE = '#C9B5FF';
  function magicCircle(g, k, t, col) {
    var a = Math.sin(Math.min(1, k) * Math.PI);
    g.save(); g.globalAlpha *= 0.95 * a; g.scale(1, 0.34); g.globalCompositeOperation = 'lighter';
    g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.lineWidth = 2.4; g.strokeStyle = col; g.stroke();
    g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.lineWidth = 1.2; g.stroke();
    for (var i = 0; i < 9; i++) { var r = t * 2.2 + i * TAU / 9; g.beginPath(); g.moveTo(Math.cos(r) * 25, Math.sin(r) * 25); g.lineTo(Math.cos(r + 0.3) * 34, Math.sin(r + 0.3) * 34); g.lineWidth = 1.8; g.stroke(); }
    g.beginPath(); for (var j = 0; j <= 5; j++) { var q = -t * 1.4 + j * TAU * 2 / 5; g[j ? 'lineTo' : 'moveTo'](Math.cos(q) * 22, Math.sin(q) * 22); } g.lineWidth = 1.3; g.stroke();
    g.restore();
  }
  function rune(g, x, y, s, i) {   // 로브의 룬 (작은 오리지널 기호)
    var R = [[[0, -1], [0, 1], [0.7, 0.3]], [[-0.6, -1], [0.6, 1], [-0.6, 1]], [[0, -1], [-0.6, 0], [0, 1], [0.6, 0]], [[-0.6, -0.8], [0.6, -0.8], [0, 1]]][i % 4];
    g.beginPath(); R.forEach(function (p, k) { g[k ? 'lineTo' : 'moveTo'](x + p[0] * s, y + p[1] * s); }); g.lineWidth = 1.1; g.strokeStyle = TRIM; g.stroke();
  }
  function mage(g, st) {
    var t = st.t, w = st.walk;
    var hurtK = st.hurt >= 0 ? Math.sin(st.hurt * Math.PI) : 0, lvK = st.lv >= 0 ? ease(st.lv * 3) * (1 - ease((st.lv - 0.8) * 5)) : 0;
    var castK = Math.max(st.cast, st.atk >= 0 ? st.atk * 0.8 : -1), cs = castK >= 0 ? Math.sin(Math.min(1, castK) * Math.PI) : 0;
    if (castK >= 0) magicCircle(g, castK, t, ORB);
    var hov = st.dead ? 0 : 3 + Math.sin(t * 2) * 1.4;               // 땅에서 살짝 떠 있음
    var sway = w ? Math.sin(t * 6) * 3.5 : Math.sin(t * 1.3) * 1;
    glow(g, 0, -2, 16, ORB, 0.18 + cs * 0.3);
    g.save(); g.rotate(-hurtK * 0.14); g.translate(-hurtK * 2, -hov);
    // 뒤 소매 팔 + 빈손의 마력 빛
    var backA = lvK > 0 ? -2.3 * lvK + 2.2 * (1 - lvK) : 2.2 - cs * 0.9;
    var bhx = -7 + Math.cos(backA) * 16, bhy = -55 + Math.sin(backA) * 16;
    limb(g, [-7, -55], [bhx, bhy], 5.5, ROBE_D);
    glow(g, bhx, bhy, 9 + cs * 8 + Math.sin(t * 7) * 1.5, ORB, 0.8); ell(g, bhx, bhy, 1.8, 1.8, '#F4EEFF', 0);
    // 로브: 좁은 어깨에서 해진 자락까지 (떠 있는 듯 흔들림)
    g.beginPath(); g.moveTo(-8, -60);
    g.quadraticCurveTo(-13, -30, -16 + sway * 0.4, -4);
    for (var i = 0; i <= 8; i++) { var k = i / 8, x = -16 + k * 32 + sway * (0.4 + Math.sin(k * 3 + t * 4) * 0.3), y = (i % 2 ? -1 : -6) + Math.sin(t * 3 + i) * 1.3; g.lineTo(x, y); }
    g.quadraticCurveTo(13, -30, 8, -60); g.closePath(); fill(g, ROBE); stroke(g, 1.5);
    g.beginPath(); g.moveTo(-3, -58); g.lineTo(3, -58); g.lineTo(6 + sway * 0.4, -6); g.lineTo(-6 + sway * 0.4, -6); g.closePath(); fill(g, ROBE_D); stroke(g, 1);
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= 0.65 + 0.35 * Math.sin(t * 2.4) + cs * 0.3;
    for (var r = 0; r < 4; r++) rune(g, sway * 0.1 * r, -50 + r * 11, 2.4, r);
    g.restore();
    line(g, [[-8, -40], [8, -40]], 1.8, '#3A2E24');
    // 어깨 망토 (해진 끝)
    rag(g, -9, 9, -62, -46, 5, sway * 0.3, HAT, 1);
    // 후드: 길고 뒤로 휘어 끝이 뾰족, 얼굴 = 어둠 + 빛나는 눈
    var tip = Math.sin(t * (w ? 5 : 1.6)) * (w ? 2.5 : 1.2) - hurtK * 5;
    g.beginPath(); g.moveTo(-9, -61); g.quadraticCurveTo(-12, -78, -6 + tip * 0.3, -88); g.quadraticCurveTo(-4 + tip, -98, -12 + tip * 1.4, -100);
    g.quadraticCurveTo(4, -96, 9, -82); g.quadraticCurveTo(11, -70, 9, -61); g.closePath(); fill(g, HAT); stroke(g, 1.5);
    if (HATG) { g.beginPath(); g.moveTo(-8, -63); g.quadraticCurveTo(0, -60, 8, -63); stroke(g, 1.6, HATG); }
    ell(g, 2, -72, 5.2, 7.2, '#050407', 0);
    eyesGlow(g, 2.5, -73, 2.4, MEYE, hurtK > 0.3);
    // 지팡이 (몸보다 김, 비틀린 나무 + 발톱이 쥔 결정)
    var sa = -0.06 + cs * 0.5 - lvK * 0.1, hx = 11, hy = -46 - lvK * 10;
    limb(g, [6, -56], [hx, hy], 5, ROBE);
    g.save(); g.translate(hx, hy); g.rotate(sa);
    line(g, [[0, 44], [1, 10], [-1, -20], [0, -46]], 4.2); line(g, [[0, 44], [1, 10], [-1, -20], [0, -46]], 2.4, '#3B2A22');
    g.beginPath(); g.moveTo(0, -44); g.quadraticCurveTo(-7, -50, -4, -58); stroke(g, 2.2, '#3B2A22'); g.beginPath(); g.moveTo(0, -44); g.quadraticCurveTo(7, -50, 4, -58); stroke(g, 2.2, '#3B2A22');
    var gl = 0.55 + 0.25 * Math.sin(t * 5.3) + 0.12 * Math.sin(t * 13.1) + cs * 0.7 + lvK * 0.7;
    glow(g, 0, -52, 12 + gl * 9, ORB, Math.min(1, 0.6 * gl));
    poly(g, [[0, -60], [3, -52], [0, -46], [-3, -52]], ORB, 1.1); line(g, [[0, -58], [0, -48]], 0.8, '#F4EEFF');
    g.restore();
    g.restore();
  }

  // ================= 요정 (어둠 숲 사냥꾼) =================
  var LEAF = '#23302A', LEAF_D = '#151D19', WING = 'rgba(150,215,185,.26)', BOW = '#3B2A22', CIRC = null, FEYE = '#9CFF6A', CAPE_K = null;
  function fairy(g, st) {
    var t = st.t, w = st.walk;
    var hurtK = st.hurt >= 0 ? Math.sin(st.hurt * Math.PI) : 0, lv = st.lv >= 0 && st.lv < 1 ? st.lv : -1;
    var hover = st.dead ? 0 : 7 + Math.sin(t * 2.4) * 2;
    var flap = Math.abs(Math.cos(t * (w ? 18 : 9)));
    var tilt = w ? 0.12 : Math.sin(t * 1.2) * 0.03;
    g.save(); g.translate(0, -hover); g.rotate(tilt - hurtK * 0.5); g.translate(-hurtK * 4, 0);
    if (lv >= 0) { var cz = Math.cos(lv * TAU * 1.5); g.translate(0, -Math.sin(lv * Math.PI) * 10); g.scale((cz < 0 ? -1 : 1) * (0.3 + 0.7 * Math.abs(cz)), 1); }
    // 날개: 칼날 같은 반투명 4장 (잎맥 대신 가는 금)
    var fx = 0.35 + flap * 0.65;
    function wing(sx, ang, len, wd) {
      g.save(); g.translate(-2, -56); g.scale(sx * fx, 1); g.rotate(ang);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-len * 0.35, -wd); g.lineTo(-len, -wd * 0.4); g.lineTo(-len * 0.8, wd * 0.2); g.lineTo(-len * 0.3, wd * 0.6); g.closePath();
      fill(g, WING); stroke(g, 1, 'rgba(210,255,230,.55)'); line(g, [[0, 0], [-len * 0.9, -wd * 0.3]], 0.7, 'rgba(210,255,230,.45)'); g.restore();
    }
    wing(1, -0.35, 34, 9); wing(1, 0.35, 26, 7); wing(-1, -0.35, 34, 9); wing(-1, 0.35, 26, 7);
    // 해진 망토 (등)
    var sw = Math.sin(t * (w ? 6 : 1.5)) * (w ? 3 : 1);
    rag(g, -8, 8, -58, -18, 6, -sw - (w ? 3 : 0), CAPE_K || '#1A1A18', 2);
    // 길고 가는 다리 (가죽 + 뾰족 장화), 걸을 땐 뒤로 끌림
    var dg = w ? 4 : Math.sin(t * 2.6) * 1.2;
    limb(g, [-3, -34], [-5 - dg, -17], 3.6, LEAF_D); limb(g, [-5 - dg, -17], [-6 - dg * 1.5, -2], 3, LEAF_D); poly(g, [[-9 - dg * 1.5, -3], [-3 - dg * 1.5, -3], [-1 - dg * 1.5, 0], [-8 - dg * 1.5, 0]], INK, 0);
    limb(g, [3, -34], [4 + dg * 0.3, -17], 3.6, LEAF); limb(g, [4 + dg * 0.3, -17], [3 + dg * 0.6, -2], 3, LEAF); poly(g, [[0 + dg * 0.6, -3], [6 + dg * 0.6, -3], [10 + dg * 0.6, 0], [0 + dg * 0.6, 0]], INK, 0);
    // 몸통 (가죽 조끼 + 나무껍질 어깨받이 + 허리띠)
    poly(g, [[-6, -34], [6, -34], [9, -50], [11, -60], [-11, -60], [-9, -50]], LEAF, 1.4);
    line(g, [[-7, -38], [7, -38]], 2, '#2A1E18'); line(g, [[0, -58], [0, -40]], 1, LEAF_D);
    poly(g, [[-16, -60], [-6, -63], [-6, -54], [-14, -52]], '#3A2C22', 1.2); poly(g, [[16, -60], [6, -63], [6, -54], [14, -52]], '#4A3A2C', 1.2);
    // 두건 + 뿔가지 가면 (뼈빛, 가지 뿔이 위로 뻗음)
    poly(g, [[-7, -60], [-8, -70], [-4, -77], [4, -77], [8, -70], [7, -60]], '#141614', 1.3);
    g.save(); g.lineCap = 'round';
    function antler(sx) {
      line(g, [[sx * 3, -76], [sx * 6, -83], [sx * 8, -92]], 2.4, '#CFC6B4'); line(g, [[sx * 6, -83], [sx * 11, -86]], 1.8, '#CFC6B4'); line(g, [[sx * 7.3, -88], [sx * 4, -94]], 1.6, '#CFC6B4');
      if (CIRC) { ell(g, sx * 8, -92, 1.4, 1.4, CIRC, 0); glow(g, sx * 8, -92, 5, CIRC, 0.6); }
    }
    antler(-1); antler(1); g.restore();
    poly(g, [[-5, -76], [5, -76], [5.5, -68], [2, -62], [-2, -62], [-5.5, -68]], '#CFC6B4', 1.2);
    line(g, [[0, -76], [0, -64]], 0.8, '#8F8775');
    g.fillStyle = '#050407'; g.fillRect(-4.5, -72, 3.6, 2.4); g.fillRect(0.9, -72, 3.6, 2.4);
    eyesGlow(g, 0, -70.8, 2.6, FEYE, hurtK > 0.3);
    if (CIRC) ell(g, 0, -75, 1.3, 1.3, CIRC, 0.8);
    // 장궁 (키만 함). 공격 = 시위를 귀까지 당겼다 놓음
    var pull = 0, arrow = false;
    if (st.atk >= 0) { if (st.atk < 0.65) { pull = ease(st.atk / 0.65); arrow = true; } else pull = (1 - ease((st.atk - 0.65) / 0.12)) * 0.2; }
    if (st.cast >= 0) { pull = Math.sin(Math.min(1, st.cast) * Math.PI); arrow = true; }
    var bx = 14, by = -50, bh = 30;
    g.beginPath(); g.moveTo(bx - 2, by - bh); g.quadraticCurveTo(bx + 12, by, bx - 2, by + bh); stroke(g, 4); g.beginPath(); g.moveTo(bx - 2, by - bh); g.quadraticCurveTo(bx + 12, by, bx - 2, by + bh); stroke(g, 2.2, BOW);
    line(g, [[bx - 4, by - bh - 2], [bx - 1, by - bh]], 1.6, '#CFC6B4'); line(g, [[bx - 4, by + bh + 2], [bx - 1, by + bh]], 1.6, '#CFC6B4');
    var sx2 = bx - 2 - pull * 13;
    line(g, [[bx - 2, by - bh], [sx2, by], [bx - 2, by + bh]], 0.9, '#D8D2C4');
    limb(g, [6, -58], [bx + 4, by], 3, LEAF);
    limb(g, [-4, -58], [sx2, by], 3, LEAF_D);
    if (arrow) { line(g, [[sx2, by], [bx + 14, by]], 1.6, '#2A1E18'); poly(g, [[bx + 18, by], [bx + 13, by - 2.4], [bx + 13, by + 2.4]], '#B9BEC4', 0.8); glow(g, bx + 15, by, 6, FEYE, 0.45 * pull); }
    if (lv >= 0) { glow(g, -12, -84, 12, FEYE, 0.8); glow(g, 13, -80, 10, FEYE, 0.7); }
    g.restore();
    return hover;
  }

  var DRAW = { knight: knight, mage: mage, fairy: fairy };
  function draw(g, cls, x, feetY, st, scale, alpha) {
    var f = DRAW[cls]; if (!f) return;
    st = st || {}; scale = scale || 1;
    g.save(); g.translate(x, feetY); g.scale(scale, scale);
    if (alpha != null && alpha < 1) g.globalAlpha *= alpha;
    if (st.shadow !== false) { var fy = cls !== 'knight'; g.fillStyle = 'rgba(0,0,0,' + (fy ? 0.28 : 0.4) + ')'; g.beginPath(); g.ellipse(0, 0, fy ? 12 : 17, fy ? 3.5 : 5, 0, 0, TAU); g.fill(); }
    if (st.dead) { g.rotate(1.35 * (st.face < 0 ? -1 : 1)); }
    if (st.face < 0) g.scale(-1, 1);
    var s0 = st.dead ? { t: 0, walk: false, atk: -1, cast: -1, hurt: 0.5, lv: -1, dead: true } : st;
    if (s0.atk == null) s0.atk = -1; if (s0.cast == null) s0.cast = -1; if (s0.hurt == null) s0.hurt = -1; if (s0.lv == null) s0.lv = -1;
    var restore = look(cls, st.gear);
    if (st.gear && st.gear.cape && cls === 'mage') cape(g, st.gear.cape, st.t || 0, !!st.walk);
    f(g, s0);
    restore();
    g.restore();
  }
  // ---------- 낀 장비가 그림에 보임 (단계 = 모양·쇠 색 · 등급 = 색) ----------
  function shade(hex, f) { var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; function m(c) { return Math.max(0, Math.min(255, Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f))); } return '#' + ((1 << 24) + (m(r) << 16) + (m(gg) << 8) + m(b)).toString(16).slice(1); }
  var METAL = ['#6E757E', '#636B70', '#706458', '#5A6474', '#71808C', '#4A3E3E'];
  var ROBES = ['#2A2440', '#24303A', '#3A2C24', '#28243F', '#2A3646', '#3A1E22'];
  var LEAVES = ['#23302A', '#1F3328', '#3A3222', '#262A36', '#2C3A40', '#3A2420'];
  function gcol(it) { var G0 = C.gear.grades[it.grade]; return G0 ? G0.color : '#9AA0A6'; }
  function look(cls, gear) {
    var saved = [STEEL, STEEL_D, STEEL_L, TABARD, BLADE, EDGE, HELM, SHIELD, ROBE, ROBE_D, TRIM, HAT, ORB, HATG, LEAF, LEAF_D, BOW, CIRC, CAPE_K];
    if (gear) {
      var a = gear.a, w = gear.w, h = gear.helm, o = gear.off, cp = gear.cape;
      if (cls === 'knight') {
        if (a) { STEEL = METAL[a.tier] || STEEL; STEEL_D = shade(STEEL, -0.32); STEEL_L = shade(STEEL, 0.3); TABARD = shade(gcol(a), -0.62); }
        if (w) { BLADE = 44 + w.tier * 2.5 + (w.enh || 0) * 0.5; EDGE = w.grade >= 1 ? gcol(w) : null; }
        if (h) HELM = { t: h.tier, g: h.grade, c: gcol(h) };
        if (o) SHIELD = shade(gcol(o), -0.6);
        if (cp) CAPE_K = shade(gcol(cp), -0.66);
      } else if (cls === 'mage') {
        if (a) { ROBE = ROBES[a.tier] || ROBE; ROBE_D = shade(ROBE, -0.35); TRIM = a.grade >= 1 ? gcol(a) : TRIM; }
        if (w) ORB = w.grade >= 1 ? gcol(w) : ['#B79CFF', '#8FE0FF', '#FFB070', '#C9B5FF', '#BFEFFF', '#FF8A5A'][w.tier] || ORB;
        if (h) { HAT = shade(ROBES[h.tier] || HAT, -0.2); HATG = gcol(h); }
      } else if (cls === 'fairy') {
        if (a) { LEAF = LEAVES[a.tier] || LEAF; LEAF_D = shade(LEAF, -0.35); }
        if (w) BOW = w.grade >= 1 ? shade(gcol(w), -0.45) : ['#3B2A22', '#33281E', '#4A3626', '#2E2A36', '#3A3E46', '#4A2620'][w.tier] || BOW;
        if (h) CIRC = gcol(h);
        if (cp) CAPE_K = shade(gcol(cp), -0.66);
      }
    }
    return function () {
      STEEL = saved[0]; STEEL_D = saved[1]; STEEL_L = saved[2]; TABARD = saved[3]; BLADE = saved[4]; EDGE = saved[5]; HELM = saved[6]; SHIELD = saved[7];
      ROBE = saved[8]; ROBE_D = saved[9]; TRIM = saved[10]; HAT = saved[11]; ORB = saved[12]; HATG = saved[13]; LEAF = saved[14]; LEAF_D = saved[15]; BOW = saved[16]; CIRC = saved[17]; CAPE_K = saved[18];
    };
  }
  /** 마법사 망토 장비: 어깨에서 내려오는 긴 천 (로브 뒤), 등급색을 어둡게 + 단으로 등급색 */
  function cape(g, it, t, walk) {
    var c = shade(gcol(it), -0.62), tr = gcol(it), sw = Math.sin(t * (walk ? 6 : 1.4)) * (walk ? 3 : 1);
    g.save(); g.translate(0, -(3 + Math.sin(t * 2) * 1.4));
    rag(g, -10, 10, -60, -6, 7, -sw - (walk ? 3 : 0), c, 4);
    line(g, [[-12 - sw, -14], [12 - sw, -14]], 1.2, tr);
    g.restore();
  }
  G.heroes = { draw: draw, HEIGHT: HEIGHT, look: look };
})();

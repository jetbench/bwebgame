/* 6번 직업 캐릭터 3종 (주인 피드백 2026-12-31: 「외형이 전부 버기일 필요는 없다, 모션을 다르게」).
 * 버기 본체 그림(둥근 머리+둥근 몸)을 늘이거나 찌그러뜨려 만들지 않고 새로 그린 오리지널 캐릭터.
 * 버기 계열 느낌만 살림: 초록 얼굴, 점 눈, 노란 스카프 포인트. 버기 본인(마스코트·상인 NPC)은 sprites.js 원래 모습 그대로.
 *  - 기사: 키 크고 어깨 넓은 각진 갑옷. 대기 = 묵직한 숨쉬기, 걷기 = 쿵쿵(발 디딜 때 먼지), 공격 = 칼 휘두르기 호, 피격 = 방패 들고 버팀, 레벨업 = 칼을 하늘로
 *  - 마법사: 가늘고 긴 로브 + 큰 모자 + 빛나는 지팡이. 대기 = 지팡이 빛 일렁임·모자 끝 흔들, 걷기 = 로브 자락 흔들림, 공격 = 지팡이 앞으로 + 발밑 마법진, 피격 = 모자가 밀리며 휘청, 레벨업 = 두 팔 들고 구슬 번쩍
 *  - 요정: 작고 가벼운 몸 + 날개, 늘 떠 있음. 대기 = 날갯짓 둥실, 걷기 = 앞으로 기울어 미끄러지듯 비행(반짝이 꼬리), 공격 = 활시위 당기기, 피격 = 뒤로 빙그르, 레벨업 = 한 바퀴 맴돌기
 * 모든 모션은 캐릭터 몸 안에서만 움직임 (화면 흔들림 없음). 매 프레임 벡터로 그림 (캐릭터 하나, 가벼움).
 * draw(g, cls, x, feetY, st, scale, alpha)
 *   st = { t: 초, walk: bool, face: ±1, atk: 0~1 또는 −1 (기본 공격 진행), cast: 0~1 또는 −1 (스킬), hurt: 0~1 또는 −1, lv: 0~1 또는 −1, dead: bool, shadow: bool } */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, P = C.palette, INK = P.ink;
  var GREEN = P.buggi, GREEN_D = P.buggiShade, SCARF = P.scarf, SCARF_D = '#e6d200';
  var LW = 2.2, TAU = Math.PI * 2;
  /** 직업별 그림 높이 (발 → 머리/모자 끝). 직업 선택 카드에서 크기 맞출 때 씀 */
  var HEIGHT = { knight: 70, mage: 84, fairy: 62 };

  function stroke(g, lw, col) { g.lineWidth = lw || LW; g.strokeStyle = col || INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function fill(g, col) { g.fillStyle = col; g.fill(); }
  function poly(g, pts, col, lw) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); if (col) fill(g, col); stroke(g, lw); }
  function ell(g, x, y, rx, ry, col, lw, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); if (col) fill(g, col); if (lw !== 0) stroke(g, lw); }
  function line(g, pts, w, col) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); stroke(g, w, col); }
  function dot(g, x, y, r, col) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col || INK; g.fill(); }
  function eyes(g, x, y, gap, r, hurt) {
    if (hurt) { line(g, [[x - gap - r, y - r], [x - gap + r, y + r]], 1.6); line(g, [[x - gap - r, y + r], [x - gap + r, y - r]], 1.6); line(g, [[x + gap - r, y - r], [x + gap + r, y + r]], 1.6); line(g, [[x + gap - r, y + r], [x + gap + r, y - r]], 1.6); return; }
    dot(g, x - gap, y, r); dot(g, x + gap, y, r);
    dot(g, x - gap + r * 0.4, y - r * 0.4, r * 0.35, '#fff'); dot(g, x + gap + r * 0.4, y - r * 0.4, r * 0.35, '#fff');
  }
  function ease(k) { return k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k); }
  function sparkle(g, x, y, r, col) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.3, y - r * 0.3); g.lineTo(x + r, y); g.lineTo(x + r * 0.3, y + r * 0.3); g.lineTo(x, y + r); g.lineTo(x - r * 0.3, y + r * 0.3); g.lineTo(x - r, y); g.lineTo(x - r * 0.3, y - r * 0.3); g.closePath(); fill(g, col || '#FFF6C8'); stroke(g, 1.2); }

  // ================= 기사 =================
  var STEEL = '#C3CDD8', STEEL_D = '#8E9BAA', STEEL_L = '#E8EEF3', TABARD = '#2F7D5B', BLADE = 31, EDGE = null, HELM = null, SHIELD = '#B9653A';
  function knight(g, st) {
    var t = st.t, ph = t * 7.5, w = st.walk;
    var stepK = Math.abs(Math.sin(ph));                       // 0 = 발 디딤
    var lift = w ? -Math.pow(stepK, 0.55) * 3.2 : 0;          // 쿵: 디딜 때 빨리 내려옴
    var breath = w ? 0 : Math.sin(t * 1.6);                    // 묵직한 숨 (느리고 깊게)
    var hurtK = st.hurt >= 0 ? Math.sin(st.hurt * Math.PI) : 0, lvK = st.lv >= 0 ? ease(st.lv * 3) * (1 - ease((st.lv - 0.8) * 5)) : 0;
    // 발 디딜 때 먼지
    if (w && stepK < 0.28) { var da = (0.28 - stepK) / 0.28 * 0.5; g.globalAlpha *= 1; g.save(); g.globalAlpha = g.globalAlpha * da; ell(g, -10, -1, 6, 2.5, '#E8DCC0', 0); ell(g, 10, -1, 6, 2.5, '#E8DCC0', 0); g.restore(); }
    g.save(); g.rotate(-hurtK * 0.12);
    // 다리 (번갈아)
    var lx = w ? Math.sin(ph) * 4.5 : 0;
    poly(g, [[-11 + lx, -22], [-3 + lx, -22], [-3 + lx, -4], [-1 + lx, 0], [-13 + lx, 0], [-11 + lx, -5]], STEEL_D);
    poly(g, [[3 - lx, -22], [11 - lx, -22], [11 - lx, -5], [13 - lx, 0], [1 - lx, 0], [3 - lx, -4]], STEEL);
    g.translate(0, lift);
    // 상체 (숨쉬면 가슴이 올라가고 어깨가 살짝 넓어짐)
    g.save(); g.translate(0, -breath * 0.9);
    var sw = 1 + breath * 0.018;
    poly(g, [[-15, -30], [15, -30], [12, -19], [-12, -19]], TABARD);             // 허리 천
    line(g, [[0, -30], [0, -19]], 1.4, SCARF);
    poly(g, [[-20 * sw, -52], [20 * sw, -52], [14, -30], [-14, -30]], STEEL);  // 가슴판 (역사다리꼴 = 넓은 어깨)
    poly(g, [[-12, -50], [-3, -50], [-6, -33], [-11, -34]], STEEL_L, 0);
    line(g, [[0, -50], [0, -32]], 1.3, STEEL_D);
    // 스카프 (노란 포인트)
    poly(g, [[-10, -53], [10, -53], [8, -48], [-8, -48]], SCARF, 1.8);
    poly(g, [[5, -49], [11, -41 + Math.sin(t * 3) * 1.2], [6, -40], [3, -48]], SCARF_D, 1.6);
    // 어깨 판 (각짐)
    poly(g, [[-27 * sw, -50], [-14, -56], [-11, -45], [-24 * sw, -41]], STEEL_L);
    poly(g, [[27 * sw, -50], [14, -56], [11, -45], [24 * sw, -41]], STEEL);
    // 투구 (각진 통) + 초록 얼굴 창 + 깃털
    var plume = Math.sin(t * (w ? 7.5 : 2)) * (w ? 0.18 : 0.06);
    g.save(); g.translate(0, -70); g.rotate(plume);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-12, -8, -16, 4); g.quadraticCurveTo(-8, -1, 0, 4); g.closePath(); fill(g, '#3FBF6E'); stroke(g, 1.8);
    g.restore();
    if (HELM) {   // 투구 장비: 단계가 오르면 뿔 → 큰 뿔, 등급색 볏
      if (HELM.t >= 2) { poly(g, [[-11, -68], [-20 - HELM.t, -80 - HELM.t * 1.5], [-8, -72]], STEEL_L, 1.8); poly(g, [[11, -68], [20 + HELM.t, -80 - HELM.t * 1.5], [8, -72]], STEEL_L, 1.8); }
      poly(g, [[-3, -72], [0, -80 - HELM.g * 2], [3, -72]], HELM.c, 1.6);
    }
    poly(g, [[-12, -54], [-13, -66], [-7, -72], [7, -72], [13, -66], [12, -54]], STEEL);
    g.beginPath(); g.rect(-8, -66, 16, 9); fill(g, GREEN); stroke(g, 1.8);
    eyes(g, 0, -61.5, 3.6, 1.6, hurtK > 0.3);
    line(g, [[-12, -56], [12, -56]], 1.6, STEEL_D);
    g.restore();
    // 방패 (몸 앞 왼쪽). 맞으면 앞으로 들어 막음
    g.save(); g.translate(-17 - hurtK * 4, -36 - hurtK * 6 - breath * 0.6); g.rotate(-0.08 - hurtK * 0.25);
    poly(g, [[-8, -12], [8, -12], [8, 2], [0, 13], [-8, 2]], SHIELD);
    poly(g, [[-4.5, -8], [4.5, -8], [4.5, 1], [0, 7], [-4.5, 1]], SCARF, 1.4);
    g.restore();
    // 칼 팔: 어깨(15,−46)에서 각도 a. 쉴 땐 아래로, 공격 = 뒤 위에서 앞 아래로 크게 휘두름, 레벨업 = 하늘로
    var a = 1.05 + breath * 0.03, trail = -1;
    if (st.atk >= 0) { var k = st.atk; if (k < 0.3) a = 1.05 + (-2.4 - 1.05) * ease(k / 0.3); else { var k2 = ease((k - 0.3) / 0.45); a = -2.4 + (1.35 + 2.4) * k2; trail = k2; } }
    if (st.cast >= 0) a = -1.9 + Math.sin(st.cast * Math.PI) * 2.4;
    if (lvK > 0) a = a + (-1.57 - a) * lvK;
    var shx = 15, shy = -46 - breath * 0.9;
    if (trail > 0.05 && trail < 0.98) {   // 휘두른 호 (흰 초승달)
      g.save(); g.globalAlpha *= 0.75 * (1 - trail * 0.6);
      g.beginPath(); g.arc(shx, shy, 38, -2.4, a, false); g.arc(shx, shy, 26, a, -2.4, true); g.closePath(); fill(g, 'rgba(255,255,255,.85)');
      g.lineWidth = 1.5; g.strokeStyle = 'rgba(43,33,24,.5)'; g.stroke(); g.restore();
    }
    var hx = shx + Math.cos(a) * 11, hy = shy + Math.sin(a) * 11;
    line(g, [[shx, shy], [hx, hy]], 6.5); line(g, [[shx, shy], [hx, hy]], 3.8, STEEL);
    g.save(); g.translate(hx, hy); g.rotate(a);
    poly(g, [[2, -2.6 - (BLADE - 31) * 0.05], [BLADE, -2.2 - (BLADE - 31) * 0.06], [BLADE + 5, 0], [BLADE, 2.2 + (BLADE - 31) * 0.06], [2, 2.6 + (BLADE - 31) * 0.05]], STEEL_L, 1.8);    // 칼날 (무기 단계 = 길이)
    if (EDGE) { g.save(); g.globalAlpha *= 0.85; line(g, [[4, 0], [BLADE + 2, 0]], 1.6, EDGE); g.restore(); }
    line(g, [[0, -6], [0, 6]], 3.2, '#B9653A');                                 // 날밑
    line(g, [[-5, 0], [0, 0]], 3.2, '#6B4A3E');
    g.restore();
    if (lvK > 0.5) sparkle(g, shx + Math.cos(a) * 46, shy + Math.sin(a) * 46, 5 + Math.sin(t * 20) * 1.5);
    g.restore();
  }

  // ================= 마법사 =================
  var ROBE = '#5C55B8', ROBE_D = '#433C93', TRIM = '#E9B949', HAT = '#4B4398', ORB = '#B79CFF', HATG = null;
  function magicCircle(g, k, t) {   // 발밑 마법진 (시전 중)
    var a = Math.sin(Math.min(1, k) * Math.PI);
    g.save(); g.globalAlpha *= 0.9 * a; g.scale(1, 0.36);
    g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.lineWidth = 2.5; g.strokeStyle = '#B79CFF'; g.stroke();
    g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.lineWidth = 1.5; g.stroke();
    for (var i = 0; i < 8; i++) { var r = t * 2.5 + i * TAU / 8; g.beginPath(); g.moveTo(Math.cos(r) * 22, Math.sin(r) * 22); g.lineTo(Math.cos(r + 0.4) * 30, Math.sin(r + 0.4) * 30); g.lineWidth = 2; g.strokeStyle = '#E4D8FF'; g.stroke(); }
    g.beginPath(); for (var j = 0; j < 6; j++) { var q = -t * 1.6 + j * TAU / 3 * (j % 2 ? 1 : 1); var r2 = q + (j * TAU) / 6; g[j ? 'lineTo' : 'moveTo'](Math.cos(r2 * 2) * 18, Math.sin(r2 * 2) * 18); } g.closePath(); g.lineWidth = 1.3; g.strokeStyle = '#B79CFF'; g.stroke();
    g.restore();
  }
  var glowCv = null;
  function glowImg() {
    if (glowCv) return glowCv;
    glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 64;
    var q = glowCv.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(201,170,255,1)'); gr.addColorStop(1, 'rgba(201,170,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
    return glowCv;
  }
  function mage(g, st) {
    var t = st.t, w = st.walk, ph = t * 6;
    var hurtK = st.hurt >= 0 ? Math.sin(st.hurt * Math.PI) : 0, lvK = st.lv >= 0 ? ease(st.lv * 3) * (1 - ease((st.lv - 0.8) * 5)) : 0;
    var castK = Math.max(st.cast, st.atk >= 0 ? st.atk * 0.8 : -1);
    if (castK >= 0) magicCircle(g, castK, t);
    var bob = w ? Math.sin(ph * 2) * 1.2 : 0;
    var sway = w ? Math.sin(ph) * 3.2 : Math.sin(t * 1.4) * 0.8;       // 로브 자락
    g.save(); g.rotate(-hurtK * 0.16); g.translate(-hurtK * 2, -bob);
    // 발끝
    ell(g, -5 + (w ? Math.sin(ph) * 2 : 0), -1.5, 4, 2.4, '#3A3060', 1.6); ell(g, 5 - (w ? Math.sin(ph) * 2 : 0), -1.5, 4, 2.4, '#3A3060', 1.6);
    // 로브: 가늘고 긴 종 모양, 자락이 흔들림
    g.beginPath(); g.moveTo(-7, -44);
    g.quadraticCurveTo(-11, -20, -14 + sway * 0.5, -3);
    g.quadraticCurveTo(-7 + sway, 1 + Math.sin(ph * 2) * 0.8, 0 + sway * 0.6, -2);
    g.quadraticCurveTo(7 + sway, 1 - Math.sin(ph * 2) * 0.8, 14 + sway * 0.5, -3);
    g.quadraticCurveTo(11, -20, 7, -44); g.closePath(); fill(g, ROBE); stroke(g);
    g.beginPath(); g.moveTo(-13 + sway * 0.5, -6); g.quadraticCurveTo(0 + sway, -2, 13 + sway * 0.5, -6); stroke(g, 2.4, TRIM);
    line(g, [[0, -42], [sway * 0.3, -6]], 1.3, ROBE_D);
    // 소매 팔 (뒤): 레벨업이면 위로
    var backA = lvK > 0 ? -2.3 * lvK + 1.9 * (1 - lvK) : 1.9;
    line(g, [[-6, -38], [-6 + Math.cos(backA) * 13, -38 + Math.sin(backA) * 13]], 6.5); line(g, [[-6, -38], [-6 + Math.cos(backA) * 13, -38 + Math.sin(backA) * 13]], 4, ROBE_D);
    // 노란 깃(스카프)
    poly(g, [[-7, -46], [7, -46], [5, -41], [-5, -41]], SCARF, 1.7);
    // 얼굴 (작은 초록 계란형) + 점 눈
    ell(g, 0, -51, 6.5, 7, GREEN, 2);
    ell(g, -2.5, -53.5, 1.6, 2.4, 'rgba(255,255,255,.55)', 0, -0.4);
    eyes(g, 0, -51, 2.8, 1.3, hurtK > 0.3);
    // 큰 모자: 넓은 챙 + 휘어진 긴 원뿔. 끝이 흔들리고, 맞으면 뒤로 밀림
    var tip = Math.sin(t * (w ? 6 : 1.8)) * (w ? 4 : 2) - hurtK * 8 + castK * 0;
    g.save(); g.translate(0, -56); g.rotate(-hurtK * 0.25);
    g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(-6, -14, 2 + tip * 0.5, -22); g.quadraticCurveTo(8 + tip, -28, 10 + tip * 1.4, -26);
    g.quadraticCurveTo(6 + tip * 0.6, -20, 9, 0); g.closePath(); fill(g, HAT); stroke(g);
    line(g, [[-8, -3], [8, -3]], 2.6, TRIM);
    ell(g, 0, 0, 17, 4.2, HAT, 2.2);
    sparkle(g, -1, -12, 2.6, HATG || '#FFE38A');
    if (HATG) line(g, [[-8, -6], [8, -6]], 1.6, HATG);
    g.restore();
    // 지팡이 + 빛 구슬 (앞 손). 공격·시전 = 앞으로 기울여 내밈, 레벨업 = 위로
    var sa = -0.08 + (castK >= 0 ? Math.sin(Math.min(1, castK) * Math.PI) * 0.55 : 0) - lvK * 0.1;
    var hx = 9, hy = -32 - lvK * 10;
    line(g, [[5, -40], [hx, hy]], 6.5); line(g, [[5, -40], [hx, hy]], 4, ROBE);
    g.save(); g.translate(hx, hy); g.rotate(sa);
    line(g, [[0, 26], [0, -26]], 4.2); line(g, [[0, 26], [0, -26]], 2.2, '#9A6A3E');
    g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(-7, -30, -3, -36); stroke(g, 2.4, '#9A6A3E');
    var glow = 0.55 + 0.25 * Math.sin(t * 5.3) + 0.12 * Math.sin(t * 13.1) + (castK >= 0 ? Math.sin(Math.min(1, castK) * Math.PI) * 0.6 : 0) + lvK * 0.7;
    var gR = 14 + glow * 6, ga = g.globalAlpha; g.globalAlpha = ga * Math.min(1, 0.55 * glow);   // 빛 일렁임 (구운 빛 그림을 크기·밝기만 바꿔 그림)
    g.drawImage(glowImg(), -gR, -31 - gR, gR * 2, gR * 2); g.globalAlpha = ga;
    ell(g, 0, -31, 4.6, 4.6, ORB, 1.8); dot(g, -1.4, -32.4, 1.4, '#FFFFFF');
    g.restore();
    if (lvK > 0.5) { sparkle(g, hx - 12, hy - 52, 4); sparkle(g, hx + 10, hy - 44, 3); }
    g.restore();
  }

  // ================= 요정 =================
  var LEAF = '#6FCF6A', LEAF_D = '#3E9A4B', WING = 'rgba(226,255,240,.72)', BOW = '#B9653A', CIRC = null;
  function fairy(g, st) {
    var t = st.t, w = st.walk;
    var hurtK = st.hurt >= 0 ? Math.sin(st.hurt * Math.PI) : 0, lv = st.lv >= 0 && st.lv < 1 ? st.lv : -1;
    var hover = st.dead ? 3 : 14 + Math.sin(t * 2.6) * 3;                               // 늘 떠 있음 (둥실)
    var flap = Math.abs(Math.cos(t * (w ? 22 : 14)));                     // 날갯짓 (걸을 땐 빠르게)
    var tilt = w ? 0.2 : Math.sin(t * 1.3) * 0.04;                        // 걸을 땐 앞으로 기울어 미끄러짐
    // 반짝이 꼬리 (비행)
    if (w) for (var i = 1; i <= 4; i++) { var tt = (t * 3 + i * 0.25) % 1; g.save(); g.globalAlpha *= (1 - tt) * 0.8; sparkle(g, -8 - tt * 22 - i * 2, -hover - 18 + Math.sin(t * 9 + i) * 4, 2.4 * (1 - tt) + 0.6, '#FFF6C8'); g.restore(); }
    g.save(); g.translate(0, -hover);
    g.rotate(tilt - hurtK * 0.9);
    g.translate(-hurtK * 5, 0);
    if (lv >= 0) { var cz = Math.cos(lv * TAU * 1.5); g.translate(0, -Math.sin(lv * Math.PI) * 10); g.scale((cz < 0 ? -1 : 1) * (0.3 + 0.7 * Math.abs(cz)), 1); }   // 레벨업: 솟아오르며 맴돌기 (납작해져 사라지지 않게 30% 이상)
    // 날개 (몸 뒤, 위 큰 것 + 아래 작은 것, 좌우 두 쌍)
    var fx = 0.3 + flap * 0.7;
    g.save(); g.translate(-2, -24);
    g.save(); g.scale(fx, 1); ell(g, -11, -6, 12, 6.5, WING, 1.6, -0.55); ell(g, -9, 5, 8, 4.5, WING, 1.4, 0.45); g.restore();
    g.save(); g.scale(fx * 0.85, 1); ell(g, 11, -6, 12, 6.5, WING, 1.6, 0.55); ell(g, 9, 5, 8, 4.5, WING, 1.4, -0.45); g.restore();
    g.restore();
    // 다리 (대롱대롱)
    var dang = Math.sin(t * 3.1) * 2;
    line(g, [[-2.5, -10], [-3.5 + dang * 0.4, -2]], 2.4); line(g, [[2.5, -10], [3 - dang * 0.4, -3]], 2.4);
    // 잎 옷 (아래로 뾰족한 잎)
    g.beginPath(); g.moveTo(-7, -24); g.quadraticCurveTo(-8, -12, 0, -7); g.quadraticCurveTo(8, -12, 7, -24); g.closePath(); fill(g, LEAF); stroke(g);
    line(g, [[0, -23], [0, -9]], 1.2, LEAF_D); line(g, [[0, -17], [-3.5, -20]], 1, LEAF_D); line(g, [[0, -14], [3.5, -17]], 1, LEAF_D);
    // 노란 스카프
    poly(g, [[-5.5, -26], [5.5, -26], [4, -22.5], [-4, -22.5]], SCARF, 1.5);
    poly(g, [[-4, -24], [-10, -20 + Math.sin(t * 5) * 1.5], [-6, -19], [-2, -23]], SCARF_D, 1.3);
    // 머리: 뾰족 귀 + 초록 얼굴 + 잎 머리카락
    poly(g, [[-7, -33], [-13, -38], [-6.5, -29]], GREEN, 1.6); poly(g, [[7, -33], [13, -38], [6.5, -29]], GREEN, 1.6);
    ell(g, 0, -32, 7.2, 6.8, GREEN, 2);
    g.save(); g.translate(0, -38); g.rotate(Math.sin(t * 2.2) * 0.12);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-9, -6, -5, -12); g.quadraticCurveTo(-1, -6, 0, 0); fill(g, LEAF_D); stroke(g, 1.5);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(7, -4, 8, -10); g.quadraticCurveTo(2, -6, 0, 0); fill(g, LEAF); stroke(g, 1.5);
    g.restore();
    ell(g, -2.8, -34.5, 1.6, 2.2, 'rgba(255,255,255,.55)', 0, -0.4);
    if (CIRC) { g.beginPath(); g.ellipse(0, -36, 7.6, 2.2, 0, Math.PI, TAU); stroke(g, 1.8, '#C9A86A'); ell(g, 0, -38.2, 1.9, 1.9, CIRC, 1.1); }   // 투구 장비 = 작은 머리띠 + 등급색 보석
    eyes(g, 0, -31.5, 2.8, 1.3, hurtK > 0.3);
    // 활 (앞). 공격 = 시위를 뒤로 당겼다 놓음
    var pull = 0, arrow = false;
    if (st.atk >= 0) { if (st.atk < 0.65) { pull = ease(st.atk / 0.65); arrow = true; } else pull = (1 - ease((st.atk - 0.65) / 0.12)) * 0.2; }
    if (st.cast >= 0) { pull = Math.sin(Math.min(1, st.cast) * Math.PI); arrow = true; }
    var bx = 10, by = -20;
    g.beginPath(); g.moveTo(bx, by - 11); g.quadraticCurveTo(bx + 9, by, bx, by + 11); stroke(g, 4.2); g.beginPath(); g.moveTo(bx, by - 11); g.quadraticCurveTo(bx + 9, by, bx, by + 11); stroke(g, 2.2, BOW);
    var sx = bx - pull * 8;
    line(g, [[bx, by - 11], [sx, by], [bx, by + 11]], 1.1, '#F6EEDB');
    line(g, [[3, -24], [sx, by]], 2.6); line(g, [[3, -24], [sx, by]], 1.4, GREEN);    // 시위 당기는 팔
    if (arrow) { line(g, [[sx, by], [bx + 12, by]], 1.8, '#8A5A3A'); g.beginPath(); g.moveTo(bx + 15, by); g.lineTo(bx + 11, by - 2.5); g.lineTo(bx + 11, by + 2.5); g.closePath(); fill(g, '#E8EEF3'); stroke(g, 1.2); }
    if (lv >= 0) { sparkle(g, -12, -46, 3.5); sparkle(g, 13, -44, 3); }
    g.restore();
    return hover;
  }

  var DRAW = { knight: knight, mage: mage, fairy: fairy };
  function draw(g, cls, x, feetY, st, scale, alpha) {
    var f = DRAW[cls]; if (!f) return;
    st = st || {}; scale = scale || 1;
    g.save(); g.translate(x, feetY); g.scale(scale, scale);
    if (alpha != null && alpha < 1) g.globalAlpha *= alpha;
    // 그림자 (요정은 떠 있어서 작고 옅게)
    if (st.shadow !== false) { var fy = cls === 'fairy'; g.fillStyle = 'rgba(43,33,24,' + (fy ? 0.13 : 0.22) + ')'; g.beginPath(); g.ellipse(0, 0, fy ? 9 : 15, fy ? 3 : 5, 0, 0, TAU); g.fill(); }
    if (st.dead) { g.rotate(1.35 * (st.face < 0 ? -1 : 1)); g.translate(0, cls === 'fairy' ? 8 : 0); }
    if (st.face < 0) g.scale(-1, 1);   // 새 캐릭터라 좌우 뒤집기 OK (버기 본인은 뒤집지 않음)
    var s0 = st.dead ? { t: 0, walk: false, atk: -1, cast: -1, hurt: 0.5, lv: -1, dead: true } : st;
    if (s0.atk == null) s0.atk = -1; if (s0.cast == null) s0.cast = -1; if (s0.hurt == null) s0.hurt = -1; if (s0.lv == null) s0.lv = -1;
    var restore = look(cls, st.gear);
    if (st.gear && st.gear.cape) cape(g, cls, st.gear.cape, st.t || 0, !!st.walk);
    f(g, s0);
    restore();
    g.restore();
  }
  // ---------- v0.3 7단계: 낀 장비가 그림에 보임 (무기·갑옷·투구·망토, 단계 = 모양 · 등급 = 색) ----------
  function shade(hex, f) { var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; function m(c) { return Math.max(0, Math.min(255, Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f))); } return '#' + ((1 << 24) + (m(r) << 16) + (m(gg) << 8) + m(b)).toString(16).slice(1); }
  var METAL = ['#C3CDD8', '#AEB8C4', '#949FAD', '#7C8593', '#646B78', '#55505E'];
  var ROBES = ['#5C55B8', '#4E4AA0', '#433F86', '#4A3266', '#3B2E52', '#47253A'];
  var LEAVES = ['#6FCF6A', '#5DB46A', '#4F9A63', '#43815C', '#3C6B57', '#4B5A5A'];
  function gcol(it) { var G0 = C.gear.grades[it.grade]; return G0 ? G0.color : '#9AA0A6'; }
  function look(cls, gear) {
    var saved = [STEEL, STEEL_D, STEEL_L, TABARD, BLADE, EDGE, HELM, SHIELD, ROBE, ROBE_D, TRIM, HAT, ORB, HATG, LEAF, LEAF_D, BOW, CIRC];
    if (gear) {
      var a = gear.a, w = gear.w, h = gear.helm, o = gear.off;
      if (cls === 'knight') {
        if (a) { STEEL = METAL[a.tier] || STEEL; STEEL_D = shade(STEEL, -0.25); STEEL_L = shade(STEEL, 0.35); TABARD = shade(gcol(a), -0.45); }
        if (w) { BLADE = 31 + w.tier * 2.2 + (w.enh || 0) * 0.4; EDGE = w.grade >= 1 ? gcol(w) : null; }
        if (h) HELM = { t: h.tier, g: h.grade, c: gcol(h) };
        if (o) SHIELD = shade(gcol(o), -0.25);
      } else if (cls === 'mage') {
        if (a) { ROBE = ROBES[a.tier] || ROBE; ROBE_D = shade(ROBE, -0.25); TRIM = a.grade >= 1 ? gcol(a) : TRIM; }
        if (w) ORB = w.grade >= 1 ? gcol(w) : ORB;
        if (h) { HAT = shade(ROBES[h.tier] || HAT, -0.1); HATG = gcol(h); }
      } else if (cls === 'fairy') {
        if (a) { LEAF = LEAVES[a.tier] || LEAF; LEAF_D = shade(LEAF, -0.3); }
        if (w) BOW = w.grade >= 1 ? shade(gcol(w), -0.2) : ['#B9653A', '#A0582F', '#8A4C2A', '#6E3F26', '#5A3424', '#4A2C26'][w.tier] || BOW;
        if (h) CIRC = gcol(h);
      }
    }
    return function () {
      STEEL = saved[0]; STEEL_D = saved[1]; STEEL_L = saved[2]; TABARD = saved[3]; BLADE = saved[4]; EDGE = saved[5]; HELM = saved[6]; SHIELD = saved[7];
      ROBE = saved[8]; ROBE_D = saved[9]; TRIM = saved[10]; HAT = saved[11]; ORB = saved[12]; HATG = saved[13]; LEAF = saved[14]; LEAF_D = saved[15]; BOW = saved[16]; CIRC = saved[17];
    };
  }
  /** 망토: 어깨에서 내려오는 천 (몸 뒤에 먼저 그림), 등급색을 어둡게 + 단으로 등급색 */
  function cape(g, cls, it, t, walk) {
    var c = shade(gcol(it), -0.5), tr = gcol(it), sw = Math.sin(t * (walk ? 7 : 1.5)) * (walk ? 3 : 1);
    var top = cls === 'knight' ? -52 : cls === 'mage' ? -44 : -40, bot = cls === 'knight' ? -12 : cls === 'mage' ? -8 : -18, wT = cls === 'fairy' ? 6 : 12, wB = cls === 'fairy' ? 9 : 18 + it.tier;
    if (cls === 'fairy') { g.save(); g.translate(0, -(14 + Math.sin(t * 2.6) * 3)); }
    g.beginPath(); g.moveTo(-wT, top); g.lineTo(wT, top); g.quadraticCurveTo(wB * 0.8, (top + bot) / 2, wB - sw, bot); g.lineTo(-wB - sw, bot); g.quadraticCurveTo(-wB * 0.8, (top + bot) / 2, -wT, top); g.closePath(); fill(g, c); stroke(g, 1.8);
    line(g, [[-wB - sw + 1, bot - 2], [wB - sw - 1, bot - 2]], 1.8, tr);
    if (cls === 'fairy') g.restore();
  }
  G.heroes = { draw: draw, HEIGHT: HEIGHT, look: look };
})();

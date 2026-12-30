/* 그림: 아침 하늘 태엽 장난감 공중전. 버기 비행기, 윙맨, 태엽 군단, 보스 4종, 탄, 아이템, 배경 3겹.
 * 모든 외곽선 #1A2233. 적 금속 #7A5CE0/#4A3A8C. 버기(초록)는 sprites 의 구운 그림을 그대로 쓰고 모양은 손대지 않는다
 * (비행기·캐노피·고글·스카프 꼬리는 소품). */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette, SW = C.W, SH = C.H;
  var PI = Math.PI, TAU = PI * 2;
  var INK = P.ink, CREAM = P.cream, MET = P.metal, METD = P.metalDark;
  var FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function ol(c, lw) { c.lineWidth = lw || 2; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  function fillOl(c, col, lw) { c.fillStyle = col; c.fill(); ol(c, lw); }
  function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function eyes(c, y, gap, r, t, look) {
    var blink = (t % 3.3) < 0.1;
    c.fillStyle = '#fff';
    ell(c, -gap, y, r, blink ? r * 0.2 : r); c.fill(); ol(c, 1.4);
    ell(c, gap, y, r, blink ? r * 0.2 : r); c.fill(); ol(c, 1.4);
    if (!blink) { c.fillStyle = INK; circle(c, -gap, y + r * 0.35 * (look || 1), r * 0.5); c.fill(); circle(c, gap, y + r * 0.35 * (look || 1), r * 0.5); c.fill(); }
  }
  function keyShape(c, x, y, s, a) { // 태엽 열쇠
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    c.beginPath(); c.rect(-1.5, -9, 3, 9); fillOl(c, CREAM, 1.6);
    ell(c, -4.5, -11, 4, 3); fillOl(c, CREAM, 1.6);
    ell(c, 4.5, -11, 4, 3); fillOl(c, CREAM, 1.6);
    c.restore();
  }
  function gearPath(c, r, teeth, ri) {
    c.beginPath();
    for (var i = 0; i < teeth * 2; i++) {
      var a = i / (teeth * 2) * TAU, rad = i % 2 ? r * 0.78 : r;
      var a2 = (i + 1) / (teeth * 2) * TAU;
      c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); c.lineTo(Math.cos(a2) * rad, Math.sin(a2) * rad);
    }
    c.closePath();
    if (ri) { c.moveTo(ri, 0); c.arc(0, 0, ri, 0, TAU, true); }
  }
  function gear(c, x, y, r, a, col) {
    c.save(); c.translate(x, y); c.rotate(a);
    gearPath(c, r, 8, r * 0.35); c.fillStyle = col; c.fill('evenodd'); ol(c, 1.5);
    c.restore();
  }

  /* ───────── 버기 비행기 ───────── */
  function plane(c, x, y, t, bank, alpha) {
    c.save(); c.translate(x, y);
    if (alpha < 1) c.globalAlpha = alpha;
    var sx = 1 - Math.min(0.18, Math.abs(bank) * 0.18);
    // 날개
    c.save(); c.scale(sx, 1);
    rr(c, -34, -2, 68, 14, 7); fillOl(c, CREAM, 2);
    c.fillStyle = '#FF6F61'; rr(c, -34, -2, 10, 14, 6); c.fill(); rr(c, 24, -2, 10, 14, 6); c.fill();
    rr(c, -34, -2, 68, 14, 7); ol(c, 2);
    // 꼬리날개
    rr(c, -14, 20, 28, 8, 4); fillOl(c, CREAM, 2);
    c.restore();
    // 몸통
    rr(c, -12, -22, 24, 48, 12); fillOl(c, CREAM, 2);
    c.fillStyle = '#FF6F61'; c.beginPath(); c.rect(-12, 12, 24, 4); c.fill();
    rr(c, -12, -22, 24, 48, 12); ol(c, 2);
    // 코 + 프로펠러
    ell(c, 0, -22, 6, 4); fillOl(c, '#FF6F61', 1.8);
    c.save(); c.globalAlpha *= 0.5; c.fillStyle = '#fff';
    ell(c, 0, -26, 15 * Math.abs(Math.cos(t * 40)) + 3, 2.4); c.fill(); c.restore();
    circle(c, 0, -26, 2.2); fillOl(c, INK === '#1A2233' ? '#FFD23F' : '#FFD23F', 1.2);
    // 노란 스카프 꼬리: 캐노피에서 뒤(아래)로 펄럭임
    c.save();
    c.beginPath();
    c.moveTo(-3, 6);
    for (var i = 0; i <= 8; i++) { var yy = 8 + i * 5, xx = 5 + Math.sin(t * 13 - i * 0.8) * (1 + i * 0.8) - bank * i * 1.6; c.lineTo(xx - 3 + i * 0.3, yy); }
    for (var j = 8; j >= 0; j--) { var yy2 = 8 + j * 5, xx2 = 5 + Math.sin(t * 13 - j * 0.8) * (1 + j * 0.8) - bank * j * 1.6; c.lineTo(xx2 + 3 - j * 0.3, yy2 + 1); }
    c.closePath(); fillOl(c, P.scarf, 1.6);
    c.restore();
    // 캐노피 + 버기
    c.save();
    circle(c, 0, -3, 12.5); c.fillStyle = 'rgba(214,240,255,0.55)'; c.fill();
    c.clip();
    G.sprites.drawAtHead(c, 'buggi', 0, -5.5, 0, 1, 1);
    // 고글 (소품): 이마 위 렌즈 두 개 + 끈
    c.strokeStyle = '#7A4A2A'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6.2, -9.8); c.quadraticCurveTo(0, -12.6, 6.2, -9.8); c.stroke();
    circle(c, -2.8, -11.2, 2.1); c.fillStyle = '#BDEBFF'; c.fill(); c.lineWidth = 1; c.strokeStyle = INK; c.stroke();
    circle(c, 2.8, -11.2, 2.1); c.fill(); c.stroke();
    c.restore();
    // 유리 반짝임 + 테두리
    c.save(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2; c.beginPath(); c.arc(0, -3, 9.5, PI * 1.15, PI * 1.45); c.stroke(); c.restore();
    circle(c, 0, -3, 12.5); ol(c, 2);
    c.restore();
  }

  function wingman(c, kind, x, y, t) {
    c.save(); c.translate(x, y);
    rr(c, -16, 2, 32, 8, 4); fillOl(c, CREAM, 1.6);
    c.save(); c.globalAlpha *= 0.5; c.fillStyle = '#fff'; ell(c, 0, -12, 9 * Math.abs(Math.cos(t * 38)) + 2, 1.8); c.fill(); c.restore();
    circle(c, 0, -1, 9.5); c.fillStyle = 'rgba(214,240,255,0.55)'; c.fill();
    c.save(); circle(c, 0, -1, 9.5); c.clip();
    G.sprites.drawAtHead(c, kind, 0, -2.5, 0, 1, 1);
    c.restore();
    circle(c, 0, -1, 9.5); ol(c, 1.6);
    c.restore();
  }

  /* ───────── 적: 마을(town) / 바다(sea) 모습 ───────── */
  var ENEMY_ART = {
    town: {
      beetle: function (c, e, t) {
        c.save(); c.globalAlpha *= 0.55; c.fillStyle = '#fff';
        ell(c, -13, -2, 9, 4 + Math.abs(Math.sin(t * 30)) * 3, -0.4); c.fill(); ell(c, 13, -2, 9, 4 + Math.abs(Math.sin(t * 30)) * 3, 0.4); c.fill(); c.restore();
        ell(c, 0, 0, 12, 13); fillOl(c, MET, 2);
        c.beginPath(); c.moveTo(0, -12); c.lineTo(0, 9); c.strokeStyle = METD; c.lineWidth = 2; c.stroke();
        keyShape(c, 0, -10, 0.8, Math.sin(t * 6) * 0.6);
        eyes(c, 6, 4.5, 3, t, 1);
      },
      kite: function (c, e, t) {
        c.beginPath(); c.moveTo(0, 14); for (var i = 1; i < 5; i++) c.lineTo(Math.sin(t * 8 + i) * 4, 14 - i * 7); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
        c.beginPath(); c.moveTo(0, -13); c.lineTo(13, 0); c.lineTo(0, 14); c.lineTo(-13, 0); c.closePath(); fillOl(c, CREAM, 2);
        c.beginPath(); c.moveTo(0, -13); c.lineTo(13, 0); c.lineTo(0, 0); c.closePath(); c.fillStyle = MET; c.fill();
        c.beginPath(); c.moveTo(0, 14); c.lineTo(-13, 0); c.lineTo(0, 0); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(0, -13); c.lineTo(13, 0); c.lineTo(0, 14); c.lineTo(-13, 0); c.closePath(); ol(c, 2);
        eyes(c, 2, 4, 2.6, t, 1);
      },
      umbrella: function (c, e, t) {
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 15); c.quadraticCurveTo(0, 19, 4, 18); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
        c.beginPath(); c.moveTo(-17, 3); c.quadraticCurveTo(-16, -15, 0, -15); c.quadraticCurveTo(16, -15, 17, 3);
        for (var i = 3; i >= -3; i--) c.quadraticCurveTo(i * 5 + 2.5, -1, i * 5 - 0.6, 3);
        c.closePath(); fillOl(c, MET, 2);
        c.fillStyle = CREAM; c.beginPath(); c.moveTo(0, -15); c.quadraticCurveTo(5, -8, 5, 2); c.lineTo(-5, 2); c.quadraticCurveTo(-5, -8, 0, -15); c.fill();
        c.save(); c.globalAlpha *= 0.6; c.fillStyle = '#fff'; ell(c, 0, -18, 12 * Math.abs(Math.cos(t * 30)) + 2, 2); c.fill(); c.restore();
        eyes(c, -5, 5, 2.6, t, 1);
      },
      carrier: function (c, e, t) {
        c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(4, 8, 0, 12); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
        ell(c, 0, -8, 12, 13); fillOl(c, '#FF8FA3', 2);
        c.fillStyle = 'rgba(255,255,255,0.7)'; ell(c, -4, -13, 3, 5, 0.4); c.fill();
        rr(c, -8, 11, 16, 12, 3); fillOl(c, CREAM, 1.8);
        var cols = [P.red, P.blue, P.green], k = Math.floor(t * 2) % 3;
        c.fillStyle = cols[k]; c.fillRect(-1.5, 11, 3, 12); c.fillRect(-8, 15.5, 16, 3);
        rr(c, -8, 11, 16, 12, 3); ol(c, 1.8);
      },
      spinner: function (c, e, t) {
        c.save(); c.rotate(Math.sin(t * 3) * 0.08);
        c.beginPath(); c.moveTo(-17, -4); c.quadraticCurveTo(0, -16, 17, -4); c.lineTo(0, 17); c.closePath(); fillOl(c, MET, 2);
        c.save(); c.clip();
        c.fillStyle = METD; var o = (t * 40) % 12;
        for (var i = -3; i < 4; i++) { c.beginPath(); c.rect(i * 12 + o - 3, -20, 5, 40); c.fill(); }
        c.restore();
        c.beginPath(); c.moveTo(-17, -4); c.quadraticCurveTo(0, -16, 17, -4); c.lineTo(0, 17); c.closePath(); ol(c, 2);
        rr(c, -3, -18, 6, 8, 2); fillOl(c, CREAM, 1.6);
        eyes(c, 0, 5, 2.8, t, 1);
        c.restore();
      }
    },
    sea: {
      beetle: function (c, e, t) { // 태엽 꽃게
        var w = Math.sin(t * 10) * 0.3;
        c.save(); c.translate(-12, -4); c.rotate(-0.5 + w); ell(c, -4, 0, 6, 4.5); fillOl(c, MET, 1.8); c.restore();
        c.save(); c.translate(12, -4); c.rotate(0.5 - w); ell(c, 4, 0, 6, 4.5); fillOl(c, MET, 1.8); c.restore();
        ell(c, 0, 2, 13, 10); fillOl(c, MET, 2);
        c.fillStyle = METD; ell(c, 0, 6, 8, 3); c.fill();
        keyShape(c, 0, -6, 0.7, Math.sin(t * 6) * 0.6);
        eyes(c, 2, 4.5, 2.8, t, 1);
      },
      kite: function (c, e, t) { // 종이 갈매기
        var f = Math.sin(t * 9) * 4;
        c.beginPath(); c.moveTo(-17, -4 + f); c.quadraticCurveTo(-8, -10, 0, -1); c.quadraticCurveTo(8, -10, 17, -4 + f); c.lineTo(9, 2); c.lineTo(0, 4); c.lineTo(-9, 2); c.closePath(); fillOl(c, '#FFFFFF', 2);
        c.fillStyle = MET; c.beginPath(); c.moveTo(-17, -4 + f); c.lineTo(-12, -6 + f * 0.6); c.lineTo(-11, -1); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(17, -4 + f); c.lineTo(12, -6 + f * 0.6); c.lineTo(11, -1); c.closePath(); c.fill();
        ell(c, 0, 4, 5, 7); fillOl(c, '#fff', 1.8);
        c.beginPath(); c.moveTo(-2, 10); c.lineTo(0, 14); c.lineTo(2, 10); fillOl(c, P.orange, 1.2);
        eyes(c, 5, 2.4, 1.8, t, 1);
      },
      umbrella: function (c, e, t) { // 부표 포대
        rr(c, -14, -14, 28, 26, 10); c.save(); c.clip();
        c.fillStyle = CREAM; c.fillRect(-14, -14, 28, 26); c.fillStyle = MET; c.fillRect(-14, -6, 28, 8); c.fillRect(-14, 8, 28, 6);
        c.restore(); rr(c, -14, -14, 28, 26, 10); ol(c, 2);
        rr(c, -4, -21, 8, 8, 3); fillOl(c, (t % 1) < 0.5 ? P.gold : CREAM, 1.6);
        rr(c, -3, 10, 6, 9, 2); fillOl(c, METD, 1.6);
        eyes(c, -2, 5, 2.6, t, 1);
      },
      carrier: function (c, e, t) { // 병편지 풍선
        c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(-4, 8, 0, 11); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
        ell(c, 0, -8, 12, 13); fillOl(c, '#9FE4FF', 2);
        c.fillStyle = 'rgba(255,255,255,0.7)'; ell(c, -4, -13, 3, 5, 0.4); c.fill();
        rr(c, -5, 10, 10, 15, 4); fillOl(c, 'rgba(159,255,216,0.9)', 1.8);
        var cols = [P.red, P.blue, P.green]; c.fillStyle = cols[Math.floor(t * 2) % 3]; c.fillRect(-3, 15, 6, 7);
        rr(c, -2.5, 8, 5, 3, 1); fillOl(c, '#B07A4A', 1.2);
      },
      spinner: function (c, e, t) { // 소라 팽이
        c.save(); c.rotate(t * 2.5);
        circle(c, 0, 0, 16); fillOl(c, CREAM, 2);
        c.beginPath(); for (var i = 0; i < 40; i++) { var a = i * 0.45, r = 15 - i * 0.36; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.strokeStyle = MET; c.lineWidth = 3; c.stroke();
        c.restore();
        eyes(c, 3, 5, 2.8, t, 1);
      }
    }
  };

  /* 적은 8프레임(0.4초 고리)으로 미리 구워 drawImage 만 (최대 부하 40마리에서도 가볍게) */
  var sprCache = {}, sprScale = 0, FR = 8, BOX = 48;
  function enemyFrame(ground, type, f, px) {
    if (px !== sprScale) { sprCache = {}; sprScale = px; }
    var key = ground + type + f, cv = sprCache[key];
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(BOX * px);
      var g = cv.getContext('2d'); g.scale(px, px); g.translate(BOX / 2, BOX / 2);
      ENEMY_ART[ground][type](g, null, 0.6 + f * 0.05);
      sprCache[key] = cv;
    }
    return cv;
  }
  function enemy(c, e, ground, t, px) {
    var f = Math.floor((t + e.id * 0.37) * 20) % FR;
    c.drawImage(enemyFrame(ground, e.type, f, px), e.x - BOX / 2, e.y - BOX / 2, BOX, BOX);
    if (e.hitT > 0) { c.fillStyle = 'rgba(255,255,255,0.5)'; circle(c, e.x, e.y, e.r); c.fill(); }
  }
  /* 톱니 파티클도 색마다 한 번 구움 */
  var gearCache = {}, gearScale = 0;
  function gearSprite(c, x, y, r, a, col, px) {
    if (px !== gearScale) { gearCache = {}; gearScale = px; }
    var cv = gearCache[col];
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(24 * px);
      var g = cv.getContext('2d'); g.scale(px, px); gear(g, 12, 12, 10, 0, col); gearCache[col] = cv;
    }
    var k = r / 10;
    c.save(); c.translate(x, y); c.rotate(a); c.drawImage(cv, -12 * k, -12 * k, 24 * k, 24 * k); c.restore();
  }

  /* ───────── 보스 ───────── */
  var BOSS_TINT = ['#7A5CE0', '#7A5CE0', '#5C8FE0', '#9A5CE0', '#C08A2A', '#D05C9A', '#5C6E8C', '#4FA8E0', '#3A8F90', '#E070B0', '#8A4AC0', '#2A3A8C'];

  function partBroken(c, x, y, r, t) {
    circle(c, x, y, r * 0.7); fillOl(c, '#3A3550', 1.6);
    c.save(); c.globalAlpha *= 0.4 + 0.2 * Math.sin(t * 5); c.fillStyle = '#9A98A8'; circle(c, x + Math.sin(t * 2) * 3, y - r * 0.9 - (t * 12) % 8, r * 0.5); c.fill(); c.restore();
  }
  function hpRing(c, x, y, r, q) {
    if (q.hp >= q.max) return;
    c.beginPath(); c.arc(x, y, r + 4, -PI / 2, -PI / 2 + TAU * Math.max(0, q.hp / q.max)); c.strokeStyle = P.gold; c.lineWidth = 2.5; c.stroke();
  }

  var BOSS_ART = {
    whale: function (c, b, t, m) {
      // 꼬리 + 프로펠러 (위쪽)
      c.beginPath(); c.moveTo(-6, -26); c.quadraticCurveTo(-22, -50, -30, -44); c.quadraticCurveTo(-14, -36, 0, -30); c.quadraticCurveTo(14, -36, 30, -44); c.quadraticCurveTo(22, -50, 6, -26); c.closePath(); fillOl(c, m, 2);
      // 지느러미
      ell(c, -62, 6, 14, 6, 0.5); fillOl(c, m, 2); ell(c, 62, 6, 14, 6, -0.5); fillOl(c, m, 2);
      // 몸
      ell(c, 0, 0, 64, 31); fillOl(c, m, 2.4);
      c.save(); ell(c, 0, 0, 64, 31); c.clip();
      c.fillStyle = CREAM; ell(c, 0, 26, 56, 20); c.fill();
      c.strokeStyle = 'rgba(26,34,51,0.25)'; c.lineWidth = 2; for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 16 - 8, 10); c.lineTo(i * 16 - 8, 40); c.stroke(); }
      c.restore();
      ell(c, 0, 0, 64, 31); ol(c, 2.4);
      // 비행선 띠
      c.beginPath(); c.moveTo(-60, -8); c.quadraticCurveTo(0, -18, 60, -8); c.strokeStyle = P.gold; c.lineWidth = 3; c.stroke();
      // 물뿜는 구멍
      ell(c, 0, -20, 6, 3); fillOl(c, METD, 1.5);
      // 얼굴
      eyes(c, 10, 22, 5, t, 1);
      c.beginPath(); c.arc(0, 17, 8, 0.2, PI - 0.2); ol(c, 2);
      c.fillStyle = 'rgba(255,143,163,0.6)'; ell(c, -32, 18, 6, 3); c.fill(); ell(c, 32, 18, 6, 3); c.fill();
    },
    factory: function (c, b, t, m) {
      // 구름 받침
      c.fillStyle = '#fff';
      var puffs = [[-70, 22, 22], [-40, 34, 24], [0, 38, 26], [40, 34, 24], [70, 22, 22], [-84, 4, 16], [84, 4, 16]];
      for (var i = 0; i < puffs.length; i++) { circle(c, puffs[i][0], puffs[i][1], puffs[i][2]); c.fill(); }
      for (i = 0; i < puffs.length; i++) { circle(c, puffs[i][0], puffs[i][1], puffs[i][2]); ol(c, 2); }
      c.fillStyle = '#fff'; ell(c, 0, 26, 80, 18); c.fill();
      // 공장 건물
      rr(c, -66, -42, 132, 70, 12); fillOl(c, m, 2.4);
      c.fillStyle = METD; rr(c, -66, -42, 132, 14, 10); c.fill(); rr(c, -66, -42, 132, 70, 12); ol(c, 2.4);
      // 큰 톱니 두 개
      gear(c, -40, -6, 17, t * 1.2, P.gold); gear(c, 40, -6, 17, -t * 1.2, P.gold);
      // 창문 + 얼굴
      rr(c, -16, -18, 32, 26, 8); fillOl(c, CREAM, 2);
      eyes(c, -6, 7, 3.6, t, 1);
      c.beginPath(); c.moveTo(-7, 3); c.lineTo(7, 3); ol(c, 2);
    },
    kettle: function (c, b, t, m) {
      ell(c, 0, 4, 52, 40); fillOl(c, m, 2.4);
      c.save(); ell(c, 0, 4, 52, 40); c.clip(); c.fillStyle = METD; c.fillRect(-60, 28, 120, 20); c.restore(); ell(c, 0, 4, 52, 40); ol(c, 2.4);
      ell(c, 0, -32, 26, 8); fillOl(c, METD, 2);
      circle(c, 0, -41, 6); fillOl(c, P.gold, 2);
      // 번개 무늬
      c.beginPath(); c.moveTo(-6, -20); c.lineTo(4, -20); c.lineTo(-1, -10); c.lineTo(7, -10); c.lineTo(-6, 6); c.lineTo(-1, -6); c.lineTo(-8, -6); c.closePath(); fillOl(c, P.gold, 1.6);
      eyes(c, 14, 18, 5, t, 1);
      c.beginPath(); c.arc(0, 24, 6, 0.3, PI - 0.3); ol(c, 2);
      // 김
      c.save(); c.globalAlpha *= 0.5; c.fillStyle = '#fff'; circle(c, Math.sin(t * 2) * 4, -54 - (t * 20) % 10, 7); c.fill(); c.restore();
    },
    lighthouse: function (c, b, t, m) {
      // 돌 요새 고리
      circle(c, 0, 8, 58); fillOl(c, CREAM, 2.4);
      c.strokeStyle = 'rgba(26,34,51,0.25)'; c.lineWidth = 2;
      for (var i = 0; i < 12; i++) { var a = i / 12 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 44, 8 + Math.sin(a) * 44); c.lineTo(Math.cos(a) * 58, 8 + Math.sin(a) * 58); c.stroke(); }
      // 탑
      circle(c, 0, 4, 40); fillOl(c, m, 2.4);
      c.save(); circle(c, 0, 4, 40); c.clip(); c.fillStyle = CREAM; c.fillRect(-40, -12, 80, 10); c.fillRect(-40, 14, 80, 10); c.restore(); circle(c, 0, 4, 40); ol(c, 2.4);
      // 도는 불빛
      c.save(); c.translate(0, -10); c.rotate(t * 1.6);
      c.globalAlpha *= 0.35; c.fillStyle = '#FFF6A0';
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 90, -0.25, 0.25); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 90, PI - 0.25, PI + 0.25); c.closePath(); c.fill();
      c.restore();
      circle(c, 0, -10, 13); fillOl(c, P.gold, 2);
      eyes(c, 16, 12, 4, t, 1);
    }
  };

  var PART_ART = {
    gun: function (c, x, y, r, t, b) { // 포탑: 기체를 향해 도는 포신
      var a = Math.atan2(b.py - y, b.px - x);
      c.save(); c.translate(x, y); c.rotate(a);
      rr(c, 2, -4, r + 6, 8, 3); fillOl(c, METD, 1.8);
      c.restore();
      circle(c, x, y, r * 0.85); fillOl(c, P.gold, 2);
      circle(c, x, y, r * 0.35); fillOl(c, METD, 1.4);
    },
    key: function (c, x, y, r, t) { keyShape(c, x, y, 1.5, PI / 2 + Math.sin(t * 3) * 0.2 + t * 2); circle(c, x, y, 4); fillOl(c, METD, 1.4); },
    chimney: function (c, x, y, r, t) {
      rr(c, x - r * 0.8, y - r * 1.3, r * 1.6, r * 1.8, 4); fillOl(c, '#B05A4A', 2);
      ell(c, x, y + r * 0.5, r * 0.85, r * 0.45); fillOl(c, '#3A2A2A', 1.8);
      c.save(); c.globalAlpha *= 0.55; c.fillStyle = '#E8E4F0'; circle(c, x + Math.sin(t * 3 + x) * 3, y + r + 4 + (t * 18) % 10, 5); c.fill(); c.restore();
    },
    lid: function (c, x, y, r, t) { // 손잡이
      c.beginPath(); c.arc(x, y, r, PI * 0.5, PI * 1.5); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.strokeStyle = P.gold; c.lineWidth = 5; c.stroke();
      circle(c, x, y, 5); fillOl(c, P.gold, 1.6);
    }
  };

  function boss(c, b, t, stageNo, px, py) {
    var m = BOSS_TINT[(stageNo - 1) % 12];
    c.save(); c.translate(b.x, b.y);
    if (b.dead) { c.globalAlpha = Math.max(0, 1 - (b.deadT || 0) / 1.4); c.rotate(Math.sin((b.deadT || 0) * 20) * 0.05); }
    BOSS_ART[b.id](c, b, t, m);
    if (b.hitT > 0 || b.inv > 0 && Math.floor(t * 12) % 2) { c.fillStyle = 'rgba(255,255,255,0.3)'; ell(c, 0, 0, b.hw, b.hh); c.fill(); }
    c.restore();
    var ctx2 = { px: px, py: py };
    for (var i = 0; i < b.parts.length; i++) {
      var q = b.parts[i], x = b.x + q.dx, y = b.y + q.dy;
      if (!q.alive) { if (!b.dead) partBroken(c, x, y, q.r, t); continue; }
      c.save();
      PART_ART[q.role](c, x, y, q.r, t, ctx2);
      if (q.hitT > 0) { c.globalAlpha = 0.5; c.fillStyle = '#fff'; circle(c, x, y, q.r); c.fill(); }
      c.restore();
      hpRing(c, x, y, q.r, q);
    }
  }

  /* ───────── 탄 (미리 구움) ───────── */
  var bulletCache = {}, cacheScale = 0;
  function bakeBullets(px) {
    cacheScale = px; bulletCache = {};
    var cols = [P.magenta, P.orange];
    for (var col = 0; col < 2; col++) {
      // 동그라미: 지름 11, 흰 심 + 2px 외곽선
      var r = 5.5, s = Math.ceil((r * 2 + 4) * px), cv = document.createElement('canvas'); cv.width = cv.height = s;
      var g = cv.getContext('2d'); g.scale(px, px); g.translate(r + 2, r + 2);
      circle(g, 0, 0, r); g.fillStyle = cols[col]; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      circle(g, 0, 0, r * 0.48); g.fillStyle = '#fff'; g.fill();
      bulletCache['r' + col] = { cv: cv, w: r * 2 + 4 };
      // 쌀알: 9 x 15
      var rw = 4.5, rh = 7.5, s2w = Math.ceil((rw * 2 + 4) * px), s2h = Math.ceil((rh * 2 + 4) * px), cv2 = document.createElement('canvas'); cv2.width = s2w; cv2.height = s2h;
      var g2 = cv2.getContext('2d'); g2.scale(px, px); g2.translate(rw + 2, rh + 2);
      ell(g2, 0, 0, rw, rh); g2.fillStyle = cols[col]; g2.fill(); g2.lineWidth = 2; g2.strokeStyle = INK; g2.stroke();
      ell(g2, 0, 0, rw * 0.42, rh * 0.5); g2.fillStyle = '#fff'; g2.fill();
      bulletCache['s' + col] = { cv: cv2, w: rw * 2 + 4, h: rh * 2 + 4 };
    }
  }
  function ebullets(c, eb, px) {
    if (px !== cacheScale) bakeBullets(px);
    var a = eb.a, R0 = bulletCache.r0, R1 = bulletCache.r1, S0 = bulletCache.s0, S1 = bulletCache.s1;
    for (var i = 0; i < a.length; i++) {
      var b = a[i];
      if (!b.on) continue;
      if (b.shape === 0) { var im = b.col ? R1 : R0; c.drawImage(im.cv, b.x - im.w / 2, b.y - im.w / 2, im.w, im.w); }
      else {
        var sm = b.col ? S1 : S0;
        c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx) - PI / 2);
        c.drawImage(sm.cv, -sm.w / 2, -sm.h / 2, sm.w, sm.h); c.restore();
      }
    }
  }
  function pbullets(c, pb) {
    var a = pb.a;
    c.lineCap = 'round';
    for (var i = 0; i < a.length; i++) {
      var b = a[i];
      if (!b.on) continue;
      if (b.kind === 0) {
        c.strokeStyle = b.col ? 'rgba(255,246,160,0.85)' : 'rgba(159,255,216,0.85)'; c.lineWidth = 2.2;
        var vx = b.vx / 640 * b.h / 2, vy = b.vy / 640 * b.h / 2;
        c.beginPath(); c.moveTo(b.x - vx, b.y - vy); c.lineTo(b.x + vx, b.y + vy); c.stroke();
      } else if (b.kind === 1) {
        c.fillStyle = 'rgba(159,255,216,0.45)'; c.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
        c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(b.x - b.w / 6, b.y - b.h / 2, b.w / 3, b.h);
      } else if (b.kind === 2) {
        var an = Math.atan2(b.vy, b.vx);
        c.save(); c.translate(b.x, b.y); c.rotate(an);
        c.fillStyle = 'rgba(159,255,216,0.9)'; c.beginPath(); c.moveTo(6, 0); c.lineTo(-4, -3); c.lineTo(-4, 3); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(159,255,216,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, 0); c.lineTo(-14, 0); c.stroke();
        c.restore();
      } else if (b.kind === 3) {
        circle(c, b.x, b.y, 3.5); c.fillStyle = 'rgba(255,246,160,0.9)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(159,255,216,0.9)'; c.stroke();
      } else {
        circle(c, b.x, b.y, 5); c.fillStyle = 'rgba(240,236,250,0.9)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,246,160,0.9)'; c.stroke();
      }
    }
  }

  /* ───────── 아이템 ───────── */
  var ITEM_COL = { red: P.red, blue: P.blue, green: P.green };
  function item(c, it, t) {
    c.save(); c.translate(it.x, it.y);
    if (it.kind === 'part') {
      c.save(); c.globalAlpha = 0.35 + 0.2 * Math.sin(t * 8); c.fillStyle = P.gold; circle(c, 0, 0, 18); c.fill(); c.restore();
      gear(c, 0, 0, 13, t * 2, P.gold);
      c.font = '900 10px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 3; c.strokeStyle = INK; c.strokeText('강탈!', 0, 22); c.fillStyle = '#fff'; c.fillText('강탈!', 0, 22);
    } else {
      var col = ITEM_COL[it.kind], s = 1 + Math.sin(t * 7) * 0.05;
      c.scale(s, s);
      c.save(); c.globalAlpha = 0.3; c.fillStyle = '#fff'; circle(c, 0, 0, 17); c.fill(); c.restore();
      rr(c, -12, -12, 24, 24, 8); fillOl(c, col, 2.2);
      c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 2.2; c.lineCap = 'round';
      if (it.kind === 'red') { c.beginPath(); c.moveTo(0, 6); c.lineTo(-6, -6); c.moveTo(0, 6); c.lineTo(0, -7); c.moveTo(0, 6); c.lineTo(6, -6); c.stroke(); }
      else if (it.kind === 'blue') { c.fillRect(-2, -8, 4, 16); }
      else { c.beginPath(); c.arc(-1, 3, 6, PI * 1.1, PI * 1.9); c.stroke(); c.beginPath(); c.moveTo(5, -4); c.lineTo(5, 2); c.lineTo(0, -1); c.closePath(); c.fill(); }
    }
    c.restore();
  }

  /* 「강탈!」 도장: 아이템 「강탈!」 글자 + 금색 톱니(gear) 그림을 빨간 도장 테두리 안에 (소품·글자만) */
  function stamp(c, x, y, s, rot, alpha) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    if (alpha < 1) c.globalAlpha *= alpha;
    var red = '#E8304A';
    rr(c, -54, -26, 108, 52, 12); c.fillStyle = 'rgba(255,246,229,0.92)'; c.fill();
    c.lineWidth = 4; c.strokeStyle = red; c.stroke();
    rr(c, -48, -20, 96, 40, 8); c.lineWidth = 1.6; c.stroke();
    gear(c, -30, 0, 11, 0.4, P.gold);
    c.font = '900 25px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#fff'; c.strokeText('강탈!', 12, 1);
    c.fillStyle = red; c.fillText('강탈!', 12, 1);
    c.restore();
  }

  /* ───────── 배경 3겹 ───────── */
  function hash(i, k) { var h = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return h - Math.floor(h); }
  function cloud(c, x, y, w, col, alpha) {
    c.save(); c.globalAlpha = alpha; c.fillStyle = col;
    circle(c, x, y, w * 0.32); c.fill(); circle(c, x - w * 0.3, y + w * 0.08, w * 0.24); c.fill(); circle(c, x + w * 0.3, y + w * 0.06, w * 0.26); c.fill();
    ell(c, x, y + w * 0.16, w * 0.55, w * 0.16); c.fill();
    c.restore();
  }
  var gradCache = { key: '', g: null };
  function background(c, th, scroll, x0, y0, x1, y1, t) {
    var key = th.top + th.bot + y0 + y1;
    if (gradCache.key !== key) { var g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, th.top); g.addColorStop(1, th.bot); gradCache.key = key; gradCache.g = g; }
    c.fillStyle = gradCache.g; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    var i, k, y, x;
    // 1) 먼 겹: 작은 구름 / 수평선 물결
    var s1 = scroll * 0.25, tile1 = 110;
    for (k = Math.floor((y0 - s1) / tile1) - 1; k <= Math.ceil((y1 - s1) / tile1); k++) {
      y = k * tile1 + s1;
      for (i = 0; i < 2; i++) {
        x = x0 + hash(k, i) * (x1 - x0);
        if (th.ground === 'sea') { c.strokeStyle = th.far; c.globalAlpha = 0.7; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 30, y + i * 50); c.quadraticCurveTo(x - 15, y + i * 50 - 5, x, y + i * 50); c.quadraticCurveTo(x + 15, y + i * 50 + 5, x + 30, y + i * 50); c.stroke(); c.globalAlpha = 1; }
        else cloud(c, x, y + i * 50, 40 + hash(k, i + 5) * 30, th.far, 0.8);
      }
    }
    // 2) 가운데 겹: 구름 섬 마을 / 바다 항구
    var s2 = scroll * 0.55, tile2 = 260;
    for (k = Math.floor((y0 - s2) / tile2) - 1; k <= Math.ceil((y1 - s2) / tile2); k++) {
      y = k * tile2 + s2;
      x = 40 + hash(k, 9) * (SW - 80);
      if (th.ground === 'town') {
        cloud(c, x, y + 20, 140, th.cloud, 0.95);
        for (i = 0; i < 3; i++) {
          var hx = x - 30 + i * 28, hy = y + 6 - (i === 1 ? 8 : 0);
          c.fillStyle = CREAM; c.fillRect(hx - 9, hy - 8, 18, 16); c.strokeStyle = 'rgba(26,34,51,0.35)'; c.lineWidth = 1.5; c.strokeRect(hx - 9, hy - 8, 18, 16);
          c.fillStyle = th.roof; c.beginPath(); c.moveTo(hx - 12, hy - 7); c.lineTo(hx, hy - 18); c.lineTo(hx + 12, hy - 7); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = 'rgba(26,34,51,0.35)'; c.fillRect(hx - 3, hy - 2, 6, 6);
        }
      } else {
        // 부두 + 장난감 배
        c.fillStyle = 'rgba(255,246,229,0.75)'; c.fillRect(x - 60, y - 4, 120, 10);
        c.strokeStyle = 'rgba(26,34,51,0.3)'; c.lineWidth = 1.5; c.strokeRect(x - 60, y - 4, 120, 10);
        for (i = 0; i < 5; i++) { c.fillStyle = 'rgba(26,34,51,0.3)'; c.fillRect(x - 56 + i * 28, y + 6, 4, 10); }
        var bx = x + (hash(k, 3) > 0.5 ? 70 : -70), by = y + 40;
        c.fillStyle = th.roof; c.beginPath(); c.moveTo(bx - 18, by); c.lineTo(bx + 18, by); c.lineTo(bx + 12, by + 10); c.lineTo(bx - 12, by + 10); c.closePath(); c.fill();
        c.fillStyle = CREAM; c.beginPath(); c.moveTo(bx, by - 2); c.lineTo(bx, by - 24); c.lineTo(bx + 14, by - 4); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(26,34,51,0.15)'; c.lineWidth = 2;
        for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x0, y + 70 + i * 40); c.quadraticCurveTo(SW / 2, y + 64 + i * 40, x1, y + 70 + i * 40); c.stroke(); }
      }
    }
    // 3) 가까운 겹: 큰 반투명 구름
    var s3 = scroll * 1.25, tile3 = 380;
    for (k = Math.floor((y0 - s3) / tile3) - 1; k <= Math.ceil((y1 - s3) / tile3); k++) {
      y = k * tile3 + s3;
      x = hash(k, 21) < 0.5 ? -10 + hash(k, 22) * 60 : SW + 10 - hash(k, 22) * 60;
      cloud(c, x, y, 190, th.cloud, 0.42);
    }
  }

  G.art = {
    rr: rr, ol: ol, circle: circle, ell: ell, gear: gear, FONT: FONT,
    plane: plane, wingman: wingman, enemy: enemy, gearSprite: gearSprite, boss: boss, ebullets: ebullets, pbullets: pbullets, item: item, stamp: stamp,
    background: background, cloud: cloud, BOSS_TINT: BOSS_TINT
  };
})();

/* 스테이지 데이터: 적 종류, 웨이브 표, 보스 배치, 배경 테마, 난이도 곡선.
 * 웨이브 항목: { t: 초, e: 적 종류, x: 0..1 (화면 폭 비율), n: 마리 수, gap: 마리 사이 초, dx: 마리마다 x 이동, side: 'L'|'R' (옆에서 등장), y: 옆 등장 높이 비율, drop: 아이템 색 }
 * 스테이지 1·2 는 손으로 짠 표, 3~12 는 같은 조각을 난이도식으로 다시 엮는다 (시드 고정, 판마다 같음). */
(function () {
  'use strict';
  var G = window.G;

  /* 적 종류: 행동(move)과 사격(fire)은 공통, 그림은 테마마다 다르다 (render 의 skin 표) */
  G.ENEMIES = {
    beetle:   { hp: 3,  r: 13, score: 100, move: 'straight', speed: 95,
                fire: { kind: 'aim', n: 1, spread: 0, speed: 150, every: 1.8, first: 0.9 } },
    kite:     { hp: 2,  r: 12, score: 80,  move: 'swoop', speed: 150, fire: null,
                fire2: { kind: 'aim', n: 1, spread: 0, speed: 150, every: 1.6, first: 0.7 } },   // 중간보스 뒤부터 쏜다
    umbrella: { hp: 7,  r: 15, score: 200, move: 'stopgo', speed: 110, stay: 2.6,
                fire: { kind: 'aim', n: 3, spread: 0.3, speed: 150, every: 0.9, first: 0.8 } },
    carrier:  { hp: 12, r: 16, score: 300, move: 'drift', speed: 46, fire: null },
    spinner:  { hp: 16, r: 17, score: 400, move: 'stopgo', speed: 90, stay: 3.2,
                fire: { kind: 'ring', n: 12, spread: 0, speed: 120, every: 1.5, first: 1.0 } }
  };

  /* 테마별 적 이름 (도감·문서용) */
  G.SKIN_NAMES = {
    town: { beetle: '태엽 딱정벌레', kite: '연 글라이더', umbrella: '우산 드론', carrier: '선물 풍선', spinner: '태엽 팽이' },
    sea:  { beetle: '태엽 꽃게', kite: '종이 갈매기', umbrella: '부표 포대', carrier: '병편지 풍선', spinner: '소라 팽이' }
  };

  /* 배경 테마 12개. ground: town(구름 마을) | sea(바다 항구). 2 는 노을 (#FF9A6B→#7A5CE0, 채도 낮게) */
  G.THEMES = [
    { name: '아침 구름 마을', ground: 'town', top: '#7CCBFF', bot: '#D6F0FF', cloud: '#FFFFFF', far: '#BFE6FF', roof: '#FF8FA3', tint: null },
    { name: '노을 바다 항구', ground: 'sea', top: '#E59A7C', bot: '#8E78C9', cloud: '#FFE3D6', far: '#C68FA0', roof: '#5C4A8C', tint: null },
    { name: '민트 들판 하늘', ground: 'town', top: '#7FE0C8', bot: '#E2FFF4', cloud: '#FFFFFF', far: '#B5F0DE', roof: '#FFB45C', tint: '#3FB9A0' },
    { name: '보랏빛 빗방울 길', ground: 'town', top: '#9D8FE0', bot: '#DCD6FF', cloud: '#F1EEFF', far: '#BDB3F0', roof: '#5CC8FF', tint: '#6A5CD0' },
    { name: '한낮 모래 항구', ground: 'sea', top: '#FFC870', bot: '#FFF1CF', cloud: '#FFFDF5', far: '#F5D7A0', roof: '#4FA8FF', tint: '#E0A040' },
    { name: '벚꽃 바람 언덕', ground: 'town', top: '#FFA8C8', bot: '#FFE6F0', cloud: '#FFFFFF', far: '#FFCCE0', roof: '#7A5CE0', tint: '#E06090' },
    { name: '먹구름 번개 바다', ground: 'sea', top: '#6F86A8', bot: '#B9C7DA', cloud: '#E6ECF4', far: '#8EA0BC', roof: '#FFD23F', tint: '#4A6080' },
    { name: '얼음 종탑 마을', ground: 'town', top: '#9FE4FF', bot: '#F0FBFF', cloud: '#FFFFFF', far: '#CDEFFF', roof: '#3F7FD9', tint: '#4FA8E0' },
    { name: '오로라 밤바다', ground: 'sea', top: '#3A3F7A', bot: '#6FB8B0', cloud: '#B8E8E0', far: '#4F5A90', roof: '#9FFFD8', tint: '#3A8F90' },
    { name: '사탕 공장 하늘', ground: 'town', top: '#FF9FD0', bot: '#FFF0B0', cloud: '#FFFFFF', far: '#FFC8E0', roof: '#3FD97F', tint: '#E070B0' },
    { name: '깊은 저녁 부두', ground: 'sea', top: '#5A4A8C', bot: '#C7889A', cloud: '#F0D0DC', far: '#7A6AA0', roof: '#FF8A00', tint: '#7A5CE0' },
    { name: '별빛 태엽 궤도', ground: 'town', top: '#232A5C', bot: '#6A5CB0', cloud: '#C8C0F0', far: '#3A3F7A', roof: '#FFD23F', tint: '#4A3A8C' }
  ];

  /* ── 스테이지 1: 아침 구름 마을 ── 첫 적 1초, 첫 파워업(선물 풍선) 4.5초 */
  var S1_W1 = [
    { t: 0.6, e: 'beetle', x: 0.5 },
    { t: 1.4, e: 'carrier', x: 0.5, drop: 'red' },
    { t: 1.8, e: 'beetle', x: 0.32 }, { t: 1.8, e: 'beetle', x: 0.68 },
    { t: 3.2, e: 'kite', side: 'L', y: 0.16, n: 5, gap: 0.28 },
    { t: 7.0, e: 'kite', side: 'R', y: 0.2, n: 5, gap: 0.28 },
    { t: 8.6, e: 'beetle', x: 0.2, n: 4, dx: 0.2, gap: 0.15 },
    { t: 11, e: 'umbrella', x: 0.3 }, { t: 11, e: 'umbrella', x: 0.7 },
    { t: 14, e: 'kite', side: 'L', y: 0.14, n: 6, gap: 0.25 }, { t: 15, e: 'kite', side: 'R', y: 0.26, n: 6, gap: 0.25 },
    { t: 17, e: 'beetle', x: 0.5, n: 4, gap: 0.45 }, { t: 15.5, e: 'carrier', x: 0.7, drop: 'red' },
    { t: 19, e: 'umbrella', x: 0.5 }, { t: 19.5, e: 'beetle', x: 0.15 }, { t: 19.5, e: 'beetle', x: 0.85 },
    { t: 22, e: 'spinner', x: 0.5 },
    { t: 24, e: 'carrier', x: 0.25, drop: 'blue' },
    { t: 26, e: 'kite', side: 'L', y: 0.18, n: 6, gap: 0.25 }, { t: 27, e: 'kite', side: 'R', y: 0.12, n: 6, gap: 0.25 },
    { t: 29, e: 'umbrella', x: 0.2 }, { t: 29.3, e: 'umbrella', x: 0.5 }, { t: 29.6, e: 'umbrella', x: 0.8 },
    { t: 32, e: 'beetle', x: 0.15, n: 4, dx: 0.23, gap: 0.3 },
    { t: 34, e: 'beetle', x: 0.85, n: 4, dx: -0.23, gap: 0.3 }, { t: 33, e: 'carrier', x: 0.35, drop: 'red' },
    { t: 35, e: 'spinner', x: 0.3 }, { t: 37, e: 'spinner', x: 0.7 },
    { t: 39, e: 'kite', side: 'L', y: 0.2, n: 8, gap: 0.22 },
    { t: 41, e: 'carrier', x: 0.7, drop: 'green' },
    { t: 43, e: 'umbrella', x: 0.35 }, { t: 43, e: 'umbrella', x: 0.65 }, { t: 44, e: 'beetle', x: 0.5, n: 3, gap: 0.4 },
    { t: 47, e: 'kite', side: 'R', y: 0.16, n: 8, gap: 0.22 }, { t: 48, e: 'kite', side: 'L', y: 0.28, n: 8, gap: 0.22 },
    { t: 51, e: 'spinner', x: 0.5 }, { t: 52, e: 'umbrella', x: 0.18 }, { t: 52, e: 'umbrella', x: 0.82 },
    { t: 55, e: 'beetle', x: 0.1, n: 5, dx: 0.2, gap: 0.2 },
    { t: 57.5, e: 'carrier', x: 0.45, drop: 'red' },
    { t: 60, e: 'umbrella', x: 0.3 }, { t: 60.4, e: 'umbrella', x: 0.5 }, { t: 60.8, e: 'umbrella', x: 0.7 },
    { t: 66, e: 'carrier', x: 0.6, drop: 'blue' }, { t: 64, e: 'kite', side: 'L', y: 0.14, n: 6, gap: 0.25 }, { t: 64.5, e: 'kite', side: 'R', y: 0.22, n: 6, gap: 0.25 },
    { t: 67, e: 'spinner', x: 0.25 }, { t: 67.5, e: 'spinner', x: 0.75 },
    { t: 71, e: 'beetle', x: 0.3, n: 3, gap: 0.35 }, { t: 71, e: 'beetle', x: 0.7, n: 3, gap: 0.35 },
    { t: 74, e: 'umbrella', x: 0.5 }, { t: 74.5, e: 'kite', side: 'L', y: 0.18, n: 5, gap: 0.25 }
  ];
  var S1_W2 = [
    { t: 1.5, e: 'carrier', x: 0.5, drop: 'blue' },
    { t: 4, e: 'kite', side: 'L', y: 0.15, n: 8, gap: 0.22 }, { t: 5, e: 'kite', side: 'R', y: 0.25, n: 8, gap: 0.22 },
    { t: 8, e: 'umbrella', x: 0.2 }, { t: 8.3, e: 'umbrella', x: 0.5 }, { t: 8.6, e: 'umbrella', x: 0.8 },
    { t: 11.5, e: 'spinner', x: 0.5 },
    { t: 13.5, e: 'beetle', x: 0.15, n: 5, dx: 0.17, gap: 0.2 },
    { t: 16, e: 'carrier', x: 0.3, drop: 'green' }, { t: 26.5, e: 'carrier', x: 0.5, drop: 'red' },
    { t: 18, e: 'umbrella', x: 0.3 }, { t: 18, e: 'umbrella', x: 0.7 }, { t: 18.5, e: 'kite', side: 'L', y: 0.2, n: 6, gap: 0.25 },
    { t: 22, e: 'spinner', x: 0.3 }, { t: 22.6, e: 'spinner', x: 0.7 },
    { t: 25, e: 'beetle', x: 0.2, n: 4, dx: 0.2, gap: 0.15 }, { t: 26, e: 'beetle', x: 0.8, n: 4, dx: -0.2, gap: 0.15 },
    { t: 28.5, e: 'kite', side: 'R', y: 0.14, n: 8, gap: 0.22 }, { t: 29, e: 'umbrella', x: 0.5 },
    { t: 32, e: 'spinner', x: 0.5 }, { t: 32.5, e: 'beetle', x: 0.15 }, { t: 32.5, e: 'beetle', x: 0.85 },
    { t: 35, e: 'carrier', x: 0.7, drop: 'red' },
    { t: 37, e: 'umbrella', x: 0.25 }, { t: 37.3, e: 'umbrella', x: 0.5 }, { t: 37.6, e: 'umbrella', x: 0.75 },
    { t: 41, e: 'kite', side: 'L', y: 0.16, n: 8, gap: 0.2 }, { t: 41.5, e: 'kite', side: 'R', y: 0.26, n: 8, gap: 0.2 },
    { t: 45, e: 'spinner', x: 0.25 }, { t: 45, e: 'spinner', x: 0.75 }, { t: 46, e: 'umbrella', x: 0.5 },
    { t: 50, e: 'beetle', x: 0.1, n: 5, dx: 0.2, gap: 0.2 },
    { t: 53, e: 'umbrella', x: 0.3 }, { t: 53.3, e: 'umbrella', x: 0.7 }, { t: 54, e: 'kite', side: 'R', y: 0.18, n: 6, gap: 0.24 }
  ];

  /* ── 스테이지 2: 노을 바다 항구 ── 꽃게·갈매기·부표 포대 */
  var S2_W1 = [
    { t: 0.6, e: 'beetle', x: 0.4 }, { t: 0.9, e: 'beetle', x: 0.6 },
    { t: 2.5, e: 'kite', side: 'R', y: 0.18, n: 6, gap: 0.24 },
    { t: 4.5, e: 'carrier', x: 0.55, drop: 'green' },
    { t: 6.5, e: 'kite', side: 'L', y: 0.22, n: 6, gap: 0.24 },
    { t: 8.5, e: 'umbrella', x: 0.25 }, { t: 8.5, e: 'umbrella', x: 0.75 },
    { t: 11.5, e: 'beetle', x: 0.85, n: 5, dx: -0.17, gap: 0.18 },
    { t: 14, e: 'spinner', x: 0.5 }, { t: 15, e: 'kite', side: 'L', y: 0.12, n: 7, gap: 0.22 },
    { t: 18, e: 'umbrella', x: 0.2 }, { t: 18.3, e: 'umbrella', x: 0.5 }, { t: 18.6, e: 'umbrella', x: 0.8 },
    { t: 21.5, e: 'carrier', x: 0.3, drop: 'red' },
    { t: 23, e: 'kite', side: 'R', y: 0.16, n: 8, gap: 0.2 }, { t: 24, e: 'kite', side: 'L', y: 0.28, n: 8, gap: 0.2 },
    { t: 27, e: 'spinner', x: 0.3 }, { t: 27.5, e: 'spinner', x: 0.7 },
    { t: 30, e: 'beetle', x: 0.2, n: 4, dx: 0.2, gap: 0.15 }, { t: 31, e: 'umbrella', x: 0.5 },
    { t: 34, e: 'kite', side: 'L', y: 0.2, n: 8, gap: 0.2 },
    { t: 36, e: 'umbrella', x: 0.3 }, { t: 36, e: 'umbrella', x: 0.7 }, { t: 37, e: 'beetle', x: 0.5, n: 4, gap: 0.35 },
    { t: 40, e: 'carrier', x: 0.65, drop: 'blue' },
    { t: 42, e: 'spinner', x: 0.5 }, { t: 43, e: 'kite', side: 'R', y: 0.14, n: 8, gap: 0.2 },
    { t: 46, e: 'umbrella', x: 0.2 }, { t: 46.3, e: 'umbrella', x: 0.5 }, { t: 46.6, e: 'umbrella', x: 0.8 },
    { t: 50, e: 'beetle', x: 0.1, n: 5, dx: 0.2, gap: 0.2 }, { t: 51, e: 'beetle', x: 0.9, n: 5, dx: -0.2, gap: 0.2 },
    { t: 54, e: 'spinner', x: 0.25 }, { t: 54.5, e: 'spinner', x: 0.75 },
    { t: 58, e: 'kite', side: 'L', y: 0.16, n: 8, gap: 0.2 }, { t: 58.5, e: 'kite', side: 'R', y: 0.24, n: 8, gap: 0.2 },
    { t: 62, e: 'carrier', x: 0.5, drop: 'red' },
    { t: 64, e: 'umbrella', x: 0.35 }, { t: 64, e: 'umbrella', x: 0.65 }, { t: 65, e: 'spinner', x: 0.5 },
    { t: 69, e: 'beetle', x: 0.3, n: 3, gap: 0.3 }, { t: 69, e: 'beetle', x: 0.7, n: 3, gap: 0.3 },
    { t: 72, e: 'kite', side: 'R', y: 0.2, n: 6, gap: 0.24 }
  ];
  var S2_W2 = [
    { t: 1.5, e: 'carrier', x: 0.4, drop: 'green' },
    { t: 3.5, e: 'kite', side: 'R', y: 0.15, n: 8, gap: 0.2 }, { t: 4.5, e: 'kite', side: 'L', y: 0.25, n: 8, gap: 0.2 },
    { t: 8, e: 'spinner', x: 0.3 }, { t: 8.5, e: 'spinner', x: 0.7 },
    { t: 11, e: 'umbrella', x: 0.2 }, { t: 11.3, e: 'umbrella', x: 0.5 }, { t: 11.6, e: 'umbrella', x: 0.8 },
    { t: 15, e: 'beetle', x: 0.15, n: 5, dx: 0.17, gap: 0.18 },
    { t: 18, e: 'carrier', x: 0.6, drop: 'blue' },
    { t: 20, e: 'kite', side: 'L', y: 0.18, n: 8, gap: 0.2 }, { t: 21, e: 'umbrella', x: 0.5 },
    { t: 24, e: 'spinner', x: 0.5 }, { t: 24.5, e: 'beetle', x: 0.2 }, { t: 24.5, e: 'beetle', x: 0.8 },
    { t: 28, e: 'umbrella', x: 0.25 }, { t: 28, e: 'umbrella', x: 0.75 }, { t: 29, e: 'kite', side: 'R', y: 0.2, n: 8, gap: 0.2 },
    { t: 33, e: 'spinner', x: 0.25 }, { t: 33, e: 'spinner', x: 0.75 },
    { t: 36, e: 'carrier', x: 0.35, drop: 'red' },
    { t: 38, e: 'beetle', x: 0.1, n: 5, dx: 0.2, gap: 0.2 }, { t: 39, e: 'umbrella', x: 0.5 },
    { t: 42, e: 'kite', side: 'L', y: 0.14, n: 8, gap: 0.2 }, { t: 42.5, e: 'kite', side: 'R', y: 0.28, n: 8, gap: 0.2 },
    { t: 46, e: 'umbrella', x: 0.2 }, { t: 46.3, e: 'umbrella', x: 0.5 }, { t: 46.6, e: 'umbrella', x: 0.8 },
    { t: 50, e: 'spinner', x: 0.5 }
  ];

  /* ── 3~12: 같은 조각(chunk)을 시드 고정으로 다시 엮음. 뒤로 갈수록 조각이 촘촘해진다 ── */
  var CHUNKS = [
    function (t, r) { return [{ t: t, e: 'kite', side: r < 0.5 ? 'L' : 'R', y: 0.12 + r * 0.16, n: 7, gap: 0.22 }]; },
    function (t, r) { return [{ t: t, e: 'umbrella', x: 0.25 + r * 0.1 }, { t: t + 0.3, e: 'umbrella', x: 0.75 - r * 0.1 }]; },
    function (t, r) { return [{ t: t, e: 'beetle', x: r < 0.5 ? 0.12 : 0.88, n: 5, dx: r < 0.5 ? 0.19 : -0.19, gap: 0.18 }]; },
    function (t, r) { return [{ t: t, e: 'spinner', x: 0.3 + r * 0.4 }]; },
    function (t, r) { return [{ t: t, e: 'umbrella', x: 0.2 }, { t: t + 0.3, e: 'umbrella', x: 0.5 }, { t: t + 0.6, e: 'umbrella', x: 0.8 }]; },
    function (t, r) { return [{ t: t, e: 'kite', side: 'L', y: 0.14, n: 6, gap: 0.24 }, { t: t + 0.6, e: 'kite', side: 'R', y: 0.26, n: 6, gap: 0.24 }]; },
    function (t, r) { return [{ t: t, e: 'spinner', x: 0.25 }, { t: t + 0.5, e: 'spinner', x: 0.75 }]; },
    function (t, r) { return [{ t: t, e: 'beetle', x: 0.3, n: 3, gap: 0.3 }, { t: t, e: 'beetle', x: 0.7, n: 3, gap: 0.3 }, { t: t + 1, e: 'umbrella', x: 0.5 }]; }
  ];
  var DROPS = ['red', 'blue', 'green'];

  function lcg(seed) { var s = seed >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

  function genWaves(no, part, len, seed) {
    var r = lcg(seed != null ? (seed ^ (part * 104729)) >>> 0 : no * 7919 + part * 104729), out = [], t = 0.6, k = (no - 1) / 11;
    out.push({ t: 0.6, e: 'beetle', x: 0.4 }, { t: 0.9, e: 'beetle', x: 0.6 });
    var step = 3.4 - 1.1 * k, ci = 0, dropAt = part === 1 ? 4.5 : 1.5, di = no + part;
    t = 2.2;
    while (t < len) {
      if (t >= dropAt) { out.push({ t: t, e: 'carrier', x: 0.3 + r() * 0.4, drop: DROPS[di++ % 3] }); dropAt += 17 + r() * 5; t += 1.5; continue; }
      var c = CHUNKS[Math.floor(r() * CHUNKS.length)];
      var parts = c(t, r());
      for (var i = 0; i < parts.length; i++) out.push(parts[i]);
      t += step + r() * 0.8;
      ci++;
    }
    return out;
  }

  /* 보스 조합: 3~12 는 중간보스(고래·주전자), 최종보스(공장·등대)를 번갈아, 강화(mk)해서 */
  var MID = ['whale', 'kettle'], FIN = ['factory', 'lighthouse'];
  var MK = ['', '', ' 개량형', ' 개량형', ' 강철형', ' 강철형', ' 황금형', ' 황금형', ' 폭풍형', ' 폭풍형', ' 왕', ' 대왕'];

  /* 난이도 곡선: 스테이지마다 k 하나 (적 체력·보스 체력·탄 속도·연사). 봇(tools/bot-sim.js --curve)으로 맞춘 값.
   * 기본 장비(무기 Lv=min(4,1+floor((N-1)/3)))가 3스테이지마다 오르므로 k 는 그만큼 계단처럼 오른다.
   * density(보스 패턴 강화 단계)는 스테이지 번호 그대로, 탄 수 증가는 bosses.js 에서 상한을 둔다. */
  G.STAGE_K = [0.12, 0.22, -0.14, 0.574, -0.225, 0.274, 0.33, 0.329, 0.276, 0.65, 0.135, 0.69];
  G.makeDiff = function (n, k) {
    return {
      enemyHp: 1 + 1.3 * k,
      bossHp: 1 + 0.9 * k,
      bulletSpeed: 1 + 0.42 * Math.max(0, k),
      fireRate: 1.5 + 0.6 * k,
      density: n                // 보스 패턴 강화 단계
    };
  };

  G.STAGES = [];
  for (var n = 1; n <= 12; n++) {
    var st = {
      no: n,
      theme: G.THEMES[n - 1],
      name: G.THEMES[n - 1].name,
      w1: n === 1 ? S1_W1 : n === 2 ? S2_W1 : genWaves(n, 1, 66),
      midAt: n === 1 ? 80 : n === 2 ? 74 : 70,
      mid: MID[(n - 1) % 2],
      w2: n === 1 ? S1_W2 : n === 2 ? S2_W2 : genWaves(n, 2, 46),
      bossAt: n === 1 ? 60 : n === 2 ? 54 : 52,
      boss: FIN[(n - 1) % 2],
      mk: MK[n - 1],
      // 스테이지 1: 웨이브 2 연사 ×2.2(기본 1.6), 최종보스 체력 ×0.8 → 처음 하는 봇 최종보스 도달 ~60%, 클리어 ~35%
      w2Fire: n === 1 ? 2.2 : 1.6,
      finalHp: n <= 2 ? 0.8 : 1,        // 스테이지 2 도 최종보스 ×0.8 (기본 총으로 회전 등대가 너무 길어서)
      diff: G.makeDiff(n, G.STAGE_K[n - 1])
    };
    G.STAGES.push(st);
  }

  /* ── 오늘의 비행: 시드 하나로 스테이지 하나를 엮는다 (테마·보스 조합·웨이브·난이도). 같은 시드 = 같은 맵 ──
   * 기본 장비는 가상 스테이지 번호(2~7)의 기본값, 난이도 k 는 -0.15~0.45. 처음 하는 봇 클리어율 15~45% 밖인 날은
   * daily.js 의 표(봇으로 미리 돌림)가 다음 후보 시드로 바꾼다. */
  G.makeDailyStage = function (seed) {
    var r = lcg((seed >>> 0) ^ 0x9E3779B9);
    var vno = 2 + Math.floor(r() * 6);                 // 2..7
    var ti = Math.floor(r() * 12), mi = Math.floor(r() * 2), fi = Math.floor(r() * 2);
    var k = -0.15 + r() * 0.6;
    var wseed = Math.floor(r() * 4294967296) >>> 0;
    return {
      no: vno, daily: true,
      theme: G.THEMES[ti], name: '오늘의 비행', themeName: G.THEMES[ti].name,
      w1: genWaves(vno, 1, 66, wseed), midAt: 70, mid: MID[mi],
      w2: genWaves(vno, 2, 46, wseed), bossAt: 52, boss: FIN[fi],
      mk: '', w2Fire: 1.6, finalHp: 1,
      diff: G.makeDiff(vno, Math.round(k * 1000) / 1000)
    };
  };
})();

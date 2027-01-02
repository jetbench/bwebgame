/* 11번 버기 스포츠 대회 — 수치·팔레트·저장 키 전부 (밸런스는 여기만). DOM 없음 → node 봇이 그대로 읽는다.
 * 종목 규칙은 js/events/*.js, 대회 흐름은 js/meet.js. 상표 주의: 이 게임의 대회 이름은 「버기 컵」/「대회」만 쓴다. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  G.CONFIG = {
    version: 'v0.1',
    keys: {
      best: 'buggi11_best',       // {hj:{score,at}, sp:{…}, cu:{…}} 종목별 내 최고
      ghost: 'buggi11_ghost',     // {hj:{peak,arch,x}, sp:[거리 0.1초마다], cu:[[x,y]…]} 최고 기록 판의 고스트
      daily: 'buggi11_daily',     // {date, tries, done, off:{hj,sp,cu}, prac:{…}} 오늘의 기록 도전
      mute: 'buggi11_mute',       // '1' = 소리 끔
      shake: 'buggi11_shake',     // 'on' / 'off'
      crowd: 'buggi11_crowd',     // 'on' / 'off' 관중 환호
      mode: 'buggi11_mode',       // 달리기 입력 'tap'(좌우 번갈아) / 'hold'(꾹 누르기 리듬)
      onboard: 'buggi11_onboard', // '1' = 첫 대회를 끝냄
      stats: 'buggi11_stats'      // {meets, tries:{hj,sp,cu}} (기록용)
    },
    // 「운동회 리소 포스터」 — 버기 초록·스카프 노랑은 배경에 쓰지 않는다
    pal: {
      ink: '#1F2A6B', orange: '#FF6A3D', teal: '#14B8C4', paper: '#EEF0EA', pink: '#F49AC1',
      gold: '#E8B931', silver: '#B5BFCA', bronze: '#C4875A',
      paper2: '#E2E5DC', track: '#FF6A3D', track2: '#F08A62', ice: '#F6F8F4', white: '#FFFFFF'
    },
    W: 360, H: 640, hud: 56, ctrlY: 516,   // 논리 화면 360×640: 위 56 HUD · 가운데 경기 · 아래 124 조작
    dt: 1 / 120,                           // 모든 종목 고정 스텝 (컬링 물리 1/120)
    medalPts: { gold: 3, silver: 2, bronze: 1 },
    order: ['hj', 'sp', 'cu'],             // 대회 순서: 높이뛰기 → 달리기 → 컬링 → 시상대
    names: { hj: '높이뛰기', sp: '달리기 100m', cu: '컬링 과녁' },
    emoji: { hj: '🦘', sp: '🏃', cu: '🥌' },

    // ── 높이뛰기: 꾹 눌러 도움닫기 → 선에서 떼서 발 구르기 → (선택) 공중에서 한 번 더 탭 = 젖히기 ──
    hj: {
      lineX: 7.0,          // 발 구르기 선(m). 출발 0
      cancelX: 1.5,        // 이보다 앞에서 손을 떼면 시도 안 씀(톡 치기 = 다시 준비)
      acc: 7.0, vmax: 7.5, // 도움닫기 가속·최고 속도 (m/s)
      win0: 0.17, winStep: 0.013, winMin: 0.06,   // 발 구르기 판정 창(초, ±). 성공마다 좁아짐
      hBase: 0.95, hGain: 0.72, qPow: 0.8,         // 넘는 높이 = hBase + hGain × q^qPow × (속도/최고)
      flight: 0.84,        // 공중 시간(초), 꼭대기 = 절반
      archWin: 0.11, archBonus: 0.09,              // 젖히기: 꼭대기 ±0.11초 안 탭 → 최대 +9cm
      bars: [1.10, 1.20, 1.28, 1.34, 1.39, 1.44, 1.49, 1.53, 1.57, 1.61, 1.65, 1.69, 1.72, 1.75],
      fails: 3,            // 실패 3번이면 끝
      near: 0.03,          // 아슬아슬(±3cm) → 슬로
      landSec: 0.85,       // 착지 연출 뒤 다음 시도 (탭하면 바로)
      medals: { bronze: 1.39, silver: 1.49, gold: 1.57 }, better: 'high', unit: 'm'
    },
    // ── 달리기 100m: 좌우 번갈아 탭(또는 꾹 누르기 리듬). 박자 링에 맞추면 퍼펙트 스텝 ──
    sp: {
      dist: 100,
      setSec: 0.7, holdMin: 0.9, holdMax: 1.7,   // 「제자리에」 → 「차렷」 → 나무딱따기 (무작위 기다림)
      P0: 0.34, Pmin: 0.25, Pramp: 3.5,          // 박자 간격(초): 0.34 → 0.25 (3.5초 동안)
      judge: 0.10, perfect: 0.05,                // 판정 창 ±0.10초, 퍼펙트 ±0.05초
      impPerfect: 1.0, impBase: 0.35, impGood: 0.45, wrongMul: 0.6,   // 같은 발 = 힘 ×0.6
      ema: 0.4, vBase: 4.0, vGain: 7.4, accel: 1.5,
      react: { gold: 0.15, good: 0.25 },         // 출발 반응 ≤150ms 금색
      capPerSec: 12,                             // 초당 12회 넘는 입력 무효
      maxSec: 40,
      medals: { bronze: 12.9, silver: 11.7, gold: 10.33 }, better: 'low', unit: '초'
    },
    // ── 컬링 과녁 3투 (위에서 본 얼음, 논리 화면 px 단위) ──
    cu: {
      x0: 52, x1: 308, top: 66, bottom: 512,     // 얼음 판 (좌우 선 · 뒷선)
      house: { x: 180, y: 158 }, rings: [12, 30, 52, 76], pts: [4, 3, 2, 1],
      r: 10, hack: { x: 180, y: 468 },
      vmax: 470, angMax: 0.24, mu: 105,          // 던지는 최고 속도(px/s) · 좌우 최대 각(rad) · 마찰 감속(px/s²)
      curl: 15, curlV: 80,                       // 휘는 세기 (느릴수록 큼)
      sweepMu: 0.32, sweepCurl: 0.5, sweepFull: 900, sweepTau: 0.2, keyRub: 110,   // 스위핑: 마찰↓·덜 휨 · 초당 900px 문지르면 최대 · PC Space 한 번 = 110px
      rest: 0.86, stopV: 3, maxSec: 20, throws: 3,
      targetBonus: 2,                            // 분홍 목표 스톤을 과녁 밖으로 쳐 내면 +2
      medals: { bronze: 4, silver: 6, gold: 8 }, better: 'high', unit: '점'
    },
    // 응원 릴레이: 앞 종목 메달 → 다음 종목에 작은 도움
    relay: {
      sp: { gold: 1.2, silver: 0.8, bronze: 0.4 },      // 달리기 출발 속도 (m/s)
      cu: { gold: 0.15, silver: 0.10, bronze: 0.05 }     // 컬링 스위핑 효율 +
    },
    // 라이벌 NPC 4명 (노란 버기·버카 = 주인 승인, 도토리·솜솜 = 오리지널)
    rivals: [
      { id: 'yb', name: '노란 버기', look: 'yellow', skill: 0.55 },
      { id: 'bk', name: '버카', look: 'bukka', skill: 0.45 },
      { id: 'dt', name: '도토리', look: 'acorn', skill: 0.35 },
      { id: 'ss', name: '솜솜', look: 'cloud', skill: 0.25 }
    ],
    slow: { scale: 0.25, ms: 600, zoom: 1.15 },
    feel: { takeoffStop: 0.05, stoneStop: 0.04, photoSec: 0.3, popMs: 220, flashGapMs: 350, shakeMax: 2 },
    daily: {
      kstOffsetMin: 540, salt: 'buggi11-cup:',
      // 오늘의 조건: KST 날짜 시드로 하나만 바뀜
      mods: [
        { id: 'tail', name: '뒷바람', icon: '🌬️', desc: '달리기 뒷바람 +0.5m/s', sp: { wind: 0.5 } },
        { id: 'head', name: '맞바람', icon: '🍃', desc: '달리기 맞바람 −0.4m/s', sp: { wind: -0.4 } },
        { id: 'fastIce', name: '빠른 얼음', icon: '🧊', desc: '컬링 얼음이 잘 미끄러워요', cu: { mu: 0.85 } },
        { id: 'slowIce', name: '느린 얼음', icon: '❄️', desc: '컬링 얼음이 뻑뻑해요', cu: { mu: 1.15 } },
        { id: 'highBar', name: '높은 출발', icon: '📏', desc: '높이뛰기 바가 한 칸 위에서 시작', hj: { start: 1 } },
        { id: 'fastBeat', name: '빠른 박자', icon: '🥁', desc: '달리기 박자가 조금 빨라요', sp: { pScale: 0.94 } },
        { id: 'bigCurl', name: '휘는 얼음', icon: '🌀', desc: '컬링 돌이 더 휘어요', cu: { curl: 1.5 } }
      ]
    }
  };

  /* 시드 난수·해시 (DOM 없음) */
  function hash(s) { s = String(s); var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    var f = function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.normal = function () { var u = f() || 1e-9, v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    return f;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  G.U = { hash: hash, rng: rng, clamp: clamp };
  G.EV = G.EV || {};
})(typeof window !== 'undefined' ? window : globalThis);

/* 버기 땅굴 탐험대 — 모든 수치·팔레트·저장 키 (전역 G 네임스페이스, 일반 script). 밸런스는 여기만 고친다. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.2.4',
    hubUrl: '../../index.html',

    // 화면 (논리 좌표, 세로 360×640)
    W: 360, H: 640,
    cell: 48, gridX: 12, hudH: 96, playerScreenY: 268, skyH: 230,

    // 땅
    cols: 7, rows: 30, zoneRows: 6,    // 5구간 × 6줄, 맨 위 0줄 = 지상 캠프
    startX: 3,

    // 판
    o2Base: 60,                 // 산소 = 남은 행동 수
    climbCost: 2,               // 위로 한 칸 오를 때 산소 (기어오르기는 힘들다: 내려간 만큼의 2배가 든다)
    hearts: 3,
    hardHits: 2, rockHits: 3,   // 곡괭이 Lv0 기준 (흙·모래 1번)
    setStep: 0.5,               // 세트 하나마다 배율 +0.5 (×1.5, ×2, ×2.5 …)

    // 구간: rock/hard = 칸 확률, ledge = 바위 띠가 생길 확률(줄마다), gem = 보석 확률, rare = 보석 중 희귀 비율, value = 보통 보석 값
    zones: [
      { name: '흙', rock: 0.05, hard: 0.02, ledge: 0.10, gem: 0.09, rare: 0.04, value: 4 },
      { name: '모래', rock: 0.08, hard: 0.06, ledge: 0.12, gem: 0.09, rare: 0.05, value: 7 },
      { name: '점토', rock: 0.11, hard: 0.20, ledge: 0.16, gem: 0.12, rare: 0.06, value: 11 },
      { name: '암반', rock: 0.14, hard: 0.30, ledge: 0.28, gem: 0.12, rare: 0.07, value: 17 },
      { name: '수정층', rock: 0.16, hard: 0.32, ledge: 0.30, gem: 0.14, rare: 0.09, value: 26 }
    ],
    rareMult: 3,                // 희귀 보석 값 = 그 구간 보통 값 × 3

    // 영구 강화 (코인). 각 Lv1~3
    upgrades: {
      o2: { max: 3, cost: [40, 110, 240], name: '산소통', desc: ['산소 +12', '산소 +24', '산소 +40'], add: [0, 12, 24, 40] },
      pick: { max: 3, cost: [60, 150, 300], name: '곡괭이', desc: ['흙·모래 단단한 칸 1번에', '암반까지 1번에', '모두 1번 · 바위 2번'] },
      helm: { max: 3, cost: [80, 180, 320], name: '헬멧', desc: ['낙석 1번 막기', '막기 1 · 하트 +1', '막기 2 · 하트 +1'], shield: [0, 1, 1, 2], heart: [0, 0, 1, 1] }
    },
    // 곡괭이 Lv 별로 단단한 칸을 1번에 깨는 구간 수 (0 = 없음)
    pickZones: [0, 2, 4, 5],

    // 연출
    stepTime: 0.11,             // 한 칸 이동 애니메이션(초)
    shakeMax: 2,                // 흔들림 최대 px (켬). 끔 = 0
    shakeMs: 120,               // 감쇠 시간(ms)
    shakeFreq: 18,              // Hz, 사인 오프셋
    lowO2: 6,                   // 남은 산소 - 귀환 필요 <= 이 값이면 경고·심장박동
    masterVolume: 0.5,
    onboardSec: 10,

    // 저장 키 (접두사 buggi3_, 여기 한곳에서만 정한다)
    keys: {
      coins: 'buggi3_coins',
      upgrades: 'buggi3_upgrades',
      dex: 'buggi3_dex',
      bestDepth: 'buggi3_best_depth',
      bestPay: 'buggi3_best_pay',
      runs: 'buggi3_runs',
      mute: 'buggi3_mute',
      shake: 'buggi3_shake',        // 'on' | 'off' (없으면 prefers-reduced-motion 따름)
      onboard: 'buggi3_onboard',
      run: 'buggi3_run',            // 진행 중인 판 (이어하기)
      dailyRun: 'buggi3_daily_run', // 오늘의 지층 공식(첫) 판 이어하기 (v0.2.2). 같은 KST 날만 이어짐, 날이 바뀐 뒤 열면 귀환 못 함 0점으로 적고 지움
      daily: 'buggi3_daily'         // 오늘의 지층: { date, plays, best: {score, depth, sets, gems, ok} } (v0.2) · v0.2.1: best = 그날 첫 판(연습 판은 안 적음). 허브가 읽기만 함
    },

    // 오늘의 지층 (v0.2): KST 날짜 → 시드, 하루 한 지층. 강화 없이(Lv0) 모두 같은 조건, 이어하기 없음, 코인 없음(기록만)
    daily: {
      salt: 'buggi-dig-daily:', kstOffsetMin: 540,
      url: 'https://jetbench.github.io/bwebgame/games/03-buggi-dig/',
      band: 15                      // 처음 하는 봇 귀환율이 일반 모드 ±15%p 밖이면 다른 후보 시드 (tools/bot-sim.js --daily)
    },

    // 보석 5색 (모양도 달라서 색을 못 봐도 구분)
    gems: [
      { name: '루비', color: '#E84A5F', dark: '#9e2438', shape: 'diamond' },
      { name: '청록석', color: '#2EC4B6', dark: '#177a71', shape: 'hex' },
      { name: '황옥', color: '#FFD23F', dark: '#b88f12', shape: 'tri' },
      { name: '자수정', color: '#9B6BDF', dark: '#5d3a96', shape: 'square' },
      { name: '진주석', color: '#FFF4E0', dark: '#b9a888', shape: 'star' }
    ],
    // 도감 12칸: 깊이별 희귀 보석 (c = 세트에 들어가는 색)
    rares: [
      { name: '새싹 비취', c: 1, zone: 0 },
      { name: '이슬 진주', c: 4, zone: 0 },
      { name: '노을 호박', c: 2, zone: 1 },
      { name: '모래별 석류', c: 0, zone: 1 },
      { name: '도자기 청옥', c: 1, zone: 2 },
      { name: '구운 자수정', c: 3, zone: 2 },
      { name: '화강 루비', c: 0, zone: 3 },
      { name: '천둥 황옥', c: 2, zone: 3 },
      { name: '그림자 흑요', c: 3, zone: 3 },
      { name: '무지개 수정', c: 4, zone: 4 },
      { name: '심해 청옥', c: 1, zone: 4 },
      { name: '별똥 루비', c: 0, zone: 4 }
    ],

    palette: {
      deep: '#5A3A29', terra: '#C9774A', sand: '#F2D6A2', teal: '#2EC4B6', danger: '#E84A5F', hl: '#FFF4E0',
      ink: '#2A1A12', tunnel: '#2E1D14', sky: '#9ED8E6', skyLow: '#F7E3C0', grass: '#7BBF5A',
      buggi: '#00E07A', buggiShade: '#00bd7c', scarf: '#fff200', gold: '#FFC94D',
      // 지층 (케이크 단면): [보통 칸, 줄무늬, 단단한 칸]
      strata: [
        ['#9C6440', '#8E5A39', '#6E432B'],   // 흙
        ['#F2D6A2', '#E8C68C', '#C9A26A'],   // 모래
        ['#C9774A', '#BB6A40', '#934E2E'],   // 점토
        ['#7E6253', '#735849', '#56413A'],   // 암반
        ['#5E4A78', '#55426D', '#3E3056']    // 수정층
      ],
      rock: '#9A8B80', rockDark: '#5F534C', rockHl: '#C9BDB2'
    },
    buggiHeight: 44
  };
})(typeof window !== 'undefined' ? window : globalThis);

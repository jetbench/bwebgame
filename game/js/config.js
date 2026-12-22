/* 와르르 버기 스쿼드 — 모든 밸런스·손맛·표현 수치는 여기 한 곳에서 바꾼다. */
window.G = window.G || {};
G.CONFIG = {
  /* ── 화면 / 루프 ── */
  worldWidth: 360,          // 논리 폭 (세로 화면 기준). 넓은 화면은 가운데 정렬
  minViewHeight: 640,       // 최소 논리 높이
  maxDpr: 3,
  fixedDt: 1 / 60,          // 고정 스텝
  maxFrameDt: 0.1,          // 한 프레임 dt 상한 (시간 점프 방지)
  maxStepsPerFrame: 8,

  /* ── 배치 ── */
  hudHeight: 64,            // 위쪽 HUD (천장 = 이 높이)
  cols: 7,
  blockGap: 4,
  dangerFromBottom: 124,    // 바닥선(위험선) = 화면 아래에서 이만큼 위
  buggiFeetFromBottom: 30,  // 버기 발 위치
  buggiHeight: 62,          // 버기 그림 높이(논리 단위)
  friendHeight: 50,
  squadSpacing: 38,
  maxFriends: 4,
  moveDragGain: 1.15,       // 드래그 이동 배율 (손가락 dx → 버기 dx)
  keyMoveSpeed: 260,

  /* ── 공 ── */
  ballRadius: 6,
  ballSpeed: 560,
  minBallAngleDeg: 12,      // 수평에서 최소 각도 (수평 무한 왕복 방지)
  minBallVxDeg: 2,          // 수직에서 최소 각도 (완전 수직 왕복 방지)
  minAimDeg: 14,            // 조준 최소 각도 (수평에서)
  maxSubstep: 4,            // 서브스텝 한 번 최대 이동 (터널링 방지, 반지름보다 작게)
  ballLife: 9,              // 안전용 최대 수명(초)
  maxBalls: 120,
  aimPreviewLen: 150,       // 예상 궤적 점선 길이

  /* ── 연사 ── */
  baseMagazine: 3,          // 탄창 (영구 강화로 증가)
  fireInterval: 0.085,
  reloadTime: 0.75,
  friendMagazine: 2,
  friendReloadTime: 1.3,
  friendColors: ['#ff4f9a', '#ffa21f', '#21c3ff', '#a46bff'],
  buggiBallColor: '#00e07a',

  /* ── 블록 벽 ── */
  startRows: 4,             // 시작 시 미리 깔린 줄 수
  startRowTop: 0.18,        // 첫 줄 위치 (화면 높이 비율, HUD 아래)
  rowFillMin: 4,            // 한 줄에 블록 최소/최대 개수 (7칸 중)
  rowFillMax: 6,
  fallSpeedStart: 9,        // 하강 속도 (논리단위/초)
  fallSpeedPerMin: 6,       // 분당 증가
  fallCatchup: 4.0,         // 벽이 멀리 있으면 이 배율로 빨리 내려옴
  catchupLine: 0.42,        // 가장 낮은 블록이 이 높이(화면 비율)보다 위면 빨리 내려옴
  hpStart: 2,
  hpPerSec: 0.15,
  hpQuad: 14,               // (t/60)^2 계수
  hpCubic: 6,               // (t/60)^3 계수 (초반은 완만, 후반은 가파르게)
  hpJitter: 0.45,           // ±45%
  toughChance: 0.12,        // 단단한 블록(×2) 확률
  firstRowsHp: [1, 2, 2, 3],// 처음 깔린 줄 HP (3초 안에 파괴감)
  hpTiers: [                // HP 단계별 색
    { min: 0, color: '#fff6e5' },
    { min: 5, color: '#ffe6b3' },
    { min: 12, color: '#ffd0e2' },
    { min: 25, color: '#e0d4ff' },
    { min: 50, color: '#bfe9ff' },
    { min: 100, color: '#c8f7d4' }
  ],
  warnDistance: 110,        // 위험선에서 이 거리 안의 블록은 빨갛게 깜빡임

  /* ── 구출 방울 ── */
  bubbleFirstAt: 14,        // 첫 방울 등장(초)
  bubbleInterval: 32,       // 이후 간격(초)
  bubbleHpBase: 4,
  bubbleHpPerSec: 0.06,

  /* ── 보스 ── */
  bossAt: 180,              // 3분 버티면 보스
  bossCols: 5,
  bossRows: 2,
  bossHp: 6000, 
  bossFallSpeed: 10,
  bossCoinReward: 120,

  /* ── 경험치 / 카드 ── */
  xpNeedBase: 9,
  xpNeedLin: 7,
  xpNeedQuad: 4.5,
  orbHomeDelay: 0.22,
  orbAccel: 2400,
  orbMaxSpeed: 900,
  orbCollectDist: 22,
  maxOrbs: 220,
  coinChance: 0.5,          // 블록 파괴 시 코인 1개 확률
  coinBonusChance: 0.08,    // 추가 코인 확률
  splitChance: 0.35,        // 분열 L1 확률
  explodeRadius: 1.15,      // 셀 단위
  explodeRadiusEvo: 1.75,
  cardPickDelay: 0.35,      // 카드가 뜬 뒤 이 시간 전에는 탭 무시

  /* ── 손맛 ── */
  shakeHit: 0,              // 일반 명중 흔들림(px) — 연속 명중이라 기본 0
  shakeBreak: 4,            // 블록 파괴 4px
  shakeBreakTime: 0.12,     // 120ms
  shakeRow: 8,              // 줄 파괴 8px
  shakeRowTime: 0.25,       // 250ms
  hitStop: 0.05,            // 히트스톱 50ms
  hitStopCooldown: 0.35,    // 히트스톱 연속 발동 간격
  flashTime: 0.05,          // 흰 플래시 50ms
  squashTime: 0.14,
  squashAmount: 0.14,
  debrisMin: 8,
  debrisMax: 12,
  maxParticles: 320,
  maxPopups: 40,
  popupLife: 0.8,
  popupScalePeak: 1.3,
  comboWindow: 1.0,         // 이 시간 안에 다음 블록을 깨면 콤보 유지
  comboPopupEvery: 5,

  /* ── 소리 ── */
  masterVolume: 0.5,
  popRateLimit: 0.035,      // 뽁 소리 최소 간격(초)

  /* ── 메타 ── */
  upgrades: {
    magazine: { name: '시작 연사량', max: 5, costs: [60, 160, 320, 520, 800] },
    damage: { name: '공 공격력', max: 5, costs: [80, 200, 400, 650, 950] }
  },
  restartDelay: 0.6,
  onboardTime: 3,

  /* ── 저장 키 ── */
  keys: {
    best: 'buggicrash_best',
    coins: 'buggicrash_coins',
    upgrades: 'buggicrash_upgrades',
    mute: 'buggicrash_mute',
    onboard: 'buggicrash_onboard'
  },

  /* ── 팔레트 ── */
  palette: {
    skyTop: '#8fd3ff',
    skyBottom: '#c9b6ff',
    cream: '#fff6e5',
    accent: '#ff4f9a',
    danger: '#6a4cff',
    ink: '#10151c',
    buggi: '#00e07a',
    buggiShade: '#00bd7c',
    scarf: '#fff200',
    yellow: '#e8f05a',
    yellowShade: '#cdd43e',
    pinkScarf: '#e88a7a',
    pinkScarfShade: '#cf6f60',
    warn: '#ff3b3b',
    xp: '#3fe0ff',
    coin: '#ffd23f'
  }
};

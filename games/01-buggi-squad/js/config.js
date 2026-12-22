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
  maxCeilBounces: 3,        // 천장 반사가 이 횟수를 넘으면 「잭팟」 스파크와 함께 제거
  ceilLifeAfterFirst: 3,    // 첫 천장 반사 뒤 이 시간(초)이 지나도 제거 (벽 위 공 3초 안에 처리)
  aimLowZone: -24,          // 손가락이 총구보다 이만큼 위에 있지 않으면 = 엄지 영역
  aimSteerDegPerUnit: 0.9,  // 엄지 영역에서 좌우 드래그 1단위당 조준 회전(도)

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
  hpQuad: 11,               // (t/60)^2 계수
  hpCubic: 5,               // (t/60)^3 계수 (초반은 완만, 후반은 가파르게)
  hpJitter: 0.45,           // ±45%
  firstRowsHp: [1, 2, 2, 3],// 처음 깔린 줄 HP (3초 안에 파괴감)
  hpTiers: [                // HP 단계별 색 (v0.2 채도 상향)
    { min: 0, color: '#fff6e5' },
    { min: 6, color: '#ffd36b' },
    { min: 18, color: '#ff9ec4' },
    { min: 45, color: '#b79bff' },
    { min: 100, color: '#6fd0ff' }
  ],
  /* ── 블록 종류 (v0.2) ── */
  hardChance: 0.08,         // 단단함: 회청 + 리벳, HP×3, 코인×2, 금 3단계, 「캉」
  hardRampTime: 120,        // 단단함 확률이 0 → hardChance 까지 오르는 시간(초)
  hardHpMul: 3,
  hardCoinMul: 2,
  hardColor: '#8a9bb8',
  bombChance: 0.07,         // 폭발: 빨강 + 도화선, 깨지면 주변 8칸 피해(연쇄)
  bombColor: '#ff5a3c',
  bombHpMul: 0.8,
  bombDmgMul: 1.4,          // 폭발 피해 = 그 시점 기본 HP × 이 값 + 공 피해
  bombBlinkMin: 4,          // 깜빡임 Hz (만피) → 최대(빈사)
  bombBlinkMax: 10,
  bombRingTime: 0.2,        // 링 확산 시간
  firstHardAt: 6,           // 1분 안에 두 종류가 반드시 보이게: 이 시간 뒤 첫 줄에 강제 1개
  firstBombAt: 3,
  explodePerStep: 40,       // 폭발 처리 한 스텝 최대 개수 (남은 것은 다음 스텝으로 넘김, 버리지 않음)
  warnDistance: 110,        // 위험선에서 이 거리 안의 블록은 빨갛게 깜빡임

  /* ── 구출 방울 ── */
  bubbleFirstAt: 14,        // 첫 방울 등장(초)
  bubbleInterval: 32,       // 이후 간격(초)
  bubbleHpBase: 4,
  bubbleHpPerSec: 0.06,

  /* ── 보스 ── */
  bossAt: 150,              // 2:30 버티면 보스
  bossCols: 5,
  bossRows: 2,
  bossHpMin: 1500,          // 보스 HP = 최근 dpsWindow초 초당 피해 × bossHpSeconds (최소~최대)
  bossHpMax: 6000,
  bossHpSeconds: 15,
  dpsWindow: 30,
  bossTopGap: 26,           // 천장과 보스 사이 틈 (공이 위로 넘어가 반사각을 노릴 수 있게)
  bossFallSpeed: 10,       // 등장 연출 2.5초 동안은 멈춰 있다
  bossIntroTime: 2.5,       // 등장 연출 (비네트·흔들림·하늘 페이드·노란 버기 깃발)
  bossWeakMul: 2,           // 빛나는 약점면 피해 배율
  bossWeakCycle: 4,         // 약점면이 바뀌는 간격(초): 왼쪽 → 위 → 오른쪽
  bossCoinReward: 120,
  bossSky: '#4a3a8f',
  bossVignette: 'rgba(255,59,59,0.35)',
  bossShake: 6,
  bossKillStop: 0.12,       // 격파 히트스톱 120ms
  bossKillSlow: 0.4,        // 슬로모 배율
  bossKillSlowTime: 0.6,
  bossKillConfetti: 60,
  clearDelay: 1.3,          // 격파 뒤 클리어 화면까지

  /* ── 점수 (최고 기록 기준) ── */
  scoreBlockBase: 10,       // 블록 점수 = base + √maxHp × scorePerSqrtHp
  scorePerSqrtHp: 4,
  scoreRow: 50,
  scoreRescue: 200,
  scoreClear: 10000,
  scoreTimePar: 240,        // 클리어 시 (par - 걸린 초) × scorePerSecLeft
  scorePerSecLeft: 100,

  /* ── 경험치 / 카드 ── */
  xpNeedBase: 9,
  xpNeedLin: 7,
  xpNeedQuad: 3.5,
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
  cardEvolveDelay: 0.15,    // 진화/합성 카드는 0.15초 늦게, 1.15배로 등장
  cardEvolveScale: 1.15,
  holo: '#ff4f9a',
  evolveSlow: 0.35,         // 진화 순간 슬로모 배율
  evolveSlowTime: 0.5,

  /* ── 손맛 ── */
  shakeHit: 0,              // 일반 명중 흔들림(px) — 연속 명중이라 기본 0
  shakeBreak: 4,            // 블록 파괴 4px
  shakeBreakTime: 0.12,     // 120ms
  shakeRow: 8,              // 줄 파괴 8px
  shakeRowTime: 0.25,       // 250ms
  // v0.3 흔들림 (주인 피드백 「정신없다」): 기본 「약하게」 = 예전의 35%. 지수 감쇠 + 부드러운 사인 오프셋 + 상한
  shakeModes: [0, 0.17],    // 끔 / 켬(기본) — 모든 fx.shake 요청에 곱함. 켬 = 예전 세기의 17% (주인 피드백: 약하게 35%도 셈)
  shakeCap: 6,              // 겹쳐도 이 값 × 배율 넘지 않음 → 켬 상한 약 1px
  shakeFreq: 9,             // Hz (부드러운 흔들림)
  shakeTauMul: 0.4,         // 감쇠 시간상수 = 지정 시간 × 이 값 (30~160ms)
  hitStop: 0.05,            // 히트스톱 50ms
  hitStopCooldown: 0.35,    // 히트스톱 연속 발동 간격
  flashTime: 0.05,          // 흰 플래시 50ms
  squashTime: 0.14,
  squashAmount: 0.14,
  debrisMin: 8,
  debrisMax: 12,
  maxParticles: 360,        // 고리 버퍼 크기
  maxPopups: 40,
  popupLife: 0.8,
  popupScalePeak: 1.3,
  comboWindow: 1.0,         // 이 시간 안에 다음 블록을 깨면 콤보 유지
  comboPopupEvery: 5,

  /* ── 소리 ── */
  masterVolume: 0.5,
  popRateLimit: 0.035,      // 뽁 소리 최소 간격(초)
  crashRateLimit: 0.03,     // 같은 프레임 와르르 중복 제한
  clankRateLimit: 0.06,

  /* ── 메타 ── */
  upgrades: {
    magazine: { name: '시작 연사량', max: 5, costs: [60, 160, 320, 520, 800] },
    damage: { name: '공 공격력', max: 5, costs: [80, 200, 400, 650, 950] }
  },
  restartDelay: 0.6,
  hubUrl: '../../index.html', // 게임 모음(허브). 상대 경로라 file:// 과 GitHub Pages(/bwebgame/) 둘 다 동작
  onboardTime: 3,

  /* ── 저장 키 ── */
  keys: {
    best: 'buggicrash_best_score', // v0.2: 최고 기록 = 점수 (v0.1 의 '버틴 초' 키와 섞이지 않게 새 키)
    coins: 'buggicrash_coins',
    upgrades: 'buggicrash_upgrades',
    mute: 'buggicrash_mute',
    onboard: 'buggicrash_onboard',
    stage: 'buggicrash_stage',          // 열린 최고 스테이지
    stageSel: 'buggicrash_stage_sel',   // 고른 스테이지
    runs: 'buggicrash_runs',            // 지금까지 판 수 (연습 보호막)
    shake: 'buggicrash_shake'           // 화면 흔들림 '0' 끔 / '1' 켬 (예전 '2' 강하게도 켬으로 읽음)
  },

  /* ── v0.3 몬스터 (칸에 고정, 자유 이동 없음) ── */
  monsterColors: { mol: '#ff9ec4', can: '#8a9bb8', wing: '#3fe0c0', pud: '#ff5a3c' },
  monsterNames: { mol: '몰랑이', can: '깡통이', wing: '날개사탕', pud: '도화선 푸딩', hard: '단단한 상자', bomb: '폭발 상자', boss: '철통 대장', mid: '왕방울' },
  monsterNum: '#fff6e5',    // 배 숫자 색
  monsterShrink: 0.2,       // HP가 줄수록 몸이 최대 20% 작아짐
  canHpMul: 2,
  wingHpMul: 0.5,
  canChance: 0.18,          // 몬스터 중 깡통이 비율
  wingChance: 0.22,         // 몬스터 중 날개사탕 비율
  shooterBase: 0.10,        // 사수(도화선 푸딩) 비율: 스테이지1 10%, +5%/스테이지, 최대 35%
  shooterPerStage: 0.05,
  shooterMax: 0.35,
  firstShooterAt: 8,        // 첫 사수가 반드시 나오는 시간

  /* ── 적 공격 (공정성 규칙) ── */
  shootInterval: 3,         // 같은 푸딩이 3초마다
  shootTelegraph: 0.7,      // 모든 공격 예고 ≥ 0.6초 (빨간 조준 그림자)
  shootMinGap: 1.0,         // 같은 몬스터 다음 공격까지 ≥ 1초
  maxEnemyBullets: 4,       // 화면의 적 탄 최대 (사수 탄)
  bulletSpeedBase: 140,     // 젤리탄 속도 = 140 + 10 × 스테이지
  bulletSpeedPerStage: 10,
  bulletSpeedCapK: 0.6,     // 탄속 상한 = 버기 이동속도(keyMoveSpeed) × 0.6
  bulletRadius: 7,
  aimShadowColor: 'rgba(255,59,59,0.35)',

  /* ── 버기 하트 ── */
  heartsStart: 5,
  heartsMax: 7,
  bulletDamage: 1,
  lineDamage: 2,            // 위험선에 닿은 몬스터: 하트 2칸 (그 몬스터는 사라짐, 즉사 없음)
  slamDamage: 2,
  hitRadiusK: 0.6,          // 피격 판정 = 스프라이트(반지름 = 키의 절반)의 60% 원
  invulnTime: 1.0,          // 피격 후 무적 (투명도 100↔40% 6회 깜빡임)
  hurtVignette: 'rgba(255,79,154,0.2)',
  hurtVignetteTime: 0.25,
  hurtShake: 4,
  hurtShakeTime: 0.12,
  friendKnockTime: 2,       // 친구 방패: 튕겨 나간 친구를 2초 안에 다시 주우면 복귀
  practiceRuns: 2,          // 첫 2판 연습 보호막 (받는 피해 1회 무효)
  touchLift: 40,            // 터치 기기: 버기를 40 위에 그려 엄지에 가리지 않게
  touchDangerLift: 30,

  /* ── 스테이지 타임라인 (한 판 = 스테이지 1개) ── */
  waveAEnd: 70,             // 0:00~1:10 웨이브 A
  midAt: 75,                // 1:15 중간보스 (10초 전 경고)
  midWarn: 10,
  waveBDensity: 1.4,        // 웨이브 B 몬스터 밀도 +40%
  waveBEnd: 145,            // ~2:25 웨이브 B, 2:30 최종보스 (bossAt)
  stageHpGrowth: 1.15,      // 스테이지 n: 몬스터 HP ×1.15^(n−1)
  stageFallBase: 9,         // 스테이지 n: 하강 속도 9 + n
  maxStage: 20,

  /* ── 중간보스 왕방울 ── */
  midColor: '#b79bff',
  midRadiusK: 0.2,          // 지름 = 화면 폭 40%
  midHpSeconds: 8,          // HP = 최근 30초 초당 피해 × 8초 (600~2500)
  midHpMin: 600,
  midHpMax: 2500,
  midFanEvery: 4,           // 4초마다 부채꼴 젤리탄 5발 (예고)
  midFanCount: 5,
  midFanSpreadDeg: 48,
  midSummonEvery: 8,        // 8초마다 몰랑이 2마리 소환
  midWeakMul: 2,            // 등(위쪽) 약점: 천장 반사로 맞히면 ×2
  midEscapeTime: 20,        // 20초 안에 못 잡으면 도망 + 벽 1줄 추가
  midEnergy: 10,
  scoreMid: 1500,

  /* ── 최종보스 철통 대장 ── */
  slamEvery: 6,             // 내려찍기: 열 1개를 1초 경고 후 2칸 피해
  slamWarn: 1.0,

  /* ── 에너지 (몬스터만 1개 드롭, 중간보스 10) ── */
  energyNeeds: [20, 25, 30],// 20 → 25 → 30 (이후 30) 마다 ⚔창 / 🛡방패 2택
  energyDropChance: 0.19,   // 몬스터 한 마리가 에너지 1개를 떨굴 확률 (한 판 몬스터 ~900마리 → 4~6번)
  energyFireMul: 1.15,      // 창: 올릴 스킬이 없으면 화력 +15%
  shieldColor: 'rgba(143,211,255,0.4)',

  /* 실패 보상은 없다 (주인 결정 2026-12-22: 하트가 생겼으니 잘 피하는 게 실력). */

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

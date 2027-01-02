/* 버기 시티 드리프트 (가제) — 모든 수치·저장 키 (전역 G, 일반 script). 밸런스는 여기만 고친다.
 * 단위: 미터·초·라디안. 지도 좌표는 y 가 아래로 커지는 평면(화면 그림처럼 코스를 그린다), z 가 위.
 * 화면은 캔버스 크기 그대로(가로·세로 모두) — 1~7번의 360×640 논리 화면 대신 레이싱이라 전체 화면 (CONVENTIONS 차이 메모). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.4.2',
    hubUrl: '../../index.html',
    masterVolume: 0.5,

    // ───── 한 판 ─────
    laps: 2, lapsFirst: 1,   // 도시 레이스·타임 어택: 처음 하는 사람의 첫 판은 1바퀴, 그 뒤 2바퀴 (한 판 90초 안)
    checkpoints: 3,          // 한 바퀴를 4구간으로 나눈 체크포인트 3개를 순서대로 지나야 바퀴 인정 (역주행 꼼수 막기)
    aiCount: 4,              // AI 차 4대 + 나 = 5대
    driftSec: 75,            // 드리프트 점수 챌린지 제한 시간
    countdown: 3,
    dt: 1 / 120,             // 고정 계산 간격 (벽 뚫림 없음: 60m/s × 1/120 = 0.5m)

    // ───── 차 물리 (v0.2 클래식 카트 손맛: 즉시·가볍게 · 낮은 속도에서도 잘 돎 · 미끄럼 관성 짧음) ─────
    phys: {
      yaw: 2.75,             // 최대 회전 속도 (rad/s)
      yawLow: 2.5,           // 이 속도(m/s)만 넘어도 회전 속도 최대 → 느릴 때도 잘 돎
      yawFall: 60,           // 빠를수록 조금 둔해짐 (1 / (1 + v / yawFall))
      gripLat: 30,           // 그립 주행 가로 가속 한계(m/s²) → 빠른 급코너는 드리프트가 더 빠름
      steerIn: 24,           // 방향 입력 따라가는 빠르기 (≈0.04초 — 누르는 즉시 꺾임)
      brake: 28, reverseTop: 9, drag: 0.08, roll: 1.2,
      // 드리프트: 방향 + Shift → 차체가 휙 돌며(snap) 미끄러짐. 좌우로 각 조절. 떼면 바로 펴짐.
      driftMinSpeed: 9,      // 이 속도 아래에선 드리프트 안 됨
      driftSnap: 0.42,       // 누르는 순간 차체가 도는 각 (rad ≈ 24°)
      snapSec: 0.07,         //   그 회전에 걸리는 시간
      driftTurn: 1.15,       // 드리프트 중 진행 방향이 도는 빠르기 (rad/s)
      driftSteerK: 0.7,      //   안쪽으로 꺾으면 ×(1+이 값) 더 돌고, 바깥(카운터)이면 ×(1−이 값)
      driftAngle: 26,        // 드리프트 차체 각 (°) 기본
      driftAngleSteer: 14,   //   좌우 입력으로 ± 이만큼 (12°~40°)
      driftAngK: 11,         // 차체 각이 목표 각을 따라가는 빠르기
      driftBrake: 2.2,       // 드리프트 = 살짝 감속 (m/s²)
      straightK: 30,         // 키를 떼면 차체가 진행 방향으로 펴지는 빠르기 (≈0.1초)
      recover: 0.12,         // 떼고 나서 펴지는 시간
      maxSlipDeg: 45,        // HUD 각도 막대 최대
      carHalfW: 1.05, carR: 1.9,
      wallBounce: 0.5, wallLoss: 0.011, wallLossMax: 0.22,   // 벽: 튕겨 나오고 속도는 일부만 잃음 (최대 22%)
      stuckSec: 2.6          // 느리고 거꾸로 서 있으면 이 시간 뒤 코스 위로 되돌림
    },

    // ───── 드리프트 점수·게이지·부스터 ─────
    drift: {
      scoreDeg: 8,           // 이 각 넘게 미끄러져야 점수
      scoreK: 2.2,           // 점수/초 = km/h × (각/30°)^1.15 × 이 값
      gaugeK: 11,            // (v0.3) 게이지/초 (드리프트 중) — 조금만. 저장 게이지는 큰 부스트(kick.gauge) 위주로 참
      comboSec: 1.2,         // 체인: 드리프트가 끝나고 1.2초 안에 다음 드리프트 → 배수 유지·+1 (못 들어가면 끊김)
      multMax: 5,            // 배수 = 1 + 체인 수 (×1 ~ ×5)
      sparkCols: ['#4FC3F7', '#4FC3F7', '#FF9800', '#FF9800', '#FF4FA3'],   // 배수 글자 색 (×1~2 · ×3~4 · ×5)
      failImpact: 12,        // 드리프트 중 이 세기 넘게 벽에 박으면 그 드리프트 점수는 사라짐
      grades: [[400, '좋아!'], [1200, '멋져!'], [2500, '대박!'], [4500, '전설!']],
      // (v0.3) 단계형 차지 「번 부스트」: 드리프트를 유지한 시간(charge)으로 1단 → 2단 → 3단. 꾹 누른 채로는 다시 시작 안 됨(떼었다 다시 눌러야)
      stageSec: [0.2, 0.6, 1.1],                        // 1단 · 2단 · 3단이 되는 차지 시간(초)
      stageCols: ['#4FC3F7', '#FFB300', '#FF3D7F'],    // 1단 파랑 · 2단 주황 · 3단 분홍 (뒷바퀴 불꽃 · 각도 막대)
      skidPlain: '#3A3A44', skidPlainSec: 0.6, skidCitySec: 1.2, skidMix: 0.3   // 자국: 0.6초 이하 회색, 1.2초 이상 가장자리에 도시색 30%
    },
    // (v0.3) 순간 부스트: 드리프트 뗀 뒤 창 안에 가속 키 다시 톡 (터치 = [드리프트] 한 번 더 톡). 단계별 [1단, 2단, 3단]
    kick: {
      win: [0.4, 0.2, 0.2],          // 키보드 창(초): 1단은 넓게(누구나), 2·3단은 0.2초 안이어야 그 단계 — 늦으면(0.4초 안) 1단 작은 부스트로
      winTouch: [0.5, 0.3, 0.3],     // 터치 창(초): 1단 0.5초, 2·3단 0.3초
      sec: [0.3, 0.5, 0.8], acc: [14, 20, 30], topK: [1.05, 1.1, 1.2],
      gauge: [0, 10, 40],            // 성공하면 저장 게이지 + (큰 부스트 위주로 참)
      missSec: 0.2                   // 2·3단을 놓치면 회색 연기 0.2초만 (벌 없음)
    },
    // 게이지 100 = 부스터 1개 저장 (최대 2개). X · Z · Space 로 씀 (v0.3: Ctrl 없음 — Ctrl+W 탭 닫힘 막기). firstGive = 첫 판(튜토리얼) 첫 드리프트에 1개
    boost: { full: 100, stockMax: 2, sec: 1.25, acc: 16, topK: 1.25, firstGive: true },
    // (v0.3) 연출: 부스터 불꽃 3겹 원뿔 · 도시색 · 속도선 · 큰 부스트 흔들림·FOV 펀치 (히트스톱·슬로 없음)
    fx: {
      // (v0.4) 도시별 드리프트 꼬리색 (스키드 가장자리 · 부스트 불꽃 바깥 · 드리프트 꼬리 빛줄). 3단 큰 부스트 꼬리·비네트는 어디서나 보라(big3)
      cityCol: { seoul: '#FFC36B', tokyo: '#FF3FA4', newyork: '#FFC531', busan: '#FF8A5C', jeju: '#6BE3FF', dubai: '#FFD27A' },
      big3: '#A95CFF', trailSec: 0.45,
      flameIn: '#FFFFFF', flameMid: '#FFC36B', flameJit: 0.15, flameJitMs: 60, flameIgnite: 1.6, flameIgniteMs: 80, flameBackMs: 200,
      lines: 24, lineW: 2, lineA: 0.35,
      bigShakePx: 2, bigShakeMs: 180, bigFov: 0.13, bigFovIn: 0.12, bigFovOut: 0.6,   // (v0.3.1) 흔들림 4 → 2px (회의 #24: 기본 ≤2px). 화면 흔들림 합계도 2px 로 자름
      // (v0.3.1 스프린트 #22) 공용 손맛 shared/feel.js: 부스트 발동 그 프레임 흰 번쩍임 + 1·2·3단 다른 음 (feel.tierNote). 레이싱은 히트스톱 없음 (회의 #22·#24)
      feelFlash: [0.06, 0.08, 0.1], feelFlashA: [0.18, 0.26, 0.36],
      failPx: 20, failSec: 0.6
    },

    // ───── 터치: 끌기 조향 + 드리프트·부스터 단추 (키보드와 같은 흐름) ─────
    touch: { full: 80, brakeDy: 46, btn: 88, btnS: 66 },   // 빈 곳 좌우 끌기 = 조향 (full px 면 최대), 아래로 46px = 브레이크 · 오른쪽 아래 드리프트 단추(btn) · 그 위 부스터 단추(btnS)

    // ───── AI ─────
    ai: {
      latAcc: [64, 78],  // 코너 한계 가로 가속 (낮음~높음) — v0.2 카트 손맛(드리프트·순간 부스트)에 맞춰 올림
      top: [54, 59],
      acc: 17, brake: 24,
      rubberGap: 80, rubberK: 0.05,    // 나와 80m 넘게 벌어지면 속도 ±5% (눈에 띄지 않게)
      names: ['토끼 R', '밤까치', '고래 Z', '도토리', '민트 X'],
      colors: ['#FF5A4E', '#3D8BFF', '#FFC531', '#B46BFF', '#27D3C3']
    },

    // ───── 카메라 (기울어진 추적 시점, 차 뒤가 살짝 보임) ─────
    cam: {
      height: 10.5, back: 13.5, pitchDeg: 31, look: 6,
      fovK: 0.82,            // 초점 = min(화면 높이, 화면 폭 × 1.15) × 이 값
      speedFov: 0.07,        // 빠를수록 넓게 (+7%, 속도감)
      boostFov: 0.13, boostBack: 3.2, kickFov: 0.07,
      far: 330, near: 0.6,
      follow: 7.5, yawFollow: 6.0
    },

    // ───── 진행 (실패 보상 없음: 4·5등·메달 없음 = 0 코인) ─────
    coins: { race: [120, 80, 55, 35, 20], ta: { gold: 90, silver: 55, bronze: 30, none: 10 }, drift: { gold: 90, silver: 55, bronze: 30, none: 10 }, lic: 30 },   // lic: 면허 첫 통과 때만 (v0.3)   // 끝까지 달리면 꼴찌도 조금 (2027-01-01 18시 회의)
    // (v0.4) 도시 해금 = 도시별 조건 목록 (하나라도 맞으면 열림). medal: 그 도시에서 동메달 이상(레이스 3등 안 · 타임어택 · 드리프트 아무거나) · lic: 면허 모두 통과.
    //   v0.3 까지의 한 줄 고정(unlock/unlockLic)을 그대로 옮김 → 기존 저장(buggi8_best · buggi8_lic)으로 열린 도시는 그대로 열림. 목록에 없는 도시 = 처음부터 열림.
    unlocks: {
      tokyo: [{ medal: 'seoul' }, { lic: [1, 2] }],
      newyork: [{ medal: 'tokyo' }, { lic: [3, 4] }],
      busan: [{ medal: 'newyork' }],
      jeju: [{ medal: 'busan' }],
      dubai: [{ medal: 'jeju' }]
    },
    // (v0.4) 도시 기믹: 도시마다 주행 라인을 바꾸는 것 하나. on = 변수 하나로 전부 켬/끔 (봇 켬/끔 비교도 이것)
    gim: {
      on: true,
      hairpin: { mult: 2, cueSec: 0.5, cueCol: '#FFC83D' },                         // 부산: 연속 헤어핀 구간 드리프트 체인 점수 ×2 · 코너 0.5초 전 노란 화살표 깜빡임
      wind: { acc: 10, gust: 0.45, rampSec: 0.6, rub: 0.9 },                          // 제주: 옆바람 가로 가속(m/s²) · 돌풍 ±45% · 소리(cueSec) 뒤 밀림이 0.6초에 걸쳐 커짐 · 바람에 밀려 돌담에 붙으면 초당 속도 ×(1−rub·dt) 긁힘
      sand: { grip: 0.35, lat: 0.55, turn: 0.65, charge: 1.5, col: '#E8C07A' },      // 두바이풍: 접지 ×0.35 · 그립 한계 ×0.55 · 드리프트 회전 ×0.75(밖으로 밀림) · 드리프트 차지 ×1.5
      cueSec: 0.7                                                                  // 구간 들어가기 전 안내(소리·글자) 시간
    },
    practiceCoins: 20,     // (v0.3) 첫 판 1바퀴 = 연습 판: 메달·기록 없음, 코인은 이만큼만 (레이스·타임어택 같게)
    // (v0.3) 버기 면허 5개: 한 판 30~60초 짧은 미션. stars = 통과 시간(초) [동(=제한), 은, 금] 안이면 그 별
    lic: [
      { id: 1, city: 'seoul', name: '첫 드리프트 부스트', goal: '드리프트 → 떼는 순간 순간 부스트 1번', limit: 60, stars: [60, 14, 8], need: 1 },
      { id: 2, city: 'seoul', name: '2단 차지', goal: '2단(주황)까지 차지하고 떼기 3번', limit: 60, stars: [60, 30, 21], need: 3 },
      { id: 3, city: 'seoul', name: '큰 부스트', goal: '3단(분홍)에서 떼고 큰 부스트 2번', limit: 60, stars: [60, 40, 28], need: 2 },
      { id: 4, city: 'seoul', name: '부스터 두 번 연속', goal: '부스터 2개 모아 2초 안에 연속으로 쓰기', limit: 60, stars: [60, 42, 32], need: 2, gauge0: 80 },
      { id: 5, city: 'tokyo', name: '깨끗한 한 바퀴', goal: '벽에 안 닿고 한 바퀴', limit: 60, stars: [60, 31, 28.5], need: 1, laps: 1 }
    ],
    licDouble: 2.0,        // 면허 ④: 두 번째 부스터를 첫 번째를 쓴 뒤 이 시간 안에
    cars: [
      { id: 'kart', name: '버기 카트', en: 'Buggi Kart', price: 0, top: 49, acc: 16.5, grip: 15, drift: 1.0, boost: 1.0, shape: 'kart', desc: '가볍고 착한 첫 차. 드리프트 입문용.' },
      { id: 'mogwa', name: '모과 GT', en: 'Mogwa GT', price: 350, top: 54.5, acc: 17.5, grip: 14, drift: 0.95, boost: 1.0, shape: 'gt', desc: '길고 낮은 그랜드 투어러. 직선이 빠름.' },
      { id: 'surf', name: '서프 드리프터', en: 'Surf Drifter', price: 600, top: 51, acc: 17, grip: 13, drift: 1.22, boost: 1.12, shape: 'wagon', desc: '뒤가 잘 미끄러지는 왜건. 게이지가 빨리 참.' },
      { id: 'rocket', name: '네온 로켓', en: 'Neon Rocket', price: 1000, top: 54, acc: 19, grip: 15.5, drift: 1.08, boost: 1.35, shape: 'rocket', desc: '부스터가 가장 센 쐐기 차.' }
    ],
    paints: ['#00C46A', '#FF5A4E', '#3D8BFF', '#FFD23F', '#F4F1EA', '#2B2F3A', '#FF7AC8', '#8C5BFF'],

    // (v0.4) 오늘의 도시 순환: 날짜마다 그날 쓰는 목록(from 이후). 이미 지난 날짜·발표일(2027-01-02)은 v0.3 의 3도시 순환 그대로 → 지난 공식 기록 도시 안 바뀜.
    //   6도시 순환은 발표일 다음 날(2027-01-03)부터, 그날부터 센 날짜 번호로.
    //   (v0.4.1) 첫날은 도쿄(부산 헤어핀은 초보에게 어려워 첫 순환 도시로 안 씀 · 전날 1/2 가 서울이라 서울은 이틀 연속이 됨) → 부산은 6번째(1/8)
    daily: { salt: 'buggi-city-drift-daily:', kstOffsetMin: 540, url: 'https://jetbench.github.io/bwebgame/games/08-city-drift/', car: 'kart',
      rotations: [
        { from: null, cities: ['seoul', 'tokyo', 'newyork'], epoch: 0 },
        { from: '2027-01-03', cities: ['tokyo', 'jeju', 'newyork', 'dubai', 'seoul', 'busan'] }
      ] },

    shakePx: 2, shakeMs: 120,

    keys: {
      coins: 'buggi8_coins', cars: 'buggi8_cars', car: 'buggi8_car', paint: 'buggi8_paint',
      best: 'buggi8_best', ghost: 'buggi8_ghost_', daily: 'buggi8_daily',
      mute: 'buggi8_mute', shake: 'buggi8_shake', onboard: 'buggi8_onboard', quality: 'buggi8_quality', lic: 'buggi8_lic', passport: 'buggi8_passport'
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

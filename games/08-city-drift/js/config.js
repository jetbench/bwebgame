/* 버기 시티 드리프트 (가제) — 모든 수치·저장 키 (전역 G, 일반 script). 밸런스는 여기만 고친다.
 * 단위: 미터·초·라디안. 지도 좌표는 y 가 아래로 커지는 평면(화면 그림처럼 코스를 그린다), z 가 위.
 * 화면은 캔버스 크기 그대로(가로·세로 모두) — 1~7번의 360×640 논리 화면 대신 레이싱이라 전체 화면 (CONVENTIONS 차이 메모). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.1',
    hubUrl: '../../index.html',
    masterVolume: 0.5,

    // ───── 한 판 ─────
    laps: 3,                 // 도시 레이스·타임 어택
    aiCount: 4,              // AI 차 4대 + 나 = 5대
    driftSec: 75,            // 드리프트 점수 챌린지 제한 시간
    countdown: 3,
    dt: 1 / 120,             // 고정 계산 간격 (벽 뚫림 없음: 60m/s × 1/120 = 0.5m)

    // ───── 차 물리 (아케이드 드리프트: 속도 방향이 차 방향을 따라가는 빠르기 = 접지) ─────
    phys: {
      yaw: 2.35,             // 최대 회전 속도 (rad/s, 중간 속도)
      yawLow: 9,             // 이 속도(m/s)까지 회전 속도가 0 → 최대로
      yawFall: 55,           // 빠를수록 회전이 둔해짐 (1 / (1 + v / yawFall))
      steerIn: 7.5,          // 방향 입력 따라가는 빠르기
      brake: 28, reverseTop: 9, drag: 0.08, roll: 1.2,
      driftYaw: 1.5,         // 드리프트 중 회전 배율 (뒤가 미끄러짐)
      driftTrac: 1.9,        // 드리프트 중 접지 (낮을수록 미끄러짐)
      driftKick: 0.16,       // 드리프트 시작 순간 차 뒤를 차 내는 각도
      driftMinSpeed: 13,     // 이 속도 아래에선 드리프트 안 됨
      driftBrake: 3.5,       // 드리프트 키 = 살짝 감속
      driftEndDeg: 7,        // 미끄럼 각이 이 아래로 줄면 드리프트 끝
      maxSlipDeg: 62,        // 미끄럼 각 상한 (스핀 없음 — 초보도 안 돎)
      assistDeg: 48,         // 이 각을 넘으면 회전을 자동으로 덜어 줌 (드리프트 도우미)
      slipScrub: 0.55,       // 미끄러질수록 속도 손실 (sin² × 이 값 / 초)
      recover: 0.35,         // 드리프트 키를 떼면 접지가 돌아오는 시간
      carHalfW: 1.05, carR: 1.9,
      wallBounce: 0.25, wallLoss: 0.018, wallLossMax: 0.32,
      stuckSec: 2.6          // 느리고 거꾸로 서 있으면 이 시간 뒤 코스 위로 되돌림
    },

    // ───── 드리프트 점수·부스터 ─────
    drift: {
      scoreDeg: 10,          // 이 각 넘게 미끄러져야 점수
      scoreK: 2.2,           // 점수/초 = km/h × (각/30°)^1.15 × 이 값
      gaugeK: 24,            // 부스터 게이지/초 = (각/30°) × 이 값 (최대 100, 칸 = 33.4)
      comboSec: 2.6,         // 드리프트가 끝나고 이 안에 다음 드리프트 → 콤보
      comboStep: 0.5, comboMax: 8,   // 배율 = 1 + 0.5 × 콤보 (최대 ×5)
      failImpact: 6,         // 드리프트 중 이 세기 넘게 벽에 박으면 그 드리프트 점수는 사라짐
      grades: [[400, '좋아!'], [1200, '멋져!'], [2500, '대박!'], [4500, '전설!']]
    },
    boost: { cell: 33.4, sec: 1.55, acc: 14, topK: 1.22, firstFill: 34 },

    // ───── AI ─────
    ai: {
      latAcc: [15.5, 17.5],  // 코너 한계 가로 가속 (낮음~높음)
      top: [44, 50],
      acc: 11, brake: 24,
      rubberGap: 70, rubberK: 0.075,   // 나와 70m 넘게 벌어지면 속도 ±7.5% (짧은 판에서 늘 붙어 달림)
      names: ['토끼 R', '밤까치', '고래 Z', '도토리', '민트 X'],
      colors: ['#FF5A4E', '#3D8BFF', '#FFC531', '#B46BFF', '#27D3C3']
    },

    // ───── 카메라 (기울어진 추적 시점, 차 뒤가 살짝 보임) ─────
    cam: {
      height: 10.5, back: 13.5, pitchDeg: 31, look: 6,
      fovK: 0.82,            // 초점 = min(화면 높이, 화면 폭 × 1.15) × 이 값
      speedFov: 0.16,        // 빠를수록 넓게 (속도감)
      boostFov: 0.1, boostBack: 2.2,
      far: 330, near: 0.6,
      follow: 7.5, yawFollow: 6.0
    },

    // ───── 진행 (실패 보상 없음: 4·5등·메달 없음 = 0 코인) ─────
    coins: { race: [120, 70, 40, 0, 0], ta: { gold: 90, silver: 55, bronze: 30 }, drift: { gold: 90, silver: 55, bronze: 30 } },
    cars: [
      { id: 'kart', name: '버기 카트', en: 'Buggi Kart', price: 0, top: 49, acc: 16.5, grip: 9.0, drift: 1.0, boost: 1.0, shape: 'kart', desc: '가볍고 착한 첫 차. 드리프트 입문용.' },
      { id: 'mogwa', name: '모과 GT', en: 'Mogwa GT', price: 350, top: 54.5, acc: 17.5, grip: 8.6, drift: 0.95, boost: 1.0, shape: 'gt', desc: '길고 낮은 그랜드 투어러. 직선이 빠름.' },
      { id: 'surf', name: '서프 드리프터', en: 'Surf Drifter', price: 600, top: 51, acc: 17, grip: 8.0, drift: 1.22, boost: 1.12, shape: 'wagon', desc: '뒤가 잘 미끄러지는 왜건. 게이지가 빨리 참.' },
      { id: 'rocket', name: '네온 로켓', en: 'Neon Rocket', price: 1000, top: 54, acc: 19, grip: 9.4, drift: 1.08, boost: 1.35, shape: 'rocket', desc: '부스터가 가장 센 쐐기 차.' }
    ],
    paints: ['#00C46A', '#FF5A4E', '#3D8BFF', '#FFD23F', '#F4F1EA', '#2B2F3A', '#FF7AC8', '#8C5BFF'],

    daily: { salt: 'buggi-city-drift-daily:', kstOffsetMin: 540, url: 'https://jetbench.github.io/bwebgame/games/08-city-drift/', car: 'kart' },

    shakePx: 2, shakeMs: 120,

    keys: {
      coins: 'buggi8_coins', cars: 'buggi8_cars', car: 'buggi8_car', paint: 'buggi8_paint',
      best: 'buggi8_best', ghost: 'buggi8_ghost_', daily: 'buggi8_daily',
      mute: 'buggi8_mute', shake: 'buggi8_shake', onboard: 'buggi8_onboard', quality: 'buggi8_quality'
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

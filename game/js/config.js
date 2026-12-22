/* 먹실 홉 — 모든 밸런스/표현 값은 여기 한 곳에서. 단위: 월드 유닛(=기준 해상도의 CSS px), 초. */
(function () {
  'use strict';
  var G = (window.G = window.G || {});

  G.CONFIG = {
    // ── 월드 / 화면 ──
    worldWidth: 420,        // 플레이 기둥(column)의 가로 폭. 화면이 넓으면 가운데 정렬, 좌우는 여백
    minViewHeight: 700,     // 최소로 보장되는 세로 시야. scale = min(cssW/worldWidth, cssH/minViewHeight)
    maxDpr: 3,              // devicePixelRatio 상한 (메모리/성능)

    // ── 시간 ──
    fixedDt: 1 / 120,       // 고정 업데이트 간격
    maxFrameDt: 0.1,        // 한 프레임에서 소화할 최대 경과 시간 (탭 복귀/렉 시 시간 점프 방지)

    // ── 물리 ──
    gravity: 1500,          // 아래로 가속도 (유닛/s²)
    airDrag: 0.05,          // 공중 저항 (초당 감쇠 비율)
    maxSpeed: 1500,         // 속도 상한
    playerRadius: 15,
    wallBounce: 0.45,       // 기둥 벽에 부딪혔을 때 반사 계수

    // ── 먹물 실 ──
    ropeMaxLength: 270,     // 이 거리 안의 '위쪽' 핀에만 실을 걸 수 있음
    ropeMinLength: 70,      // 감아 올리기 한계
    ropeReelSpeed: 70,      // 매달려 있는 동안 초당 실이 짧아지는 양 (각운동량 보존 → 스윙이 빨라짐)
    swingAssist: 260,       // 매달린 동안 진행 방향으로 주는 접선 가속 (핀 아래쪽에서만)
    pinMinAbove: 8,         // 핀이 플레이어보다 최소 이만큼 위에 있어야 '위쪽' 핀
    attachHop: 380,         // 바닥에서 실을 걸 때 살짝 튀어 오르는 속도

    // ── 발사 ──
    launchMul: 1.12,        // 놓는 순간 속도 배율
    launchUpBonus: 140,     // 놓을 때 위로 더해 주는 속도 (위로 움직이는 중일 때만)
    launchMinHold: 0.25,    // 이 시간(초) 이상 매달려야 배율/보너스 적용 (연타 악용 방지)

    // ── 핀 생성 ──
    firstPin: { x: 250, y: 200 },
    pinGapMin: 105,         // 핀 사이 세로 간격 최소
    pinGapMax: 165,         // 핀 사이 세로 간격 최대
    pinGapRamp: 0.008,      // 높이 1유닛당 간격 증가량 (난이도 상승)
    pinGapRampMax: 70,      // 간격 증가 상한
    pinMaxDx: 210,          // 연속한 핀의 가로 이동 최대
    pinMinDx: 40,           // 연속한 핀의 가로 이동 최소 (일직선 방지)
    pinMarginX: 42,         // 기둥 좌우 여백
    pinSize: 22,            // 낙관 도장 한 변
    pinSpawnAhead: 500,     // 화면 위쪽으로 미리 생성해 둘 거리
    pinCullBelow: 260,      // 화면 아래로 이만큼 지난 핀은 제거

    // ── 카메라 ──
    cameraLead: 0.40,       // 플레이어를 화면 아래에서 40% 지점에 두도록 따라감 (위로만)
    startCameraY: 90,       // 시작 화면에서 바닥 아래로 보여 줄 여유
    cameraLerp: 5,          // 카메라 추적 속도 (초당)
    deathMargin: 40,        // 화면 아래로 이만큼 벗어나면 게임오버

    // ── 점수 ──
    unitsPerMeter: 40,      // 높이 표시 1m = 40 유닛
    restartDelay: 0.5,      // 게임오버 직후 오입력 방지 대기 (초)

    // ── 표현 ──
    rope: { baseWidth: 3.2, wobble: 1.5, segments: 20, wobbleSpeed: 9 },
    onboardingCycle: 3,     // 손가락 고스트 한 주기 (초). 첫 판, 첫 입력 전까지 반복
    maxParticles: 90,

    palette: {
      hanji: '#F3EBDD',
      ink: '#1E1E24',
      inkLight: '#6B6B73',
      seal: '#C8463D',
      moss: '#7A8C6E',
      gold: '#D9A441'
    },
    font: '"Nanum Myeongjo", "NanumMyeongjo", "Batang", "바탕", "Noto Serif KR", "AppleMyungjo", serif',

    storageKey: 'inkThreadHop.best.v1',
    onboardKey: 'inkThreadHop.onboarded.v1'
  };
})();

/* 버기 블록 레이드 — 모든 수치·팔레트·저장 키. (전역 G 네임스페이스, 일반 script) */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.1',
    hubUrl: '../../index.html',

    // 화면 (논리 좌표)
    W: 360, H: 640,
    cell: 40, boardX: 20, boardY: 226, size: 8,
    trayY: 556, trayH: 80,
    dragLiftTouch: 76,   // 손가락 위로 띄우기 (논리 px)
    dragLiftMouse: 18,

    // 플레이어
    baseHp: 40,
    hpPerUpgrade: 6,
    shieldCap: 40,
    healBetweenFloors: 10,
    baseSlots: 3,

    // 효과 (지운 칸 하나당)
    dmgPerCell: 1,       // 모든 칸
    dmgFireExtra: 2,     // 빨강(불) 추가 공격
    shieldPerCell: 1,    // 파랑(방패)
    healPerCell: 0.6,    // 초록(잎)
    lineBonus: 0.5,      // 동시에 지운 줄 하나 더할 때마다 +50%
    comboStep: 0.25,     // 콤보 1 늘 때마다 +25%
    comboGrace: 3,       // 지우지 못한 배치가 이만큼 이어지면 콤보 끊김

    // 조각 색 확률 (불, 방패, 잎)
    colorWeights: [0.42, 0.30, 0.28],

    // 노란 버기 스킬 (3층 구출 뒤 1회)
    skillDamage: 10, skillShield: 6,

    // 별사탕: 클리어 보상만 (패배 보상 없음, 2026-12-22 주인 결정)
    starsPerFloor: [0, 4, 5, 6, 8, 15],   // [층] 클리어 시

    upgrades: {
      hp: { max: 5, cost: [4, 10, 18, 28, 40], name: '시작 HP +6' },
      slot: { max: 1, cost: [25], name: '부적 칸 +1' }
    },

    shake: { off: 0, on: 1 },   // 흔들림 최대 px: 끔 / 켬(기본). 주인 피드백으로 예전 약하게(2px)의 절반, 1번 게임 켬(상한 약 1px)과 같은 세기
    shakeMs: 120,               // 부드럽게 줄어드는 시간(지수 감쇠 시간상수 = 이 값 × 0.4)
    shakeFreq: 9,               // Hz, 무작위 떨림 대신 사인 오프셋

    keys: {
      best: 'buggi2_best_floor',
      coins: 'buggi2_stars',
      upgrades: 'buggi2_upgrades',
      mute: 'buggi2_mute',
      shake: 'buggi2_shake',
      run: 'buggi2_run',
      onboard: 'buggi2_onboard'
    },
    masterVolume: 0.5,

    palette: {
      night: '#141A33', shade: '#2B3A6B', lantern: '#FFB547', danger: '#FF4F5E', paper: '#F2E8D5', ink: '#10151C',
      buggi: '#00E07A', buggiShade: '#00bd7c', scarf: '#fff200',
      yellow: '#e8f05a', yellowShade: '#c9d23e', pinkScarf: '#ff7eb6', pinkScarfShade: '#e0609a',
      fire: '#FF6B4A', fireDark: '#c8432c',
      shield: '#5B9BFF', shieldDark: '#3466c4',
      leaf: '#4FD67A', leafDark: '#2a9e51',
      junk: '#7a7f96', junkDark: '#4c5068',
      boardBg: '#1d2546', boardLine: '#2B3A6B'
    },
    buggiHeight: 74, friendHeight: 58
  };
})(typeof window !== 'undefined' ? window : globalThis);

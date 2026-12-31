/* 버기 블록 레이드 — 모든 수치·팔레트·저장 키. (전역 G 네임스페이스, 일반 script) */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.3.1',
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
    fitFromFloor: 4,     // (v0.3 회의 #12) 이 층부터 손패에 놓을 자리 있는 조각 1개 보장 (0 = 끔). 4→5층 절벽(자리 없음 패배) 완화
    fitPerFloor: 1,      // (v0.3) 그 보장을 한 층에 몇 번까지 (많으면 무작위 봇도 깸: 3번이면 무작위 4.6%)
    baseSlots: 3,

    // 효과 (지운 칸 하나당)
    dmgPerCell: 1,       // 모든 칸
    dmgFireExtra: 2,     // 빨강(불) 추가 공격
    shieldPerCell: 1,    // 파랑(방패)
    healPerCell: 0.6,    // 초록(잎)
    lineBonus: 0.5,      // 동시에 지운 줄 하나 더할 때마다 +50%
    comboStep: 0.25,     // 콤보 1 늘 때마다 +25%
    comboGrace: 3,       // 지우지 못한 배치가 이만큼 이어지면 콤보 끊김

    // 부적 수치 (v0.3.1 회의 #13: core.js 에서 옮김 → bot-sim --set charm.x=값 으로 튜닝, 표 docs/block-raid-bot-report.md §부적)
    charm: {
      fireMult: 2.5,      // 불꽃: 빨강 추가 공격 × (v0.3: 1.5)
      wallLines: 2, wallShield: 12,  // 두 겹 방패: N줄 이상 동시에 지우면 방패 + (v0.3: 6)
      sproutCombo: 2, sproutHeal: 3, // 새싹: 콤보 N부터 지울 때마다 HP + (그대로)
      broomPer: 5,        // 먼지털이: 회색 1칸당 공격 + (v0.3: 4)
      lanternStep: 1.75,  // 등불: 콤보 배수 늘어나는 속도 × (v0.3: 2, 누적형이라 조금 늦춤)
      thornMult: 2,       // 가시 방패: 막은 피해 × 만큼 되갚기 (v0.3: 1)
      thornShield: 1.2    // 가시 방패: 파랑 방패 얻는 양 × (v0.3.1 새로)
    },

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
      onboard: 'buggi2_onboard',   // v0.1 손 힌트를 본 적 있음
      tut: 'buggi2_tut2'           // v0.2 3수 튜토리얼을 봄 (v0.2.1: v0.1 힌트 키와 따로 → 기존 유저도 한 번 봄)
    },
    masterVolume: 0.5,

    // 첫 판 3수 튜토리얼 (v0.2, 회의 #11). buggi2_tut2 가 없을 때 첫 판만(v0.2.1: 원래 buggi2_onboard 를 같이 써서 v0.1 유저는 못 봤음), 설정 「튜토리얼 다시 보기」로 다시.
    // 판 = 맨 아래 줄 빨강(가운데 3칸 빔) + 그 위 줄 파랑(오른쪽 2칸 빔). 조각은 한 번에 하나, 정해진 칸에만 놓인다.
    //  ① 1칸 빨강 → (2,7)  ② 2칸 빨강 → (3,7) 빨간 줄 지움 → 빛 궤적 + 피해  ③ 2칸 파랑 → (5,6) 파란 줄 → 다음 턴 공격을 막음
    // 박쥐 HP 는 튜토리얼 판에서만 +hpBonus (①②③ 피해 24+10 으로 쓰러지면 ③의 「막기」를 못 보여 줌 → 6 남김)
    tutorial: {
      hpBonus: 12,
      fire: [0, 1, 5, 6, 7], shield: [0, 1, 2, 3, 4, 7],   // 미리 채울 칸 (x): 7줄 빨강(2·3·4 빔), 6줄 파랑(5·6 빔)
      steps: [
        { s: 0, c: 1, x: 2, y: 7, text: '조각을 끌어 놓아요' },
        { s: 1, c: 1, x: 3, y: 7, text: '빨간 줄을 채워요!' },
        { s: 1, c: 2, x: 5, y: 6, text: '방패 줄로 막아요' }
      ],
      done: '잘했어요! 계속해요', trailSec: 0.35, fingerSec: 0.4
    },
    // 줄 색 범례 칩 (v0.2): 공격·방어·회복. 지울 때 0.25초 1→1.18→1
    legend: { atk: '#FF6B5A', def: '#5AB8FF', heal: '#7BE08A', line: '#FFF4E0', popSec: 0.25 },
    hintColor: '#FFB547', warnLine: '#FF5A6E',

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

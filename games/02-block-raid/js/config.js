/* 버기 블록 레이드 — 모든 수치·팔레트·저장 키. (전역 G 네임스페이스, 일반 script) */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.5.2',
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
      thornShield: 1.2,   // 가시 방패: 파랑 방패 얻는 양 × (v0.3.1 새로)
      // v0.4 스테이지를 깨면 열리는 부적 (config.charmUnlock)
      frostDmg: 4,        // 서리 장갑: 얼음이 한 번에 깨지고, 깬 얼음 1개당 공격 +
      emberR: 2,          // 불씨 주머니: 폭탄 범위 (기본 1 = 3×3, 2 = 5×5)
      emberLava: 2,       // 〃 용암 식히면 공격 × (칸당 3 → 6)
      shellShield: 2, shellHeal: 1,  // 조개 나팔: 방울 1개당 방패 + 더, HP +
      featherDmg: 10,     // 깃털 부적: 연쇄(떨어져 또 지움) 또는 물결로 지운 줄마다 공격 +
      starR: 1, starDmg: 0.15         // 별빛 등잔: 어둠 시야 +1칸, 모든 공격 +15%
    },

    // (v0.5 스프린트 #21) 3층 공명 3택1: 3층을 깨면 보통 부적 가게 대신 「부적 3장(1장은 보유 부적과 공명 보장) 또는 HP 회복」.
    // 공명 = 같은 줄 색(fam: red 빨강 공격 · blue 파랑 방어 · green 초록 콤보·회복) 부적 2개 이상 → 그 부적들 효과 +bonus.
    reso: { floor: 3, bonus: 0.3, healPct: 0.3, fxSec: 0.5 },
    botReso: { noviceHeal: 0.7, noviceGold: 0.6, expertHeal: 0.75, expertGold: 0.45 },   // 봇(tools/bot-sim.js)의 3층 선택 성향 (게임에는 안 씀)
    floorHpMult: [1, 1.05, 1.13, 1.15, 1],   // (v0.5.1) 층별 몬스터 HP 배수: 4층 압박 +15% ≥ 3층 +13% (회의 결정. v0.5 는 3층 1.15 > 4층 1.12 로 거꾸로였음)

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

    // (v0.5 스프린트 #21) 타격감: 명중 흰 번쩍임 80ms, 히트스톱 일반 50ms / 강공·치명(2줄 이상·콤보 5+·피해 20+) 90ms, 8콤보 퍼펙트
    // (v0.5.1 스프린트 #22) 콤보 음: 콤보 2부터 +1반음(최대 +7) — 회의 결정대로 복구 (v0.5 는 3부터였음). 계산은 공용 shared/feel.js
    hitFx: { flashSec: 0.08, stop: 0.05, stopCrit: 0.09, comboFrom: 2, semiMax: 7, perfect: 8 },
    omen: { sec: 1.5, beats: [0.15, 0.75], vignette: 0.3 },   // 5층 보스 입장 전조: 심장박동 2번(시각), 가장자리 붉은 비네트 불투명 30%
    shake: { off: 0, on: 1 },   // 흔들림 최대 px: 끔 / 켬(기본). 주인 피드백으로 예전 약하게(2px)의 절반, 1번 게임 켬(상한 약 1px)과 같은 세기
    shakeMs: 120,               // 부드럽게 줄어드는 시간(지수 감쇠 시간상수 = 이 값 × 0.4)
    shakeFreq: 9,               // Hz, 무작위 떨림 대신 사인 오프셋

    // (v0.5.1 스프린트 #22) 「오늘의 던전」 데일리: KST 날짜 시드. 스테이지는 cycle 차례로(6일마다 한 바퀴), 몬스터 HP × hp[스테이지] 로 난이도를 맞춤
    //  (처음 봇 30일 정복률 편차 ≤15pp, tools/curve.js --daily 30). 첫 판만 공식 기록, 그 뒤는 연습. 공유 글·결과 카드(360×480)
    daily: { kstOffsetMin: 540, salt: 'buggi-block-daily:', cycle: [1, 4, 2, 5, 3, 6], hp: [1.16, 1.02, 1, 0.94, 0.78, 0.72],
      url: 'https://jetbench.github.io/bwebgame/games/02-block-raid/', cardW: 360, cardH: 480, cardBg: '#1B1F3B', cardBar: '#FFD166', popSec: 0.4 },

    keys: {
      best: 'buggi2_best_floor',
      coins: 'buggi2_stars',
      upgrades: 'buggi2_upgrades',
      mute: 'buggi2_mute',
      shake: 'buggi2_shake',
      run: 'buggi2_run',
      onboard: 'buggi2_onboard',   // v0.1 손 힌트를 본 적 있음
      tut: 'buggi2_tut2',          // v0.2 3수 튜토리얼을 봄 (v0.2.1: v0.1 힌트 키와 따로 → 기존 유저도 한 번 봄)
      daily: 'buggi2_daily',       // v0.5.1 오늘의 던전 {v:1, date, tries, done, off:{stage, floor, win, reso, charms, stars, combo, time}, prac}
      stages: 'buggi2_stages'      // v0.4 스테이지 진행 {v:1, st:[별 0~3 ×6], hard:[하드 클리어 ×6], seen:[규칙 안내 봄 ×6]}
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
    // ───── v0.4 스테이지 (주인 2027-01-01 「5레벨 깨면 스테이지 만들자」) ─────
    // 1스테이지 = 5층(5층 보스). 스테이지마다 새 규칙 (숫자만 여기, 규칙 코드는 core.js). 몬스터·보스 패턴은 core.js STAGE_MONSTERS.
    // 1 초원 = v0.3.1 그대로(회귀 기준). 색·배경·음악은 theme / music.
    cascadeBonus: 0.5,      // 연쇄(바람·물결에 밀려 또 지움) 한 단계마다 +50%
    stageStarMult: [1, 1.2, 1.4, 1.6, 1.8, 2],   // 층 클리어 별사탕 × (스테이지별)
    firstClearBonus: [10, 14, 18, 22, 26, 40],   // 스테이지 첫 클리어 별사탕
    hard: { hp: 1.35, atk: 1.2, starMult: 1.5 }, // 6스테이지를 깨면 열리는 하드 모드
    starHp: 0.5,
    lockMax: 6,             // 판 위 잠긴 칸 최대 (넘으면 잠그기 행동이 헛침)            // 별 2: 보스를 쓰러뜨릴 때 HP 가 이 비율 이상
    stages: [
      { id: 'meadow', name: '초원', sub: '처음 배우는 들판',
        rules: [['line', '줄을 지우면 그 색으로 싸워요'], ['bubble0', '예고 말풍선을 보고 대비해요']],
        challenge: { stat: 'multi', n: 2, text: '2줄 이상 동시에 지우기 2번' },
        theme: { sky: ['#141A33', '#1a2248'], hill: '#2B3A6B', arena: '#1f2a55', board: '#1d2546', cellA: '#222c55', cellB: '#25305c', accent: '#FFB547', deco: 'stars', icon: 'meadow' } },
      { id: 'ice', name: '얼음 골짜기', sub: '두 번 지워야 깨지는 얼음',
        ice: { start: [0, 1, 1, 2, 2] },   // 층마다 처음 얼어 있는 칸 (v0.5: [1,2,3,3,4] 과다 → 줄임)
        rules: [['ice', '얼음 칸은 두 번 지워야 깨져요'], ['freeze', '몬스터가 블록을 꽁꽁 얼려요']],
        challenge: { stat: 'ice', n: 20, text: '얼음 20개 깨기' },   // (v0.5: 시작 얼음이 줄어 26 → 20, 잘하는 봇 별3 약 40%)
        theme: { sky: ['#0f2038', '#1f4266'], hill: '#3a6a94', arena: '#1a3656', board: '#17304d', cellA: '#1d3a5c', cellB: '#214266', accent: '#bfe8ff', deco: 'snow', icon: 'ice' } },
      { id: 'volcano', name: '불꽃 화산', sub: '번지는 용암, 펑 터지는 폭탄',
        lava: { every: 3, start: [2, 2, 3, 3, 3], max: 9, dmg: 3 },   // (v0.5: 시작 용암 [1,1,2,2,2] → 늘림, 화산이 너무 쉬웠음)   // 3수마다 한 칸 번짐, 지우면 칸당 공격 +3
        bomb: { chance: 0.3 },             // 새 조각 3개마다 폭탄 블록 하나 나올 확률
        rules: [['lava', '용암이 3수마다 번져요. 줄로 식혀요!'], ['bomb', '폭탄 블록을 지우면 둘레 3×3 펑!']],
        challenge: { stat: 'bombs', n: 5, text: '폭탄 5번 터뜨리기' },
        theme: { sky: ['#2a0f12', '#4d1d14'], hill: '#7a2a18', arena: '#3a1612', board: '#331512', cellA: '#3d1b16', cellB: '#44201a', accent: '#ff9b3d', deco: 'ember', icon: 'volcano' } },
      { id: 'sea', name: '물결 바다', sub: '밀려오는 물결, 연쇄 방울',
        wave: { every: 3 },                // 3수마다 화살표 줄이 오른쪽으로 한 칸 (끝은 왼쪽으로 돌아옴)
        bubble: { start: [3, 4, 4, 5, 5], shield: 2 },   // 방울 1개 터지면 방패 +2
        rules: [['wave', '물결이 화살표 줄을 한 칸씩 밀어요'], ['bubblec', '방울 하나를 지우면 붙은 방울이 다 터져 방패!']],
        challenge: { stat: 'bubbles', n: 40, text: '방울 40개 터뜨리기' },
        theme: { sky: ['#07213a', '#0c3e52'], hill: '#11607a', arena: '#0c3048', board: '#0b2a40', cellA: '#0f3450', cellB: '#123b59', accent: '#7fe3ff', deco: 'bubble', icon: 'sea' } },
      { id: 'sky', name: '바람 하늘성', sub: '블록을 미는 바람, 잠긴 칸',
        wind: { every: 5 },                // 5수마다 바람이 모든 블록을 한쪽 끝으로 밀어요 (↓ → ↑ ← 차례). 밀려서 찬 줄은 지워지고 또 밀림(연쇄)
        lock: { start: [0, 1, 2, 2, 2] },  // 잠긴 칸: 놓을 수 없고 그 줄은 안 지워짐
        key: { chance: 0.55, open: 2, dmg: 6 },   // 열쇠 블록을 지우면 가까운 잠금 2개 열림 + 칸당 공격 6
        rules: [['wind', '5수마다 바람이 블록을 한쪽으로 밀어요 → 연쇄!'], ['lock', '잠긴 칸은 열쇠 블록을 지워 열어요']],
        challenge: { stat: 'keys', n: 10, text: '열쇠 10번 쓰기' },
        theme: { sky: ['#2b2f6e', '#6a78c0'], hill: '#8d98d8', arena: '#3a4290', board: '#2f3680', cellA: '#363e8e', cellB: '#3c4598', accent: '#fff2b0', deco: 'cloud', icon: 'sky' } },
      { id: 'dark', name: '어둠의 성', sub: '불빛 주변만 보여요',
        dark: { r: 2 },                    // (v0.5: 1 → 2, 너무 좁았음) 빨강 블록·방금 놓은 조각·끌고 있는 조각 둘레 r 칸만 보임
        ice: { start: [1, 1, 2, 2, 2] }, lava: { every: 4, start: [0, 1, 1, 1, 1], max: 6, dmg: 3 },
        bomb: { chance: 0.2 }, lock: { start: [0, 0, 0, 1, 1] }, key: { chance: 0.5, open: 2, dmg: 6 },
        rules: [['dark', '빨강 블록과 손가락 둘레만 보여요'], ['boss3', '마지막 보스는 세 번 모습이 바뀌어요']],
        challenge: { stat: 'turnsMax', n: 60, text: '60수 안에 정복' },
        theme: { sky: ['#07060c', '#17102a'], hill: '#2a1d44', arena: '#130e22', board: '#110d1e', cellA: '#191329', cellB: '#1c162e', accent: '#c99bff', deco: 'fog', icon: 'dark' } }
    ],
    // 스테이지를 깨면 새 부적이 부적 가게에 나온다 (그 다음 스테이지부터)
    charmUnlock: ['frost', 'ember', 'shell', 'feather', 'starlamp', null],
    // 스테이지 음악 (Web Audio 합성 순환). bpm, 파형, 음 (반음: 0 = A3 220Hz), 베이스
    music: [
      { bpm: 96, wave: 'triangle', mel: [12, -1, 16, -1, 19, -1, 16, 14, 12, -1, 9, -1, 7, -1, -1, -1], bass: [0, -1, -1, -1, 5, -1, -1, -1, 7, -1, -1, -1, 5, -1, -1, -1], vol: 0.05 },
      { bpm: 80, wave: 'sine', mel: [24, -1, 27, -1, 31, -1, 27, -1, 26, -1, 22, -1, 19, -1, -1, -1], bass: [0, -1, -1, -1, -1, -1, -1, -1, -4, -1, -1, -1, -1, -1, -1, -1], vol: 0.05, bell: true },
      { bpm: 124, wave: 'sawtooth', mel: [12, 12, 15, -1, 12, 17, 15, -1, 12, 12, 15, -1, 18, 17, 15, 10], bass: [0, -1, 0, -1, 0, -1, 0, 3, 0, -1, 0, -1, -2, -1, -2, -1], vol: 0.03 },
      { bpm: 88, wave: 'sine', mel: [19, -1, 21, 23, -1, 26, -1, 23, 21, -1, 19, -1, 16, -1, 14, -1], bass: [0, -1, -1, 7, -1, -1, 0, -1, 5, -1, -1, 12, -1, -1, 5, -1], vol: 0.05 },
      { bpm: 108, wave: 'triangle', mel: [24, 28, 31, 28, 24, 28, 31, 36, 26, 29, 33, 29, 26, 29, 33, 38], bass: [0, -1, -1, -1, 7, -1, -1, -1, 2, -1, -1, -1, 9, -1, -1, -1], vol: 0.035 },
      { bpm: 70, wave: 'square', mel: [12, -1, -1, 13, -1, -1, 12, -1, 8, -1, -1, 7, -1, -1, -1, -1], bass: [0, -1, -1, -1, -1, -1, -1, -1, 1, -1, -1, -1, -1, -1, -1, -1], vol: 0.025 }
    ],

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

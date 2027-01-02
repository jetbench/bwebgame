/* 버기 모험단: 레벨업 — 모든 수치·팔레트·저장 키 (전역 G, 일반 script). 밸런스는 여기만 고친다.
 * 이름·몬스터·맵은 모두 이 게임만의 오리지널. 직업은 일반 명사(기사·마법사·요정)만 쓴다. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.6.2',
    hubUrl: '../../index.html',
    shareUrl: 'https://jetbench.github.io/bwebgame/games/06-buggi-quest/',
    W: 360, H: 640,
    step: 1 / 30,                  // 규칙 한 걸음 (초). 화면은 60fps 로 그리고 규칙은 고정 걸음으로 (봇과 같은 결과)

    keys: {
      save: 'buggi6_save', saveBak: 'buggi6_save_bak', mute: 'buggi6_mute', shake: 'buggi6_shake', onboard: 'buggi6_onboard', dark: 'buggi6_dark', daily: 'buggi6_daily', saveBak2: 'buggi6_save_bak2', tab: 'buggi6_tab', parts: 'buggi6_parts', hints: 'buggi6_hints'
    },

    // 레벨
    maxLv: 35,
    matPity: 8,   // 재료 없이 8마리 잡으면 다음 처치는 꼭 재료
    expEarly: { until: 8, add: 1.0 },   // Lv1~7 은 필요 경험치를 더 (Lv1 ×2 → Lv7 ×1.14): 첫 10분 Lv5~6, Lv8 부터는 그대로
    expNeed: function (lv) { var e = this.expEarly, m = lv < e.until ? 1 + e.add * (e.until - lv) / (e.until - 1) : 1; return Math.round((40 * Math.pow(lv, 1.75) + 36) * m); },
    pickEvery: 5,                  // 5레벨마다 2택1

    // 직업 (Lv1 값 + 레벨당 성장). range = 기본 공격 거리, aspd = 기본 공격 간격(초)
    classes: {
      knight: {
        name: '기사', icon: '🛡', color: '#C9D3DE',
        desc: '가까이 붙어 싸워요. 튼튼하고, 돌진으로 몬스터를 끌어모아요.',
        hp: [130, 19], mp: [30, 2], atk: [10.5, 3.7], def: [6, 1.5], spd: 145, range: 38, aspd: 0.42,   // v0.5 이동 125→145 · 공격 간격 0.5→0.42 (분당 처치 직업 격차 ≤20%)
        hpRegen: 1.6, mpRegen: 1.2, evade: 0, proj: null, wMul: 1.15,
        base: 'dash', tree: [['whirl', 'wall'], ['quake', 'roar']]
      },
      mage: {
        name: '마법사', icon: '✨', color: '#B9A6F0',
        desc: '멀리서 여러 마리를 한 번에! 마나를 아껴 쓰고, 몸은 약해요.',
        hp: [74, 11], mp: [90, 8], atk: [8.4, 1.8], def: [2, 0.6], spd: 120, range: 160, aspd: 0.6,
        hpRegen: 0.8, mpRegen: 3.2, evade: 0, wMul: 1.1, proj: { speed: 300, splash: 26, color: '#B9A6F0' },
        base: 'fireball', tree: [['frost', 'spring'], ['meteor', 'chain']]
      },
      fairy: {
        name: '요정', icon: '🍃', color: '#9BD86A',
        desc: '활을 빠르게 쏘고 잘 피해요. 숲의 정령을 불러 함께 싸워요.',
        hp: [88, 11], mp: [55, 4], atk: [3.8, 0.86], def: [3, 0.9], spd: 138, range: 175, aspd: 0.4,
        hpRegen: 1.1, mpRegen: 2.0, evade: 0.15, wMul: 0.75, proj: { speed: 420, splash: 0, color: '#F2E28A' },
        base: 'spirit', tree: [['triple', 'windstep'], ['rain', 'bigspirit']]
      }
    },

    // 스킬. mult = 공격력 배수, r = 범위, cd = 쿨타임(초), mp = 마나
    skills: {
      dash: { name: '돌진 베기', cd: 6, mp: 6, mult: 2.0, r: 52, dist: 120, taunt: 170, desc: '앞의 몬스터에게 돌진해 베고, 주변 몬스터를 끌어모아요' },
      whirl: { name: '회전 베기', cd: 6, mp: 10, mult: 2.1, r: 92, desc: '빙글 돌며 둘레의 몬스터를 모두 베어요' },
      wall: { name: '방패 벽', cd: 14, mp: 10, dur: 4, cut: 0.6, desc: '4초 동안 받는 피해 60% 감소' },
      quake: { name: '대지 내려찍기', cd: 12, mp: 16, mult: 2.8, r: 115, stun: 1.5, desc: '넓게 내려찍어 1.5초 기절' },
      roar: { name: '수호 함성', cd: 20, mp: 14, heal: 0.3, dur: 8, buff: 1.35, desc: '체력 30% 회복 + 8초 공격력 35% 상승' },
      fireball: { name: '불꽃 구슬', cd: 3.5, mp: 14, mult: 2.3, r: 62, desc: '터지는 불꽃 구슬을 던져요' },
      frost: { name: '얼음 고리', cd: 8, mp: 18, mult: 1.6, r: 100, slow: 0.5, dur: 3, desc: '둘레를 얼려 3초 동안 느리게' },
      spring: { name: '마나 샘', cd: 16, mp: 0, restore: 0.5, dur: 6, regen: 3, desc: '마나 50% 회복 + 6초 마나 회복 3배' },
      meteor: { name: '검은 운석', cd: 11, mp: 30, mult: 3.8, r: 125, delay: 0.6, desc: '잠시 뒤 큰 별똥이 떨어져요' },
      chain: { name: '번개 사슬', cd: 7, mp: 20, mult: 2.2, n: 6, hop: 150, desc: '번개가 몬스터 6마리를 건너뛰며 때려요' },
      spirit: { name: '숲의 망령', cd: 16, mp: 16, dur: 12, mult: 0.55, every: 0.55, range: 170, desc: '12초 동안 정령이 곁에서 함께 쏴요' },
      triple: { name: '세 갈래 화살', cd: 4, mp: 9, mult: 1.6, n: 3, desc: '가까운 몬스터 셋에게 한꺼번에 쏴요' },
      windstep: { name: '바람 걸음', cd: 9, mp: 8, dist: 110, dur: 1.2, crit: 3, desc: '뒤로 훌쩍 피하고 1.2초 무적, 다음 3발은 치명타' },
      rain: { name: '화살비', cd: 10, mp: 22, mult: 0.9, r: 100, ticks: 5, desc: '1.5초 동안 화살이 다섯 번 쏟아져요' },
      bash: { name: '방패 치기', cd: 5, mp: 8, mult: 2.2, r: 95, stun: 0.8, desc: '앞의 몬스터를 방패로 쳐서 멀리 날리고 잠깐 기절' },
      blades: { name: '칼날 폭풍', cd: 12, mp: 16, mult: 0.75, r: 95, ticks: 6, every: 0.4, desc: '2.4초 동안 몸 둘레를 칼날이 돌아요' },
      icespear: { name: '얼음 창', cd: 5, mp: 14, mult: 2.4, len: 280, w: 26, slow: 0.4, desc: '일직선의 몬스터를 모두 꿰뚫고 느리게' },
      orb: { name: '검은 구체', cd: 9, mp: 22, mult: 0.6, r: 55, dur: 2.2, spd: 130, every: 0.25, desc: '천천히 굴러가며 둘레를 계속 때리는 구슬' },
      vine: { name: '덩굴 올가미', cd: 9, mp: 14, mult: 1.3, r: 90, stun: 2, desc: '덩굴이 솟아 둘레 몬스터를 2초 묶어요' },
      pierce: { name: '꿰뚫는 화살', cd: 5, mp: 10, mult: 2.6, len: 320, w: 22, desc: '일직선으로 날아가 모두 꿰뚫어요' },
      bigspirit: { name: '고목 망령', cd: 22, mp: 24, dur: 15, mult: 1.3, every: 0.5, range: 190, splash: 40, desc: '15초 동안 큰 정령이 터지는 빛을 쏴요' }
    },
    // v0.3 스킬 위주: 직업마다 7개, 레벨로 열림, 4칸에 골라 끼움, 스킬마다 변형 1개 고름 (언제든 바꿈)
    skillSets: {
      knight: ['dash', 'whirl', 'wall', 'quake', 'roar', 'bash', 'blades'],
      mage: ['fireball', 'frost', 'chain', 'spring', 'meteor', 'icespear', 'orb'],
      fairy: ['spirit', 'triple', 'windstep', 'rain', 'bigspirit', 'vine', 'pierce']
    },
    unlockLv: [1, 2, 4, 6, 9, 12, 16], skillSlots: 4, skillGrow: 0.035,   // 스킬 위력: 열린 뒤 1레벨마다 +3.5%
    // 변형: m = 곱하기, add = 더하기, f = 특별 효과 (burn 불 장판 · pull 끌어당김 · twice 한 번 더 · leech 피해의 몇 % 회복 · stun/slow · lines 여러 줄 · endBoom 끝에서 폭발 · shots 여러 발 · shield 방패 벽 · healPct 회복)
    vars: {
      dash: [{ n: '회오리 돌진', d: '끝에서 베는 범위 +40%', m: { r: 1.4 } }, { n: '연속 돌진', d: '쿨 40% 짧게, 위력 −20%', m: { cd: 0.6, mult: 0.8 } }],
      whirl: [{ n: '두 바퀴', d: '0.45초 뒤 한 번 더 돌아요', f: { twice: 1 } }, { n: '빨아들이기', d: '둘레 몬스터를 가운데로 끌어당겨요', f: { pull: 1 } }],
      wall: [{ n: '긴 방패', d: '지속 +50%', m: { dur: 1.5 } }, { n: '빛 방패', d: '켤 때 체력 15% 회복', f: { healPct: 0.15 } }],
      quake: [{ n: '갈라진 땅', d: '3초 동안 땅이 타올라요', f: { burn: 1 } }, { n: '긴 기절', d: '기절 2배', m: { stun: 2 } }],
      roar: [{ n: '전투 함성', d: '공격력 상승 +20%p 더', m: { buff: 1.15 } }, { n: '회복 함성', d: '회복 ×1.8', m: { heal: 1.8 } }],
      bash: [{ n: '넓은 치기', d: '범위 +40%', m: { r: 1.4 } }, { n: '울리는 방패', d: '맞은 몬스터가 3초 느려져요', f: { slow: 0.5 } }],
      blades: [{ n: '긴 폭풍', d: '4번 더 돌아요', add: { ticks: 4 } }, { n: '흡혈 칼날', d: '준 피해의 6% 만큼 체력 회복', f: { leech: 0.06 } }],
      fireball: [{ n: '불바다', d: '터진 자리가 3초 동안 타요', f: { burn: 1 } }, { n: '세 갈래 구슬', d: '구슬 3개, 하나는 위력 −35%', f: { shots: 3 }, m: { mult: 0.65 } }],
      frost: [{ n: '얼음 감옥', d: '느리게 대신 1.2초 얼림', f: { stun: 1.2 } }, { n: '큰 얼음 고리', d: '범위 +40%', m: { r: 1.4 } }],
      chain: [{ n: '긴 사슬', d: '4마리 더 건너뛰어요', add: { n: 4 } }, { n: '굵은 번개', d: '위력 +50%, 2마리 덜', m: { mult: 1.5 }, add: { n: -2 } }],
      spring: [{ n: '샘물 방패', d: '2초 동안 받는 피해 60% 감소', f: { shield: 2 } }, { n: '빠른 샘', d: '쿨 40% 짧게', m: { cd: 0.6 } }],
      meteor: [{ n: '별똥 두 개', d: '0.45초 뒤 한 번 더 떨어져요', f: { twice: 1 } }, { n: '빠른 별똥', d: '더 빨리 떨어지고 쿨 30% 짧게', m: { delay: 0.5, cd: 0.7 } }],
      icespear: [{ n: '창 셋', d: '창 3개를 부채꼴로', f: { lines: 3 }, m: { mult: 0.8 } }, { n: '얼어붙는 창', d: '느리게 대신 1초 얼림', f: { stun: 1 } }],
      orb: [{ n: '큰 구슬', d: '범위 +40%', m: { r: 1.4 } }, { n: '터지는 끝', d: '멈출 때 크게 터져요', f: { endBoom: 1 } }],
      spirit: [{ n: '오래 머무는 정령', d: '지속 +60%', m: { dur: 1.6 } }, { n: '불 정령', d: '위력 +40%', m: { mult: 1.4 } }],
      triple: [{ n: '다섯 갈래', d: '화살 5발', add: { n: 2 } }, { n: '불 화살', d: '맞은 곳이 3초 동안 타요', f: { burn: 1 } }],
      windstep: [{ n: '먼 걸음', d: '거리 +50%', m: { dist: 1.5 } }, { n: '바람 칼날', d: '떠난 자리에 바람 칼날', f: { endBoom: 1 } }],
      rain: [{ n: '긴 비', d: '3번 더', add: { ticks: 3 } }, { n: '넓은 비', d: '범위 +40%', m: { r: 1.4 } }],
      bigspirit: [{ n: '센 빛', d: '위력 +40%', m: { mult: 1.4 } }, { n: '오래 머무는 빛', d: '지속 +50%', m: { dur: 1.5 } }],
      vine: [{ n: '가시 덩굴', d: '묶인 자리가 3초 동안 아파요', f: { burn: 1 } }, { n: '끌어당기는 덩굴', d: '가운데로 끌어당겨요', f: { pull: 1 } }],
      pierce: [{ n: '세 줄 화살', d: '3발을 부채꼴로', f: { lines: 3 }, m: { mult: 0.75 } }, { n: '터지는 화살', d: '끝에서 터져요', f: { endBoom: 1 } }]
    },
    upMult: 1.4, upCd: 0.85,       // 스킬 강화(15·20·25·30레벨 2택1): 위력 ×1.4, 쿨타임 ×0.85

    crit: 0.06, critMult: 1.7,
    knightCleave: { r: 62, m: 0.85 },
    // v0.3 4단계 던전: 필드 곳곳 입구(지역마다 2곳) → 방 4~5개 + 끝 대장 + 보상 상자, 3~5분. 마을 서쪽 「모래시계 미궁」 = 시간 제한 도전
    // v0.3 6단계: 어두운 분위기 (색 빼기·어둠·빛 원·안개·먼지·먹물/빛 조각). 숫자만 바꿔 쉽게 맞춤
    mood: {
      on: true,
      ground: { sat: 0.5, con: 1.08, mul: [0.66, 0.64, 0.72] },   // 땅 굽기: 채도 · 대비 · 곱하기(차가운 회보라)
      tall: { sat: 0.5, con: 1.06, mul: [0.68, 0.66, 0.74] },
      mob: { sat: 0.62, con: 1.12, mul: [0.8, 0.77, 0.84] },
      amb: [0.34, 0.46, 0.38, 0.0, 0.44, 0.48, 0.26],   // 지역별 어둠 (초원·숲·사막·동굴(따로)·얼음·화산·마을)
      lightR: 250, campR: 190, vig: 0.62,
      dust: 40, fog: 3, fogA: 0.03,   // v0.5 안개 덩어리는 어둠과 겹쳐 지저분하지 않게 옅게
      eye: '#E9F2B8', eyeGlow: 'rgba(214,240,150,.6)',   // 몬스터 눈: 텅 빈 눈구멍 + 희미한 빛
      ink: ['#141019', '#1E1826', '#2A2233'], shard: ['#DDEBFF', '#B8D6FF', '#FFF4D6']   // 피 대신 먹물 · 빛 조각 (전 연령)
    },
    // v0.5 횃불 빛 + 가장자리 어둠 (설정 「어둠: 보통/약하게/끄기」 = a / weak / 0). r = 밝은 반지름, fall = 바깥 감쇠, per = 흔들림 주기(초), flick = ±비율
    dark: { col: '#07060A', a: 0.78, weak: 0.5, r: 340, fall: 140, per: 0.9, flick: 0.04, glowA: 0.2, caveK: 0.7, vig: 0.55, tintA: 0.12,
      torch: { knight: '#FFB25A', mage: '#9C7BFF', fairy: '#7FE3A0' },
      tint: ['#3A4A3A', '#25382E', '#4A3A24', '#1E2433', '#22374A', '#4A1C10', '#3A2A1C'] },   // 들판 · 숲 · 사막 · 동굴 · 얼음 · 화산 · 마을
    dungeon: {
      slot: 15, grid: 3, room: [9, 12], corr: 3,
      rooms: 7, perRoom: [9, 13], eliteP: 0.5, mob: { hp: 2.8, atk: 1.2 },
      boss: { hp: 1.0, atk: 1.0 },
      chest: { n: 3, grade: [0, 0.45, 0.42, 0.13], gold: 60, mats: 3 },
      rest: 150, perRegion: 2, minCampD: 14, gap: 22,
      names: ['뼈 무덤 굴', '이끼 구덩이', '모래 무덤', '수정 갱도', '얼음 틈', '잿불 굴'],
      ch: { name: '모래시계 미궁', rooms: 9, time: 300, minLv: 5, legendBonus: 0.25 },
      light: { r: 150, torch: 80, dark: 0.86 }
    },   // 기사 기본 공격: 옆 몬스터도 함께 베기 (v0.3 3단계: 40·70% → 62·85%)
    defK: 45,                      // 받는 피해 = 공격 × (1 − 방어/(방어+defK))
    pickR: 120,                     // 쓰러뜨린 자리에서 드랍 자동 줍기 (줍는 연출만, 규칙은 즉시)
    autoAggro: 150,                // 손을 떼면 이 거리 안 몬스터에게 스스로 다가가 공격
    respawn: 3,                    // 쓰러지면 3초 뒤 입구에서 다시 (경험치·골드 잃지 않음)

    // ---------- 월드: 하나로 이어진 땅 (타일 tile 단위 cols×rows). 지역 사이에 문·순간이동 없음 — 몬스터 세기로만 이끈다 ----------
    world: { cols: 160, rows: 160, tile: 32, chunk: 16, active: 1, perChunk: 4.6, seed: 20261231, reveal: 6, fogCell: 2 },
    // 마을 (가운데 아래). 쉼터 = 상인·강화 장인이 있는 곳 (마을 + 지역마다 1곳). 쓰러지면 가장 가까운 쉼터에서 다시
    town: { name: '버기네 마을', x: 80, y: 145, r: 8, color: '#E8D6A8' },
    // 지역. seed = 지역 가운데(타일), lv = 권장 레벨 [시작, 끝], floor = 바닥 색 4가지(물감 번짐, 첫 색 = 디자이너 기준색 #15), block = 막힌 지형, fx = 지형 효과
    regions: [
      { id: 'meadow', name: '썩은 들판', seed: [80, 124], lv: [1, 5], floor: ['#9AA684', '#8F9C78', '#A3AE8E', '#86926F'], block: 'pond', blockAt: 0.74,
        decor: ['deadgrass', 'deadgrass', 'tuft', 'bonepile', 'skull', 'oldsword', 'rubble', 'stain'], tall: ['tree'], tallAt: 0.06, mobs: ['puff', 'acorn', 'shroom'], boss: 'acornking', camp: [80, 132], fx: null },
      { id: 'forest', name: '뒤틀린 숲', seed: [44, 100], lv: [5, 10], floor: ['#46685E', '#3E5E55', '#4E7266', '#38554C'], block: 'trees', blockAt: 0.62,
        decor: ['fern', 'deadgrass', 'log', 'skull', 'rubble', 'stain'], tall: ['tree', 'pine'], tallAt: 0.05, mobs: ['mossbear', 'hedgy', 'moth'], boss: 'oldtree', camp: [56, 112], fx: null },
      { id: 'desert', name: '무덤 사막', seed: [118, 98], lv: [10, 15], floor: ['#F0D49A', '#E8C583', '#F6DFAE', '#DDB673'], block: 'mesa', blockAt: 0.76,
        decor: ['pebble', 'bones', 'tuft2', 'skull', 'oldsword', 'bonepile'], tall: ['cactus'], tallAt: 0.05, mobs: ['mole', 'cactling', 'scorp'], boss: 'sandking', camp: [106, 110], fx: 'slow' },
      { id: 'cave', name: '수정 동굴', seed: [122, 64], lv: [15, 20], floor: ['#4A4466', '#423D5C', '#544E72', '#3D3855'], block: 'rock', blockAt: 0.56,
        decor: ['pebble', 'glint', 'skull', 'rubble', 'pick', 'stain'], tall: ['crystal', 'pillar'], tallAt: 0.07, mobs: ['crab', 'umbat', 'golem'], boss: 'turtle', camp: [114, 80], fx: 'dark' },
      { id: 'ice', name: '서리 고원', seed: [90, 18], lv: [20, 25], floor: ['#DDEEF6', '#C9E2EE', '#EAF5FA', '#B8D6E6'], block: 'icewater', blockAt: 0.72,
        decor: ['snowtuft', 'pebble', 'skull', 'oldsword', 'rubble'], tall: ['icepine', 'icicle'], tallAt: 0.05, mobs: ['bunny', 'penguin', 'fox'], boss: 'snowbear', camp: [96, 32], fx: 'slip' },
      { id: 'volcano', name: '잿불 화산', seed: [24, 26], lv: [25, 30], floor: ['#6B4A3E', '#60423A', '#775345', '#583D34'], block: 'basalt', blockAt: 0.74, lavaAt: 0.62,
        decor: ['ember', 'pebble', 'skull', 'rubble', 'stain'], tall: ['vent'], tallAt: 0.04, mobs: ['sala', 'lavablob', 'crow'], boss: 'embergiant', camp: [34, 40], fx: 'lava' }
    ],
    // 길: 지역 가운데끼리 넓이 2타일로 꼭 이어 둔다 (막힌 지형이 길을 끊지 않게). 이 길을 먼저 파고, 그래도 못 가는 빈 땅은 막힌 땅으로 메운다
    roads: [['town', 'meadow'], ['meadow', 'forest'], ['meadow', 'desert'], ['forest', 'desert'], ['desert', 'cave'], ['cave', 'ice'], ['ice', 'volcano']],
    // 지형 효과 (약하게 한 가지씩)
    terrain: { slow: 0.86, slip: 0.12, lavaDps: 0.035, darkR: 175 },
    boss: { first: 120, every: 180, warn: 30, stay: 120, pierce: 0.35 },   // pierce: 대장 공격(내려찍기·근접)의 35% 는 방어 무시
    expMul: 0.47,                  // 속도감 패치(이동·공속·밀도 ↑) 뒤 6지역 진행 60~90분에 맞춘 경험치 배수
    mobLvScale: 0.06,              // 몬스터 레벨보다 내가 2 넘게 높으면 경험치 감소 (1당 6%, 최소 30%)
    respawnSafe: 4,                // 쉼터 둘레 4타일은 몬스터가 못 들어옴

    // 몬스터 (오리지널). 능력치 = 레벨 공식 × 종류 배수. r = 몸 반지름, spd = 이동, rng = 공격 거리, wind = 공격 예고(초), shot = 원거리 탄 속도
    mobStat: function (lv) { return { hp: 20 + 7 * Math.pow(lv, 1.45), atk: 4 + 2.1 * Math.pow(lv, 1.12), def: lv * 0.9, exp: 5 + 3.8 * Math.pow(lv, 1.3), gold: 2 + 1.6 * lv }; },
    mobs: {
      puff: { name: '해골 병사', lv: 1, m: [0.85, 0.9], r: 13, spd: 34, rng: 18, wind: 0.5, cd: 1.4, look: 'skel', color: '#5A2A2E', fx: 'bone' },
      acorn: { name: '뼈 사냥개', lv: 2, m: [1, 1], r: 13, spd: 40, rng: 18, wind: 0.45, cd: 1.3, look: 'hound', color: '#5A4E44', fx: 'bone' },
      shroom: { name: '까마귀 괴물', lv: 3, m: [1.05, 1.05], r: 14, spd: 46, rng: 20, wind: 0.45, cd: 1.3, look: 'crowfiend', color: '#2E2A34', fx: 'smoke' },
      mossbear: { name: '뒤틀린 나무 괴물', lv: 5, m: [1.15, 1], r: 17, spd: 38, rng: 22, wind: 0.55, cd: 1.5, look: 'treant', color: '#4A3A2E', fx: 'smoke' },
      hedgy: { name: '늑대 괴수', lv: 6, m: [1.05, 1.1], r: 15, spd: 44, rng: 20, wind: 0.45, cd: 1.3, look: 'wolf', color: '#3E3A3C', fx: 'smoke' },
      moth: { name: '그림자 나방', lv: 7, m: [0.8, 0.95], r: 14, spd: 50, rng: 130, wind: 0.7, cd: 2.0, shot: 150, look: 'mothfiend', color: '#5A4E3A', fx: 'smoke' },
      mole: { name: '미라', lv: 10, m: [1.1, 1], r: 15, spd: 46, rng: 20, wind: 0.45, cd: 1.3, look: 'mummy', color: '#9C8A68', fx: 'smoke' },
      cactling: { name: '모래 악령', lv: 11, m: [1.2, 1.05], r: 15, spd: 34, rng: 22, wind: 0.55, cd: 1.5, look: 'sandwraith', color: '#A88A5A', fx: 'smoke' },
      scorp: { name: '뼈 전갈', lv: 12, m: [0.9, 1.0], r: 15, spd: 52, rng: 120, wind: 0.65, cd: 1.9, shot: 160, look: 'bonescorp', color: '#8C8371', fx: 'bone' },
      crab: { name: '해골 광부', lv: 15, m: [1.25, 1], r: 17, spd: 36, rng: 22, wind: 0.55, cd: 1.5, look: 'miner', color: '#5A4A3A', fx: 'bone' },
      umbat: { name: '거미 괴물', lv: 16, m: [0.85, 1.05], r: 15, spd: 62, rng: 20, wind: 0.4, cd: 1.2, look: 'spider', color: '#3A3048', fx: 'smoke' },
      golem: { name: '수정 괴수', lv: 17, m: [1.3, 1.1], r: 18, spd: 32, rng: 24, wind: 0.6, cd: 1.6, look: 'golem2', color: '#7FE0F0', fx: 'frost' },
      bunny: { name: '얼어붙은 망령', lv: 20, m: [0.95, 1], r: 14, spd: 58, rng: 20, wind: 0.4, cd: 1.2, look: 'frostwraith', color: '#9FC8E0', fx: 'frost' },
      penguin: { name: '서리 거인', lv: 21, m: [1.15, 1], r: 16, spd: 40, rng: 22, wind: 0.5, cd: 1.4, look: 'frostbrute', color: '#7E98A8', fx: 'frost' },
      fox: { name: '서리 해골 궁수', lv: 22, m: [1.0, 1.1], r: 15, spd: 60, rng: 120, wind: 0.6, cd: 1.8, shot: 170, look: 'icearcher', color: '#5A7A90', fx: 'bone' },
      sala: { name: '불꽃 악마', lv: 25, m: [1.05, 1.05], r: 15, spd: 50, rng: 22, wind: 0.45, cd: 1.3, look: 'imp', color: '#C8402A', fx: 'ember' },
      lavablob: { name: '용암 괴수', lv: 26, m: [1.3, 1], r: 16, spd: 36, rng: 22, wind: 0.55, cd: 1.5, look: 'lavabeast', color: '#F28A2E', fx: 'ember' },
      crow: { name: '재 날개 악마', lv: 27, m: [0.9, 1.05], r: 14, spd: 64, rng: 130, wind: 0.6, cd: 1.8, shot: 180, look: 'ashwing', color: '#4A3030', fx: 'ember' },
      // 필드 보스: 빨간 원 예고 뒤 내려찍기(slam), 두 번째 무늬 = summon(졸개 소환) / ring(조각 고리)
      acornking: { name: '들판의 해골 군주', lv: 5, m: [36, 2.2],   /* 첫 대장: 봇 도전당 클리어 40~60%, 직업 격차 ≤10pp (회의 #15) */ boss: true, r: 34, spd: 30, rng: 30, wind: 0.6, cd: 1.8, look: 'skelking', crown: true, color: '#3A2A2E', fx: 'bone',
        slam: { r: 85, wind: 1.1, mult: 1.8, every: 6 }, alt: { kind: 'summon', mob: 'acorn', n: 3, every: 14 }, mats: 4 },
      oldtree: { name: '썩은 고목 군주', lv: 10, m: [20, 1.5], boss: true, r: 40, spd: 22, rng: 34, wind: 0.7, cd: 2.0, look: 'treelord', crown: false, color: '#4A3A2E', fx: 'smoke',
        slam: { r: 95, wind: 1.1, mult: 1.8, every: 6 }, alt: { kind: 'ring', n: 10, speed: 120, mult: 0.8, every: 9 }, mats: 6 },
      sandking: { name: '모래 무덤 왕', lv: 15, m: [24, 1.5], boss: true, r: 40, spd: 34, rng: 34, wind: 0.6, cd: 1.8, look: 'tombking', crown: true, color: '#A8946E', fx: 'smoke',
        slam: { r: 95, wind: 1.0, mult: 1.8, every: 6 }, alt: { kind: 'summon', mob: 'mole', n: 3, every: 13 }, mats: 8 },
      turtle: { name: '수정 거미 여왕', lv: 20, m: [30, 1.5], boss: true, r: 44, spd: 20, rng: 36, wind: 0.7, cd: 2.0, look: 'broodqueen', crown: false, color: '#7FE0F0', fx: 'frost',
        slam: { r: 105, wind: 1.0, mult: 1.9, every: 5.5 }, alt: { kind: 'ring', n: 14, speed: 135, mult: 0.8, every: 8 }, mats: 10 },
      snowbear: { name: '서리 거인 왕', lv: 25, m: [32, 1.5], boss: true, r: 44, spd: 30, rng: 36, wind: 0.65, cd: 1.9, look: 'frostking', crown: true, color: '#7E98A8', fx: 'frost',
        slam: { r: 105, wind: 1.0, mult: 1.9, every: 5.5 }, alt: { kind: 'ring', n: 12, speed: 140, mult: 0.8, every: 8 }, mats: 12 },
      embergiant: { name: '불꽃 대악마', lv: 30, m: [34, 1.5], boss: true, r: 46, spd: 24, rng: 38, wind: 0.7, cd: 2.0, look: 'demonlord', crown: true, color: '#C8402A', fx: 'ember',
        slam: { r: 110, wind: 1.0, mult: 2.0, every: 5 }, alt: { kind: 'ring', n: 16, speed: 145, mult: 0.85, every: 7 }, mats: 14 }
    },

    // 장비. tier = 지역 번호(초원0 … 화산5), grade 0 일반 1 희귀 2 영웅
    gear: {
      grades: [
        { name: '일반', color: '#E8E2D0', mult: 1.0 },   // v0.5 회의 #19 드롭 신호: 일반 흰색(조용) · 희귀 파랑(작은 소리) · 영웅 노랑(소리+짧은 빛기둥) · 전설 주황(전용 소리+긴 빛기둥+0.1초 정지)
        { name: '희귀', color: '#5A9CFF', mult: 1.35 },
        { name: '영웅', color: '#FFD23F', mult: 1.75 },
        { name: '전설', color: '#FF8A1E', mult: 2.1 }
      ],
      dropGrade: [0.795, 0.17, 0.03, 0.005],  // 일반 몬스터 (장비 나올 확률은 dropRate)
      bossGrade: [0.0, 0.66, 0.27, 0.07],     // 필드 보스 (장비 1개 확정)
      // v0.3 랜덤 옵션: 등급마다 줄 수 (전설 = 3줄 + 스킬을 바꾸는 고유 효과 1줄 = 4줄)
      lines: [1, 2, 3, 3],
      // 옵션 풀: b = 기본값, t = 단계(tier)마다 더함, 굴림 0.7~1.3배. pct = 화면에 % 로
      affix: {
        atk: { name: '공격', b: 1, t: 1.2 },
        hp: { name: '체력', b: 6, t: 7 },
        def: { name: '방어', b: 1, t: 0.9 },
        mp: { name: '마나', b: 4, t: 5 },
        aspd: { name: '공속', b: 0.025, t: 0.004, pct: 1 },
        spd: { name: '걷기', b: 3, t: 0.6 },
        evade: { name: '피하기', b: 0.012, t: 0.003, pct: 1 },
        skDmg: { name: '스킬 위력', b: 0.05, t: 0.012, pct: 1 },
        cdr: { name: '대기시간 줄임', b: 0.03, t: 0.006, pct: 1 },
        crit: { name: '치명타 확률', b: 0.015, t: 0.004, pct: 1 },
        hpReg: { name: '초당 체력 회복', b: 0.3, t: 0.35, dec: 1 },
        gold: { name: '골드 더 얻기', b: 0.06, t: 0.02, pct: 1 },
        // v0.4 세팅 옵션: 특정 스킬을 크게 키움 (광역 = 모든 범위 스킬 · 연쇄 = 번개 사슬·세 갈래·먹불 번짐 · 이동기 = 순간이동·구르기·돌진)
        boomR: { name: '광역 범위', b: 0.06, t: 0.015, pct: 1 },
        chainN: { name: '연쇄 +', b: 1, t: 0.15 },
        blinkCd: { name: '이동기 대기 줄임', b: 0.06, t: 0.012, pct: 1 }
      },
      affixCap: { aspd: 0.3, evade: 0.2, skDmg: 0.8, cdr: 0.35, crit: 0.3, gold: 1.5, boomR: 0.6, chainN: 6, blinkCd: 0.5 },
      // 전설 고유 효과: 직업 스킬 하나를 바꿈 (m 곱하기 · add 더하기 · f 특별 효과, 변형 위에 얹힘)
      uniques: {
        k_whirl: { cls: 'knight', sk: 'whirl', name: '소용돌이 심장', m: { r: 1.25 }, f: { pull: 1 }, desc: '회전 베기가 둘레 몬스터를 끌어당기고 범위 +25%' },
        k_dash: { cls: 'knight', sk: 'dash', name: '불씨 박차', m: { cd: 0.6 }, f: { burn: 1 }, desc: '돌진 베기 자리에 불길이 남고 대기시간 −40%' },
        k_quake: { cls: 'knight', sk: 'quake', name: '메아리 망치', f: { twice: 1 }, desc: '대지 내려찍기가 한 번 더 울려요' },
        m_fire: { cls: 'mage', sk: 'fireball', name: '해돋이 씨앗', m: { r: 1.5 }, f: { burn: 1 }, desc: '불꽃 구슬 폭발 +50%, 땅을 태워요' },
        m_chain: { cls: 'mage', sk: 'chain', name: '천둥 방울', add: { n: 4 }, f: { leech: 0.04 }, desc: '번개 사슬 +4마리, 준 피해 4% 만큼 체력 회복' },
        m_frost: { cls: 'mage', sk: 'frost', name: '겨울 숨결', m: { mult: 1.6 }, f: { pull: 1 }, desc: '얼음 고리가 끌어당기고 위력 +60%' },
        f_triple: { cls: 'fairy', sk: 'triple', name: '다섯 깃 활시위', add: { n: 2 }, m: { mult: 1.15 }, desc: '세 갈래 화살이 5발, 위력 +15%' },
        f_rain: { cls: 'fairy', sk: 'rain', name: '먹구름 깃털', f: { twice: 1 }, desc: '화살비가 한 번 더 쏟아져요' },
        f_pierce: { cls: 'fairy', sk: 'pierce', name: '별똥 화살촉', f: { endBoom: 1 }, m: { len: 1.2 }, desc: '꿰뚫는 화살이 더 멀리 가서 끝에서 터져요' }
      },
      weapon: [5, 11, 19, 30, 44, 62], armorDef: [3, 7, 12, 18, 26, 36], armorHp: [12, 30, 60, 100, 150, 220],
      names: {
        knight: { w: ['녹슨 장검', '가시강철 검', '무덤 곡검', '수정날 대검', '서리 처형검', '잿불 대검'], a: ['낡은 사슬 갑옷', '뒤틀린 판금', '무덤 판금', '수정 비늘 갑옷', '서리 판금 갑옷', '흑요석 갑옷'] },
        mage: { w: ['마른 뼈 지팡이', '뒤틀린 지팡이', '무덤 지팡이', '수정 지팡이', '서리 지팡이', '잿불 지팡이'], a: ['해진 두건옷', '먹물 로브', '무덤 로브', '수정 문양 로브', '서리 로브', '잿불 로브'] },
        fairy: { w: ['마른 나무 활', '가시 덩굴 활', '뼈 활', '수정 장궁', '서리 장궁', '잿불 장궁'], a: ['사냥꾼 가죽옷', '가시 망토', '모래 사냥복', '수정 날개옷', '서리 망토', '잿불 날개옷'] }
      },
      // 장비 칸 10개: 무기·갑옷 + 투구·망토·장갑·신발·보조·반지 2·목걸이 (강화는 무기·갑옷만)
      keys: ['w', 'a', 'helm', 'cape', 'glove', 'boots', 'off', 'ringL', 'ringR', 'neck'],
      slotName: { w: '무기', a: '갑옷', helm: '투구', cape: '망토', glove: '장갑', boots: '신발', off: '보조', ring: '반지', ringL: '반지', ringR: '반지', neck: '목걸이' },
      slotIcon: { helm: '⛑', cape: '🧣', glove: '🧤', boots: '👢', ring: '💍', neck: '📿' },
      offName: { knight: '방패', mage: '마법 구슬', fairy: '화살통' }, offIcon: { knight: '🛡', mage: '🔮', fairy: '🎯' },
      tierWord: ['썩은', '뒤틀린', '무덤', '수정', '서리', '잿불'],
      dropSlot: { w: 15, a: 15, helm: 10, cape: 10, glove: 10, boots: 10, off: 10, ring: 12, neck: 8 },
      dropRate: 0.05,
      sell: [6, 18, 45, 120],                  // 팔 때 골드 (× (tier+1))
      bag: 40, stash: 80, buyback: 8, salvage: [0, 0, 1, 3],   // v0.3 7단계: 가방 40칸(10×4) · 창고 80칸 · 되사기 8개 · 분해 반짝돌 (영웅 1 · 전설 3)
    },

    // 강화 (+0 ~ +10). rate[t] = +t 로 올릴 때 성공 확률(%). +3 까지 100% (안전). 실패하면 한 단계 내려감 (파괴·사라짐 없음)
    enhance: {
      max: 10,
      rate: [0, 100, 100, 100, 80, 70, 60, 50, 40, 30, 20],
      mats: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4],
      gold: [0, 20, 30, 40, 60, 80, 110, 150, 200, 260, 330],    // × (tier+1)
      weaponPer: 0.14, armorPer: 0.14,      // +1 당 기본값의 14%
      weaponFlat: 2.5, armorFlat: 1, armorHpFlat: 4   // + 고정값 (초반 +3 만으로도 처치 시간이 20% 넘게 줄게)
    },

    // 상점 (물약만). 가격 = base + lv × perLv
    // 상점 (이름은 모두 오리지널). kind: pot = 물약, buff = 3분 버프 물약, scroll = 두루마리
    shop: {
      hp: { kind: 'pot', name: '딸기 물약', icon: '🍓', heal: 0.4, base: 8, perLv: 2, desc: '체력 40% 회복' },
      hpL: { kind: 'pot', name: '큰 딸기 물약', icon: '🍒', heal: 0.75, base: 22, perLv: 5, minLv: 8, desc: '체력 75% 회복 (Lv8부터)' },
      mp: { kind: 'pot', name: '하늘 물약', icon: '💧', heal: 0.5, base: 8, perLv: 2, desc: '마나 50% 회복' },
      haste: { kind: 'buff', name: '바람 물약', icon: '🍃', dur: 180, base: 30, perLv: 3, desc: '3분 동안 걷기 +45% · 공격 조금 빠르게' },
      brave: { kind: 'buff', name: '용기 물약', icon: '🔥', dur: 180, base: 40, perLv: 4, desc: '3분 동안 공격 속도 +25%' },
      home: { kind: 'scroll', name: '귀환 두루마리', icon: '🏡', base: 25, perLv: 1, desc: '읽으면 버기네 마을로 (오늘의 보스 중엔 못 씀)' },
      tele: { kind: 'scroll', name: '바람길 두루마리', icon: '🌀', base: 12, perLv: 1, desc: '같은 지역 아무 데로 순간 이동' },
      cap: { kind: 'scroll', name: '봉인 장치', icon: '⛓', base: 15, perLv: 1, desc: '무력화된 정예·대장을 가둠 (이름·설명은 js/lore.js)' },
      morph: { kind: 'scroll', name: '흉내 두루마리', icon: '🎭', base: 45, perLv: 3, minLv: 6, dur: 300, desc: '마지막에 잡은 몬스터 모습으로 5분 (내 레벨 이하 몬스터만) · 걷기 +25%·공격 +15%·공속 +10%' }
    },
    potKeys: ['hp', 'hpL', 'mp', 'haste', 'brave'], scrollKeys: ['home', 'tele', 'morph', 'cap'],
    potCd: 1.0, autoPotAt: 0.35, autoAtOpts: [0.3, 0.5, 0.7],
    buff: { haste: 1.45, hasteA: 0.85, brave: 0.75, morphSpd: 1.25, morphAtk: 1.15, morphA: 0.9 },   // 바람: 걷기 ×1.45 + 공격 간격 ×0.85, 용기: 공격 간격 ×0.75
    startPots: { hp: 5, mp: 3, hpL: 0, haste: 1, brave: 1 }, startScrolls: { home: 1, tele: 1, morph: 0, cap: 3 },
    // v0.3 8단계: 격리 — 정예(lore 에 있는 종류)·대장은 체력 at 아래에서 dur 초 무력화. 곁(range)에서 봉인 장치로 chan 초 버티면 성공 굴림
    //  성공 = base − 대장 bossPen + 직급마다 rankP (최대 maxP). 실패·시간 끝 = 탈출(체력 esc.hp 로 깨어나 공격·걷기 ↑). 무력화 중엔 받는 피해 ×subDmg
    // v0.4 격리 경보 단계 (쉼터에서 고름): 몹 수·체력·공격과 보상이 함께 오름. lv = 열리는 레벨
    alert: [
      { lv: 1, name: '경보 1 · 고요', pack: 1, hp: 1, atk: 1, rew: 1, elite: 1, col: '#8FA0A8' },
      { lv: 4, name: '경보 2 · 웅성임', pack: 1.25, hp: 1.35, atk: 1.15, rew: 1.5, elite: 1.3, col: '#E0C060' },
      { lv: 12, name: '경보 3 · 범람', pack: 1.45, hp: 1.8, atk: 1.3, rew: 2.1, elite: 1.6, col: '#F09040' },
      { lv: 18, name: '경보 4 · 붕괴', pack: 1.65, hp: 2.4, atk: 1.5, rew: 2.9, elite: 2.0, col: '#F05A3A' },
      { lv: 24, name: '경보 5 · 대균열', pack: 1.85, hp: 3.1, atk: 1.7, rew: 3.8, elite: 2.5, col: '#D02040' }
    ],
    // v0.4 마법사 먹불 번짐: 마법사가 잡은 몬스터의 먹이 불붙어 터지고, 그 폭발로 쓰러진 몬스터도 또 터짐 (연쇄)
    chainBoom: { r: 62, hpPct: 0.22, atkMul: 0.55, depth: 3, delay: 0.08, maxQ: 40 },
    // v0.4 인장석: 정예·대장·높은 경보에서 떨어지는 작은 재화 → 강화소에서 장비 옵션 다시 굴리기 (1개)
    sigil: { elite: 0.35, boss: 1, mob: 0.004, rerollCost: 1 },
    capture: { at: 0.15, dur: 9, chan: 1.4, range: 90, base: 0.78, bossPen: 0.18, rankP: 0.02, maxP: 0.95, subDmg: 0.12, esc: { hp: 0.4, atk: 1.25, spd: 1.2 }, gold: 18, mats: [1, 3] },
    // 가방 무게: 가방 장비 + 물약 + 두루마리. 한도를 넘으면 걷기 ×0.8
    weight: { item: { w: 6, a: 8, helm: 3, cape: 2, glove: 1.5, boots: 2, off: 4, ring: 0.3, neck: 0.3 }, pot: 0.5, scroll: 0.2, cap0: 50, capLv: 2, heavy: 0.8 },
    // 땅에 떨어진 장비: 등급 색 빛기둥. 자동 줍기 켬 = 230 안이면 0.5초 뒤 날아옴, 끔 = 닿아야 주움. 3분 뒤 사라짐
    drops: { magnet: 260, touch: 28, delay: 0.45, fly: 520, life: 180 },
    // v0.5 첫 90초 훅: 새 캐릭터가 들판에 나서면 (at 초 뒤, 쉼터 campD 밖, 늦어도 late 초) 땅이 갈라지는 예고(warn 초) 뒤 졸개 n 이 둘레 r 에서 한꺼번에 솟아오르고 정예 1 (er) 이 뒤따름.
    // 졸개는 약하게(hp·atk 배수) · 모두 한 방 범위 안 → 한 방(T)으로 8마리 이상. 정예는 격리 안 됨 · 영웅(노랑) 이상 확정 (grade 가중치)
    hook: { at: 8, late: 40, campD: 190, maxLv: 4, warn: 1.0, n: 13, r: 118, er: 210, fodder: 'puff', hp: 1.25, atk: 0.35, spd: 60, elite: 'acorn', trait: [], name: '매복한', grade: [0, 0, 0.85, 0.15] },
    // 몬스터 잡는 손맛: 무리·정예·넉백·구슬·전리품 분수
    feel: {
      pack: [3, 6], eliteAt: 0.14, elite: { hp: 4, atk: 1.5, spd: 1.08, exp: 4, gold: 4 },
      eliteWords: ['광폭한', '강철 같은', '저주받은', '거대한', '날랜', '악랄한'],
      // v0.3 3단계 정예 특성 (하나씩, 동굴부터는 30% 로 둘). 이름 앞에 붙고 색 띠로 보임
      traits: {
        fast: { name: '날쌘', col: '#5FD3F5', spd: 1.55, cd: 0.55, desc: '빠르게 달려와 자주 때려요' },
        split: { name: '갈라지는', col: '#7DD65A', n: 3, hp: 1.1, atk: 0.7, desc: '쓰러지면 작은 셋으로 갈라져요' },
        fire: { name: '불씨 발자국', col: '#FF7A3C', every: 0.6, r: 30, t: 3.2, dmg: 0.3, desc: '지나간 자리에 불이 남아요 (밟으면 아파요)' },
        shield: { name: '방울막', col: '#B48CFF', every: 6, dur: 2.4, cut: 0.8, desc: '가끔 방울막을 둘러 피해를 80% 막아요 — 막이 꺼질 때 때려요' }
      },
      trait2At: 3, trait2P: 0.3,
      eliteDrops: 2, eliteGrade: [0.45, 0.415, 0.125, 0.01],
      kb: 5, kbCrit: 11, kbSkill: 16, kbUlt: 34,
      orb: { hp: 0.1, mp: 0.1, mpMage: 0.18, heal: 0.05, mana: 0.08, r: 30, magnet: 120, life: 14 },
      packAggro: 3
    },
    // 긴 쿨 한 방 (직업마다 하나, 처음부터)
    ult: {
      knight: { name: '파멸 회전베기', cd: 30, mult: 4.2, r: 170, stun: 1, desc: '빙글 돌며 크게 베어 둘레를 날려 보내요' },
      mage: { name: '공허 붕괴', cd: 30, mult: 5.2, r: 190, delay: 0.55, desc: '커다란 마법진 뒤 하늘이 터져요' },
      fairy: { name: '가시 폭풍', cd: 30, mult: 2.7, r: 175, waves: 2, every: 0.25, desc: '화살 바람이 두 번 휘몰아쳐요' }
    },
    // 이동기 (짧은 쿨, 잔상)
    dodge: {
      knight: { name: '박차기 돌진', cd: 5, dist: 135, t: 0.17, mult: 0.7, inv: 0.2 },
      mage: { name: '그림자 도약', cd: 1.4, dist: 240, t: 0, inv: 0.25, mp: 7 },   // v0.4: 마우스 쪽으로 순간이동 (짧은 쿨 · 마나)
      fairy: { name: '바람 구르기', cd: 4, dist: 125, t: 0.16, inv: 0.35 }
    },

    // 방치 보상: 꺼 둔 시간 (최대 2시간) × 분당 경험치·골드. 2분 미만이면 없음
    offline: { maxSec: 7200, minSec: 120, killsPerMin: 4 },

    // 오늘의 보스 (KST 날짜로 정해짐, 하루 보상 1번, 내 레벨에 맞춤)
    daily: { minLv: 3, time: 90, mats: 3, goldPerLv: 30, stone: [95, 141], leave: 520,   // 마을 동쪽 「도전의 돌」 둘레에서 싸움 (같은 월드 안, 520 넘게 멀어지면 포기)
      mods: [
        { id: 'tough', name: '단단한 껍질', desc: '체력 ×1.4', hp: 1.4, atk: 1, spd: 1 },
        { id: 'fierce', name: '사나운 기운', desc: '공격력 ×1.3', hp: 1, atk: 1.3, spd: 1 },
        { id: 'quick', name: '날쌘 발', desc: '빠르기 ×1.3', hp: 1, atk: 1, spd: 1.3 },
        { id: 'calm', name: '졸린 오후', desc: '체력 ×0.85 · 보상 그대로', hp: 0.85, atk: 0.9, spd: 0.9 }
      ] },

    palette: {
      ink: '#2B2118', paper: '#FFF7E6', parch: '#F6E7C8', gold: '#E9B949', goldDeep: '#B8862B',
      leaf: '#5E9C4A', leafDeep: '#3F6E34', hp: '#E25A4E', mp: '#4E86E2', exp: '#F2C84B',
      buggi: '#00E07A', buggiShade: '#00bd7c', scarf: '#fff200',
      yellow: '#e8f05a', yellowShade: '#cdd43e', pinkScarf: '#e88a7a', pinkScarfShade: '#cf6f60',
      danger: '#E2483B', white: '#FFFFFF'
    },
    // 직업 캐릭터 모션 길이(초, 그림만): 기본 공격·스킬 시전·맞음 (js/heroes.js)
    heroAnim: { knight: { atk: 0.34, cast: 0.45, hurt: 0.32 }, mage: { atk: 0.42, cast: 0.6, hurt: 0.36 }, fairy: { atk: 0.3, cast: 0.45, hurt: 0.42 } },
    buggiHeight: 54,
    shakeMax: 2,
    // v0.6 카메라: tau = 감쇠 반응(초) · lead = 앞서 보기 최대(px) · 전투 끌림 pullR 반경 안 몹 무리 중심 쪽 pull 비율, 상한 pullMax, 끌림 감쇠 pullTau · snapK = 이만큼(화면 배) 멀리 순간이동하면 바로 옮김
    // v0.6 지역 색감·입자 (들판 · 숲 · 사막 · 동굴 · 얼음 · 화산 · 마을). fade = 지역이 바뀔 때 바닥 틴트·안개 색 보간(초)
    look: { fade: 1.5, corpse: { push: 0.1, norm: 24, elite: 14, boss: 6 }, killStop: { norm: 25, big: 50 }, killSemi: { max: 7, gap: 1.5 }, pulse: { t: 0.15, squeeze: 0.16, flick: 0.22, flickA: 0.6 }, fog: ['#6E7064', '#4E6458', '#8A7A62', '#4A4E66', '#7C8898', '#6A4E44', '#7A6A58'],
      parts: { n: 40, a: [0.25, 0.4], vy: [8, 15], vx: 2, sway: 4, r: [1.4, 2.6], col: ['#5A5A4E', '#5E7A4A', '#6E6048', '#5E7A4A', '#9AA6B8', '#6B5A4E', '#5C5046'] } },
    // v0.6 대장 첫 만남 한 줄 힌트 (수치는 그대로, 패턴 안내만)
    bossHint: { acornking: '군주가 「!!」 붉게 달아오르면 발밑에 붉은 원 — 1초 안에 원 밖으로! 졸개가 일어나면 먼저 흩어 놓아요' },
    cam: { tau: 0.22, lead: 20, leadK: 0.2, leadTau: 0.3, pullR: 200, pull: 0.3, pullMax: 40, pullTau: 0.4, snapK: 0.6, walkBack: 1 },
    flashA: 0.22,   // (v0.6.1) 치명타·궁극기 1프레임 흰 번쩍임 세기
    flashGapMs: 350,   // (v0.6.2) 번쩍임 최소 간격 350ms → ≤3Hz (접근성)
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* 버기 스카이 레이드 설정. 일반 script, 전역 window.G (file:// 실행, 빌드 없음).
 * 논리 화면은 360 x 640 고정 (세로). 모든 좌표·속도는 이 단위. */
(function () {
  'use strict';
  var G = window.G = window.G || {};

  G.CONFIG = {
    W: 360, H: 640,
    dt: 1 / 60,
    version: 'v0.2',
    keys: {
      best: 'buggisky_best',
      mute: 'buggisky_mute',
      shake: 'buggisky_shake',
      cleared: 'buggisky_cleared',   // 깬 스테이지 수 (가장 높은 번호)
      cards: 'buggisky_cards',       // 얻은 도감 카드 [true,...] 12칸
      onboard: 'buggisky_onboard',
      complete: 'buggisky_complete', // 12장 완성 연출 봤음
      milestone: 'buggisky_milestone', // 도감 4장·8장 연출 본 가장 큰 단계 (0/4/8)
      daily: 'buggi1_daily'          // 오늘의 비행 {date, best, tries} (v0.2 부터 새 키는 buggi1_ 접두)
    },
    // 부품 강탈: 부위 파괴 → 히트스톱 → 「강탈!」 도장 → 부품이 버기에게 날아와 붙음
    steal: { hitStop: 0.15, hover: 0.18, flyAcc: 2600, flyMax: 900, stampLife: 0.85 },
    // 도감 중간 연출 (12장 완성 연출과 따로, 카드 뒤집기가 끝난 뒤)
    milestones: [4, 8],
    // 오늘의 비행: KST 날짜 → 시드, 하루 한 판 맵 (일반 모드와 따로 저장)
    daily: { salt: 'buggi-sky-daily:', kstOffsetMin: 540 },
    shareUrl: 'https://jetbench.github.io/bwebgame/games/01-sky-raid/',
    masterVolume: 0.5,
    stageCount: 12,

    pool: { pbul: 120, ebul: 150, enemy: 40, particle: 200, item: 16 },

    player: {
      hitR: 3.5,           // 판정 반지름
      grazeR: 24,          // 스치기 반경
      speed: 250,          // 키보드 이동 속도 (px/s)
      dragK: 1.0,          // 상대 드래그 배율
      invuln: 1.5,
      hearts: 3, maxHearts: 5,
      bombs: 2, maxBombs: 3,
      gaugeMax: 25,        // 연어 게이지 (스친 탄 수). 40 → 25: 판당 1회 이상
      minY: 70, maxY: 600, // 기체가 갈 수 있는 세로 범위 (하단 15% 가까이까지)
      startY: 520,
      hitClearR: 80        // 맞으면 이 반경의 적탄은 사라짐
    },

    bomb: { invuln: 1.6, enemyDmg: 40, bossDmg: 90, bossFrac: 0.06, partDmg: 60 },
    salmon: { enemyDmg: 30, bossDmg: 70 },

    // 흔들림: 보스 격파 때만. 상한 2px, 120ms 감쇠
    shakeCap: 2, shakeTau: 0.12, shakeFreq: 26,

    palette: {
      skyTop: '#7CCBFF', skyBot: '#D6F0FF',
      cloud: '#FFFFFF', ink: '#1A2233', cream: '#FFF6E5',
      metal: '#7A5CE0', metalDark: '#4A3A8C',
      magenta: '#FF3D7F', orange: '#FF8A00',
      mint: '#9FFFD8', yellowShot: '#FFF6A0',
      red: '#FF5A5A', blue: '#4FA8FF', green: '#3FD97F',
      buggi: '#00e07a', buggiShade: '#00bd7c', scarf: '#fff200',
      yellow: '#e8f05a', yellowShade: '#cdd43e', pinkScarf: '#e88a7a', pinkScarfShade: '#cf6f60',
      warn: '#FF8A00', gold: '#FFD23F'
    },

    buggiHeight: 30,
    friendHeight: 22,

    // 스테이지 -> 도감 카드 (assets/pyo/{dark,light}/파일.png)
    cards: [
      { file: '01-surprised', name: '띠용' }, { file: '02-huh', name: '엥' }, { file: '03-cheer', name: '힘내' },
      { file: '04-good', name: '굿' }, { file: '06-carrot', name: '당근' }, { file: '07-sorry', name: '미안해' },
      { file: '08-love', name: '러뷰' }, { file: '09-no', name: '놉' }, { file: '10-ok', name: '넹' },
      { file: '11-studying', name: '열공중' }, { file: '12-working', name: '열일중' }, { file: '05-congrats', name: '축하' }
    ]
  };
})();

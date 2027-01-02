/* 버기 컬러 플로우 — 모든 수치·팔레트·저장 키 (전역 G, 일반 script). 밸런스는 여기만 고친다.
 * 논리 화면 360×640 세로. 위 = 그림(젤리 구슬) + 둘레 컨베이어, 가운데 = 대기칸 5칸, 아래 = 분대 줄 4열. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.2.1',
    hubUrl: '../../index.html',
    W: 360, H: 640,

    // 규칙 (core.js 가 그대로 씀 → node 봇도 같음)
    cols: 4,              // 분대 줄 수
    slots: 5,             // 대기칸 수
    beltCap: 4,           // 컨베이어에 동시에 올라갈 수 있는 분대 수 (넘으면 탭 거부: 흔들림 + 소리)
    tick: 0.07,           // 컨베이어 한 칸 = 0.07초 (기본 속도 고정, 시간 따라 빨라지지 않음)
    rushMul: 1.5,         // 연쇄 속도감: 한 분대가 0.4초 안에 연속 명중 중이면 1.5배
    rushGap: 0.4,         // 연속 명중 판정 간격 (초) — 소리 음계도 이 간격을 넘으면 처음 음
    mergeDelay: 0.3,      // 같은 색 3대가 모이면 0.3초 뒤 자동 합체 (v0.2 연쇄 판도 같은 틱)
    chainBig: 2,          // (v0.2 연쇄 판만) 빅 버기 = 2대 몫 → 빅 + 같은 색 1대 = 3대 몫 = 다음 합체 (연쇄 ×n). 데일리(연쇄 없음)는 안 씀
    inputLock: 0.15,      // 탭 뒤 150ms 입력 잠금
    burstGap: 0.3,        // 같은 곳을 이 간격 안에 다시 누르면 연타로 보고 무시 (10연타 → 1대)
    assistAfter: 3,       // 같은 스테이지 3번 연속 실패 → 4번째 시도에 분대 배치 1곳 정리

    // 화면 자리 (논리 좌표)
    top: 58,              // 그림 영역 위 (위 막대 아래)
    boardBox: { x: 10, y: 60, w: 340, h: 340 },
    waitY: 410, waitH: 60, waitW: 62, waitGap: 5,
    colY: 482, colH: 150, colW: 82, colGap: 4,

    // 색 (Okabe-Ito 5색 + 모양). 초록은 쓰지 않음(버기 몸 #00e07a 와 구분). 구슬·수레 깃발에 같은 모양
    colors: [
      null,
      { id: 'o', name: '주황', hex: '#E69F00', dark: '#A86F00', shape: 'circle', emo: '🟧' },
      { id: 's', name: '하늘', hex: '#56B4E9', dark: '#2F86BD', shape: 'tri', emo: '🔷' },   // (v0.2) 파랑 🟦 과 다른 모양 (색약)
      { id: 'y', name: '노랑', hex: '#F0E442', dark: '#B9AE1E', shape: 'star', emo: '🟨' },
      { id: 'p', name: '분홍', hex: '#CC79A7', dark: '#9A4F7C', shape: 'heart', emo: '🟪' },
      { id: 'b', name: '파랑', hex: '#0072B2', dark: '#004C7A', shape: 'square', emo: '🟦' }
    ],
    letters: '.osypb',
    hiddenHex: '#8C7A9E',   // ? 구슬 (불투명)

    // 아트 「밤의 사탕 공장」
    palette: {
      night: '#2A1838', night2: '#351F47', belt: '#3B2452', beltLine: '#4E3270', beltEdge: '#1A0F24',
      cream: '#FFF4E8', ink: '#10151C', sub: '#CDB8DA', danger: '#FF4F5E', gold: '#FFC94D',
      buggi: '#00E07A', buggiShade: '#00bd7c', scarf: '#fff200',
      yellow: '#e8f05a', yellowShade: '#c9d23e', pinkScarf: '#ff7eb6', pinkScarfShade: '#e0609a'
    },
    buggiHeight: 40, friendHeight: 40,
    shakeMax: 2,

    // 연출 (초)
    fx: { squash: 0.06, drops: 0.18, recoil: 0.08, recoilPx: 4, bigGrow: 0.12, bigBack: 0.32, bigScale: 1.4, lineGap: 0.02, hitstop: 0.06, pulse: 0.8,
      // (v0.2) 합체 3단: 가운데로 빨려듦 0.18s → 히트스톱 ≤60ms(입력 됨) → 구슬 차례 팝(오음음계 ↑) · 2연쇄+ 금색 고리 0→90px 0.3s + 「연쇄 ×n」 28px
      suck: 0.18, ringR: 90, ringT: 0.3, chainText: 28, buzzHit: 10, buzzMerge: 30 },
    bpm: 100, bpmRush: 120, bpmEnd: 108,
    masterVolume: 0.5,

    // 오늘의 버기 그림
    daily: { kstOffsetMin: 540, salt: 'buggi-color-daily:', size: 12, tries: 8, calib: 400, aim: 35, url: 'https://jetbench.github.io/bwebgame/games/10-color-flow/' },

    keys: {
      stars: 'buggi10_stars', dex: 'buggi10_dex', fails: 'buggi10_fails', run: 'buggi10_run', daily: 'buggi10_daily',
      streak: 'buggi10_streak', chain: 'buggi10_chain',
      mute: 'buggi10_mute', shake: 'buggi10_shake', big: 'buggi10_bigshape', onboard: 'buggi10_onboard'
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

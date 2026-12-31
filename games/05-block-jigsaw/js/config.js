/* 버기 블록 직소 — 모든 수치·팔레트·그림·저장 키 (전역 G 네임스페이스, 일반 script). 밸런스는 여기만 고친다.
 * 그림 = 글자 격자. '.' = 틀 밖, 나머지 글자 = 틀 안 칸이고 그 칸의 크레용 색(pal). 틀 칸은 상하좌우로 이어져 있어야 한다(tools/verify.js 가 확인). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};

  G.CONFIG = {
    version: 'v0.1.1',
    hubUrl: '../../index.html',
    W: 360, H: 640,

    // 판 자리 (논리 좌표)
    // v0.1.1 (회의 #16, 디자이너안 판 280 / 트레이 224): 트레이 미니 칸 = 판 칸의 72% (칸에 안 들어가는 긴 4~5칸 막대만 예외),
    // 4열×2줄 슬롯 86×104 (터치 44px 이상), 아래 줄(쪽 넘기기·힌트) y 590
    board: { x: 20, y: 66, w: 320, h: 280, maxCell: 44 },
    tray: { x: 8, y: 356, w: 344, h: 226, cols: 4, rows: 2, miniK: 0.72, pad: 6, barY: 590 },
    liftTouch: 56,            // 손가락으로 끌 때 조각을 손가락 위로 띄우는 높이(px) — 손가락에 가리지 않게
    tapMs: 280, tapPx: 9,     // 이 안이면 탭(=90도 회전)

    // 난이도: 조각 크기 뽑기 가중치(2~5칸), 목표 시간(초, 별 ③)
    diffs: [
      { id: 'easy', name: '쉬움', sizes: { 2: 1, 3: 6, 4: 3, 5: 0 }, target: 120 },
      { id: 'normal', name: '보통', sizes: { 2: 0, 3: 4, 4: 5, 5: 1 }, target: 180 },
      { id: 'hard', name: '어려움', sizes: { 2: 0, 3: 3, 4: 5, 5: 2 }, target: 300 }
    ],

    // 크레용 팔레트 (그림 글자 → 색). 버기·버카·표하슬핑 색은 characters.md 그대로
    pal: {
      G: '#00e07a', g: '#00bd7c', Y: '#fff200', y: '#e6d200', K: '#10151c', W: '#ffffff', H: '#d3f3ff',
      P: '#ffe3ea', p: '#f5a3bb', V: '#8a5cd6', M: '#6fe0c4',
      A: '#ffd84a', a: '#e9b52e', Q: '#ff8fb8', q: '#f06a9c',
      B: '#7cc8ff', b: '#3d8fe0', R: '#ff5a4e', r: '#d93b36', O: '#ff9d3a', N: '#a8703f', n: '#7a4e2a',
      S: '#f6dca8', E: '#ffd23f', e: '#f0a800', L: '#c9b6ff'
    },

    // 원목 판 · 크레용 화면 색
    ui: {
      bg: '#3b2a20', bg2: '#4a3528', wood: '#d9a86c', woodLight: '#ecc796', woodDark: '#a8743f', grain: '#c4904f',
      slot: '#8a5a33', slotDark: '#6e4426', piece: '#f0d3a4', pieceEdge: '#b07a43', pieceTop: '#fbe8c6',
      ink: '#10151c', cream: '#fff6e5', sub: '#7a5a40', good: '#00b866', gold: '#ffd23f', hint: '#fff200', bad: '#ff6b5e'
    },

    // 그림 12장 (쉬움 4 · 보통 4 · 어려움 4). who = 그 그림의 캐릭터(도감 글)
    pictures: [
      { id: 'star', name: '반짝 별', diff: 0, text: '밤하늘에서 떨어진 웃는 별.', rows: [
        '...E...',
        '...E...',
        'EEEEEEe',
        '.EKEKe.',
        '..EEe..',
        '.EE.ee.',
        'EE...ee'] },
      { id: 'cloud', name: '뭉게구름', diff: 0, text: '볼이 발그레한 구름. 비는 안 와요.', rows: [
        '.......',
        '..WWW..',
        '.WWWWWW',
        'WWKWWKW',
        'WQWKWQW',
        'HHHHHHH',
        '.......'] },
      { id: 'heart', name: '빨간 하트', diff: 0, text: '표하슬핑의 「러뷰」 하트.', rows: [
        '.RR.RR.',
        'RWRRRRr',
        'RRRRRRr',
        'RRRRRrr',
        '.RRRrr.',
        '..RRr..',
        '...r...'] },
      { id: 'buggi-face', name: '버기 얼굴', diff: 0, text: '초록 버기의 동그란 얼굴.', rows: [
        '.G...G.',
        '.GGGGG.',
        'GHKGKGG',
        'GGGGGGg',
        'GKGGGKg',
        'GGKKKgg',
        '.GGGgg.'] },
      { id: 'rocket', name: '버기 로켓', diff: 1, text: '창문 안에 버기가 타고 있어요.', rows: [
        '...RR...',
        '..RRRr..',
        '.WWBBWW.',
        '.WBGGBW.',
        '.WWBBWW.',
        '.WWWWWW.',
        'RRWRrWrr',
        'R.OOOO.r'] },
      { id: 'surf', name: '서핑보드', diff: 1, text: '파도 위 서핑보드. 버기 취미는 서핑?', rows: [
        '......OO',
        '.....OWO',
        '....OWO.',
        '...OWO..',
        '..OWO...',
        'BBWOBBWB',
        'bBBBBBBB',
        'bbbbbbbb'] },
      { id: 'pyo', name: '표하슬핑', diff: 1, text: '표정이 하나라서 슬픈 핑크빛 연어.', rows: [
        '........',
        'p..pppp.',
        'pppPPPPp',
        '.pMPVPVp',
        '.pMPPKPp',
        'pppPPPPp',
        'p..pppp.',
        '........'] },
      { id: 'buka', name: '노란 버카', diff: 1, text: '더듬이 없는 노란 친구, 분홍 스카프.', rows: [
        '..AAAA..',
        '.AHAAAA.',
        '.AKAAKA.',
        '.AAKKAa.',
        '.QQQQQq.',
        'AAQQQqAa',
        'AAAQqAaa',
        '.AAAAaa.'] },
      { id: 'buggi', name: '버기', diff: 2, text: '초록 버기와 노란 스카프.', rows: [
        '..G....G..',
        '..GGGGGG..',
        '.GHGGGGGG.',
        '.GGKGGKGg.',
        '.GGGGGGGg.',
        '.GKGGGGKg.',
        '.GGKKKKgg.',
        'GYYYYYYYyg',
        'GHGYYYyGgg',
        '.GGGYyGgg.'] },
      { id: 'yellow-buggi', name: '노란 버기', diff: 2, text: '더듬이가 있는 노란 친구.', rows: [
        '..A...A..',
        '.AAAAAAA.',
        'AHKAAAKAa',
        'AAAAAAAaa',
        'AKAAAAAKa',
        '.AKKKKKa.',
        '.QQQQQQq.',
        'AAAQQQqAa',
        '.AAAQqaa.'] },
      { id: 'cake', name: '생일 케이크', diff: 2, text: '딸기 세 개, 초 하나. 소원 빌기!', rows: [
        '....O.....',
        '....E.....',
        '....W.....',
        '....W.....',
        '.QQQQQQQQ.',
        '.QWQQWQQW.',
        '.SSSSSSSS.',
        '.RSSRSSRS.',
        '.SSSSSSSS.',
        'NNNNNNNNNn'] },
      { id: 'pyo-party', name: '고깔 쓴 표하슬핑', diff: 2, text: '표정은 그대로, 고깔로 「축하」.', rows: [
        '......E...',
        '......R...',
        '.....LRL..',
        '....RLRLR.',
        'p..pppppp.',
        'pppPPPPPPp',
        '.pMPVPVPPp',
        '.pMPPPKPPp',
        'pppPPPPPPp',
        'p..pppppp.'] }
    ],

    // 연출
    peekAlpha: 0.38,          // 판에 놓은 조각 위로 비치는 그림 색 세기 (③ 그림이 드러나는 손맛, 최소값)
    tint: [0.8, 0.42, 0.18],     // 트레이 조각에 보이는 그림 조각 세기 (쉬움·보통·어려움). 놓으면 max(tint, peekAlpha)
    revealSec: 1.4,           // 완성 공개 시간 (흔들림 없음)
    hintSec: 2.6,             // 힌트 깜빡임 시간
    shakeMax: 1.5,            // 조각 놓을 때 아주 약한 흔들림 px (끌 수 있음). 완성 공개엔 흔들림 없음
    shakeMs: 110,
    masterVolume: 0.5,

    // 오늘의 그림 (KST 데일리)
    daily: { salt: 'buggi-jigsaw-daily:', kstOffsetMin: 540, url: 'https://jetbench.github.io/bwebgame/games/05-block-jigsaw/' },

    // 저장 키 (접두사 buggi5_, 여기 한곳에서만 정한다)
    keys: {
      stars: 'buggi5_stars',     // [12] 각 그림 최고 별 0~3
      best: 'buggi5_best',       // [12] 각 그림 최고 시간(초, 0 = 없음)
      dex: 'buggi5_dex',         // [12] 도감 카드 1/0
      mute: 'buggi5_mute',       // '1' = 소리 끔
      shake: 'buggi5_shake',     // 'on' / 'off'
      onboard: 'buggi5_onboard', // '1' = 첫 판 손 안내를 봤음
      run: 'buggi5_run',         // 하던 판 (이어하기) — 일반 그림만
      runDaily: 'buggi5_run_daily', // 하던 오늘의 그림 (v0.1.1 회의 #16: 일반 판과 따로, 다른 그림을 해도 안 덮임)
      daily: 'buggi5_daily'      // 오늘의 그림 {date, done, stars, time, hint, plays}
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

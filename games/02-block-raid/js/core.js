/* 게임 규칙 (DOM 없음 → Node 봇 테스트에서도 그대로 돈다).
 * 판 상태(run)는 순수 JSON 이라 localStorage 에 통째로 저장·복원한다. 난수도 run.s 에 들어 있다.
 * v0.4: 스테이지 6개 × 5층. run.stage(1~6), run.floor(스테이지 안 1~5). 스테이지 규칙 숫자는 config.stages,
 *  규칙 코드는 아래 「스테이지 규칙」. 1스테이지(초원)는 v0.3.1 과 같은 규칙·같은 난수 순서(봇 회귀 기준). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  var N = C.size;

  // 칸 값. 5~7 은 v0.4 스테이지 칸 (용암·방울·잠금). 얼음(run.ice)·폭탄/열쇠(run.mark)는 칸 위에 얹는 층
  var EMPTY = 0, FIRE = 1, SHIELD = 2, LEAF = 3, JUNK = 4, LAVA = 5, BUBBLE = 6, LOCK = 7;
  var BOMB = 1, KEY = 2;

  // 조각 모양 (w: 뽑힐 비중)
  var SHAPES = [
    { c: [[0, 0]], w: 3 },
    { c: [[0, 0], [1, 0]], w: 5 }, { c: [[0, 0], [0, 1]], w: 5 },
    { c: [[0, 0], [1, 0], [2, 0]], w: 5 }, { c: [[0, 0], [0, 1], [0, 2]], w: 5 },
    { c: [[0, 0], [0, 1], [1, 1]], w: 3 }, { c: [[1, 0], [0, 1], [1, 1]], w: 3 },
    { c: [[0, 0], [1, 0], [0, 1]], w: 3 }, { c: [[0, 0], [1, 0], [1, 1]], w: 3 },
    { c: [[0, 0], [1, 0], [2, 0], [3, 0]], w: 3 }, { c: [[0, 0], [0, 1], [0, 2], [0, 3]], w: 3 },
    { c: [[0, 0], [1, 0], [0, 1], [1, 1]], w: 4 },
    { c: [[0, 0], [1, 0], [2, 0], [1, 1]], w: 2 }, { c: [[1, 0], [0, 1], [1, 1], [2, 1]], w: 2 },
    { c: [[0, 0], [0, 1], [1, 1], [0, 2]], w: 2 }, { c: [[1, 0], [0, 1], [1, 1], [1, 2]], w: 2 },
    { c: [[0, 0], [0, 1], [0, 2], [1, 2]], w: 2 }, { c: [[1, 0], [1, 1], [1, 2], [0, 2]], w: 2 },
    { c: [[0, 0], [1, 0], [2, 0], [0, 1]], w: 2 }, { c: [[0, 0], [1, 0], [2, 0], [2, 1]], w: 2 },
    { c: [[1, 0], [2, 0], [0, 1], [1, 1]], w: 2 }, { c: [[0, 0], [1, 0], [1, 1], [2, 1]], w: 2 },
    { c: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], w: 1.5 }, { c: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], w: 1.5 },
    { c: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], w: 1.5 }, { c: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]], w: 1.5 },
    { c: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], w: 1 },
    { c: [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]], w: 1 }, { c: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], w: 1 }
  ];
  SHAPES.forEach(function (s) {
    var w = 0, h = 0;
    s.c.forEach(function (p) { w = Math.max(w, p[0] + 1); h = Math.max(h, p[1] + 1); });
    s.wd = w; s.ht = h;
  });
  var MONO = 0, DOM_H = 1;

  // 부적 (노란 버카가 층마다 3개 보여 준다). 수치는 config.js charm. 기본 6종 + v0.4 스테이지를 깨면 열리는 5종.
  // pair = 짝인 줄 색 (부적 카드의 작은 색 점): fire 빨강, shield 파랑, leaf 초록, junk 회색, any 모든 색
  var CH = C.charm;
  function pctUp(m) { return '+' + Math.round((m - 1) * 100) + '%'; }
  var CHARMS = {
    fire: { fam: 'red', name: '불꽃 부적', desc: '빨강 공격 ' + pctUp(CH.fireMult), icon: 'fire', pair: 'fire' },
    wall: { fam: 'blue', name: '두 겹 방패', desc: CH.wallLines + '줄 이상 동시에 지우면 방패 +' + CH.wallShield, icon: 'shield', pair: 'any' },
    sprout: { fam: 'green', name: '새싹 부적', desc: '콤보 ' + CH.sproutCombo + '부터 지울 때마다 HP +' + CH.sproutHeal, icon: 'leaf', pair: 'any' },
    broom: { fam: 'red', name: '먼지털이', desc: '회색 방해 블록 1칸 지우면 공격 +' + CH.broomPer, icon: 'broom', pair: 'junk' },
    lantern: { fam: 'green', name: '등불 부적', desc: '콤보 배수 ' + CH.lanternStep + '배 빠르게', icon: 'lantern', pair: 'any' },
    thorn: { fam: 'blue', name: '가시 방패', desc: '방패 ' + pctUp(CH.thornShield) + ', 막으면 ' + CH.thornMult + '배 되갚기', icon: 'thorn', pair: 'shield' },
    frost: { fam: 'red', name: '서리 장갑', desc: '얼음이 한 번에 깨지고 1개당 공격 +' + CH.frostDmg, icon: 'frost', pair: 'any', from: 1 },
    ember: { fam: 'red', name: '불씨 주머니', desc: '폭탄 5×5, 용암 식히기 공격 ×' + CH.emberLava, icon: 'ember', pair: 'fire', from: 2 },
    shell: { fam: 'blue', name: '조개 나팔', desc: '방울 1개당 방패 +' + CH.shellShield + ' · HP +' + CH.shellHeal, icon: 'shell', pair: 'shield', from: 3 },
    feather: { fam: 'green', name: '깃털 부적', desc: '연쇄·물결로 지운 줄마다 공격 +' + CH.featherDmg, icon: 'feather', pair: 'any', from: 4 },
    starlamp: { fam: 'green', name: '별빛 등잔', desc: '어둠 시야 +' + CH.starR + '칸, 모든 공격 ' + pctUp(1 + CH.starDmg), icon: 'starlamp', pair: 'any', from: 5 }
  };
  var CHARM_IDS = Object.keys(CHARMS);
  var FAMS = { red: '빨강', blue: '파랑', green: '초록' };   // (v0.5) 공명 줄 색 (부적 fam)
  var BASE_CHARMS = CHARM_IDS.filter(function (id) { return !CHARMS[id].from; });

  // 몬스터 (모두 오리지널: 종이공예 괴물). 행동 패턴을 순서대로 돈다. t = 몇 턴 뒤. form = 그림 모양.
  // 1스테이지 = v0.3.1 그대로. v0.3 (회의 #12) 종이용 HP 310 · v0.3.1 (회의 #13) 종이용 공격 15 · 막기 20 · 큰 공격 22.
  // phases: 보스 체력이 at 이하가 되면 패턴이 바뀐다 (rule: 스테이지 규칙 바꾸기, msg: 안내 글)
  var STAGE_MONSTERS = [
    [ // 1 초원
      { id: 'bat', form: 'bat', name: '펄럭 종이박쥐', hp: 28, tracks: [[{ k: 'atk', t: 3, v: 5 }, { k: 'atk', t: 3, v: 6 }]] },
      { id: 'ink', form: 'ink', name: '얼룩 잉크방울', hp: 50, tracks: [[{ k: 'atk', t: 3, v: 7 }, { k: 'junk', t: 2, v: 3 }, { k: 'atk', t: 2, v: 6 }]] },
      { id: 'crab', form: 'crab', name: '싹둑 가위게', hp: 85, tracks: [[{ k: 'atk', t: 3, v: 10 }, { k: 'guard', t: 2, v: 10 }, { k: 'atk', t: 2, v: 8 }, { k: 'junk', t: 2, v: 3 }]] },
      { id: 'knight', form: 'knight', name: '압정 기사', hp: 135, mid: true, tracks: [[{ k: 'junk', t: 2, v: 4 }, { k: 'atk', t: 3, v: 14 }, { k: 'guard', t: 2, v: 14 }, { k: 'atk', t: 2, v: 11 }]] },
      { id: 'dragon', form: 'dragon', name: '구김 종이용', hp: 310, boss: true, tracks: [[{ k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 20 }, { k: 'atk', t: 3, v: 22 }], [{ k: 'junk', t: 2, v: 4 }, { k: 'junk', t: 3, v: 5 }]] }
    ],
    [ // 2 얼음 골짜기
      { id: 'snowbird', form: 'bat', name: '눈송이 종이새', hp: 34, tracks: [[{ k: 'atk', t: 3, v: 5 }, { k: 'freeze', t: 2, v: 2 }, { k: 'atk', t: 3, v: 6 }]] },
      { id: 'frostink', form: 'ink', name: '꽁꽁 잉크방울', hp: 58, tracks: [[{ k: 'atk', t: 3, v: 7 }, { k: 'freeze', t: 2, v: 3 }, { k: 'atk', t: 2, v: 6 }, { k: 'junk', t: 2, v: 2 }]] },
      { id: 'icecrab', form: 'crab', name: '얼음 가위게', hp: 92, tracks: [[{ k: 'atk', t: 3, v: 10 }, { k: 'freeze', t: 2, v: 3 }, { k: 'guard', t: 2, v: 10 }, { k: 'atk', t: 2, v: 8 }]] },
      { id: 'icicle', form: 'knight', name: '고드름 기사', hp: 140, mid: true, tracks: [[{ k: 'freeze', t: 2, v: 4 }, { k: 'atk', t: 3, v: 14 }, { k: 'guard', t: 2, v: 12 }, { k: 'atk', t: 2, v: 11 }]] },
      // (v0.5.1 회의 #24) 잘하는 봇 얼음 87~92% 로 가장 쉬웠음 → 얼리기(처음 봇이 막힘)는 줄이고 HP·큰 한 방을 올림: 잘하는 봇 약 81%, 처음 봇 약 38%
      { id: 'frostbear', form: 'bear', name: '서리 종이곰', hp: 260, boss: true,
        tracks: [[{ k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 20 }, { k: 'atk', t: 3, v: 22 }], [{ k: 'junk', t: 2, v: 4 }, { k: 'junk', t: 3, v: 5 }]],
        phases: [{ at: 0.5, msg: '눈보라! 블록을 얼려요', tracks: [[{ k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 20 }, { k: 'atk', t: 3, v: 22 }], [{ k: 'junk', t: 2, v: 4 }, { k: 'freeze', t: 3, v: 2 }]] }] }
    ],
    [ // 3 불꽃 화산
      { id: 'moth', form: 'bat', name: '불씨 종이나방', hp: 36, tracks: [[{ k: 'atk', t: 3, v: 5 }, { k: 'atk', t: 3, v: 7 }]] },
      { id: 'magma', form: 'ink', name: '부글 용암방울', hp: 70, tracks: [[{ k: 'atk', t: 3, v: 8 }, { k: 'lava', t: 2, v: 2 }, { k: 'atk', t: 2, v: 6 }]] },
      { id: 'ashcrab', form: 'crab', name: '화산재 가위게', hp: 110, tracks: [[{ k: 'atk', t: 3, v: 11 }, { k: 'guard', t: 2, v: 10 }, { k: 'lava', t: 2, v: 2 }, { k: 'atk', t: 2, v: 8 }]] },
      { id: 'obsidian', form: 'knight', name: '흑요석 기사', hp: 185, mid: true, tracks: [[{ k: 'lava', t: 2, v: 2 }, { k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 12 }, { k: 'atk', t: 2, v: 11 }]] },
      { id: 'lavatoad', form: 'toad', name: '용암 종이두꺼비', hp: 440, boss: true,
        tracks: [[{ k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 14 }, { k: 'atk', t: 3, v: 20 }], [{ k: 'lava', t: 2, v: 2 }, { k: 'junk', t: 3, v: 3 }]],
        phases: [{ at: 0.5, msg: '분화! 용암이 빨리 번져요', rule: { lavaEvery: 2 }, tracks: [[{ k: 'atk', t: 3, v: 16 }, { k: 'guard', t: 2, v: 10 }, { k: 'atk', t: 3, v: 22 }], [{ k: 'lava', t: 2, v: 3 }]] }] }
    ],
    [ // 4 물결 바다
      { id: 'jelly', form: 'bat', name: '둥실 종이해파리', hp: 38, tracks: [[{ k: 'atk', t: 3, v: 6 }, { k: 'bubble', t: 2, v: 3 }, { k: 'atk', t: 3, v: 6 }]] },
      { id: 'squidink', form: 'ink', name: '먹물 잉크방울', hp: 66, tracks: [[{ k: 'atk', t: 3, v: 8 }, { k: 'junk', t: 2, v: 3 }, { k: 'bubble', t: 2, v: 3 }, { k: 'atk', t: 2, v: 7 }]] },
      { id: 'shellcrab', form: 'crab', name: '소라 가위게', hp: 100, tracks: [[{ k: 'atk', t: 3, v: 11 }, { k: 'bubble', t: 2, v: 4 }, { k: 'guard', t: 2, v: 10 }, { k: 'atk', t: 2, v: 9 }]] },
      { id: 'coral', form: 'knight', name: '산호 기사', hp: 150, mid: true, tracks: [[{ k: 'junk', t: 2, v: 3 }, { k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 12 }, { k: 'atk', t: 2, v: 12 }]] },
      { id: 'octo', form: 'octo', name: '소용돌이 종이문어', hp: 420, boss: true,
        tracks: [[{ k: 'atk', t: 3, v: 16 }, { k: 'guard', t: 2, v: 16 }, { k: 'atk', t: 3, v: 22 }], [{ k: 'junk', t: 2, v: 3 }, { k: 'bubble', t: 3, v: 4 }]],
        phases: [{ at: 0.5, msg: '소용돌이! 물결이 매 턴 밀려요', rule: { waveEvery: 1 }, tracks: [[{ k: 'atk', t: 3, v: 16 }, { k: 'guard', t: 2, v: 12 }, { k: 'atk', t: 3, v: 22 }], [{ k: 'junk', t: 2, v: 3 }]] }] }
    ],
    [ // 5 바람 하늘성
      { id: 'kite', form: 'bat', name: '바람 종이연', hp: 40, tracks: [[{ k: 'atk', t: 3, v: 6 }, { k: 'atk', t: 3, v: 7 }]] },
      { id: 'cloudink', form: 'ink', name: '먹구름 방울', hp: 70, tracks: [[{ k: 'atk', t: 3, v: 8 }, { k: 'lock', t: 2, v: 1 }, { k: 'atk', t: 2, v: 7 }, { k: 'junk', t: 2, v: 2 }]] },
      { id: 'windcrab', form: 'crab', name: '회오리 가위게', hp: 95, tracks: [[{ k: 'atk', t: 3, v: 11 }, { k: 'guard', t: 2, v: 10 }, { k: 'lock', t: 2, v: 1 }, { k: 'atk', t: 2, v: 9 }]] },
      { id: 'gargoyle', form: 'knight', name: '지붕 수호 기사', hp: 115, mid: true, tracks: [[{ k: 'lock', t: 2, v: 2 }, { k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 12 }, { k: 'atk', t: 2, v: 12 }]] },
      { id: 'hawk', form: 'hawk', name: '번개 종이매', hp: 165, boss: true,
        tracks: [[{ k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 14 }, { k: 'atk', t: 3, v: 17 }], [{ k: 'lock', t: 3, v: 1 }, { k: 'junk', t: 3, v: 2 }]],
        phases: [{ at: 0.5, msg: '폭풍! 바람이 자주 불어요', rule: { windEvery: 3 }, tracks: [[{ k: 'atk', t: 3, v: 16 }, { k: 'guard', t: 2, v: 10 }, { k: 'atk', t: 3, v: 18 }], [{ k: 'lock', t: 3, v: 1 }, { k: 'junk', t: 2, v: 2 }]] }] }
    ],
    [ // 6 어둠의 성 (앞 스테이지 기믹 섞음)
      { id: 'shadowbat', form: 'bat', name: '그림자 박쥐', hp: 42, tracks: [[{ k: 'atk', t: 3, v: 6 }, { k: 'junk', t: 2, v: 2 }, { k: 'atk', t: 3, v: 7 }]] },
      { id: 'voidink', form: 'ink', name: '밤안개 방울', hp: 74, tracks: [[{ k: 'atk', t: 3, v: 8 }, { k: 'freeze', t: 2, v: 3 }, { k: 'atk', t: 2, v: 7 }]] },
      { id: 'bonecrab', form: 'crab', name: '뼈종이 가위게', hp: 100, tracks: [[{ k: 'atk', t: 3, v: 12 }, { k: 'lava', t: 2, v: 2 }, { k: 'guard', t: 2, v: 10 }, { k: 'atk', t: 2, v: 9 }]] },
      { id: 'darkknight', form: 'knight', name: '검은 압정 기사', hp: 125, mid: true, tracks: [[{ k: 'lock', t: 2, v: 2 }, { k: 'atk', t: 3, v: 15 }, { k: 'freeze', t: 2, v: 3 }, { k: 'atk', t: 2, v: 12 }]] },
      { id: 'king', form: 'king', name: '그림자 종이왕', hp: 240, boss: true,
        tracks: [[{ k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 14 }, { k: 'atk', t: 3, v: 20 }], [{ k: 'junk', t: 2, v: 3 }, { k: 'junk', t: 3, v: 3 }]],
        phases: [
          { at: 0.66, msg: '2단계: 얼음과 봉인!', tracks: [[{ k: 'atk', t: 3, v: 16 }, { k: 'guard', t: 2, v: 12 }, { k: 'atk', t: 3, v: 20 }], [{ k: 'freeze', t: 2, v: 3 }, { k: 'lock', t: 4, v: 1 }]] },
          { at: 0.33, msg: '마지막 단계: 용암의 분노!', rule: { dark: 0 }, tracks: [[{ k: 'atk', t: 3, v: 17 }, { k: 'atk', t: 3, v: 21 }], [{ k: 'lava', t: 2, v: 2 }, { k: 'junk', t: 3, v: 3 }]] }
        ] }
    ]
  ];
  var MONSTERS = STAGE_MONSTERS[0];   // (옛 이름) 1스테이지 몬스터
  var STAGE_N = STAGE_MONSTERS.length, FLOORS = 5;
  var RESO_HEAL = 3;   // (v0.5) 3층 특별 선택에서 「HP 회복」 카드 번호

  // ───── 난수 (mulberry32, 상태를 run.s 에 저장) ─────
  function rnd(run) {
    var t = (run.s = (run.s + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rint(run, n) { return Math.floor(rnd(run) * n); }

  function stageDef(run) { return C.stages[(run.stage || 1) - 1]; }
  /** 지금 규칙 값 (보스 단계가 바꾼 값이 먼저) */
  function rule(run, k) {
    if (run.ruleOv && run.ruleOv[k] != null) return run.ruleOv[k];
    var sd = stageDef(run);
    if (k === 'lavaEvery') return sd.lava ? sd.lava.every : 0;
    if (k === 'waveEvery') return sd.wave ? sd.wave.every : 0;
    if (k === 'windEvery') return sd.wind ? sd.wind.every : 0;
    if (k === 'dark') return sd.dark ? sd.dark.r : -1;
    return 0;
  }

  // ───── 판 ─────
  function fits(board, si, gx, gy) {
    var s = SHAPES[si];
    if (gx < 0 || gy < 0 || gx + s.wd > N || gy + s.ht > N) return false;
    for (var i = 0; i < s.c.length; i++) if (board[(gy + s.c[i][1]) * N + gx + s.c[i][0]] !== EMPTY) return false;
    return true;
  }
  function anyFit(board, si) {
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (fits(board, si, x, y)) return true;
    return false;
  }
  function canPlayTray(run) {
    for (var i = 0; i < 3; i++) if (run.tray[i] && anyFit(run.board, run.tray[i].s)) return true;
    return false;
  }
  /** 이 자리에 놓으면 지워질 줄 (미리보기용) */
  function previewLines(board, si, gx, gy) {
    var b = board.slice(), s = SHAPES[si];
    s.c.forEach(function (p) { b[(gy + p[1]) * N + gx + p[0]] = 9; });
    return fullLines(b);
  }
  /** 꽉 찬 줄. 잠긴 칸(LOCK)은 빈칸처럼 본다 → 잠금이 있는 줄은 안 지워짐 */
  function fullLines(b) {
    var rows = [], cols = [];
    for (var y = 0; y < N; y++) { var f = true; for (var x = 0; x < N; x++) { var v = b[y * N + x]; if (!v || v === LOCK) { f = false; break; } } if (f) rows.push(y); }
    for (var x2 = 0; x2 < N; x2++) { var g = true; for (var y2 = 0; y2 < N; y2++) { var w = b[y2 * N + x2]; if (!w || w === LOCK) { g = false; break; } } if (g) cols.push(x2); }
    return { rows: rows, cols: cols };
  }

  function pickColor(run) {
    var r = rnd(run), w = C.colorWeights;
    return r < w[0] ? FIRE : r < w[0] + w[1] ? SHIELD : LEAF;
  }
  function pickShape(run) {
    var tot = 0, i;
    for (i = 0; i < SHAPES.length; i++) tot += SHAPES[i].w;
    var r = rnd(run) * tot;
    for (i = 0; i < SHAPES.length; i++) { r -= SHAPES[i].w; if (r < 0) return i; }
    return 0;
  }
  function count(run, v) { var n = 0; for (var i = 0; i < N * N; i++) if (run.board[i] === v) n++; return n; }

  /** 새 조각 3개. 구제 규칙: 하나도 못 놓으면 놓을 수 있는 조각으로 1개를 바꾼다 (큰 것부터) */
  function newTray(run) {
    run.tray = [0, 1, 2].map(function () { return { s: pickShape(run), c: pickColor(run) }; });
    var ok = run.tray.some(function (p) { return anyFit(run.board, p.s); });
    var res = false;
    if (!ok) {
      var order = SHAPES.map(function (s, i) { return i; }).sort(function (a, b) { return SHAPES[b].c.length - SHAPES[a].c.length; });
      for (var k = 0; k < order.length; k++) if (anyFit(run.board, order[k])) { run.tray[rint(run, 3)].s = order[k]; run.rescued = (run.rescued || 0) + 1; res = true; break; }
    }
    specialPieces(run);
    return res;
  }
  /** (v0.4) 폭탄·열쇠 블록: 조각 하나의 한 칸에 붙인다 (1스테이지는 난수를 쓰지 않음 → v0.3.1 과 같은 판) */
  function specialPieces(run) {
    var sd = stageDef(run);
    if (sd.bomb && rnd(run) < sd.bomb.chance) { var p = run.tray[rint(run, 3)]; p.b = rint(run, SHAPES[p.s].c.length); }
    if (sd.key) {
      var locks = count(run, LOCK);
      if (locks > 0 && (rnd(run) < sd.key.chance || locks >= 3)) {
        var cand = run.tray.filter(function (q) { return q.b == null; });
        if (cand.length) { var q = cand[rint(run, cand.length)]; q.k = rint(run, SHAPES[q.s].c.length); }
      }
    }
  }

  function scaleV(run, it) { return it.k === 'atk' && run.hard ? Math.round(it.v * C.hard.atk) : it.v; }
  function makeMonster(run) {
    var m = STAGE_MONSTERS[run.stage - 1][run.floor - 1];
    var hp = Math.round(m.hp * (C.floorHpMult ? C.floorHpMult[run.floor - 1] || 1 : 1));
    if (run.hard) hp = Math.round(hp * C.hard.hp);
    if (run.daily && run.daily.hp && run.daily.hp !== 1) hp = Math.round(hp * run.daily.hp);   // (v0.5.1) 오늘의 던전: 스테이지마다 난이도 맞춤
    return { id: m.id, hp: hp, maxHp: hp, block: 0, ph: 0, tracks: m.tracks.map(function (p) { return { i: 0, t: p[0].t }; }) };
  }
  function monsterDef(run) { return STAGE_MONSTERS[(run.stage || 1) - 1][run.floor - 1]; }
  function tracksOf(run) { var d = monsterDef(run), ph = run.monster.ph || 0; return ph ? d.phases[ph - 1].tracks : d.tracks; }
  function intentOf(run, ti) {
    var tr = run.monster.tracks[ti], p = tracksOf(run)[ti];
    var it = p[tr.i % p.length];
    return { k: it.k, v: scaleV(run, it), t: tr.t };
  }

  function emptyCells(run, maxRow) {
    var out = [];
    for (var i = 0; i < N * (maxRow || N); i++) if (run.board[i] === EMPTY) out.push(i);
    return out;
  }
  function takeRandom(run, arr) { return arr.splice(rint(run, arr.length), 1)[0]; }

  function setupFloor(run) {
    run.board = []; run.ice = []; run.mark = [];
    for (var i = 0; i < N * N; i++) { run.board.push(EMPTY); run.ice.push(0); run.mark.push(0); }
    // 시작 무늬: 맨 아래 줄을 2칸만 비우고 채워 둔다 → 첫 조각으로 바로 한 줄 (10초 안 첫 타격)
    var gap = run.floor === 1 ? 3 : rint(run, 7);
    for (var x = 0; x < N; x++) if (x !== gap && x !== gap + 1) run.board[(N - 1) * N + x] = [FIRE, SHIELD, LEAF][(x + run.floor) % 3];
    // 층이 오를수록 방해 블록 몇 개
    for (var j = 0; j < run.floor - 2; j++) {
      var c = rint(run, N * (N - 2));
      if (!run.board[c]) run.board[c] = JUNK;
    }
    var sd = stageDef(run), f = run.floor - 1, e, n;
    if (sd.ice) {   // 얼음: 맨 아래 줄 블록 절반 + 나머지는 위쪽에 언 블록
      n = sd.ice.start[f];
      for (var a = 0; a < n; a++) {
        if (a % 2 === 0) { var bx = rint(run, N), bi = (N - 1) * N + bx; if (run.board[bi] && !run.ice[bi]) { run.ice[bi] = 1; continue; } }
        e = emptyCells(run, N - 2); if (!e.length) break;
        var ci = takeRandom(run, e); run.board[ci] = pickColor(run); run.ice[ci] = 1;
      }
    }
    if (sd.lava) { n = sd.lava.start[f]; e = emptyCells(run, N - 2); for (var l = 0; l < n && e.length; l++) run.board[takeRandom(run, e)] = LAVA; }
    if (sd.bubble) spawnBubbles(run, sd.bubble.start[f], null, N - 2);
    if (sd.lock) { n = sd.lock.start[f]; e = emptyCells(run, N - 2); for (var k = 0; k < n && e.length; k++) run.board[takeRandom(run, e)] = LOCK; }
    run.monster = makeMonster(run);
    run.ruleOv = null;
    run.combo = 0; run.miss = 0; run.rescueLeft = 1; run.fitLeft = C.fitPerFloor;
    run.wind = 0; run.envT = 0;
    run.waveRow = sd.wave ? rint(run, N - 1) : -1;
    newTray(run);
    if (run.floor === 1) run.tray[0] = { s: DOM_H, c: FIRE };  // 첫 조각은 빈자리에 꼭 맞는 2칸 빨강
    else if (!run.tray.some(function (p) { return p.s === DOM_H || p.s === MONO; })) { var ri = rint(run, 3); run.tray[ri].s = DOM_H; delete run.tray[ri].b; delete run.tray[ri].k; }
  }

  /** opts: seed, hpLevel, slotLevel, stage(1~6), hard, unlocked(열린 부적 id 목록, 없으면 기본 6종) */
  function newRun(opts) {
    opts = opts || {};
    var hp = C.baseHp + (opts.hpLevel || 0) * C.hpPerUpgrade;
    var run = {
      v: 2, s: (opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9)) | 0,
      stage: Math.max(1, Math.min(STAGE_N, opts.stage || 1)), hard: !!opts.hard,
      floor: 1, hp: hp, maxHp: hp, shield: 0,
      charms: [], slots: C.baseSlots + (opts.slotLevel || 0),
      pool: (opts.unlocked || BASE_CHARMS).filter(function (id) { return CHARMS[id]; }),
      skill: 0, phase: 'play', reward: null, cause: '', time: 0,
      daily: opts.daily ? { date: String(opts.daily.date), seed: opts.daily.seed | 0, hp: +opts.daily.hp || 1, official: !!opts.daily.official } : null,
      stats: { dmg: 0, clears: 0, turns: 0, maxCombo: 0, stars: 0, crisis: 0, multi: 0, ice: 0, bombs: 0, bubbles: 0, cascades: 0, lava: 0, keys: 0 }
    };
    setupFloor(run);
    return run;
  }

  function has(run, id) { return run.charms.indexOf(id) >= 0; }
  /** (v0.5) 공명: 이 부적과 같은 줄 색(fam) 부적을 하나 더 가졌는지 */
  function reso(run, id) {
    if (!has(run, id)) return false;
    var f = CHARMS[id].fam;
    for (var i = 0; i < run.charms.length; i++) if (run.charms[i] !== id && CHARMS[run.charms[i]] && CHARMS[run.charms[i]].fam === f) return true;
    return false;
  }
  /** 공명 배수: 효과(더해지는 몫)에 곱함. 공명 없으면 1 */
  function rb(run, id) { return reso(run, id) ? 1 + C.reso.bonus : 1; }
  /** 배수형 효과 m(예: ×2.5)의 더해지는 몫만 키움: 1 + (m-1)×rb */
  function rm(run, id, m) { return 1 + (m - 1) * rb(run, id); }
  /** 공명 중인 부적 목록 */
  function resoList(run) { return run.charms.filter(function (id) { return reso(run, id); }); }
  /** 이 부적을 더하면(칸이 가득이면 가장 오래된 것과 바꿔서) 공명이 생기나 */
  function wouldReso(run, id) {
    var cs = run.charms.slice(); if (cs.length >= run.slots) cs.shift();
    var f = CHARMS[id] && CHARMS[id].fam;
    return cs.some(function (c) { return c !== id && CHARMS[c] && CHARMS[c].fam === f; });
  }

  function hitPlayer(run, v, ev) {
    var blocked = Math.min(run.shield, v);
    run.shield -= blocked;
    var dmg = v - blocked;
    run.hp = Math.max(0, run.hp - dmg);
    ev.playerHit = (ev.playerHit || 0) + dmg;
    ev.blocked = (ev.blocked || 0) + blocked;
    if (blocked > 0 && has(run, 'thorn')) { var rf = Math.round(blocked * CH.thornMult * rb(run, 'thorn')); ev.reflect = (ev.reflect || 0) + rf; damageMonster(run, rf, ev); }
    if (run.hp > 0 && run.hp <= run.maxHp * 0.35) run.stats.crisis++;
  }

  function damageMonster(run, v, ev) {
    var m = run.monster;
    var b = Math.min(m.block, v);
    m.block -= b;
    m.hp = Math.max(0, m.hp - (v - b));
    ev.monsterBlocked = (ev.monsterBlocked || 0) + b;
    run.stats.dmg += v - b;
    checkPhase(run, ev);
  }
  /** (v0.4) 보스 체력 단계: 패턴 바꾸기 + 규칙 바꾸기 */
  function checkPhase(run, ev) {
    var d = monsterDef(run), m = run.monster;
    if (!d.phases || m.hp <= 0) return;
    while (m.ph < d.phases.length && m.hp <= d.phases[m.ph].at * m.maxHp) {
      var p = d.phases[m.ph];
      m.ph++;
      m.tracks = p.tracks.map(function (t) { return { i: 0, t: t[0].t }; });
      if (p.rule) { run.ruleOv = run.ruleOv || {}; for (var k in p.rule) run.ruleOv[k] = p.rule[k]; }
      ev.phase = { n: m.ph + 1, msg: p.msg };
    }
  }

  function dropJunk(run, n, ev) {
    var empties = emptyCells(run);
    // 판을 꽉 막지 않도록: 빈칸의 1/3 이하만
    n = Math.min(n, Math.floor(empties.length / 3));
    ev.junk = ev.junk || [];
    for (var k = 0; k < n; k++) {
      var c = takeRandom(run, empties);
      run.board[c] = JUNK;
      ev.junk.push(c);
    }
  }
  /** 얼리기: 얼지 않은 블록 n 개 */
  function freeze(run, n, ev) {
    var cand = [];
    for (var i = 0; i < N * N; i++) { var v = run.board[i]; if (v >= FIRE && v <= JUNK && !run.ice[i]) cand.push(i); }
    ev.frozen = ev.frozen || [];
    for (var k = 0; k < n && cand.length; k++) { var c = takeRandom(run, cand); run.ice[c] = 1; ev.frozen.push(c); }
  }
  function neighbors4(i) {
    var x = i % N, y = (i / N) | 0, out = [];
    if (x > 0) out.push(i - 1); if (x < N - 1) out.push(i + 1); if (y > 0) out.push(i - N); if (y < N - 1) out.push(i + N);
    return out;
  }
  /** 용암: 있는 용암 옆 빈칸으로 (없으면 위쪽 아무 빈칸) */
  function spawnLava(run, n, ev) {
    var sd = stageDef(run), max = sd.lava ? sd.lava.max : 6;
    ev.lava = ev.lava || [];
    for (var k = 0; k < n; k++) {
      if (count(run, LAVA) >= max) break;
      var cand = [];
      for (var i = 0; i < N * N; i++) if (run.board[i] === LAVA) neighbors4(i).forEach(function (j) { if (run.board[j] === EMPTY && cand.indexOf(j) < 0) cand.push(j); });
      if (!cand.length) cand = emptyCells(run, N - 2);
      var room = emptyCells(run).length;
      if (!cand.length || room < 10) break;   // 판이 거의 차면 안 번짐
      var c = cand[rint(run, cand.length)]; run.board[c] = LAVA; ev.lava.push(c);
    }
  }
  /** 방울: 한 덩어리로 */
  function spawnBubbles(run, n, ev, maxRow) {
    var e = emptyCells(run, maxRow);
    if (!e.length || n <= 0) return;
    var room = emptyCells(run).length;
    n = Math.min(n, Math.floor(room / 3));
    var start = e[rint(run, e.length)], placed = [start];
    run.board[start] = BUBBLE;
    while (placed.length < n) {
      var cand = [];
      placed.forEach(function (i) { neighbors4(i).forEach(function (j) { if (run.board[j] === EMPTY && (!maxRow || j < maxRow * N) && cand.indexOf(j) < 0) cand.push(j); }); });
      if (!cand.length) break;
      var c = cand[rint(run, cand.length)]; run.board[c] = BUBBLE; placed.push(c);
    }
    if (ev) ev.bubbleNew = (ev.bubbleNew || []).concat(placed);
  }
  function spawnLocks(run, n, ev) {
    var e = emptyCells(run, N - 1);
    if (emptyCells(run).length < 12) return;
    ev.locks = ev.locks || [];
    for (var k = 0; k < n && e.length && count(run, LOCK) < C.lockMax; k++) { var c = takeRandom(run, e); run.board[c] = LOCK; ev.locks.push(c); }
  }

  function monsterTurn(run, ev) {
    var def = monsterDef(run), m = run.monster;
    ev.acts = ev.acts || [];
    var trs = m.tracks;
    for (var ti = 0; ti < m.tracks.length; ti++) {
      var tr = m.tracks[ti];
      tr.t--;
      if (tr.t > 0) continue;
      var p = tracksOf(run)[ti], it = p[tr.i % p.length], v = scaleV(run, it);
      ev.acts.push({ k: it.k, v: v });
      if (it.k === 'atk') { hitPlayer(run, v, ev); if (run.hp <= 0) { run.cause = def.name + '의 공격 ' + v; } }
      else if (it.k === 'junk') dropJunk(run, v, ev);
      else if (it.k === 'guard') m.block += v;
      else if (it.k === 'freeze') freeze(run, v, ev);
      else if (it.k === 'lava') spawnLava(run, v, ev);
      else if (it.k === 'bubble') spawnBubbles(run, v, ev);
      else if (it.k === 'lock') spawnLocks(run, v, ev);
      if (trs !== m.tracks) return;   // 가시 방패 반사로 단계가 바뀜
      tr.i++;
      tr.t = p[tr.i % p.length].t;
      if (run.hp <= 0 || m.hp <= 0) return;
    }
  }

  // ───── 줄 지우기 (폭탄·방울 연쇄·얼음·열쇠·중력 연쇄) ─────
  function clearPass(run, L, ev) {
    var set = {}, order = [], b = run.board;
    function add(i) { if (!set[i] && b[i] !== EMPTY && b[i] !== LOCK) { set[i] = 1; order.push(i); } }
    L.rows.forEach(function (y) { for (var x = 0; x < N; x++) add(y * N + x); });
    L.cols.forEach(function (x) { for (var y = 0; y < N; y++) add(y * N + x); });
    var br = has(run, 'ember') ? CH.emberR : 1, bombs = [];
    for (var k = 0; k < order.length; k++) {
      var i = order[k];
      if (run.mark[i] === BOMB) {
        bombs.push(i);
        var bx = i % N, by = (i / N) | 0;
        for (var dy = -br; dy <= br; dy++) for (var dx = -br; dx <= br; dx++) {
          var nx = bx + dx, ny = by + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) add(ny * N + nx);
        }
      }
      if (b[i] === BUBBLE) neighbors4(i).forEach(function (j) { if (b[j] === BUBBLE) add(j); });
    }
    var cnt = [0, 0, 0, 0, 0, 0, 0, 0], cleared = [], cracked = [], keys = 0;
    var frost = has(run, 'frost'), iceBroken = 0;
    order.forEach(function (i) {
      if (run.ice[i]) {
        run.ice[i] = 0; run.stats.ice++; iceBroken++;
        if (!frost) { cracked.push(i); return; }   // 얼음만 깨지고 블록은 남음
      }
      if (run.mark[i] === KEY) keys++;
      cnt[b[i]]++; cleared.push({ i: i, c: b[i] }); b[i] = EMPTY; run.mark[i] = 0;
    });
    // 열쇠: 가까운 잠금부터 연다
    var opened = [];
    if (keys) {
      var sd = stageDef(run), per = sd.key ? sd.key.open : 2;
      for (var q = 0; q < keys * per; q++) {
        var best = -1, bd = 1e9;
        for (var li = 0; li < N * N; li++) if (b[li] === LOCK) {
          var d = 1e9;
          cleared.forEach(function (cc) { var dd = Math.abs(cc.i % N - li % N) + Math.abs(((cc.i / N) | 0) - ((li / N) | 0)); if (dd < d) d = dd; });
          if (d < bd) { bd = d; best = li; }
        }
        if (best < 0) break;
        b[best] = EMPTY; opened.push(best); cnt[LOCK]++;
      }
    }
    run.stats.bombs += bombs.length; run.stats.bubbles += cnt[BUBBLE]; run.stats.lava += cnt[LAVA]; run.stats.keys += keys;
    return { iceBroken: iceBroken, cnt: cnt, cleared: cleared, cracked: cracked, opened: opened, bombs: bombs, lines: L.rows.length + L.cols.length, rows: L.rows, cols: L.cols };
  }

  // 바람 방향 0 ↓, 1 →, 2 ↑, 3 ← (차례로 돈다)
  var WIND = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  /** 바람(돌풍): 블록마다 그 방향 바로 옆이 비었으면 한 칸 밀린다 (끝 쪽부터 차례로, 잠금은 안 움직임). 움직인 칸 수 */
  function applyWind(run, dir, ev) {
    var d = WIND[dir], moved = 0, b = run.board;
    for (var lane = 0; lane < N; lane++) {
      for (var pos = 1; pos < N; pos++) {   // pos 0 = 바람이 밀어 붙이는 끝
        var i = cellAt(d, lane, pos), v = b[i], w = cellAt(d, lane, pos - 1);
        if (v === EMPTY || v === LOCK || b[w] !== EMPTY) continue;
        b[w] = v; run.ice[w] = run.ice[i]; run.mark[w] = run.mark[i];
        b[i] = EMPTY; run.ice[i] = 0; run.mark[i] = 0;
        moved++; if (ev) (ev.fall = ev.fall || []).push([i, w]);
      }
    }
    return moved;
  }
  function cellAt(d, lane, pos) {
    if (d[1] > 0) return (N - 1 - pos) * N + lane;   // ↓: 열마다 아래부터
    if (d[1] < 0) return pos * N + lane;             // ↑
    if (d[0] > 0) return lane * N + N - 1 - pos;     // →: 줄마다 오른쪽부터
    return lane * N + pos;                           // ←
  }

  /** 꽉 찬 줄을 지우고 효과를 준다. env = 플레이어가 놓지 않고 물결·중력으로 생긴 줄 (콤보 안 올림) */
  function resolveLines(run, ev, env) {
    var sd = stageDef(run), pass = 0, total = 0;
    while (pass < 6) {
      var L = fullLines(run.board);
      var lines = L.rows.length + L.cols.length;
      if (!lines) break;
      var r = clearPass(run, L, ev);
      if (pass === 0 && !env) {
        ev.rows = L.rows; ev.cols = L.cols; ev.lines = lines;
        run.combo++; run.miss = 0;
        run.stats.maxCombo = Math.max(run.stats.maxCombo, run.combo);
        if (lines >= 2) run.stats.multi++;
      } else {
        run.stats.cascades++; ev.cascade = (ev.cascade || 0) + 1;
        if (!ev.lines) { ev.lines = lines; ev.rows = L.rows; ev.cols = L.cols; }
      }
      run.stats.clears += lines;
      total += lines;
      var step = C.comboStep * (has(run, 'lantern') ? rm(run, 'lantern', CH.lanternStep) : 1);
      var combo = Math.max(1, run.combo);
      var mult = (1 + C.lineBonus * (lines - 1)) * (1 + step * (combo - 1)) * (1 + C.cascadeBonus * (pass + (env ? 1 : 0)));
      var fireX = C.dmgFireExtra * (has(run, 'fire') ? rm(run, 'fire', CH.fireMult) : 1), cnt = r.cnt;
      var lavaD = sd.lava ? sd.lava.dmg * (has(run, 'ember') ? rm(run, 'ember', CH.emberLava) : 1) : 0;
      var keyD = sd.key ? sd.key.dmg : 0;
      var cells = r.cleared.length + r.cracked.length;
      var dmg = (cells * C.dmgPerCell + cnt[FIRE] * fireX + (has(run, 'broom') ? cnt[JUNK] * CH.broomPer * rb(run, 'broom') : 0) + cnt[LAVA] * lavaD + cnt[LOCK] * keyD) * mult;
      if (has(run, 'frost')) dmg += CH.frostDmg * rb(run, 'frost') * r.iceBroken;
      if (has(run, 'feather') && (pass > 0 || env)) dmg += CH.featherDmg * rb(run, 'feather') * lines;
      if (has(run, 'starlamp')) dmg *= 1 + CH.starDmg * rb(run, 'starlamp');
      var bubSh = sd.bubble ? sd.bubble.shield : 2;
      var sh = cnt[SHIELD] * C.shieldPerCell * (has(run, 'thorn') ? rm(run, 'thorn', CH.thornShield) : 1) * mult + (has(run, 'wall') && lines >= CH.wallLines ? CH.wallShield * rb(run, 'wall') : 0)
        + cnt[BUBBLE] * (bubSh + (has(run, 'shell') ? CH.shellShield * rb(run, 'shell') : 0));
      var heal = cnt[LEAF] * C.healPerCell * mult + (has(run, 'sprout') && run.combo >= CH.sproutCombo && pass === 0 && !env ? CH.sproutHeal * rb(run, 'sprout') : 0) + (has(run, 'shell') ? cnt[BUBBLE] * CH.shellHeal * rb(run, 'shell') : 0);
      var dmgR = Math.round(dmg), shR = Math.round(sh), healR = Math.round(heal);
      ev.dmg = (ev.dmg || 0) + dmgR;
      ev.mult = Math.round(mult * 100) / 100; ev.combo = run.combo;
      ev.cnt = ev.cnt || [0, 0, 0, 0, 0, 0, 0, 0];
      for (var ci = 0; ci < 8; ci++) ev.cnt[ci] += cnt[ci];
      r.cleared.forEach(function (q) { q.p = pass + (env ? 1 : 0); });
      ev.cleared = (ev.cleared || []).concat(r.cleared);
      ev.cracked = (ev.cracked || []).concat(r.cracked);
      ev.opened = (ev.opened || []).concat(r.opened);
      ev.bombs = (ev.bombs || []).concat(r.bombs);
      damageMonster(run, dmgR, ev);
      var before = run.shield;
      run.shield = Math.min(C.shieldCap, run.shield + shR); ev.shield = (ev.shield || 0) + run.shield - before;
      before = run.hp;
      run.hp = Math.min(run.maxHp, run.hp + healR); ev.heal = (ev.heal || 0) + run.hp - before;
      pass++;
      if (run.monster.hp <= 0) break;
      if (!(env && env.wind != null) || !applyWind(run, env.wind, ev)) break;   // 바람 차례: 지운 자리로 또 밀려 연쇄
    }
    return total;
  }

  /** (v0.4) 스테이지 시계: 용암 번짐·물결·중력 뒤집기 (놓을 때마다 1) */
  function envTick(run, ev) {
    run.envT = (run.envT || 0) + 1;
    var t = run.envT, le = rule(run, 'lavaEvery'), we = rule(run, 'waveEvery'), fe = rule(run, 'windEvery');
    if (le && t % le === 0) spawnLava(run, 1, ev);
    if (we && t % we === 0 && run.waveRow >= 0) {
      var y = run.waveRow, b = run.board, i0 = y * N;
      var lb = b[i0 + N - 1], li = run.ice[i0 + N - 1], lm = run.mark[i0 + N - 1];
      for (var x = N - 1; x > 0; x--) { b[i0 + x] = b[i0 + x - 1]; run.ice[i0 + x] = run.ice[i0 + x - 1]; run.mark[i0 + x] = run.mark[i0 + x - 1]; }
      b[i0] = lb; run.ice[i0] = li; run.mark[i0] = lm;
      ev.wave = y;
      run.waveRow = (y + 3 + rint(run, 3)) % N;   // 다음 물결 줄 (바로 예고)
      resolveLines(run, ev, true);
    }
    if (fe && t % fe === 0) {
      var dir = run.wind || 0;
      ev.windDir = dir;
      applyWind(run, dir, ev);
      resolveLines(run, ev, { wind: dir });
      run.wind = (dir + 1) % 4;
    }
  }
  /** 다음 스테이지 사건까지 남은 수 (예고 표시용) */
  function envIn(run, k) {
    var e = rule(run, k); if (!e) return 0;
    var t = run.envT || 0; return e - (t % e);
  }

  /** 조각 놓기. 성공하면 결과(ev)를, 실패하면 null 을 준다. */
  function place(run, ti, gx, gy) {
    if (run.phase !== 'play') return null;
    var piece = run.tray[ti];
    if (!piece || !fits(run.board, piece.s, gx, gy)) return null;
    var s = SHAPES[piece.s];
    var ev = { placed: [], cleared: [], rows: [], cols: [], color: piece.c, lines: 0 };
    s.c.forEach(function (p, k) {
      var i = (gy + p[1]) * N + gx + p[0]; run.board[i] = piece.c; ev.placed.push(i);
      run.mark[i] = piece.b === k ? BOMB : piece.k === k ? KEY : 0; run.ice[i] = 0;
    });
    run.tray[ti] = null;
    run.stats.turns++;

    var lines = resolveLines(run, ev, false);
    if (!ev.lines) {
      run.miss++;
      if (run.miss >= C.comboGrace) { ev.comboLost = run.combo > 1; run.combo = 0; }
    }

    if (run.monster.hp <= 0) { winFloor(run, ev); return ev; }

    monsterTurn(run, ev);
    if (run.monster.hp <= 0) { winFloor(run, ev); return ev; }   // 가시 방패 반사로 쓰러짐
    if (run.hp <= 0) { lose(run, ev); return ev; }
    envTick(run, ev);
    if (run.monster.hp <= 0) { winFloor(run, ev); return ev; }   // 물결·중력 연쇄로 쓰러짐

    if (!run.tray[0] && !run.tray[1] && !run.tray[2]) { ev.rescue = newTray(run); ev.newTray = true; }
    else if (ensureFit(run)) ev.refit = true;
    checkStuck(run, ev);
    return ev;
  }

  /** (v0.3 회의 #12) 손패에 놓을 자리 있는 조각 1개 보장: C.fitFromFloor 층부터, 남은 조각이 하나도 안 들어가면
   * 남은 조각 하나를 들어가는 모양(뽑힐 비중대로)으로 바꾼다. 색은 그대로. 판이 꽉 차 1칸도 없으면 아래 checkStuck 이 처리 */
  function ensureFit(run) {
    if (!C.fitFromFloor || run.floor < C.fitFromFloor || run.fitLeft <= 0 || canPlayTray(run)) return false;
    var left = [0, 1, 2].filter(function (i) { return run.tray[i]; });
    if (!left.length) return false;
    var cand = [], tot = 0;
    for (var si = 0; si < SHAPES.length; si++) if (anyFit(run.board, si)) { cand.push(si); tot += SHAPES[si].w; }
    if (!cand.length) return false;
    var r = rnd(run) * tot, pick = cand[0];
    for (var k = 0; k < cand.length; k++) { r -= SHAPES[cand[k]].w; if (r < 0) { pick = cand[k]; break; } }
    var ti = left[rint(run, left.length)];
    run.tray[ti] = { s: pick, c: run.tray[ti].c };
    run.refits = (run.refits || 0) + 1; run.fitLeft--;
    return true;
  }

  /** 놓을 자리가 없으면: 층마다 1번 버카의 구제 조각(1칸), 그래도 없으면 패배 */
  function checkStuck(run, ev) {
    if (canPlayTray(run)) return;
    if (run.rescueLeft > 0 && anyFit(run.board, MONO)) {
      run.rescueLeft--;
      for (var i = 0; i < 3; i++) if (run.tray[i]) run.tray[i] = { s: MONO, c: run.tray[i].c };
      if (!run.tray.some(Boolean)) run.tray[0] = { s: MONO, c: FIRE };
      ev.rescue = true; ev.rescueMono = true;
      run.stats.crisis++;
      return;
    }
    run.cause = '놓을 자리가 없어요';
    lose(run, ev);
  }

  function lose(run, ev) {
    run.phase = 'over';
    ev.over = true;
  }

  /** 스테이지 별 3개: [클리어, HP 절반 이상, 스테이지 도전 과제] */
  function stageStars(run) {
    var sd = stageDef(run), ch = sd.challenge, st = run.stats;
    var third = ch.stat === 'turnsMax' ? st.turns <= ch.n : (st[ch.stat] || 0) >= ch.n;
    return [true, run.hp >= run.maxHp * C.starHp, !!third];
  }
  function challengeProgress(run) {
    var ch = stageDef(run).challenge, st = run.stats;
    return ch.stat === 'turnsMax' ? { v: st.turns, n: ch.n, ok: st.turns <= ch.n, max: true } : { v: st[ch.stat] || 0, n: ch.n, ok: (st[ch.stat] || 0) >= ch.n };
  }

  /** (v0.5.1) 부적 가게 난수: 오늘의 던전이면 날짜 시드 + 층 + 가진 부적으로만 정해짐 (놓은 자리와 상관없이 같은 날 같은 선택이면 같은 제시).
   *  일반 판은 예전처럼 판 난수 (봇 회귀 그대로) */
  function offerRng(run) {
    if (!run.daily) return function (n) { return rint(run, n); };
    var h = (run.daily.seed ^ Math.imul(run.floor + 1, 0x9E3779B1)) | 0;
    run.charms.forEach(function (id) { for (var i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193); });
    var o = { s: h | 0 };
    return function (n) { return Math.floor(rnd(o) * n); };
  }
  function winFloor(run, ev) {
    ev.killed = true;
    var mult = C.stageStarMult[run.stage - 1] * (run.hard ? C.hard.starMult : 1);
    var stars = Math.round((C.starsPerFloor[run.floor] || 0) * mult);
    run.stats.stars += stars; ev.stars = stars;
    if (run.floor === 3 && run.skill === 0) { run.skill = 1; ev.rescueFriend = true; }
    if (run.floor >= FLOORS) { run.phase = 'win'; ev.win = true; ev.stageStars = stageStars(run); return; }
    run.phase = 'reward';
    var pool = run.pool.filter(function (id) { return !has(run, id); });
    var pick = [], orn = offerRng(run);
    run.rewardKind = null; run.resoIdx = -1;
    if (run.floor === C.reso.floor) {
      // (v0.5) 3층 공명 3택1: 보유 부적과 공명하는 부적 1장을 먼저 (없으면 그냥 3장) + HP 회복 (chooseReward idx RESO_HEAL)
      run.rewardKind = 'reso';
      var rp = pool.filter(function (id) { return wouldReso(run, id); });
      if (rp.length) { var g = rp[orn(rp.length)]; pick.push(g); pool.splice(pool.indexOf(g), 1); }
    }
    if (run.daily) {   // (v0.5.1) 오늘의 던전: 줄 색(빨강·파랑·초록)마다 한 장씩 → 날마다 고를 거리가 고르게 (날에 따른 운 줄임)
      // 1층 가게에는 그 스테이지 도우미 부적(앞 스테이지를 깨면 열리는 것: 얼음 ← 서리 장갑, 화산 ← 불씨 주머니 …)이 꼭 나옴
      var helper = run.floor === 1 && run.stage > 1 ? C.charmUnlock[run.stage - 2] : null;
      if (helper && pool.indexOf(helper) >= 0 && pick.indexOf(helper) < 0) { pick.push(helper); pool.splice(pool.indexOf(helper), 1); }
      ['red', 'blue', 'green'].forEach(function (fam) {
        if (pick.length >= 3 || pick.some(function (id) { return CHARMS[id].fam === fam; })) return;
        var fp = pool.filter(function (id) { return CHARMS[id].fam === fam; });
        if (fp.length) { var fg = fp[orn(fp.length)]; pick.push(fg); pool.splice(pool.indexOf(fg), 1); }
      });
      for (var sh = pick.length - 1; sh > 0; sh--) { var sj = orn(sh + 1), st2 = pick[sh]; pick[sh] = pick[sj]; pick[sj] = st2; }
    }
    while (pick.length < 3 && pool.length) pick.push(pool.splice(orn(pool.length), 1)[0]);
    if (run.rewardKind === 'reso' && pick.length > 1) {   // 공명 카드 자리를 섞음
      var j = orn(pick.length), tmp = pick[0]; pick[0] = pick[j]; pick[j] = tmp;
    }
    if (run.rewardKind === 'reso') for (var q = 0; q < pick.length; q++) if (wouldReso(run, pick[q])) { run.resoIdx = q; break; }
    run.reward = pick;
  }

  /** 부적 고르기 (idx = -1 이면 건너뛰기). 칸이 가득이면 가장 오래된 부적과 바꾼다. */
  function chooseReward(run, idx) {
    if (run.phase !== 'reward') return null;
    var out = {}, wasReso = resoList(run).length;
    if (run.rewardKind === 'reso' && idx === RESO_HEAL) {   // (v0.5) 3층 특별 선택: HP 회복
      var hb = run.hp;
      run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * C.reso.healPct));
      out.heal = run.hp - hb; out.pick = 'heal';
    } else if (idx >= 0 && run.reward[idx]) {
      if (run.charms.length >= run.slots) out.replaced = run.charms.shift();
      run.charms.push(run.reward[idx]);
      out.got = run.reward[idx];
      if (run.rewardKind === 'reso') out.pick = idx === run.resoIdx ? 'reso' : 'charm';
    }
    out.resoNew = resoList(run).length > wasReso;   // 공명이 새로 생김 → 「공명!」 연출
    out.kind = run.rewardKind || null;
    run.reward = null; run.rewardKind = null; run.resoIdx = -1;
    run.floor++;
    run.hp = Math.min(run.maxHp, run.hp + C.healBetweenFloors);
    run.phase = 'play';
    setupFloor(run);
    return out;
  }

  /** 노란 버기 스킬: 회색 방해 블록·용암 모두 치우기, 얼음 녹이기 + 공격 + 방패 (한 판 1회) */
  function useSkill(run) {
    if (run.phase !== 'play' || run.skill !== 1) return null;
    run.skill = 2;
    var ev = { skill: true, junkCleared: [] };
    for (var i = 0; i < N * N; i++) {
      if (run.board[i] === JUNK || run.board[i] === LAVA) { run.board[i] = EMPTY; run.mark[i] = 0; ev.junkCleared.push(i); }
      run.ice[i] = 0;
    }
    ev.dmg = C.skillDamage;
    damageMonster(run, C.skillDamage, ev);
    run.shield = Math.min(C.shieldCap, run.shield + C.skillShield);
    ev.shield = C.skillShield;
    if (run.monster.hp <= 0) winFloor(run, ev);
    return ev;
  }

  /** 옛 저장(v1 = 스테이지 없음, 5층 탑) → v2 (1스테이지) */
  function upgradeRun(r) {
    if (r.v === 1) {
      r.v = 2; r.stage = 1; r.hard = false; r.pool = BASE_CHARMS.slice();
      r.ice = r.board.map(function () { return 0; }); r.mark = r.board.map(function () { return 0; });
      r.wind = 0; r.envT = 0; r.waveRow = -1; r.ruleOv = null;
      if (r.monster) r.monster.ph = 0;
      var st = r.stats = r.stats || {};
      ['multi', 'ice', 'bombs', 'bubbles', 'cascades', 'lava', 'keys'].forEach(function (k) { st[k] = st[k] || 0; });
      if (r.phase === 'win') r.phase = 'over';
    }
    return r;
  }

  G.core = {
    EMPTY: EMPTY, FIRE: FIRE, SHIELD: SHIELD, LEAF: LEAF, JUNK: JUNK, LAVA: LAVA, BUBBLE: BUBBLE, LOCK: LOCK, BOMB: BOMB, KEY: KEY, N: N,
    SHAPES: SHAPES, CHARMS: CHARMS, CHARM_IDS: CHARM_IDS, BASE_CHARMS: BASE_CHARMS, MONSTERS: MONSTERS, STAGE_MONSTERS: STAGE_MONSTERS, STAGE_N: STAGE_N, FLOORS: FLOORS,
    FAMS: FAMS, RESO_HEAL: RESO_HEAL, reso: reso, resoList: resoList, wouldReso: wouldReso,
    newRun: newRun, place: place, chooseReward: chooseReward, useSkill: useSkill,
    fits: fits, anyFit: anyFit, canPlayTray: canPlayTray, previewLines: previewLines, fullLines: fullLines,
    intentOf: intentOf, monsterDef: monsterDef, stageDef: stageDef, tracksOf: tracksOf, has: has, rule: rule, envIn: envIn,
    stageStars: stageStars, challengeProgress: challengeProgress,
    /** 테스트·스크린샷용: 이 판을 floor 층 시작으로 */
    jump: function (run, floor) { run.floor = Math.max(1, Math.min(FLOORS, floor)); run.phase = 'play'; run.reward = null; setupFloor(run); return run; },
    /** 스테이지를 다 깬 사람에게 열린 부적 (cleared = 깬 스테이지 수) */
    unlockedCharms: function (cleared) {
      return CHARM_IDS.filter(function (id) { var f = CHARMS[id].from; return !f || f <= cleared; });
    },
    /** 저장된 판이 쓸 만한지 확인 (깨진 값이면 null). v1(옛 저장)은 v2 로 바꿔서 */
    validate: function (r) {
      try {
        if (!r || (r.v !== 1 && r.v !== 2) || !Array.isArray(r.board) || r.board.length !== N * N) return null;
        if (!Array.isArray(r.tray) || r.tray.length !== 3 || !r.monster || !r.monster.tracks) return null;
        if (!(r.floor >= 1 && r.floor <= FLOORS) || !(r.hp > 0)) return null;
        if (r.phase !== 'play' && r.phase !== 'reward') return null;
        if (r.phase === 'reward' && !Array.isArray(r.reward)) return null;
        for (var i = 0; i < 3; i++) if (r.tray[i] && !SHAPES[r.tray[i].s]) return null;
        upgradeRun(r);
        if (!(r.stage >= 1 && r.stage <= STAGE_N) || !Array.isArray(r.ice) || !Array.isArray(r.mark) || !Array.isArray(r.pool)) return null;
        var d = STAGE_MONSTERS[r.stage - 1][r.floor - 1];
        if (r.monster.id !== d.id || r.monster.tracks.length !== (r.monster.ph ? d.phases[r.monster.ph - 1] : d).tracks.length) return null;
        return r;
      } catch (e) { return null; }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

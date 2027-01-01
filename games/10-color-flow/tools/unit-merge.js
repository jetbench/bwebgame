#!/usr/bin/env node
/* 빅 버기 자동 합체 단위 시험: 연속 합체 · 대기칸 가득 찬 순간 합체(실패 판정보다 먼저) · 탄 0 으로 사라짐 · 연쇄 합체 없음
   실행: node games/10-color-flow/tools/unit-merge.js  (실패하면 exit 1) */
'use strict';
var G = require('./load')(), K = G.core, NS = G.CONFIG.slots;
var fails = 0;
function ok(name, v, info) { console.log((v ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); if (!v) fails++; }

// 4x4: 0줄 주황 4, 1줄 하늘 4, 나머지 노랑. 바깥 벨트 끝자리(아래쪽)는 노랑만 마주봄
function board() {
  var pic = ['oooo', 'ssss', 'yyyy', 'yyyy'];
  var P = K.parsePic(pic, []);
  return K.newGame({ W: P.W, H: P.H, cells: P.cells, hid: P.hid, key: P.key, cols: [[], [], [], []] });
}
var nid = 1;
function sq(c, n) { return { id: nid++, c: c, n: n, big: 0, lock: 0, pos: -1, et: -1, streak: 0, lh: -99 }; }
function arriving(st, c, n) { var b = sq(c, n); b.pos = st.L - 1; st.belt.push(b); return b; }
function run(st, t) { for (var i = 0; i < t && st.status === 'play'; i++) K.step(st); }
function kinds(st) { return st.wait.map(function (w) { return w ? G.CONFIG.letters.charAt(w.c) + w.n + (w.big ? 'B' : '') + (w.merging ? '*' : '') : '_'; }).join(' '); }

// 1) 연속 합체: 주황 3 → 합체(탄 0, 사라짐) · 바로 이어 하늘 3 → 합체(탄 남아 대기칸)
(function () {
  var st = board();
  st.wait[0] = sq(1, 1); st.wait[1] = sq(1, 1);
  st.wait[2] = sq(2, 2); st.wait[3] = sq(2, 2);
  arriving(st, 1, 1);
  K.step(st);
  ok('3번째 주황이 돌아오면 모임(합체 대기) 시작', st.mq.length === 1 && st.wait[0].merging && st.wait[4] && st.wait[4].merging, kinds(st));
  run(st, K.MERGE_T - 1);
  ok('0.3초(' + K.MERGE_T + '틱) 전에는 아직 합체 안 함', st.merges === 0, kinds(st));
  K.step(st);
  ok('0.3초 뒤 빅 버기 합체 1회', st.merges === 1, kinds(st));
  var row0 = [0, 1, 2, 3].filter(function (i) { return st.cells[i] === 1; }).length;
  ok('빅 버기(탄 3)가 주황이 가장 많은 0줄에서 3개 지움', row0 === 1, '0줄 주황 남음 ' + row0);
  ok('탄 0 빅 버기는 대기칸에 남지 않음', st.wait.every(function (w) { return !w || w.c !== 1; }), kinds(st));
  ok('탄 0 빅 버기 leave 사건', st.ev.some(function (e) { return e.t === 'leave' && e.big; }));
  arriving(st, 2, 2);
  K.step(st);
  run(st, K.MERGE_T);
  ok('이어서 하늘 3 → 두 번째 합체 (연속 합체)', st.merges === 2, kinds(st));
  var big = st.wait.filter(function (w) { return w && w.big; })[0];
  ok('하늘 빅 버기: 탄 합 6 − 1줄 4개 = 2 남아 대기칸에 머묾', big && big.c === 2 && big.n === 2, kinds(st));
  ok('하늘 1줄 모두 지움', [4, 5, 6, 7].every(function (i) { return st.cells[i] !== 2; }));
  ok('연쇄 합체 없음: 빅 버기는 다시 합쳐지지 않음', st.mq.length === 0 && st.status === 'play', kinds(st));
})();

// 2) 대기칸이 꽉 찬 순간 돌아옴 → 실패 판정보다 합체 먼저
(function () {
  var st = board();
  st.wait[0] = sq(1, 1); st.wait[1] = sq(1, 1); st.wait[2] = sq(3, 1); st.wait[3] = sq(3, 1); st.wait[4] = sq(2, 1);
  arriving(st, 1, 2);
  K.step(st);
  ok('5칸이 다 찼어도 같은 색 2 + 돌아온 1 = 즉시 합체, 실패 아님', st.status === 'play' && st.merges === 1, st.status + ' / ' + kinds(st));
  ok('합체 뒤 대기칸에 빈자리 생김', st.wait.indexOf(null) >= 0, kinds(st));
})();
(function () {
  var st = board();
  st.wait[0] = sq(1, 1); st.wait[1] = sq(1, 1); st.wait[2] = sq(2, 1); st.wait[3] = sq(3, 1); st.wait[4] = sq(1, 1);
  // 주황 3 이 이미 모이는 중(합체 대기)인데 다른 색이 돌아와 칸이 없음 → 기다리던 합체를 먼저 처리
  st.wait[0].merging = st.wait[1].merging = st.wait[4].merging = 1;
  st.mq.push({ at: st.tick + K.MERGE_T, slots: [0, 1, 4] });
  arriving(st, 3, 1);
  K.step(st);
  ok('합체 대기 중 꽉 참 → 합체 먼저 끝내고 돌아온 분대가 빈칸에 들어감', st.status === 'play' && st.merges === 1 && st.wait.filter(Boolean).length === 3, st.status + ' / ' + kinds(st));
})();
(function () {
  var st = board();
  for (var i = 0; i < NS; i++) st.wait[i] = sq(1 + (i % 3), 1);   // o s y o s : 같은 색 2개가 있는 색 = 주황·하늘
  arriving(st, 3, 1);                                            // 노랑은 1개뿐 → 합체 불가
  K.step(st);
  ok('합칠 짝이 없으면 꽉 참 = 실패', st.status === 'fail' && st.why === 'full', st.status + ' ' + st.why);
})();

// 3) 탄이 정확히 0 이 되는 합체가 마지막 구슬을 지우면 사라지고 바로 승리
(function () {
  var P = K.parsePic(['oo', 'yy'], []);
  var st = K.newGame({ W: 2, H: 2, cells: P.cells, hid: P.hid, key: P.key, cols: [[], [], [], []] });
  st.cells[2] = st.cells[3] = 0; st.left = 2; st.total = 2;   // 0줄 주황 2개만 남김
  st.wait[0] = sq(1, 1); st.wait[1] = sq(3, 1); st.wait[2] = sq(1, 0);   // 주황 탄 1 · 노랑 · 주황 탄 0(합 계산용)
  arriving(st, 1, 1);
  run(st, K.MERGE_T + 1);
  ok('주황 탄 1+0+1 = 2 → 2개 지움 → 탄 0 → 사라지고 승리', st.status === 'win' && st.merges === 1 && st.wait.every(function (w) { return !w || w.c !== 1; }), st.status + ' / ' + kinds(st));
})();

console.log(fails ? '실패 ' + fails + '개' : '합체 단위 시험 모두 통과');
process.exit(fails ? 1 : 0);

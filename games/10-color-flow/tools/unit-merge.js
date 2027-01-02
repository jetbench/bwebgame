#!/usr/bin/env node
/* 빅 버기 자동 합체 단위 시험: 연속 합체 · 대기칸 가득 찬 순간 합체(실패 판정보다 먼저) · 탄 0 으로 사라짐 · 연쇄 합체 없음(데일리 = v0.1) · (v0.2) 스테이지 연쇄 합체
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

// 4) (v0.2) 연쇄 합체 — 판 정의 chain 이 참일 때만 (스테이지). 빅 버기 = 2대 몫 → 빅 + 같은 색 1대 = 다음 합체 (연쇄 ×2)
function chainBoard() {
  var P = K.parsePic(['oooo', 'ssss', 'yyyy', 'yyyy'], []);
  return K.newGame({ W: P.W, H: P.H, cells: P.cells, hid: P.hid, key: P.key, cols: [[], [], [], []], chain: true });
}
(function () {
  var st = chainBoard();
  ok('연쇄 판 상태: chain = 1 · chainMax 0', st.chain === 1 && st.chainMax === 0);
  st.wait[0] = sq(3, 3); st.wait[1] = sq(3, 3);
  arriving(st, 3, 3);
  run(st, K.MERGE_T + 1);
  var big = st.wait.filter(function (w) { return w && w.big; })[0];
  ok('첫 합체(×1): 노랑 탄 9 − 한 줄 4 = 5 남은 빅 버기 (ch 1)', st.merges === 1 && big && big.c === 3 && big.n === 5 && big.ch === 1 && st.chainMax === 1, kinds(st));
  var ev0 = st.ev.length;
  arriving(st, 3, 2);
  K.step(st);
  ok('빅 + 같은 색 1대 = 3대 몫 → 모임 시작', st.mq.length === 1, kinds(st));
  run(st, K.MERGE_T + 1);
  var m2 = st.ev.slice(ev0).filter(function (e) { return e.t === 'merge'; })[0];
  ok('연쇄 ×2: 사건 ch 2 · chainMax 2 · chains 1 · 다음 한 줄 지움', m2 && m2.ch === 2 && st.chainMax === 2 && st.chains === 1 && m2.cleared.length === 4, JSON.stringify(m2 && { ch: m2.ch, n: m2.cleared.length }) + ' / ' + kinds(st));
  var big2 = st.wait.filter(function (w) { return w && w.big; })[0];
  ok('연쇄 빅 버기: 탄 5 + 2 − 4 = 3 · ch 2 (다음은 ×3)', big2 && big2.n === 3 && big2.ch === 2, kinds(st));
})();
(function () {   // 한 줄을 지운 바로 뒤 같은 색이 이미 모여 있으면 곧바로 다음 모임 (기다리는 합체 없이 이어짐)
  var st = chainBoard();
  st.wait[0] = sq(3, 4); st.wait[1] = sq(3, 4); st.wait[2] = sq(3, 4); st.wait[3] = sq(3, 4);
  K.step(st);   // (도착 없이 둔 판: 직접 모임)
  st.wait.forEach(function (w) { if (w) w.merging = 0; });
  var ex = K.clone(st); ex.ev = [];
  // 노랑 3대 모임 → 합체 → 빅(2몫) + 남은 노랑 1대 = 3몫 → 곧바로 다음 모임
  ex.wait[0].merging = ex.wait[1].merging = ex.wait[2].merging = 1; ex.mq.push({ at: ex.tick + 1, slots: [0, 1, 2] });
  run(ex, 2);
  ok('합체 직후 곧바로 다음 모임 (빅 + 남은 같은 색)', ex.merges === 1 && ex.mq.length === 1, kinds(ex));
  run(ex, K.MERGE_T + 1);
  ok('곧바로 이어진 합체 = 연쇄 ×2', ex.merges === 2 && ex.chainMax === 2, kinds(ex) + ' max ' + ex.chainMax);
})();
(function () {   // 연쇄 판도 꽉 찬 순간엔 실패보다 합체 먼저: 빅(2몫) + 돌아오는 같은 색 1대
  var st = chainBoard();
  st.wait = [sq(1, 1), sq(2, 1), sq(1, 1), sq(2, 1), sq(3, 5)]; st.wait[4].big = 1; st.wait[4].ch = 1;
  arriving(st, 3, 1);
  K.step(st);
  ok('연쇄 판 꽉 참: 빅 + 같은 색 1대 → 실패 대신 합체 (×2)', st.status === 'play' && st.merges === 1 && st.chainMax === 2, st.status + ' / ' + kinds(st));
})();
(function () {   // 데일리(연쇄 없음) = v0.1: 빅 + 같은 색 2대도 합체 안 함
  var st = board();
  st.wait[0] = sq(3, 3); st.wait[1] = sq(3, 3); st.wait[2] = sq(3, 5); st.wait[2].big = 1;
  arriving(st, 1, 1);
  K.step(st); run(st, K.MERGE_T + 1);
  ok('연쇄 없는 판(데일리): 빅 + 같은 색 2대 = 합체 없음 (v0.1 규칙)', st.merges === 0 && st.mq.length === 0 && !st.chain, kinds(st));
})();

console.log(fails ? '실패 ' + fails + '개' : '합체 단위 시험 모두 통과');
process.exit(fails ? 1 : 0);

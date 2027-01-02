/* 9번 단위 테스트 (node 만, 브라우저 없음): 문장 은행 · 오늘의 3문장 결정성 · 채점(축약형·숫자·부호) · 출석/연속(자정·월·해 경계).
 * 실행: node games/09-daily-english/tools/unit-test.js */
'use strict';
var path = require('path');
require(path.join(__dirname, '../js/scenes.js'));
require(path.join(__dirname, '../js/core.js'));
var G = globalThis.G, C = G.core, SC = G.SCENES;
var fails = 0, n = 0;
function ok(cond, msg) { n++; if (!cond) { fails++; console.log('FAIL ' + msg); } else console.log('OK   ' + msg); }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' → ' + JSON.stringify(a) + (JSON.stringify(a) === JSON.stringify(b) ? '' : ' (기대 ' + JSON.stringify(b) + ')')); }

/* ---- 상황 은행 ---- */
var total = 0, seen = {}, dup = [], bad = 0, catN = {}, lv = { easy: 0, normal: 0, hard: 0 }, titles = {};
SC.forEach(function (sc, i) {
  if (!G.CATS[sc.c] || !sc.t || !sc.d || !Array.isArray(sc.l) || sc.l.length !== 3) { bad++; console.log('  장면 모양 이상 s' + i); }
  catN[sc.c] = (catN[sc.c] || 0) + 1;
  if (titles[sc.c + sc.t]) dup.push('제목 ' + sc.t); titles[sc.c + sc.t] = 1;
  sc.l.forEach(function (l) {
    total++;
    if (l.length !== 5 || l.some(function (x) { return typeof x !== 'string' || !x; }) || !/[가-힣]/.test(l[1]) || !/[가-힣]/.test(l[3]) || !/[가-힣]/.test(l[4])) { bad++; console.log('  줄 모양 이상 s' + i + ': ' + l[2]); }
    var k = l[2].toLowerCase(); if (seen[k]) dup.push(l[2]); seen[k] = 1;
    lv[C.levelOf(l[2])]++;
  });
});
ok(total >= 365, '따라 말할 문장 ' + total + '개 (365 이상) · 장면 ' + SC.length + '개 · 상대 대사 ' + total + '개');
ok(Object.keys(G.CATS).every(function (c) { return catN[c] >= 8; }), '분류 ' + Object.keys(G.CATS).length + '개 모두 장면 8개 이상: ' + JSON.stringify(catN));
ok(bad === 0, '모든 줄에 상대 대사·뜻·내 대사·뜻·팁');
ok(dup.length <= 6, '겹치는 내 대사 ' + dup.length + '개 (일상 인사 몇 개만 허용): ' + dup.join(' / '));
console.log('     단계: 쉬움 ' + lv.easy + ' · 보통 ' + lv.normal + ' · 어려움 ' + lv.hard);
var selfOk = true;
SC.forEach(function (sc) { sc.l.forEach(function (l) { if (C.grade(l[2], l[2]).score !== 100) { selfOk = false; console.log('  자기 자신 100 아님: ' + l[2]); } }); });
ok(selfOk, '모든 문장이 자기 자신과 100점');

/* ---- 오늘의 상황 ---- */
var a = C.dailyScene('2027-01-01'), b = C.dailyScene('2027-01-01'), c = C.dailyScene('2027-01-02');
eq(a.id, b.id, '같은 날 = 같은 장면');
ok(a.id !== c.id && a.c !== c.c, '다음 날은 다른 분류의 장면 (' + a.c + ' → ' + c.c + ')');
eq(a.lines.map(function (x) { return x.id; }), [a.id + '-0', a.id + '-1', a.id + '-2'], '하루 3문장 = 장면의 세 줄');
console.log('     2027-01-01: [' + G.CATS[a.c].name + '] ' + a.t + ' | ' + a.lines.map(function (x) { return x.en; }).join(' | '));
var seenS = {}, rep = 0, adj = 0, prevC = '';
for (var d = 0; d < SC.length; d++) {
  var dsc = C.dailyScene(C.addDays('2027-01-01', d));
  if (seenS[dsc.id]) rep++; seenS[dsc.id] = 1;
  if (dsc.c === prevC) adj++; prevC = dsc.c;
}
ok(rep === 0, SC.length + '일 동안 같은 장면 안 나옴 (한 바퀴에 전부 한 번씩)');
ok(adj === 0, '이웃한 두 날이 같은 분류인 적 없음');
eq(C.byId(a.lines[1].id).en, a.lines[1].en, 'ID 로 문장 찾기');
eq(C.sceneById(a.id).t, a.t, 'ID 로 장면 찾기');
eq(C.dailyScene('2031-06-30').lines.length, 3, '먼 미래 날짜도 3문장');
// (v0.1.x) 날짜 키 = 한국 시간(KST): 기기 시간대와 상관없이 KST 자정 직전·직후 (UTC 로 만든 시각)
eq(C.dateKey(new Date(Date.UTC(2027, 0, 1, 14, 59, 59))), '2027-01-01', 'KST 23:59:59 → 그날');
eq(C.dateKey(new Date(Date.UTC(2027, 0, 1, 15, 0, 0))), '2027-01-02', 'KST 00:00:00 → 다음 날 (UTC 로는 아직 1/1 15:00)');
eq(C.dateKey(new Date(Date.UTC(2027, 0, 1, 23, 30, 0))), '2027-01-02', '뉴욕 1/1 18:30 인 사람도 KST 1/2');
// (v0.1.x) 장면 순환 발표일 기준 고정: v0.1 식(섞은 순서표 · 일 번호 mod 126)과 2026-01-01 ~ 2028-12-31 전부 같음 · 장면을 끝에 붙여도 안 바뀜
(function () {
  function oldScene(key, scenes) { var o = C.order(scenes), dn = C.dayNum(key), n = o.length; return 's' + o[((dn % n) + n) % n]; }
  var base = SC.slice(0, 126), more = SC.concat(SC.slice(0, 20).map(function (x) { return { c: x.c, t: x.t + ' 새', d: x.d, l: x.l }; })), bad1 = 0, bad2 = 0, days = 0;
  for (var k = C.dayNum('2026-01-01'); k <= C.dayNum('2028-12-31'); k++) {
    var key = C.addDays('2026-01-01', k - C.dayNum('2026-01-01')), want = oldScene(key, base); days++;
    if (C.dailyScene(key).id !== want) bad1++;
    if (C.dailyScene(key, more).id !== want) bad2++;
  }
  ok(bad1 === 0, days + '일 모두 v0.1 장면과 같음 (오늘 2027-01-02 = ' + C.dailyScene('2027-01-02').id + ')');
  ok(bad2 === 0, '장면 20개를 끝에 붙여도 ' + days + '일 모두 그대로');
  var R2 = [{ from: null, n: 126 }, { from: '2027-03-01', n: 146 }];
  ok(C.dailyScene('2027-02-28', more, R2).id === oldScene('2027-02-28', base) && C.dailyScene('2027-01-02', more, R2).id === oldScene('2027-01-02', base), '새 순환 칸 {from: 2027-03-01} 을 붙여도 그 전날까지 그대로');
  var seen = {}, rep = 0; for (var i = 0; i < 146; i++) { var id = C.dailyScene(C.addDays('2027-03-01', i), more, R2).id; if (seen[id]) rep++; seen[id] = 1; }
  ok(rep === 0 && Object.keys(seen).length === 146, '새 순환 칸: 146일에 146장면 한 번씩');
})();
eq(C.addDays('2027-01-31', 1), '2027-02-01', '월 경계 +1');
eq(C.addDays('2027-03-01', -1), '2027-02-28', '2월 말 -1 (평년)');
eq(C.addDays('2028-03-01', -1), '2028-02-29', '2월 말 -1 (윤년)');
eq(C.addDays('2026-12-31', 1), '2027-01-01', '해 경계 +1');

/* ---- 채점 ---- */
function sc(r, s) { return C.grade(r, s).score; }
eq(sc('Good morning!', 'good morning'), 100, '대소문자·느낌표 무시');
eq(sc("I'm fine, thank you.", 'I am fine thank you'), 100, "I'm = I am");
eq(sc('I am fine, thank you.', "I'm fine thank you"), 100, "I am = I'm");
eq(sc("Let's go home.", 'let us go home'), 100, "Let's = let us");
eq(sc("I can't wait to see you.", 'I cannot wait to see you'), 100, "can't = cannot");
eq(sc("I don't know.", 'I do not know'), 100, "don't = do not");
eq(sc("We're going to the park.", 'we are going to the park'), 100, "we're = we are");
eq(sc("I'll call you.", 'I will call you'), 100, "I'll = I will");
eq(sc("I've never tried it.", 'I have never tried it'), 100, "I've = I have");
eq(sc("I'd like a cup of coffee.", 'I would like a cup of coffee'), 100, "I'd = I would");
eq(sc('I am going to visit.', "I'm gonna visit"), 100, 'gonna = going to');
eq(sc('It takes ten minutes to walk there.', 'it takes 10 minutes to walk there'), 100, '숫자 10 = ten');
eq(sc('Go straight for two blocks.', 'go straight for 2 blocks'), 100, '숫자 2 = two');
eq(sc('We meet at seven thirty.', 'we meet at 7:30'), 100, '시각 7:30 = seven thirty');
eq(sc('I have twenty-five books.', 'I have 25 books'), 100, '25 = twenty-five (하이픈)');
eq(sc('It is the first time.', 'it is the 1st time'), 100, '1st = first');
eq(sc("It's raining.", 'it is raining'), 100, "it's = it is");
eq(sc('See you too.', 'see you to'), 100, '동음어 too = to');
eq(sc('Nice to meet you.', 'nice to meat you'), 100, '동음어 meet = meat');
eq(sc('Good job!', 'good job.'), 100, '마침표 · 느낌표 차이');
eq(sc("My name is Buggi.", "my name is buggy"), 75, '틀린 한 단어 → 3/4 = 75');
var g1 = C.grade('I like this song.', 'I like song');
eq(g1.words.map(function (w) { return w.ok; }), [true, true, false, true], '빠진 단어 this → 빨강');
eq(g1.score, 75, '빠진 단어 점수 75');
eq(sc('Thank you so much.', ''), 0, '아무 말 없음 → 0');
ok(sc('Thank you so much.', 'thank you so much thank you so much please') < 80, '덧붙인 말이 많으면 통과 못 함 (' + sc('Thank you so much.', 'thank you so much thank you so much please') + ')');
var g2 = C.grade("I'm so tired.", 'I so tired');
eq(g2.words[0].ok, false, "I'm 의 am 이 빠지면 I'm 빨강");
eq([C.starsFor(79), C.starsFor(80), C.starsFor(90), C.starsFor(100)], [0, 1, 2, 3], '별 0/1/2/3 = 80 미만/80/90/100');
eq(C.gradeBest('Where is the bathroom?', ['where is a bath room', 'where is the bathroom']).score, 100, '인식 후보 여럿 중 최고 점수');
eq(C.grade('It is cold outside.', 'it is cold outside').pass, true, '80 이상 통과');

/* ---- 출석 ---- */
var st = ['2027-01-29', '2027-01-30', '2027-01-31', '2027-02-01'];
var i1 = C.streakInfo(st, '2027-02-01');
eq([i1.current, i1.best, i1.total, i1.todayDone], [4, 4, 4, true], '월 경계를 넘는 연속 4일');
var i2 = C.streakInfo(st, '2027-02-02');
eq([i2.current, i2.todayDone, i2.alive], [4, false, true], '오늘 아직 안 함 → 어제까지 연속 유지');
var i3 = C.streakInfo(st, '2027-02-03');
eq([i3.current, i3.best], [0, 4], '하루 건너뜀 → 연속 0, 최장 4 유지');
var i4 = C.streakInfo(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-01', 'bad'], '2027-01-01');
eq([i4.current, i4.total], [3, 3], '해 경계 연속 + 같은 날 두 번·잘못된 값 무시');
eq(C.streakInfo([], '2027-01-01').current, 0, '도장 없음 → 0');
var i5 = C.streakInfo(['2027-01-01', '2027-01-02', '2027-01-05', '2027-01-06', '2027-01-07'], '2027-01-07');
eq([i5.current, i5.best], [3, 3], '끊긴 뒤 다시 3일');
// 자정: 어제 문장을 자정 넘어 끝내면 어제 도장 안 찍힘 (소급 없음)
eq(C.canStamp('2027-01-01', '2027-01-01'), true, '오늘 문장 → 오늘 도장');
eq(C.canStamp('2027-01-01', '2027-01-02'), false, '자정 넘어 어제 문장 끝냄 → 도장 없음');
eq(C.addStamp(['2027-01-01'], '2026-12-25', '2027-01-01'), ['2027-01-01'], '지난날 소급 도장 거부');
eq(C.addStamp(['2027-01-01'], '2027-01-01', '2027-01-01'), ['2027-01-01'], '같은 날 두 번 찍어도 하나');
eq(C.addStamp([], '2027-01-03', '2027-01-03'), ['2027-01-03'], '오늘 도장 추가');
// 배지
var long = []; for (var d = 0; d < 30; d++) long.push(C.addDays('2027-01-01', d));
eq(C.badges(C.streakInfo(long, C.addDays('2027-01-01', 29))).map(function (b) { return b.got; }), [true, true, false], '30일 연속 → 7일·30일 배지');
eq(C.badges(C.streakInfo(long.slice(0, 6), '2027-01-06')).map(function (b) { return b.got; }), [false, false, false], '6일 → 배지 없음');
// 달력
var grid = C.monthGrid(2027, 1);
eq([grid.indexOf('2027-01-01'), grid.length - grid.indexOf('2027-01-01')], [5, 31], '2027년 1월: 1일은 금요일(빈칸 5) · 31일');
eq(C.monthGrid(2028, 2).filter(Boolean).length, 29, '2028년 2월 29일');

/* ---- (v0.2) 표하슬핑 반응 4구간 ---- */
function fk(r) { return C.reactionFor(r).key; }
eq([fk({ score: 100, pass: true }), fk({ score: 99, pass: true }), fk({ score: 80, pass: true }), fk({ score: 79, pass: false }), fk({ score: 50 }), fk({ score: 49 }), fk({ score: 0 })],
  ['congrats', 'good', 'good', 'cheer', 'cheer', 'huh', 'huh'], '반응: 100 축하 · 80~99 굿 · 50~79 힘내 · 50 미만 엥');
eq(fk({ self: true, pass: true, score: 0 }), 'good', '스스로 체크 = 굿');
eq([C.reactionFor({ score: 100 }).img, C.reactionFor({ score: 90, pass: true }).img, C.reactionFor({ score: 60 }).img, C.reactionFor({ score: 10 }).img],
  ['assets/05-congrats.png', 'assets/04-good.png', 'assets/03-cheer.png', 'assets/02-huh.png'], '그림 파일 05 · 04 · 03 · 02');
/* ---- (v0.2) 이어 말하기 콤보 ---- */
function it(p, f, self) { return { passed: p, first: f, self: !!self }; }
eq([C.comboAt([it(1, 1), it(1, 1), it(1, 1)], 0), C.comboAt([it(1, 1), it(1, 1), it(1, 1)], 1), C.comboAt([it(1, 1), it(1, 1), it(1, 1)], 2)], [1, 2, 3], '한 번에 세 번 → 콤보 1·2·3');
eq(C.comboAt([it(1, 1), it(1, 0), it(1, 1)], 2), 1, '가운데 다시 해서 통과 → 끊기고 1부터');
eq(C.comboAt([it(1, 1), it(0, 0), it(0, 0)], 1), 0, '실패 중인 줄 → 0');
eq([C.comboMult(0), C.comboMult(1), C.comboMult(2), C.comboMult(3)], [0, 0, 2, 3], '배수 표시 ×2 · ×3 (콤보 2부터)');
eq(C.goldInfo([it(1, 1), it(1, 1), it(1, 1)]), { gold: true, self: false }, '3문장 모두 한 번에 → 금색 도장');
eq(C.goldInfo([it(1, 1), it(1, 1, 1), it(1, 1)]), { gold: true, self: true }, '스스로 체크 섞임 → 금색 + 별도 표시');
eq(C.goldInfo([it(1, 1), it(1, 0), it(1, 1)]).gold, false, '하나라도 다시 해서 통과 → 금색 아님');
eq(C.goldInfo([{ passed: true, tries: 1 }, { passed: true, tries: 1 }, { passed: true, tries: 1 }]).gold, false, 'v0.1 기록(first 없음) → 금색 아님 (소급 없음)');
eq([C.bandFill([it(1, 1), it(0, 0), it(0, 0)]), C.bandFill([it(1, 1), it(1, 0), it(0, 0)])], [1, 2], '띠 = 통과한 줄 수 (실패해도 안 줄어듦)');
/* ---- (v0.2) 주간 도장 · 지켜줌 ---- */
eq([C.weekday('2027-01-04'), C.weekday('2027-01-10'), C.weekday('2027-01-01')], [1, 0, 5], '요일: 1/4 월 · 1/10 일 · 1/1 금');
eq(C.weekKeys('2027-01-10'), ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'], '일요일의 주 = 그 앞 월~일');
eq(C.weekKeys('2027-01-11')[0], '2027-01-11', '월요일 경계: 월요일은 새 주 첫 칸');
eq(C.weekKeys('2027-01-01'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'], '해를 넘는 주');
var wb = C.weekBoard(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'], '2027-01-09');
eq([wb.count, wb.badge, wb.days.map(function (x) { return x.state; }).join()], [5, true, 'stamp,stamp,stamp,stamp,stamp,today,future'], '5칸 → 주간 배지');
eq(C.weekBoard(['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08'], '2027-01-09').badge, false, '4칸 → 배지 없음');
var sg = C.streakGuard(['2027-01-04', '2027-01-05', '2027-01-07'], '2027-01-07');
eq([sg.current, sg.guarded], [3, ['2027-01-06']], '하루 빠짐 → 지켜줌 자동 · 연속 3 (지킨 날은 안 셈)');
eq(C.streakGuard(['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-09'], '2027-01-09').current, 1, '같은 주 두 번째 빠짐 → 못 지킴');
eq(C.streakGuard(['2027-01-04', '2027-01-07'], '2027-01-07').current, 1, '이틀 빠짐 → 못 지킴');
eq(C.streakGuard(['2027-01-09', '2027-01-10', '2027-01-12', '2027-01-13'], '2027-01-13').guarded, ['2027-01-11'], '월요일(새 주) 빠짐 → 그 주 지켜줌');
var sy = C.streakGuard(['2027-01-11', '2027-01-12'], '2027-01-14');
eq([sy.current, sy.alive, sy.guarded, sy.pending], [2, true, [], '2027-01-13'], '(v0.2.1) 어제 빠지고 오늘 아직 → 연속은 살아 있고 지켜줌은 아직 안 씀 (pending)');
eq(C.streakGuard(['2027-01-11', '2027-01-12'], '2027-01-15').current, 0, '이틀 지나면 끊김');
eq(C.streakGuard(st, '2027-02-01').current, C.streakInfo(st, '2027-02-01').current, '빠진 날 없으면 기존 연속과 같음');
eq(C.weekBoard(['2027-01-04', '2027-01-05', '2027-01-07'], '2027-01-07').guardUsed, '2027-01-06', '이번 주 지켜줌 사용 날짜');
eq(C.weekBadges(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-11']), 1, '주간 배지 수');
/* ---- (v0.2.1) 지켜줌은 확정된 빈 날에만 ---- */
var sp1 = C.streakGuard(['2027-01-11', '2027-01-12', '2027-01-14'], '2027-01-14');
eq([sp1.current, sp1.guarded, sp1.pending], [3, ['2027-01-13'], ''], '어제 빠짐 → 오늘 하면 그때 지켜줌 사용 (연속 3)');
var wp = C.weekBoard(['2027-01-11', '2027-01-12'], '2027-01-14');
eq([wp.guardUsed, wp.pending, wp.days.map(function (x) { return x.state; }).join()], ['', '2027-01-13', 'stamp,stamp,miss,today,future,future,future'], '오늘 아직: 이번 주 지켜줌 남음 · 어제 칸 = 빠짐 (표시 = 실제 결과)');
eq(C.streakGuard(['2027-01-11', '2027-01-12'], '2027-01-15').guarded, [], '오늘도 안 하고 하루 더 지남 → 지켜줌 안 씀 · 끊김');
var sp2 = C.streakGuard(['2027-01-11', '2027-01-12', '2027-01-15', '2027-01-16'], '2027-01-16');
eq([sp2.current, sp2.guarded], [2, []], '이틀 빠짐(수·목) → 지켜줌 남겨 둠 (앞서 헛되이 쓰지 않음)');
var sp3 = C.streakGuard(['2027-01-11', '2027-01-12', '2027-01-14', '2027-01-15'], '2027-01-17');
eq([sp3.current, sp3.guarded, sp3.pending], [0, ['2027-01-13'], ''], '같은 주 두 번째 빈 날(어제)은 지켜줌이 이미 쓰여 pending 아님 → 연속 0');
/* ---- (v0.2) 이모지 공유 ---- */
var sh = C.shareText(6, [it(1, 1), it(1, 1), it(1, 0)], '카페 주문', false);
eq(sh, '버기 매일 영어 🔥6일 🟩🟩🟨 — 카페 주문\nhttps://jetbench.github.io/bwebgame/games/09-daily-english/', '공유 글 한 줄 + 주소');
eq(C.shareCells([it(1, 1), it(0, 0)]), '🟩⬜⬜', '아직 안 한 줄 ⬜');
ok(/🏅/.test(C.shareText(3, [it(1, 1), it(1, 1), it(1, 1)], 'x', true)), '금색 도장 날 🏅');
ok(SC.every(function (sc) { return sc.l.every(function (l) { return C.shareText(1, [], sc.t).indexOf(l[2]) < 0; }); }), '공유 글에 문장 원문 없음');

/* ---- (v0.2.2) 중간 글 정식 채점 규칙: 최종 결과 없이 끝나거나 network 오류만 나는 환경에서도 통과할 수 있게 ---- */
var ref0 = 'Can I get a small latte, please?';
var gLow = C.grade(ref0, 'can I get'), gPass = C.grade(ref0, 'can I get a small latte');
ok(!gLow.pass && gPass.pass, '준비: 짧은 중간 글 ' + gLow.score + '점(통과 아님) · 긴 중간 글 ' + gPass.score + '점(통과)');
eq(C.partialCounts(gLow, 0), false, '첫 중간 글 · 통과선 아래 → 점수만 (시도 아님)');
eq(C.partialCounts(gLow, 1), true, '중간 글이 2번 이어지면 → 정식 채점');
eq(C.partialCounts(gPass, 0), true, '통과선을 넘은 중간 글 → 첫 번째라도 정식 채점');
eq(C.partialCounts(C.grade(ref0, ref0), 0), true, '100% 중간 글 → 정식 채점 (v0.2.1 그대로)');
// 늘 중간 글만 오는 환경을 흉내: 같은 문장을 낮은 점수로 계속 말해도 2번째에 시도가 된다
(function () { var run = 0, graded = 0; for (var i = 0; i < 4; i++) { if (C.partialCounts(gLow, run)) { graded++; run = 0; } else run++; } eq(graded, 2, '늘 중간 글만 오는 환경: 4번 말하면 2번 정식 채점 (영원히 partial 아님)'); })();

console.log('\n' + (n - fails) + '/' + n + ' 통과' + (fails ? ' · 실패 ' + fails : ''));
process.exit(fails ? 1 : 0);

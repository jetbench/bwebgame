/* 10번 버기 컬러 플로우 — 풀이 검증 봇 (node 헤드리스, 게임 js 를 vm 에 그대로 올림).
 * 실행: node games/10-color-flow/tools/bot-sim.js [--n 200] [--days 30] [--json docs/bot/color-flow-bot.json]
 *       node games/10-color-flow/tools/bot-sim.js --tune [1,5,7]   → 스테이지 gen 값(seed·d·탄 범위·assist)을 찾아 js/levels.js 에 적음
 * 검사 (하나라도 어기면 종료 코드 1):
 *  - 15스테이지 전부 탄 합 = 색별 구슬 수, 부스터 없이 풀리는 해 존재 (깊이 제한 탐색), 같은 입력(수순) = 같은 결과(해시)
 *  - 1~3스테이지 첫 소거까지 ≤5탭 · 처음 봇 5~7스테이지 실패율 30~45% · 곡선 톱니형(쉬는 판 8·12 가 앞 판보다 쉬움)
 *  - 합체: 봇 판의 60% 이상에서 1회 이상 · 3스테이지 합체 100%
 *  - 3연패 도움판: 처음 봇 클리어 ≥70% (도움이 있는 스테이지)
 *  - 오늘의 버기 그림 30일: 전부 풀림 · 처음 봇 실패율 편차(최고-최저) ≤15pp (날마다 1000판, 표 보정과 다른 씨앗 5001 — 200판 잡음 ±6pp 를 빼려고) */
'use strict';
var path = require('path'), fs = require('fs');
var G = require('./load.js')();
var K = G.core, B = G.bots, S = G.stages;
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var N = +arg('--n', 200), DN = +arg('--dn', 1000), DAYS = +arg('--days', 30), JSONP = arg('--json', null);

// 목표 곡선 (처음 봇 실패율 %): 톱니형, 8·12 = 쉬는 판
var TARGET = { 1: [0, 5], 2: [0, 10], 3: [0, 10], 4: [4, 26], 5: [30, 45], 6: [30, 45], 7: [33, 45], 8: [0, 22], 9: [33, 46], 10: [36, 50], 11: [40, 54], 12: [0, 26], 13: [42, 56], 14: [45, 58], 15: [48, 60] };

function firstClearTaps(def, seed) {   // 처음 봇으로 첫 구슬이 지워질 때까지 탭 수
  var st = K.newGame(def); st.ev = null; var r = K.rng(seed), n = 0;
  while (st.status === 'play' && st.left === st.total && n < 20) { var a = B.novice(st, r); if (!a) break; K.act(st, a); n++; }
  return st.left < st.total ? st.taps : 99;
}
function measure(def, n) {
  var nv = B.rate(def, 'novice', n, 1), ex = B.rate(def, 'expert', Math.max(10, n >> 3), 1);
  return { nov: nv.fail, exp: ex.fail, merge: nv.merge, mergeExp: ex.merge, ticks: nv.ticks, taps: nv.taps };
}

if (args.indexOf('--tune') >= 0) {
  var only = (arg('--tune', '') || '').split(',').filter(function (x) { return /^\d+$/.test(x); }).map(Number);
  var src = fs.readFileSync(path.join(__dirname, '../js/levels.js'), 'utf8');
  G.LEVELS.forEach(function (lv) {
    if (!lv.gen || (only.length && only.indexOf(lv.id) < 0)) return;
    var pic = K.parsePic(lv.pic), tg = TARGET[lv.id], mid = (tg[0] + tg[1]) / 2, best = null, t0 = Date.now();
    var AM = lv.id <= 3 ? [[3, 6], [5, 8], [6, 10], [8, 12]] : [[3, 6], [4, 8], [5, 9], [7, 12], [9, 15], [12, 20], [15, 25], [18, 30]];
    var DS = [0, 30, 60, 100], ES = [0, 3, 5];
    for (var ai = 0; ai < AM.length; ai++) for (var di = 0; di < DS.length; di++) for (var ei = 0; ei < ES.length; ei++) for (var seed = 1; seed <= +arg('--seeds', 3); seed++) {
      var p = { seed: lv.id * 100 + seed + (+arg('--seed0', 0)), d: DS[di], amin: AM[ai][0], amax: AM[ai][1], early: ES[ei], locks: lv.gen.locks || 0 };
      var g = B.gen(pic, p); if (!g) continue;
      var p2 = K.parsePic(lv.pic, g.keys), def = B.defOf(p2, g.cols);
      var nv = B.rate(def, 'novice', 40, 1);
      if (nv.fail < tg[0] - 8 || nv.fail > tg[1] + 8) continue;
      var sol = B.solve(def, { budget: 4000 }); if (!sol.ok) continue;
      var nv2 = B.rate(def, 'novice', 120, 5);
      if (nv2.fail < tg[0] || nv2.fail > tg[1]) continue;
      // 3연패 도움: 열 하나 정리 → 처음 봇 클리어율
      var as = null;
      for (var c = 0; c < G.CONFIG.cols; c++) {
        var q = B.reorder(def, c); if (!q) continue;
        var cs = def.cols.slice(); cs[c] = q; var f = B.rate(B.defOf(p2, cs), 'novice', 80, 9).fail;
        if (!as || f < as.f) as = { c: c, f: f };
      }
      var sc = Math.abs(nv2.fail - mid) * 0.5 + (nv2.merge >= 75 ? 0 : (75 - nv2.merge) * 0.6) + (as && as.f <= 25 ? 0 : 20 + (as ? as.f - 25 : 50));
      if (!best || sc < best.sc) best = { sc: sc, p: p, nov: nv2.fail, merge: nv2.merge, as: as };
    }
    if (!best) { console.log('스테이지 ' + lv.id + ' 맞는 값 없음'); return; }
    best.p.assist = best.as ? best.as.c : null;
    var line = 'gen: { seed: ' + best.p.seed + ', d: ' + best.p.d + ', amin: ' + best.p.amin + ', amax: ' + best.p.amax + (best.p.early ? ', early: ' + best.p.early : '') + (best.p.locks ? ', locks: ' + best.p.locks : '') + (best.p.assist != null ? ', assist: ' + best.p.assist : '') + ' }';
    src = src.replace(new RegExp("(\\{ id: " + lv.id + ", [\\s\\S]*?)gen: \\{[^}]*\\}"), function (m, a) { return a + line; });
    console.log('스테이지 ' + lv.id + ' → ' + line + '  처음 ' + best.nov + '% 합체 ' + best.merge + '% 도움 뒤 실패 ' + (best.as ? best.as.f : '-') + '% (' + ((Date.now() - t0) / 1000).toFixed(0) + '초)');
    fs.writeFileSync(path.join(__dirname, '../js/levels.js'), src);
  });
  process.exit(0);
}

var fails = [], rows = [], out = { n: N, stages: [], daily: null };
function ok(name, v, info) { console.log((v ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); if (!v) fails.push(name); }

var allMergeGames = 0, allGames = 0;
console.log('스테이지 | 크기 | 구슬 | 분대 | 처음 봇 실패 | 잘함 실패 | 합체(처음) | 평균 틱(초) | 첫 소거 탭 | 도움 뒤 클리어');
for (var id = 1; id <= S.count(); id++) {
  var d = S.stage(id), st = K.newGame(d), ac = K.ammoCheck(st);
  var sol = B.solve(d, { budget: 20000 });
  var rep1 = sol.ok ? B.replay(d, sol.moves) : null, rep2 = sol.ok ? B.replay(d, sol.moves) : null;
  var m = measure(d, N);
  var fct = Math.max(firstClearTaps(d, 1), firstClearTaps(d, 2), firstClearTaps(d, 3));
  var asd = S.assisted(id), asClear = null;
  if (asd) asClear = 100 - B.rate(asd, 'novice', N, 3).fail;
  allMergeGames += m.merge * N / 100; allGames += N;
  var row = { id: id, name: d.name, size: d.W + 'x' + d.H, marbles: st.total, squads: d.cols.reduce(function (a, q) { return a + q.length; }, 0), ammoOk: ac.ok, solved: sol.ok, nodes: sol.nodes, solution: sol.moves, replaySame: !!(rep1 && rep2 && rep1.hash === rep2.hash && rep1.win),
    novice: m.nov, expert: m.exp, merge: m.merge, mergeExpert: m.mergeExp, ticks: m.ticks, sec: +(m.ticks * G.CONFIG.tick).toFixed(1), firstClearTaps: fct, assistCol: asd ? asd.assist : null, assistClear: asClear };
  out.stages.push(row);
  console.log([id, row.size, row.marbles, row.squads, m.nov + '%', m.exp + '%', m.merge + '%', m.ticks + ' (' + row.sec + '초)', fct, asClear == null ? '-' : asClear + '% (열 ' + (asd.assist + 1) + ')'].join(' | '));
  ok('스테이지 ' + id + ' 탄 합 = 색별 구슬 수', ac.ok, ac.marbles.join(',') + ' / ' + ac.ammo.join(','));
  ok('스테이지 ' + id + ' 부스터 없이 풀리는 해 존재 (탐색 ' + sol.nodes + '판)', sol.ok, sol.ok ? sol.moves.length + '수' : '');
  ok('스테이지 ' + id + ' 같은 수순 = 같은 결과', row.replaySame, rep1 && rep1.hash);
  if (id <= 3) ok('스테이지 ' + id + ' 첫 소거까지 ≤5탭', fct <= 5, fct + '탭');
  if (asd && m.nov > 20) ok('스테이지 ' + id + ' 3연패 도움판 처음 봇 클리어 ≥70%', asClear >= 70, asClear + '%');
}
var S_ = out.stages;
ok('처음 봇 5~7스테이지 실패율 30~45%', [5, 6, 7].every(function (i) { var v = S_[i - 1].novice; return v >= 30 && v <= 45; }), [5, 6, 7].map(function (i) { return S_[i - 1].novice + '%'; }).join(' / '));
ok('곡선 톱니형: 쉬는 판 8·12 가 바로 앞 판보다 10pp 이상 쉬움 · 13~15 가 가장 어려운 쪽', S_[7].novice + 10 <= S_[6].novice && S_[11].novice + 10 <= S_[10].novice && Math.min(S_[12].novice, S_[13].novice, S_[14].novice) >= Math.max(S_[4].novice, S_[5].novice), S_.map(function (r) { return r.novice; }).join(' '));
var mr = Math.round(allMergeGames * 100 / allGames);
ok('봇 판의 60% 이상에서 합체 1회 이상 (15스테이지 처음 봇 전체)', mr >= 60, mr + '%');
ok('3스테이지 합체 100% (튜토리얼)', S_[2].merge === 100, S_[2].merge + '%');
out.mergeRate = mr;

// 오늘의 버기 그림 30일
var t0 = Date.now(), dr = [], base = Date.UTC(2027, 0, 1);
for (var k = 0; k < DAYS; k++) {
  var dd = new Date(base + k * 86400000), date = dd.toISOString().slice(0, 10);
  var t1 = Date.now(), dl = S.daily(date), ms = Date.now() - t1;
  if (!dl) { dr.push({ date: date, ok: false }); continue; }
  var so = B.solve(dl, { budget: 20000 }), r1 = B.rate(dl, 'novice', DN, 5001), r2 = B.replay(dl, so.moves || []), r3 = B.replay(dl, so.moves || []);
  var dl2 = S.dailyPic(date, dl.pv).join('') === dl.pic.join('');
  dr.push({ date: date, ok: so.ok, novice: r1.fail, merge: r1.merge, variant: dl.v, calib: dl.calib, ms: ms, same: r2.hash === r3.hash && dl2, marbles: K.newGame(dl).total });
}
var nvs = dr.filter(function (x) { return x.ok; }).map(function (x) { return x.novice; });
var spread = nvs.length ? Math.max.apply(null, nvs) - Math.min.apply(null, nvs) : 999;
out.daily = { days: dr, spreadPp: spread, avgMs: Math.round(dr.reduce(function (a, x) { return a + (x.ms || 0); }, 0) / dr.length) };
console.log('오늘의 버기 그림 ' + DAYS + '일: 처음 봇 ' + nvs.join(' ') + ' (편차 ' + spread + 'pp) · 만들기 평균 ' + out.daily.avgMs + 'ms · ' + ((Date.now() - t0) / 1000).toFixed(0) + '초');
ok('오늘의 버기 그림 ' + DAYS + '일 전부 풀림', dr.every(function (x) { return x.ok; }), dr.filter(function (x) { return !x.ok; }).map(function (x) { return x.date; }).join(','));
ok('오늘의 버기 그림 ' + DAYS + '일 처음 봇 실패율 편차 ≤15pp', spread <= 15, spread + 'pp');
ok('오늘의 버기 그림 같은 날짜 = 같은 판 (결정론)', dr.every(function (x) { return x.same !== false; }));

if (JSONP) { fs.mkdirSync(path.dirname(path.resolve(JSONP)), { recursive: true }); fs.writeFileSync(path.resolve(JSONP), JSON.stringify(out, null, 1)); }
console.log(fails.length ? '실패 ' + fails.length + '개' : '봇 검사 모두 통과');
process.exit(fails.length ? 1 : 0);

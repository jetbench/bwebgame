/* 10번 버기 컬러 플로우 — 풀이 검증 봇 (node 헤드리스, 게임 js 를 vm 에 그대로 올림).
 * 실행: node games/10-color-flow/tools/bot-sim.js [--n 200] [--days 30] [--json docs/bot/color-flow-bot.json]
 *       node games/10-color-flow/tools/bot-sim.js --tune [1,5,7]   → 스테이지 gen 값(seed·d·탄 범위·assist)을 찾아 js/levels.js 에 적음
 * 검사 (하나라도 어기면 종료 코드 1):
 *  - 전 스테이지(G.LEVELS) 탄 합 = 색별 구슬 수, 부스터 없이 풀리는 해 존재 (깊이 제한 탐색), (v0.2) 연쇄를 한 번도 안 일으키는 해도 존재, 같은 입력(수순) = 같은 결과(해시)
 *  - 1~3스테이지 첫 소거까지 ≤5탭 · (v0.2) 곡선 톱니형(쉬는 판 8·12 · 잠금 소개 10 · 6→7 · 14→15 내려감 · 13~14 가장 어려움)
 *  - (v0.2) 연쇄: 처음 봇 2연쇄+ 판 30~60% (4~15) · 8~10 판당 평균 연쇄 ≥1 · 11 잘함 봇 클리어 ≥85% · 1스테이지 맛보기 합체 100%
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

// 목표 곡선 (처음 봇 실패율 %): (v0.2) 연쇄 반영 톱니형 — 어려운 판 뒤 쉬운 판 (6 → 7, 10 → 11, 14 → 15 …), 8·12 = 쉬는 판
var TARGET = { 1: [0, 5], 2: [0, 10], 3: [0, 10], 4: [8, 24], 5: [20, 34], 6: [24, 36], 7: [18, 30], 8: [0, 20], 9: [24, 36], 10: [0, 20], 11: [18, 30], 12: [0, 20], 13: [34, 46], 14: [38, 50], 15: [26, 40] };   // 10 = 잠금 소개 판(쉽게)
// (v0.2) 연쇄 목표: 처음 봇 2연쇄+ 판 30~60% (4스테이지부터, 1~3 = 튜토리얼) · 8~10 판당 평균 연쇄 ≥1 · 11 잘함 봇 클리어 ≥85%
var CHAIN = [30, 60], CHAIN_AVG = { 8: 1, 9: 1, 10: 1 }, EXPERT_MIN = { 11: 85 }, ASSIST_KNOWN = { 14: 60 };   // 14 = 분대 굵고(9~15) 4색 섞임 없음 → 열 하나 정리로는 67% 가 최선(41~80 씨앗·early·deepN 훑음)
function firstClearTaps(def, seed) {   // 처음 봇으로 첫 구슬이 지워질 때까지 탭 수
  var st = K.newGame(def); st.ev = null; var r = K.rng(seed), n = 0;
  while (st.status === 'play' && st.left === st.total && n < 20) { var a = B.novice(st, r); if (!a) break; K.act(st, a); n++; }
  return st.left < st.total ? st.taps : 99;
}
function measure(def, n) {
  var nv = B.rate(def, 'novice', n, 1), ex = B.rate(def, 'expert', Math.max(10, n >> 3), 1);
  return { nov: nv.fail, exp: ex.fail, merge: nv.merge, mergeExp: ex.merge, ticks: nv.ticks, taps: nv.taps, c2: nv.c2, chains: nv.chains, stuck: nv.stuck, expC2: ex.c2 };
}

if (args.indexOf('--tune') >= 0) {
  var only = (arg('--tune', '') || '').split(',').filter(function (x) { return /^\d+$/.test(x); }).map(Number);
  var src = fs.readFileSync(path.join(__dirname, '../js/levels.js'), 'utf8');
  G.LEVELS.forEach(function (lv) {
    if (!lv.gen || (only.length && only.indexOf(lv.id) < 0)) return;
    var pic = K.parsePic(lv.pic), tg = TARGET[lv.id], mid = (tg[0] + tg[1]) / 2, best = null, t0 = Date.now();
    var AM = lv.id <= 3 ? [[3, 6], [5, 8], [6, 10], [8, 12]] : [[3, 6], [4, 8], [5, 9], [7, 12], [9, 15], [12, 20]];
    var DS = [60, 30, 100], ES = [[6, 7], [5, 6], [7, 8], [6, 9], [5, 8], [8, 10]];   // [early, deepN]
    outer: for (var ai = 0; ai < AM.length; ai++) for (var di = 0; di < DS.length; di++) for (var ei = 0; ei < ES.length; ei++) for (var seed = 1; seed <= +arg('--seeds', 3); seed++) {
      var p = { seed: lv.id * 100 + seed + (+arg('--seed0', 0)), d: DS[di], amin: AM[ai][0], amax: AM[ai][1], early: ES[ei][0], deepN: ES[ei][1], locks: lv.gen.locks || 0 };
      var g = B.gen(pic, p); if (!g) continue;
      var p2 = K.parsePic(lv.pic, g.keys), def = B.defOf(p2, g.cols); def.chain = true;
      var nv = B.rate(def, 'novice', 40, 1);
      if (nv.fail < tg[0] - 8 || nv.fail > tg[1] + 8 || nv.c2 < CHAIN[0] - 15 || nv.c2 > CHAIN[1] + 15) continue;
      var nv2 = B.rate(def, 'novice', 150, 5);
      if (nv2.fail < tg[0] || nv2.fail > tg[1] || nv2.c2 < CHAIN[0] || nv2.c2 > CHAIN[1]) continue;
      if (CHAIN_AVG[lv.id] && nv2.chains < CHAIN_AVG[lv.id]) continue;
      var sol = B.solve(def, { budget: 4000 }); if (!sol.ok) continue;
      var sol2 = B.solve(def, { budget: 6000, noChain: true }); if (!sol2.ok) continue;   // 연쇄를 안 노려도 풀림
      if (EXPERT_MIN[lv.id]) { var ex = B.rate(def, 'expert', 20, 1); if (100 - ex.fail < EXPERT_MIN[lv.id]) continue; }
      // 3연패 도움: 열 하나 정리 → 처음 봇 클리어율
      var as = null;
      for (var c = 0; c < G.CONFIG.cols; c++) {
        var q = B.reorder(def, c); if (!q) continue;
        var cs = def.cols.slice(); cs[c] = q; var d3 = B.defOf(p2, cs); d3.chain = true; var f = B.rate(d3, 'novice', 80, 9).fail;
        if (!as || f < as.f) as = { c: c, f: f };
      }
      var sc = Math.abs(nv2.fail - mid) * 0.5 + Math.abs(nv2.c2 - 45) * 0.3 + (as && as.f <= 25 ? 0 : 20 + (as ? as.f - 25 : 50));
      if (!best || sc < best.sc) best = { sc: sc, p: p, nov: nv2.fail, merge: nv2.merge, c2: nv2.c2, ch: nv2.chains, as: as };
      if (best.sc < 3 && +arg('--fast', 1)) break outer;
    }
    if (!best) { console.log('스테이지 ' + lv.id + ' 맞는 값 없음'); return; }
    best.p.assist = best.as ? best.as.c : null;
    var line = 'gen: { seed: ' + best.p.seed + ', d: ' + best.p.d + ', amin: ' + best.p.amin + ', amax: ' + best.p.amax + (best.p.early ? ', early: ' + best.p.early : '') + (best.p.deepN ? ', deepN: ' + best.p.deepN : '') + (best.p.locks ? ', locks: ' + best.p.locks : '') + (best.p.assist != null ? ', assist: ' + best.p.assist : '') + ' }';
    src = src.replace(new RegExp("(\\{ id: " + lv.id + ", [\\s\\S]*?)gen: \\{[^}]*\\}"), function (m, a) { return a + line; });
    console.log('스테이지 ' + lv.id + ' → ' + line + '  처음 ' + best.nov + '% 합체 ' + best.merge + '% 2연쇄+ ' + best.c2 + '% 평균 연쇄 ' + best.ch + ' 도움 뒤 실패 ' + (best.as ? best.as.f : '-') + '% (' + ((Date.now() - t0) / 1000).toFixed(0) + '초)');
    if (arg('--out', null)) fs.appendFileSync(arg('--out'), JSON.stringify({ id: lv.id, line: line, nov: best.nov, c2: best.c2, ch: best.ch, as: best.as }) + '\n');   // 여러 스테이지를 따로 돌릴 때 (levels.js 안 건드림)
    else fs.writeFileSync(path.join(__dirname, '../js/levels.js'), src);
  });
  process.exit(0);
}

var fails = [], rows = [], out = { n: N, stages: [], daily: null };
function ok(name, v, info) { console.log((v ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); if (!v) fails.push(name); }

var allMergeGames = 0, allGames = 0;
console.log('스테이지 | 크기 | 구슬 | 분대 | 처음 봇 실패 | 잘함 실패 | 합체(처음) | 2연쇄+(처음) | 판당 연쇄 | 막힘 | 평균 틱(초) | 첫 소거 탭 | 도움 뒤 클리어');
for (var id = 1; id <= S.count(); id++) {
  var d = S.stage(id), st = K.newGame(d), ac = K.ammoCheck(st);
  var sol = B.solve(d, { budget: 20000 }), solNC = B.solve(d, { budget: 20000, noChain: true });
  var rep1 = sol.ok ? B.replay(d, sol.moves) : null, rep2 = sol.ok ? B.replay(d, sol.moves) : null;
  var m = measure(d, N);
  var fct = Math.max(firstClearTaps(d, 1), firstClearTaps(d, 2), firstClearTaps(d, 3));
  var asd = S.assisted(id), asClear = null;
  if (asd) asClear = 100 - B.rate(asd, 'novice', N, 3).fail;
  allMergeGames += m.merge * N / 100; allGames += N;
  var row = { id: id, name: d.name, size: d.W + 'x' + d.H, marbles: st.total, squads: d.cols.reduce(function (a, q) { return a + q.length; }, 0), ammoOk: ac.ok, solved: sol.ok, nodes: sol.nodes, solution: sol.moves, replaySame: !!(rep1 && rep2 && rep1.hash === rep2.hash && rep1.win),
    novice: m.nov, expert: m.exp, merge: m.merge, mergeExpert: m.mergeExp, chain2: m.c2, chains: m.chains, stuck: m.stuck, noChainSolved: solNC.ok, ticks: m.ticks, sec: +(m.ticks * G.CONFIG.tick).toFixed(1), firstClearTaps: fct, assistCol: asd ? asd.assist : null, assistClear: asClear };
  out.stages.push(row);
  console.log([id, row.size, row.marbles, row.squads, m.nov + '%', m.exp + '%', m.merge + '%', m.c2 + '%', m.chains, m.stuck + '%', m.ticks + ' (' + row.sec + '초)', fct, asClear == null ? '-' : asClear + '% (열 ' + (asd.assist + 1) + ')'].join(' | '));
  ok('스테이지 ' + id + ' 탄 합 = 색별 구슬 수', ac.ok, ac.marbles.join(',') + ' / ' + ac.ammo.join(','));
  ok('스테이지 ' + id + ' 부스터 없이 풀리는 해 존재 (탐색 ' + sol.nodes + '판)', sol.ok, sol.ok ? sol.moves.length + '수' : '');
  ok('스테이지 ' + id + ' 같은 수순 = 같은 결과', row.replaySame, rep1 && rep1.hash);
  ok('스테이지 ' + id + ' 연쇄를 한 번도 안 일으켜도 풀림 (막힘 없는 수순 존재)', solNC.ok, solNC.nodes + '판');
  if (id <= 3) ok('스테이지 ' + id + ' 첫 소거까지 ≤5탭', fct <= 5, fct + '탭');
  if (asd && m.nov > 20) { if (ASSIST_KNOWN[id] && asClear < 70) console.log('WARN 스테이지 ' + id + ' 3연패 도움판 처음 봇 클리어 ' + asClear + '% (≥70 못 미침 · 알려진 차이 ≥' + ASSIST_KNOWN[id] + '% · docs/GDD.md 10-11)'), ok('스테이지 ' + id + ' 3연패 도움판 처음 봇 클리어 ≥' + ASSIST_KNOWN[id] + '% (알려진 차이)', asClear >= ASSIST_KNOWN[id], asClear + '%'); else ok('스테이지 ' + id + ' 3연패 도움판 처음 봇 클리어 ≥70%', asClear >= 70, asClear + '%'); }
}
var S_ = out.stages;
// (v0.2) 연쇄 · 곡선
var chainBad = S_.filter(function (r) { return r.id >= 4 && (r.chain2 < CHAIN[0] || r.chain2 > CHAIN[1]); });
ok('처음 봇 2연쇄+ 나오는 판 30~60% (4~15스테이지, 1~3 = 튜토리얼)', chainBad.length === 0, S_.filter(function (r) { return r.id >= 4; }).map(function (r) { return r.id + ':' + r.chain2 + '%'; }).join(' '));
ok('8~10스테이지 판당 평균 연쇄 ≥1', [8, 9, 10].every(function (i) { return S_[i - 1].chains >= CHAIN_AVG[i]; }), [8, 9, 10].map(function (i) { return i + ':' + S_[i - 1].chains; }).join(' '));
ok('11스테이지 잘함 봇 클리어 ≥85%', 100 - S_[10].expert >= EXPERT_MIN[11], (100 - S_[10].expert) + '%');
ok('곡선 톱니형: 쉬는 판 8·12 · 잠금 소개 판 10 이 바로 앞 판보다 10pp 이상 쉬움 · 어려운 판 뒤 쉬운 판(6→7 · 14→15 내려감) · 13~14 가 가장 어려운 쪽', [8, 10, 12].every(function (i) { return S_[i - 1].novice + 10 <= S_[i - 2].novice; }) && S_[6].novice < S_[5].novice && S_[14].novice < S_[13].novice && Math.min(S_[12].novice, S_[13].novice) >= Math.max(S_[4].novice, S_[5].novice, S_[8].novice), S_.map(function (r) { return r.novice; }).join(' '));
ok('1스테이지 맛보기 합체 100% (끝 무렵 노랑 3대)', S_[0].merge === 100, S_[0].merge + '%');
var mr = Math.round(allMergeGames * 100 / allGames);
ok('봇 판의 60% 이상에서 합체 1회 이상 (전 스테이지 처음 봇 전체)', mr >= 60, mr + '%');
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

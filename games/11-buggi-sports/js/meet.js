/* 11번 대회 흐름 (DOM 없음): 높이뛰기 → 달리기 → 컬링 → 시상대. 종목별 동·은·금, 종합 점수(금3·은2·동1), 라이벌 4명 기록, 응원 릴레이.
 * 종목 인터페이스: G.EV[id] = {id, init(seed,opt), step(st,dt,input), draw(g,st,R,S), result(st)→{score,unit,better}, bot(st,skill,rnd)} */
(function (root) {
  'use strict';
  var G = root.G, CF = G.CONFIG, U = G.U;
  function better(id, a, b) { return G.EV[id].better === 'high' ? a > b : a < b; }
  function reach(id, v, t) { return v != null && v !== 0 && (G.EV[id].better === 'high' ? v >= t : v <= t); }
  /** 메달: 'gold' | 'silver' | 'bronze' | null */
  function medal(id, v) {
    var M = G.EV[id].medals;
    if (id === 'cu' ? v >= M.gold : reach(id, v, M.gold)) return 'gold';
    if (id === 'cu' ? v >= M.silver : reach(id, v, M.silver)) return 'silver';
    if (id === 'cu' ? v >= M.bronze : reach(id, v, M.bronze)) return 'bronze';
    return null;
  }
  /** 다음 메달까지 남은 차이 {next, d, text} (금이면 next=null) */
  function gap(id, v) {
    var E = G.EV[id], M = E.medals, m = medal(id, v), nx = m === 'gold' ? null : m === 'silver' ? 'gold' : m === 'bronze' ? 'silver' : 'bronze';
    if (!nx) return { next: null, d: 0, text: '' };
    var t = M[nx], d = E.better === 'high' ? t - (v || 0) : (v || CF.sp.maxSec) - t;
    var nm = { gold: '금메달', silver: '은메달', bronze: '동메달' }[nx];
    return { next: nx, d: d, text: nm + '까지 ' + E.gapText(d) };
  }
  /** 종목 하나를 봇으로 끝까지 (라이벌 기록 · 봇 시험) */
  function simulate(id, seed, sk, opt, maxSec) {
    var E = G.EV[id], st = E.init(seed, opt || {}), r = U.rng((seed * 31 + 7) >>> 0), n = 0, lim = (maxSec || 240) * 120;
    while (!st.done && n < lim) { E.step(st, CF.dt, E.bot(st, sk, r)); st.events.length = 0; n++; }
    return { res: E.result(st), st: st, steps: n };
  }
  function modsFor(mod, id) { return (mod && mod[id]) || {}; }
  /** 라이벌 4명 그날 기록 (대회 시드로 고정) */
  function rivals(seed, mod) {
    return CF.rivals.map(function (rv, i) {
      var rec = {};
      CF.order.forEach(function (id, k) {
        var E = G.EV[id], s = U.clamp(rv.skill + (U.rng(seed + i * 101 + k)() - 0.5) * 0.3, 0, 1);
        rec[id] = simulate(id, (seed + i * 977 + k * 131) >>> 0, E.skill(s), { mods: modsFor(mod, id), mode: 'tap' }).res.score;
      });
      return { id: rv.id, name: rv.name, look: rv.look, rec: rec };
    });
  }
  function relayFor(meet, id) {
    var i = CF.order.indexOf(id); if (i <= 0 || !meet) return 0;
    var prev = CF.order[i - 1], r = meet.res[prev]; if (!r) return 0;
    var m = medal(prev, r.score), tb = CF.relay[id];
    return m && tb ? tb[m] : 0;
  }
  /** 대회 만들기. o: {date, official, seed, mod, practice(종목 id 하나만 연습)} */
  function create(o) {
    var seed = (o.seed >>> 0) || 1;
    return { v: 1, date: o.date, official: !!o.official, seed: seed, mod: o.mod || null, practice: o.practice || null, idx: 0,
      order: o.practice ? [o.practice] : CF.order.slice(), res: {}, first: {}, tries: {}, rivals: o.practice ? [] : rivals(seed, o.mod), startedAt: o.at || 0 };
  }
  /** 종목 시작 옵션 */
  function optsFor(meet, id, extra) {
    extra = extra || {};
    var o = { mods: meet.practice ? {} : modsFor(meet.mod, id), relay: meet.practice ? 0 : relayFor(meet, id), mode: extra.mode, ghost: extra.ghost };
    return o;
  }
  /** 종목 기록 넣기 (대회 안 best, 첫 시도 = 공식) */
  function record(meet, id, res) {
    meet.tries[id] = (meet.tries[id] || 0) + 1;
    if (!meet.first[id]) meet.first[id] = { score: res.score };
    var cur = meet.res[id];
    if (!cur || better(id, res.score, cur.score)) meet.res[id] = { score: res.score };
    return meet.res[id];
  }
  /** 종합 순위: 나 + 라이벌 4명. 점수 = 금3·은2·동1, 같으면 종목 순위 합이 작은 쪽 */
  function standings(meet) {
    var rows = [{ id: 'me', name: '버기', look: 'green', rec: {} }];
    CF.order.forEach(function (id) { rows[0].rec[id] = meet.res[id] ? meet.res[id].score : null; });
    meet.rivals.forEach(function (r) { rows.push({ id: r.id, name: r.name, look: r.look, rec: r.rec }); });
    rows.forEach(function (r) {
      r.pts = 0; r.medals = {};
      CF.order.forEach(function (id) { var m = r.rec[id] == null ? null : medal(id, r.rec[id]); r.medals[id] = m; if (m) r.pts += CF.medalPts[m]; });
    });
    CF.order.forEach(function (id) {
      var sorted = rows.slice().sort(function (a, b) { var x = a.rec[id], y = b.rec[id]; if (x == null) return 1; if (y == null) return -1; return better(id, x, y) ? -1 : better(id, y, x) ? 1 : 0; });
      sorted.forEach(function (r, k) { r.rank = (r.rank || 0) + k + 1; r['rk_' + id] = k + 1; });
    });
    rows.sort(function (a, b) { return b.pts - a.pts || a.rank - b.rank || (a.id === 'me' ? -1 : 1); });
    rows.forEach(function (r, k) { r.place = k + 1; });
    return rows;
  }
  /** 종목 순위 (결과 화면 작은 표) */
  function eventRank(meet, id, score) {
    var arr = meet.rivals.map(function (r) { return r.rec[id]; }), n = 1;
    arr.forEach(function (v) { if (v != null && better(id, v, score)) n++; });
    return n;
  }
  G.MEET = { create: create, optsFor: optsFor, record: record, standings: standings, medal: medal, gap: gap, better: better, simulate: simulate, rivals: rivals, relayFor: relayFor, eventRank: eventRank, modsFor: modsFor };
})(typeof window !== 'undefined' ? window : globalThis);

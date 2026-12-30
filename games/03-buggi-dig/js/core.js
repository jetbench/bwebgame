/* 버기 땅굴 탐험대 — 순수 규칙 (DOM 없음, 시드 난수, 상태 = JSON 하나). 게임과 node 봇(tools/bot-sim.js)이 같이 쓴다.
 *
 * 칸: 0 빈칸(판 굴) · 1 흙(1번) · 2 단단한 칸(곡괭이 Lv에 따라 1~2번) · 3 바위(3번, 곡괭이 Lv3 2번, 받침을 잃으면 떨어짐)
 * 지상(0줄)으로 드나드는 구멍은 캠프 칸(startX) 하나. 한 행동 = 한 턴 = 산소 1 (위로 오르면 climbCost). 파는 칸은 마지막 한 번에 비고 버기가 들어간다.
 * 무너짐 (턴 끝에 아래 줄부터 위로):
 *   rs 1 (금 = 예고): 이전 턴 끝에 아래가 빈 바위. 이번 턴 끝에 한 칸 떨어진다 (그 사이 플레이어는 한 번 움직일 수 있다).
 *   rs 2 (떨어지는 중): 아래가 비면 한 칸씩 계속. 막히면 멈춤(rs 0).
 *   떨어질 칸에 버기가 있으면 맞음: 헬멧 막기 → 없으면 하트 -1, 바위는 부서진다.
 *   그다음 아래가 빈 멈춘 바위는 rs 1(금)이 된다. → 예고 없이 떨어지는 바위는 없다 (stats.unwarned 로 확인).
 */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  var COLS = C.cols, ROWS = C.rows + 1;   // 0줄 = 지상
  var E = 0, S = 1, H = 2, R = 3;
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  function mulberry(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function zoneOf(y) { return y <= 0 ? -1 : Math.min(C.zones.length - 1, Math.floor((y - 1) / C.zoneRows)); }
  function idx(x, y) { return y * COLS + x; }

  /** 보석 코드: 1~5 = 보통 색(c+1), 100+k = 희귀 k(도감 번호) */
  function gemColor(g) { return g >= 100 ? C.rares[g - 100].c : g - 1; }
  function gemValue(g, y) {
    var z = Math.max(0, zoneOf(y)), v = C.zones[z].value;
    return g >= 100 ? v * C.rareMult : v;
  }

  function generate(seed) {
    var rnd = mulberry(seed * 7919 + 17);
    var t = new Array(COLS * ROWS), gem = new Array(COLS * ROWS);
    for (var i = 0; i < t.length; i++) { t[i] = i < COLS ? E : S; gem[i] = 0; }
    for (var y = 4; y < ROWS; y++) {
      var z = C.zones[zoneOf(y)];
      for (var x = 0; x < COLS; x++) {
        var r = rnd();
        t[idx(x, y)] = r < z.rock ? R : r < z.rock + z.hard ? H : S;
      }
      // 바위 띠 (케이크 사이 단단한 층처럼 2~4칸)
      if (y >= 5 && rnd() < z.ledge) {
        var len = 2 + Math.floor(rnd() * 3), x0 = Math.floor(rnd() * (COLS - len + 1));
        for (var k = 0; k < len; k++) t[idx(x0 + k, y)] = R;
      }
    }
    // 보석
    for (var j = COLS * 4; j < t.length; j++) {
      var yy = (j / COLS) | 0, zz = zoneOf(yy), zd = C.zones[zz];
      if (t[j] === R || rnd() >= zd.gem) continue;
      if (rnd() < zd.rare) {
        var pool = [];
        for (var q = 0; q < C.rares.length; q++) if (C.rares[q].zone === zz) pool.push(q);
        gem[j] = 100 + pool[Math.floor(rnd() * pool.length)];
      } else gem[j] = 1 + Math.floor(rnd() * 5);
    }
    // 첫 30초: 얕은 층에 같은 색 3개 (가운데 아래로 파면 바로 세트). 옆 보석 위에 바위 하나 = 첫 무너짐 예고 연습
    var side = rnd() < 0.5 ? 2 : 4, col = 1 + Math.floor(rnd() * 5);   // 색은 매판 다르게
    if (col === 4) col = 1;
    gem[idx(3, 1)] = col; gem[idx(3, 3)] = col; gem[idx(side, 4)] = col;
    gem[idx(3, 2)] = 0; gem[idx(3, 4)] = 0;
    t[idx(3, 4)] = S; t[idx(side, 4)] = S; t[idx(side, 3)] = R; gem[idx(side, 3)] = 0;
    t[idx(3, 5)] = S;
    var other = 1 + (col % 5);
    gem[idx(6 - side, 2)] = other; gem[idx(6 - side, 5)] = other;
    return { t: t, gem: gem };
  }

  function newRun(seed, upg) {
    upg = upg || { o2: 0, pick: 0, helm: 0 };
    var m = generate(seed >>> 0);
    var o2 = C.o2Base + C.upgrades.o2.add[upg.o2 | 0];
    var hearts = C.hearts + C.upgrades.helm.heart[upg.helm | 0];
    var n = COLS * ROWS, zeros = [];
    for (var i = 0; i < n; i++) zeros.push(0);
    return {
      v: 1, seed: seed >>> 0, cols: COLS, rows: ROWS,
      t: m.t, gem: m.gem, dmg: zeros.slice(), rs: zeros.slice(), rw: zeros.slice(),
      px: C.startX, py: 0, o2: o2, o2max: o2, hearts: hearts, heartsMax: hearts,
      shields: C.upgrades.helm.shield[upg.helm | 0],
      upg: { o2: upg.o2 | 0, pick: upg.pick | 0, helm: upg.helm | 0 },
      turn: 0, phase: 'camp', cause: '', bag: [], cnt: [0, 0, 0, 0, 0], sets: 0, maxDepth: 0,
      stats: { digs: 0, hits: 0, blocked: 0, unwarned: 0, warns: 0, falls: 0 }
    };
  }

  function hitsFor(run, type, y) {
    if (type === E) return 0;
    if (type === S) return 1;
    if (type === H) return zoneOf(y) < C.pickZones[run.upg.pick] ? 1 : C.hardHits;
    return run.upg.pick >= 3 ? C.rockHits - 1 : C.rockHits;
  }
  function mult(run) { return 1 + C.setStep * run.sets; }
  function bagTotal(run) { var s = 0; for (var i = 0; i < run.bag.length; i++) s += run.bag[i].v; return s; }

  /** 바위 정리 (턴 끝). ev 에 낙하·예고·맞음 기록 */
  function resolve(run, ev) {
    var t = run.t, rs = run.rs, pi = idx(run.px, run.py);
    for (var y = ROWS - 2; y >= 1; y--) {
      for (var x = 0; x < COLS; x++) {
        var i = idx(x, y);
        if (t[i] !== R || rs[i] === 0) continue;
        var b = i + COLS;
        if (t[b] !== E) { if (rs[i] === 2) ev.lands.push(i); rs[i] = 0; continue; }
        if (rs[i] === 1 && run.rw[i] >= run.turn) run.stats.unwarned++;   // 일어나면 안 됨 (안전 확인용)
        if (b === pi) {
          t[i] = E; rs[i] = 0; run.dmg[i] = 0;
          ev.hit = { x: x, y: y + 1, from: i };
          run.stats.hits++;
          if (run.shields > 0) { run.shields--; ev.blocked = true; run.stats.blocked++; }
          else run.hearts--;
        } else {
          t[b] = R; rs[b] = 2; run.dmg[b] = 0; t[i] = E; rs[i] = 0; run.dmg[i] = 0;
          ev.falls.push([i, b]); run.stats.falls++;
          if (b + COLS >= COLS * ROWS || t[b + COLS] !== E) { rs[b] = 0; ev.lands.push(b); }   // 바로 닿으면 그 자리에서 멈춤
        }
      }
    }
    for (var j = COLS; j < COLS * (ROWS - 1); j++) {
      if (t[j] === R && rs[j] === 0 && t[j + COLS] === E) { rs[j] = 1; run.rw[j] = run.turn; ev.warns.push(j); run.stats.warns++; }
    }
  }

  function collect(run, i, ev) {
    var g = run.gem[i];
    if (!g) return;
    run.gem[i] = 0;
    var y = (i / COLS) | 0, c = gemColor(g), v = gemValue(g, y);
    run.bag.push({ g: g, c: c, v: v, z: Math.max(0, zoneOf(y)) });   // z = 구간 (공유 격자용, 칸 위치는 남기지 않음)
    run.cnt[c]++;
    ev.gem = { g: g, c: c, v: v, i: i };
    if (run.cnt[c] % 3 === 0) { run.sets++; ev.set = { c: c, sets: run.sets, mult: mult(run) }; }
  }

  function settle(run, ev) {
    run.phase = 'done';
    var total = bagTotal(run), m = mult(run);
    var rares = [];
    run.bag.forEach(function (b) { if (b.g >= 100 && rares.indexOf(b.g - 100) < 0) rares.push(b.g - 100); });
    run.result = { total: total, mult: m, coins: Math.round(total * m), gems: run.bag.length, sets: run.sets, depth: run.maxDepth, rares: rares, turns: run.turn };
    ev.settle = run.result;
  }
  function fail(run, cause, ev) {
    run.phase = 'fail'; run.cause = cause;
    run.result = { total: 0, mult: mult(run), coins: 0, lost: bagTotal(run), lostMult: mult(run), gems: run.bag.length, depth: run.maxDepth, turns: run.turn };
    ev.fail = cause;
  }

  /** 한 행동. dir = 'up'|'down'|'left'|'right'. 못 하는 행동이면 null (턴 안 지남) */
  function act(run, dir) {
    if (run.phase !== 'camp' && run.phase !== 'dig') return null;
    var d = DIRS[dir]; if (!d) return null;
    var nx = run.px + d[0], ny = run.py + d[1];
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return null;
    var ev = { dir: dir, falls: [], lands: [], warns: [], from: [run.px, run.py] };
    if (run.phase === 'camp') {
      if (d[1] !== 1) return null;   // 캠프에서는 아래로만 (구멍은 하나)
      run.phase = 'dig';
    } else if (ny === 0 && (d[1] === 0 || nx !== C.startX)) return null;   // 지상으로 나가는 구멍은 캠프 하나
    var i = idx(nx, ny), type = run.t[i];
    var cost = d[1] < 0 ? C.climbCost : 1;
    if (type !== E) {
      var need = hitsFor(run, type, ny);
      run.dmg[i]++;
      if (run.dmg[i] < need) {
        ev.k = 'hit'; ev.cell = i; ev.type = type; ev.left = need - run.dmg[i];
        run.o2 -= 1;
      } else {
        ev.k = 'dig'; ev.cell = i; ev.type = type;
        run.t[i] = E; run.dmg[i] = 0; run.rs[i] = 0;
        run.stats.digs++;
        run.px = nx; run.py = ny; run.o2 -= cost;
        collect(run, i, ev);
      }
    } else {
      ev.k = 'move'; run.px = nx; run.py = ny; run.o2 -= cost;
    }
    ev.to = [run.px, run.py];
    if (run.py > run.maxDepth) run.maxDepth = run.py;
    run.turn++;
    if (run.py === 0) { settle(run, ev); return ev; }
    resolve(run, ev);
    if (run.hearts <= 0) fail(run, 'heart', ev);
    else if (run.o2 <= 0) fail(run, 'o2', ev);
    return ev;
  }

  /** 포기 (일시정지 메뉴): 실패와 같이 보석을 모두 잃는다 */
  function giveUp(run) {
    if (run.phase !== 'dig' && run.phase !== 'camp') return null;
    var ev = {}; fail(run, 'giveup', ev); return ev;
  }

  /** 바위가 곧 떨어질 칸 (예고·낙하 중 바위 바로 아래 빈칸). 화면 빨간 표시와 봇이 같이 쓴다 */
  function danger(run, i) {
    if (i < COLS * 2 || run.t[i] !== E) return false;
    var a = i - COLS;
    return run.t[a] === R && run.rs[a] > 0;
  }

  /** 각 칸에서 지상까지 드는 최소 산소 (거꾸로 다익스트라, 산소 비용이 작은 정수라 버킷 큐).
   *  opt.avoid: 위험 칸 들어가는 비용 + avoid */
  function homeCost(run, opt) {
    var n = COLS * ROWS, dist = new Array(n), INF = 1e9;
    for (var i = 0; i < n; i++) dist[i] = INF;
    var buckets = [[]], avoid = opt && opt.avoid || 0;
    dist[C.startX] = 0; buckets[0].push(C.startX);   // 캠프 구멍
    var pi = idx(run.px, run.py);
    for (var cst = 0; cst < buckets.length; cst++) {
      var bk = buckets[cst]; if (!bk) continue;
      for (var q = 0; q < bk.length; q++) {
        var j = bk[q]; if (dist[j] !== cst) continue;
        var jx = j % COLS, jy = (j / COLS) | 0;
        // j 로 들어가는 이웃 i: i = j 의 아래/위/좌/우
        var type = j === pi ? E : run.t[j];
        var extra = type === E ? 0 : hitsFor(run, type, jy) - 1;
        if (avoid && danger(run, j)) extra += avoid;
        for (var k = 0; k < 4; k++) {
          var ix = jx + (k === 0 ? 0 : k === 1 ? 0 : k === 2 ? -1 : 1), iy = jy + (k === 0 ? 1 : k === 1 ? -1 : 0);
          if (ix < 0 || ix >= COLS || iy < 1 || iy >= ROWS) continue;
          if (jy === 0 && iy !== 1) continue;
          var mv = iy > jy ? C.climbCost : 1;   // i 에서 위로 j
          var nd = cst + extra + mv, ii = idx(ix, iy);
          if (nd < dist[ii]) { dist[ii] = nd; (buckets[nd] = buckets[nd] || []).push(ii); }
        }
      }
    }
    return dist;
  }
  function need(run) {
    if (run.py === 0) return 0;
    return homeCost(run)[idx(run.px, run.py)];
  }

  /** 저장된 판 확인 (깨졌으면 null) */
  function validate(o) {
    if (!o || o.v !== 1 || o.cols !== COLS || o.rows !== ROWS) return null;
    var n = COLS * ROWS;
    if (!Array.isArray(o.t) || o.t.length !== n || !Array.isArray(o.gem) || o.gem.length !== n) return null;
    if (!Array.isArray(o.dmg) || !Array.isArray(o.rs) || !Array.isArray(o.rw) || !Array.isArray(o.bag) || !Array.isArray(o.cnt)) return null;
    if (o.phase !== 'dig' && o.phase !== 'camp') return null;
    if (!(o.px >= 0 && o.px < COLS && o.py >= 0 && o.py < ROWS && o.o2 > 0 && o.hearts > 0)) return null;
    if (!o.upg || !o.stats) return null;
    return o;
  }

  G.core = {
    E: E, S: S, H: H, R: R, COLS: COLS, ROWS: ROWS, DIRS: DIRS,
    newRun: newRun, act: act, giveUp: giveUp, need: need, homeCost: homeCost, danger: danger, hitsFor: hitsFor,
    mult: mult, bagTotal: bagTotal, zoneOf: zoneOf, idx: idx, gemColor: gemColor, gemValue: gemValue, validate: validate, mulberry: mulberry
  };
})(typeof window !== 'undefined' ? window : globalThis);

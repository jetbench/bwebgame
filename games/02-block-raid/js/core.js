/* 게임 규칙 (DOM 없음 → Node 봇 테스트에서도 그대로 돈다).
 * 판 상태(run)는 순수 JSON 이라 localStorage 에 통째로 저장·복원한다. 난수도 run.s 에 들어 있다. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  var N = C.size;

  var EMPTY = 0, FIRE = 1, SHIELD = 2, LEAF = 3, JUNK = 4;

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

  // 부적 6종 (노란 버카가 층마다 3개 보여 준다). 수치는 config.js charm (v0.3.1 회의 #13 균형), 설명도 그 값으로.
  // pair = 짝인 줄 색 (부적 카드의 작은 색 점): fire 빨강, shield 파랑, leaf 초록, junk 회색, any 모든 색
  var CH = C.charm;
  function pctUp(m) { return '+' + Math.round((m - 1) * 100) + '%'; }
  var CHARMS = {
    fire: { name: '불꽃 부적', desc: '빨강 공격 ' + pctUp(CH.fireMult), icon: 'fire', pair: 'fire' },
    wall: { name: '두 겹 방패', desc: CH.wallLines + '줄 이상 동시에 지우면 방패 +' + CH.wallShield, icon: 'shield', pair: 'any' },
    sprout: { name: '새싹 부적', desc: '콤보 ' + CH.sproutCombo + '부터 지울 때마다 HP +' + CH.sproutHeal, icon: 'leaf', pair: 'any' },
    broom: { name: '먼지털이', desc: '회색 방해 블록 1칸 지우면 공격 +' + CH.broomPer, icon: 'broom', pair: 'junk' },
    lantern: { name: '등불 부적', desc: '콤보 배수 ' + CH.lanternStep + '배 빠르게', icon: 'lantern', pair: 'any' },
    thorn: { name: '가시 방패', desc: '방패 ' + pctUp(CH.thornShield) + ', 막으면 ' + CH.thornMult + '배 되갚기', icon: 'thorn', pair: 'shield' }
  };
  var CHARM_IDS = Object.keys(CHARMS);

  // 몬스터 (모두 오리지널: 밤의 종이공예 괴물). 행동 패턴을 순서대로 돈다. t = 몇 턴 뒤.
  // v0.3 (회의 #12): 종이용 HP 320 → 310, 큰 공격 22 → 20 (봇 표 docs/block-raid-bot-report.md). 1층 박쥐는 그대로.
  // v0.3.1 (회의 #13): 부적 버프로 전체가 쉬워진 만큼 종이용 공격 14 → 15, 막기 12 → 20, 큰 공격 20 → 22 (HP 그대로).
  var MONSTERS = [
    { id: 'bat', name: '펄럭 종이박쥐', hp: 28, tracks: [[{ k: 'atk', t: 3, v: 5 }, { k: 'atk', t: 3, v: 6 }]] },
    { id: 'ink', name: '얼룩 잉크방울', hp: 50, tracks: [[{ k: 'atk', t: 3, v: 7 }, { k: 'junk', t: 2, v: 3 }, { k: 'atk', t: 2, v: 6 }]] },
    { id: 'crab', name: '싹둑 가위게', hp: 85, tracks: [[{ k: 'atk', t: 3, v: 10 }, { k: 'guard', t: 2, v: 10 }, { k: 'atk', t: 2, v: 8 }, { k: 'junk', t: 2, v: 3 }]] },
    { id: 'knight', name: '압정 기사', hp: 135, mid: true, tracks: [[{ k: 'junk', t: 2, v: 4 }, { k: 'atk', t: 3, v: 14 }, { k: 'guard', t: 2, v: 14 }, { k: 'atk', t: 2, v: 11 }]] },
    { id: 'dragon', name: '구김 종이용', hp: 310, boss: true, tracks: [[{ k: 'atk', t: 3, v: 15 }, { k: 'guard', t: 2, v: 20 }, { k: 'atk', t: 3, v: 22 }], [{ k: 'junk', t: 2, v: 4 }, { k: 'junk', t: 3, v: 5 }]] }
  ];

  // ───── 난수 (mulberry32, 상태를 run.s 에 저장) ─────
  function rnd(run) {
    var t = (run.s = (run.s + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rint(run, n) { return Math.floor(rnd(run) * n); }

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
  function fullLines(b) {
    var rows = [], cols = [];
    for (var y = 0; y < N; y++) { var f = true; for (var x = 0; x < N; x++) if (!b[y * N + x]) { f = false; break; } if (f) rows.push(y); }
    for (var x2 = 0; x2 < N; x2++) { var g = true; for (var y2 = 0; y2 < N; y2++) if (!b[y2 * N + x2]) { g = false; break; } if (g) cols.push(x2); }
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

  /** 새 조각 3개. 구제 규칙: 하나도 못 놓으면 놓을 수 있는 조각으로 1개를 바꾼다 (큰 것부터) */
  function newTray(run) {
    run.tray = [0, 1, 2].map(function () { return { s: pickShape(run), c: pickColor(run) }; });
    var ok = run.tray.some(function (p) { return anyFit(run.board, p.s); });
    if (!ok) {
      var order = SHAPES.map(function (s, i) { return i; }).sort(function (a, b) { return SHAPES[b].c.length - SHAPES[a].c.length; });
      for (var k = 0; k < order.length; k++) if (anyFit(run.board, order[k])) { run.tray[rint(run, 3)].s = order[k]; run.rescued = (run.rescued || 0) + 1; return true; }
    }
    return false;
  }

  function makeMonster(floor) {
    var m = MONSTERS[floor - 1];
    return {
      id: m.id, hp: m.hp, maxHp: m.hp, block: 0,
      tracks: m.tracks.map(function (p, ti) { return { i: 0, t: p[0].t }; })
    };
  }
  function monsterDef(run) { return MONSTERS[run.floor - 1]; }
  function intentOf(run, ti) {
    var tr = run.monster.tracks[ti], p = monsterDef(run).tracks[ti];
    var it = p[tr.i % p.length];
    return { k: it.k, v: it.v, t: tr.t };
  }

  function setupFloor(run) {
    run.board = [];
    for (var i = 0; i < N * N; i++) run.board.push(EMPTY);
    // 시작 무늬: 맨 아래 줄을 2칸만 비우고 채워 둔다 → 첫 조각으로 바로 한 줄 (10초 안 첫 타격)
    var gap = run.floor === 1 ? 3 : rint(run, 7);
    for (var x = 0; x < N; x++) if (x !== gap && x !== gap + 1) run.board[(N - 1) * N + x] = [FIRE, SHIELD, LEAF][(x + run.floor) % 3];
    // 층이 오를수록 방해 블록 몇 개
    for (var j = 0; j < run.floor - 2; j++) {
      var c = rint(run, N * (N - 2));
      if (!run.board[c]) run.board[c] = JUNK;
    }
    run.monster = makeMonster(run.floor);
    run.combo = 0; run.miss = 0; run.rescueLeft = 1; run.fitLeft = C.fitPerFloor;
    newTray(run);
    if (run.floor === 1) run.tray[0] = { s: DOM_H, c: FIRE };  // 첫 조각은 빈자리에 꼭 맞는 2칸 빨강
    else if (!run.tray.some(function (p) { return p.s === DOM_H || p.s === MONO; })) run.tray[rint(run, 3)].s = DOM_H;
  }

  function newRun(opts) {
    opts = opts || {};
    var hp = C.baseHp + (opts.hpLevel || 0) * C.hpPerUpgrade;
    var run = {
      v: 1, s: (opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9)) | 0,
      floor: 1, hp: hp, maxHp: hp, shield: 0,
      charms: [], slots: C.baseSlots + (opts.slotLevel || 0),
      skill: 0, phase: 'play', reward: null, cause: '', time: 0,
      stats: { dmg: 0, clears: 0, turns: 0, maxCombo: 0, stars: 0, crisis: 0 }
    };
    setupFloor(run);
    return run;
  }

  function has(run, id) { return run.charms.indexOf(id) >= 0; }

  function hitPlayer(run, v, ev) {
    var blocked = Math.min(run.shield, v);
    run.shield -= blocked;
    var dmg = v - blocked;
    run.hp = Math.max(0, run.hp - dmg);
    ev.playerHit = (ev.playerHit || 0) + dmg;
    ev.blocked = (ev.blocked || 0) + blocked;
    if (blocked > 0 && has(run, 'thorn')) { var rf = Math.round(blocked * CH.thornMult); ev.reflect = (ev.reflect || 0) + rf; damageMonster(run, rf, ev); }
    if (run.hp > 0 && run.hp <= run.maxHp * 0.35) run.stats.crisis++;
  }

  function damageMonster(run, v, ev) {
    var m = run.monster;
    var b = Math.min(m.block, v);
    m.block -= b;
    m.hp = Math.max(0, m.hp - (v - b));
    ev.monsterBlocked = (ev.monsterBlocked || 0) + b;
    run.stats.dmg += v - b;
  }

  function dropJunk(run, n, ev) {
    var empties = [];
    for (var i = 0; i < N * N; i++) if (!run.board[i]) empties.push(i);
    // 판을 꽉 막지 않도록: 빈칸의 1/3 이하만
    n = Math.min(n, Math.floor(empties.length / 3));
    ev.junk = ev.junk || [];
    for (var k = 0; k < n; k++) {
      var j = rint(run, empties.length);
      var c = empties.splice(j, 1)[0];
      run.board[c] = JUNK;
      ev.junk.push(c);
    }
  }

  function monsterTurn(run, ev) {
    var def = monsterDef(run), m = run.monster;
    ev.acts = [];
    for (var ti = 0; ti < m.tracks.length; ti++) {
      var tr = m.tracks[ti];
      tr.t--;
      if (tr.t > 0) continue;
      var p = def.tracks[ti], it = p[tr.i % p.length];
      ev.acts.push({ k: it.k, v: it.v });
      if (it.k === 'atk') { hitPlayer(run, it.v, ev); if (run.hp <= 0) { run.cause = def.name + '의 공격 ' + it.v; } }
      else if (it.k === 'junk') dropJunk(run, it.v, ev);
      else if (it.k === 'guard') m.block += it.v;
      tr.i++;
      tr.t = p[tr.i % p.length].t;
      if (run.hp <= 0) return;
    }
  }

  /** 조각 놓기. 성공하면 결과(ev)를, 실패하면 null 을 준다. */
  function place(run, ti, gx, gy) {
    if (run.phase !== 'play') return null;
    var piece = run.tray[ti];
    if (!piece || !fits(run.board, piece.s, gx, gy)) return null;
    var s = SHAPES[piece.s];
    var ev = { placed: [], cleared: [], rows: [], cols: [], color: piece.c };
    s.c.forEach(function (p) { var i = (gy + p[1]) * N + gx + p[0]; run.board[i] = piece.c; ev.placed.push(i); });
    run.tray[ti] = null;
    run.stats.turns++;

    var L = fullLines(run.board);
    ev.rows = L.rows; ev.cols = L.cols;
    var lines = L.rows.length + L.cols.length;
    ev.lines = lines;
    if (lines > 0) {
      var seen = {}, cnt = [0, 0, 0, 0, 0];
      L.rows.forEach(function (y) { for (var x = 0; x < N; x++) seen[y * N + x] = 1; });
      L.cols.forEach(function (x) { for (var y = 0; y < N; y++) seen[y * N + x] = 1; });
      Object.keys(seen).forEach(function (k) { var i = +k, c = run.board[i]; cnt[c]++; ev.cleared.push({ i: i, c: c }); run.board[i] = EMPTY; });
      run.combo++; run.miss = 0;
      run.stats.clears += lines;
      run.stats.maxCombo = Math.max(run.stats.maxCombo, run.combo);
      var step = C.comboStep * (has(run, 'lantern') ? CH.lanternStep : 1);
      var mult = (1 + C.lineBonus * (lines - 1)) * (1 + step * (run.combo - 1));
      ev.mult = Math.round(mult * 100) / 100;
      ev.combo = run.combo;
      var fireX = C.dmgFireExtra * (has(run, 'fire') ? CH.fireMult : 1);
      var cells = ev.cleared.length;
      var dmg = (cells * C.dmgPerCell + cnt[FIRE] * fireX + (has(run, 'broom') ? cnt[JUNK] * CH.broomPer : 0)) * mult;
      var sh = cnt[SHIELD] * C.shieldPerCell * (has(run, 'thorn') ? CH.thornShield : 1) * mult + (has(run, 'wall') && lines >= CH.wallLines ? CH.wallShield : 0);
      var heal = cnt[LEAF] * C.healPerCell * mult + (has(run, 'sprout') && run.combo >= CH.sproutCombo ? CH.sproutHeal : 0);
      ev.dmg = Math.round(dmg); ev.shield = Math.round(sh); ev.heal = Math.round(heal);
      ev.cnt = cnt;
      damageMonster(run, ev.dmg, ev);
      var before = run.shield;
      run.shield = Math.min(C.shieldCap, run.shield + ev.shield); ev.shield = run.shield - before;
      before = run.hp;
      run.hp = Math.min(run.maxHp, run.hp + ev.heal); ev.heal = run.hp - before;
    } else {
      run.miss++;
      if (run.miss >= C.comboGrace) { ev.comboLost = run.combo > 1; run.combo = 0; }
    }

    if (run.monster.hp <= 0) { winFloor(run, ev); return ev; }

    monsterTurn(run, ev);
    if (run.monster.hp <= 0) { winFloor(run, ev); return ev; }   // 가시 방패 반사로 쓰러짐
    if (run.hp <= 0) { lose(run, ev); return ev; }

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

  function winFloor(run, ev) {
    ev.killed = true;
    var stars = C.starsPerFloor[run.floor] || 0;
    run.stats.stars += stars; ev.stars = stars;
    if (run.floor === 3 && run.skill === 0) { run.skill = 1; ev.rescueFriend = true; }
    if (run.floor >= MONSTERS.length) { run.phase = 'win'; ev.win = true; return; }
    run.phase = 'reward';
    var pool = CHARM_IDS.filter(function (id) { return !has(run, id); });
    var pick = [];
    while (pick.length < 3 && pool.length) pick.push(pool.splice(rint(run, pool.length), 1)[0]);
    run.reward = pick;
  }

  /** 부적 고르기 (idx = -1 이면 건너뛰기). 칸이 가득이면 가장 오래된 부적과 바꾼다. */
  function chooseReward(run, idx) {
    if (run.phase !== 'reward') return null;
    var out = {};
    if (idx >= 0 && run.reward[idx]) {
      if (run.charms.length >= run.slots) out.replaced = run.charms.shift();
      run.charms.push(run.reward[idx]);
      out.got = run.reward[idx];
    }
    run.reward = null;
    run.floor++;
    run.hp = Math.min(run.maxHp, run.hp + C.healBetweenFloors);
    run.phase = 'play';
    setupFloor(run);
    return out;
  }

  /** 노란 버기 스킬: 회색 방해 블록 모두 치우기 + 공격 + 방패 (한 판 1회) */
  function useSkill(run) {
    if (run.phase !== 'play' || run.skill !== 1) return null;
    run.skill = 2;
    var ev = { skill: true, junkCleared: [] };
    for (var i = 0; i < N * N; i++) if (run.board[i] === JUNK) { run.board[i] = EMPTY; ev.junkCleared.push(i); }
    ev.dmg = C.skillDamage;
    damageMonster(run, C.skillDamage, ev);
    run.shield = Math.min(C.shieldCap, run.shield + C.skillShield);
    ev.shield = C.skillShield;
    if (run.monster.hp <= 0) winFloor(run, ev);
    return ev;
  }

  G.core = {
    EMPTY: EMPTY, FIRE: FIRE, SHIELD: SHIELD, LEAF: LEAF, JUNK: JUNK, N: N,
    SHAPES: SHAPES, CHARMS: CHARMS, CHARM_IDS: CHARM_IDS, MONSTERS: MONSTERS,
    newRun: newRun, place: place, chooseReward: chooseReward, useSkill: useSkill,
    fits: fits, anyFit: anyFit, canPlayTray: canPlayTray, previewLines: previewLines,
    intentOf: intentOf, monsterDef: monsterDef, has: has,
    /** 저장된 판이 쓸 만한지 확인 (깨진 값이면 null) */
    validate: function (r) {
      try {
        if (!r || r.v !== 1 || !Array.isArray(r.board) || r.board.length !== N * N) return null;
        if (!Array.isArray(r.tray) || r.tray.length !== 3 || !r.monster || !r.monster.tracks) return null;
        if (!(r.floor >= 1 && r.floor <= MONSTERS.length) || !(r.hp > 0)) return null;
        if (r.phase !== 'play' && r.phase !== 'reward') return null;
        if (r.phase === 'reward' && !Array.isArray(r.reward)) return null;
        for (var i = 0; i < 3; i++) if (r.tray[i] && !SHAPES[r.tray[i].s]) return null;
        return r;
      } catch (e) { return null; }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

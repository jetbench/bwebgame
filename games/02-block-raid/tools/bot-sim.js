/* 헤드리스 봇 시뮬레이터 (node). 게임의 js/config.js + js/core.js 를 그대로 vm 에 올려 돌린다 (DOM 없음).
 * 1번 games/01-sky-raid/tools/bot-sim.js 의 vm 방식을 따름 (3번 땅굴 봇과 같은 틀).
 * 사용: node games/02-block-raid/tools/bot-sim.js [판 수=1000] [--json docs/bot/block-raid.json] [--set a.b=값 ...] [--mon id.경로=값 ...] [--seed0 N]
 *  봇 3종 (강화 없음, 처음 시작한 사람 조건):
 *   random  — 손에 든 조각 중 아무거나, 놓을 수 있는 아무 칸에
 *   novice  — 처음 하는 사람: 줄이 지워지는 자리를 찾으면 거기(색·예고는 안 봄), 없으면 아래·왼쪽부터 채움. 25%는 아무 데나(실수)
 *   expert  — 잘하는 사람: 모든 조각·자리를 따져 공격·방어·회복 값 + 판 모양(구멍·막힘)을 점수로. 공격 예고가 다음 턴이면 방어색을 더 쳐 줌
 *  보고: 첫 층 클리어율, 평균 도달 층, 5층 클리어율, 첫 줄 지우기까지 수, 층별 패배 원인.
 *  (v0.3.1 회의 #13) --charm <id|none> : 부적 하나 고정 — 첫 보상에 그 부적을 반드시 넣고 집은 뒤, 다른 부적은 안 집음(그 부적 하나로 끝까지).
 *     none = 부적 없이. --charm-first 를 더하면 첫 보상만 그 부적, 그 뒤 보상은 봇이 평소대로. --charm-table : 부적 6종 + 없음 각각 처음 봇(novice)·잘하는 봇(expert) 5층 정복률 표.
 *  (v0.4 스테이지) --stage N : N 스테이지만 (기본 1 = 옛 5층 탑 그대로). 앞 스테이지를 다 깬 사람처럼 열린 부적이 가게에 나옴.
 *     --stages : 6스테이지 표 — 스테이지별 클리어율(처음/잘함), 평균 수·예상 시간, 층별 도달·낙폭, 별 2·3 비율. --hard 를 더하면 하드 모드.
 *  (v0.5) 3층 특별 선택(공명 3택1): 봇 성향은 config botReso. 보고에 선택률·고른 것별 5층 승률·공명 판·2~4층 사망. --reso-force reso|charm|heal : 그 선택으로 고정. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..', 'js');
var ctx = { Math: Math, console: console, JSON: JSON };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'), ctx, { filename: 'config.js' });
var G = ctx.G, C = G.CONFIG;
// --set a.b.c=값 (튜닝용). 설정을 바꾼 뒤 core 를 올린다 (core 가 시작할 때 CONFIG 를 읽음)
process.argv.forEach(function (a, i) {
  if (a !== '--set') return;
  var kv = process.argv[i + 1].split('='), ks = kv[0].split('.'), o = C;
  for (var k = 0; k < ks.length - 1; k++) o = o[ks[k]];
  o[ks[ks.length - 1]] = JSON.parse(kv[1]);
  console.log('set', kv[0], '=', kv[1]);
});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'core.js'), 'utf8'), ctx, { filename: 'core.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'daily.js'), 'utf8'), ctx, { filename: 'daily.js' });   // (v0.5.1) 오늘의 던전 (DOM 없음)
var K = G.core, N = K.N, SH = K.SHAPES;
// --mon id.경로=값 (튜닝용, 회의 #12): 몬스터 수치 바꾸기. 예) --mon dragon.hp=260 --mon dragon.tracks.0.2.v=18
process.argv.forEach(function (a, i) {
  if (a !== '--mon') return;
  var kv = process.argv[i + 1].split('='), ks = kv[0].split('.');
  var o = [].concat.apply([], K.STAGE_MONSTERS).filter(function (m) { return m.id === ks[0]; })[0];
  for (var k = 1; k < ks.length - 1; k++) o = o[ks[k]];
  o[ks[ks.length - 1]] = JSON.parse(kv[1]);
  console.log('mon', kv[0], '=', kv[1]);
});
var args = process.argv.slice(2);
var GAMES = parseInt(args[0], 10) || 1000;
var ji = args.indexOf('--json'), JSON_OUT = ji >= 0 ? args[ji + 1] : null;
var si = args.indexOf('--seed0'), SEED0 = si >= 0 ? parseInt(args[si + 1], 10) : 1;
var chi = args.indexOf('--charm'), FORCE = chi >= 0 ? args[chi + 1] : null;   // 부적 고정 (위 설명)
var FIRST = args.indexOf('--charm-first') >= 0;
var sti = args.indexOf('--stage'), STAGE = sti >= 0 ? parseInt(args[sti + 1], 10) : 1;
var HARD = args.indexOf('--hard') >= 0;
var rfi = args.indexOf('--reso-force'), RFORCE = rfi >= 0 ? args[rfi + 1] : null;   // (v0.5) 3층 특별 선택 고정: reso | charm | heal
// (v0.5.1) --daily-day N [--daily-from 2027-01-02] : 그날(시작일 + N일)의 「오늘의 던전」 한 판을 판 수만큼 (판 조각 난수는 판마다 다름 = 게임과 같음, 스테이지·부적 제시는 날짜로 고정) → 처음·잘하는 봇 정복률
var ddi = args.indexOf('--daily-day'), DDAY = ddi >= 0 ? parseInt(args[ddi + 1], 10) : null;
var dfi = args.indexOf('--daily-from'), DFROM = dfi >= 0 ? args[dfi + 1] : '2027-01-02';
var DDEF = DDAY != null ? G.daily.def(G.daily.addDays(DFROM, DDAY)) : null;
if (DDEF) STAGE = DDEF.stage;
var hpi = args.indexOf('--hp'), HPLV = hpi >= 0 ? parseInt(args[hpi + 1], 10) : 0;   // 시작 HP 강화 단계 (성장 반영 표: --hp 5)   // 고정 방식 바꾸기: 첫 보상만 그 부적, 그 뒤는 봇이 평소대로 고름
if (FORCE && FORCE !== 'none' && !K.CHARMS[FORCE]) { console.error('없는 부적: ' + FORCE + ' (' + K.CHARM_IDS.join(', ') + ', none)'); process.exit(2); }

function mkRand(seed) { var s = seed >>> 0 || 1; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 놓을 수 있는 모든 (조각, x, y) */
function moves(run) {
  var out = [];
  for (var ti = 0; ti < 3; ti++) {
    var p = run.tray[ti]; if (!p) continue;
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (K.fits(run.board, p.s, x, y)) out.push({ ti: ti, x: x, y: y });
  }
  return out;
}
/** 놓은 뒤 판과 지운 칸 색 수 (core.place 를 흉내 낸 가벼운 계산) */
function simulate(run, m) {
  var b = run.board.slice(), p = run.tray[m.ti], s = SH[p.s];
  var mk = run.mark ? run.mark.slice() : null;
  s.c.forEach(function (q, k) { var i = (m.y + q[1]) * N + m.x + q[0]; b[i] = p.c; if (mk) mk[i] = p.b === k ? K.BOMB : p.k === k ? K.KEY : 0; });
  var L = K.fullLines(b), rows = L.rows, cols = L.cols;   // (v0.4) 잠긴 칸은 빈칸처럼
  var seen = {}, cnt = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ice = run.ice;
  rows.forEach(function (yy) { for (var xx = 0; xx < N; xx++) seen[yy * N + xx] = 1; });
  cols.forEach(function (xx) { for (var yy = 0; yy < N; yy++) seen[yy * N + xx] = 1; });
  Object.keys(seen).forEach(function (k) { if (mk && mk[+k]) cnt[9] += mk[+k] === K.KEY ? 2 : 1; if (ice && ice[+k]) { cnt[8]++; return; } cnt[b[+k]]++; b[+k] = 0; });   // cnt[8] = 금만 간 얼음, cnt[9] = 폭탄 1·열쇠 2
  return { board: b, lines: rows.length + cols.length, cnt: cnt, cells: Object.keys(seen).length };
}
/** 판 모양 나쁨 정도: 사방이 막힌 빈칸, 빈칸-찬칸 경계 길이 */
function roughness(b) {
  var holes = 0, edges = 0;
  for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
    var i = y * N + x, e = !b[i];
    if (x < N - 1 && e !== !b[i + 1]) edges++;
    if (y < N - 1 && e !== !b[i + N]) edges++;
    if (e) {
      var nb = 0;
      if (x === 0 || b[i - 1]) nb++; if (x === N - 1 || b[i + 1]) nb++;
      if (y === 0 || b[i - N]) nb++; if (y === N - 1 || b[i + N]) nb++;
      if (nb === 4) holes++;
    }
  }
  return holes * 3 + edges * 0.35;
}
function nextAtk(run) {
  var best = null;
  for (var ti = 0; ti < run.monster.tracks.length; ti++) { var it = K.intentOf(run, ti); if (it.k === 'atk' && (!best || it.t < best.t)) best = it; }
  return best;
}

var PREF = ['fire', 'lantern', 'starlamp', 'feather', 'wall', 'frost', 'ember', 'thorn', 'shell', 'sprout', 'broom'];   // 잘하는 봇이 좋아하는 부적 순서
var bots = {
  random: {
    move: function (run, R) { var ms = moves(run); return ms[Math.floor(R() * ms.length)]; },
    charm: function (run, R) { return Math.floor(R() * run.reward.length); },
    reso: function (run, R) { var n = run.reward.length + 1, k = Math.floor(R() * n); return k === run.reward.length ? K.RESO_HEAL : k; },
    skill: function () { return false; }
  },
  novice: {
    miss: 0.25,
    move: function (run, R) {
      var ms = moves(run);
      if (R() < this.miss) return ms[Math.floor(R() * ms.length)];   // 실수
      var best = null, bs = -1e9;
      ms.forEach(function (m) {
        var r = simulate(run, m), sc = r.lines * 100 + m.y * 2 - m.x * 0.5 + R() * 0.5;   // 줄 지우기 > 아래·왼쪽부터
        if (sc > bs) { bs = sc; best = m; }
      });
      return best;
    },
    charm: function () { return 0; },                          // 첫 번째 부적
    // (v0.5) 3층 특별 선택: HP 가 반 아래면 회복, 아니면 금색(공명) 카드에 끌림, 아니면 첫 카드
    reso: function (run, R) {
      if (run.hp < run.maxHp * C.botReso.noviceHeal) return K.RESO_HEAL;
      if (run.resoIdx >= 0 && R() < C.botReso.noviceGold) return run.resoIdx;
      var k = run.resoIdx === 0 && run.reward.length > 1 ? 1 : 0; return k;
    },
    skill: function (run) { return run.skill === 1; }           // 생기면 바로 씀
  },
  expert: {
    move: function (run, R) {
      var ms = moves(run), atk = nextAtk(run), soon = atk && atk.t <= 1, low = run.hp < run.maxHp * 0.5;
      var best = null, bs = -1e9;
      ms.forEach(function (m) {
        var r = simulate(run, m), c = r.cnt, mult = r.lines ? 1 + C.lineBonus * (r.lines - 1) : 0;
        var dmg = (r.cells + c[1] * C.dmgFireExtra + c[5] * 3) * mult, sh = (c[2] + c[6] * 2) * mult, heal = c[3] * C.healPerCell * mult;
        var need = soon ? Math.max(0, atk.v - run.shield) : 0;
        var sc = dmg * 1.0 + c[9] * 8 + Math.min(sh, need + 4) * (soon ? 1.6 : 0.4) + heal * (low ? 1.4 : 0.3) + r.lines * 6 - roughness(r.board) * 1.2 + R() * 0.1;
        if (sc > bs) { bs = sc; best = m; }
      });
      return best;
    },
    charm: function (run) {
      var pref = PREF;
      var bi = 0, bp = 99;
      run.reward.forEach(function (id, i) { var p = pref.indexOf(id); if (p < bp) { bp = p; bi = i; } });
      return bi;
    },
    // (v0.5) 3층 특별 선택: HP 가 expertHeal 아래면 회복. 아니면 금색(공명) 카드를 expertGold 확률로, 아니면 가장 좋아하는 부적
    reso: function (run, R) {
      if (run.hp < run.maxHp * C.botReso.expertHeal) return K.RESO_HEAL;
      var best = this.charm(run);
      if (run.resoIdx >= 0 && R() < C.botReso.expertGold) return run.resoIdx;
      return best;
    },
    skill: function (run) {
      if (run.skill !== 1) return false;
      var junk = run.board.filter(function (v) { return v === K.JUNK; }).length;
      return junk >= 4 || run.monster.hp <= C.skillDamage;
    }
  }
};

function play(botName, seed) {
  var bot = bots[botName], R = mkRand(seed * 2654435761 + 7);
  // (v0.5.1) 오늘의 던전: 그날 부적 제시가 모두 같으므로, 처음 봇이 늘 첫 카드만 고르면 그날 빌드가 하나로 굳어 「날 운」만 잰다 → 데일리에서는 처음 봇이 카드를 무작위로 고름
  if (DDEF && botName === 'novice') { bot = Object.create(bot); bot.charm = function (run, R2) { return Math.floor(R2() * run.reward.length); }; }
  var run = DDEF ? K.newRun({ seed: seed * 7919 + DDEF.seed, stage: DDEF.stage, daily: DDEF, unlocked: K.unlockedCharms(DDEF.stage - 1) })
    : K.newRun({ seed: seed, stage: STAGE, hard: HARD, hpLevel: HPLV, unlocked: K.unlockedCharms(STAGE - 1) });
  // (v0.4) 어둠의 성: 처음 하는 사람은 안 보이는 칸 때문에 실수가 늘어남
  //  (v0.5) 실수 증가 = 0.2 / (시야 r + 1): r 1 → +0.1 (v0.4 그대로), r 2 → +0.067 (시야가 넓으면 덜 헤맴)
  if (bot.miss != null && K.stageDef(run).dark) { bot = Object.create(bot); bot.miss = Math.min(0.9, bot.miss + 0.2 / (K.stageDef(run).dark.r + 1)); }
  var res = { pick: null, resoEver: false, floor: 1, win: false, firstClearTurn: null, floor1Clear: false, cause: '', turns: 0, floorTurns: [], stars: null };
  var ft = 0, guard = 0;
  while (guard++ < 2000) {
    if (run.phase === 'reward') {
      var pickI;
      if (run.rewardKind === 'reso' && !FORCE) {
        if (RFORCE === 'heal') pickI = K.RESO_HEAL;
        else if (RFORCE === 'reso') pickI = run.resoIdx >= 0 ? run.resoIdx : 0;
        else if (RFORCE === 'charm') pickI = run.resoIdx === 0 ? 1 : 0;
        else pickI = bot.reso(run, R);
        res.pick = pickI === K.RESO_HEAL ? 'heal' : pickI === run.resoIdx ? 'reso' : 'charm';
      } else if (!FORCE) pickI = bot.charm(run, R);
      else if (FORCE === 'none' || run.charms.length) pickI = FIRST && FORCE !== 'none' ? bot.charm(run, R) : -1;
      else { if (run.reward.indexOf(FORCE) < 0) run.reward[0] = FORCE; pickI = run.reward.indexOf(FORCE); }
      K.chooseReward(run, pickI); res.floorTurns.push(ft); ft = 0;
      if (K.resoList(run).length) { res.resoEver = true; if (run.floor === 4) res.reso4 = true; }   // reso4 = 3층 선택을 마치고 4층에 들어갈 때 공명 중
      continue;
    }
    if (run.phase !== 'play') break;
    if (bot.skill(run)) { K.useSkill(run); continue; }
    var m = bot.move(run, R);
    if (!m) { run.phase = 'over'; run.cause = '놓을 자리가 없어요'; break; }
    var ev = K.place(run, m.ti, m.x, m.y);
    if (!ev) { run.phase = 'over'; run.cause = 'bot 오류'; break; }
    ft++; res.turns++;
    if (ev.lines && res.firstClearTurn == null) res.firstClearTurn = res.turns;
    if (ev.killed && run.floor === 1) res.floor1Clear = true;
  }
  res.floor = run.floor; res.win = run.phase === 'win'; res.cause = run.phase === 'over' ? (run.cause || '?') : '';
  if (res.win) { res.floorTurns.push(ft); res.stars = K.stageStars(run); res.chal = K.challengeProgress(run).v; }
  if (res.floor > 1) res.floor1Clear = true;
  return res;
}

function summarize(name) {
  var chal = [], star2 = 0, star3 = 0, fT = [0, 0, 0, 0, 0], fN = [0, 0, 0, 0, 0];
  var pk = { reso: [0, 0], charm: [0, 0], heal: [0, 0] }, resoRuns = 0, reso4 = 0, deaths24 = 0;
  var n = GAMES, f1 = 0, wins = 0, floors = 0, firsts = [], reach = [0, 0, 0, 0, 0, 0], causes = {}, f1turns = [], turns = 0;
  for (var g = 0; g < n; g++) {
    var r = play(name, SEED0 + g);
    if (r.floor1Clear) { f1++; f1turns.push(r.floorTurns[0]); }
    if (r.win) wins++;
    var reached = r.win ? 6 : r.floor;
    floors += Math.min(5, r.floor); for (var k = 1; k <= Math.min(5, reached - (r.win ? 0 : 0)); k++) reach[k]++;
    if (r.firstClearTurn != null) firsts.push(r.firstClearTurn);
    if (r.win) { star2 += r.stars[1] ? 1 : 0; star3 += r.stars[2] ? 1 : 0; chal.push(r.chal); }
    r.floorTurns.forEach(function (v, i) { fT[i] += v; fN[i]++; });
    if (r.cause) { var key = '층' + r.floor + ' ' + r.cause.replace(/\d+$/, '').trim(); causes[key] = (causes[key] || 0) + 1; }
    turns += r.turns;
    if (r.pick) { pk[r.pick][0]++; if (r.win) pk[r.pick][1]++; }
    if (r.resoEver) resoRuns++;
    if (r.reso4) reso4++;
    if (!r.win && r.floor >= 2 && r.floor <= 4) deaths24++;
  }
  var picks = {}, pn = pk.reso[0] + pk.charm[0] + pk.heal[0];
  Object.keys(pk).forEach(function (k) { picks[k] = { pct: pn ? +(pk[k][0] / pn * 100).toFixed(1) : 0, win: pk[k][0] ? +(pk[k][1] / pk[k][0] * 100).toFixed(1) : null }; });
  function avg(a) { return a.length ? +(a.reduce(function (x, y) { return x + y; }, 0) / a.length).toFixed(1) : null; }
  function med(a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }); return b[b.length >> 1]; }
  return {
    bot: name, games: n, resoPicks: picks, resoRunPct: +(resoRuns / n * 100).toFixed(1), reso4Pct: +(reso4 / n * 100).toFixed(1), death24Pct: +(deaths24 / n * 100).toFixed(1),
    floor1ClearPct: +(f1 / n * 100).toFixed(1),
    winPct: +(wins / n * 100).toFixed(1),
    avgFloor: +(floors / n).toFixed(2),
    reachPct: reach.slice(1, 6).map(function (v) { return +(v / n * 100).toFixed(1); }),
    firstClearTurnMedian: med(firsts), firstClearTurnAvg: avg(firsts),
    floor1TurnsAvg: avg(f1turns), avgTurns: +(turns / n).toFixed(1),
    challengeMedian: med(chal), star2Pct: wins ? +(star2 / wins * 100).toFixed(1) : 0, star3Pct: wins ? +(star3 / wins * 100).toFixed(1) : 0,
    floorTurnsAvg: fT.map(function (v, i) { return fN[i] ? +(v / fN[i]).toFixed(1) : null; }),
    topCauses: Object.keys(causes).sort(function (a, b) { return causes[b] - causes[a]; }).slice(0, 5).map(function (k) { return k + ' ' + (causes[k] / n * 100).toFixed(1) + '%'; })
  };
}

// 참고용: 실수가 절반인 처음 하는 사람 (기준은 novice)
bots.novice50 = Object.create(bots.novice); bots.novice50.miss = 0.5;
if (args.indexOf('--charm-table') >= 0) {
  var tab = { game: 'buggi-block-raid', version: C.version, games: GAMES, seed0: SEED0, mode: FIRST ? 'first' : 'only', rows: [] };
  console.log('부적 고정 표 [' + (FIRST ? '첫 부적 고정, 뒤는 평소대로' : '그 부적 하나만') + '] (' + GAMES + '판, 강화 없음): 처음 봇 5층% (층별 도달) | 잘하는 봇 5층% (층별 도달)');
  K.CHARM_IDS.concat(['none']).forEach(function (id) {
    FORCE = id;
    var nv = summarize('novice'), ex = summarize('expert');
    var row = { charm: id, name: id === 'none' ? '부적 없음' : K.CHARMS[id].name, desc: id === 'none' ? '' : K.CHARMS[id].desc, novice: nv.winPct, noviceReach: nv.reachPct, expert: ex.winPct, expertReach: ex.reachPct };
    tab.rows.push(row);
    console.log(id.padEnd(8) + ' ' + row.name.padEnd(8) + ' | 처음 ' + String(nv.winPct).padStart(5) + '% (' + nv.reachPct.join('/') + ') | 잘함 ' + String(ex.winPct).padStart(5) + '% (' + ex.reachPct.join('/') + ')');
  });
  var six = tab.rows.filter(function (r) { return r.charm !== 'none'; }).map(function (r) { return r.novice; });
  tab.noviceGapPp = +(Math.max.apply(null, six) - Math.min.apply(null, six)).toFixed(1);
  var sixE = tab.rows.filter(function (r) { return r.charm !== 'none'; }).map(function (r) { return r.expert; });
  tab.expertGapPp = +(Math.max.apply(null, sixE) - Math.min.apply(null, sixE)).toFixed(1);
  console.log('처음 봇 최고-최저 격차 ' + tab.noviceGapPp + 'pp · 잘하는 봇 ' + tab.expertGapPp + 'pp');
  if (JSON_OUT) { fs.writeFileSync(JSON_OUT, JSON.stringify(tab, null, 2)); console.log('저장', JSON_OUT); }
  process.exit(0);
}
if (DDEF) {
  var dn = summarize('novice'), de = summarize('expert');
  var dj = { date: DDEF.date, stage: DDEF.stage, seed: DDEF.seed, hp: DDEF.hp, games: GAMES, novice: dn.winPct, expert: de.winPct, noviceReach: dn.reachPct };
  console.log(DDEF.date + ' 스테이지 ' + DDEF.stage + ' 시드 ' + DDEF.seed + ' | 처음 ' + dn.winPct + '% · 잘함 ' + de.winPct + '%');
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(dj, null, 2));
  process.exit(0);
}
if (args.indexOf('--stages') >= 0) {
  // 사람 시간 어림: 한 수 약 3초 + 층마다 안내·부적 고르기 약 6초 (v0.2 GDD: 50~70수 ≈ 2~4분)
  var SEC_MOVE = 3, SEC_FLOOR = 6;
  var tab2 = { game: 'buggi-block-raid', version: C.version, games: GAMES, seed0: SEED0, hard: HARD, hpLevel: HPLV, secPerMove: SEC_MOVE, secPerFloor: SEC_FLOOR, stages: [] };
  console.log('스테이지 표' + (HARD ? ' [하드]' : '') + ' (' + GAMES + '판씩, ' + (HPLV ? '시작 HP 강화 ' + HPLV + '단계' : '강화 없음') + ', 앞 스테이지 부적 열림)');
  for (var st = 1; st <= K.STAGE_N; st++) {
    STAGE = st;
    var row = { stage: st, name: C.stages[st - 1].name };
    ['random', 'novice', 'expert'].forEach(function (b) {
      var sm = summarize(b), drops = [];
      for (var f = 1; f < 5; f++) drops.push(+(sm.reachPct[f - 1] - sm.reachPct[f]).toFixed(1));
      drops.push(+(sm.reachPct[4] - sm.winPct).toFixed(1));
      var winTurns = sm.floorTurnsAvg.reduce(function (a, v) { return a + (v || 0); }, 0);
      row[b] = { clearPct: sm.winPct, reachPct: sm.reachPct, dropPp: drops, maxDropPp: Math.max.apply(null, drops), avgTurns: sm.avgTurns, floorTurnsAvg: sm.floorTurnsAvg,
        clearMinutes: +((winTurns * SEC_MOVE + 5 * SEC_FLOOR) / 60).toFixed(1), challengeMedian: sm.challengeMedian, star2Pct: sm.star2Pct, star3Pct: sm.star3Pct, topCauses: sm.topCauses.slice(0, 3) };
    });
    tab2.stages.push(row);
    console.log(String(st) + ' ' + row.name.padEnd(7) + ' | 처음 ' + String(row.novice.clearPct).padStart(5) + '% (도달 ' + row.novice.reachPct.join('/') + ', 최대 낙폭 ' + row.novice.maxDropPp + 'pp) | 잘함 ' + String(row.expert.clearPct).padStart(5) + '% (낙폭 ' + row.expert.maxDropPp + ') | 무작위 ' + row.random.clearPct + '% | 클리어 ' + row.novice.clearMinutes + '분(처음)/' + row.expert.clearMinutes + '분(잘함) · 층별 수 ' + row.expert.floorTurnsAvg.join('/') + ' | 별2 ' + row.expert.star2Pct + '% 별3 ' + row.expert.star3Pct + '% (잘함, 과제 중앙 ' + row.expert.challengeMedian + '/' + C.stages[st - 1].challenge.n + ') | ' + row.novice.topCauses.join(', '));
  }
  if (JSON_OUT) { fs.writeFileSync(JSON_OUT, JSON.stringify(tab2, null, 2)); console.log('저장', JSON_OUT); }
  process.exit(0);
}
var out = { game: 'buggi-block-raid', version: C.version, games: GAMES, seed0: SEED0, stage: STAGE, floor1: { hp: K.STAGE_MONSTERS[STAGE - 1][0].hp, tracks: K.STAGE_MONSTERS[STAGE - 1][0].tracks }, bots: ['random', 'novice', 'expert', 'novice50'].map(summarize) };
out.bots.forEach(function (b) {
  console.log(b.bot.padEnd(7) + ' 첫 층 ' + String(b.floor1ClearPct).padStart(5) + '%  5층 클리어 ' + String(b.winPct).padStart(5) + '%  평균 층 ' + b.avgFloor + '  층별 도달 ' + b.reachPct.join('/') + '  첫 줄 ' + b.firstClearTurnMedian + '수(중앙)  첫 층 ' + b.floor1TurnsAvg + '수  ' + b.topCauses.join(', '));
  console.log('        3층 선택 공명 ' + b.resoPicks.reso.pct + '%(5층 ' + b.resoPicks.reso.win + '%) · 다른 부적 ' + b.resoPicks.charm.pct + '%(' + b.resoPicks.charm.win + '%) · HP 회복 ' + b.resoPicks.heal.pct + '%(' + b.resoPicks.heal.win + '%) | 공명 판(언제든) ' + b.resoRunPct + '% · 4층 시작 때 공명 ' + b.reso4Pct + '% | 2~4층 사망 ' + b.death24Pct + '%');
});
if (JSON_OUT) { fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2)); console.log('저장', JSON_OUT); }

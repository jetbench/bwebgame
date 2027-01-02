/* 헤드리스 봇 (node). js/config.js + world.js + core.js 를 그대로 vm 에 올려 돌린다 (DOM 없음).
 * 사용: node games/06-buggi-quest/tools/bot-sim.js [캐릭터 수/직업=3] [--min 분=100] [--json docs/bot/buggi-quest.json] [--set a.b=값]
 * 봇 = 「보통 사람」: 하나로 이어진 월드를 걸어 다닌다 (순간이동 없음).
 *  - 내 레벨보다 1 낮은 권장 시작 레벨의 가장 먼 지역으로 BFS 길을 따라 걸어감 → 거기서 사냥 (손 떼면 자동 공격 + 쿨 돌면 스킬)
 *  - 물약이 떨어져 가거나 6분마다 가장 가까운 쉼터로 걸어가서: 물약 사기·더 좋은 장비 끼기·남는 장비 팔기·강화
 *  - 보스 빨간 원 안이면 0.5초 늦게 원 밖으로 피함. 물약 자동(체력 35%)
 * 잰 것: 직업별 Lv 도달 시간(분), 지역 첫 도착 시간(분), 보스 등장·처치, 쓰러짐, 강화 단계. 강화 기대값 표(마르코프 계산)도 같이 낸다. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = process.env.BOT_JS || path.join(__dirname, '..', 'js');   // (#27) BOT_JS = 다른 버전 js 폴더로 비교
var ctx = { Math: Math, console: console, Buffer: Buffer };
ctx.globalThis = ctx;
vm.createContext(ctx);
['config.js', 'lore.js', 'world.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }); });
var G = ctx.G, C = G.CONFIG;
var argv = process.argv.slice(2);
argv.forEach(function (a, i) {
  if (a !== '--set') return;
  var kv = argv[i + 1].split('='), ks = kv[0].split('.'), o = C;
  for (var k = 0; k < ks.length - 1; k++) o = o[ks[k]];
  o[ks[ks.length - 1]] = JSON.parse(kv[1]);
  console.log('set', kv[0], '=', kv[1]);
});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'core.js'), 'utf8'), ctx, { filename: 'core.js' });
var K = G.core, WD = K.worldData(), TS = C.world.tile;
var N = parseInt(argv[0], 10) || 3;
function opt(k, d) { var i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; }
var CLICK = argv.indexOf('--click') >= 0, HTRACE = argv.indexOf('--htrace') >= 0, TRACE2 = argv.indexOf('--trace2') >= 0, TRACE = argv.indexOf('--trace') >= 0, MIN = +opt('--min', 100), JSON_OUT = opt('--json', null), DT = C.step, ONLY = opt('--only', null);

function mkRng(seed) { var s = seed | 0; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// BFS 거리장 (목표 칸 → 모든 칸). 목표마다 한 번만 만든다
var fields = {};
function field(tx, ty) { var k = tx + ',' + ty; return fields[k] || (fields[k] = G.world.bfs(WD, tx, ty)); }
function stepToward(Dd, x, y) {
  var tx = Math.floor(x / TS), ty = Math.floor(y / TS), cols = WD.cols, i = ty * cols + tx, best = Dd[i], bx = tx, by = ty;
  if (best < 0) return null;
  [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (d) {
    var nx = tx + d[0], ny = ty + d[1], j = ny * cols + nx;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= WD.rows) return;
    if (d[0] && d[1] && (WD.T[ty * cols + nx] >= 10 || WD.T[ny * cols + tx] >= 10)) return;   // 모서리 끼임 방지
    if (Dd[j] >= 0 && Dd[j] < best) { best = Dd[j]; bx = nx; by = ny; }
  });
  if (best === 0 && bx === tx && by === ty) return { done: true };
  var cx = (bx + 0.5) * TS - x, cy = (by + 0.5) * TS - y, l = Math.sqrt(cx * cx + cy * cy) || 1;
  return { mx: cx / l, my: cy / l, left: best };
}
function regionCells(ri) { var a = []; for (var i = 0; i < WD.T.length; i++) if (WD.R[i] === ri && WD.T[i] < 10 && !WD.SAFE[i] && WD.T[i] !== 3) a.push(i); return a; }
var RC = C.regions.map(function (_, i) { return regionCells(i); });

function town(S, r) {
  for (var pass = 0; pass < 2; pass++) for (var i = S.bag.length - 1; i >= 0; i--) {
    var it = S.bag[i]; if (it && K.itemScore(it, S.cls) > K.itemScore(S.gear[K.slotKey(S, it)], S.cls)) K.equip(S, i);
  }
  while (S.bag.length) K.sell(S, 0);
  var wantHp = 12, wantMp = S.cls === 'mage' ? 8 : 2;
  while (S.pots.hp < wantHp && K.buy(S, 'hp', 1)) { /* 사기 */ }
  while (S.pots.mp < wantMp && K.buy(S, 'mp', 1)) { /* 사기 */ }
  while ((S.scrolls.cap || 0) < 5 && K.buy(S, 'cap', 1)) { /* 봉인 장치 */ }
  var tries = 0;
  while (tries++ < 40) {
    var slot = S.gear.w.enh <= S.gear.a.enh ? 'w' : 'a', c = K.enhCost(S.gear[slot]);
    if (!c) { slot = slot === 'w' ? 'a' : 'w'; c = K.enhCost(S.gear[slot]); if (!c) break; }
    if (S.mats < c.mats || S.gold - c.gold < (S.gear[slot].enh < 3 ? 0 : K.potPrice(S, 'hp') * 6)) break;   // +3 까지는 물약 돈 안 남기고 바로 (안내대로)
    if (K.enhance(S, slot, r()).err) break;
  }
}

function targetRegion(S) { var m = 0; for (var i = 0; i < C.regions.length; i++) if (S.lv - 1 >= C.regions[i].lv[0] || i === 0) m = i; return m; }

// v0.3 8단계 격리: 무력화된 이상체가 가까우면 다가가 봉인 장치 (붙잡는 동안 가만히). 장치가 없으면 그냥 쓰러뜨림
function botInput(S, W, r, B) {
  var inp = botInput1(S, W, r, B);
  // (#27) --click: 사람처럼 정예를 「눌러 둠」(focus). 눌러 둔 정예가 죽을 때까지 유지 → 무력화된 뒤에도 focus 가 남음 (v0.5.2 까지는 이걸 계속 때림)
  if (CLICK) {
    var p = W.p, f = B.focus && K.mobById(W, B.focus);
    if (!f || f.hp <= 0) { B.focus = 0; var fe = null, fd = 260; W.mobs.forEach(function (o) { if (o.elite && o.hp > 0 && !(o.subT > 0)) { var d = K.dist(o.x, o.y, p.x, p.y); if (d < fd) { fd = d; fe = o; } } }); if (fe) B.focus = fe.id; }
    if (B.focus) inp.focus = B.focus;
  }
  return inp;
}
function botInput1(S, W, r, B) {
  var p = W.p, CP = C.capture;
  if (p.cap) return { mx: 0, my: 0, skill: -1, pot: null, capM: 1 };
  if (p.dead <= 0 && S.scrolls.cap > 0 && !B.noCap) {
    var so = null, sd = 360;
    W.mobs.forEach(function (o) { if (o.hp > 0 && o.subT > 0) { var d = K.dist(o.x, o.y, p.x, p.y) - C.mobs[o.type].r; if (d < sd) { sd = d; so = o; } } });
    if (so) {
      if (sd < CP.range - 10) return { mx: 0, my: 0, skill: -1, pot: p.hp < K.stats(S).hp * 0.4 ? 'hp' : null, scroll: 'cap', capM: 1 };
      var ux = so.x - p.x, uy = so.y - p.y, ul = Math.sqrt(ux * ux + uy * uy) || 1; return { mx: ux / ul, my: uy / ul, skill: -1, pot: null, capM: 1 };
    }
  }
  return botInput0(S, W, r, B);
}
function botInput0(S, W, r, B) {
  var p = W.p, inp = { mx: 0, my: 0, skill: -1, pot: null }, st = K.stats(S);
  if (p.dead > 0) { B.goal = null; return inp; }
  // 보스 빨간 원 피하기 (반응 0.5초 늦게)
  for (var i = 0; i < W.zones.length; i++) {
    var z = W.zones[i];
    if (z.k === 'slam' && z.t0 - z.t > 0.5 && K.dist(z.x, z.y, p.x, p.y) < z.r + 6) {
      var dx = p.x - z.x, dy = p.y - z.y, l = Math.sqrt(dx * dx + dy * dy) || 1; inp.mx = dx / l; inp.my = dy / l; return inp;
    }
  }
  var near = K.nearestMob(W, p.x, p.y, 1e9), fight = near && K.dist(p.x, p.y, near.x, near.y) < 120 && (near.aggro || near.boss);
  // v0.5 사람처럼: 자동 다가가기가 「못 닿는다」(물·나무 너머)고 건너뛴 몬스터는 서서 맞지 말고 20초 동안 다른 사냥감으로
  if (near && p.skipT > 0 && p.skip && p.skip.indexOf(near) >= 0 && !near.boss) { B.ign = B.ign || {}; B.ign[near.id] = W.t + 20; fight = false; }
  // 12초 싸워도 하나도 못 잡으면(물 건너 원거리 몬스터 등) 8초 동안 그냥 걸어감
  // (대장과 싸울 땐 오래 걸려도 계속)
  if (fight && B.noFight <= 0 && !near.boss) { B.fightT += DT; if (S.stats.kills !== B.k0) { B.k0 = S.stats.kills; B.fightT = 0; } if (B.fightT > 12) { B.noFight = 8; B.fightT = 0; B.wander = null; B.ign = B.ign || {}; B.ign[near.id] = W.t + 30; } } else B.fightT = 0;   // v0.5: 못 닿는 그 몬스터는 30초 동안 사냥감에서 뺌 (나무 너머 나방을 3분씩 붙잡지 않게)
  if (B.noFight > 0) { B.noFight -= DT; fight = false; }
  var here = K.regionAt(p.x, p.y), tr = targetRegion(S);
  // 갈 곳 정하기
  if (B.shopping) B.goal = { camp: B.campI };
  else if (here !== tr) B.goal = { region: tr };
  else B.goal = null;
  var mv = null;
  if (!fight && B.goal) {
    if (B.goal.camp !== undefined) { var cp = WD.camps[B.goal.camp]; mv = stepToward(field(cp.x, cp.y), p.x, p.y); if (mv && mv.done) { B.atCamp = true; mv = null; } }
    else { var sd = C.regions[B.goal.region].seed; mv = stepToward(field(sd[0], sd[1]), p.x, p.y); if (mv && mv.done) mv = null; }
  } else if (!fight) {
    // 사냥: 가까운 몬스터 (지역 안 450) → 없으면 지역 안 아무 데로
    var prey = null, pd2 = 450;
    W.mobs.forEach(function (o) { if ((o.region === tr || o.boss) && !(B.ign && B.ign[o.id] > W.t)) { var dd = K.dist(p.x, p.y, o.x, o.y); if (dd < pd2) { pd2 = dd; prey = o; } } });
    near = prey;
    if (near) {
      var d = K.dist(p.x, p.y, near.x, near.y);
      if (d > C.autoAggro) mv = { mx: (near.x - p.x) / d, my: (near.y - p.y) / d };
    } else {
      if (!B.wander || B.wanderT-- <= 0) { var cells = RC[tr], c = cells[Math.floor(r() * cells.length)]; B.wander = [c % WD.cols, Math.floor(c / WD.cols)]; B.wanderT = 30 * 40; }
      mv = stepToward(field(B.wander[0], B.wander[1]), p.x, p.y); if (mv && mv.done) { B.wander = null; mv = null; }
    }
  }
  if (mv) { inp.mx = mv.mx; inp.my = mv.my; }
  // 끼임 풀기: 걸으려는데 2초 동안 8 도 못 움직이면 아무 쪽으로 0.7초
  if (inp.mx || inp.my) B.stuck++; else { B.stuck = 0; B.lx = p.x; B.ly = p.y; }
  if (B.stuck >= 60) { if (Math.abs(p.x - B.lx) + Math.abs(p.y - B.ly) < 8) { B.unstick = 20; B.ua = r() * Math.PI * 2; B.wander = null; } B.stuck = 0; B.lx = p.x; B.ly = p.y; }
  if (B.unstick > 0) { B.unstick--; inp.mx = Math.cos(B.ua); inp.my = Math.sin(B.ua); }
  // 스킬 (반응: 매 걸음 30% 확률로 눌러 봄)
  if (r() < 0.3) {
    var sl = K.slots(S);
    for (var s = 0; s < sl.length; s++) {
      if (!sl[s] || p.cd[s] > 0 || p.mp < K.skillOf(sl[s].id, sl[s].v).mp) continue;
      var id = sl[s].id, close = K.nearestMob(W, p.x, p.y, 150), use = false;
      if (id === 'wall') use = close && p.hp < st.hp * 0.7;
      else if (id === 'roar') use = p.hp < st.hp * 0.55;
      else if (id === 'spring') use = p.mp < st.mp * 0.4;
      else if (id === 'windstep') use = close && p.hp < st.hp * 0.6;
      else if (id === 'spirit' || id === 'bigspirit') use = !!close;
      else if (id === 'whirl' || id === 'quake' || id === 'frost' || id === 'bash' || id === 'blades') use = !!K.nearestMob(W, p.x, p.y, C.skills[id].r * 0.8);
      else use = !!close;
      if (use) { inp.skill = s; break; }
    }
  }
  if (S.cls === 'mage' && p.mp < st.mp * 0.2 && S.pots.mp > 0) inp.pot = 'mp';
  // 한 방: 둘레에 몬스터 3마리 이상이면 / 이동기: 체력 45% 아래에서 몬스터가 붙으면
  // (v0.5 매복 무리: 안내대로 「다 모였을 때」 — 8마리 이상 붙거나 체력 50% 밑이면)
  if (p.ultCd <= 0) { var nU = 0, nH = 0, U = C.ult[S.cls]; W.mobs.forEach(function (o) { if (o.hp > 0 && K.dist(o.x, o.y, p.x, p.y) < U.r * 0.8) { nU++; if (o.hook === 1) nH++; } }); var hookOn = W.mobs.some(function (o) { return o.hook === 1 && o.hp > 0 && K.dist(o.x, o.y, p.x, p.y) < 420; });
    if (hookOn ? nH >= 8 || p.hp < st.hp * 0.5 : nU >= 3 || W.boss.state === 'alive' && K.nearestMob(W, p.x, p.y, 120)) inp.ult = true; }
  if (p.dgCd <= 0 && p.hp < st.hp * 0.45 && K.nearestMob(W, p.x, p.y, 50)) { inp.dodge = true; var c0 = K.nearestMob(W, p.x, p.y, 50); inp.mx = p.x - c0.x; inp.my = p.y - c0.y; var l0 = Math.sqrt(inp.mx * inp.mx + inp.my * inp.my) || 1; inp.mx /= l0; inp.my /= l0; }
  return inp;
}

var roundTrips = 0, roundTripFail = 0;
function runChar(cls, seed, minOv) {
  var MINr = minOv || MIN;
  var r = mkRng(seed * 7919 + 17), S = K.newChar(cls, 0), t = 0, out = { cls: cls, seed: seed, lvAt: {}, regionAt: {}, deaths: 0, bossSeen: 0, bossKills: 0, bossByType: {}, enh: [], walkSec: 0, hookAt: null, hookMeet: null, hookMulti: 0, hookElite: null, rareAt: null };
  var W = K.newWorld(S, seed * 131), B = { lx: 0, ly: 0, stuck: 0, unstick: 0, shopT: 0, fightT: 0, noFight: 0, k0: 0 }, lastBoss = null;
  for (var s = 0; t < MINr * 60; s++) {
    var pend = K.pendingPick(S);
    if (pend >= 0) K.choose(S, K.pickOptions(S, pend)[r() < 0.5 ? 0 : 1]);
    // 쉼터 가기: 물약 3개 아래거나 6분마다 (보스와 싸우는 중이 아니면)
    B.shopT += DT;
    if (!B.shopping && W.boss.state !== 'alive' && (S.pots.hp < 3 || B.shopT > 360) && W.p.dead <= 0) { B.shopping = true; B.campI = K.nearestCamp(W.p.x, W.p.y).i; }
    K.step(S, W, DT, botInput(S, W, r, B));
    t += DT;
    // (#27) 무력화(봉인 가능) 정예를 때린 시간: 이번 걸음에 내 공격이 무력화 중인 몹에 맞았으면 DT 만큼
    if (W.capOn) for (var he = 0; he < W.ev.length; he++) { var hv = W.ev[he]; if (hv.k === 'hit' && hv.id) { var hm = K.mobById(W, hv.id); if (hm && hm.subT > 0) { out.subHitT = (out.subHitT || 0) + DT; break; } } }
    if (B.atCamp) { town(S, r); B.atCamp = false; B.shopping = false; B.shopT = 0; }
    var kStep = 0, hkStep = 0;
    for (var e = 0; e < W.ev.length; e++) {
      var ev = W.ev[e];
      if (ev.k === 'kill') { kStep++; if (ev.elite) out.elites = (out.elites || 0) + 1; if (ev.hook) hkStep++; if (ev.hook === 2 && out.hookElite == null) out.hookElite = +t.toFixed(1); }
      if (ev.k === 'hook' && out.hookAt == null) out.hookAt = +t.toFixed(1);
      if (ev.k === 'loot' && ev.it.grade >= 2 && out.rareAt == null) out.rareAt = +t.toFixed(1);
      if (ev.k === 'lvup' && !out.lvAt[ev.lv]) out.lvAt[ev.lv] = +(t / 60).toFixed(1);
      if (ev.k === 'region' && ev.r < 6 && S.lv >= C.regions[ev.r].lv[0] && out.regionAt[C.regions[ev.r].id] == null) out.regionAt[C.regions[ev.r].id] = +(t / 60).toFixed(1);   // 권장 레벨이 되고 처음 들어선 때
      if (ev.k === 'boss') { out.bossSeen++; lastBoss = ev.type; out.bossByType[ev.type] = out.bossByType[ev.type] || { seen: 0, kill: 0 }; out.bossByType[ev.type].seen++; }
      if (ev.k === 'bossDown') { out.bossKills++; out.bossByType[ev.type].kill++; }
      if (ev.k === 'dead') out.deaths++;
      if (ev.k === 'subdue') out.subdue = (out.subdue || 0) + 1; if (ev.k === 'contain') out.contain = (out.contain || 0) + 1; if (ev.k === 'escape') { if (ev.why === 'fail') out.capFail = (out.capFail || 0) + 1; else out.subTimeout = (out.subTimeout || 0) + 1; }
      if (ev.k === 'loot') { out.loot = (out.loot || 0) + 1; if (S.bag.length >= C.gear.bag && out.bagFullAt == null) out.bagFullAt = +(t / 60).toFixed(1); }   // 가방 40칸: 장비를 주운 수 → 꽉 차는 데 걸리는 시간
    }
    if (B.shopping) out.walkSec += DT;
    // 저장/불러오기 왕복 (1분마다): 저장 JSON → validate → 다시 JSON 이 같아야 함. 같으면 불러온 것으로 계속 진행
    if (s % (30 * 60) === 0) {
      S.pos = { x: W.p.x, y: W.p.y }; K.saveFog(S, W);
      var j1 = JSON.stringify(S), S2 = K.validate(JSON.parse(j1)), j2 = JSON.stringify(S2);
      if (j1 !== j2) { roundTripFail++; if (roundTripFail < 3) { var di = 0; while (j1[di] === j2[di]) di++; console.log("저장 왕복 다름", cls, seed, (t / 60).toFixed(0), j1.slice(Math.max(0, di - 80), di + 60), "||", j2.slice(Math.max(0, di - 80), di + 60)); } }
      else { roundTrips++; S = S2; W.p.x = S.pos.x; W.p.y = S.pos.y; }
    }
    if (kStep > (out.maxMulti || 0)) out.maxMulti = kStep;
    if (hkStep > out.hookMulti) out.hookMulti = hkStep;
    if (HTRACE && out.hookAt != null && t < out.hookAt + 14 && s % 6 === 0) { var hm2 = W.mobs.filter(function (o) { return o.hook && o.hp > 0; }); console.log(' h', t.toFixed(1), 'hp', Math.round(W.p.hp), 'ult', W.p.ultCd.toFixed(1), 'n', hm2.length, 'd', hm2.map(function (o) { return Math.round(K.dist(o.x, o.y, W.p.x, W.p.y)) + o.st[0]; }).join(' '), 'kill', hkStep); }
    if (out.hookAt != null && out.hookMeet == null && (hkStep || W.ev.some(function (q) { return q.k === 'hit' && q.id && (K.mobById(W, q.id) || {}).hook; }) || W.mobs.some(function (o) { return o.hook && o.hp > 0 && K.dist(o.x, o.y, W.p.x, W.p.y) < 120; }))) out.hookMeet = +t.toFixed(1);   // 조우 = 그 무리를 처음 때리거나 120 안으로 붙음
    if (TRACE2 && t > +opt('--t2', 1500) && t < +opt('--t2', 1500) + 60 && s % 60 === 0) { var nm = K.nearestMob(W, W.p.x, W.p.y, 1e9); console.log(' .', t.toFixed(0), Math.round(W.p.x), Math.round(W.p.y), 'near', nm && nm.type, nm && Math.round(K.dist(nm.x, nm.y, W.p.x, W.p.y)), nm && nm.st, nm && Math.round(nm.x), nm && Math.round(nm.y), 'wander', JSON.stringify(B.wander), 'stuck', B.stuck, B.unstick, 'tile', WD.T[K.tileI(nm.x, nm.y)], 'safe', WD.SAFE[K.tileI(nm.x, nm.y)]); }
    if (TRACE && s % (30 * 60) === 0) console.log('t', (t / 60).toFixed(0), 'lv', S.lv, 'reg', K.regionAt(W.p.x, W.p.y), 'pos', Math.round(W.p.x / TS), Math.round(W.p.y / TS), 'mobs', W.mobs.length, 'kills', S.stats.kills, 'goal', JSON.stringify(B.goal), 'shop', !!B.shopping, 'hp', Math.round(W.p.hp), 'pots', S.pots.hp, 'gold', S.gold);
  }
  void lastBoss;
  out.kpm = +(S.stats.kills / (t / 60)).toFixed(1);
  out.codex = Object.keys(S.codex).length; out.docs = S.docs.length; out.rp = S.rp;
  out.lootPm = +((out.loot || 0) / (t / 60)).toFixed(2); out.bagFillMin = out.lootPm ? +(C.gear.bag / out.lootPm).toFixed(1) : null;
  out.final = { lv: S.lv, w: S.gear.w.enh, a: S.gear.a.enh, wTier: S.gear.w.tier, wGrade: S.gear.w.grade, gold: S.gold, power: K.power(S), kills: S.stats.kills };
  return out;
}

// 강화 기대값 (+n → +n+1 을 해낼 때까지 드는 시도·재료·골드 기대값). 실패하면 한 단계 내려감, +3 아래로는 안 내려감
function enhanceTable(tier) {
  var E = C.enhance, rows = [], cumT = 0, cumM = 0, cumG = 0, fT = [], fM = [], fG = [];
  for (var n = 0; n < E.max; n++) {
    var t = n + 1, p = E.rate[t] / 100, m = E.mats[t], g = E.gold[t] * (tier + 1), down = n - 1 >= 3;
    var backT = down ? fT[n - 1] : 0, backM = down ? fM[n - 1] : 0, backG = down ? fG[n - 1] : 0;
    fT[n] = (1 + (1 - p) * backT) / p; fM[n] = (m + (1 - p) * backM) / p; fG[n] = (g + (1 - p) * backG) / p;
    cumT += fT[n]; cumM += fM[n]; cumG += fG[n];
    rows.push({ to: t, rate: E.rate[t], mats: m, gold: g, expTries: +fT[n].toFixed(2), expMats: +fM[n].toFixed(1), expGold: Math.round(fG[n]), cumTries: +cumT.toFixed(1), cumMats: +cumM.toFixed(1), cumGold: Math.round(cumG) });
  }
  return rows;
}

// --dungeon N: 던전 클리어 시간·성공률 (직업 × 지역 6 × 시드 N, 그 지역 권장 레벨+2 · 일반 +4 무기·갑옷 + 일반 5칸 · 물약 10) + 도전 「모래시계 미궁」
function dgInput(S, W, r, B) {
  var inp = botInput(S, W, r, B), p = W.p, M = W.wd;   // 스킬·물약·한 방·피하기는 필드 봇 그대로, 걷기만 던전 길찾기
  if (inp.dodge || p.dead > 0 || inp.capM) return inp;   // 격리 중·무력화한 것에 다가가는 중엔 필드 봇 그대로
  for (var i = 0; i < W.zones.length; i++) { var z = W.zones[i]; if ((z.k === 'slam' && z.t0 - z.t > 0.5 || z.k === 'efire') && K.dist(z.x, z.y, p.x, p.y) < z.r + 6) { var dx = p.x - z.x, dy = p.y - z.y, l = Math.sqrt(dx * dx + dy * dy) || 1; inp.mx = dx / l; inp.my = dy / l; return inp; } }
  inp.mx = 0; inp.my = 0;
  var near = K.nearestMob(W, p.x, p.y, 170), gx, gy;
  if (near) { var d = K.dist(p.x, p.y, near.x, near.y); if (d <= C.autoAggro * 0.8) return inp; gx = near.x; gy = near.y; }
  else { var g = K.nextGoal(S, W); if (g.x == null) return inp; gx = g.x; gy = g.y; }
  var tx = Math.floor(gx / TS), ty = Math.floor(gy / TS), key = M.id + ':' + tx + ',' + ty;
  B.dgF = B.dgF || {}; var Dd = B.dgF[key] || (B.dgF[key] = G.world.bfs(M, tx, ty));
  var cx0 = Math.floor(p.x / TS), cy0 = Math.floor(p.y / TS), cols = M.cols, best = Dd[cy0 * cols + cx0], bx = cx0, by = cy0;
  if (best <= 1) { var dd = K.dist(p.x, p.y, gx, gy) || 1; inp.mx = (gx - p.x) / dd; inp.my = (gy - p.y) / dd; return inp; }
  [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (q) {
    var nx = cx0 + q[0], ny = cy0 + q[1], j = ny * cols + nx; if (nx < 0 || ny < 0 || nx >= cols || ny >= M.rows) return;
    if (q[0] && q[1] && (M.T[cy0 * cols + nx] >= 10 || M.T[ny * cols + cx0] >= 10)) return;
    if (Dd[j] >= 0 && Dd[j] < best) { best = Dd[j]; bx = nx; by = ny; }
  });
  var vx = (bx + 0.5) * TS - p.x, vy = (by + 0.5) * TS - p.y, vl = Math.sqrt(vx * vx + vy * vy) || 1; inp.mx = vx / vl; inp.my = vy / vl;
  return inp;
}
if (argv.indexOf('--dungeon') >= 0) {
  var ND = parseInt(opt('--dungeon', '6'), 10) || 6, dgres = {};
  function dgRun(cls, tier, sd, ch) {
    var r = mkRng(sd * 97 + tier * 13 + (ch ? 5 : 0)), S = K.newChar(cls, 0), rg = C.regions[tier];
    S.lv = Math.min(C.maxLv, rg.lv[0] + 2); K.unlocked(S).forEach(function (id) { var e = S.equip.indexOf(null); if (S.equip.indexOf(id) < 0 && e >= 0) S.equip[e] = id; });
    // 그 지역에 막 온 보통 장비: 무기·갑옷 일반 +4, 나머지 6칸 일반 (반지·목걸이 없음)
    S.gear.w = K.newItem(S, 'w', tier, 0, r); S.gear.w.enh = 4; S.gear.a = K.newItem(S, 'a', tier, 0, r); S.gear.a.enh = 4;
    ['helm', 'cape', 'glove', 'boots', 'off'].forEach(function (k) { S.gear[k] = K.newItem(S, k, tier, 0, r); });
    S.pots.hp = 10; S.pots.mp = 5;
    var E = K.dgEntrances(), ei = E.findIndex(function (e) { return ch ? e.kind === 'ch' : e.kind === 'field' && e.ri === tier; });
    S.pos = { x: E[ei].x, y: E[ei].y + 50 };
    var W = K.newWorld(S, sd * 29 + tier), B = { lx: 0, ly: 0, stuck: 0, unstick: 0, fightT: 0, noFight: 0, k0: 0 }, res = null, t = 0;
    if (ch && S.lv < C.dungeon.ch.minLv) S.lv = C.dungeon.ch.minLv;
    if (!K.enterDungeon(S, W, ei)) return { win: false, t: 0, why: 'no' };
    while (t < 600 && !res) {
      K.step(S, W, DT, dgInput(S, W, r, B)); t += DT;
      for (var e = 0; e < W.ev.length; e++) if (W.ev[e].k === 'dgEnd') res = W.ev[e];
    }
    return res ? { win: res.win, t: res.t, why: res.why } : { win: false, t: t, why: 'stuck' };
  }
  ['knight', 'mage', 'fairy'].forEach(function (cls) {
    if (ONLY && ONLY !== cls) return;
    var row = {};
    for (var tier = 0; tier < C.regions.length; tier++) {
      var wins = 0, ts = [], why = {};
      for (var sd = 1; sd <= ND; sd++) { var q = dgRun(cls, tier, sd, false); if (q.win) { wins++; ts.push(q.t); } else why[q.why] = (why[q.why] || 0) + 1; }
      row[C.regions[tier].id] = { win: Math.round(wins / ND * 100), medSec: med(ts) != null ? Math.round(med(ts)) : null, fail: why };
    }
    var cw = 0, cts = [], cwhy = {};
    [1, 3, 5].forEach(function (tier) { for (var sd = 1; sd <= ND; sd++) { var q = dgRun(cls, tier, sd, true); if (q.win) { cw++; cts.push(q.t); } else cwhy[q.why] = (cwhy[q.why] || 0) + 1; } });
    row.challenge = { win: Math.round(cw / (ND * 3) * 100), medSec: med(cts) != null ? Math.round(med(cts)) : null, fail: cwhy };
    dgres[cls] = row;
    console.log('던전', C.classes[cls].name, JSON.stringify(row));
  });
  var all = []; Object.keys(dgres).forEach(function (c) { C.regions.forEach(function (rg) { all.push(dgres[c][rg.id]); }); });
  console.log('필드 던전 전체: 성공', Math.round(all.reduce(function (a, x) { return a + x.win; }, 0) / all.length) + '%', '· 클리어 시간 중앙', med(all.map(function (x) { return x.medSec; })) + '초');
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ version: C.version, dungeon: dgres }, null, 1));
  process.exit(0);
}
// --tiers [시드 수=4]: 격리 경보 1~5 단계별 사냥 (직업 × 단계 × 시드). Lv 26 · 그 지역 희귀 +5 무기·갑옷 · 물약 30 · 사냥 4분
//   잰 것: 분당 처치 · 분당 경험치 · 분당 골드 · 쓰러짐 · 화면(가로 1067×600 논리 화면) 안 몬스터 수 평균·최대
if (argv.indexOf('--tiers') >= 0) {
  var NT = parseInt(opt('--tiers', '4'), 10) || 4, tres = {};
  ['knight', 'mage', 'fairy'].forEach(function (cls) {
    tres[cls] = {};
    for (var al = 1; al <= C.alert.length; al++) {
      var acc0 = { kpm: 0, epm: 0, gpm: 0, deaths: 0, onAvg: 0, onMax: 0, chain: 0 };
      for (var sd = 1; sd <= NT; sd++) {
        var r = mkRng(sd * 613 + al * 41), S = K.newChar(cls, 0); S.lv = 26; S.alert = al;
        var ri = 3; S.gear.w = { id: 1, slot: 'w', tier: ri, grade: 2, enh: 5, af: [] }; S.gear.a = { id: 2, slot: 'a', tier: ri, grade: 2, enh: 5, af: [] }; S.pots.hp = 30; S.pots.mp = 30; S.equip = [null, null, null, null]; G.core.unlocked(S).forEach(function (id, i) { if (i < 4) S.equip[i] = id; });
        var sd0 = C.regions[ri].seed; S.pos = { x: sd0[0] * TS, y: sd0[1] * TS };
        var W = K.newWorld(S, sd * 29 + al), B = { lx: 0, ly: 0, stuck: 0, unstick: 0, fightT: 0, noFight: 0, k0: 0 }, t = 0, e0 = 0, g0 = S.gold, k0 = S.stats.kills, on = 0, onN = 0, onMax = 0, ch = 0, expSum = 0;
        while (t < 240) {
          var inp = botInput(S, W, r, B); inp.mx = inp.mx || 0; inp.my = inp.my || 0;
          var nm = K.nearestMob(W, W.p.x, W.p.y, 400); if (nm) inp.aim = { x: nm.x, y: nm.y };
          if (cls === 'mage' && nm && Math.floor(t * 30) % 45 === 0) inp.dodge = true;   // 마법사: 무리 쪽으로 순간이동
          K.step(S, W, DT, inp); t += DT;
          W.ev.forEach(function (e) { if (e.k === 'kill') expSum += e.exp || 0; if (e.k === 'chainBoom') ch++; });
          if (Math.floor(t * 30) % 15 === 0) { var c = 0; W.mobs.forEach(function (o) { if (o.hp > 0 && Math.abs(o.x - W.p.x) < 534 && Math.abs(o.y - W.p.y) < 300) c++; }); on += c; onN++; if (c > onMax) onMax = c; }
        }
        acc0.kpm += (S.stats.kills - k0) / 4; acc0.epm += expSum / 4; acc0.gpm += (S.gold - g0) / 4; acc0.deaths += S.stats.deaths; acc0.onAvg += on / Math.max(1, onN); acc0.onMax = Math.max(acc0.onMax, onMax); acc0.chain += ch / 4;
      }
      var o2 = {}; for (var k2 in acc0) o2[k2] = k2 === 'onMax' ? acc0[k2] : +(acc0[k2] / NT).toFixed(1);
      tres[cls]['t' + al] = o2;
    }
    console.log('격리 경보', C.classes[cls].name, JSON.stringify(tres[cls]));
  });
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ version: C.version, tiers: tres }, null, 1));
  process.exit(0);
}
// --daily: 오늘의 보스 승률 (직업 × 레벨 5·12·20·28 × 변형 4 × 시드 8). 장비 = 그 레벨 지역 희귀 +5, 물약 10
if (argv.indexOf('--daily') >= 0) {
  var dres = {};
  ['knight', 'mage', 'fairy'].forEach(function (cls) {
    dres[cls] = {};
    [5, 12, 20, 28].forEach(function (L) {
      var win = 0, n = 0, tsum = 0;
      C.daily.mods.forEach(function (mod, mi) {
        for (var sd = 1; sd <= 8; sd++) {
          var r = mkRng(sd * 31 + mi * 7 + L), S = K.newChar(cls, 0); S.lv = L; var tr = K.bestRegion(S);
          S.gear.w = { id: 1, slot: 'w', tier: tr, grade: 1, enh: 5 }; S.gear.a = { id: 2, slot: 'a', tier: tr, grade: 1, enh: 5 }; S.pots.hp = 10; S.pots.mp = 5;
          for (var pk = 0; pk < Math.floor(L / 5); pk++) S.picks.push(K.pickOptions(S, pk)[sd % 2]);
          var sp = K.stonePx(); S.pos = { x: sp.x, y: sp.y + 30 };
          var W = K.newWorld(S, sd * 17), info = K.dailyInfo('2027-01-0' + (1 + (sd % 9))); info.mod = mod;
          K.startDaily(S, W, info); var B = { lx: 0, ly: 0, stuck: 0, unstick: 0, fightT: 0, noFight: 0, k0: 0 }, res = null, t = 0;
          while (t < C.daily.time + 2 && !res) {
            var inp = botInput(S, W, r, B); inp.mx = inp.mx || 0; inp.my = inp.my || 0;
            // 돌 둘레를 벗어나지 않게 (사람도 그렇게 함)
            var dsp = K.dist(W.p.x, W.p.y, sp.x, sp.y); if (dsp > 300) { inp.mx = (sp.x - W.p.x) / dsp; inp.my = (sp.y - W.p.y) / dsp; }
            K.step(S, W, DT, inp); t += DT;
            W.ev.forEach(function (e) { if (e.k === 'arenaEnd') res = e; });
          }
          n++; if (res && res.win) { win++; tsum += t; }
        }
      });
      dres[cls]['lv' + L] = { win: +(win / n).toFixed(2), avgSec: win ? Math.round(tsum / win) : null };
    });
    console.log('오늘의 보스', C.classes[cls].name, JSON.stringify(dres[cls]));
  });
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ version: C.version, daily: dres }, null, 1));
  process.exit(0);
}
function med(a) { a = a.filter(function (x) { return x != null; }).sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor(a.length / 2)] : null; }
// --enhcheck: 강화 확률 표시(enhCost.rate, 화면에 쓰는 값) = 실제 (단계마다 1만 회), +3 아래로 안 내려감, 골드·재료 모자라면 막힘
if (argv.indexOf('--enhcheck') >= 0) {
  var rr = mkRng(4242), rowsE = [], okAll = true;
  for (var to = 1; to <= C.enhance.max; to++) {
    var S0 = K.newChar('knight', 0), succ = 0, below = 0, minAfter = 99, shown = null;
    for (var n = 0; n < 10000; n++) {
      S0.gear.w.enh = to - 1; var c = K.enhCost(S0.gear.w); shown = c.rate; S0.mats = c.mats; S0.gold = c.gold;
      var res = K.enhance(S0, 'w', rr());
      if (res.ok) succ++; else { minAfter = Math.min(minAfter, res.to); if (res.to < Math.min(3, to - 1) || res.to < to - 2) below++; }
    }
    var real = succ / 100, ok = Math.abs(real - shown) <= 1.5 && below === 0 && (to > 4 || minAfter === 99 || minAfter >= 3);
    okAll = okAll && ok;
    rowsE.push({ to: to, shown: shown, real: real, failTo: minAfter === 99 ? null : minAfter, ok: ok });
    console.log(' +' + (to - 1) + '→+' + to, '표시', shown + '%', '실제', real.toFixed(2) + '%', '실패 시', minAfter === 99 ? '-' : '+' + minAfter, ok ? 'OK' : 'FAIL');
  }
  var S1 = K.newChar('knight', 0); S1.gear.w.enh = 5; var c1 = K.enhCost(S1.gear.w);
  S1.mats = c1.mats - 1; S1.gold = 99999; var eM = K.enhance(S1, 'w', 0).err;
  S1.mats = 99; S1.gold = c1.gold - 1; var eG = K.enhance(S1, 'w', 0).err;
  var blocked = eM === 'mats' && eG === 'gold' && S1.gear.w.enh === 5 && S1.mats === 99 && S1.gold === c1.gold - 1;
  console.log('재료 모자람 →', eM, '· 골드 모자람 →', eG, '· 아무것도 안 바뀜', blocked ? 'OK' : 'FAIL');
  if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify({ version: C.version, tries: 10000, rows: rowsE, blocked: blocked, ok: okAll && blocked }, null, 1)); }
  process.exit(okAll && blocked ? 0 : 1);
}
// --first10 [시드 수=40]: 처음 하는 사람의 첫 10분. 화면 위 「다음 목표」(K.nextGoal)를 따라감: 대장간 안내가 뜨면 쉼터로 가서 강화
function atkWith(S, enh) { var w = S.gear.w, e0 = w.enh; w.enh = enh; var a = K.stats(S).atk; w.enh = e0; return a; }
function runFirst10(cls, seed) {
  var r = mkRng(seed * 104729 + 3), S = K.newChar(cls, 0), t = 0, o = { firstKill: null, firstDrop: null, firstMat: null, lv2: null, forgeHint: null, plus3: null, lv10min: 0, bossTry: null, bossClear: null, ttkCut: null, openFx: null, deaths: 0, enhFails: 0, tries: 0, wins: 0, fightSec: [] };
  var bossT0 = null;
  var W = K.newWorld(S, seed * 977), B = { lx: 0, ly: 0, stuck: 0, unstick: 0, shopT: 0, fightT: 0, noFight: 0, k0: 0 };
  var bossNear = false;
  for (var s = 0; t < 600; s++) {
    var pend = K.pendingPick(S); if (pend >= 0) K.choose(S, K.pickOptions(S, pend)[r() < 0.5 ? 0 : 1]);
    var g = K.nextGoal(S, W);
    if (g.id === 'forge' && o.forgeHint == null) o.forgeHint = t;
    if (!B.shopping && W.p.dead <= 0 && W.boss.state !== 'alive' && (g.id === 'forge' || S.pots.hp < 2)) { B.shopping = true; B.campI = g.id === 'forge' ? g.camp : K.nearestCamp(W.p.x, W.p.y).i; }
    K.step(S, W, DT, botInput(S, W, r, B)); t += DT;
    if (B.atCamp) {
      var e0 = S.stats.enhTries, w0 = S.gear.w.enh; town(S, r); B.atCamp = false; B.shopping = false;
      if (S.gear.w.enh < w0) o.enhFails++;
    }
    for (var e = 0; e < W.ev.length; e++) {
      var ev = W.ev[e];
      if (ev.k === 'kill' && o.firstKill == null) o.firstKill = t;
      if (ev.k === 'kill' && o.firstDrop == null && (ev.gold > 0 || ev.mats > 0 || ev.gear)) o.firstDrop = t;
      if (ev.k === 'kill' && o.firstMat == null && ev.mats > 0) o.firstMat = t;
      if (ev.k === 'lvup' && ev.lv === 2 && o.lv2 == null) o.lv2 = t;
      if (ev.k === 'boss') { o.tries++; bossT0 = t; if (o.bossTry == null) o.bossTry = t; }
      if (ev.k === 'bossDown') { o.wins++; o.fightSec.push(t - bossT0); }
      if (ev.k === 'bossDown' && o.bossClear == null) o.bossClear = t;
      if (ev.k === 'open' && o.openFx == null) o.openFx = t;
      if (ev.k === 'dead') o.deaths++;
    }
    if (o.plus3 == null && S.gear.w.enh >= 3) { o.plus3 = t; o.ttkCut = +(1 - atkWith(S, 0) / atkWith(S, 3)).toFixed(3); }
  }
  o.lv10min = S.lv; o.w = S.gear.w.enh; o.a = S.gear.a.enh; o.mats = S.mats; o.gold = S.gold; o.kills = S.stats.kills;
  return o;
}
if (argv.indexOf('--first10') >= 0) {
  var NS = parseInt(opt('--first10', '40'), 10) || 40, f10 = {};
  var pct = function (a, f) { return Math.round(a.filter(f).length / a.length * 100); };
  (ONLY ? [ONLY] : ['knight', 'mage', 'fairy']).forEach(function (cls) {
    var rs = []; for (var sd = 1; sd <= NS; sd++) rs.push(runFirst10(cls, sd));
    var m = function (k) { return med(rs.map(function (x) { return x[k]; })); };
    var lvs = {}; rs.forEach(function (x) { lvs[x.lv10min] = (lvs[x.lv10min] || 0) + 1; });
    f10[cls] = { n: NS, firstKillSec: m('firstKill'), firstDropSec: m('firstDrop'), firstMatSec: m('firstMat'), lv2Sec: m('lv2'), lvAt10: lvs, lv5to6: pct(rs, function (x) { return x.lv10min >= 5 && x.lv10min <= 6; }),
      forgeHintSec: m('forgeHint'), forgeHint3min: pct(rs, function (x) { return x.forgeHint != null && x.forgeHint <= 180; }), plus3by10: pct(rs, function (x) { return x.plus3 != null; }), plus3Sec: m('plus3'),
      ttkCut: m('ttkCut'), failsBelow3: rs.reduce(function (a, x) { return a + x.enhFails; }, 0), bossTry: pct(rs, function (x) { return x.bossTry != null; }), bossClear: pct(rs, function (x) { return x.bossClear != null; }),
      bossFirstSec: m('bossTry'), bossTries: rs.reduce(function (a, x) { return a + x.tries; }, 0), bossWinPerTry: Math.round(rs.reduce(function (a, x) { return a + x.wins; }, 0) / Math.max(1, rs.reduce(function (a, x) { return a + x.tries; }, 0)) * 100),
      bossFightSec: med([].concat.apply([], rs.map(function (x) { return x.fightSec; }))), openFx: pct(rs, function (x) { return x.openFx != null; }), deaths: m('deaths'), kills: m('kills') };
    console.log(C.classes[cls].name, JSON.stringify(f10[cls]));
  });
  var bc = Object.keys(f10).map(function (c) { return f10[c].bossWinPerTry; });
  console.log('초원 대장 도전당 클리어 직업 격차', Math.max.apply(null, bc) - Math.min.apply(null, bc), 'pp');
  if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify({ version: C.version, first10: f10 }, null, 1)); }
  process.exit(0);
}
// --hook [시드 수=20]: v0.5 첫 90초 훅. 새 캐릭터 5분: 매복 무리 조우(90초 안) · 그 무리 한 걸음에 8마리+ · 5분 안 영웅(노랑) 이상 줍기
if (argv.indexOf('--hook') >= 0) {
  var NH = parseInt(opt('--hook', '20'), 10) || 20, hres = {}; var HSEED = opt('--hseed', null);
  (ONLY ? [ONLY] : ['knight', 'mage', 'fairy']).forEach(function (cls) {
    var rs = []; for (var i = 0; i < NH; i++) { if (HSEED && 1000 + i !== +HSEED) continue; rs.push(runChar(cls, 1000 + i, 5)); }
    var pc = function (f) { return Math.round(rs.filter(f).length / rs.length * 100); };
    hres[cls] = { n: NH, meet90: pc(function (x) { return x.hookMeet != null && x.hookMeet <= 90; }), multi8: pc(function (x) { return x.hookMulti >= 8; }), rare5: pc(function (x) { return x.rareAt != null && x.rareAt <= 300; }),
      hookAtMed: med(rs.map(function (x) { return x.hookAt; })), meetMed: med(rs.map(function (x) { return x.hookMeet; })), meetMax: Math.max.apply(null, rs.map(function (x) { return x.hookMeet == null ? 999 : x.hookMeet; })),
      multiMin: Math.min.apply(null, rs.map(function (x) { return x.hookMulti; })), multiMed: med(rs.map(function (x) { return x.hookMulti; })), eliteMed: med(rs.map(function (x) { return x.hookElite; })), rareMed: med(rs.map(function (x) { return x.rareAt; })), deaths: rs.reduce(function (a, x) { return a + x.deaths; }, 0) };
    hres[cls].miss = rs.filter(function (x) { return !(x.hookMeet != null && x.hookMeet <= 90) || x.hookMulti < 8 || !(x.rareAt != null && x.rareAt <= 300); }).map(function (x) { return { seed: x.seed, meet: x.hookMeet, multi: x.hookMulti, rare: x.rareAt, elite: x.hookElite }; });
    console.log(C.classes[cls].name, JSON.stringify(hres[cls]));
  });
  if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify({ version: C.version, hook: hres }, null, 1)); }
  process.exit(0);
}
var classes = ONLY ? [ONLY] : ['knight', 'mage', 'fairy'], all = {};
function med_(a) { a = a.filter(function (x) { return x != null; }).sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor(a.length / 2)] : null; }
classes.forEach(function (cls) {
  var runs = [];
  for (var i = 0; i < N; i++) runs.push(runChar(cls, i + 1));
  var seen = 0, kill = 0, byType = {};
  runs.forEach(function (x) { seen += x.bossSeen; kill += x.bossKills; for (var k in x.bossByType) { byType[k] = byType[k] || { seen: 0, kill: 0 }; byType[k].seen += x.bossByType[k].seen; byType[k].kill += x.bossByType[k].kill; } });
  var reg = {}; C.regions.forEach(function (rg) { reg[rg.id] = med(runs.map(function (x) { return x.regionAt[rg.id]; })); });
  var sum = {
    lv5: med(runs.map(function (x) { return x.lvAt[5]; })), lv10: med(runs.map(function (x) { return x.lvAt[10]; })), lv15: med(runs.map(function (x) { return x.lvAt[15]; })),
    lv20: med(runs.map(function (x) { return x.lvAt[20]; })), lv25: med(runs.map(function (x) { return x.lvAt[25]; })),
    region: reg, finalLv: med(runs.map(function (x) { return x.final.lv; })), deaths: med(runs.map(function (x) { return x.deaths; })),
    bossSeen: seen, bossKills: kill, bossRate: seen ? +(kill / seen).toFixed(2) : null, byType: byType,
    enhW: med(runs.map(function (x) { return x.final.w; })), enhA: med(runs.map(function (x) { return x.final.a; })), shopWalkMin: med(runs.map(function (x) { return +(x.walkSec / 60).toFixed(1); })),
    kpm: med(runs.map(function (x) { return x.kpm; })), maxMulti: Math.max.apply(null, runs.map(function (x) { return x.maxMulti || 0; })), elites: med(runs.map(function (x) { return x.elites || 0; })),
    subHitT: +runs.reduce(function (a2, x) { return a2 + (x.subHitT || 0); }, 0).toFixed(1), subdue: med(runs.map(function (x) { return x.subdue || 0; })), contain: med(runs.map(function (x) { return x.contain || 0; })), capFail: med(runs.map(function (x) { return x.capFail || 0; })), subTimeout: med(runs.map(function (x) { return x.subTimeout || 0; })), codex: med(runs.map(function (x) { return x.codex; })), docs: med(runs.map(function (x) { return x.docs; })),
    lootPm: med(runs.map(function (x) { return x.lootPm; })), bagFillMin: med(runs.map(function (x) { return x.bagFillMin; }))
  };
  all[cls] = { summary: sum, runs: runs };
  console.log(C.classes[cls].name.padEnd(4), 'Lv5', sum.lv5, '· Lv10', sum.lv10, '· Lv15', sum.lv15, '· Lv20', sum.lv20, '· Lv25', sum.lv25, '분 · ' + MIN + '분 뒤 Lv', sum.finalLv, '· 쓰러짐', sum.deaths,
    '\n     지역 첫 도착(분)', JSON.stringify(reg), '\n     보스', kill + '/' + seen, JSON.stringify(byType), '· 강화 무기+' + sum.enhW, '갑옷+' + sum.enhA, '· 쉼터 오가기', sum.shopWalkMin, '분', '\n     1분당 처치', sum.kpm, '· 한 걸음(광역 한 방) 최대 처치', sum.maxMulti, '· 정예 처치', sum.elites, '\n     장비 줍기', sum.lootPm, '개/분 → 가방 ' + C.gear.bag + '칸이 비었을 때부터 꽉 차기까지', sum.bagFillMin, '분 (쉼터에서 안 팔면)', '\n     격리: 무력화', sum.subdue, '· 가둠', sum.contain, '· 실패(탈출)', sum.capFail, '· 시간 끝(탈출)', sum.subTimeout, '· 무력화 정예를 때린 시간(합, 초)', sum.subHitT, '· 기록', sum.codex + '/' + G.LORE.entities.length, '종 · 문서', sum.docs + '/' + G.LORE.docs.length);
});
console.log('\n저장/불러오기 왕복 (1분마다 JSON → validate → JSON 같음)', roundTrips + '번 같음 · ' + roundTripFail + '번 다름');
var table = [0, 3].map(enhanceTable);
console.log('\n강화 기대값 (초원 장비, 시도·재료·골드)');
table[0].forEach(function (r) { console.log(' +' + (r.to - 1) + '→+' + r.to, r.rate + '%', '기대 시도', r.expTries, '재료', r.expMats, '골드', r.expGold, '| 누적 시도', r.cumTries, '재료', r.cumMats); });
if (JSON_OUT) {
  fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true });
  var slim = {}; classes.forEach(function (c) { slim[c] = { summary: all[c].summary, runs: all[c].runs.map(function (x) { return { seed: x.seed, lvAt: x.lvAt, regionAt: x.regionAt, deaths: x.deaths, boss: x.bossKills + '/' + x.bossSeen, final: x.final }; }) }; });
  fs.writeFileSync(JSON_OUT, JSON.stringify({ version: C.version, minutes: MIN, perClass: N, saveRoundTrip: { same: roundTrips, diff: roundTripFail }, classes: slim, enhance: { meadow: table[0], cave: table[1] } }, null, 1));
  console.log('저장:', JSON_OUT);
}

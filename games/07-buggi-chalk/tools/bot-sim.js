/* 7번 봇 (출처: games/05-block-jigsaw/tools/bot-sim.js 의 vm 올리기 방식 참고). node vm 에 config/core/daily 를 올려 게임 규칙 그대로 쓴다.
 * v0.3: 정해 둔 길 3종(wave 평범한 물결·짧음 · s S자 · zig 지그재그·김) × 봇 2종(처음 · 보통) × 오늘의 비 예보 365일 시드.
 *   처음 봇 = 처음 하는 사람의 첫 판 규칙(firstTime) + 늦게 고침(3초) + 흰·빨강만 + 별은 모두 반짝 별.
 *   보통 봇 = 2초 뒤 고침 + 빨강·파랑 번갈아 + 큰 별 섞음.
 *   --fast : 보통 봇 클리어·점수·축별 고르기만 (밸런스 탐색용). --cfg "G.CONFIG.x=…" 로 수치 바꿔 보기.
 * 봇 = 「처음 하는 사람」 흉내: 그리기 단계에 분필 끝(●)에서 정해 둔 길을 따라 긋고(끊긴 곳은 다음 남은 길까지 이어 붙임),
 *   별은 길 옆 정해 둔 자리에 순서대로, 비 예고는 피하지 않는다. 비가 지우면 react 초 뒤에 고친다.
 *   크레용: 웨이브 2~3 빨강, 4~ 빨강·파랑 번갈아.
 * 확인: 판이 끝남 · NaN 없음 · 비 뒤 살아 있는 길 > 0 · 예고 원 = 실제 비 원 · 지운 칸이 모두 원 안/원 안에 산 칸 없음 · 반환 분필 = 지운 칸 값 · 클리어율.
 * 실행: node games/07-buggi-chalk/tools/bot-sim.js [--days 365] [--from 2027-01-01] [--json docs/bot/chalk-bot.json] */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var DIR = path.resolve(__dirname, '..');
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var DAYS = +arg('--days', 365), FROM = arg('--from', '2027-01-01'), JSON_OUT = arg('--json', null);
var ctx = { console: console, Math: Math, Date: Date, JSON: JSON }; ctx.globalThis = ctx; vm.createContext(ctx);
['config.js', 'core.js', 'daily.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(DIR, 'js', f), 'utf8'), ctx, { filename: f });
  if (f === 'config.js' && arg('--cfg', null)) vm.runInContext(arg('--cfg'), ctx);   // 밸런스 실험: --cfg "G.CONFIG.hp=2"
});
var G = ctx.G, C = G.CONFIG, K = G.core, D = G.daily;
var SP = C.spawn, HM = C.home;

var DESIGNS = {
  wave: [[SP.x, SP.y], [100, 250], [170, 380], [240, 250], [300, 360], [HM.x, HM.y]],
  s: [[SP.x, SP.y], [70, 170], [170, 150], [190, 300], [150, 460], [280, 480], [310, 380], [HM.x, HM.y]],
  zig: [[SP.x, SP.y], [80, 160], [130, 470], [190, 160], [250, 470], [300, 200], [HM.x, HM.y]]
};
function densify(wp) {
  var out = [], s = [0];
  for (var i = 0; i < wp.length - 1; i++) {
    var a = wp[i], b = wp[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 4));
    for (var k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  out.push(wp[wp.length - 1]);
  return out;
}
function nearestIdx(line, x, y, from) { var bi = from || 0, bd = 1e9; for (var i = from || 0; i < line.length; i++) { var d = Math.hypot(line[i][0] - x, line[i][1] - y); if (d < bd) { bd = d; bi = i; } } return bi; }

function botDraw(st, line, prog, bot) {
  // 분필 끝에서 다음 남은 길(또는 집)까지 정해 둔 선을 따라 한 획
  var guard = 0;
  while (!st.complete && st.chalk > 3 && guard++ < 6) {
    var e = K.endPoint(st), i0 = nearestIdx(line, e.x, e.y, 0);
    var pts = st.path.pts, seg = st.path.seg, j = -1;
    for (var q = st.b + 1; q < pts.length; q++) if ((q < seg.length && seg[q].alive) || (seg[q - 1] && seg[q - 1].alive)) { j = q; break; }
    var i1 = j > 0 ? nearestIdx(line, pts[j].x, pts[j].y, i0) : line.length - 1;
    var col = bot === 'first' ? (st.wave >= 3 ? 'r' : 'w') : st.wave >= 4 ? (prog.n++ % 2 ? 'b' : 'r') : st.wave >= 2 ? 'r' : 'w';
    if (!K.strokeBegin(st, e.x, e.y, col)) return;
    var r = true;
    for (var k = i0 + 2; k <= i1 && r !== 'home'; k += 2) r = K.strokeAdd(st, line[k][0], line[k][1]);
    if (j > 0 && r !== 'home') r = K.strokeAdd(st, pts[j].x, pts[j].y);
    if (r !== 'home') K.strokeEnd(st);
    if (st.b === 0 && st.chalk <= 3) return;
  }
}
function botTurrets(st, line, prog, bot) {
  var spots = [];
  for (var f = 0.12; f < 0.95; f += 0.07) { var i = Math.floor(line.length * f); spots.push(i); }
  var tries = 0;
  while (st.tokens > 0 && tries++ < 60) {
    var i = spots[prog.t % spots.length], a = line[Math.min(line.length - 1, i + 2)], b = line[Math.max(0, i - 2)];
    var nx = -(a[1] - b[1]), ny = a[0] - b[0], nl = Math.hypot(nx, ny) || 1, side = prog.t % 2 ? 1 : -1;
    var x = line[i][0] + nx / nl * 26 * side, y = line[i][1] + ny / nl * 26 * side;
    var type = bot !== 'first' && prog.placed % 3 === 1 ? 'big' : 'basic';
    var r = K.placeTurret(st, Math.round(x), Math.round(y), type);
    prog.t++;
    if (r === 'ok') prog.placed++;
  }
}
var NUMS = ['hp', 'chalk', 'kills', 'time', 'score'];
var TOTAL = C.waveMobs.reduce(function (a, b) { return a + b; }, 0);
function play(seed, design, opt) {
  opt = opt || {};
  var bot = opt.bot || 'normal';
  var st = K.newGame(seed, { firstTime: bot === 'first' }), line = densify(DESIGNS[design]), prog = { n: 0, t: 0, placed: 0 };
  var issues = [], forecasts = {}, dt = 1 / 30, react = -1, frames = 0, picked = [], axes = [];
  while (!st.over && frames++ < 30 * 600) {
    if (st.phase === 'pick') {   // 3택1: 평범 = 아무거나(시드 난수, 사람마다 다름) · atk/path/rain = 그 축만 (카드 자리는 섞여 있음)
      var cards = st.pick.cards, ix;
      if (cards.map(function (q) { return q.axis; }).sort().join() !== 'atk,path,rain') issues.push('카드 축 ' + cards.map(function (q) { return q.axis; }).join());
      if (opt.pick) ix = cards.map(function (q) { return q.axis; }).indexOf(opt.pick);
      else ix = Math.floor(K.rng((seed ^ 0x1234567) + st.wave * 31 + (bot === 'first' ? 7 : 0))() * 3);
      picked.push(cards[ix].id); axes.push(cards[ix].axis);
      if (!K.choose(st, ix)) { issues.push('고르기 실패'); break; }
      var fp = K.forecast(st); if (fp.list.length) forecasts[fp.wave] = JSON.stringify(fp.list);   // 「작은 우산」이면 예고 원이 바로 작아짐
      continue;
    }
    if (st.phase === 'draw' && st.t === 0) {
      var fc = K.forecast(st); if (fc.list.length && fc.wave > st.wave) forecasts[fc.wave] = JSON.stringify(fc.list);
      if (fc.list.length && fc.wave === st.wave && !forecasts[fc.wave]) forecasts[fc.wave] = JSON.stringify(fc.list);
      botDraw(st, line, prog, bot); botTurrets(st, line, prog, bot);
      if (opt.trace) console.log('w' + st.wave + ' 집까지 ' + st.complete + ' 길 ' + Math.round(K.runLen(st)) + '/' + Math.round(K.aliveLen(st)) + ' 분필 ' + Math.round(st.chalk) + '/' + Math.round(st.chalkMax) + ' ♥' + st.hp + ' 처치 ' + st.kills + ' t ' + st.time.toFixed(1));
      K.go(st);
    }
    var nRain = st.rainLog.length;
    K.step(st, dt);
    if (st.rainLog.length > nRain) {
      var L = st.rainLog[st.rainLog.length - 1];
      if (forecasts[L.wave] !== JSON.stringify(L.list)) issues.push('예고≠실제 w' + L.wave);
      var sum = L.erased.reduce(function (a, e) { return a + e.paid; }, 0);
      if (Math.abs((L.chalkAfter - L.chalkBefore) - sum) > 1e-6 || Math.abs(L.back - sum) > 1e-6) issues.push('반환 틀림 w' + L.wave);
      L.erased.forEach(function (e) { if (!K.inRain(L.list, e.x, e.y)) issues.push('원 밖을 지움'); });
      var P = st.path; for (var i = 0; i < P.seg.length; i++) if (P.seg[i].alive && K.inRain(L.list, (P.pts[i].x + P.pts[i + 1].x) / 2, (P.pts[i].y + P.pts[i + 1].y) / 2)) issues.push('원 안에 남음');
      if (!(K.aliveLen(st) > 0)) issues.push('비 뒤 길 0 w' + L.wave);
      react = opt.react != null ? opt.react : bot === 'first' ? 3 : 2;
    }
    if (react >= 0) { react -= dt; if (react < 0) botDraw(st, line, prog, bot); }
    NUMS.forEach(function (k) { if (typeof st[k] !== 'number' || !isFinite(st[k])) issues.push('NaN ' + k); });
    st.events.length = 0;
  }
  if (!st.over) issues.push('안 끝남');
  if (st.over && !st.win && (!st.waveLog.length || st.waveLog[st.waveLog.length - 1].wave !== st.wave)) issues.push('진 웨이브 기록 없음');
  if (st.win && picked.length !== C.pickAfter.length) issues.push('3택1 횟수 ' + picked.length);
  if (st.over && st.score !== st.kills + st.hp * C.hpBonus + st.chalkBonus) issues.push('점수 공식');
  return { win: st.win, score: st.score, hp: st.hp, kills: st.kills, wave: st.wave, time: st.time, firstKill: st.firstKillAt, chalk: K.chalkPct(st), bonus: st.chalkBonus, wet: st.wetCount,
    perfect: st.win && st.hp === C.hp && st.kills === TOTAL, issues: issues, rains: st.rainLog.length, picked: picked, axes: axes,
    entry: st.rainLog.some(function (L) { return L.erased.some(function (e) { return Math.hypot(e.x - SP.x, e.y - SP.y) < 22 || Math.hypot(e.x - HM.x, e.y - HM.y) < 26; }); }) };
}

function addDays(d, n) { var t = Date.parse(d + 'T12:00:00+09:00') + n * 86400000; return D.kstDate(t); }
var FAST = args.indexOf('--fast') >= 0;
if (arg('--trace', null)) { var tr = arg('--trace').split(','), rr = play(D.seedFor(tr[0]), tr[1], { bot: tr[2] || 'normal', trace: true }); console.log(JSON.stringify({ win: rr.win, score: rr.score, hp: rr.hp, kills: rr.kills, time: rr.time, picked: rr.picked })); process.exit(0); }
var out = { days: DAYS, from: FROM, cfg: arg('--cfg', null), designs: {}, pickPolicy: {} };
function med(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }
if (!FAST) {
  // 굴뚝 입구·집 문 금지 구역: 365일 시드 × 웨이브 6 비 원이 입구·문 반경을 덮는지
  var entryHit = 0;
  for (var di = 0; di < DAYS; di++) { var pl = K.plan(D.seedFor(addDays(FROM, di))); pl.rain.forEach(function (list) { list.forEach(function (o) { if (Math.hypot(o.x - SP.x, o.y - SP.y) < o.r + 20 || Math.hypot(o.x - HM.x, o.y - HM.y) < o.r + 24) entryHit++; }); }); }
  out.rainEntryHits = entryHit;
  console.log('비 원이 굴뚝 입구·집 문 덮음: ' + entryHit + '건 (365일)');
  var pa = K.newGame(D.seedFor('2027-01-05')), pb = K.newGame(D.seedFor('2027-01-05'));
  out.pickSame = JSON.stringify(K.pickCards(pa, 2)) === JSON.stringify(K.pickCards(pb, 2)) && JSON.stringify(K.pickCards(pa, 4)) === JSON.stringify(K.pickCards(pb, 4));
  console.log('3택1 같은 시드 같은 카드: ' + (out.pickSame ? 'OK' : 'FAIL') + ' ' + K.pickCards(pa, 2).map(function (c) { return c.id; }).join('/'));
}
var drawAll = C.drawSecFirst + C.drawSec * (C.waves - 1);
var BOTS = arg('--bots', null) ? arg('--bots').split(',') : FAST ? ['normal'] : ['normal', 'first'];
['wave', 's', 'zig'].forEach(function (dz) {
  out.designs[dz] = {};
  BOTS.forEach(function (bot) {
    var wins = 0, perfect = 0, scores = [], bonus = [], issues = 0, samples = [], times = [], fk = [], waves = [0, 0, 0, 0, 0, 0, 0], wet = [];
    for (var i = 0; i < DAYS; i++) {
      var date = addDays(FROM, i), seed = D.seedFor(date), r = play(seed, dz, { bot: bot });
      if (r.win) wins++; if (r.perfect) perfect++;
      scores.push(r.score); bonus.push(r.bonus); times.push(r.time); fk.push(r.firstKill); wet.push(r.wet); waves[r.win ? 6 : r.wave - 1]++;
      if (r.entry) r.issues.push('입구 지워짐');
      if (r.issues.length) { issues++; if (samples.length < 5) samples.push(date + ': ' + r.issues.slice(0, 4).join(', ')); }
    }
    var top = Math.max.apply(null, scores), tie = scores.filter(function (x) { return x === top; }).length, lost = DAYS - wins;
    var o = { clear: +(wins / DAYS * 100).toFixed(1), perfect: +(perfect / DAYS * 100).toFixed(1), topScore: top, topTie: +(tie / DAYS * 100).toFixed(1),
      scoreMedian: med(scores), bonusMedian: med(bonus), wetMedian: med(wet), timeMedian: +med(times).toFixed(1), humanTimeMedian: +(med(times) + drawAll).toFixed(1), humanTimeMax: +(Math.max.apply(null, times) + drawAll).toFixed(1),
      firstKillMax: +Math.max.apply(null, fk).toFixed(2), lostAtWave: waves.slice(0, 6), w6ShareOfLosses: lost ? +(waves[5] / lost * 100).toFixed(1) : 0, cleared: waves[6], issueDays: issues, samples: samples };
    out.designs[dz][bot] = o;
    console.log((dz + ' ' + bot).padEnd(12) + ' 클리어 ' + o.clear + '% · 만점(전부 처치+♥3) ' + o.perfect + '% · 최고점 ' + top + ' 동점 ' + o.topTie + '% · 점수 중앙 ' + o.scoreMedian + ' (절약 +' + o.bonusMedian + ') · 💧중앙 ' + o.wetMedian +
      ' · 판 시간 중앙 ' + o.humanTimeMedian + 's(최대 ' + o.humanTimeMax + ') · 진 웨이브 ' + o.lostAtWave.join('/') + ' (6웨이브 ' + o.w6ShareOfLosses + '%) · 문제 ' + issues + '일');
    samples.forEach(function (s) { console.log('   ' + s); });
  });
});
// 축별 고르기 (보통 봇, 길 3종 합쳐서): 공격만 / 길만 / 비만
if (BOTS.indexOf('normal') >= 0) ['atk', 'path', 'rain'].forEach(function (pk) {
  var w = 0, n = 0;
  ['wave', 's', 'zig'].forEach(function (dz) { for (var i = 0; i < DAYS; i++) { n++; if (play(D.seedFor(addDays(FROM, i)), dz, { pick: pk }).win) w++; } });
  out.pickPolicy[pk] = +(w / n * 100).toFixed(1);
});
var cl = ['wave', 's', 'zig'].map(function (k) { return (out.designs[k].normal || out.designs[k][BOTS[0]]).clear; }), pp = [out.pickPolicy.atk, out.pickPolicy.path, out.pickPolicy.rain];
out.clearGap = +(Math.max.apply(null, cl) - Math.min.apply(null, cl)).toFixed(1);
out.pickGap = +(Math.max.apply(null, pp) - Math.min.apply(null, pp)).toFixed(1);
console.log('축만 고르기 클리어(길 3종): 공격 ' + out.pickPolicy.atk + '% · 길 ' + out.pickPolicy.path + '% · 비 ' + out.pickPolicy.rain + '% (격차 ' + out.pickGap + '%p) · 길 3종 클리어 격차 ' + out.clearGap + '%p');
if (FAST) { if (JSON_OUT) fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(out, null, 1)); process.exit(0); }
// 같은 날 같은 비 (결정성): 같은 시드 두 번
var a = K.plan(D.seedFor('2027-03-01')), b = K.plan(D.seedFor('2027-03-01')), c = K.plan(D.seedFor('2027-03-02'));
out.deterministic = JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a) !== JSON.stringify(c);
console.log('같은 날 같은 비: ' + (out.deterministic ? 'OK' : 'FAIL'));
// KST 자정 전환: UTC 14:59 = KST 23:59 (그날), UTC 15:00 = KST 다음 날 00:00 → 시드가 바뀜
var k1 = D.kstDate(Date.UTC(2027, 0, 1, 14, 59)), k2 = D.kstDate(Date.UTC(2027, 0, 1, 15, 0));
out.kstMidnight = k1 === '2027-01-01' && k2 === '2027-01-02' && D.seedFor(k1) !== D.seedFor(k2);
console.log('KST 자정 전환 (' + k1 + ' 23:59 → ' + k2 + ' 00:00): ' + (out.kstMidnight ? 'OK' : 'FAIL'));
// 크레용 섞임 결정성: 빨강 획 → 파랑 획이 가로지르면 교차점 하나, 보라 칸 = 같은 결과
function mixRun() {
  var st = K.newGame(1); st.wave = 4; st.chalk = 3000; st.chalkMax = 3000;
  function line(x0, y0, x1, y1) { for (var k = 1; k <= 30; k++) K.strokeAdd(st, x0 + (x1 - x0) * k / 30, y0 + (y1 - y0) * k / 30); }
  K.strokeBegin(st, SP.x, SP.y, 'r'); line(SP.x, SP.y, 200, 317); K.strokeEnd(st);
  K.strokeBegin(st, 200, 317, 'b'); line(200, 317, 200, 240); line(200, 240, 150, 240); line(150, 240, 150, 400); line(150, 400, 330, 317); K.strokeEnd(st);
  return { mixes: JSON.stringify(st.mixes), purple: st.path.seg.map(function (g, i) { return g.color === 'p' ? i : -1; }).filter(function (i) { return i >= 0; }).join(',') };
}
var m1 = mixRun(), m2 = mixRun();
out.mix = { same: m1.mixes === m2.mixes && m1.purple === m2.purple, mixes: JSON.parse(m1.mixes).length, purpleSegs: m1.purple.split(',').length };
console.log('크레용 섞임 결정성: ' + (out.mix.same && out.mix.mixes === 1 ? 'OK' : 'FAIL') + ' (교차점 ' + out.mix.mixes + ', 보라 칸 ' + out.mix.purpleSegs + ')');
console.log('판 시간 = 봇 시간 + 그리기 단계 ' + drawAll + '초 전부 (사람이 그리기 시간을 다 쓴다고 봄)');
var bad = !out.pickSame || out.rainEntryHits > 0 || !out.kstMidnight || !(out.mix.same && out.mix.mixes === 1) || Object.keys(out.designs).some(function (k) { return BOTS.some(function (b) { return out.designs[k][b].issueDays > 0; }); }) || !out.deterministic;
if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(out, null, 1)); }
process.exit(bad ? 1 : 0);

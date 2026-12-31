/* 7번 봇 (출처: games/05-block-jigsaw/tools/bot-sim.js 의 vm 올리기 방식 참고). node vm 에 config/core/daily 를 올려 게임 규칙 그대로 쓴다.
 * 정해 둔 길 3종(wave 평범한 물결 · s S자 · zig 지그재그) × 오늘의 비 예보 365일 시드.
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

function botDraw(st, line, prog) {
  // 분필 끝에서 다음 남은 길(또는 집)까지 정해 둔 선을 따라 한 획
  var guard = 0;
  while (!st.complete && st.chalk > 3 && guard++ < 6) {
    var e = K.endPoint(st), i0 = nearestIdx(line, e.x, e.y, 0);
    var pts = st.path.pts, seg = st.path.seg, j = -1;
    for (var q = st.b + 1; q < pts.length; q++) if ((q < seg.length && seg[q].alive) || (seg[q - 1] && seg[q - 1].alive)) { j = q; break; }
    var i1 = j > 0 ? nearestIdx(line, pts[j].x, pts[j].y, i0) : line.length - 1;
    var col = st.wave >= 4 ? (prog.n++ % 2 ? 'b' : 'r') : st.wave >= 2 ? 'r' : 'w';
    if (!K.strokeBegin(st, e.x, e.y, col)) return;
    var r = true;
    for (var k = i0 + 2; k <= i1 && r !== 'home'; k += 2) r = K.strokeAdd(st, line[k][0], line[k][1]);
    if (j > 0 && r !== 'home') r = K.strokeAdd(st, pts[j].x, pts[j].y);
    if (r !== 'home') K.strokeEnd(st);
    if (st.b === 0 && st.chalk <= 3) return;
  }
}
function botTurrets(st, line, prog) {
  var spots = [];
  for (var f = 0.12; f < 0.95; f += 0.07) { var i = Math.floor(line.length * f); spots.push(i); }
  var tries = 0;
  while (st.tokens > 0 && tries++ < 60) {
    var i = spots[prog.t % spots.length], a = line[Math.min(line.length - 1, i + 2)], b = line[Math.max(0, i - 2)];
    var nx = -(a[1] - b[1]), ny = a[0] - b[0], nl = Math.hypot(nx, ny) || 1, side = prog.t % 2 ? 1 : -1;
    var x = line[i][0] + nx / nl * 26 * side, y = line[i][1] + ny / nl * 26 * side;
    var type = prog.placed % 3 === 1 ? 'big' : 'basic';
    var r = K.placeTurret(st, Math.round(x), Math.round(y), type);
    prog.t++;
    if (r === 'ok') prog.placed++;
  }
}
var NUMS = ['hp', 'chalk', 'kills', 'time', 'score'];
function play(seed, design, opt) {
  opt = opt || {};
  var st = K.newGame(seed, { firstTime: !!opt.firstTime }), line = densify(DESIGNS[design]), prog = { n: 0, t: 0, placed: 0 };
  var issues = [], forecasts = {}, dt = 1 / 30, react = -1, frames = 0, picked = [];
  while (!st.over && frames++ < 30 * 600) {
    if (st.phase === 'pick') {   // 3택1: 평범 = 아무거나(시드 난수, 사람마다 다름) · atk/path/rain = 그 축만
      var cards = st.pick.cards, ix = opt.pick === 'atk' ? 0 : opt.pick === 'path' ? 1 : opt.pick === 'rain' ? 2 : Math.floor(K.rng((seed ^ 0x1234567) + st.wave * 31)() * 3);
      if (!K.choose(st, ix)) { issues.push('고르기 실패'); break; }
      picked.push(cards[ix].id);
      var fp = K.forecast(st); if (fp.list.length) forecasts[fp.wave] = JSON.stringify(fp.list);   // 「작은 우산」이면 예고 원이 바로 작아짐
      continue;
    }
    if (st.phase === 'draw' && st.t === 0) {
      var fc = K.forecast(st); if (fc.list.length && fc.wave > st.wave) forecasts[fc.wave] = JSON.stringify(fc.list);
      if (fc.list.length && fc.wave === st.wave && !forecasts[fc.wave]) forecasts[fc.wave] = JSON.stringify(fc.list);
      botDraw(st, line, prog); botTurrets(st, line, prog);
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
      react = opt.react == null ? 2 : opt.react;
    }
    if (react >= 0) { react -= dt; if (react < 0) botDraw(st, line, prog); }
    NUMS.forEach(function (k) { if (typeof st[k] !== 'number' || !isFinite(st[k])) issues.push('NaN ' + k); });
    st.events.length = 0;
  }
  if (!st.over) issues.push('안 끝남');
  // 진 판도 진 웨이브까지 waveLog 에 있음 (공유 글 💧)
  if (st.over && !st.win && (!st.waveLog.length || st.waveLog[st.waveLog.length - 1].wave !== st.wave)) issues.push('진 웨이브 기록 없음');
  if (picked.length !== Math.min(C.pickAfter.filter(function (w) { return w < st.wave || (w === st.wave && st.win); }).length, 2) && st.win && picked.length !== 2) issues.push('3택1 횟수 ' + picked.length);
  return { win: st.win, score: st.score, hp: st.hp, kills: st.kills, wave: st.wave, time: st.time, firstKill: st.firstKillAt, chalk: K.chalkPct(st), issues: issues, rains: st.rainLog.length, picked: picked, entry: st.rainLog.some(function (L) { return L.erased.some(function (e) { return Math.hypot(e.x - SP.x, e.y - SP.y) < 22 || Math.hypot(e.x - HM.x, e.y - HM.y) < 26; }); }) };
}

function addDays(d, n) { var t = Date.parse(d + 'T12:00:00+09:00') + n * 86400000; return D.kstDate(t); }
var out = { days: DAYS, from: FROM, designs: {}, pickPolicy: {} };
// 굴뚝 입구·집 문 금지 구역: 365일 시드 × 웨이브 6 비 원이 입구·문 반경을 덮는지
var entryHit = 0;
for (var di = 0; di < DAYS; di++) { var pl = K.plan(D.seedFor(addDays(FROM, di))); pl.rain.forEach(function (list) { list.forEach(function (o) { if (Math.hypot(o.x - SP.x, o.y - SP.y) < o.r + 20 || Math.hypot(o.x - HM.x, o.y - HM.y) < o.r + 24) entryHit++; }); }); }
out.rainEntryHits = entryHit;
console.log('비 원이 굴뚝 입구·집 문 덮음: ' + entryHit + '건 (365일)');
// 3택1 결정성: 같은 시드 = 같은 카드 (데일리 모두 같음)
var pa = K.newGame(D.seedFor('2027-01-05')), pb = K.newGame(D.seedFor('2027-01-05'));
out.pickSame = JSON.stringify(K.pickCards(pa, 2)) === JSON.stringify(K.pickCards(pb, 2)) && JSON.stringify(K.pickCards(pa, 4)) === JSON.stringify(K.pickCards(pb, 4));
console.log('3택1 같은 시드 같은 카드: ' + (out.pickSame ? 'OK' : 'FAIL') + ' ' + K.pickCards(pa, 2).map(function (c) { return c.id; }).join('/'));
['wave', 's', 'zig'].forEach(function (dz) {
  var wins = 0, firstWins = 0, scores = [], issues = 0, samples = [], times = [], fk = [], waves = [0, 0, 0, 0, 0, 0, 0];
  for (var i = 0; i < DAYS; i++) {
    var date = addDays(FROM, i), seed = D.seedFor(date);
    var r = play(seed, dz), r1 = play(seed, dz, { firstTime: true });
    if (r.win) wins++; if (r1.win) firstWins++;
    scores.push(r.score); times.push(r.time); fk.push(r.firstKill); waves[r.win ? 6 : r.wave - 1]++;
    if (r.entry || r1.entry) { r.issues.push('입구 지워짐'); }
    if (r.issues.length || r1.issues.length) { issues++; if (samples.length < 5) samples.push(date + ': ' + r.issues.concat(r1.issues).slice(0, 4).join(', ')); }
  }
  scores.sort(function (a, b) { return a - b; }); times.sort(function (a, b) { return a - b; });
  var o = { clear: +(wins / DAYS * 100).toFixed(1), clearFirstTime: +(firstWins / DAYS * 100).toFixed(1), scoreMedian: scores[DAYS >> 1], timeMedian: +times[DAYS >> 1].toFixed(1), firstKillMax: +Math.max.apply(null, fk).toFixed(2), lostAtWave: waves.slice(0, 6), cleared: waves[6], issueDays: issues, samples: samples };
  out.designs[dz] = o;
  console.log(dz.padEnd(5) + ' 클리어 ' + o.clear + '% (처음 첫 판 ' + o.clearFirstTime + '%) · 점수 중앙 ' + o.scoreMedian + ' · 판 시간 중앙 ' + o.timeMedian + 's · 첫 처치(진격 뒤) 최대 ' + o.firstKillMax + 's · 진 웨이브 ' + o.lostAtWave.join('/') + ' · 문제 ' + issues + '일');
  samples.forEach(function (s) { console.log('   ' + s); });
});
// 축별 고르기 (평범한 길 wave): 공격만 / 길만 / 비만
['atk', 'path', 'rain'].forEach(function (pk) {
  var w = 0; for (var i = 0; i < DAYS; i++) if (play(D.seedFor(addDays(FROM, i)), 'wave', { pick: pk }).win) w++;
  out.pickPolicy[pk] = +(w / DAYS * 100).toFixed(1);
});
console.log('wave 축만 고르기 클리어: 공격 ' + out.pickPolicy.atk + '% · 길 ' + out.pickPolicy.path + '% · 비 ' + out.pickPolicy.rain + '%');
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
// 판 시간(사람): 봇은 그리기 단계를 바로 넘김 → 사람은 그리기 단계를 다 쓴다고 보고 더함
var drawAll = C.drawSecFirst + C.drawSec * (C.waves - 1);
Object.keys(out.designs).forEach(function (k) { out.designs[k].humanTimeMedian = +(out.designs[k].timeMedian + drawAll).toFixed(1); });
console.log('사람 판 시간 중앙(그리기 단계 ' + drawAll + '초 포함): ' + Object.keys(out.designs).map(function (k) { return k + ' ' + out.designs[k].humanTimeMedian + 's'; }).join(' · '));
var bad = !out.pickSame || out.rainEntryHits > 0 || !out.kstMidnight || !(out.mix.same && out.mix.mixes === 1) || Object.keys(out.designs).some(function (k) { return out.designs[k].issueDays > 0; }) || !out.deterministic;
if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(path.resolve(JSON_OUT), JSON.stringify(out, null, 1)); }
process.exit(bad ? 1 : 0);

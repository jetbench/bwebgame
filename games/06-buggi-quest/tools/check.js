/* 6번 자동 확인 (Playwright, file://, 375×667 헤드리스 Chromium). 준비물은 tools/smoke.js 와 같음 (PW_CORE, CHROME).
 * 실행: node games/06-buggi-quest/tools/check.js [--shots docs/buggi-quest-shots] [--url https://.../games/06-buggi-quest/]
 *  - 첫 화면 → 직업 고르기 → 직업 3종 시작 (콘솔 에러 0)
 *  - 사냥 20초 (자동 공격으로 몬스터를 잡음) · 60fps 측정 (requestAnimationFrame 간격)
 *  - 레벨업 연출 · 5레벨 스킬 2택1 · 쉼터(상점·강화·가방) · 강화 성공/실패 창 · 전체 지도(안개) · 지역 6곳 걸어서 가 보기(순간이동 없이 BFS 길)
 *  - 375px 가로 잘림 없음 (DOM 층이 화면 안), 게임랜드 버튼 44px
 *  - 운영 주소(--url)에서는 G.debug 가 없어야 함 */
'use strict';
var path = require('path'), fs = require('fs');
function loadPw() { var t = [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean); for (var i = 0; i < t.length; i++) { try { return require(t[i]); } catch (e) { /* 다음 */ } } console.error('playwright-core 없음 (PW_CORE)'); process.exit(2); }
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try { var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse(); for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; } } catch (e) { /* 없음 */ }
  return undefined;
}
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var ROOT = path.resolve(__dirname, '..', '..', '..'), SHOTS = arg('--shots', null), URL = arg('--url', null);
var GAME = URL || 'file:///' + ROOT.replace(/\\/g, '/') + '/games/06-buggi-quest/index.html';
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
async function shot(page, n) { if (SHOTS) { fs.mkdirSync(path.resolve(ROOT, SHOTS), { recursive: true }); await page.screenshot({ path: path.resolve(ROOT, SHOTS, n + '.png') }); } }

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  var ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });   // v0.3 5단계: PC 전용
  var page = await ctx.newPage(), errs = [];
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
  var res = await page.goto(GAME, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  check('열림', !res || res.status() === 0 || res.status() === 200, 'status ' + (res ? res.status() : 0));
  if (URL) {
    var dbg = await page.evaluate(function () { return typeof window.G.debug; });
    check('운영 주소에서 G.debug 없음', dbg === 'undefined', dbg);
    check('콘솔 에러 0', errs.length === 0, errs.join(' | '));
    await shot(page, 'live-title');
    await browser.close(); process.exit(results.every(function (r) { return r[1]; }) ? 0 : 1);
  }
  await shot(page, '00-title');
  var home = await page.evaluate(function () { var r = document.getElementById('homeT').getBoundingClientRect(); return { w: r.width, h: r.height, x: r.left, y: r.top }; });
  check('게임랜드 버튼 44px 이상', home.h >= 44 && home.w >= 96, JSON.stringify(home));
  await page.click('#bNew'); await page.waitForTimeout(500);
  await shot(page, '01-class-select');
  var over = await page.evaluate(function () { var u = document.getElementById('ui').getBoundingClientRect(); return { l: u.left, r: u.right, w: window.innerWidth, sw: document.documentElement.scrollWidth }; });
  check('1280×720: 메뉴 기둥 잘림 없음', over.l >= -1 && over.r <= over.w + 1 && over.sw <= over.w + 1, JSON.stringify(over));
  var classes = ['knight', 'mage', 'fairy'];
  for (var ci = 0; ci < classes.length; ci++) {
    var cls = classes[ci];
    await page.evaluate(function (c) { G.debug.start(c); }, cls);
    await page.waitForTimeout(300);
    // 초원으로 조금 걸어 나가 사냥 (손 떼면 자동) — 20초
    await page.evaluate(function () { G.debug.tp(78, 118); });
    var k0 = await page.evaluate(function () { return G.debug.S().stats.kills; });
    for (var w = 0; w < (ci === 0 ? 30 : 22); w++) { await page.evaluate(function () { G.debug.seek(); }); await page.waitForTimeout(600); }   // 사람처럼 가까운 몬스터 쪽으로 걸어감
    var k1 = await page.evaluate(function () { return G.debug.S().stats.kills; });
    check(cls + ': 자동 공격으로 몬스터를 잡음', k1 > k0, (k1 - k0) + '마리');
    if (ci === 0) {
      var fps = await page.evaluate(function () { return new Promise(function (ok) { setTimeout(function () { var n = 0, t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else ok(n / ((performance.now() - t0) / 1000)); })(); }, 1000); }); });
      check('프레임 (헤드리스 기준 55fps 이상)', fps >= 55, fps.toFixed(1) + 'fps');
      await shot(page, '02-hunting');
    }
    if (ci === 1) await shot(page, '02b-hunting-mage');
    if (ci === 2) await shot(page, '02c-hunting-fairy');
  }
  // 레벨업 연출
  await page.evaluate(function () { G.debug.start('knight'); G.debug.tp(80, 128); });
  await page.waitForTimeout(400);
  await page.evaluate(function () { G.debug.lv(4); var S = G.debug.S(); S.exp = G.CONFIG.expNeed(4) - 1; G.core.addExp(S, G.debug.W(), 2); });
  // addExp 는 W.ev 에 넣는데 step 이 지우므로 연출만 직접
  await page.evaluate(function () { G.debug.lvupFx(); });
  await page.waitForTimeout(350);
  await shot(page, '03-levelup');
  await page.waitForTimeout(1500);
  // v0.3 스킬 창: 7개 중 4칸 끼우기 + 변형
  await page.evaluate(function () { G.debug.lv(12); G.debug.open('skills'); });
  await page.waitForTimeout(300);
  var mk = await page.evaluate(function () { return { m: G.debug.modal(), rows: document.querySelectorAll('.skrow').length, lock: document.querySelectorAll('.skrow.lock').length, eq: G.debug.S().equip.filter(Boolean).length }; });
  check('스킬 창: 7개 (Lv12 에 6개 열림·1개 잠김), 4칸 다 참', mk.m === 'skills' && mk.rows === 7 && mk.lock === 1 && mk.eq === 4, JSON.stringify(mk));
  await page.click('.skc[data-slot="3"]'); await page.waitForTimeout(150);
  await page.click('.skrow:nth-child(6) .skpick'); await page.waitForTimeout(150);
  await page.click('.skrow:nth-child(6) .vch:nth-child(2)'); await page.waitForTimeout(200);
  var sw = await page.evaluate(function () { var S = G.debug.S(), id = G.CONFIG.skillSets[S.cls][5]; return { slot3: S.equip[3], id: id, v: S.vars[id] | 0 }; });
  check('스킬 바꿔 끼우기 + 변형 고르기', sw.slot3 === sw.id && sw.v === 1, JSON.stringify(sw));
  await shot(page, '04-skill-pick');
  await page.evaluate(function () { G.debug.close(); });
  // 쉼터 → 강화
  await page.evaluate(function () { G.debug.camp(1); G.debug.give(2000, 30); G.debug.W().mobs.length = 0; });   // 자동 공격으로 걸어 나가지 않게
  await page.waitForTimeout(500);
  var act = await page.evaluate(function () { return !document.getElementById('bAct').classList.contains('hidden'); });
  check('쉼터 가까이에서 버튼', act);
  await page.evaluate(function () { G.debug.open('camp', 'forge'); });
  await page.waitForTimeout(300);
  await shot(page, '05-forge');
  await page.click('[data-a=enh]'); await page.waitForTimeout(1500);
  await shot(page, '06-enhance-result');
  var e1 = await page.evaluate(function () { return G.debug.S().gear.w.enh; });
  check('강화 +1 (안전 구간)', e1 === 1, '+' + e1);
  await page.evaluate(function () { G.debug.close(); var S = G.debug.S(); S.gear.w.enh = 6; G.debug.enh('w', 0.99); });
  await page.waitForTimeout(300);
  var e2 = await page.evaluate(function () { return G.debug.S().gear.w.enh; });
  check('+7 실패 → +5 (한 단계만, 사라지지 않음)', e2 === 5, '+' + e2);
  await shot(page, '07-enhance-fail');
  await page.evaluate(function () { G.debug.close(); G.debug.open('camp', 'shop'); });
  await page.waitForTimeout(200); await shot(page, '08-shop');
  await page.evaluate(function () { G.debug.close(); });
  // 지역 6곳: 걸어서 이어짐 (실제 이동 코드로 BFS 길을 따라 화산까지) — 빠른 확인은 순간 이동 대신 world-check.js 가 BFS 로 함. 여기선 화면만
  var regions = ['meadow', 'forest', 'desert', 'cave', 'ice', 'volcano'];
  for (var ri = 0; ri < 6; ri++) {
    await page.evaluate(function (i) { G.debug.region(i); G.debug.lv(G.CONFIG.regions[i].lv[0]); }, ri);
    await page.waitForTimeout(ri === 3 ? 1600 : 900);
    await shot(page, '10-region-' + regions[ri]);
  }
  var fps2 = await page.evaluate(function () { return new Promise(function (ok) { setTimeout(function () { var n = 0, t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else ok(n / ((performance.now() - t0) / 1000)); })(); }, 1000); }); });
  check('화산 프레임 55fps 이상', fps2 >= 55, fps2.toFixed(1) + 'fps');
  // v0.3 6단계: 어두운 분위기 — 땅 색 빠짐(채도) · 지역별 어둠 + 빛 원 · 먹물 자국/빛 조각(피 없음) · 낮은 바람 소리
  var md = await page.evaluate(function () {
    var W = G.debug.W(), S = G.debug.S(), K = G.core, A = G.art, cv = A.chunk(W.wd, Math.floor(W.p.x / (W.wd.chunk * W.wd.tile)), Math.floor(W.p.y / (W.wd.chunk * W.wd.tile)));
    var g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, cv.height).data, sat = 0, n = 0;
    for (var i = 0; i < d.length; i += 4 * 97) { var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); sat += mx ? (mx - mn) / mx : 0; n++; }
    var type = W.mobs.filter(function (q) { return !q.boss; })[0].type, d0 = G.CONFIG.mobs[type]; G.render.corpse({ x: W.p.x + 60, y: W.p.y, kx: 1, ky: 0, type: type, elite: true }, d0); void S; void K;
    return { on: !!G.CONFIG.mood.on, sat: Math.round(sat / n * 100) };
  });
  await page.waitForTimeout(120);
  var md2 = await page.evaluate(function () { var fx = G.render.fx; return { stains: fx.stains.length, shards: fx.parts.filter(function (q) { return q.sh; }).length, amb: G.audio.ambOn() }; });
  check('어두운 분위기: 땅 채도 낮음 · 처치 = 먹물 자국 + 빛 조각 (피 없음)', md.on && md.sat < 45 && md2.stains >= 1 && md2.shards >= 3, JSON.stringify([md, md2]));
  await page.evaluate(function () { G.debug.region(1); }); await page.waitForTimeout(1500); await shot(page, '27-field-dark');
  await page.evaluate(function () { G.debug.open('map'); });
  await page.waitForTimeout(300); await shot(page, '11-worldmap');
  await page.evaluate(function () { G.debug.close(); G.debug.camp(0); });
  await page.waitForTimeout(400);
  await page.evaluate(function () { G.debug.tp(95, 142); });
  await page.waitForTimeout(500);
  await page.evaluate(function () { G.debug.open('stone'); });
  await page.waitForTimeout(200); await shot(page, '12-daily');
  await page.click('[data-a=go]'); await page.waitForTimeout(3000);
  await shot(page, '13-daily-fight');
  await page.evaluate(function () { G.debug.open('pause'); }); await page.waitForTimeout(200); await shot(page, '14-pause');
  await page.evaluate(function () { G.debug.close(); G.debug.open('share'); }); await page.waitForTimeout(200); await shot(page, '15-share');
  var saved = await page.evaluate(function () { G.debug.close(); return !!localStorage.getItem('buggi6_save'); });
  check('저장 키 buggi6_save', saved);
  var keys = await page.evaluate(function () { return Object.keys(localStorage).filter(function (k) { return !/^buggi6_/.test(k); }); });
  check('다른 게임 키 안 씀', keys.length === 0, keys.join(','));
  // ---- v0.3 5단계: PC HUD (아래 가운데 구슬·스킬 바, 위 오른쪽 버튼) + 마우스·키보드 ----
  await page.evaluate(function () { G.debug.close(); G.debug.start('mage'); G.debug.lv(10); G.debug.close(); G.debug.lv(10); G.debug.tp(78, 118); });
  await page.waitForTimeout(500);
  var lay = await page.evaluate(function () {
    function box(el) { var r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }
    var ids = ['sk0', 'sk1', 'sk2', 'sk3', 'skU', 'skD', 'pHp', 'pMp', 'pBuf', 'pMor', 'pHome'], els = ids.map(function (id) { return box(document.getElementById(id)); }), ov = 0;
    for (var i = 0; i < els.length; i++) for (var j = i + 1; j < els.length; j++) { var a = els[i], b2 = els[j]; if (a.l < b2.r - 1 && a.r > b2.l + 1 && a.t < b2.b - 1 && a.b > b2.t + 1) ov++; }
    var hp = box(document.querySelector('.orb.hp')), mp = box(document.querySelector('.orb.mp')), belt = box(document.querySelector('.belt')), tr = box(document.querySelector('#hud .tr')), tl = box(document.querySelector('#hud .topl'));
    var all = els.concat([hp, mp, tr, tl]), out = all.filter(function (q) { return q.l < -1 || q.t < -1 || q.r > innerWidth + 1 || q.b > innerHeight + 1; }).length;
    var keys = Array.prototype.map.call(document.querySelectorAll('.skbar kbd'), function (k) { return k.textContent; }).join(' ');
    return { ov: ov, out: out, center: Math.round((belt.l + belt.r) / 2 - innerWidth / 2), bottom: Math.round(innerHeight - belt.b), orb: Math.round(hp.w), trOverTl: tr.l < tl.r, keys: keys, goal: document.getElementById('goal').textContent, cv: [document.getElementById('game').clientWidth, document.getElementById('game').clientHeight] };
  });
  check('PC HUD: 체력·마나 구슬 + 스킬 바가 아래 가운데, 버튼끼리 안 겹침, 화면 안', lay.ov === 0 && lay.out === 0 && Math.abs(lay.center) <= 2 && lay.bottom >= 0 && lay.bottom < 30 && lay.orb >= 90 && !lay.trOverTl, JSON.stringify(lay));
  check('스킬 바 단축키 Q W E R · T · Space', lay.keys === 'Q W E R T Space', lay.keys);
  check('캔버스가 창을 꽉 채움 (1280×720)', lay.cv[0] === 1280 && lay.cv[1] === 720, lay.cv.join('×'));
  check('다음 목표 한 줄', lay.goal.length > 3, lay.goal);
  await shot(page, '16-hud-skills');
  // 마우스: 몬스터 위 커서 = 테두리 강조, 클릭 = 그 몬스터 쪽으로 / 오른클릭 = 🖱 스킬 / 키보드 Q·I·C·Tab
  var ms = await page.evaluate(function () {
    var W = G.debug.W(), p = W.p, K = G.core; W.mobs.length = 0; p.inv = 9;
    var d = G.CONFIG.regions[0].mobs[0], m = K.makeElite(W, d, p.x + 160, p.y + 10, ['fast']); m.hp = m.max = 1e6; m.spd = 0; m.ck = -1;
    var c = G.render.cam(), sc = document.getElementById('game').clientHeight / 600 > 0 ? Math.min(innerHeight / 600, innerWidth / 960) : 1;
    return { x: (m.x - c.x) * sc, y: (m.y - 14 - c.y) * sc, id: m.id, px: p.x, mp0: p.mp };
  });
  await page.mouse.move(ms.x, ms.y); await page.waitForTimeout(150);
  var cur = await page.evaluate(function () { return document.getElementById('game').style.cursor; });
  await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up(); await page.waitForTimeout(900);
  var ms2 = await page.evaluate(function (a) { var W = G.debug.W(), m = W.mobs.find(function (o) { return o.id === a.id; }); return { moved: Math.round(W.p.x - a.px), hit: m ? m.hp < m.max : true }; }, ms);
  check('마우스: 몬스터 위 커서 = 손 모양, 클릭하면 다가가 공격', cur === 'pointer' && ms2.moved > 5 && ms2.hit, cur + ' ' + JSON.stringify(ms2));
  await page.evaluate(function () { var W = G.debug.W(); W.p.cd = [0, 0, 0, 0]; W.p.mp = 999; });
  await page.mouse.click(ms.x, ms.y, { button: 'right' }); await page.waitForTimeout(200);
  var rc = await page.evaluate(function () { return G.debug.W().p.cd.map(function (v) { return v > 0 ? 1 : 0; }).join(''); });
  await page.keyboard.press('w'); await page.waitForTimeout(200);
  var kw = await page.evaluate(function () { return G.debug.W().p.cd.map(function (v) { return v > 0 ? 1 : 0; }).join(''); });
  check('오른클릭 = 1번 칸 스킬, W = 2번 칸 스킬', rc[0] === '1' && kw[1] === '1', rc + ' → ' + kw);
  await page.keyboard.down('Tab'); await page.waitForTimeout(250); await shot(page, '16b-tab-map'); await page.keyboard.up('Tab');
  await page.keyboard.press('i'); await page.waitForTimeout(150); var mI = await page.evaluate(function () { return G.debug.modal(); });
  await page.keyboard.press('i'); await page.waitForTimeout(150); await page.keyboard.press('c'); await page.waitForTimeout(150); var mC = await page.evaluate(function () { return G.debug.modal(); });
  await shot(page, '16c-char'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  check('I = 가방, C = 캐릭터 창, Esc 닫기', mI === 'bag' && mC === 'char', mI + ' ' + mC);
  // ---- 손맛·속도감·가방 (12/31 주인 요청) ----
  var hudOv = await page.evaluate(function () {
    function box(el) { var r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }
    var els = ['sk0', 'sk1', 'sk2', 'sk3', 'skU', 'skD', 'bSkills', 'pHp', 'pMp', 'pBuf', 'pMor', 'pHome', 'bAct'].map(function (id) { return box(document.getElementById(id)); }), n = 0;
    for (var i = 0; i < els.length; i++) for (var j = i + 1; j < els.length; j++) { var a = els[i], b = els[j]; if (a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t) n++; }
    return n;
  });
  check('한 방·이동기·물약 3개 버튼이 서로 안 겹침', hudOv === 0, '겹침 ' + hudOv);
  for (var fc = 0; fc < 3; fc++) {
    var cls3 = ['knight', 'mage', 'fairy'][fc];
    await page.evaluate(function (c) { G.debug.close(); G.debug.start(c); G.debug.lv(6); G.debug.region(0); }, cls3);
    await page.waitForTimeout(400);
    for (var sk = 0; sk < 6; sk++) { await page.evaluate(function () { G.debug.seek(); }); await page.waitForTimeout(350); }
    if (fc === 0) { await page.waitForFunction(function () { var p = G.debug.W().p; return p.atkA > 0 && p.atkA < p.atkDur * 0.6; }, null, { timeout: 4000, polling: 'raf' }).catch(function () {}); await shot(page, '20-attack-knight'); }
    var k0 = await page.evaluate(function () {
      var W = G.debug.W(), p = W.p, live = W.mobs.filter(function (o) { return o.hp > 0 && !o.boss; }).slice(0, 7);
      live.forEach(function (o, i) { o.x = p.x + Math.cos(i * 0.9) * 55; o.y = p.y + Math.sin(i * 0.9) * 35; o.hp = Math.min(o.hp, 30); o.kx = o.ky = 0; });
      return { kills: G.debug.S().stats.kills, n: live.length };
    });
    await page.keyboard.press('t'); await page.waitForTimeout(fc === 1 ? 650 : 250);
    if (fc === 1) await shot(page, '21-magic-mage');
    if (fc === 2) await shot(page, '22-ult-fairy');
    await page.waitForTimeout(400);
    var k1 = await page.evaluate(function () { return { kills: G.debug.S().stats.kills, cd: G.debug.W().p.ultCd }; });
    check(cls3 + ' 한 방: 둘레 무리가 우르르 (' + k0.n + '마리 중)', k1.kills - k0.kills >= 4 && k1.cd > 20, (k1.kills - k0.kills) + '마리 · 쿨 ' + k1.cd.toFixed(0));
    // 이동기: 트인 곳에서 왼쪽·오른쪽으로 한 번씩 (나무·물에 막힌 쪽이 있을 수 있어 더 멀리 간 쪽)
    var best = 0, dcd = 0;
    for (var dir = -1; dir <= 1; dir += 2) {
      var d0 = await page.evaluate(function (f) { G.debug.camp(0); var W = G.debug.W(), p = W.p; W.mobs.length = 0; p.dgCd = 0; p.face = f; return { x: p.x, y: p.y }; }, dir);
      await page.keyboard.press('Space'); await page.waitForTimeout(320);
      var d1 = await page.evaluate(function () { var p = G.debug.W().p; return { x: p.x, y: p.y, cd: p.dgCd }; });
      best = Math.max(best, Math.hypot(d1.x - d0.x, d1.y - d0.y)); dcd = d1.cd;
    }
    check(cls3 + ' 이동기: 80px 넘게 움직이고 쿨 4~6초', best > 80 && dcd > 3, Math.round(best) + 'px');
  }
  await page.evaluate(function () { G.debug.region(0); var W = G.debug.W(); W.chunks = {}; }); await page.waitForTimeout(1200);
  var feel = await page.evaluate(function () {
    var W = G.debug.W(), S = G.debug.S(), el = W.mobs.filter(function (o) { return o.elite; }).length, packs = {};
    W.mobs.forEach(function (o) { if (o.pk) packs[o.pk] = (packs[o.pk] || 0) + 1; });
    var sizes = Object.keys(packs).map(function (k) { return packs[k]; });
    // 정예 하나를 잡으면 전리품 분수 (장비 2개 이상이 튀어 오름)
    var o = W.mobs.filter(function (q) { return q.hp > 0 && !q.boss; })[0], d0 = W.drops.length;
    S.autoPick = false; o.x = W.p.x + 60; o.y = W.p.y - 20; o.elite = true; o.ename = '테스트'; o.hp = 1; G.core.hitMob(S, W, o, 9999);
    return { el: el, maxPack: Math.max.apply(null, sizes.concat([0])), fountain: W.drops.length - d0, combo: document.getElementById('combo').dataset.n };
  });
  check('몬스터가 무리(3마리 이상)로 나옴', feel.maxPack >= 3, '가장 큰 무리 ' + feel.maxPack);
  check('정예 처치 → 전리품 분수 (장비 2개 이상)', feel.fountain >= 2, feel.fountain + '개');
  await page.waitForTimeout(260); await shot(page, '23-loot-fountain'); await page.evaluate(function () { G.debug.S().autoPick = true; });
  // v0.3 3단계: 정예 특성 4종 (날쌘 · 갈라지는 · 불씨 발자국 · 방울막)
  var tr = await page.evaluate(function () {
    var S = G.debug.S(), W = G.debug.W(), K = G.core, C = G.CONFIG, type = W.mobs.filter(function (q) { return !q.boss; })[0].type, d = C.mobs[type];
    var fast = K.makeElite(W, type, W.p.x + 300, W.p.y, ['fast']), plain = K.makeElite(W, type, W.p.x + 300, W.p.y, ['fire']);
    var r = { fast: fast.spd / plain.spd, cdM: fast.cdM };
    var sp = K.makeElite(W, type, W.p.x + 40, W.p.y, ['split']), n0 = W.mobs.length; sp.hp = 1; K.hitMob(S, W, sp, 9999);
    r.kids = W.mobs.slice(n0).filter(function (q) { return q.child && q.hp > 0; }).length;
    var sh = K.makeElite(W, type, W.p.x + 300, W.p.y + 40, ['shield']), sh2 = K.makeElite(W, type, W.p.x + 300, W.p.y + 40, ['fast']);
    sh.hp = sh2.hp = sh.max = sh2.max = 1e6; sh.shield = 2; var dA = 0, dB = 0;
    for (var i = 0; i < 20; i++) { var h1 = sh.hp, h2 = sh2.hp; K.hitMob(S, W, sh, 100); K.hitMob(S, W, sh2, 100); dA += h1 - sh.hp; dB += h2 - sh2.hp; }
    r.shieldCut = Math.round((1 - dA / dB) * 100);
    // 불씨 발자국: 쫓아오는 동안 땅에 불
    plain.x = W.p.x + 90; plain.y = W.p.y; plain.st = 'chase'; plain.aggro = true; plain.hp = plain.max = 1e6;
    W.mobs = W.mobs.filter(function (q) { return q === plain || q === fast; }); fast.hp = 0;
    window.__fire = plain;
    var two = 0; for (var j = 0; j < 200; j++) { var e = K.makeElite(W, type, 0, 0, null, 4); if (e.tr.length === 2) two++; e.hp = 0; }
    r.two = two;
    return r;
  });
  await page.waitForTimeout(1500);
  tr.fires = await page.evaluate(function () { return G.debug.W().zones.filter(function (z) { return z.k === 'efire'; }).length; });
  check('정예 특성: 날쌘(빠르고 자주) · 갈라지는(작은 셋) · 방울막(피해 80% 막음) · 불씨 발자국(땅에 불)', tr.fast > 1.5 && tr.cdM < 1 && tr.kids === 3 && tr.shieldCut >= 75 && tr.fires >= 1, JSON.stringify(tr));
  check('동굴부터 정예 특성 2개가 가끔 (30% 안팎)', tr.two > 30 && tr.two < 95, tr.two + '/200');
  // 스샷: 특성 넷을 한 화면에
  await page.evaluate(function () {
    var S = G.debug.S(), W = G.debug.W(), K = G.core, p = W.p, type = window.__fire.type;
    window.__pos = { x: p.x, y: p.y }; G.debug.region(1); W.mobs.length = 0; W.zones.length = 0; W.drops.length = 0; document.getElementById('toasts').innerHTML = ''; S.autoPick = false;
    p.inv = 6; p.hp = 1e5;
    [['fast'], ['split', 'fire'], ['shield'], ['fire']].forEach(function (t, i) { var m = K.makeElite(W, type, p.x - 120 + i * 80, p.y - 90 + (i % 2) * 40, t); m.hp = m.max = 1e6; m.aggro = true; m.st = 'chase'; m.spd *= 0.25; if (t[0] === 'shield') { m.shield = 5; m.shT = 9; } });
  });
  await page.waitForTimeout(2600); await page.evaluate(function () { document.getElementById('toasts').innerHTML = ''; }); await shot(page, '24-elite-traits');
  await page.evaluate(function () { var W = G.debug.W(); G.debug.S().autoPick = true; W.p.x = window.__pos.x; W.p.y = window.__pos.y; W.ckT = 0; W.mobs.length = 0; W.zones.length = 0; W.p.inv = 0; var st = G.core.stats(G.debug.S()); W.p.hp = st.hp; });
  // 가방: 10칸 + 무게 + 20칸 + 물약·두루마리
  await page.evaluate(function () { var S = G.debug.S(); ['helm', 'cape', 'glove', 'boots', 'off', 'ring', 'neck', 'w', 'a'].forEach(function (sl, i) { S.bag.push({ slot: sl, tier: 1, grade: i % 3, enh: 0 }); }); G.debug.open('bag'); });
  await page.waitForTimeout(300);
  var bagUi = await page.evaluate(function () { var m = document.getElementById('modal'); return { eq: m.querySelectorAll('.eqg .cell').length, cells: m.querySelectorAll('.grid .cell').length, w: !!m.querySelector('.wbar'), use: m.querySelectorAll('[data-use]').length, undef: /undefined/.test(m.textContent) }; });
  check('가방: 장비 10칸 · 가방 20칸 (무게 없음) · 물약 5+두루마리 3', bagUi.eq === 10 && bagUi.cells === 20 && !bagUi.w && bagUi.use === 8 && !bagUi.undef, JSON.stringify(bagUi));
  await shot(page, '19-bag');
  // 반지 끼기 → 반지 칸으로
  var ring = await page.evaluate(function () { var S = G.debug.S(), i = S.bag.findIndex(function (it) { return it.slot === 'ring'; }); G.core.equip(S, i); return !!(S.gear.ringL || S.gear.ringR); });
  check('반지를 끼면 반지 칸에 들어감', ring);
  // v0.3 4단계: 던전 (필드 입구 12 + 도전 1) → 어두운 방·횃불 → 방 정리 → 대장 → 상자 → 출구
  var dg = await page.evaluate(function () {
    G.debug.close(); var S = G.debug.S(), W = G.debug.W(), K = G.core, E = K.dgEntrances();
    var r = { n: E.length, field: E.filter(function (e) { return e.kind === 'field'; }).length, ch: E.filter(function (e) { return e.kind === 'ch'; }).length };
    r.pos0 = { x: W.p.x, y: W.p.y }; r.world = W.wd.cols;
    r.ok = G.debug.dg(0); r.dgCols = W.wd.cols; r.mobs = W.mobs.length; r.boss = W.mobs.some(function (o) { return o.dgBoss; }); r.goal = K.nextGoal(S, W).text;
    W.p.inv = 99; var rm = W.dg.map.rooms[1]; W.p.x = rm.cx - 60; W.p.y = rm.cy;
    return r;
  });
  await page.waitForTimeout(1600); await page.evaluate(function () { document.getElementById('toasts').innerHTML = ''; }); await shot(page, '25-dungeon-dark');
  var dg2 = await page.evaluate(function () {
    var S = G.debug.S(), W = G.debug.W(), K = G.core, c0 = S.stats.dgClear, b0 = S.bag.length;
    W.mobs.forEach(function (o) { o.hp = 1; }); W.mobs.slice().forEach(function (o) { if (o.hp > 0) K.hitMob(S, W, o, 1e9); });
    for (var i = 0; i < 30; i++) K.step(S, W, 1 / 30, {});
    W.mobs.forEach(function (o) { o.hp = 1; }); W.mobs.slice().forEach(function (o) { if (o.hp > 0) K.hitMob(S, W, o, 1e9); });
    for (i = 0; i < 30; i++) K.step(S, W, 1 / 30, {});
    var r = { state: W.dg && W.dg.state, chest: !!(W.dg && W.dg.chest) };
    if (W.dg && W.dg.chest) { W.p.x = W.dg.chest.x; W.p.y = W.dg.chest.y + 20; for (i = 0; i < 10; i++) K.step(S, W, 1 / 30, {}); }
    r.state2 = W.dg && W.dg.state; r.drops = W.drops.length; r.exit = !!(W.dg && W.dg.exit);
    window.__dgExit = W.dg && W.dg.exit;
    return r;
  });
  await page.waitForTimeout(900); await page.evaluate(function () { document.getElementById('toasts').innerHTML = ''; }); await shot(page, '26-dungeon-chest');
  var dg3 = await page.evaluate(function () {
    var S = G.debug.S(), W = G.debug.W(), K = G.core, c0 = S.stats.dgClear;
    for (var i = 0; i < 90 && W.drops.length; i++) { W.p.x = W.drops[0].x; W.p.y = W.drops[0].y; K.step(S, W, 1 / 30, {}); }
    W.p.x = window.__dgExit.x; W.p.y = window.__dgExit.y; for (i = 0; i < 60 && W.dg; i++) K.step(S, W, 1 / 30, {});
    var r = { out: !W.dg, back: W.wd.cols, clear: S.stats.dgClear - c0, rest: K.dgRest(W, 0) > 0, again: K.enterDungeon(S, W, 0) };
    // 도전 던전: 시간이 다 되면 밖으로 (잃는 것 없음)
    var ci = K.dgEntrances().findIndex(function (e) { return e.kind === 'ch'; }); if (S.lv < 5) G.debug.lv(5);
    r.chIn = K.enterDungeon(S, W, ci); r.limit = W.dg && W.dg.limit; r.chRooms = W.dg && W.dg.map.rooms.length;
    if (W.dg) { W.dg.t = W.dg.limit - 0.01; K.step(S, W, 1 / 30, {}); }
    r.chOut = !W.dg; r.p = { x: Math.round(W.p.x), y: Math.round(W.p.y) }; W.p.inv = 0;
    // 죽으면 밖으로
    K.enterDungeon(S, W, 1); W.p.inv = 0; W.p.hp = 1; var hm = W.mobs.find(function (o) { return !o.dgBoss; }); r.deadOut = false;
    if (W.dg) { K.dgEnd(S, W, false, 'dead'); r.deadOut = !W.dg; }
    S.pos = null; return r;
  });
  check('던전 입구: 지역마다 2곳 + 도전 1곳, 들어가면 작은 지도 · 몬스터 · 끝 방 대장', dg.n === 13 && dg.field === 12 && dg.ch === 1 && dg.ok && dg.dgCols < dg.world && dg.mobs >= 15 && dg.boss, JSON.stringify(dg));
  check('던전: 다 잡으면 상자 → 열면 장비 분수 + 출구', dg2.chest && dg2.state2 === 'exit' && dg2.drops >= 3 && dg2.exit, JSON.stringify(dg2));
  check('던전: 출구로 나오면 월드로 · 클리어 1 · 입구 잠깐 쉼', dg3.out && dg3.back === dg.world && dg3.clear === 1 && dg3.rest && !dg3.again, JSON.stringify(dg3));
  check('도전 「모래시계 미궁」: 방 9 · 5분 제한 → 다 되면 밖으로', dg3.chIn && dg3.limit === 300 && dg3.chRooms === 9 && dg3.chOut, JSON.stringify(dg3));
  // v0.3 2단계: 랜덤 옵션 장비 (1~4줄) + 전설 고유 효과 (스킬이 바뀜) + 비교 툴팁 (초록 ▲ / 빨강 ▼)
  var aff = await page.evaluate(function () {
    var S = G.debug.S(), K = G.core, C = G.CONFIG, n = [0, 0, 0, 0], ok = true, r = Math.random;
    for (var g = 0; g < 4; g++) for (var j = 0; j < 30; j++) { var it = K.newItem(S, 'ring', 2, g, r); n[g] = Math.max(n[g], it.af.length + (it.u ? 1 : 0)); if (it.af.length !== C.gear.lines[g] || (g === 3) !== !!it.u) ok = false; }
    S.seq += 0;
    var L = K.newItem(S, 'neck', 3, 3, r), U = C.gear.uniques[L.u], before = K.skillOf(U.sk, 0); S.gear.neck = L;
    var after = K.skillOf(U.sk, 0, K.uniqOf(S)[U.sk]);
    var changed = JSON.stringify(before) !== JSON.stringify(after);
    var back = K.validate(JSON.parse(JSON.stringify(S))), kept = back.gear.neck && back.gear.neck.u === L.u && back.gear.neck.af.length === 3;
    var bad = K.validate(JSON.parse(JSON.stringify(Object.assign({}, S, { bag: [{ slot: 'ring', tier: 1, grade: 0, af: [['nope', 5], ['atk', 'x'], ['hp', 1e9]], u: 'zzz' }] }))));
    // 가방에 전설 반지 하나 → 고르면 비교 툴팁
    S.gear.ringL = K.newItem(S, 'ring', 3, 2, r); S.gear.ringR = K.newItem(S, 'ring', 3, 2, r); S.bag = [K.newItem(S, 'ring', 3, 3, r)]; G.debug.open('bag');
    return { n: n, ok: ok, cls: S.cls, uniq: U.name, sk: U.sk, changed: changed, kept: kept, clean: bad.bag[0].af.length <= 1 && !bad.bag[0].u && (!bad.bag[0].af[0] || bad.bag[0].af[0][1] < 1000) };
  });
  check('랜덤 옵션: 일반 1 · 희귀 2 · 영웅 3 · 전설 3+고유 = 1~4줄', aff.ok && aff.n.join() === '1,2,3,4', JSON.stringify(aff.n));
  check('전설 고유 효과가 스킬을 바꿈 · 저장해도 남음 · 이상한 옵션은 버림', aff.changed && aff.kept && aff.clean, JSON.stringify(aff));
  await page.click('#modal [data-bi="0"]'); await page.waitForTimeout(150);
  var tip = await page.evaluate(function () { var m = document.getElementById('modal'), c = m.querySelector('.cmp'); if (c) c.scrollIntoView({ block: 'center' }); return { cmp: !!c, rows: c ? c.querySelectorAll('div').length : 0, up: c ? c.querySelectorAll('.upg').length : 0, dn: c ? c.querySelectorAll('.dn').length : 0, af: m.querySelectorAll('.item i.af').length, uq: !!m.querySelector('.item i.uq'), col: c && c.querySelector('.upg em') ? getComputedStyle(c.querySelector('.upg em')).color : '', undef: /undefined|NaN/.test(m.textContent) }; });
  check('비교 툴팁: 능력별 초록 ▲ / 빨강 ▼ · 옵션 줄 · 고유 효과 줄', tip.cmp && tip.rows >= 3 && tip.up >= 1 && tip.af >= 4 && tip.uq && /35, 147, 74/.test(tip.col) && !tip.undef, JSON.stringify(tip));
  await shot(page, '20-gear-tooltip');
  // 바람길 두루마리: 같은 지역 안 다른 곳으로
  var tele = await page.evaluate(function () { G.debug.close(); var S = G.debug.S(), W = G.debug.W(); S.scrolls.tele = 1; var a = { x: W.p.x, y: W.p.y, r: G.core.regionAt(W.p.x, W.p.y) }; G.core.readScroll(S, W, 'tele'); return { d: Math.hypot(W.p.x - a.x, W.p.y - a.y), same: G.core.regionAt(W.p.x, W.p.y) === a.r, left: S.scrolls.tele }; });
  check('바람길 두루마리: 같은 지역 다른 곳 · 1장 씀', tele.d > 50 && tele.same && tele.left === 0, JSON.stringify(tele));
  // 흉내(변신) 두루마리: 마지막에 잡은 몬스터로 5분, 내 레벨보다 높은 몬스터는 안 됨, 걷기 ↑
  var morph = await page.evaluate(function () {
    var S = G.debug.S(), W = G.debug.W(), K = G.core, sp0 = K.stats(S).spd;
    S.scrolls.morph = 2; S.lastKill = 'embergiant' in G.CONFIG.mobs ? 'sala' : S.lastKill;   // 화산 몬스터 (레벨이 높음) → 거절
    var no = K.readScroll(S, W, 'morph');
    S.lastKill = 'acorn'; var ok = K.readScroll(S, W, 'morph');
    return { no: no, ok: ok, type: S.morphType, t: S.buff.morph, left: S.scrolls.morph, faster: K.stats(S).spd > sp0 * 1.2 };
  });
  check('흉내 두루마리: 높은 레벨 몬스터 거절 · 잡은 몬스터로 5분 · 걷기 +25%', !morph.no && morph.ok && morph.type === 'acorn' && morph.t === 300 && morph.left === 1 && morph.faster, JSON.stringify(morph));
  await page.evaluate(function () { G.debug.region(0); }); await page.waitForTimeout(900);
  for (var ms = 0; ms < 4; ms++) { await page.evaluate(function () { G.debug.seek(); }); await page.waitForTimeout(350); }
  await page.evaluate(function () { G.debug.S().autoPick = false; document.getElementById('toasts').innerHTML = ''; }); await page.waitForTimeout(150);
  await shot(page, '24-morph'); await page.evaluate(function () { G.debug.S().autoPick = true; });
  var mSave = await page.evaluate(function () { var o = JSON.parse(JSON.stringify(G.debug.S())); o.morphType = 'acornking'; return G.core.validate(o).morphType; });
  check('저장 검사: 대장 모습 흉내는 지움', mSave === null, String(mSave));
  // ---- 회의 #15 ⑦ 저장 복원: 탭 숨김 · 새로고침 · 게임랜드 버튼 뒤 레벨·장비·위치 ----
  await page.evaluate(function () { var S = G.debug.S(); S.gear.w.enh = 4; S.gear.a.enh = 2; G.debug.tp(77, 121); });   // 걸을 수 있는 초원 칸
  await page.waitForTimeout(400);
  var want = await page.evaluate(function () { var W = G.debug.W(); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); return { lv: G.debug.S().lv, w: G.debug.S().gear.w.enh, a: G.debug.S().gear.a.enh, x: W.p.x, y: W.p.y }; });
  var afterHide = await page.evaluate(function () { var o = JSON.parse(localStorage.getItem('buggi6_save')); return { lv: o.lv, w: o.gear.w.enh, x: o.pos.x, y: o.pos.y, v: o.v }; });
  check('탭 숨김 → 바로 저장 (v:1, 레벨·장비·위치)', afterHide.v === 1 && afterHide.lv === want.lv && afterHide.w === want.w && Math.hypot(afterHide.x - want.x, afterHide.y - want.y) < 40, JSON.stringify(afterHide));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(700);
  await page.click('#bCont'); await page.waitForTimeout(600);
  await page.evaluate(function () { G.debug.close(); });
  var got = await page.evaluate(function () { var S = G.debug.S(), W = G.debug.W(); return { lv: S.lv, w: S.gear.w.enh, a: S.gear.a.enh, x: W.p.x, y: W.p.y }; });
  check('새로고침 → 이어하기: 레벨·장비·위치 그대로', got.lv === want.lv && got.w === want.w && got.a === want.a && Math.hypot(got.x - want.x, got.y - want.y) < 90, JSON.stringify(got));
  await page.evaluate(function () { G.debug.open('pause'); }); await page.waitForTimeout(200);
  await page.click('[data-a=hub]'); await page.waitForTimeout(900);
  var hubUrl = page.url();
  await page.goto(GAME, { waitUntil: 'load' }); await page.waitForTimeout(600);
  await page.click('#bCont'); await page.waitForTimeout(600); await page.evaluate(function () { G.debug.close(); });
  var got2 = await page.evaluate(function () { var S = G.debug.S(), W = G.debug.W(); return { lv: S.lv, w: S.gear.w.enh, x: W.p.x, y: W.p.y }; });
  check('게임랜드 버튼 → 허브 → 다시 와도 그대로', /index\.html$/.test(hubUrl) && !/06-buggi-quest/.test(hubUrl) && got2.lv === want.lv && got2.w === want.w && Math.hypot(got2.x - want.x, got2.y - want.y) < 90, hubUrl.split('/').slice(-2).join('/') + ' ' + JSON.stringify(got2));
  // 막힌 칸에 저장된 위치 → 마을 (떠날 때 저장이 덮지 않게, 새 문서가 열릴 때 init 스크립트로 넣음)
  var blockedSave = await page.evaluate(function () { var o = JSON.parse(localStorage.getItem('buggi6_save')), Wd = G.core.worldData(); for (var i = 0; i < Wd.T.length; i++) if (Wd.T[i] >= 10 && Wd.T[i] < 13) { o.pos = { x: (i % Wd.cols + 0.5) * 32, y: (Math.floor(i / Wd.cols) + 0.5) * 32 }; break; } return JSON.stringify(o); });
  await page.addInitScript(function (v) { if (!sessionStorage.getItem('t_blk')) { sessionStorage.setItem('t_blk', '1'); localStorage.setItem('buggi6_save', v); } }, blockedSave);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(600); await page.click('#bCont'); await page.waitForTimeout(500); await page.evaluate(function () { G.debug.close(); });
  var inTown = await page.evaluate(function () { var W = G.debug.W(); return G.core.regionAt(W.p.x, W.p.y); });
  check('막힌 칸 위치로 저장돼 있으면 마을에서 시작', inTown === 6, 'region ' + inTown);
  // 깨진 JSON → 덮어쓰지 않고 백업 키로
  await page.addInitScript(function () { if (!sessionStorage.getItem('t_brk')) { sessionStorage.setItem('t_brk', '1'); localStorage.setItem('buggi6_save', '{"cls":"knight","lv":'); localStorage.removeItem('buggi6_save_bak'); } });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(600);
  var bak = await page.evaluate(function () { return { bak: localStorage.getItem('buggi6_save_bak'), save: localStorage.getItem('buggi6_save'), cont: !document.getElementById('bCont').classList.contains('hidden') }; });
  check('깨진 저장 → buggi6_save_bak 로 옮김 (지우지 않음)', bak.bak === '{"cls":"knight","lv":' && !bak.save && !bak.cont, JSON.stringify(bak).slice(0, 160));
  // ---- 회의 #16 버그 4건 ----
  // (1) 두 탭: 나중에 이어한 탭만 저장, 먼저 탭은 안내 + 저장 멈춤
  await page.goto(GAME, { waitUntil: 'load' }); await page.waitForTimeout(500);
  await page.evaluate(function () { G.debug.start('knight'); G.debug.lv(4); G.debug.close(); }); await page.waitForTimeout(300);
  var page2 = await page.context().newPage();
  await page2.goto(GAME, { waitUntil: 'load' }); await page2.waitForTimeout(500);
  await page2.click('#bCont'); await page2.waitForTimeout(600); await page2.evaluate(function () { G.debug.close(); G.debug.S().gold = 4242; });
  await page.waitForTimeout(300);
  var tabs = await page.evaluate(function () { var m = G.debug.modal(); G.debug.S().gold = 1; window.dispatchEvent(new Event('pagehide')); return { modal: m, saved: JSON.parse(localStorage.getItem('buggi6_save')).gold }; });
  await page2.evaluate(function () { window.dispatchEvent(new Event('pagehide')); });
  var tabs2 = await page.evaluate(function () { return JSON.parse(localStorage.getItem('buggi6_save')).gold; });
  check('두 탭: 먼저 탭은 「다른 탭에서 하는 중」 + 저장 안 함, 나중 탭이 저장', tabs.modal === 'tab' && tabs.saved !== 1 && tabs2 === 4242, JSON.stringify(tabs) + ' → ' + tabs2);
  await page2.close();
  // (2) 탭으로 돌아올 때도 방치 보상
  await page.goto(GAME, { waitUntil: 'load' }); await page.waitForTimeout(500); await page.click('#bCont'); await page.waitForTimeout(600);
  var back = await page.evaluate(function () { G.debug.close(); var S = G.debug.S(), g0 = S.gold; S.lastSeen = Date.now() - 30 * 60 * 1000; document.dispatchEvent(new Event('visibilitychange')); return { modal: G.debug.modal(), gold: S.gold - g0 }; });
  check('탭으로 돌아오면 방치 보상 (새로고침 없이)', back.modal === 'offline' && back.gold > 0, JSON.stringify(back));
  // (3) 미래 lastSeen → 지금으로
  var fut = await page.evaluate(function () { G.debug.close(); var S = G.debug.S(); S.lastSeen = Date.now() + 86400000; document.dispatchEvent(new Event('visibilitychange')); var m = G.debug.modal(); window.dispatchEvent(new Event('pagehide')); var o = JSON.parse(localStorage.getItem('buggi6_save')); return { modal: m, ahead: o.lastSeen - Date.now() }; });
  check('미래 lastSeen → 지금으로 보정 (보상 없음)', fut.modal !== 'offline' && fut.ahead <= 1000, JSON.stringify(fut));
  // (4) v 검사 + 백업 보호
  await page.evaluate(function () { localStorage.setItem('buggi6_save_bak', 'FIRST'); localStorage.removeItem('buggi6_save_bak2'); var o = JSON.parse(localStorage.getItem('buggi6_save')); o.v = 2; localStorage.setItem('buggi6_save', JSON.stringify(o)); });
  var vchk = await page.evaluate(function () { var r = G.storage.getSave(); return { loaded: !!r, bak: localStorage.getItem('buggi6_save_bak'), bak2v: (JSON.parse(localStorage.getItem('buggi6_save_bak2') || '{}')).v, save: localStorage.getItem('buggi6_save') }; });
  check('저장 v:2 → 안 읽고 백업, 첫 백업은 덮지 않음 (buggi6_save_bak2 로)', !vchk.loaded && vchk.bak === 'FIRST' && vchk.bak2v === 2 && !vchk.save, JSON.stringify(vchk));
  await page.evaluate(function () { localStorage.removeItem('buggi6_save_bak'); localStorage.removeItem('buggi6_save_bak2'); });
  // ?devnow 날짜만
  await page.goto(GAME + '?devnow=2027-01-01', { waitUntil: 'load' }); await page.waitForTimeout(400);
  var dn = await page.evaluate(function () { return G.daily.today(); });
  check('?devnow=날짜만 → 그날 (KST)', dn === '2027-01-01', dn);
  await page.goto(GAME + '?devnow=2026-12-31T23:59:50', { waitUntil: 'load' }); await page.waitForTimeout(400);
  var dn2 = await page.evaluate(function () { return new Promise(function (ok) { var a = G.daily.today(); setTimeout(function () { ok([a, G.daily.today()]); }, 10500); }); });
  check('?devnow 23:59:50 → 10초 뒤 날짜가 바뀜', dn2[0] === '2026-12-31' && dn2[1] === '2027-01-01', dn2.join('→'));
  // 넓은 창 1920×1080: 캔버스 꽉, 더 넓게 보임 + 모바일(손가락만)은 「PC에서 플레이」 안내
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(GAME, { waitUntil: 'load' }); await page.waitForTimeout(500);
  await page.evaluate(function () { G.debug.start('fairy'); G.debug.tp(78, 118); }); await page.waitForTimeout(600);
  var big = await page.evaluate(function () { var b = document.querySelector('.belt').getBoundingClientRect(), c = document.getElementById('game'); return { cw: c.clientWidth, ch: c.clientHeight, beltB: Math.round(innerHeight - b.bottom), beltC: Math.round((b.left + b.right) / 2 - innerWidth / 2), sw: document.documentElement.scrollWidth }; });
  check('1920×1080: 캔버스 꽉 · 스킬 바 아래 가운데 · 가로 넘침 없음', big.cw === 1920 && big.ch === 1080 && Math.abs(big.beltC) <= 2 && big.beltB >= 0 && big.sw <= 1921, JSON.stringify(big));
  await shot(page, '17-1920x1080');
  var mctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), mp2 = await mctx.newPage();
  await mp2.goto(GAME, { waitUntil: 'load' }); await mp2.waitForTimeout(500);
  var pcOnly = await mp2.evaluate(function () { var e = document.getElementById('pcOnly'); return !e.classList.contains('hidden') && /PC에서 플레이/.test(e.textContent); });
  check('모바일(터치) 접속 → 「PC에서 플레이해 주세요」', pcOnly);
  await shot(mp2, '17b-mobile-pc-only'); await mctx.close();
  // 허브 카드 6장 (5번 그대로)
  await page.goto('file:///' + ROOT.replace(/\\/g, '/') + '/index.html', { waitUntil: 'load' }); await page.waitForTimeout(600);
  var cards = await page.evaluate(function () { return { n: document.querySelectorAll('.card').length, t: Array.prototype.map.call(document.querySelectorAll('.card'), function (c) { return c.textContent.replace(/\s+/g, ' ').slice(0, 40); }) }; });
  check('허브 카드 6장 (5번 블록 직소 포함)', cards.n === 6 && cards.t.some(function (s) { return /블록 직소/.test(s); }) && cards.t.some(function (s) { return /모험단/.test(s); }), cards.n + ' ' + cards.t.join(' | '));
  await shot(page, '18-hub');
  check('콘솔 에러 0', errs.length === 0, errs.slice(0, 5).join(' | '));
  await browser.close();
  var fail = results.filter(function (r) { return !r[1]; }).length;
  console.log(fail ? fail + '개 실패' : '모두 통과 (' + results.length + ')');
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

/* 9번 실제 화면 확인 (Playwright, 준비는 tools/smoke.js 와 같음: PW_CORE, CHROME). 음성 인식·읽어 주기는 목(mock)으로 바꿔 끼움.
 * 375×667(터치) + 1280×800: 콘솔 에러 0 · 가로 넘침 없음 · 첫 화면 0/3 · 듣기(보통 0.95/천천히 0.6/단어 하나) · 마이크 채점(틀림 → 빨강, 축약형으로 말해도 통과) ·
 * 3문장 통과 → 출석 도장 · 달력 · 연속/배지 · 복습(틀렸던 문장) · 자정 넘어 끝내면 도장 없음 · 인식 미지원 → 스스로 체크 출석 · 마이크 거부 → 스스로 체크 · 허브 9번 카드.
 * 실행: node games/09-daily-english/tools/play-check.js [--url <게임 주소>] [--shots docs/daily-english-shots] */
'use strict';
var path = require('path'), fs = require('fs');
function loadPw() {
  var tries = [process.env.PW_CORE, 'playwright-core', 'playwright'].filter(Boolean);
  for (var i = 0; i < tries.length; i++) { try { return require(tries[i]); } catch (e) { /* 다음 */ } }
  console.error('playwright-core 를 못 찾음 (PW_CORE)'); process.exit(2);
}
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  var base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try {
    var ds = fs.readdirSync(base).filter(function (d) { return /^chromium-\d+$/.test(d); }).sort().reverse();
    for (var i = 0; i < ds.length; i++) { var p = path.join(base, ds[i], 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; }
  } catch (e) { /* 없음 */ }
  return undefined;
}
var args = process.argv.slice(2);
function arg(k, d) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; }
var ROOT = path.resolve(__dirname, '../../..');
var URL = arg('--url', 'file:///' + ROOT.replace(/\\/g, '/') + '/games/09-daily-english/index.html');
var HUB = URL.replace(/games\/09-daily-english\/index\.html.*$/, 'index.html');
var SHOTS = path.resolve(ROOT, arg('--shots', 'docs/daily-english-shots'));
var fails = 0, errs = [];
function ok(cond, msg) { console.log((cond ? 'OK   ' : 'FAIL ') + msg); if (!cond) fails++; }
fs.mkdirSync(SHOTS, { recursive: true });

/* 목: window.__say 를 말한 것으로 · __recMode = 'ok' | 'not-allowed' | 'no-speech' · __spoken = 읽어 준 글 */
var MOCK = function (opt) {
  window.__say = ''; window.__recMode = 'ok'; window.__spoken = []; window.__recStarts = 0;
  if (opt.noRec) { try { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; } catch (e) { /* */ } window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; }
  else {
    var Mock = function () { this.lang = ''; };
    Mock.prototype.start = function () {
      var self = this; window.__recStarts++; window.__recLang = this.lang;
      setTimeout(function () {
        if (window.__recMode === 'interimEnd' || window.__recMode === 'interimNet') {   // (v0.2.1) 중간 글만 오고 최종 없이 끝남(멈춤 버튼) · 네트워크 오류
          var ia = [{ transcript: window.__say, confidence: 0.5 }]; ia.isFinal = false;
          if (self.onresult) self.onresult({ resultIndex: 0, results: [ia] });
          setTimeout(function () { if (window.__recMode === 'interimNet' && self.onerror) self.onerror({ error: 'network' }); if (self.onend) self.onend(); }, 60);
          return;
        }
        if (window.__recMode !== 'ok') { if (self.onerror) self.onerror({ error: window.__recMode }); if (self.onend) self.onend(); return; }
        var alt = [{ transcript: window.__say, confidence: 0.9 }]; alt.isFinal = true;
        if (self.onresult) self.onresult({ resultIndex: 0, results: [alt] });
        if (self.onend) self.onend();
      }, window.__recDelay || 150);
    };
    Mock.prototype.stop = function () {}; Mock.prototype.abort = function () {};
    window.SpeechRecognition = Mock; window.webkitSpeechRecognition = Mock;
  }
  if (window.speechSynthesis) {
    window.speechSynthesis.speak = function (u) { window.__spoken.push({ text: u.text, rate: u.rate, lang: u.lang }); setTimeout(function () { if (u.onend) u.onend(); }, 60); };
    window.speechSynthesis.cancel = function () {};
  }
};

async function newPage(ctx, opt) {
  var page = await ctx.newPage();
  await page.addInitScript(MOCK, opt || {});
  page.on('console', function (m) { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', function (e) { errs.push('pageerror: ' + e.message); });
  return page;
}
async function overflow(page) { return page.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; }); }
async function say(page, text) {
  await page.evaluate(function (t) { window.__say = t; }, text);
  await page.click('[data-act="mic"]');
  await page.waitForSelector('.result', { timeout: 3000 });
  await page.waitForTimeout(200);
}
function seed(stamps, history) {
  return function (d) { localStorage.clear(); localStorage.setItem('buggi9_stamps', JSON.stringify(d.s)); if (d.h) localStorage.setItem('buggi9_history', JSON.stringify(d.h)); };
}

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  var mob = { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

  /* ---- 1. 오늘의 3문장 끝까지 (2027-01-15, 1/5~1/14 연속 10일 도장이 있는 상태) ---- */
  var ctx = await browser.newContext(mob);
  var page = await newPage(ctx);
  await page.goto(URL);
  var pre = []; for (var d = 5; d <= 14; d++) pre.push('2027-01-' + (d < 10 ? '0' : '') + d);
  pre.push('2026-12-30', '2026-12-31', '2027-01-02');
  await page.evaluate(function (s) { localStorage.clear(); localStorage.setItem('buggi9_stamps', JSON.stringify(s)); }, pre);
  await page.reload();
  await page.evaluate(function () { G.debug.setNow(new Date(2027, 0, 15, 8, 30)); });
  await page.waitForTimeout(300);
  ok(await page.evaluate(function () { return G.debug.today(); }) === '2027-01-15', '가짜 날짜 2027-01-15');
  var homeTxt = await page.textContent('#app');
  ok(/0\/3/.test(homeTxt.replace(/\s/g, '')) || /0\s*\/3/.test(homeTxt), '첫 화면 오늘 진행 0/3');
  ok(/10일/.test(homeTxt) && /오늘 하면 11/.test(homeTxt), '연속 10일 불꽃 · 오늘 하면 11');
  ok(await page.isVisible('.home img'), '「게임랜드」 버튼(공용 home.svg)');
  ok(!(await overflow(page)), '첫 화면 가로 넘침 없음 (375)');
  await page.screenshot({ path: path.join(SHOTS, '01-home.png') });
  var set = await page.evaluate(function () { return G.debug.set(); });
  var set2 = await page.evaluate(function () { return G.core.dailyPick('2027-01-15').map(function (x) { return x.id; }); });
  ok(JSON.stringify(set.map(function (x) { return x.id; })) === JSON.stringify(set2), '화면 문장 = dailyPick(날짜)');

  var scene = await page.evaluate(function () { return G.debug.scene(); });
  ok(/오늘의 상황/.test(homeTxt) && homeTxt.indexOf(scene.t) >= 0 && homeTxt.indexOf(scene.d) >= 0, '첫 화면 오늘의 상황: ' + scene.t + ' (' + scene.d + ')');
  await page.click('[data-act="start"]');
  await page.waitForSelector('.sent');
  await page.waitForTimeout(500);
  ok((await page.textContent('.sent')).replace(/\s+/g, ' ').trim() === set[0].en, '1번째 내 대사 표시: ' + set[0].en);
  ok((await page.textContent('.card.me .ko')) === set[0].ko, '한국어 뜻 표시');
  ok((await page.textContent('.tipline')).indexOf(set[0].tip) >= 0, '언제 쓰는지 팁 표시');
  ok((await page.textContent('.msg-b.live .pen')) === set[0].partner, '버기(상대) 대사 말풍선: ' + set[0].partner);
  var sp0 = await page.evaluate(function () { return window.__spoken.slice(); });
  ok(sp0.length === 1 && sp0[0].text === set[0].partner, '줄에 들어오면 버기 대사를 먼저 읽어 줌');
  await page.click('[data-act="listen"][data-rate="0.95"]');
  await page.click('[data-act="listen"][data-rate="0.6"]');
  await page.click('.w[data-i="0"]');
  await page.click('[data-act="partner"]');
  await page.waitForTimeout(200);
  var spoken = (await page.evaluate(function () { return window.__spoken; })).slice(1);
  ok(spoken.length >= 4 && spoken[0].text === set[0].en && Math.abs(spoken[0].rate - 0.95) < 0.01, '듣기 보통 속도 0.95');
  ok(spoken[1] && Math.abs(spoken[1].rate - 0.6) < 0.01, '천천히 0.6');
  var w0 = set[0].en.split(/\s+/)[0].replace(/[^A-Za-z0-9']/g, '');
  ok(spoken[2] && spoken[2].text === w0, '단어 탭 → 그 단어만 읽기 (' + (spoken[2] && spoken[2].text) + ')');
  ok(spoken[3] && spoken[3].text === set[0].partner, '🔊 버기 대사 다시 듣기');
  await page.screenshot({ path: path.join(SHOTS, '02-today-sentence.png') });

  // 틀리게: 마지막 단어 빼고 + 하나 바꿈
  var ws = set[0].en.replace(/[.!?,]/g, '').split(/\s+/);
  var wrong = ws.slice(0, -1).map(function (w, i) { return i === 0 ? 'banana' : w; }).join(' ');
  await say(page, wrong);
  ok(await page.evaluate(function () { return window.__recLang; }) === 'en-US', '인식 언어 en-US');
  var sc1 = parseInt(await page.textContent('.score'), 10);
  ok(sc1 < 80 && (await page.$$('.w.bad')).length >= 2, '틀린 발음 → ' + sc1 + '% · 빨강 단어 ' + (await page.$$('.w.bad')).length + '개');
  ok(!(await page.$('[data-act="next"]')), '통과 전엔 다음 버튼 없음');
  await page.screenshot({ path: path.join(SHOTS, '03-result-fail.png') });
  // 맞게 (소문자 · 부호 없음)
  await say(page, set[0].en.toLowerCase().replace(/[.!?,]/g, ''));
  var sc2 = parseInt(await page.textContent('.score'), 10);
  ok(sc2 === 100 && (await page.$$('.w.good')).length === ws.length, '재도전 → 100% · 전부 초록 · 별 3');
  await page.screenshot({ path: path.join(SHOTS, '04-result-pass.png') });
  await page.click('[data-act="next"]');
  await page.waitForSelector('.sent');
  ok((await page.$$('.msg-me.ok')).length === 1 && (await page.$$('.msg-b')).length === 2, '2번째 줄: 앞 대화(버기 ↔ 나 ✓)가 위에 쌓임');
  await say(page, set[1].en.toUpperCase());
  ok(parseInt(await page.textContent('.score'), 10) === 100, '2번째 문장 통과 (대문자로 인식돼도 100)');
  await page.click('[data-act="next"]');
  await page.waitForSelector('.sent');
  ok(!(await page.$('.modal')), '3번째 전엔 도장 없음');
  await page.screenshot({ path: path.join(SHOTS, '02b-dialogue.png') });
  await say(page, set[2].en);
  await page.waitForSelector('.modal', { timeout: 3000 });
  await page.waitForTimeout(900);
  var mt = await page.textContent('.modal');
  ok(/11일 연속/.test(mt), '출석 도장 창 · 11일 연속 (' + mt.match(/\d+일 연속/) + ')');
  ok(/일주일 도장/.test(mt) === false, '7일 배지는 이미 있어서 새 배지 안내 없음');
  ok(/새 상황 카드/.test(mt) && mt.indexOf(scene.t) >= 0, '도장 창에 새 상황 카드 「' + scene.t + '」');
  ok(!!(await page.evaluate(function (id) { return G.debug.cards()[id]; }, scene.id)), '카드 저장 buggi9_cards[' + scene.id + ']');
  await page.screenshot({ path: path.join(SHOTS, '05-stamp.png') });
  var st = await page.evaluate(function () { return G.debug.stamps(); });
  ok(st.indexOf('2027-01-15') >= 0, '도장 저장 buggi9_stamps 에 2027-01-15');
  await page.click('[data-m="cal"]');
  await page.waitForSelector('.cal');
  var calTxt = await page.textContent('#app');
  ok((await page.$$('.day.stamped')).length === 12, '1월 달력 도장 12칸 (1/2, 1/5~1/15)');
  ok(/최장 기록/.test(calTxt) && /총 출석일/.test(calTxt), '연속·최장·총 표시');
  ok((await page.$$('.badge:not(.no)')).length === 1, '배지 1개(7일) 받음');
  ok(!(await overflow(page)), '달력 가로 넘침 없음');
  await page.waitForTimeout(2600);   // 꽃가루가 다 떨어진 뒤
  await page.screenshot({ path: path.join(SHOTS, '06-calendar.png') });
  await page.click('[data-act="pm"]');
  ok((await page.$$('.day.stamped')).length === 2 && /12월/.test(await page.textContent('.cal-h')), '지난달(12월) 도장 2칸');
  await page.click('[data-act="nm"]');
  ok(await page.isDisabled('[data-act="nm"]'), '이번 달 다음 달로 못 감');

  // 상황 카드
  await page.click('[data-act="home"]');
  await page.click('[data-act="cards"]');
  ok((await page.$$('.sc-card.got')).length === 1 && (await page.$$('.sc-card')).length === 126, '카드 모음 1/126');
  await page.screenshot({ path: path.join(SHOTS, '07b-cards.png') });
  // 복습
  await page.click('[data-act="home"]');
  await page.click('[data-act="review"]');
  await page.click('[data-act="tab"][data-t="wrong"]');
  var rvs = await page.$$('.rv');
  ok(rvs.length === 1, '틀렸던 문장 탭 = 1개 (처음에 틀린 1번째 문장)');
  await page.screenshot({ path: path.join(SHOTS, '08-review-wrong.png') });
  await page.click('[data-act="tab"][data-t="date"]');
  ok((await page.$$('.rv')).length === 3 && (await page.$$('.rv-date')).length === 1 && (await page.textContent('.rv-date')).indexOf(scene.t) >= 0, '날짜별 = 오늘 상황 3문장 (연습 안 한 날은 안 나옴)');
  await page.screenshot({ path: path.join(SHOTS, '08b-review-date.png') });

  // 다음 날: 어제 것 복습
  await page.evaluate(function () { G.debug.setNow(new Date(2027, 0, 16, 9, 0)); });
  await page.waitForTimeout(200);
  ok(await page.evaluate(function () { return G.debug.today(); }) === '2027-01-16', '다음 날로 바뀜');
  var set16 = await page.evaluate(function () { return G.debug.set().map(function (x) { return x.id; }); });
  ok(set16.join() !== set.map(function (x) { return x.id; }).join(), '다음 날은 다른 상황');
  await page.click('[data-act="home"]');
  await page.click('[data-act="review"]');
  await page.click('[data-act="tab"][data-t="wrong"]');
  await page.click('.rv');
  await page.waitForSelector('.sent');
  ok((await page.textContent('.sent')).replace(/\s+/g, ' ').trim() === set[0].en, '틀린 문장 다시 연습 화면');
  await say(page, set[0].en);
  var rvb = await page.evaluate(function () { var b = document.querySelector('button.big[data-act="back"]'); if (!b) return null; var r = b.getBoundingClientRect(); return { txt: b.textContent, top: r.top, bottom: r.bottom, vh: innerHeight }; });
  ok(rvb && /목록으로/.test(rvb.txt) && rvb.bottom <= rvb.vh + 1 && rvb.top >= 0, '(v0.2.1) 복습 통과 뒤 「목록으로」 버튼이 화면 안에 보임 ' + JSON.stringify(rvb));
  await page.click('button.big[data-act="back"]');
  await page.click('[data-act="tab"][data-t="wrong"]');
  ok((await page.$$('.rv')).length === 0, '복습 통과 → 틀린 목록에서 빠짐');
  ok((await page.evaluate(function () { return G.debug.stamps(); })).indexOf('2027-01-16') < 0, '복습은 출석 아님');
  await page.close();

  /* ---- 2. 자정: 어제(1/20) 마지막 문장을 00:00 넘어 끝내면 도장 없음 ---- */
  page = await newPage(ctx);
  await page.goto(URL);
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.evaluate(function () { G.debug.setNow(new Date(2027, 0, 20, 23, 59, 58, 200)); });
  var s20 = await page.evaluate(function () { return G.debug.set(); });
  await page.evaluate(function () {
    var h = {}; h['2027-01-20'] = G.debug.set().map(function (x, i) { return { id: x.id, best: i < 2 ? 100 : 0, stars: i < 2 ? 3 : 0, passed: i < 2, self: false, tries: i < 2 ? 1 : 0, wrong: false, fixed: false }; });
    localStorage.setItem('buggi9_history', JSON.stringify(h)); window.__recDelay = 2600; G.debug.render();
  });
  await page.click('[data-act="start"]');
  await page.waitForSelector('.sent');
  ok((await page.textContent('.sent')).replace(/\s+/g, ' ').trim() === s20[2].en, '23:59:58 · 3번째 대사');
  await page.evaluate(function (t) { window.__say = t; }, s20[2].en);
  await page.click('[data-act="mic"]');   // 결과는 2.6초 뒤 = 00:00:00 넘어서
  await page.waitForTimeout(4500);
  var st2 = await page.evaluate(function () { return G.debug.stamps(); });
  ok(st2.indexOf('2027-01-20') < 0, '자정 넘어 끝냄 → 1/20 도장 없음 (소급 없음)');
  ok(await page.evaluate(function () { return G.debug.today(); }) === '2027-01-21', '→ 1/21 새 문장으로 바뀜');
  ok(!(await page.$('.modal')), '도장 창 안 뜸');
  await page.close();
  await ctx.close();

  /* ---- 3. 인식 미지원 브라우저 → 스스로 체크로 출석 ---- */
  ctx = await browser.newContext(mob);
  page = await newPage(ctx, { noRec: true });
  await page.goto(URL);
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  ok(/음성 인식을 지원하지 않아요/.test(await page.textContent('#app')), '미지원 안내 문구');
  await page.click('[data-act="start"]');
  await page.waitForSelector('[data-act="self"]');
  ok(await page.isDisabled('[data-act="self"]'), '듣기 전엔 「따라 말했어요」 잠김');
  await page.click('[data-act="listen"][data-rate="0.95"]');
  await page.waitForTimeout(150);
  ok(!(await page.isDisabled('[data-act="self"]')), '듣고 나면 열림');
  await page.screenshot({ path: path.join(SHOTS, '07-self-check.png') });
  for (var k = 0; k < 3; k++) {
    if (k) { await page.click('[data-act="next"]'); await page.waitForSelector('[data-act="self"]'); await page.click('[data-act="listen"][data-rate="0.95"]'); await page.waitForTimeout(150); }
    await page.click('[data-act="self"]');
    await page.waitForSelector('.result');
  }
  await page.waitForSelector('.modal', { timeout: 3000 });
  var tk = await page.evaluate(function () { return G.debug.today(); });
  ok((await page.evaluate(function () { return G.debug.stamps(); })).indexOf(tk) >= 0, '스스로 체크 3번 → 오늘 출석 (' + tk + ')');
  await page.close();

  /* ---- 4. 마이크 거부 → 스스로 체크 ---- */
  page = await newPage(ctx);
  await page.goto(URL);
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  ok(await page.evaluate(function () { return window.__recStarts; }) === 0, '처음엔 마이크 안 켬 (버튼 누를 때만)');
  await page.click('[data-act="start"]');
  await page.evaluate(function () { window.__recMode = 'not-allowed'; });
  await page.click('[data-act="mic"]');
  await page.waitForSelector('[data-act="self"]', { timeout: 3000 });
  ok(/마이크 권한이 막혀/.test(await page.textContent('#app')), '거부 → 안내 + 스스로 체크 버튼');
  await page.close();
  // no-speech → 안내, 3번 실패 → 스스로 체크 링크
  page = await newPage(ctx);
  await page.goto(URL);
  await page.click('[data-act="start"]');
  await page.evaluate(function () { window.__recMode = 'no-speech'; });
  await page.click('[data-act="mic"]');
  await page.waitForTimeout(500);
  ok(/소리가 안 들렸어요/.test(await page.textContent('#heard')), '말 안 함 → 「소리가 안 들렸어요」');
  await page.evaluate(function () { window.__recMode = 'ok'; });
  for (k = 0; k < 3; k++) await say(page, 'hello there');
  ok(!!(await page.$('[data-act="useself"]')), '3번 못 넘기면 「스스로 체크로 하기」 링크');
  await page.close();
  await ctx.close();

  /* ---- 4b. (v0.2.1) 멈춤·네트워크 오류 = 중간 글 → 점수만, 시도로 세지 않음 (첫 시도·콤보 유지) ---- */
  ctx = await browser.newContext(mob);
  page = await newPage(ctx);
  await page.goto(URL);
  await page.evaluate(function () { localStorage.clear(); });
  await page.reload();
  await page.evaluate(function () { G.debug.setNow(new Date(2027, 0, 20, 9, 0)); });
  var faces0 = await page.evaluate(function () { return performance.getEntriesByType('resource').filter(function (r) { return /0[2-5]-(huh|cheer|good|congrats)\.png/.test(r.name); }).length; });
  ok(faces0 === 0, '(v0.2.1) 첫 화면에서 표하슬핑 반응 PNG 를 바로 받지 않음 (' + faces0 + '장)');
  await page.click('[data-act="start"]'); await page.waitForSelector('.sent'); await page.waitForTimeout(300);
  var s0 = await page.evaluate(function () { return G.debug.set()[0].en; });
  var half = s0.split(/\s+/).slice(0, 2).join(' ');
  await page.evaluate(function (t) { window.__recMode = 'interimEnd'; window.__say = t; }, half);
  await page.click('[data-act="mic"]'); await page.waitForSelector('.result', { timeout: 3000 }); await page.waitForTimeout(200);
  var pa = await page.evaluate(function () { var h = G.debug.history(), d = G.debug.today(), it = (h[d] || []).filter(Boolean)[0] || null; return { tries: it ? it.tries | 0 : 0, first: it && it.first, txt: document.querySelector('.result').textContent, partials: G.debug.partials | 0, next: !!document.querySelector('[data-act="next"]') }; });
  ok(pa.tries === 0 && pa.partials === 1 && /시도로 세지 않아요/.test(pa.txt) && !pa.next, '(v0.2.1) 멈춤(최종 없이 끝남) → 중간 글 점수만 · 시도 0 · 다음 버튼 없음: ' + JSON.stringify(pa).slice(0, 160));
  var facesN = await page.evaluate(function () { var nv = performance.getEntriesByType('navigation')[0]; return { at: G.debug.facesAt, load: nv ? nv.loadEventEnd : 0 }; });
  ok(facesN.at > 0 && facesN.at >= facesN.load, '(v0.2.1) 반응 그림은 페이지를 다 읽은 뒤(유휴·첫 채점 직전)에 읽음 ' + JSON.stringify(facesN));
  await page.evaluate(function () { window.__recMode = 'interimNet'; });
  await page.click('[data-act="mic"]'); await page.waitForTimeout(400);
  var pn = await page.evaluate(function () { var h = G.debug.history(), d = G.debug.today(), it = (h[d] || []).filter(Boolean)[0] || null; return { tries: it ? it.tries | 0 : 0, partials: G.debug.partials | 0 }; });
  ok(pn.tries === 1 && pn.partials === 1, '(v0.2.2) 중간 글이 두 번 연속 → 두 번째는 채점(시도 1) ' + JSON.stringify(pn));
  await page.evaluate(function () { window.__recMode = 'ok'; });
  await say(page, s0);
  var pf = await page.evaluate(function () { var h = G.debug.history(), d = G.debug.today(), it = (h[d] || []).filter(Boolean)[0] || null; return { tries: it ? it.tries | 0 : 0, first: !!(it && it.first), passed: !!(it && it.passed) }; });
  ok(pf.tries === 2 && !pf.first && pf.passed, '(v0.2.2) 끝까지 말해 최종 결과 → 통과 (연속 중간 글이 시도로 셌으니 첫 시도 아님) ' + JSON.stringify(pf));
  ok(errs.length === 0, '(v0.2.1) 중간 글 시험 콘솔 에러 0');
  await ctx.close();

  /* ---- 5. PC 1280×800 ---- */
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  page = await newPage(ctx);
  await page.goto(URL);
  await page.click('[data-act="start"]');
  await page.waitForSelector('.sent');
  await page.keyboard.press('l');
  await page.waitForTimeout(150);
  ok((await page.evaluate(function () { return window.__spoken.length; })) >= 1, 'PC L 키 = 듣기');
  ok(!(await overflow(page)), 'PC 가로 넘침 없음');
  await page.screenshot({ path: path.join(SHOTS, '10-pc.png') });
  await page.close();

  /* ---- 6. 허브 9번 카드 ---- */
  page = await newPage(ctx);
  await page.goto(HUB);
  await page.waitForTimeout(1200);
  var card = await page.$('a[href="games/09-daily-english/index.html"]') || await page.$('a[href*="09-daily-english"]:not(.dly)');   // 「오늘」 띠(.dly, #daily)가 아닌 게임 카드
  ok(!!card, '허브에 9번 카드 링크');
  if (card) {
    var cardEl = await card.evaluateHandle(function (a) { return a.closest('.card') || a; });
    var ct = await cardEl.evaluate(function (e) { return e.textContent; });
    ok(/버기 매일 영어/.test(ct) && /오늘의 상황/.test(ct), '카드 제목 · 「오늘의 상황」 뱃지');
    await cardEl.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await cardEl.screenshot({ path: path.join(SHOTS, '09-hub-card.png') });
  }
  await page.close();
  await ctx.close();
  await browser.close();

  ok(errs.length === 0, '콘솔 에러 0' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(fails ? '\n' + fails + '개 실패' : '\n모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

/* 스프린트 #26 확인 — 9번 v0.2 「말하는 손맛」 (실시간 단어 점등 · 100% 조기 종료 · 단어 연습 · 표하슬핑 반응 · 이어 말하기 콤보 · 금색 도장 ·
 * 주간 도장 · 버기가 지켜줌 · 이모지 공유 · 키 e.code) + 8번 v0.4.2 (데일리 새 기록·고스트) + 10번 v0.2.1 (v0.1 이어하기 · 저장 막힘 실패 카운트)
 * 실행: node tools/sprint26-check.js [--only g9,g9w,g8,g10] [--shots docs/sprint26-shots]
 * 준비: tools/check-all.js 와 같음 (PW_CORE=.../node_modules/playwright-core, 크롬은 %LOCALAPPDATA%/ms-playwright 자동)
 * 음성 인식은 가짜 SpeechRecognition (window.__rec 로 중간·최종 결과를 직접 보냄), 읽어 주기는 가짜 speechSynthesis (onboundary 안 줌 = 크롬 Google 음성 흉내) */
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
function arg(k) { var i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; }
var ROOT = path.resolve(__dirname, '..'), BASE = 'file:///' + ROOT.replace(/\\/g, '/') + '/';
var ONLY = arg('--only') ? arg('--only').split(',') : null;
var SHOTS = arg('--shots') ? path.resolve(ROOT, arg('--shots')) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
var results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
function want(n) { return !ONLY || ONLY.indexOf(n) >= 0; }
var DE = BASE + 'games/09-daily-english/index.html', CF = BASE + 'games/10-color-flow/index.html', DRIFT = BASE + 'games/08-city-drift/index.html';

/* 가짜 인식기: 시작하면 window.__rec = 그 인식기. __emit(text, final) 로 결과를 보냄 · stop() = 최종 없이 onend (멈춤 버튼) */
var MOCK = function (opt) {
  window.__spoken = []; window.__recStarts = 0; window.__rec = null;
  if (opt && opt.noRec) { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; }
  else {
    var Mock = function () { this.lang = ''; this.ended = false; };
    Mock.prototype.start = function () { window.__recStarts++; window.__rec = this; this.ended = false; };
    Mock.prototype.stop = function () { var s = this; if (s.ended) return; s.ended = true; setTimeout(function () { if (s.onend) s.onend(); }, 20); };
    Mock.prototype.abort = function () { var s = this; if (s.ended) return; s.ended = true; setTimeout(function () { if (s.onerror) s.onerror({ error: 'aborted' }); if (s.onend) s.onend(); }, 5); };
    window.SpeechRecognition = Mock; window.webkitSpeechRecognition = Mock;
    window.__emit = function (text, fin) {
      var r = window.__rec; if (!r || r.ended) return -1;
      var alt = [{ transcript: text, confidence: 0.9 }]; alt.isFinal = !!fin;
      var t = performance.now();
      if (r.onresult) r.onresult({ resultIndex: 0, results: [alt] });
      if (fin) { r.ended = true; setTimeout(function () { if (r.onend) r.onend(); }, 10); }
      return t;
    };
  }
  if (window.speechSynthesis) {   // onboundary 를 안 주는 목소리 · 길이만큼 말함
    window.speechSynthesis.speak = function (u) { window.__spoken.push({ text: u.text, rate: u.rate }); var ms = (window.__ttsMs || 1600); window.__ttsT = setTimeout(function () { if (u.onend) u.onend(); }, ms); };
    window.speechSynthesis.cancel = function () { clearTimeout(window.__ttsT); };
  }
};

(async function () {
  var pw = loadPw();
  var browser = await pw.chromium.launch({ executablePath: findChrome(), headless: true });
  async function open(url, vw, vh, init, opt) {
    opt = opt || {};
    var ctx = await browser.newContext({ viewport: { width: vw || 375, height: vh || 667 }, deviceScaleFactor: 2, hasTouch: opt.touch !== false, isMobile: opt.touch !== false, reducedMotion: opt.reduce ? 'reduce' : 'no-preference' });
    if (opt.mock !== false) await ctx.addInitScript(MOCK, opt.mockOpt || {});
    if (init) await ctx.addInitScript(init);
    var p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); });
    p.on('pageerror', function (e) { p.errs.push(e.message); });
    p.on('dialog', function (dd) { dd.dismiss().catch(function () {}); });
    await p.goto(url); await p.waitForTimeout(opt.wait || 500);
    return p;
  }
  async function shot(p, name) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); }
  async function waitFor(p, fn, a, ms) { try { await p.waitForFunction(fn, a, { timeout: ms, polling: 50 }); return true; } catch (e) { return false; } }
  function seed(tag, saves) {
    return new Function('try { if (!sessionStorage.getItem("' + tag + '")) { localStorage.clear(); var o = ' + JSON.stringify(saves || {}) + '; for (var k in o) localStorage.setItem(k, typeof o[k] === "string" ? o[k] : JSON.stringify(o[k])); sessionStorage.setItem("' + tag + '", "1"); } } catch (e) { /* 무시 */ }');
  }
  async function overflow(p) { return p.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; }); }

  // ───────── 9번: 말하는 손맛 ─────────
  if (want('g9')) {
    var p = await open(DE + '?devnow=2027-01-15T08:30', 375, 667, seed('a', { buggi9_onboard: '1', buggi9_stamps: ['2027-01-12', '2027-01-13', '2027-01-14'] }));
    var set = await p.evaluate(function () { return G.debug.set(); });
    check('g9 ?devnow=2027-01-15 → 오늘 2027-01-15 (KST)', (await p.evaluate(function () { return G.debug.today(); })) === '2027-01-15');
    await p.click('[data-act="start"]'); await p.waitForSelector('.sent'); await p.waitForTimeout(300);

    // 듣기 점등: onboundary 없음 → 0.4초 뒤 길이 비례 타이머
    await p.evaluate(function () { window.__ttsMs = 2500; });
    await p.click('[data-act="listen"][data-rate="0.95"]');
    var t0 = Date.now(); await p.waitForTimeout(150);
    var early = await p.evaluate(function () { return document.querySelectorAll('.w.say').length; });
    var ok1 = await waitFor(p, function () { return document.querySelectorAll('.w.say').length === 1; }, null, 1200);
    var tl = Date.now() - t0;
    await p.waitForTimeout(700);
    var moved = await p.evaluate(function () { var w = document.querySelector('.w.say'); return w ? +w.getAttribute('data-i') : -1; });
    check('g9 듣기 점등: onboundary 없는 목소리도 0.4초 뒤 단어 길이 비례 타이머로 강조 · 단어가 넘어감', early === 0 && ok1 && tl < 900 && moved > 0 && (await p.evaluate(function () { return G.tts.fallback; })) >= 1, 'first ' + tl + 'ms · 1.1초 뒤 ' + moved + '번째');
    await p.evaluate(function () { G.tts.stop(); window.__ttsMs = 60; G.debug.render(); });

    // 작업 1: 중간 결과 → 점등 ≤100ms (소리 없음)
    var ws = set[0].en.replace(/[.!?,]/g, '').split(/\s+/);
    await p.click('[data-act="mic"]');
    await waitFor(p, function () { return !!window.__rec; }, null, 1000);
    var lit = await p.evaluate(function (w) {
      var t = window.__emit(w.slice(0, 2).join(' '), false);
      var sync = document.querySelectorAll('.sent .w.good.live').length, at = G.debug.lastLight.at;
      return new Promise(function (res) { requestAnimationFrame(function () { res({ lag: at - t, paint: performance.now() - t, sync: sync, pops: G.debug.sound || null, bad: document.querySelectorAll('.w.bad').length }); }); });
    }, ws);
    check('g9 ★ 중간 결과 도착 → 맞은 단어 즉시 점등 ≤100ms (민트·✓) · 말하는 동안 소리 없음', lit.lag <= 100 && lit.paint <= 100 && lit.sync >= 2 && !lit.pops && lit.bad === 0, '채점·점등 ' + lit.lag.toFixed(1) + 'ms · 다음 그림 ' + lit.paint.toFixed(1) + 'ms · 켜진 단어 ' + lit.sync);
    await p.waitForTimeout(200);   // 0.12초 바뀜이 끝난 뒤 색
    var liveCss = await p.evaluate(function () { var w = document.querySelector('.w.good.live'), cs = getComputedStyle(w), af = getComputedStyle(w, '::after'); return { bg: cs.backgroundColor, c: cs.color, icon: af.content, tr: cs.transitionDuration }; });
    check('g9 점등 색 #D9FBE9 바탕 · #007A43 글자 · ✓ 아이콘 · 0.12초', liveCss.bg === 'rgb(217, 251, 233)' && liveCss.c === 'rgb(0, 122, 67)' && /✓/.test(liveCss.icon) && /0\.12s/.test(liveCss.tr), JSON.stringify(liveCss));
    await shot(p, 'g9-live-light-375');
    // 100% 조기 종료: 중간 결과가 100% 로 0.3초 유지 → 결과 ≤0.5초
    var er = await p.evaluate(function (en) {
      var t = window.__emit(en.toLowerCase(), false);
      return new Promise(function (res) { var iv = setInterval(function () { if (document.querySelector('.result')) { clearInterval(iv); res({ ms: performance.now() - t, res: G.debug.resultAt - t, early: G.debug.early, score: parseInt(document.querySelector('.score').textContent, 10), stopped: window.__rec.ended }); } }, 10); setTimeout(function () { clearInterval(iv); res(null); }, 2000); });
    }, set[0].en);
    check('g9 ★ 100% 조기 종료: 중간 100% 가 0.3초 유지 → r.stop() · 결과 표시 ≤0.5초', er && er.early === 1 && er.stopped && er.score === 100 && er.ms <= 500, er ? '결과 ' + Math.round(er.ms) + 'ms (채점 ' + Math.round(er.res) + 'ms) · 100%' : '결과 없음');
    var snd = await p.evaluate(function () { return G.debug.sound; });
    check('g9 인식이 끝난 뒤 맞은 단어 수만큼 도레미솔라 팝 몰아 재생', snd && snd.pops === ws.length && snd.pass, JSON.stringify(snd));
    await p.waitForTimeout(500);   // 카드 튀어나옴(0.45초)·올라옴(0.25초) 끝난 뒤 크기
    var face1 = await p.getAttribute('.result .face', 'data-face'), fb = await p.evaluate(function () { var f = document.querySelector('.result .face').getBoundingClientRect(), c = document.querySelector('.result').getBoundingClientRect(); return { w: Math.round(f.width), right: Math.round(c.right - f.right), top: Math.round(f.top - c.top), anim: getComputedStyle(document.querySelector('.result .face')).animationName, src: document.querySelector('.result .face').getAttribute('src') }; });
    check('g9 ★ 100% → 표하슬핑 05-congrats 96px · 결과 카드 오른쪽 위 · 올라옴', face1 === 'congrats' && fb.w === 96 && fb.right <= 8 && fb.top <= 8 && fb.anim === 'faceUp' && /05-congrats\.png$/.test(fb.src), JSON.stringify(fb));
    var c1 = await p.evaluate(function () { return { combo: G.debug.sound.combo, fx: G.fx.last, band: document.querySelectorAll('.band .segs i.on').length }; });
    check('g9 첫 줄 한 번에 통과 → 콤보 1 · 띠 1칸 노랑 · 별 3 꽃가루 70개(금색 포함)', c1.combo === 1 && c1.band === 1 && c1.fx.n === 70 && c1.fx.pal.indexOf('#FFC94D') >= 0, JSON.stringify({ combo: c1.combo, band: c1.band, n: c1.fx.n }));
    check('g9 100% 결과 가로 넘침 없음 (375)', !(await overflow(p)));
    await shot(p, 'g9-result-100-375');

    // 2번째 줄: 한 번에 → ×2 · 반음 +1
    await p.click('[data-act="next"]'); await p.waitForSelector('.sent'); await p.waitForTimeout(300);
    await p.click('[data-act="mic"]'); await waitFor(p, function () { return !!window.__rec && !window.__rec.ended; }, null, 1000);
    await p.evaluate(function (en) { window.__emit(en, true); }, set[1].en);
    await p.waitForSelector('.result');
    var c2 = await p.evaluate(function () { return { s: G.debug.sound, combo: (document.querySelector('.combo') || {}).textContent, bandHot: !!document.querySelector('.band.hot'), bandBg: getComputedStyle(document.querySelector('.band .segs i.on')).backgroundColor }; });
    check('g9 ★ 이어 말하기 ×2 · 통과음 반음 +1 · 상단 띠 노랑(#FFF200)', c2.s.combo === 2 && c2.s.semi === 1 && /×2/.test(c2.combo) && c2.bandHot && c2.bandBg === 'rgb(255, 242, 0)', JSON.stringify(c2));
    await shot(p, 'g9-combo-x2-375');
    // 3번째 줄: 한 번에 → ×3 · 반음 +2 · 금색 도장 「원어민!」 1회
    await p.click('[data-act="next"]'); await p.waitForSelector('.sent'); await p.waitForTimeout(300);
    await p.click('[data-act="mic"]'); await waitFor(p, function () { return !!window.__rec && !window.__rec.ended; }, null, 1000);
    await p.evaluate(function (en) { window.__emit(en, true); }, set[2].en);
    await p.waitForSelector('.modal', { timeout: 3000 }); await p.waitForTimeout(700);
    var gd = await p.evaluate(function () {
      var st = document.querySelector('.bigstamp'); return { s: G.debug.sound, gold: G.debug.goldShown, cls: st.className, txt: st.textContent, border: getComputedStyle(st).borderTopColor, saved: JSON.parse(localStorage.getItem('buggi9_gold') || '[]'), modal: document.querySelector('.modal').textContent, fx: G.fx.last.n };
    });
    check('g9 ★ 3문장 모두 첫 시도 통과 → ×3(반음 +2) · 금색 테두리(#FFC94D) 도장 「원어민!」 1회 · buggi9_gold 저장', gd.s.combo === 3 && gd.s.semi === 2 && gd.gold === 1 && /gold/.test(gd.cls) && /원어민/.test(gd.txt) && gd.border === 'rgb(255, 201, 77)' && gd.saved.join() === '2027-01-15', JSON.stringify({ combo: gd.s.combo, semi: gd.s.semi, gold: gd.gold, border: gd.border, saved: gd.saved }));
    check('g9 도장 창: 🔥4일 연속 · 공유 글(🟩🟩🟩 🏅 · 문장 원문 없음) · 가로 넘침 없음', /4일 연속/.test(gd.modal) && /버기 매일 영어 🔥4일 🟩🟩🟩 🏅 — /.test(gd.modal) && set.every(function (x) { return gd.modal.indexOf(x.en) < 0; }) && !(await overflow(p)));
    await shot(p, 'g9-gold-stamp-375');
    await p.click('.modal [data-act="share"]'); await p.waitForTimeout(200);
    var sh = await p.evaluate(function () { return G.debug.lastShare; });
    check('g9 「자랑 복사」 → 이모지 한 줄 + 사이트 주소 (PNG 없음)', /^버기 매일 영어 🔥4일 🟩🟩🟩 🏅 — .+\nhttps:\/\/jetbench\.github\.io\/bwebgame\/games\/09-daily-english\/$/.test(sh), JSON.stringify(sh));
    await p.click('[data-m="home"]'); await p.waitForTimeout(200);
    // 다시 연습해도 금색 도장 또 안 뜸
    await p.click('[data-act="start"]'); await p.waitForSelector('.sent'); await p.waitForTimeout(300);
    await p.click('[data-act="mic"]'); await waitFor(p, function () { return !!window.__rec && !window.__rec.ended; }, null, 1000);
    await p.evaluate(function (en) { window.__emit(en, true); }, set[0].en);
    await p.waitForSelector('.result'); await p.waitForTimeout(1200);
    check('g9 다시 연습 → 금색 도장·도장 창 다시 안 뜸 (1회)', (await p.evaluate(function () { return G.debug.goldShown; })) === 1 && !(await p.$('.modal')));
    check('g9 작업 1·2 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();

    // 실패 경로: 반응 구간 · 콤보 끊김(띠 유지) · 빨간 단어 연습 (점수·도장 불변) · 멈춤 때 중간 글 채점 · 부드러운 실패음
    p = await open(DE + '?devnow=2027-01-20T09:00', 375, 667, seed('b', { buggi9_onboard: '1' }));
    set = await p.evaluate(function () { return G.debug.set(); });
    var src = (/fail: mk\(function \(tone\) \{([^\n]*)\}\),/.exec(fs.readFileSync(path.join(ROOT, 'games/09-daily-english/js/sound.js'), 'utf8')) || [])[1] || '';
    await p.click('[data-act="start"]'); await p.waitForSelector('.sent'); await p.waitForTimeout(300);
    await p.click('[data-act="mic"]'); await waitFor(p, function () { return !!window.__rec; }, null, 1000);
    await p.evaluate(function (en) { window.__emit(en, true); }, set[0].en);
    await p.waitForSelector('.result');
    await p.click('[data-act="next"]'); await p.waitForSelector('.sent'); await p.waitForTimeout(300);
    var w1 = set[1].en.replace(/[.!?,]/g, '').split(/\s+/);
    // 멈춤 버튼: 최종 없이 중간 글만 → 그 글로 채점 (시도 안 사라짐)
    await p.click('[data-act="mic"]'); await waitFor(p, function () { return !!window.__rec && !window.__rec.ended; }, null, 1000);
    var half = w1.slice(0, Math.max(1, Math.floor(w1.length / 2))).join(' ');
    await p.evaluate(function (t) { window.__emit(t, false); }, half);
    await p.click('[data-act="mic"]');   // 멈춤
    var stopOk = await waitFor(p, function () { return !!document.querySelector('.result'); }, null, 1500);
    var st1 = await p.evaluate(function () { return { score: parseInt((document.querySelector('.score') || {}).textContent, 10), tries: G.debug.history()['2027-01-20'][1].tries, said: (document.querySelector('.said') || {}).textContent, face: (document.querySelector('.result .face') || {}).getAttribute && document.querySelector('.result .face').getAttribute('data-face'), broke: !!document.querySelector('.combo.off'), band: document.querySelectorAll('.band .segs i.on').length, bad: document.querySelectorAll('.w.bad').length, badCss: (function () { var b = document.querySelector('.w.bad'); if (!b) return null; var cs = getComputedStyle(b); return cs.backgroundColor + ' ' + cs.color + ' ' + getComputedStyle(b, '::after').content; })() }; });
    check('g9 (v0.2.1) 멈춤 버튼 · 중간 글만 있음 → 그 글로 점수만 보여 줌 · 시도로 안 셈 (tries 0 · 콤보 안 끊김)', stopOk && st1.tries === 0 && st1.score > 0 && st1.score < 80 && st1.said.indexOf(half) >= 0 && !st1.broke, JSON.stringify({ score: st1.score, tries: st1.tries, broke: st1.broke }));
    // 끝까지 말했는데 절반만 맞음(최종 결과) = 진짜 실패 시도
    await p.click('[data-act="mic"]'); await waitFor(p, function () { return !!window.__rec && !window.__rec.ended; }, null, 1000);
    await p.evaluate(function (t) { window.__emit(t, true); }, half);
    await waitFor(p, function () { return !!document.querySelector('.result') && !/시도로 세지/.test(document.querySelector('.result').textContent); }, null, 1500);
    st1 = await p.evaluate(function () { return { score: parseInt((document.querySelector('.score') || {}).textContent, 10), tries: G.debug.history()['2027-01-20'][1].tries, said: (document.querySelector('.said') || {}).textContent, face: (document.querySelector('.result .face') || {}).getAttribute && document.querySelector('.result .face').getAttribute('data-face'), broke: !!document.querySelector('.combo.off'), band: document.querySelectorAll('.band .segs i.on').length, bad: document.querySelectorAll('.w.bad').length, badCss: (function () { var b = document.querySelector('.w.bad'); if (!b) return null; var cs = getComputedStyle(b); return cs.backgroundColor + ' ' + cs.color + ' ' + getComputedStyle(b, '::after').content; })() }; });
    check('g9 최종 결과 실패 → 시도 1 기록', st1.tries === 1, JSON.stringify({ score: st1.score, tries: st1.tries }));
    check('g9 ★ 실패 반응: ' + st1.score + '% → ' + (st1.score >= 50 ? '03-cheer' : '02-huh') + ' · 콤보 숫자만 끊김 · 띠(1칸) 그대로', st1.face === (st1.score >= 50 ? 'cheer' : 'huh') && st1.broke && st1.band === 1, JSON.stringify({ face: st1.face, broke: st1.broke, band: st1.band }));
    check('g9 틀린 단어 #FFE1DF 바탕 · #F0443C 글자 · ✗ 아이콘', st1.bad > 0 && /^rgb\(255, 225, 223\) rgb\(240, 68, 60\) .*✗/.test(st1.badCss), st1.badCss);
    check('g9 실패음 = 부드러운 sine 2음 하강 (square 버저 없음)', /'sine', 440/.test(src) && /'sine', 349/.test(src) && !/square/.test(src));
    await shot(p, 'g9-fail-cheer-375');
    // 빨간 단어 탭 → 그 단어만 듣기 · 그 단어만 말하기 (연습)
    var before = await p.evaluate(function () { return JSON.stringify(G.debug.history()) + '|' + JSON.stringify(G.debug.stamps()); });
    var badI = await p.evaluate(function () { return +document.querySelector('.w.bad').getAttribute('data-i'); });
    var badW = w1[badI].replace(/[^A-Za-z0-9']/g, '');
    var spoke0 = await p.evaluate(function () { return window.__spoken.length; });
    await p.click('.w.bad[data-i="' + badI + '"]');
    await p.waitForSelector('.drillbox');
    var spk = await p.evaluate(function () { return window.__spoken.slice(-1)[0]; });
    await p.click('[data-act="dmic"]'); await waitFor(p, function () { return !!window.__rec && !window.__rec.ended; }, null, 1000);
    await p.evaluate(function (w) { window.__emit(w, true); }, badW);
    var drOk = await waitFor(p, function () { return !!document.querySelector('.drillbox .dok'); }, null, 1500);
    await shot(p, 'g9-drill-375');
    var after = await p.evaluate(function () { return JSON.stringify(G.debug.history()) + '|' + JSON.stringify(G.debug.stamps()); });
    check('g9 ★ 빨간 단어 탭 → 그 단어만 TTS 「' + badW + '」 · 그 단어만 말해 ✓ · 점수·도장·기록 불변', spk && spk.text === badW && (await p.evaluate(function () { return window.__spoken.length; })) > spoke0 && drOk && before === after);
    await p.click('[data-act="dclose"]');
    // 반응 4구간: 통과(80~99) → 04-good
    var w2 = w1.slice(); if (w2.length >= 5) { w2[w2.length - 1] = 'banana'; }
    await p.click('[data-act="mic"]'); await waitFor(p, function () { return !!window.__rec && !window.__rec.ended; }, null, 1000);
    await p.evaluate(function (t) { window.__emit(t, true); }, w2.join(' '));
    await p.waitForSelector('.result .face');
    var g2 = await p.evaluate(function () { return { score: parseInt(document.querySelector('.score').textContent, 10), face: document.querySelector('.result .face').getAttribute('data-face'), combo: G.debug.sound.combo }; });
    check('g9 다시 해서 통과 → ' + g2.score + '% ' + (g2.score >= 100 ? '05-congrats' : '04-good') + ' · 한 번에가 아니라 콤보 0', (g2.score >= 100 ? g2.face === 'congrats' : g2.face === 'good' && g2.score >= 80) && g2.combo === 0, JSON.stringify(g2));
    await p.click('[data-act="next"]'); await p.waitForSelector('.sent'); await p.waitForTimeout(300);
    // 키: 한글 입력 상태(e.key='ㄱ', code=KeyR) · R 꾹 누름(repeat) · Ctrl+R 무시
    var ks = await p.evaluate(function () {
      function kd(o) { document.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, o))); }
      var s0 = window.__recStarts;
      kd({ code: 'KeyR', key: 'Process', ctrlKey: true });
      var sCtrl = window.__recStarts - s0;
      kd({ code: 'KeyR', key: 'ㄱ' });
      for (var i = 0; i < 12; i++) kd({ code: 'KeyR', key: 'ㄱ', repeat: true });
      return { ctrl: sCtrl, starts: window.__recStarts - s0, listening: G.debug.S.listening };
    });
    check('g9 한글 입력 상태 R(ㄱ) → 마이크 · 꾹 눌러도(repeat 12번) 한 번 · Ctrl+R 무시', ks.ctrl === 0 && ks.starts === 1 && ks.listening, JSON.stringify(ks));
    var ks2 = await p.evaluate(function () {
      function kd(o) { document.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, o))); }
      kd({ code: 'KeyR', key: 'ㄱ' });   // 다시 R = 멈춤
      return new Promise(function (r) { setTimeout(function () { var s0 = window.__spoken.length; kd({ code: 'KeyL', key: 'ㅣ' }); r({ stopped: !G.debug.S.listening, spoke: window.__spoken.length - s0 }); }, 80); });
    });
    check('g9 R 다시 = 멈춤 · L(한글 ㅣ) = 듣기', ks2.stopped && ks2.spoke === 1, JSON.stringify(ks2));
    check('g9 실패 경로 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();

    // 스스로 체크 경로 콤보 (인식 미지원) · 금색(스스로 표시)
    p = await open(DE + '?devnow=2027-01-21T09:00', 375, 667, seed('c', { buggi9_onboard: '1' }), { mockOpt: { noRec: true } });
    await p.click('[data-act="start"]'); await p.waitForSelector('[data-act="self"]');
    var combos = [];
    for (var k = 0; k < 3; k++) {
      if (k) { await p.click('[data-act="next"]'); await p.waitForSelector('[data-act="self"]'); }
      await p.click('[data-act="listen"][data-rate="0.95"]'); await p.waitForTimeout(120);
      await p.click('[data-act="self"]'); await p.waitForSelector('.result');
      combos.push(await p.evaluate(function () { return G.debug.sound.combo + ':' + ((document.querySelector('.combo') || {}).textContent || '') + ':' + document.querySelector('.result .face').getAttribute('data-face'); }));
      if (k === 1) await shot(p, 'g9-self-combo-375');
    }
    await p.waitForSelector('.modal', { timeout: 3000 });
    var sm = await p.evaluate(function () { return { t: document.querySelector('.modal').textContent, gold: G.debug.goldShown }; });
    check('g9 ★ 스스로 체크 경로도 콤보 1 → ×2 🙋 → ×3 🙋 · 반응 04-good · 금색 도장(「스스로 체크로 한 번에」 별도 표시)', /^1::good$/.test(combos[0]) && /^2:이어 말하기 ×2 🙋:good$/.test(combos[1]) && /^3:이어 말하기 ×3 🙋:good$/.test(combos[2]) && sm.gold === 1 && /스스로 체크로 한 번에/.test(sm.t), combos.join(' | '));
    check('g9 스스로 체크 콘솔 에러 0', p.errs.length === 0, p.errs.join(' | '));
    await p.ctx.close();

    // 움직임 줄이기: 표하슬핑 즉시 (애니메이션 없음)
    p = await open(DE + '?devnow=2027-01-22T09:00', 375, 667, seed('d', { buggi9_onboard: '1' }), { reduce: true });
    set = await p.evaluate(function () { return G.debug.set(); });
    await p.click('[data-act="start"]'); await p.waitForSelector('.sent'); await p.waitForTimeout(200);
    await p.click('[data-act="mic"]'); await waitFor(p, function () { return !!window.__rec; }, null, 1000);
    await p.evaluate(function () { window.__emit('banana', true); });
    await p.waitForSelector('.result .face');
    var rm = await p.evaluate(function () { var f = document.querySelector('.result .face'), cs = getComputedStyle(f), sh = getComputedStyle(document.querySelector('.card.me')); return { anim: cs.animationName, op: cs.opacity, face: f.getAttribute('data-face'), shake: sh.animationName }; });
    check('g9 움직임 줄이기: 표하슬핑 즉시(애니메이션 없음) · 카드 흔들림 없음 · 0% → 02-huh', rm.anim === 'none' && rm.op === '1' && rm.shake === 'none' && rm.face === 'huh', JSON.stringify(rm));
    var shk = fs.readFileSync(path.join(ROOT, 'games/09-daily-english/index.html'), 'utf8');
    check('g9 실패 카드 흔들림 ≤1px (움직임 줄이기 아니어도)', /@keyframes shk \{ 25% \{ transform: translateX\(-1px\); \} 75% \{ transform: translateX\(1px\); \} \}/.test(shk));
    await p.ctx.close();
  }

  // ───────── 9번: 주간 도장 · 지켜줌 리허설 (?devnow) ─────────
  if (want('g9w')) {
    async function board(devnow, stamps, tag) {
      var p = await open(DE + '?devnow=' + devnow, 375, 667, seed(tag, { buggi9_onboard: '1', buggi9_stamps: stamps }));
      await p.click('[data-act="cal"]'); await p.waitForSelector('.week');
      var r = await p.evaluate(function () {
        var inf = G.debug.info();
        return { today: G.debug.today(), cur: inf.current, guarded: inf.guarded, cells: Array.prototype.map.call(document.querySelectorAll('.card .week .wk'), function (x) { return x.className.replace('wk ', ''); }).join(','),
          wkc: document.querySelector('.card .week .wkc').textContent, txt: document.getElementById('app').textContent, calGuard: document.querySelectorAll('.day.guarded').length, stamps: localStorage.getItem('buggi9_stamps') };
      });
      r.p = p; return r;
    }
    // 일요일 마감: 월~토 6칸 → 주간 배지 · 일요일 23:50
    var sun = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09'];
    var a = await board('2027-01-10T23:50', sun, 'w1');
    check('g9w 일요일(1/10) 23:50: 월~토 6칸 도장 · 일 = 오늘 · 「주간 배지!」', a.today === '2027-01-10' && a.cells === 'stamp,stamp,stamp,stamp,stamp,stamp,today' && /주간 배지!/.test(a.wkc) && a.cur === 6, a.cells + ' · ' + a.wkc);
    await shot(a.p, 'g9w-sunday-375');
    // 자정 넘어 월요일: 새 주 = 빈 판 (지난주 배지는 남음)
    await a.p.evaluate(function () { G.debug.setNow(new Date(Date.UTC(2027, 0, 10, 15, 5))); });   // KST 1/11 00:05
    await a.p.click('[data-act="home"]'); await a.p.click('[data-act="cal"]'); await a.p.waitForSelector('.week');
    var a2 = await a.p.evaluate(function () { return { today: G.debug.today(), cells: Array.prototype.map.call(document.querySelectorAll('.card .week .wk'), function (x) { return x.className.replace('wk ', ''); }).join(','), txt: document.getElementById('app').textContent, cur: G.debug.info().current }; });
    check('g9w 월요일 경계(1/11 00:05 KST): 새 주 빈 판 · 오늘 = 월 · 연속 6 유지(어제 일요일만 빠짐 → 오늘 하면 이어짐) · 받은 주간 배지 1개', a2.today === '2027-01-11' && a2.cells === 'guard,future,future,future,future,future,future'.replace('guard', 'today') && /받은 주간 배지 1개/.test(a2.txt) && a2.cur === 6, a2.cells + ' · cur ' + a2.cur);
    check('g9w 기존 도장 저장(buggi9_stamps) 그대로', a.stamps === JSON.stringify(sun) && (await a.p.evaluate(function () { return localStorage.getItem('buggi9_stamps'); })) === JSON.stringify(sun));
    check('g9w 콘솔 에러 0 (일요일·월요일)', a.p.errs.length === 0, a.p.errs.join(' | '));
    await a.p.ctx.close();
    // 지켜줌: 수(1/6)만 빠짐 → 목(1/7) 도장 → 🔥 연속 유지 · 지켜줌 표시
    var b = await board('2027-01-08T10:00', ['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08'], 'w2');
    check('g9w 지켜줌: 수요일 하루 빠짐 → 🛡️ 자동 사용 · 🔥4일 유지 · 달력 🛡️ 1칸 · 「이번 주 지켜줌 사용」', b.cur === 4 && b.guarded.join() === '2027-01-06' && b.cells === 'stamp,stamp,guard,stamp,stamp,future,future' && b.calGuard === 1 && /이번 주 지켜줌 사용/.test(b.txt), b.cells + ' · cur ' + b.cur);
    await shot(b.p, 'g9w-guard-375');
    await b.p.click('[data-act="home"]'); await b.p.waitForSelector('.flame');
    var hb = await b.p.evaluate(function () { return document.querySelector('.flame').textContent; });
    check('g9w 첫 화면 불꽃에 🛡️ 표시', /4일 🛡️/.test(hb), hb);
    await b.p.ctx.close();
    // 지켜줌 주 1회: 같은 주 두 번째 빈날은 못 지킴 → 연속 끊김
    var c = await board('2027-01-10T10:00', ['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-09', '2027-01-10'], 'w3');
    check('g9w 지켜줌 주 1회: 수(1/6) 지킴 · 금(1/8) 또 빠지면 못 지킴 → 연속 2 (토·일)', c.cur === 2 && c.guarded.join() === '2027-01-06' && c.cells === 'stamp,stamp,guard,stamp,miss,stamp,stamp', c.cells + ' · cur ' + c.cur);
    await c.p.ctx.close();
    // 다음 주에는 다시 1번: 1/6(수) · 1/13(수) 각각 지킴
    var d = await board('2027-01-14T10:00', ['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10', '2027-01-11', '2027-01-12', '2027-01-14'], 'w4');
    check('g9w 지켜줌은 주마다 새로 1번: 1/6 · 1/13 모두 지킴 → 🔥9일', d.cur === 9 && d.guarded.join() === '2027-01-06,2027-01-13', d.guarded.join() + ' · cur ' + d.cur);
    // 어제 빠짐(오늘 아직) → 지켜줌으로 살아 있음
    await d.p.ctx.close();
    var e = await board('2027-01-14T10:00', ['2027-01-11', '2027-01-12'], 'w5');
    check('g9w (v0.2.1) 어제(수) 빠지고 오늘(목) 아직 → 🔥2 살아 있음 · 지켜줌은 아직 안 씀(확정된 빈 날에만) · 칸은 빠짐 그대로', e.cur === 2 && e.guarded.join() === '' && e.cells === 'stamp,stamp,miss,today,future,future,future' && /오늘 하면 🛡️ 지켜줌/.test(e.txt), e.cells);
    var sw = await e.p.evaluate(function () { var s = document.querySelector('.card .share .stx'); return { sw: s.scrollWidth, cw: s.clientWidth, t: s.textContent, of: document.documentElement.scrollWidth > innerWidth + 1 }; });
    check('g9w 출석부 공유 글 375px 안 잘림 (🔥2일 ⬜⬜⬜)', sw.sw <= sw.cw && !sw.of && /버기 매일 영어 🔥2일 ⬜⬜⬜ — /.test(sw.t), JSON.stringify(sw));
    await shot(e.p, 'g9w-share-375');
    await e.p.ctx.close();
  }

  // ───────── 8번 v0.4.2: 데일리 2바퀴 완주 → 새 기록 안 뜸 · 도시 고스트 안 고침 ─────────
  if (want('g8')) {
    var p8 = await open(DRIFT + '?devnow=2027-01-03T10:00', 375, 667, seed('j', { buggi8_onboard: '1' }), { mock: false, wait: 900 });
    var d0 = await p8.evaluate(function () { var D = G.debug, id = G.daily.cityFor('2027-01-03').id; D.daily(); D.skip(); D.autoOn = true; return { city: id, laps: D.state().laps, keys: Object.keys(localStorage).filter(function (k) { return /ghost/.test(k); }) }; });
    var fin = await waitFor(p8, function () { return !!G.debug.result(); }, null, 240000);
    await p8.waitForTimeout(600);
    var r8 = await p8.evaluate(function () { var r = G.debug.result(); return { fin: !!r, nb: r && r.newBest, gs: r && r.ghostSaved, off: r && r.official, laps: r && r.lapsN, keys: Object.keys(localStorage).filter(function (k) { return /ghost/.test(k); }), daily: JSON.parse(localStorage.getItem('buggi8_daily') || '{}') }; });
    check('g8 (중) 오늘의 도시 공식 판 2바퀴 완주 → 「⭐ 새 기록!」 안 뜸 · 데일리 기록은 남음', fin && r8.laps === 2 && r8.off && r8.nb === false && r8.daily.done && r8.daily.best > 0, JSON.stringify({ laps: r8.laps, nb: r8.nb, off: r8.off, best: r8.daily.best }));
    check('g8 (하) 데일리 판은 도시 고스트(' + d0.city + '_ta_2) 안 고침', !r8.gs && r8.keys.length === 0 && d0.keys.length === 0, JSON.stringify(r8.keys));
    await shot(p8, 'g8-daily-no-newbest-375');
    // 두 번째(연습) 판도 새 기록 안 뜸
    await p8.evaluate(function () { var D = G.debug; D.daily(); D.skip(); D.autoOn = true; });
    await waitFor(p8, function () { var r = G.debug.result(); return !!r && r.official === false; }, null, 240000);
    var r8b = await p8.evaluate(function () { var r = G.debug.result(); return { nb: r.newBest, gs: r.ghostSaved, keys: Object.keys(localStorage).filter(function (k) { return /ghost/.test(k); }) }; });
    check('g8 데일리 연습 판 2바퀴도 새 기록·고스트 없음', r8b.nb === false && !r8b.gs && r8b.keys.length === 0, JSON.stringify(r8b));
    // 일반 타임어택은 그대로 고스트·새 기록
    await p8.evaluate(function () { var D = G.debug; D.unlockAll(); D.start('seoul', 'ta'); D.skip(); D.autoOn = true; });
    await waitFor(p8, function () { var r = G.debug.result(); return !!r && r.kind !== 'daily'; }, null, 240000);
    var r8c = await p8.evaluate(function () { var r = G.debug.result(); return { nb: r.newBest, gs: r.ghostSaved, laps: r.lapsN, keys: Object.keys(localStorage).filter(function (k) { return /ghost/.test(k); }) }; });
    check('g8 일반 판(서울 타임어택)은 그대로 새 기록·고스트 저장', r8c.nb === true && r8c.gs === true && r8c.keys.indexOf('buggi8_ghost_seoul_ta_' + r8c.laps) >= 0, JSON.stringify(r8c));
    // 데일리 도시 표 불변: 8번 config.js 는 버전 줄만 바뀜 (daily.js 안 고침) · (#27) v0.4.2 가 origin/main 에 들어간 뒤엔 차이 0줄도 통과
    var cp = require('child_process'), dd = cp.spawnSync('git', ['diff', '--unified=0', 'origin/main', '--', 'games/08-city-drift/js/config.js', 'games/08-city-drift/js/daily.js'], { cwd: ROOT, encoding: 'utf8' }).stdout || '';
    var ch = dd.split('\n').filter(function (l) { return /^[+-][^+-]/.test(l); });
    check('g8 오늘·과거 데일리 도시 표 불변 (config.js 버전 줄만 · daily.js 그대로)', (ch.length === 0 || ch.length === 2) && ch.every(function (l) { return /version: 'v0\.4\.[12]'/.test(l); }), ch.join(' / '));
    check('g8 콘솔 에러 0', p8.errs.length === 0, p8.errs.join(' | '));
    await p8.ctx.close();
  }

  // ───────── 10번 v0.2.1 ─────────
  if (want('g10')) {
    var ON10 = { buggi10_onboard: '1', buggi10_stars: { 1: 3, 2: 3, 3: 3, 4: 2 } };
    // v0.1 저장 판 (chainMax 없음) → 폐기 · 새로 시작 안내. 판 모양은 v0.2 판을 하나 만들어 연쇄 필드를 지운 것 (페이지가 다시 저장하지 않게 새 창에 심음)
    var p0 = await open(CF, 375, 667, seed('v0', ON10), { mock: false, wait: 900 });
    var oldRun = await p0.evaluate(function () {
      var D = G.debug; D.start(5); D.S.menu = false; D.S.lockUntil = 0; D.tap('col0'); D.save();
      var run = JSON.parse(localStorage.getItem('buggi10_run')); delete run.st.chainMax; delete run.st.chain; delete run.st.chains; return run;
    });
    await p0.ctx.close();
    var sv = JSON.parse(JSON.stringify(ON10)); sv.buggi10_run = oldRun;
    var pv = await open(CF, 375, 667, seed('v1', sv), { mock: false, wait: 900 });
    var v2 = await pv.evaluate(function () { var S = G.debug.S; return { screen: S.screen, hasRun: S.hasRun, run: localStorage.getItem('buggi10_run') }; });
    await pv.evaluate(function () { G.debug.press('play'); });
    await pv.waitForTimeout(200);
    var v3 = await pv.evaluate(function () { var S = G.debug.S; return { screen: S.screen, id: S.meta && S.meta.id, taps: S.st && S.st.taps, chain: S.st && ('chainMax' in S.st), toast: S.toast && S.toast.text }; });
    check('g10 (하) v0.1 이어하기 판(연쇄 필드 없음) → 복원 안 함 · 폐기 · 「이어하기」 안 뜸', oldRun.st.taps > 0 && v2.screen === 'title' && !v2.hasRun && v2.run === null, JSON.stringify(v2));
    check('g10 (하) 「시작」 → 새 판 + 「예전 버전(v0.1) 판은 … 새로 시작해요」 안내', v3.screen === 'play' && v3.taps === 0 && v3.chain && /v0\.1/.test(v3.toast || ''), JSON.stringify(v3));
    check('g10 v0.1 판 불러오기 콘솔 에러 0', pv.errs.length === 0, pv.errs.join(' | '));
    await pv.waitForTimeout(150);
    await shot(pv, 'g10-v01-run-discarded-375');
    await pv.ctx.close();
    // 저장 막힘 기기: 「처음부터 다시」 실패 카운트를 메모리로라도 셈
    var blockLS = function () { try { var P = Storage.prototype; P.setItem = function () { throw new Error('QuotaExceededError'); }; } catch (e) { /* 무시 */ } };
    var pb = await open(CF, 375, 667, blockLS, { mock: false, wait: 900 });
    async function pr(id) { var ok = await pb.evaluate(function (i) { return G.debug.press(i); }, id); await pb.waitForTimeout(90); return ok; }
    async function tapCol(c) { await pb.evaluate(function (c) { var D = G.debug, S = D.S; S.menu = false; S.lockUntil = 0; S.lastTap = null; D.tap(c); }, c); await pb.waitForTimeout(250); }
    var bl = { blocked: await pb.evaluate(function () { G.debug.start(2); return G.storage.blocked(); }) };
    await pb.waitForTimeout(120);
    await tapCol('col0'); bl.taps = await pb.evaluate(function () { return G.debug.S.st.taps; });
    bl.p1 = (await pr('pause')) && (await pr('retry'));
    bl.f1 = await pb.evaluate(function () { return G.storage.getFails(2); });
    await tapCol('col1');
    bl.p2 = (await pr('pause')) && (await pr('retry'));
    bl.f2 = await pb.evaluate(function () { return G.storage.getFails(2); });
    check('g10 (하) 저장 막힘 기기: 「처음부터 다시」 실패 카운트 메모리로 셈 (1 → 2)', bl.blocked && bl.taps > 0 && bl.p1 && bl.p2 && bl.f1 === 1 && bl.f2 === 2, JSON.stringify(bl));
    check('g10 저장 막힘 콘솔 에러 0', pb.errs.length === 0, pb.errs.join(' | '));
    await pb.ctx.close();
    var core = fs.readFileSync(path.join(ROOT, 'games/10-color-flow/js/core.js'), 'utf8'), cfg = fs.readFileSync(path.join(ROOT, 'games/10-color-flow/js/config.js'), 'utf8');
    check('g10 (하) core.js 주석 = 실제 값 (빅 = chainBig 2대 몫 → 빅 + 같은 색 1대) · 값 chainBig: 2 그대로', /빅 \+ 같은 색 1대 = 3대 몫/.test(core) && !/빅 \+ 같은 색 2대 = 다음 합체/.test(core) && /chainBig: 2,/.test(cfg));
  }

  await browser.close();
  var bad = results.filter(function (r) { return !r[1]; });
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' PASS' + (bad.length ? ' · FAIL: ' + bad.map(function (r) { return r[0]; }).join(' / ') : ''));
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

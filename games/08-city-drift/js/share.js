/* 출처: games/07-buggi-chalk/js/share.js 복사 (send·legacyCopy 그대로) → 글만 8번 오늘의 도시로.
 * 공유 글 (v0.3, v0.4 + 「🛂 n/6」 월드 투어 여권 줄): 도시·날씨 · 기록(2바퀴)·메달 · 바퀴별 🟩(가장 빠른 바퀴)/🟨 · 큰 부스트 수 · 가장 긴 드리프트. 코스 그림·길 정보 없음.
 * 한 줄이 짧아서 375px 카톡 창에서도 줄이 안 잘림. copy = 복사 단추(공유 시트 없이 바로 복사). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  function dateKo(d) { var a = d.split('-'); return a[0] + '. ' + (+a[1]) + '. ' + (+a[2]) + '.'; }
  function fmt(t) { if (!(t > 0)) return '-:--.--'; var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }
  function wIcon(w) { return w === 'night' ? '🌙' : w === 'rain' ? '☔' : w === 'dusk' ? '🌇' : w === 'morning' ? '🌅' : w === 'desert' ? '🏜️' : '☀️'; }
  /** rec = storage.getDaily() 기록 {city, best(초), laps:[초..], medal, big, longest} · stamps = (v0.4) 월드 투어 여권 도장 수 (n/도시 수) */
  function text(rec, date, stamps) {
    var city = G.cityById(rec.city), laps = rec.laps || [], best = Math.min.apply(null, laps.length ? laps : [0]);
    var lapLine = laps.map(function (l) { return l === best ? '🟩' : '🟨'; }).join('') || '⬜⬜';
    var md = rec.medal === 'gold' ? ' 🥇' : rec.medal === 'silver' ? ' 🥈' : rec.medal === 'bronze' ? ' 🥉' : '';
    var head = G.daily && G.daily.isNewYear(date) ? '🎉 2027 첫 드라이브\n' : '';
    return head + '🏎️ 버기 시티 드리프트 ' + dateKo(date) + '\n' +
      '☀ 오늘의 도시 ' + city.flag + ' ' + city.name + ' ' + wIcon(city.weather) + '\n' +
      '⏱ ' + fmt(rec.best) + md + ' ' + lapLine + '\n' +
      '💥 큰 부스트 ×' + (rec.big | 0) + ' · 🌀 ' + (+rec.longest || 0).toFixed(1) + '초\n' +
      (stamps != null ? '🛂 ' + (stamps | 0) + '/' + G.CITIES.length + '\n' : '') + C.daily.url;
  }
  function legacyCopy(s) {
    try {
      var ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, s.length);
      var ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  /** 글 보내기. done(how) how = 'shared' | 'copied' | 'failed' | 'cancel' */
  function send(s, done) {
    done = done || function () {};
    function copy() {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(s).then(function () { done('copied'); }, function () { done(legacyCopy(s) ? 'copied' : 'failed'); });
      } else done(legacyCopy(s) ? 'copied' : 'failed');
    }
    if (navigator.share && !G.shareNoNative) {
      try {
        navigator.share({ text: s }).then(function () { done('shared'); }, function (e) { if (e && e.name === 'AbortError') done('cancel'); else copy(); });
        return;
      } catch (e) { /* 아래로 */ }
    }
    copy();
  }
  /** 복사만 (공유 시트 없이). done(how) how = 'copied' | 'failed' */
  function copy(s, done) {
    done = done || function () {};
    if (G.debug) G.debug.lastCopy = s;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) navigator.clipboard.writeText(s).then(function () { done('copied'); }, function () { done(legacyCopy(s) ? 'copied' : 'failed'); });
      else done(legacyCopy(s) ? 'copied' : 'failed');
    } catch (e) { done(legacyCopy(s) ? 'copied' : 'failed'); }
  }
  G.share = { text: text, send: send, copy: copy, fmt: fmt, wIcon: wIcon };
})(typeof window !== 'undefined' ? window : globalThis);

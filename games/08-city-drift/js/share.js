/* 출처: games/07-buggi-chalk/js/share.js 복사 (send·legacyCopy 그대로) → 글만 8번 오늘의 도시로.
 * 공유 글: 도시·날씨 · 기록(3바퀴) · 바퀴별 🟩(가장 빠른 바퀴)/🟨 · 최고 콤보 · 드리프트 점수. 코스 그림·길 정보 없음. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  function dateKo(d) { var a = d.split('-'); return a[0] + '. ' + (+a[1]) + '. ' + (+a[2]) + '.'; }
  function fmt(t) { if (!(t > 0)) return '-:--.--'; var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }
  function wIcon(w) { return w === 'night' ? '🌙' : w === 'rain' ? '☔' : '☀️'; }
  /** rec = {city, time, laps:[초..], drift, combo, medal} */
  function text(rec, date) {
    var city = G.cityById(rec.city), best = Math.min.apply(null, rec.laps.length ? rec.laps : [0]);
    var lapLine = rec.laps.map(function (l) { return l === best ? '🟩' : '🟨'; }).join('') || '⬜⬜⬜';
    var md = rec.medal === 'gold' ? ' 🥇' : rec.medal === 'silver' ? ' 🥈' : rec.medal === 'bronze' ? ' 🥉' : '';
    var head = G.daily && G.daily.isNewYear(date) ? '🎉 2027 첫 드라이브 · ' : '';
    return head + '🏎️ 버기 시티 드리프트 · 오늘의 도시 ' + dateKo(date) + '\n' +
      city.flag + ' ' + city.name + ' ' + wIcon(city.weather) + ' ⏱ ' + fmt(rec.time) + md + '\n' +
      lapLine + ' 🌀 콤보 ×' + (rec.combo | 0) + ' · 드리프트 ' + (rec.drift | 0).toLocaleString('en-US') + '\n' + C.daily.url;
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
  G.share = { text: text, send: send, fmt: fmt, wIcon: wIcon };
})(typeof window !== 'undefined' ? window : globalThis);

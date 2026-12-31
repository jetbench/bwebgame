/* 출처: games/05-block-jigsaw/js/share.js 복사 (send·legacyCopy 그대로) → 글만 7번 오늘의 비 예보로.
 * 공유 글: 날씨 줄(☁️ 맑음 · 🌧️ 비 · ⛈️ 두 곳) + 지킴 줄(✏️ 지킴 · 💧 집이 젖음 · ⬜ 못 감) + 점수 + 남은 분필 %. 길 모양은 넣지 않는다. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  function dateKo(d) { var a = d.split('-'); return a[0] + '. ' + (+a[1]) + '. ' + (+a[2]) + '.'; }

  /** rec = {score, win, hp, kills, chalk(%), waves:[{rain, hit}], weather:[비 원 수 × 6]} */
  function grid(rec) {
    var w = '', d = '';
    for (var i = 0; i < C.waves; i++) {
      var n = rec.weather ? rec.weather[i] | 0 : 0;
      w += n >= 2 ? '⛈️' : n === 1 ? '🌧️' : '☁️';
      var g = rec.waves && rec.waves[i];
      d += !g ? '⬜' : g.hit > 0 ? '💧' : '✏️';
    }
    return w + '\n' + d;
  }
  function text(rec, date) {
    var head = G.daily && G.daily.isNewYear(date) ? '🎉 2027 첫 비 예보 · ' : '';
    return head + '✏️ 버기 분필길 수비대 · 오늘의 비 예보 ' + dateKo(date) + '\n' + grid(rec) + '\n' +
      '점수 ' + rec.score + ' · 남은 분필 ' + rec.chalk + '% · ' + (rec.win ? '집을 지켰다! ❤️×' + rec.hp : '웨이브 ' + rec.reached + '에서 젖음') + '\n' + C.daily.url;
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
  G.share = { text: text, send: send, grid: grid };
})(typeof window !== 'undefined' ? window : globalThis);

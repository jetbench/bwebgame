/* 출처: games/05-block-jigsaw/js/share.js 복사 (send·legacyCopy 그대로) → 글만 7번 오늘의 비 예보로.
 * 공유 글 (v0.3, 늘 그날 첫 판 기준): 웨이브 줄(🟩 지킴 · 🟥 젖음 · ⬜ 못 감) + 💧×비에 지워진 횟수 · 남은 분필 % + 점수(분필 절약 +N). 길 모양·비 자리는 넣지 않는다(스포일러 없음). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  function dateKo(d) { var a = d.split('-'); return a[0] + '. ' + (+a[1]) + '. ' + (+a[2]) + '.'; }

  /** rec = {score, win, hp, kills, chalk(남은 분필 %), saved(분필 절약 점수), wet(비에 지워진 횟수), waves:[{hit, lost}], reached, quit}
   * v0.3 격자 = 스포일러 없는 한 줄: 웨이브별 🟩 지킴(안 젖음) · 🟥 젖음(집이 한 번이라도 맞음·진 웨이브) · ⬜ 못 감 */
  function grid(rec) {
    var d = '';
    for (var i = 0; i < C.waves; i++) { var g = rec.waves && rec.waves[i]; d += !g ? '⬜' : (g.hit > 0 || g.lost) ? '🟥' : '🟩'; }
    return d;
  }
  function text(rec, date) {
    var head = G.daily && G.daily.isNewYear(date) ? '🎉 2027 첫 비 예보 · ' : '';
    var tail = rec.quit ? '중간에 나감' : rec.win ? '집을 지켰다! ❤️×' + rec.hp : (rec.reached | 0) > 1 ? '웨이브 ' + ((rec.reached | 0) - 1) + '까지 지킴' : '첫 웨이브에서 젖음';
    return head + '✏️ 버기 분필길 수비대 · 오늘의 비 예보 ' + dateKo(date) + '\n' + grid(rec) + '\n' +
      '💧×' + (rec.wet | 0) + ' · 남은 분필 ' + (rec.chalk | 0) + '%\n' +
      '점수 ' + rec.score + ' (분필 절약 +' + (rec.saved | 0) + ') · ' + tail + '\n' + C.daily.url;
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

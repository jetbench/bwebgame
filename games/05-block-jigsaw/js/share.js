/* 출처: games/03-buggi-dig/js/share.js 복사 (send 그대로) → 글만 5번 오늘의 그림으로.
 * 공유 글: 별 3칸(⭐/☆) + 걸린 시간 + 난이도 + 조각 수 + 별 조건 ✅/❌. 그림 모양·이름은 넣지 않는다(스포일러 없음). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  function dateKo(d) { var a = d.split('-'); return a[0] + '. ' + (+a[1]) + '. ' + (+a[2]) + '.'; }
  function mmss(t) { t = Math.round(t); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); }

  /** rec = {stars:[3], time, hint, pieces} */
  function text(rec, date) {
    var s = rec.stars || [false, false, false];
    var head = G.daily && G.daily.isNewYear(date) ? '🎉 2027 첫 그림 · ' : '';
    var diff = rec.diff != null ? C.diffs[rec.diff].name : '';
    return head + '🧩 버기 블록 직소 · 오늘의 그림 ' + dateKo(date) + '\n' +
      s.map(function (v) { return v ? '⭐' : '☆'; }).join('') + ' ' + mmss(rec.time) + (diff ? ' · ' + diff : '') + ' · 조각 ' + rec.pieces + '개\n' +
      '완성 ' + (s[0] ? '✅' : '❌') + ' 힌트 없이 ' + (s[1] ? '✅' : '❌') + ' 목표 시간 ' + (s[2] ? '✅' : '❌') + '\n' + C.daily.url;
  }
  function mmssPub(t) { return mmss(t); }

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
  G.share = { text: text, send: send, mmss: mmssPub };
})(typeof window !== 'undefined' ? window : globalThis);

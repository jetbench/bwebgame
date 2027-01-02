/* 출처: games/07-buggi-chalk/js/share.js 복사 (send·legacyCopy 그대로) → 글만 10번 오늘의 버기 그림으로.
 * 공유 글 3줄: 제목·날짜(+ v0.2 🔥연속 도장 · ⛓ 스테이지 최고 연쇄) / 결과 + 이모지 대기칸 격자 (🟩 빈 칸 · 🟪 찬 칸 — 가장 많이 찼을 때) + 탭 수 / 주소. 그림 모양·색 순서는 넣지 않는다(스포일러 없음). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  function dateKo(d) { var a = d.split('-'); return (+a[1]) + '/' + (+a[2]); }
  /** rec = {ok, taps, free(남은 대기칸 = 5 - 가장 많이 찼을 때), left(남은 구슬)} */
  function grid(rec) { var s = ''; for (var i = 0; i < C.slots; i++) s += i < C.slots - rec.free ? '🟪' : '🟩'; return s; }
  /** o = {streak: 연속 도장 수, chain: {best, st} 스테이지 최고 연쇄} (v0.2) — 정답(그림·색 순서·수순)은 넣지 않음 */
  function text(rec, date, o) {
    o = o || {};
    var tail = (o.streak >= 2 ? ' · 🔥' + o.streak + '일 연속' : o.streak === 1 ? ' · 🔥1' : '') + (o.chain && o.chain.best >= 2 ? ' · ⛓ 최고 연쇄 ×' + o.chain.best + ' (' + o.chain.st + '스테이지)' : '');
    return '🍬 버기 컬러 플로우 · 오늘의 버기 그림 ' + dateKo(date) + tail + '\n' +
      (rec.ok ? '✅ 완성 · 탭 ' + rec.taps + '번 · 대기칸 ' + grid(rec) + ' (' + rec.free + '칸 남김)' : (rec.quit ? '🚪 중간에 나감 · ' : '💧 ') + '남은 구슬 ' + rec.left + '개 · 탭 ' + rec.taps + '번 · 대기칸 ' + grid(rec)) + '\n' + C.daily.url;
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
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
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

/* 오늘의 비행: KST 날짜 → 시드. 하루 한 시드 (DOM 없음 → 봇 시뮬레이터도 그대로 쓴다).
 * 시드 = FNV-1a('buggi-sky-daily:' + 'YYYY-MM-DD' + (후보 i>0 ? '#' + i : '')).
 * 처음 하는 봇(tier 2) 클리어율이 15~45% 밖인 날은 FIX 표의 후보 번호로 바꾼다 (tools/bot-sim.js --daily 로 만든 표).
 * 표에 없는 날은 후보 0 그대로. */
(function () {
  'use strict';
  var G = window.G;
  var D = G.CONFIG.daily;

  function fnv(str) {
    var h = 0x811C9DC5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  /** ms(UTC epoch) → KST 날짜 문자열 */
  function kstDate(ms) {
    var d = new Date((ms == null ? Date.now() : ms) + D.kstOffsetMin * 60000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function candidate(date, i) { return fnv(D.salt + date + (i > 0 ? '#' + i : '')) || 1; }

  /* @@DAILY_FIX@@ (bot-sim --daily 가 고쳐 씀) */
  var FIX = {"2027-01-07":1, "2027-01-08":1, "2027-01-09":1, "2027-01-10":3, "2027-01-11":5, "2027-01-14":1, "2027-01-15":1, "2027-01-16":1, "2027-01-19":5, "2027-01-21":1, "2027-01-23":1, "2027-01-26":1, "2027-01-27":1, "2027-01-29":2};
  /* @@END@@ */

  G.daily = {
    fnv: fnv, kstDate: kstDate, candidate: candidate, FIX: FIX,
    /** 그날의 시드 (후보 대체 반영) */
    seedFor: function (date) { return candidate(date, FIX[date] || 0); },
    today: function () { return kstDate(); }
  };
})();

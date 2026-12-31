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


  /* 개발용 시계 (file://·localhost·127.0.0.1 에서만): ?devnow=YYYY-MM-DD 또는 YYYY-MM-DDTHH:MM (KST) → 그 시각부터 흐름.
   * 운영 주소에서는 무시. 1/1 문구·자정 넘김 확인용. setDevNow(문자열|null) 는 개발 주소에서만 동작. */
  var devOff = 0;
  function isDev() {
    try { var L = (typeof location !== 'undefined') && location; if (!L) return false; var h = L.hostname; return L.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1'; } catch (e) { return false; }
  }
  function parseKst(s) {
    var m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?$/.exec(String(s || ''));
    if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0) - D.kstOffsetMin * 60000;
  }
  function setDevNow(s) { if (!isDev()) return false; var t = s ? parseKst(s) : null; devOff = t == null ? 0 : t - Date.now(); return true; }
  try { var mq = isDev() && /[?&]devnow=([^&#]+)/.exec(location.search); if (mq) setDevNow(decodeURIComponent(mq[1])); } catch (e) { /* 무시 */ }
  function now() { return Date.now() + devOff; }

  /* @@DAILY_FIX@@ (bot-sim --daily 가 고쳐 씀) */
  var FIX = {"2027-01-07":1, "2027-01-08":1, "2027-01-09":1, "2027-01-10":3, "2027-01-11":5, "2027-01-14":1, "2027-01-15":1, "2027-01-16":1, "2027-01-19":5, "2027-01-21":1, "2027-01-23":1, "2027-01-26":1, "2027-01-27":1, "2027-01-29":2};
  /* @@END@@ */

  G.daily = {
    fnv: fnv, kstDate: kstDate, candidate: candidate, FIX: FIX,
    /** 그날의 시드 (후보 대체 반영) */
    seedFor: function (date) { return candidate(date, FIX[date] || 0); },
    today: function () { return kstDate(now()); },
    now: now, setDevNow: setDevNow,
    /** 2027-01-01(KST) 하루만 새해 문구 (시드는 그대로) */
    isNewYear: function (date) { return (date || kstDate(now())) === '2027-01-01'; }
  };
})();

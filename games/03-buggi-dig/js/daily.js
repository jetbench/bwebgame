/* 출처: games/01-sky-raid/js/daily.js 복사 → 바꾼 점: 전역 G 그대로, 소금 'buggi-dig-daily:'(config.daily), FIX 표는 3번 봇(tools/bot-sim.js --daily)이 고쳐 씀.
 * 오늘의 지층: KST 날짜 → 시드. 하루 한 지층 (DOM 없음 → node 봇·단위 테스트도 그대로 쓴다).
 * 시드 = FNV-1a(salt + 'YYYY-MM-DD' + (후보 i>0 ? '#' + i : '')). core.generate(seed) 가 결정적이라 같은 날 = 같은 지층.
 * 처음 하는 봇(novice) 귀환율이 일반 모드 ±15%p 밖인 날은 FIX 표의 후보 번호로 바꾼다. 표에 없는 날은 후보 0. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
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
  var FIX = {"2026-12-31":6, "2027-01-01":1, "2027-01-02":1, "2027-01-03":1, "2027-01-04":3, "2027-01-06":1, "2027-01-08":4, "2027-01-09":1, "2027-01-11":2, "2027-01-12":1, "2027-01-13":3, "2027-01-14":4, "2027-01-15":1, "2027-01-17":2, "2027-01-18":1, "2027-01-19":2, "2027-01-20":3, "2027-01-21":1, "2027-01-22":1, "2027-01-23":1, "2027-01-24":5, "2027-01-25":6, "2027-01-26":3, "2027-01-27":1, "2027-01-29":1};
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
})(typeof window !== 'undefined' ? window : globalThis);

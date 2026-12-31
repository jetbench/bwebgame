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
  var FIX = {"2027-01-07":1, "2027-01-08":1, "2027-01-09":1, "2027-01-10":3, "2027-01-11":5, "2027-01-14":1, "2027-01-15":1, "2027-01-16":1, "2027-01-19":5, "2027-01-21":1, "2027-01-23":1, "2027-01-26":1, "2027-01-27":1, "2027-01-29":2, "2027-02-05":2, "2027-02-07":3, "2027-02-08":1, "2027-02-11":1, "2027-02-12":1, "2027-02-16":1, "2027-02-19":3, "2027-02-21":2, "2027-02-22":1, "2027-02-23":1, "2027-02-24":2, "2027-02-26":1, "2027-03-01":6, "2027-03-02":5, "2027-03-03":1, "2027-03-06":3, "2027-03-08":3, "2027-03-12":2, "2027-03-15":1, "2027-03-16":1, "2027-03-17":3, "2027-03-20":2, "2027-03-21":2, "2027-03-22":6, "2027-03-24":1, "2027-03-26":1, "2027-03-28":1, "2027-03-29":2, "2027-04-03":1, "2027-04-04":2, "2027-04-08":2, "2027-04-20":1, "2027-04-23":1, "2027-04-24":2, "2027-04-25":1, "2027-04-26":1, "2027-04-28":1, "2027-04-29":1, "2027-04-30":4};
  /* @@END@@ */
  /* 표가 검증한 마지막 날 (bot-sim --daily --write 가 고쳐 씀, 회의 #13). 그 뒤 날짜는 후보 0 (검증 안 됨) */
  var FIX_END = '2027-04-30';
  function daysTo(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  /** 개발 주소에서만: 표가 끝나기 14일 전부터 콘솔 경고 (운영 화면·콘솔엔 아무것도 안 나옴) */
  function tableWarn() {
    if (!isDev() || typeof console === 'undefined') return;
    var left = daysTo(kstDate(now()), FIX_END);
    if (left <= 14) console.warn('[오늘의 비행] 데일리 시드표가 ' + FIX_END + ' 에 끝나요 (' + (left < 0 ? -left + '일 지남' : left + '일 남음') + ') → node games/01-sky-raid/tools/bot-sim.js 200 --daily --from <다음 날> --days 90 --write');
  }
  try { tableWarn(); } catch (e) { /* 무시 */ }

  G.daily = {
    fnv: fnv, kstDate: kstDate, candidate: candidate, FIX: FIX, FIX_END: FIX_END,
    /** 표 끝까지 남은 날 (오늘 기준, 음수 = 지남) */
    tableDaysLeft: function () { return daysTo(kstDate(now()), FIX_END); },
    /** 그날의 시드 (후보 대체 반영) */
    seedFor: function (date) { return candidate(date, FIX[date] || 0); },
    today: function () { return kstDate(now()); },
    now: now, setDevNow: setDevNow,
    /** 2027-01-01(KST) 하루만 새해 문구 (시드는 그대로) */
    isNewYear: function (date) { return (date || kstDate(now())) === '2027-01-01'; }
  };
})();

/* 출처: games/05-block-jigsaw/js/daily.js 복사 → 바꾼 점: 소금 'buggi-chalk-daily:'(config.daily), 그림 고르기 대신
 * seedFor(date) = fnv(소금 + 날짜) 하나 → 그 시드로 core.plan 이 비 원·몹 순서를 정한다(같은 날 모두 같은 비).
 * 오늘의 비 예보: KST 날짜 → 시드 (DOM 없음 → node 봇도 그대로 쓴다). */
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
  function kstDate(ms) {
    var d = new Date((ms == null ? Date.now() : ms) + D.kstOffsetMin * 60000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  /* 개발용 시계 (file://·localhost·127.0.0.1 에서만): ?devnow=YYYY-MM-DD 또는 YYYY-MM-DDTHH:MM (KST). 운영 주소에서는 무시 */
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

  /** 그날의 시드 → 비 패턴·몹 순서 (모두 같은 판) */
  function seedFor(date) { return fnv(D.salt + date) || 1; }

  G.daily = {
    fnv: fnv, kstDate: kstDate, seedFor: seedFor,
    today: function () { return kstDate(now()); },
    now: now, setDevNow: setDevNow,
    isNewYear: function (date) { return (date || kstDate(now())) === '2027-01-01'; }
  };
})(typeof window !== 'undefined' ? window : globalThis);

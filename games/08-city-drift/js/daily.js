/* 출처: games/07-buggi-chalk/js/daily.js 복사 (원본 05) → 바꾼 점: 소금 'buggi-city-drift-daily:'(config.daily), cityFor(date) = 그날의 도시. KST 날짜 → 시드. */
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

  /** 그날의 시드 → 오늘의 도시 (모두 같은 도시·같은 차·같은 조건) */
  function seedFor(date) { return fnv(D.salt + date) || 1; }
  /** 오늘의 도시: 날마다 돌아가며 (날짜 번호 순서 → 같은 도시가 이틀 연속 안 나옴).
   * (v0.4) 순환 목록은 날짜로 고름(config.daily.rotations): 2027-01-02(발표일)까지는 v0.3 의 3도시 그대로(day % 3) → 지난 날짜·오늘 공식 기록의 도시 불변.
   *   6도시 순환은 다음 날부터, 그날부터 센 날짜 번호 % 6. 도시를 더 늘릴 때도 새 from 을 붙이면 지난 날짜는 안 바뀜 */
  function dayNo(date) { var a = date.split('-'); return Math.floor(Date.UTC(+a[0], +a[1] - 1, +a[2]) / 86400000); }
  function cityFor(date) {
    var rots = D.rotations || [{ from: null, cities: G.CITIES.map(function (c) { return c.id; }), epoch: 0 }], r = rots[0];
    for (var i = 1; i < rots.length; i++) if (rots[i].from && date >= rots[i].from) r = rots[i];
    var n = r.cities.length, day = dayNo(date) - (r.from ? dayNo(r.from) : (r.epoch || 0));
    return G.cityById(r.cities[(day % n + n) % n]);
  }

  G.daily = {
    fnv: fnv, kstDate: kstDate, dayNo: dayNo, seedFor: seedFor, cityFor: cityFor,
    today: function () { return kstDate(now()); },
    now: now, setDevNow: setDevNow,
    isNewYear: function (date) { return (date || kstDate(now())) === '2027-01-01'; }
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* 오늘의 보스: 한국 시간(KST, UTC+9) 날짜로 정한다. 같은 날이면 누구나 같은 보스·같은 변형. 하루 보상은 처음 이길 때 1번.
 * ?devnow=2027-01-01 · 2027-01-01T23:59 · 2026-12-31T23:59:50 (file://·localhost 에서만) 으로 시계를 바꿔 볼 수 있다. */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var off = 0;
  try {
    var loc = root.location, m = loc && /[?&]devnow=([0-9T:-]+)/.exec(loc.search);
    if (m && (loc.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(loc.hostname))) {
      var p = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d))?)?$/.exec(m[1]);   // 날짜만(=그날 0시 KST)·분·초 모두 받음
      if (p) off = Date.UTC(+p[1], +p[2] - 1, +p[3], +(p[4] || 0), +(p[5] || 0), +(p[6] || 0)) - 540 * 60000 - Date.now();
    }
  } catch (e) { /* 무시 */ }
  function now() { return Date.now() + off; }
  function kstDate(ms) { var d = new Date((ms == null ? now() : ms) + 9 * 3600000); return d.toISOString().slice(0, 10); }
  function msToMidnight() { var t = now() + 9 * 3600000; return 86400000 - (t % 86400000); }
  G.daily = { now: now, today: function () { return kstDate(); }, kstDate: kstDate, msToMidnight: msToMidnight };
})(typeof window !== 'undefined' ? window : globalThis);

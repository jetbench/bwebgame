/* 출처: 10번 컬러 플로우 daily.js 복사(10번은 2027-01-03 종료, 원본 07번) → 바꾼 점: 11번 소금(config.daily.salt) · 오늘의 조건(mods 하나) · 이모지 한 줄 공유.
 * 오늘의 기록 도전: KST 날짜 시드 (DOM 없음). ?devnow=YYYY-MM-DD[THH:MM] 로 날짜 리허설 (file://·localhost 에서만). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var D = G.CONFIG.daily, CF = G.CONFIG;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function kstDate(ms) {
    var d = new Date((ms == null ? Date.now() : ms) + D.kstOffsetMin * 60000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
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
  /** 그날 시드 (같은 날 = 같은 값) */
  function seedFor(date) { return G.U.hash(D.salt + date); }
  /** 그날 조건 하나 (같은 날 = 같은 조건). 연달아 같은 조건이 오지 않게 전날과 겹치면 다음 것 */
  function modFor(date) {
    var i = seedFor(date) % D.mods.length, a = String(date).split('-'), t = Date.UTC(+a[0], +a[1] - 1, +a[2]) - 86400000, p = new Date(t);
    var prev = seedFor(p.getUTCFullYear() + '-' + pad(p.getUTCMonth() + 1) + '-' + pad(p.getUTCDate())) % D.mods.length;
    if (prev === i) i = (i + 1) % D.mods.length;
    return D.mods[i];
  }
  function medalEmoji(m) { return m === 'gold' ? '🥇' : m === 'silver' ? '🥈' : m === 'bronze' ? '🥉' : ''; }
  /** 이모지 한 줄: 버기 컵 1/3 🦘1.42m🥇 🏃10.84🥈 🥌7점🥉 */
  function shareText(date, rec, practice) {
    var a = String(date).split('-'), head = '버기 컵 ' + (+a[1]) + '/' + (+a[2]);
    var parts = CF.order.map(function (id) {
      var r = rec && rec[id]; if (!r || r.score == null) return CF.emoji[id] + '—';
      var v = id === 'hj' ? r.score.toFixed(2) + 'm' : id === 'sp' ? r.score.toFixed(2) : r.score + '점';
      return CF.emoji[id] + v + medalEmoji(G.MEET ? G.MEET.medal(id, r.score) : null);
    });
    return head + ' ' + parts.join(' ') + (practice ? ' (연습)' : '');
  }
  G.daily = { kstDate: kstDate, today: function () { return kstDate(now()); }, now: now, setDevNow: setDevNow, isDev: isDev, seedFor: seedFor, modFor: modFor, shareText: shareText, medalEmoji: medalEmoji };
})(typeof window !== 'undefined' ? window : globalThis);

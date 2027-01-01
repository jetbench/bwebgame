/* (v0.5.1 스프린트 #22) 「오늘의 던전」: KST 날짜 → 그날의 스테이지·시드 (모두 같은 판). DOM 없음 → node 봇(tools/bot-sim.js --daily-day)도 그대로 쓴다.
 * 출처: games/07-buggi-chalk/js/daily.js 의 fnv·kstDate·?devnow 를 따름 (소금만 다름).
 * 스테이지 = 날마다 차례로 바뀜 (1→6, 같은 스테이지가 이틀 잇따르지 않음). 난이도 = config.daily.hp[스테이지] 로 맞춤 (처음 봇 30일 편차 ≤15pp).
 * 부적 제시 = core.offerRng (날짜 시드 + 층 + 가진 부적) → 같은 날 같은 선택이면 누구나 같은 부적이 나옴. 강화(시작 HP·부적 칸)는 안 씀 = 모두 같은 조건. */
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
  /** 날짜 → 2027-01-01 부터 며칠째 (음수 가능) */
  function dayNo(date) { var p = date.split('-'); return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - Date.UTC(2027, 0, 1)) / 86400000); }
  function addDays(date, n) { var p = date.split('-'), t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]) + n * 86400000); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); }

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

  /** 그날의 던전 {date, seed, stage, hp} */
  function def(date) {
    var n = dayNo(date), k = ((n % D.cycle.length) + D.cycle.length) % D.cycle.length, st = D.cycle[k];
    return { date: date, seed: (fnv(D.salt + date) % 1000000007) || 1, stage: st, hp: D.hp[st - 1] || 1 };
  }

  G.daily = {
    fnv: fnv, kstDate: kstDate, def: def, dayNo: dayNo, addDays: addDays,
    today: function () { return kstDate(now()); },
    now: now, setDevNow: setDevNow
  };
})(typeof window !== 'undefined' ? window : globalThis);

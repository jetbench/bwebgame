/* 출처: 10번 컬러 플로우 storage.js 복사(10번은 2027-01-03 종료, 원본 07번) → buggi11_ 키(config.keys)와 11번 기록(종목 최고·고스트·오늘의 기록 도전·설정)으로 바꿈.
 * localStorage 래퍼. 절대 throw 하지 않는다 (시크릿 모드·저장 막힘이면 메모리에만). */
(function () {
  'use strict';
  var G = window.G;
  var K = G.CONFIG.keys;
  var memory = {}, blocked = false;
  function rawGet(key) {
    if (blocked && Object.prototype.hasOwnProperty.call(memory, key)) return memory[key];
    try { var v = window.localStorage.getItem(key); if (v !== null) return v; } catch (e) { blocked = true; }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }
  function rawSet(key, value) {
    memory[key] = String(value);
    try { window.localStorage.setItem(key, String(value)); return true; } catch (e) { blocked = true; return false; }
  }
  function json(key, def) { try { var o = JSON.parse(rawGet(key) || 'null'); return o == null ? def : o; } catch (e) { return def; } }
  try { var t = '__buggi11_t'; window.localStorage.setItem(t, '1'); window.localStorage.removeItem(t); } catch (e) { blocked = true; }
  function reduce() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }

  G.storage = {
    blocked: function () { return blocked; },
    /** 종목 최고 {hj:{score,at}, …} */
    getBest: function () { var o = json(K.best, {}); return o && typeof o === 'object' ? o : {}; },
    /** 최고 기록이면 저장하고 true */
    setBest: function (id, score, ghost) {
      var o = this.getBest(), cur = o[id];
      if (cur && cur.score != null && !G.MEET.better(id, score, cur.score)) return false;
      if (!score) return false;
      o[id] = { score: score, at: G.daily.today() }; rawSet(K.best, JSON.stringify(o));
      if (ghost) { var gh = json(K.ghost, {}); if (!gh || typeof gh !== 'object') gh = {}; gh[id] = ghost; rawSet(K.ghost, JSON.stringify(gh)); }
      return true;
    },
    getGhost: function (id) { var gh = json(K.ghost, {}); return gh && gh[id] ? gh[id] : null; },
    /** 오늘의 기록 도전 {date, tries, done, off:{hj,sp,cu}, prac:{…}} — 다른 날이면 새로 */
    getDaily: function (date) {
      var d = json(K.daily, null);
      if (!d || d.date !== date) return { date: date, tries: 0, done: false, off: {}, prac: {} };
      d.off = d.off || {}; d.prac = d.prac || {}; return d;
    },
    setDaily: function (d) {
      // 자정 넘긴 판: 저장된 날이 이 판 날짜보다 뒤면(벌써 새 날 기록이 있으면) 덮어쓰지 않음
      var cur = json(K.daily, null);
      if (cur && cur.date && d.date < cur.date) return false;
      return rawSet(K.daily, JSON.stringify(d));
    },
    getMute: function () { return rawGet(K.mute) === '1'; },
    setMute: function (m) { rawSet(K.mute, m ? '1' : '0'); },
    getShake: function () { var v = rawGet(K.shake); if (v === 'on' || v === 'off') return v; return reduce() ? 'off' : 'on'; },
    setShake: function (v) { rawSet(K.shake, v === 'on' ? 'on' : 'off'); },
    getCrowd: function () { return rawGet(K.crowd) === 'off' ? 'off' : 'on'; },
    setCrowd: function (v) { rawSet(K.crowd, v === 'off' ? 'off' : 'on'); },
    getMode: function () { return rawGet(K.mode) === 'hold' ? 'hold' : 'tap'; },
    setMode: function (v) { rawSet(K.mode, v === 'hold' ? 'hold' : 'tap'); },
    getOnboard: function () { return rawGet(K.onboard) === '1'; },
    setOnboard: function () { rawSet(K.onboard, '1'); },
    bump: function (id) { var s = json(K.stats, {}); if (!s || typeof s !== 'object') s = {}; s.tries = s.tries || {}; s.tries[id] = (s.tries[id] | 0) + 1; rawSet(K.stats, JSON.stringify(s)); },
    bumpMeet: function () { var s = json(K.stats, {}); if (!s || typeof s !== 'object') s = {}; s.meets = (s.meets | 0) + 1; rawSet(K.stats, JSON.stringify(s)); }
  };
})();

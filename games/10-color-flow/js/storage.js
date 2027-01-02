/* 출처: games/07-buggi-chalk/js/storage.js 복사 → buggi10_ 키(config.keys)와 10번 기록(별·도감·연패·이어하기·오늘의 버기 그림)으로 바꿈.
 * localStorage 래퍼. 절대 throw 하지 않는다 (시크릿 모드·저장 막힘이면 메모리에만). */
(function () {
  'use strict';
  var G = window.G;
  var K = G.CONFIG.keys;
  var memory = {}, blocked = false;

  function rawGet(key) {
    try { var v = window.localStorage.getItem(key); if (v !== null) return v; } catch (e) { blocked = true; }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }
  function rawSet(key, value) {
    memory[key] = String(value);
    try { window.localStorage.setItem(key, String(value)); return true; } catch (e) { blocked = true; return false; }
  }
  function rawDel(key) { delete memory[key]; try { window.localStorage.removeItem(key); } catch (e) { /* 무시 */ } }
  function json(key, def) { try { var o = JSON.parse(rawGet(key) || 'null'); return o == null ? def : o; } catch (e) { return def; } }
  try { var t = '__buggi10_t'; window.localStorage.setItem(t, '1'); window.localStorage.removeItem(t); } catch (e) { blocked = true; }

  G.storage = {
    blocked: function () { return blocked; },
    /** 별: {스테이지: 1~3} */
    getStars: function () { var o = json(K.stars, {}); return o && typeof o === 'object' ? o : {}; },
    setStar: function (id, n) { var o = this.getStars(); if ((o[id] | 0) < n) { o[id] = n; rawSet(K.stars, JSON.stringify(o)); } return o; },
    /** 도감: 완성한 그림 ['1', '2', 'd2027-01-02' …] */
    getDex: function () { var a = json(K.dex, []); return Array.isArray(a) ? a : []; },
    addDex: function (k) { var a = this.getDex(); k = String(k); if (a.indexOf(k) < 0) { a.push(k); rawSet(K.dex, JSON.stringify(a)); return true; } return false; },
    /** 연패: {스테이지: 연속 실패 수} (클리어하면 0) */
    getFails: function (id) { var o = json(K.fails, {}); return o && typeof o === 'object' ? (o[id] | 0) : 0; },
    setFails: function (id, n) { var o = json(K.fails, {}); if (!o || typeof o !== 'object') o = {}; o[id] = n | 0; rawSet(K.fails, JSON.stringify(o)); },
    /** 이어하기 (판 도중 새로고침 → 그 판 복원). (v0.1.1) 스테이지 판과 오늘의 버기 판을 따로 저장 → 데일리가 스테이지 이어하기를 덮어쓰지 않음.
     *  kind = 'daily' | 그 밖(스테이지). 예전(v0.1) 한 칸 저장에 데일리 판이 있으면 데일리 칸으로 읽힘 */
    getRun: function (kind) {
      var d = kind === 'daily', o = json(d ? K.run + '_daily' : K.run, null);
      if (d && !(o && o.st)) { var old = json(K.run, null); if (old && old.meta && old.meta.mode === 'daily') o = old; }
      if (!d && o && o.meta && o.meta.mode === 'daily') o = null;
      return o && o.st && o.st.v === 1 ? o : null;
    },
    setRun: function (o) { try { var d = o && o.meta && o.meta.mode === 'daily'; if (d) { var old = json(K.run, null); if (old && old.meta && old.meta.mode === 'daily') rawDel(K.run); } return rawSet(d ? K.run + '_daily' : K.run, JSON.stringify(o)); } catch (e) { return false; } },
    clearRun: function (kind) {
      if (kind === 'daily') { rawDel(K.run + '_daily'); var old = json(K.run, null); if (old && old.meta && old.meta.mode === 'daily') rawDel(K.run); }
      else if (kind) rawDel(K.run);
      else { rawDel(K.run); rawDel(K.run + '_daily'); }
    },
    getMute: function () { return rawGet(K.mute) === '1'; },
    setMute: function (m) { return rawSet(K.mute, m ? '1' : '0'); },
    /** 흔들림: 'on' | 'off'. 저장값이 없으면 prefers-reduced-motion 이면 off, 아니면 on */
    getShake: function () {
      var v = rawGet(K.shake);
      if (v === 'off' || v === 'on') return v;
      try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'off'; } catch (e) { /* 무시 */ }
      return 'on';
    },
    setShake: function (v) { return rawSet(K.shake, v === 'on' ? 'on' : 'off'); },
    getBig: function () { return rawGet(K.big) === 'on'; },
    setBig: function (b) { return rawSet(K.big, b ? 'on' : 'off'); },
    /** 오늘의 버기 그림 {date, tries, done, ok, taps, free, left} — 그날 것만. done = 공식 첫 판이 끝남, tries = 시작한 판 수 */
    getDaily: function (date) {
      var o = json(K.daily, null);
      if (o && o.date === date) return { date: date, tries: Math.max(0, o.tries | 0), done: !!o.done, ok: !!o.ok, taps: o.taps | 0, free: o.free | 0, left: o.left | 0, prac: o.prac || null };
      return { date: date, tries: 0, done: false, ok: false, taps: 0, free: 0, left: 0, prac: null };
    },
    setDaily: function (d) { try { return rawSet(K.daily, JSON.stringify(d)); } catch (e) { return false; } },
    isOnboarded: function () { return rawGet(K.onboard) === '1'; },
    setOnboarded: function () { return rawSet(K.onboard, '1'); }
  };
})();

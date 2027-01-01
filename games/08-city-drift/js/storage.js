/* 출처: games/07-buggi-chalk/js/storage.js 복사 → buggi8_ 키(config.keys)와 8번 기록(코인·차·색·도시별 기록·고스트·오늘의 도시)으로 바꿈.
 * localStorage 래퍼. 절대 throw 하지 않는다 (시크릿 모드·저장 막힘이면 메모리에만). */
(function () {
  'use strict';
  var G = window.G;
  var K = G.CONFIG.keys;
  var memory = {};

  function rawGet(key) {
    try { var v = window.localStorage.getItem(key); if (v !== null) return v; } catch (e) { /* 접근 불가 */ }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }
  function rawSet(key, value) {
    memory[key] = String(value);
    try { window.localStorage.setItem(key, String(value)); return true; } catch (e) { return false; }
  }
  function getJSON(key, def) { try { var o = JSON.parse(rawGet(key) || 'null'); return o == null ? def : o; } catch (e) { return def; } }
  function setJSON(key, o) { try { return rawSet(key, JSON.stringify(o)); } catch (e) { return false; } }

  G.storage = {
    getCoins: function () { var v = Math.floor(Number(rawGet(K.coins))); return isFinite(v) && v > 0 ? v : 0; },
    addCoins: function (n) { var v = G.storage.getCoins() + (n | 0); rawSet(K.coins, Math.max(0, v)); return v; },
    /** 가진 차 목록 (첫 차는 늘 있음) */
    getCars: function () { var a = getJSON(K.cars, []); if (!Array.isArray(a)) a = []; if (a.indexOf('kart') < 0) a.unshift('kart'); return a; },
    addCar: function (id) { var a = G.storage.getCars(); if (a.indexOf(id) < 0) a.push(id); setJSON(K.cars, a); },
    getCar: function () { var id = rawGet(K.car), own = G.storage.getCars(); return own.indexOf(id) >= 0 ? id : 'kart'; },
    setCar: function (id) { rawSet(K.car, id); },
    /** 차마다 색 {kart: '#..'} */
    getPaint: function (id) { var o = getJSON(K.paint, {}); var v = o && o[id]; return typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : G.CONFIG.paints[0]; },
    setPaint: function (id, hex) { var o = getJSON(K.paint, {}); if (!o || typeof o !== 'object') o = {}; o[id] = hex; setJSON(K.paint, o); },
    /** 도시별 기록 {seoul: {race: 최고 순위, raceT: 그때 시간, ta: 타임어택 초, drift: 점수, combo: 최고 콤보}} */
    getBest: function () { var o = getJSON(K.best, {}); return o && typeof o === 'object' ? o : {}; },
    setBest: function (o) { return setJSON(K.best, o); },
    /** 고스트: 도시별 타임어택 최고 기록 주행 {t: 초, car, paint, f: 10Hz 프레임 '[x,y,a]..'} */
    getGhost: function (id) { var o = getJSON(K.ghost + id, null); return o && Array.isArray(o.f) ? o : null; },
    setGhost: function (id, o) { return setJSON(K.ghost + id, o); },
    /** 오늘의 도시 {date, city, tries, done, best(초), drift, combo, laps:[..]} — 그날 것만 */
    getDaily: function (date) {
      var o = getJSON(K.daily, null);
      if (o && o.date === date) return { date: date, city: o.city, tries: Math.max(0, o.tries | 0), done: !!o.done, best: +o.best || 0, drift: o.drift | 0, combo: o.combo | 0, laps: Array.isArray(o.laps) ? o.laps : [], ghost: Array.isArray(o.ghost) ? o.ghost : null };
      return { date: date, city: null, tries: 0, done: false, best: 0, drift: 0, combo: 0, laps: [], ghost: null };
    },
    setDaily: function (d) { return setJSON(K.daily, d); },
    getMute: function () { return rawGet(K.mute) === '1'; },
    setMute: function (m) { return rawSet(K.mute, m ? '1' : '0'); },
    /** 흔들림: 'on' | 'off'. 저장값이 없으면 prefers-reduced-motion 이면 off, 아니면 on(약하게) */
    getShake: function () {
      var v = rawGet(K.shake);
      if (v === 'off' || v === 'on') return v;
      try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'off'; } catch (e) { /* 무시 */ }
      return 'on';
    },
    setShake: function (v) { return rawSet(K.shake, v === 'on' ? 'on' : 'off'); },
    /** 화질: 'auto' | 'high' | 'low' */
    getQuality: function () { var v = rawGet(K.quality); return v === 'high' || v === 'low' ? v : 'auto'; },
    setQuality: function (v) { return rawSet(K.quality, v); },
    isOnboarded: function () { return rawGet(K.onboard) === '1'; },
    setOnboarded: function () { return rawSet(K.onboard, '1'); }
  };
})();

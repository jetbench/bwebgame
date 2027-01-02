/* 출처: games/07-buggi-chalk/js/storage.js 복사 → buggi8_ 키(config.keys)와 8번 기록(코인·차·색·도시별 기록·고스트·오늘의 도시)으로 바꿈.
 * localStorage 래퍼. 절대 throw 하지 않는다 (시크릿 모드·저장 막힘이면 메모리에만). */
(function () {
  'use strict';
  var G = window.G;
  var K = G.CONFIG.keys;
  var memory = {};

  function rawGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { /* 접근 불가 → 메모리 */ }   // 저장소가 되면 그쪽이 진짜 (다른 탭·허브가 지운 값 되살리지 않음)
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
    /** 오늘의 도시 {date, city, tries, done, best(초, 0 = 완주 못 함), medal, big(큰 부스트 수), longest, drift, combo, laps:[..], off} — 그날 것만.
     * off (v0.3, 7번과 같은 규칙): 공식 첫 판 {live: true, id} → 끝나면 {live: false, time} · 중간에 나가면 {live: false, quit: true}.
     * 허브는 done === true 일 때만 ✓ (best > 0 이면 기록). */
    getDaily: function (date) {
      var o = getJSON(K.daily, null);
      if (o && o.date === date) return { date: date, city: o.city || null, tries: Math.max(0, o.tries | 0), done: !!o.done, best: +o.best || 0, medal: typeof o.medal === 'string' ? o.medal : null, big: o.big | 0, longest: +o.longest || 0, drift: o.drift | 0, combo: o.combo | 0, laps: Array.isArray(o.laps) ? o.laps : [], off: o.off && typeof o.off === 'object' ? o.off : null };
      return { date: date, city: null, tries: 0, done: false, best: 0, medal: null, big: 0, longest: 0, drift: 0, combo: 0, laps: [], off: null };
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
    setOnboarded: function () { return rawSet(K.onboard, '1'); },
    clearOnboarded: function () { return rawSet(K.onboard, '0'); },
    /** (v0.3) 버기 면허 {1: {s: 별 1~3, t: 최고 통과 시간}, ...} */
    getLic: function () { var o = getJSON(K.lic, {}); if (!o || typeof o !== 'object') return {}; var r = {}; for (var k in o) { var v = o[k]; if (v && (v.s | 0) > 0) r[k] = { s: Math.min(3, v.s | 0), t: +v.t || 0 }; } return r; },
    setLic: function (o) { return setJSON(K.lic, o); },
    /** (v0.4) 월드 투어 여권 도장 {seoul: 'YYYY-MM-DD'(찍은 날), ...} — 그 도시에서 메달(동 이상)을 처음 딴 날 */
    getPassport: function () { var o = getJSON(K.passport, {}); if (!o || typeof o !== 'object' || Array.isArray(o)) return {}; var r = {}; for (var k in o) if (o[k]) r[k] = String(o[k]); return r; },
    setPassport: function (o) { return setJSON(K.passport, o); }
  };
})();

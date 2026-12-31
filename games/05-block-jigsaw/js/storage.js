/* 출처: games/03-buggi-dig/js/storage.js 복사 → buggi5_ 키(config.keys)와 5번 기록(그림별 별·최고 시간·도감·오늘의 그림)으로 바꿈.
 * localStorage 래퍼. 절대 throw 하지 않는다 (시크릿 모드·저장 막힘이면 메모리에만). */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, K = C.keys, N = C.pictures.length;
  var memory = {};

  function rawGet(key) {
    try { var v = window.localStorage.getItem(key); if (v !== null) return v; } catch (e) { /* 접근 불가 */ }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }
  function rawSet(key, value) {
    memory[key] = String(value);
    try { window.localStorage.setItem(key, String(value)); return true; } catch (e) { return false; }
  }
  function rawDel(key) {
    delete memory[key];
    try { window.localStorage.removeItem(key); } catch (e) { /* 무시 */ }
  }
  /** 길이 N 숫자 배열 (각 0..max) */
  function getArr(key, max) {
    var out = [];
    for (var i = 0; i < N; i++) out.push(0);
    try {
      var a = JSON.parse(rawGet(key) || '[]');
      if (Array.isArray(a)) for (var j = 0; j < N; j++) { var v = Math.floor(Number(a[j])); if (isFinite(v) && v > 0) out[j] = Math.min(v, max); }
    } catch (e) { /* 빈 배열 */ }
    return out;
  }
  function setArr(key, a) { return rawSet(key, JSON.stringify(a.map(function (v) { return v | 0; }))); }

  G.storage = {
    getStars: function () { return getArr(K.stars, 3); },
    setStars: function (a) { return setArr(K.stars, a); },
    getBest: function () { return getArr(K.best, 99999); },
    setBest: function (a) { return setArr(K.best, a); },
    getDex: function () { return getArr(K.dex, 1).map(function (v) { return v === 1; }); },
    setDex: function (d) { return setArr(K.dex, d.map(function (v) { return v ? 1 : 0; })); },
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
    /** 이어하기 판. key = K.run(일반, 기본) 또는 K.runDaily(오늘의 그림) — 회의 #16 에서 둘로 나눔 */
    getRun: function (key) { try { return G.core.validate(JSON.parse(rawGet(key || K.run) || 'null')); } catch (e) { return null; } },
    setRun: function (run, key) { try { return rawSet(key || K.run, JSON.stringify(run)); } catch (e) { return false; } },
    clearRun: function (key) { rawDel(key || K.run); },
    /** 오늘의 그림 기록 (그날 것만, 날이 바뀌면 빈 기록). done = 첫 완성 기록이 있음 */
    getDaily: function (date) {
      try {
        var o = JSON.parse(rawGet(K.daily) || 'null');
        if (o && o.date === date) return { date: date, plays: o.plays | 0, done: !!o.done, stars: Array.isArray(o.stars) ? o.stars.map(Boolean) : null, time: +o.time || 0, hint: !!o.hint, pieces: o.pieces | 0, diff: o.diff >= 0 && o.diff <= 2 ? o.diff | 0 : null };
      } catch (e) { /* 빈 기록 */ }
      return { date: date, plays: 0, done: false, stars: null, time: 0, hint: false, pieces: 0, diff: null };
    },
    setDaily: function (d) { try { return rawSet(K.daily, JSON.stringify(d)); } catch (e) { return false; } },
    isOnboarded: function () { return rawGet(K.onboard) === '1'; },
    setOnboarded: function () { return rawSet(K.onboard, '1'); }
  };
})();

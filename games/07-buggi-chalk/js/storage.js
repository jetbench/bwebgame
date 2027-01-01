/* 출처: games/05-block-jigsaw/js/storage.js 복사 → buggi7_ 키(config.keys)와 7번 기록(최고 점수·오늘의 비 예보)으로 바꿈.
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

  G.storage = {
    getBest: function () { var v = Math.floor(Number(rawGet(K.best))); return isFinite(v) && v > 0 ? v : 0; },
    setBest: function (v) { return rawSet(K.best, v | 0); },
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
    /** 오늘의 비 예보 기록 (그날 것만, 날이 바뀌면 빈 기록). done = 공식 첫 판이 끝남, best = 그 첫 판 점수(v0.3: 첫 판 기준), tries = 시작한 판 수 */
    getDaily: function (date) {
      try {
        var o = JSON.parse(rawGet(K.daily) || 'null');
        // v0.3: off = 그날 첫 판(공식) {live, score, win, wave, quit} — live = 지금 하고 있는 공식 판 (중간에 나가면 0점 공식 판)
        if (o && o.date === date) return { date: date, done: !!o.done, best: Math.max(0, o.best | 0), tries: Math.max(0, o.tries | 0), win: !!o.win, rec: o.rec || null, off: o.off && typeof o.off === 'object' ? o.off : null };
      } catch (e) { /* 빈 기록 */ }
      return { date: date, done: false, best: 0, tries: 0, win: false, rec: null, off: null };
    },
    setDaily: function (d) { try { return rawSet(K.daily, JSON.stringify(d)); } catch (e) { return false; } },
    isOnboarded: function () { return rawGet(K.onboard) === '1'; },
    setOnboarded: function () { return rawSet(K.onboard, '1'); }
  };
})();

/* localStorage 래퍼. 시크릿 모드/차단/깨진 값이어도 절대 throw 하지 않는다. */
(function () {
  'use strict';
  var G = window.G;
  var memory = {}; // 저장소를 못 쓰면 세션 동안만 메모리에 보관

  function rawGet(key) {
    try {
      var v = window.localStorage.getItem(key);
      if (v !== null) return v;
    } catch (e) { /* 접근 불가 */ }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }

  function rawSet(key, value) {
    memory[key] = String(value);
    try {
      window.localStorage.setItem(key, String(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  G.storage = {
    getBest: function () {
      var n = Math.floor(Number(rawGet(G.CONFIG.storageKey)));
      return isFinite(n) && n > 0 && n < 1e7 ? n : 0;
    },
    setBest: function (n) {
      n = Math.floor(Number(n));
      if (!isFinite(n) || n < 0) return false;
      return rawSet(G.CONFIG.storageKey, n);
    },
    isOnboarded: function () {
      return rawGet(G.CONFIG.onboardKey) === '1';
    },
    setOnboarded: function () {
      return rawSet(G.CONFIG.onboardKey, '1');
    }
  };
})();

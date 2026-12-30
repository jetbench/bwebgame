/* localStorage 래퍼. 시크릿 모드/차단/깨진 값이어도 절대 throw 하지 않는다. (먹실 홉에서 재사용) */
(function () {
  'use strict';
  var G = window.G;
  var K = G.CONFIG.keys;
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

  function getInt(key, max) {
    var n = Math.floor(Number(rawGet(key)));
    return isFinite(n) && n > 0 && n < max ? n : 0;
  }

  G.storage = {
    getBest: function () { return getInt(K.best, 1e7); },
    setBest: function (n) {
      n = Math.floor(Number(n));
      if (!isFinite(n) || n < 0) return false;
      return rawSet(K.best, n);
    },
    getCoins: function () { return getInt(K.coins, 1e9); },
    setCoins: function (n) {
      n = Math.floor(Number(n));
      if (!isFinite(n) || n < 0) n = 0;
      return rawSet(K.coins, n);
    },
    getUpgrades: function () {
      var out = { magazine: 0, damage: 0 };
      try {
        var o = JSON.parse(rawGet(K.upgrades) || '{}');
        for (var k in out) {
          var v = Math.floor(Number(o && o[k]));
          if (isFinite(v) && v > 0) out[k] = Math.min(v, G.CONFIG.upgrades[k].max);
        }
      } catch (e) { /* 깨진 값 → 기본값 */ }
      return out;
    },
    setUpgrades: function (u) {
      try { return rawSet(K.upgrades, JSON.stringify({ magazine: u.magazine | 0, damage: u.damage | 0 })); }
      catch (e) { return false; }
    },
    getMute: function () { return rawGet(K.mute) === '1'; },
    setMute: function (m) { return rawSet(K.mute, m ? '1' : '0'); },
    isOnboarded: function () { return rawGet(K.onboard) === '1'; },
    /** 흔들림 0 끔 / 1 켬. 예전 값('1' 약하게, '2' 강하게)은 켬으로 옮김. 저장값이 없으면 prefers-reduced-motion → 끔, 아니면 켬 */
    getShake: function () {
      var v = rawGet(K.shake);
      if (v === '0') return 0;
      if (v === '1') return 1;
      if (v === '2') { rawSet(K.shake, '1'); return 1; }
      try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0; } catch (e) { /* 무시 */ }
      return 1;
    },
    setShake: function (m) { return rawSet(K.shake, m ? '1' : '0'); },
    getInt: function (key, max) { return getInt(K[key], max || 1e7); },
    setInt: function (key, n) { n = Math.floor(Number(n)); return rawSet(K[key], isFinite(n) && n > 0 ? n : 0); },
    getJson: function (key) { try { var v = rawGet(K[key]); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    setJson: function (key, o) { try { return rawSet(K[key], o == null ? '' : JSON.stringify(o)); } catch (e) { return false; } },
    setOnboarded: function () { return rawSet(K.onboard, '1'); }
  };
})();

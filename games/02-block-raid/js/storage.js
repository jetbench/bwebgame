/* localStorage 래퍼 (1번 게임 storage.js 를 복사해 buggi2_ 키로 바꿈). 절대 throw 하지 않는다. */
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
  function rawDel(key) {
    delete memory[key];
    try { window.localStorage.removeItem(key); } catch (e) { /* 무시 */ }
  }
  function getInt(key, max) {
    var n = Math.floor(Number(rawGet(key)));
    return isFinite(n) && n > 0 && n < max ? n : 0;
  }

  G.storage = {
    getBest: function () { return getInt(K.best, 100); },
    setBest: function (n) { return rawSet(K.best, Math.max(0, n | 0)); },
    getCoins: function () { return getInt(K.coins, 1e9); },
    setCoins: function (n) { return rawSet(K.coins, Math.max(0, n | 0)); },
    getUpgrades: function () {
      var out = { hp: 0, slot: 0 };
      try {
        var o = JSON.parse(rawGet(K.upgrades) || '{}');
        for (var k in out) {
          var v = Math.floor(Number(o && o[k]));
          if (isFinite(v) && v > 0) out[k] = Math.min(v, G.CONFIG.upgrades[k].max);
        }
      } catch (e) { /* 기본값 */ }
      return out;
    },
    setUpgrades: function (u) { return rawSet(K.upgrades, JSON.stringify({ hp: u.hp | 0, slot: u.slot | 0 })); },
    getMute: function () { return rawGet(K.mute) === '1'; },
    setMute: function (m) { return rawSet(K.mute, m ? '1' : '0'); },
    /** 흔들림: 'off' | 'on'. 예전 값 'weak'·'strong'은 'on'으로 옮김. 저장값 없으면 prefers-reduced-motion 이면 off, 아니면 on */
    getShake: function () {
      var v = rawGet(K.shake);
      if (v === 'off' || v === 'on') return v;
      if (v === 'weak' || v === 'strong') { rawSet(K.shake, 'on'); return 'on'; }
      try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'off'; } catch (e) { /* 무시 */ }
      return 'on';
    },
    setShake: function (v) { return rawSet(K.shake, v === 'on' ? 'on' : 'off'); },
    getRun: function () {
      try { return G.core.validate(JSON.parse(rawGet(K.run) || 'null')); } catch (e) { return null; }
    },
    setRun: function (run) { try { return rawSet(K.run, JSON.stringify(run)); } catch (e) { return false; } },
    clearRun: function () { rawDel(K.run); },
    isOnboarded: function () { return rawGet(K.onboard) === '1'; },
    setOnboarded: function () { return rawSet(K.onboard, '1'); },
    isTutDone: function () { return rawGet(K.tut) === '1'; },
    setTutDone: function () { rawSet(K.onboard, '1'); return rawSet(K.tut, '1'); }
  };
})();

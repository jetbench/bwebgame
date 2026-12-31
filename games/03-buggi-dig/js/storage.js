/* 출처: games/02-block-raid/js/storage.js 복사 → buggi3_ 키(config.keys)와 3번 기록(도감·최고 깊이·최고 정산)으로 바꿈.
 * localStorage 래퍼. 절대 throw 하지 않는다 (시크릿 모드·저장 막힘이면 메모리에만). */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, K = C.keys;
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
    getCoins: function () { return getInt(K.coins, 1e9); },
    setCoins: function (n) { return rawSet(K.coins, Math.max(0, n | 0)); },
    getBestDepth: function () { return getInt(K.bestDepth, 1000); },
    setBestDepth: function (n) { return rawSet(K.bestDepth, Math.max(0, n | 0)); },
    getBestPay: function () { return getInt(K.bestPay, 1e9); },
    setBestPay: function (n) { return rawSet(K.bestPay, Math.max(0, n | 0)); },
    getRuns: function () { return getInt(K.runs, 1e9); },
    setRuns: function (n) { return rawSet(K.runs, Math.max(0, n | 0)); },
    getUpgrades: function () {
      var out = { o2: 0, pick: 0, helm: 0 };
      try {
        var o = JSON.parse(rawGet(K.upgrades) || '{}');
        for (var k in out) {
          var v = Math.floor(Number(o && o[k]));
          if (isFinite(v) && v > 0) out[k] = Math.min(v, C.upgrades[k].max);
        }
      } catch (e) { /* 기본값 */ }
      return out;
    },
    setUpgrades: function (u) { return rawSet(K.upgrades, JSON.stringify({ o2: u.o2 | 0, pick: u.pick | 0, helm: u.helm | 0 })); },
    /** 도감 12칸 (true = 등록) */
    getDex: function () {
      var out = [];
      for (var i = 0; i < C.rares.length; i++) out.push(false);
      try {
        var a = JSON.parse(rawGet(K.dex) || '[]');
        if (Array.isArray(a)) for (var j = 0; j < out.length; j++) out[j] = a[j] === true || a[j] === 1;
      } catch (e) { /* 빈 도감 */ }
      return out;
    },
    setDex: function (d) { return rawSet(K.dex, JSON.stringify(d.map(function (v) { return v ? 1 : 0; }))); },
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
    getRun: function () {
      try { return G.core.validate(JSON.parse(rawGet(K.run) || 'null')); } catch (e) { return null; }
    },
    setRun: function (run) { try { return rawSet(K.run, JSON.stringify(run)); } catch (e) { return false; } },
    clearRun: function () { rawDel(K.run); },
    /** 오늘의 지층 공식 판 이어하기 (일반 이어하기와 따로) */
    getDailyRun: function () {
      try { var o = G.core.validate(JSON.parse(rawGet(K.dailyRun) || 'null')); return o && typeof o.daily === 'string' && !o.practice ? o : null; } catch (e) { return null; }
    },
    setDailyRun: function (run) { try { return rawSet(K.dailyRun, JSON.stringify(run)); } catch (e) { return false; } },
    clearDailyRun: function () { rawDel(K.dailyRun); },
    /** 오늘의 지층 기록 (그날 것만 돌려줌, 날이 바뀌면 빈 기록) */
    getDaily: function (date) {
      try {
        var o = JSON.parse(rawGet(K.daily) || 'null');
        if (o && o.date === date) return { date: date, plays: o.plays | 0, best: o.best && o.best.score >= 0 ? o.best : null };
      } catch (e) { /* 빈 기록 */ }
      return { date: date, plays: 0, best: null };
    },
    /** 저장된 오늘의 지층 날짜 (없으면 null) */
    getDailyDate: function () { try { var o = JSON.parse(rawGet(K.daily) || 'null'); return o && typeof o.date === 'string' ? o.date : null; } catch (e) { return null; } },
    setDaily: function (d) { try { return rawSet(K.daily, JSON.stringify(d)); } catch (e) { return false; } },
    isOnboarded: function () { return rawGet(K.onboard) === '1'; },
    setOnboarded: function () { return rawSet(K.onboard, '1'); }
  };
})();

/* localStorage 래퍼 (옛 1번 storage.js 에서 가져와 고침). 시크릿 모드·차단·깨진 값이어도 throw 하지 않는다. 키 접두사 buggisky_ */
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
  function getInt(key, max) { var n = Math.floor(Number(rawGet(key))); return isFinite(n) && n > 0 && n < max ? n : 0; }

  G.storage = {
    getBest: function () { return getInt(K.best, 1e9); },
    setBest: function (n) { n = Math.floor(Number(n)); return isFinite(n) && n >= 0 ? rawSet(K.best, n) : false; },
    getMute: function () { return rawGet(K.mute) === '1'; },
    setMute: function (m) { return rawSet(K.mute, m ? '1' : '0'); },
    /** 흔들림 0 끔 / 1 켬. 저장값은 규약대로 'on'/'off' (v0.1 의 '1'/'0' 은 읽을 때 옮겨 적는다).
     *  저장값이 없으면 prefers-reduced-motion → 끔, 아니면 켬 */
    getShake: function () {
      var v = rawGet(K.shake);
      if (v === '1') { rawSet(K.shake, 'on'); v = 'on'; }
      else if (v === '0') { rawSet(K.shake, 'off'); v = 'off'; }
      if (v === 'off') return 0;
      if (v === 'on') return 1;
      try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0; } catch (e) { /* 무시 */ }
      return 1;
    },
    setShake: function (m) { return rawSet(K.shake, m ? 'on' : 'off'); },
    /** 깬 가장 높은 스테이지 번호 (0 = 아직 없음) */
    getCleared: function () { return Math.min(G.CONFIG.stageCount, getInt(K.cleared, 100)); },
    setCleared: function (n) { return rawSet(K.cleared, Math.max(0, Math.min(G.CONFIG.stageCount, n | 0))); },
    /** 도감 카드 12칸 (true = 얻음) */
    getCards: function () {
      var out = [];
      for (var i = 0; i < G.CONFIG.stageCount; i++) out.push(false);
      try {
        var a = JSON.parse(rawGet(K.cards) || '[]');
        if (Array.isArray(a)) for (var j = 0; j < out.length; j++) out[j] = a[j] === true || a[j] === 1;
      } catch (e) { /* 깨진 값 → 빈 도감 */ }
      return out;
    },
    setCards: function (a) { try { return rawSet(K.cards, JSON.stringify(a.map(function (v) { return v ? 1 : 0; }))); } catch (e) { return false; } },
    getMilestone: function () { var n = getInt(K.milestone, 13); return n; },
    setMilestone: function (n) { return rawSet(K.milestone, n | 0); },
    /** 오늘의 비행 기록: 날짜가 다르면 새 날 (best 0, tries 0) */
    getDaily: function (date) {
      try {
        var o = JSON.parse(rawGet(K.daily) || 'null');
        if (o && o.date === date) {
          var best = Math.max(0, Math.floor(Number(o.best)) || 0);
          // done = 끝난 판 수 (v0.2.1). 옛 기록(done 없음)은 best > 0 이면 끝난 판 1로 본다
          var done = o.done == null ? (best > 0 ? 1 : 0) : Math.max(0, Math.floor(Number(o.done)) || 0);
          return { date: date, best: best, tries: Math.max(0, Math.floor(Number(o.tries)) || 0), done: done };
        }
      } catch (e) { /* 깨진 값 → 새 날 */ }
      return { date: date, best: 0, tries: 0, done: 0 };
    },
    setDaily: function (o) { try { return rawSet(K.daily, JSON.stringify({ date: o.date, best: o.best | 0, tries: o.tries | 0, done: o.done | 0 })); } catch (e) { return false; } },
    getFlag: function (k) { return rawGet(K[k]) === '1'; },
    setFlag: function (k, v) { return rawSet(K[k], v ? '1' : '0'); }
  };
})();

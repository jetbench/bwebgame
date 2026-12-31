/* 출처: games/03-buggi-dig/js/storage.js 복사 → buggi6_ 키(config.keys)와 6번 저장(캐릭터 하나 = JSON 하나, 오늘의 보스 기록)으로 바꿈.
 * localStorage 래퍼. 절대 throw 하지 않는다 (시크릿 모드·저장 막힘이면 메모리에만). */
(function () {
  'use strict';
  var G = window.G, K = G.CONFIG.keys, memory = {};
  function rawGet(key) {
    try { var v = window.localStorage.getItem(key); if (v !== null) return v; } catch (e) { /* 접근 불가 */ }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }
  function rawSet(key, value) { memory[key] = String(value); try { window.localStorage.setItem(key, String(value)); return true; } catch (e) { return false; } }
  function rawDel(key) { delete memory[key]; try { window.localStorage.removeItem(key); } catch (e) { /* 무시 */ } }
  G.storage = {
    /** 저장 읽기. 깨진 JSON·알 수 없는 모양이면 지우지 않고 백업 키(buggi6_save_bak)로 옮긴 뒤 null (새로 시작해도 옛 저장은 남음) */
    getSave: function () {
      var raw = rawGet(K.save), S = null;
      if (raw == null || raw === '') return null;
      try { S = G.core.validate(JSON.parse(raw)); } catch (e) { S = null; }
      if (!S) { rawSet(K.saveBak, raw); rawDel(K.save); }
      return S;
    },
    setSave: function (S) { try { return rawSet(K.save, JSON.stringify(S)); } catch (e) { return false; } },
    clearSave: function () { rawDel(K.save); },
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
    /** 오늘의 보스 기록 {date, tries, cleared} (그날 것만, 날이 바뀌면 빈 기록) */
    getDaily: function (date) {
      try { var o = JSON.parse(rawGet(K.daily) || 'null'); if (o && o.date === date) return { date: date, tries: o.tries | 0, cleared: !!o.cleared, best: +o.best || 0 }; } catch (e) { /* 빈 기록 */ }
      return { date: date, tries: 0, cleared: false, best: 0 };
    },
    setDaily: function (d) { try { return rawSet(K.daily, JSON.stringify(d)); } catch (e) { return false; } },
    isOnboarded: function () { return rawGet(K.onboard) === '1'; },
    setOnboarded: function () { return rawSet(K.onboard, '1'); }
  };
})();

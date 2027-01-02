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
      // v 검사: v:1 만 읽음 (모르는 판(미래 판 포함)은 지우지 않고 백업으로)
      try { var o = JSON.parse(raw); S = o && o.v === 1 ? G.core.validate(o) : null; } catch (e) { S = null; }
      if (!S) {
        // 백업 보호: 첫 백업(buggi6_save_bak)은 덮지 않음. 그 뒤 깨진 저장은 buggi6_save_bak2 (가장 최근 것)
        var old = rawGet(K.saveBak);
        if (old == null || old === '' || old === raw) rawSet(K.saveBak, raw); else rawSet(K.saveBak2, raw);
        rawDel(K.save);
      }
      return S;
    },
    setSave: function (S) { try { return rawSet(K.save, JSON.stringify(S)); } catch (e) { return false; } },
    clearSave: function () { rawDel(K.save); },
    /** 탭 잠금: 같은 캐릭터를 두 탭에서 켜면 마지막에 켠(또는 「여기서 이어하기」 누른) 탭 하나만 저장 */
    getTab: function () { try { return JSON.parse(rawGet(K.tab) || 'null'); } catch (e) { return null; } },
    setTab: function (id) { return rawSet(K.tab, JSON.stringify({ id: id, t: Date.now() })); },
    tabKey: K.tab,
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
    /** v0.6 지역 입자: 'on' | 'off'. 저장값이 없으면 prefers-reduced-motion 이면 off, 아니면 on */
    getParts: function () {
      var v = rawGet(K.parts);
      if (v === 'off' || v === 'on') return v;
      try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'off'; } catch (e) { /* 무시 */ }
      return 'on';
    },
    setParts: function (v) { return rawSet(K.parts, v === 'off' ? 'off' : 'on'); },
    /** v0.6 한 번만 보여 주는 힌트 (대장 첫 만남 등): {id: 1} */
    getHint: function (id) { try { return !!(JSON.parse(rawGet(K.hints) || '{}') || {})[id]; } catch (e) { return false; } },
    setHint: function (id) { var o = {}; try { o = JSON.parse(rawGet(K.hints) || '{}') || {}; } catch (e) { o = {}; } o[id] = 1; return rawSet(K.hints, JSON.stringify(o)); },
    /** v0.5 어둠: 'on'(보통) | 'weak'(약하게) | 'off'(끄기). 저장값이 없으면 보통 */
    getDark: function () { var v = rawGet(K.dark); return v === 'weak' || v === 'off' ? v : 'on'; },
    setDark: function (v) { return rawSet(K.dark, v === 'weak' || v === 'off' ? v : 'on'); },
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

/* 출처: games/01-sky-raid/js/storage.js 복사 → 바꾼 점: 별길 항해 저장(궤도 상태·도감·동료), 흔들림 'on'/'off'(docs/CONVENTIONS.md).
 * localStorage 래퍼. 시크릿 모드·차단·깨진 값이어도 throw 하지 않는다. 키 접두사 buggi4_ */
(function () {
  'use strict';
  var SV = window.SV, K = SV.KEYS, memory = {};
  function get(key) {
    try { var v = window.localStorage.getItem(key); if (v !== null) return v; } catch (e) { /* 접근 불가 */ }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }
  function set(key, value) {
    memory[key] = String(value);
    try { window.localStorage.setItem(key, String(value)); return true; } catch (e) { return false; }
  }
  function del(key) { delete memory[key]; try { window.localStorage.removeItem(key); } catch (e) { /* 무시 */ } }
  function getJSON(key, def) { try { var v = JSON.parse(get(key) || 'null'); return v && typeof v === 'object' ? v : def; } catch (e) { return def; } }

  SV.store = {
    /** 이어하기: 마지막 행성 궤도 도착 상태 */
    getSave: function () { var s = getJSON(K.save, null); return s && s.v === 1 && s.res && s.phase === 'orbit' && s.stop >= 0 && s.stop < SV.STOPS.length ? s : null; },
    setSave: function (s) { try { return set(K.save, JSON.stringify(s)); } catch (e) { return false; } },
    clearSave: function () { del(K.save); del(K.prev); },
    /** 이전 궤도 저장 (막다른 도착 때만 남음, js/saveslot.js) */
    getPrev: function () { var s = getJSON(K.prev, null); return s && s.v === 1 && s.res && s.phase === 'orbit' ? s : null; },
    /** 저장 안전장치(SV.Save)가 쓰는 칸 인터페이스 */
    raw: { get: function (k) { return getJSON(k, null); }, set: function (k, o) { try { set(k, JSON.stringify(o)); } catch (e) { /* 무시 */ } }, del: function (k) { del(k); } },
    /** 소리: 저장값 '1' = 끔 (없으면 켬, 작게) */
    getMute: function () { return get(K.mute) === '1'; },
    setMute: function (m) { set(K.mute, m ? '1' : '0'); },
    /** 도감: 판이 끝나도 남는다 {id: 1(스캔)|2(퀴즈까지)} */
    getDex: function () { return getJSON(K.dex, {}); },
    addDex: function (id, lv) {
      var d = getJSON(K.dex, {}), was = d[id] || 0; d[id] = Math.max(was, lv || 1); set(K.dex, JSON.stringify(d));
      if (d[id] > was && SV.audio) SV.audio.dex();   // 도감 획득 소리
      return d;
    },
    /** (v0.3) 항해 일지 스티커: 판이 끝나도 남는다 {obsId: 처음 본 게임 속 날(일째)} */
    getStickers: function () { return getJSON(K.stickers, {}); },
    addSticker: function (id, day) { var d = getJSON(K.stickers, {}), was = !!d[id]; if (!was) { d[id] = day || 1; set(K.stickers, JSON.stringify(d)); } return !was; },
    getCrew: function () { return getJSON(K.crew, {}); },
    addCrew: function (id) { var d = getJSON(K.crew, {}); d[id] = 1; set(K.crew, JSON.stringify(d)); },
    /** 흔들림: 저장값 없으면 prefers-reduced-motion → 끔, 아니면 켬 */
    getShake: function () {
      var v = get(K.shake); if (v === 'off') return false; if (v === 'on') return true;
      try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) { /* 무시 */ }
      return true;
    },
    setShake: function (on) { set(K.shake, on ? 'on' : 'off'); },
    getBest: function () { var n = parseInt(get(K.best), 10); return isFinite(n) && n >= 0 && n < SV.STOPS.length ? n : 0; },
    setBest: function (n) { if (n > this.getBest()) set(K.best, n); },
    getSeen: function () { return get(K.seen) === '1'; },
    setSeen: function () { set(K.seen, '1'); }
  };
})();

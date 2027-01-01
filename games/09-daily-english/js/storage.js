/* 9번 저장 (buggi9_ 만, 절대 throw 안 함 — 시크릿·저장 막힘이면 메모리).
 *  buggi9_history  {날짜: [{id, best, stars, passed, self, tries, wrong, fixed}] × 3}  — 오늘 진행도 여기(오늘 날짜 칸), 최근 400일만
 *  buggi9_stamps   ['YYYY-MM-DD', ...] 출석 도장 (오늘만 찍힘)
 *  buggi9_cards    {장면 ID: {date, stars}} 상황 카드 (장면 세 줄을 모두 통과하면)
 *  buggi9_mute     '1' = 소리 끔
 *  buggi9_onboard  '1' = 첫 안내를 봄 */
(function () {
  'use strict';
  var G = window.G = window.G || {};
  var K = { history: 'buggi9_history', stamps: 'buggi9_stamps', cards: 'buggi9_cards', mute: 'buggi9_mute', onboard: 'buggi9_onboard' };
  var mem = {}, ls = null;
  try { ls = window.localStorage; var t = 'buggi9__t'; ls.setItem(t, '1'); ls.removeItem(t); } catch (e) { ls = null; }
  function get(k) { try { if (ls) return ls.getItem(k); } catch (e) { /* 메모리 */ } return mem[k] == null ? null : mem[k]; }
  function set(k, v) { mem[k] = v; try { if (ls) ls.setItem(k, v); } catch (e) { /* 메모리만 */ } }
  function getJSON(k, d) { try { var v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } }
  G.store = {
    KEYS: K,
    history: function () { var h = getJSON(K.history, {}); return h && typeof h === 'object' && !Array.isArray(h) ? h : {}; },
    saveHistory: function (h) {
      var ks = Object.keys(h).sort();
      while (ks.length > 400) delete h[ks.shift()];
      set(K.history, JSON.stringify(h));
    },
    stamps: function () { var s = getJSON(K.stamps, []); return Array.isArray(s) ? s : []; },
    saveStamps: function (s) { set(K.stamps, JSON.stringify(s)); },
    cards: function () { var c = getJSON(K.cards, {}); return c && typeof c === 'object' && !Array.isArray(c) ? c : {}; },
    saveCards: function (c) { set(K.cards, JSON.stringify(c)); },
    getMute: function () { return get(K.mute) === '1'; },
    setMute: function (m) { set(K.mute, m ? '1' : '0'); },
    onboarded: function () { return get(K.onboard) === '1'; },
    setOnboarded: function () { set(K.onboard, '1'); }
  };
})();

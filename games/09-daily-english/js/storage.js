/* 9번 저장 (buggi9_ 만, 절대 throw 안 함 — 시크릿·저장 막힘이면 메모리).
 *  buggi9_history  {날짜: [{id, best, stars, passed, self, tries, wrong, fixed}] × 3}  — 오늘 진행도 여기(오늘 날짜 칸), 최근 400일만
 *  buggi9_stamps   ['YYYY-MM-DD', ...] 출석 도장 (오늘만 찍힘)
 *  buggi9_cards    {장면 ID: {date, stars}} 상황 카드 (장면 세 줄을 모두 통과하면)
 *  buggi9_mute     '1' = 소리 끔
 *  buggi9_onboard  '1' = 첫 안내를 봄
 *  (v0.2 덧붙임) buggi9_gold ['YYYY-MM-DD', ...] 세 마디 모두 한 번에 통과한 날 (금색 도장). 기존 키·모양은 그대로.
 *  (v0.2) history 줄에 first: true (그 줄을 첫 시도에 통과) 칸이 덧붙음 — 예전 줄은 first 없음 = 한 번에 아님으로 봄 */
(function () {
  'use strict';
  var G = window.G = window.G || {};
  var K = { history: 'buggi9_history', stamps: 'buggi9_stamps', cards: 'buggi9_cards', mute: 'buggi9_mute', onboard: 'buggi9_onboard', gold: 'buggi9_gold' };
  var mem = {}, ls = null;
  try { ls = window.localStorage; var t = 'buggi9__t'; ls.setItem(t, '1'); ls.removeItem(t); } catch (e) { ls = null; }
  // (v0.1.1 스프린트 #21) 저장이 메모리로 떨어지면(시크릿·저장 막힘) 화면에 한 줄 경고 → memoryOnly()
  var memOnly = !ls;
  function get(k) { try { if (ls) return ls.getItem(k); } catch (e) { /* 메모리 */ } return mem[k] == null ? null : mem[k]; }
  function set(k, v) { mem[k] = v; try { if (ls) ls.setItem(k, v); } catch (e) { memOnly = true; /* 메모리만 (용량 초과 등) */ } }
  // 세션 저장 (마이크 막힘 기억용: 같은 탭 세션 동안만)
  var ss = null;
  try { ss = window.sessionStorage; ss.setItem('buggi9__t', '1'); ss.removeItem('buggi9__t'); } catch (e) { ss = null; }
  function getJSON(k, d) { try { var v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } }
  G.store = {
    KEYS: K,
    /** 출석을 기기에 저장하지 못함(메모리에만) → 화면에 경고 */
    memoryOnly: function () { return memOnly; },
    /** 같은 세션 동안 마이크 권한이 막혔는지 (sessionStorage, 안 되면 메모리) */
    getMicBlocked: function () { try { if (ss) return ss.getItem('buggi9_micblocked') === '1'; } catch (e) { /* 메모리 */ } return mem.__mic === '1'; },
    setMicBlocked: function (b) { mem.__mic = b ? '1' : '0'; try { if (ss) { if (b) ss.setItem('buggi9_micblocked', '1'); else ss.removeItem('buggi9_micblocked'); } } catch (e) { /* 메모리만 */ } },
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
    gold: function () { var s = getJSON(K.gold, []); return Array.isArray(s) ? s : []; },
    addGold: function (k) { var s = this.gold(); if (s.indexOf(k) >= 0) return false; s.push(k); set(K.gold, JSON.stringify(s.sort())); return true; },
    onboarded: function () { return get(K.onboard) === '1'; },
    setOnboarded: function () { set(K.onboard, '1'); }
  };
})();

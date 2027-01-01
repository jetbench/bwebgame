/* 7번 소리: 공용 엔진 ../../shared/audio.js (BuggiAudio) 위에 분필·비·포탑 소리만 정의. 공용 파일을 못 읽으면 소리 없이 동작. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG;
  var A = window.BuggiAudio ? window.BuggiAudio.create({ volume: C.masterVolume, muted: G.storage.getMute(), onMute: G.storage.setMute }) : null;
  function nop() { }
  function p(fn) { return A ? A.play(fn) : nop; }
  var lastScratch = 0;
  function killSemi(n) { var c = (n | 0) + 1; return window.BuggiFeel ? window.BuggiFeel.comboSemi(c, 2, 7) : Math.min(7, Math.max(0, c - 1)); }
  // (v0.3) 분필 사각: 획이 길어질수록 음이 올라감 (최대 +4반음). k = 0~1
  var scratch = p(function (tone, noise, k) { var up = Math.pow(2, 4 * (k || 0) / 12); noise(0.07, 0.07 + Math.random() * 0.04, (2400 + Math.random() * 1800) * up, 2.5); });
  G.audio = {
    unlock: function () { if (A) A.unlock(); },
    isMuted: function () { return A ? A.isMuted() : true; },
    toggleMute: function () { return A ? A.toggleMute() : true; },
    /** 분필 긁는 소리 (그리는 동안 70ms 마다) */
    scratch: function (k) { var t = Date.now(); if (t - lastScratch < 70) return; lastScratch = t; scratch(k); },
    /** (v0.3) 비가 분필을 지움 「쓱」 180ms */
    erase: p(function (tone, noise) { noise(0.18, 0.16, 1500, 0.9); noise(0.12, 0.08, 3200, 1.6, 0.05); }),
    /** (v0.3) 끊긴 길을 다시 이음 「딩」 C6 90ms */
    ding: p(function (tone) { tone('triangle', 1046.5, 1046.5, 0.09, 0.1); tone('sine', 2093, 2093, 0.06, 0.03); }),
    /** (v0.3) 길이 집에 닿음: 크레용 물들기 반짝 */
    homeLink: p(function (tone) { [783.99, 1046.5].forEach(function (f, i) { tone('triangle', f, f, 0.12, 0.06, i * 0.06); }); }),
    /** (v0.3) 분필 아낀 상: 별 스티커 +1 */
    saveStar: p(function (tone) { [659.25, 880, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.1, 0.06, i * 0.06); }); }),
    /** 지그재그 낙서 폴짝 */
    hop: p(function (tone) { tone('sine', 500, 900, 0.08, 0.04); }),
    /** 비 예고: 먼 천둥 + 가랑비 */
    forecast: p(function (tone, noise) {
      noise(0.9, 0.22, 160, 0.7); tone('sine', 70, 48, 0.8, 0.08, 0.05);
      for (var i = 0; i < 6; i++) noise(0.05, 0.05, 5200 + i * 300, 3, 0.35 + i * 0.09);
    }),
    /** 비 내림: 가랑비 쏴아 */
    rain: p(function (tone, noise) { noise(1.2, 0.12, 4200, 0.8); for (var i = 0; i < 10; i++) noise(0.04, 0.06, 6000, 4, i * 0.1); }),
    /** 빨강 × 파랑 섞임 「퐁」: 2음 화음 */
    mix: p(function (tone) { tone('triangle', 523.25, 523.25, 0.35, 0.1); tone('triangle', 659.25, 659.25, 0.35, 0.08); tone('sine', 1046.5, 1046.5, 0.15, 0.04, 0.02); }),
    shot: p(function (tone, noise, kind) { if (kind === 'big') { tone('sine', 300, 180, 0.12, 0.06); } else tone('triangle', 1300, 1000, 0.04, 0.025); }),
    boom: p(function (tone, noise) { noise(0.12, 0.12, 900, 1.5); }),
    /** 처치: 연속 처치면 한 칸(반음)씩 올림. n = 연속 번호 0~ */
    /** (v0.3.2) 연속 처치 콤보 음: 공용 ../../shared/feel.js comboSemi — 두 번째 연속 처치부터 +1반음, 최대 +7 (n = 연속 번호 0~ → 콤보 n+1) */
    killSemi: killSemi,
    kill: p(function (tone, noise, n) { var k = Math.pow(2, killSemi(n) / 12); noise(0.05, 0.1, 3000, 2); tone('triangle', 880 * k, 1320 * k, 0.08, 0.06); }),
    /** (v0.3.2) 포탑 명중 「톡」 (아주 작게, 70ms 에 한 번) */
    thit: p(function (tone, noise, big) { noise(0.03, big ? 0.08 : 0.05, big ? 1800 : 3600, 3); }),
    hit: p(function (tone, noise) { noise(0.2, 0.22, 400, 1); tone('square', 180, 110, 0.18, 0.05); }),
    place: p(function (tone, noise) { noise(0.04, 0.12, 1800, 3); tone('triangle', 660, 990, 0.08, 0.07); }),
    go: p(function (tone) { tone('triangle', 587.33, 587.33, 0.1, 0.08); tone('triangle', 880, 880, 0.14, 0.08, 0.1); }),
    wave: p(function (tone) { [523.25, 659.25, 783.99].forEach(function (f, i) { tone('triangle', f, f, 0.14, 0.07, i * 0.07); }); }),
    bad: p(function (tone) { tone('square', 220, 200, 0.05, 0.03); tone('square', 200, 180, 0.05, 0.03, 0.06); }),
    undo: p(function (tone, noise) { noise(0.08, 0.1, 1200, 2); tone('triangle', 600, 400, 0.08, 0.06); }),
    win: p(function (tone) { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.4, 0.1, i * 0.1); }); }),
    lose: p(function (tone) { [392, 349.23, 293.66].forEach(function (f, i) { tone('triangle', f, f * 0.98, 0.3, 0.08, i * 0.16); }); }),
    /** 3택1 카드가 올라옴: 종이 세 장 사락 */
    cardIn: p(function (tone, noise) { for (var i = 0; i < 3; i++) { noise(0.06, 0.08, 2600 + i * 400, 2, i * 0.08); tone('triangle', 700 + i * 120, 760 + i * 120, 0.05, 0.04, i * 0.08); } }),
    /** 카드 고름: 크레용 동그라미 슥 + 반짝 */
    pick: p(function (tone, noise) { noise(0.3, 0.07, 1800, 1.2); tone('triangle', 659.25, 987.77, 0.16, 0.08, 0.05); tone('sine', 1318.5, 1318.5, 0.2, 0.05, 0.22); }),
    click: p(function (tone) { tone('triangle', 660, 880, 0.06, 0.1); })
  };
})();

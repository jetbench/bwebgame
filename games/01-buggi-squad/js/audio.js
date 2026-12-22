/* 효과음: Web Audio 합성 (파일 없음). 첫 입력에서 AudioContext 를 연다. 음소거는 저장된다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;

  var ac = null, master = null, noiseBuf = null;
  var muted = G.storage.getMute();
  var lastPop = 0, lastCrash = -1, lastBigCrash = -1, lastClank = -1, lastBoom = -1;

  function ensure() {
    if (ac) { if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { /* 무시 */ } } return ac; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : C.masterVolume;
      master.connect(ac.destination);
      var len = Math.floor(ac.sampleRate * 0.5);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
    return ac;
  }

  function ready() { return ac && !muted && ac.state === 'running'; }

  function tone(type, f0, f1, dur, vol, delay) {
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freq, q, delay, fixed) {
    var t = ac.currentTime + (delay || 0);
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t);
    if (!fixed) f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.3), t + dur);
    f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  var XYLO = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];

  G.audio = {
    unlock: ensure,
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted;
      G.storage.setMute(muted);
      ensure();
      if (master) master.gain.value = muted ? 0 : C.masterVolume;
      return muted;
    },
    /** 뽁: 콤보가 쌓일수록 음높이 상승 */
    pop: function (combo) {
      if (!ready()) return;
      var now = ac.currentTime;
      if (now - lastPop < C.popRateLimit) return;
      lastPop = now;
      var semi = Math.min(combo || 0, 24);
      var f = 520 * Math.pow(2, semi / 12) * (0.9 + Math.random() * 0.2); // 피치 ±10%, 연쇄 시 한 음씩 올라감
      tone('sine', f, f * 0.55, 0.07, 0.16);
    },
    /** 와르르: 노이즈 + 낮은 쿵. 같은 프레임(30ms 안)에 여러 번 불려도 한 번만 */
    crash: function (big) {
      if (!ready()) return;
      var now = ac.currentTime;
      if (big) { if (now - lastBigCrash < C.crashRateLimit * 2) return; lastBigCrash = now; }
      else { if (now - lastCrash < C.crashRateLimit) return; lastCrash = now; }
      noise(big ? 0.35 : 0.16, big ? 0.5 : 0.28, big ? 1400 : 2200, 0.8);
      tone('triangle', big ? 160 : 220, 60, big ? 0.3 : 0.14, big ? 0.35 : 0.18);
    },
    /** 캉: 단단한 블록 명중 (금속, bandpass 3000Hz) */
    clank: function () {
      if (!ready()) return;
      var now = ac.currentTime;
      if (now - lastClank < C.clankRateLimit) return;
      lastClank = now;
      noise(0.09, 0.32, 3000, 9, 0, true);
      tone('square', 2400, 2300, 0.06, 0.04);
      tone('sine', 3100, 3000, 0.12, 0.05);
    },
    /** 펑: 폭발 블록 */
    boom: function () {
      if (!ready()) return;
      var now = ac.currentTime;
      if (now - lastBoom < 0.05) return;
      lastBoom = now;
      noise(0.4, 0.55, 900, 0.7);
      tone('sine', 120, 40, 0.35, 0.4);
    },
    /** 잭팟: 천장에 오래 머문 공 정리 */
    jackpot: function () {
      if (!ready()) return;
      tone('square', 1568, 1568, 0.05, 0.04);
      tone('square', 2093, 2093, 0.07, 0.04, 0.04);
    },
    /** 뿅↓: 버기가 맞음 (낮게 떨어지는 음) */
    hurt: function () {
      if (!ready()) return;
      tone('sine', 620, 140, 0.28, 0.3);
      tone('square', 310, 90, 0.22, 0.05, 0.02);
    },
    /** 북 2번: 중간보스·최종보스 등장 */
    drum: function () {
      if (!ready()) return;
      for (var i = 0; i < 2; i++) { tone('sine', 95, 45, 0.3, 0.5, i * 0.28); noise(0.12, 0.35, 300, 0.7, i * 0.28); }
    },
    /** 오르골 4음: 다음 판 선물 */
    musicBox: function () {
      if (!ready()) return;
      [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { tone('triangle', f, f, 0.5, 0.16, i * 0.22); tone('sine', f * 2, f * 2, 0.25, 0.04, i * 0.22); });
    },
    /** 퐁: 방패가 막음 */
    shieldPop: function () {
      if (!ready()) return;
      tone('sine', 700, 1500, 0.12, 0.25);
      noise(0.08, 0.12, 4000, 2);
    },
    /** 쾅: 철통 대장 내려찍기 */
    slam: function () {
      if (!ready()) return;
      noise(0.35, 0.6, 700, 0.6);
      tone('sine', 80, 35, 0.4, 0.5);
    },
    /** 퓻: 젤리탄 발사 */
    shoot: function () {
      if (!ready()) return;
      tone('sine', 300, 520, 0.09, 0.1);
    },
    coin: function () {
      if (!ready()) return;
      tone('square', 1320, 1320, 0.05, 0.05);
      tone('square', 1760, 1760, 0.08, 0.05, 0.045);
    },
    /** 구출: 실로폰 상승음 */
    rescue: function () {
      if (!ready()) return;
      for (var i = 0; i < XYLO.length; i++) {
        tone('triangle', XYLO[i], XYLO[i], 0.22, 0.22, i * 0.07);
        tone('sine', XYLO[i] * 2, XYLO[i] * 2, 0.1, 0.06, i * 0.07);
      }
    },
    levelUp: function () {
      if (!ready()) return;
      [392, 523.25, 659.25, 783.99].forEach(function (f, i) { tone('triangle', f, f, 0.25, 0.2, i * 0.06); });
    },
    pick: function (evolve) {
      if (!ready()) return;
      if (evolve) {
        [523.25, 783.99, 1046.5, 1568, 2093].forEach(function (f, i) { tone('sawtooth', f, f * 1.01, 0.3, 0.07, i * 0.05); tone('sine', f, f, 0.4, 0.15, i * 0.05); });
      } else tone('triangle', 660, 990, 0.12, 0.2);
    },
    warn: function () {
      if (!ready()) return;
      tone('square', 330, 300, 0.12, 0.06);
    },
    boss: function () {
      if (!ready()) return;
      tone('sawtooth', 110, 80, 0.8, 0.22);
      tone('square', 220, 160, 0.6, 0.08, 0.1);
    },
    over: function () {
      if (!ready()) return;
      [523.25, 392, 311.13, 261.63].forEach(function (f, i) { tone('triangle', f, f * 0.98, 0.3, 0.2, i * 0.12); });
    },
    win: function () {
      if (!ready()) return;
      [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.2, i * 0.09); });
    }
  };
})();

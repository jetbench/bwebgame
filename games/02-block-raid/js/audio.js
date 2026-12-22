/* 효과음: Web Audio 합성 (1번 게임 audio.js 의 tone/noise 를 복사해 새 소리로). 첫 입력에서 연다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;
  var ac = null, master = null, noiseBuf = null;
  var muted = G.storage.getMute();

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
  function noise(dur, vol, freq, q, delay) {
    var t = ac.currentTime + (delay || 0);
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.3), t + dur);
    f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }
  function play(fn) { return function () { if (ready()) try { fn.apply(null, arguments); } catch (e) { /* 무시 */ } }; }

  var SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568];

  G.audio = {
    unlock: ensure,
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted; G.storage.setMute(muted); ensure();
      if (master) master.gain.value = muted ? 0 : C.masterVolume;
      return muted;
    },
    pickUp: play(function () { tone('sine', 700, 900, 0.06, 0.08); }),
    place: play(function () { noise(0.06, 0.25, 1800, 2); tone('triangle', 220, 160, 0.08, 0.18); }),
    bad: play(function () { tone('square', 200, 180, 0.08, 0.05); }),
    /** 줄 지우기: 콤보가 오를수록 음계가 올라감 */
    clear: play(function (lines, combo) {
      var base = Math.min(combo || 1, 6) - 1;
      for (var i = 0; i < Math.min(lines + 1, 4); i++) {
        var f = SCALE[Math.min(base + i * 2, SCALE.length - 1)];
        tone('triangle', f, f, 0.18, 0.18, i * 0.05);
        tone('sine', f * 2, f * 2, 0.08, 0.05, i * 0.05);
      }
      noise(0.18, 0.15, 3500, 1.5);
    }),
    hit: play(function (big) { noise(big ? 0.3 : 0.16, big ? 0.45 : 0.3, 900, 0.8); tone('sine', big ? 140 : 190, 60, 0.2, 0.3); }),
    shield: play(function () { tone('sine', 1200, 1500, 0.12, 0.1); tone('triangle', 600, 760, 0.14, 0.1); }),
    heal: play(function () { [659.25, 880, 1046.5].forEach(function (f, i) { tone('sine', f, f, 0.16, 0.1, i * 0.05); }); }),
    hurt: play(function () { noise(0.25, 0.4, 600, 0.7); tone('sawtooth', 160, 70, 0.25, 0.15); }),
    block: play(function () { noise(0.1, 0.3, 3000, 8); tone('square', 1800, 1700, 0.06, 0.04); }),
    junk: play(function () { noise(0.12, 0.25, 500, 1.2); tone('triangle', 120, 80, 0.12, 0.2); }),
    warn: play(function () { tone('square', 330, 300, 0.1, 0.05); }),
    pick: play(function () { tone('triangle', 660, 990, 0.12, 0.2); }),
    coin: play(function () { tone('square', 1320, 1320, 0.05, 0.05); tone('square', 1760, 1760, 0.08, 0.05, 0.045); }),
    kill: play(function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone('triangle', f, f, 0.25, 0.2, i * 0.07); }); }),
    rescue: play(function () { SCALE.forEach(function (f, i) { tone('triangle', f, f, 0.2, 0.18, i * 0.06); }); }),
    boss: play(function () { tone('sawtooth', 110, 80, 0.8, 0.2); tone('square', 220, 160, 0.6, 0.07, 0.1); }),
    over: play(function () { [523.25, 392, 311.13, 261.63].forEach(function (f, i) { tone('triangle', f, f * 0.98, 0.3, 0.2, i * 0.12); }); }),
    win: play(function () { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.2, i * 0.09); }); })
  };
})();

/* 출처: games/02-block-raid/js/audio.js 복사 (tone/noise 그대로) → 땅굴 소리로 바꿈. Web Audio 합성, 첫 입력에서 연다. */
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
  function semi(f, n) { return f * Math.pow(2, n / 12); }

  var GEM_NOTE = [659.25, 783.99, 880, 987.77, 1174.7];

  G.audio = {
    unlock: ensure,
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted; G.storage.setMute(muted); ensure();
      if (master) master.gain.value = muted ? 0 : C.masterVolume;
      return muted;
    },
    /** 곡괭이 '톡' */
    tok: play(function (hard) {
      noise(0.035, hard ? 0.35 : 0.25, hard ? 3200 : 2400, 4);
      tone('triangle', hard ? 1100 : 880, hard ? 700 : 520, 0.05, hard ? 0.16 : 0.12);
    }),
    step: play(function () { noise(0.04, 0.08, 700, 1); }),
    crack: play(function () { noise(0.05, 0.3, 2000, 6); tone('square', 420, 300, 0.05, 0.05); }),
    gem: play(function (c) { var f = GEM_NOTE[c] || 880; tone('sine', f, f, 0.12, 0.14); tone('sine', f * 2, f * 2, 0.08, 0.05, 0.03); }),
    /** 세트: 반음씩 오르는 아르페지오 (세트가 늘수록 시작음도 높게) */
    set: play(function (n) {
      var base = semi(523.25, Math.min(12, (n - 1) * 2));
      for (var i = 0; i < 6; i++) { var f = semi(base, i); tone('triangle', f, f, 0.16, 0.16, i * 0.055); tone('sine', f * 2, f * 2, 0.06, 0.04, i * 0.055); }
    }),
    warn: play(function () { noise(0.08, 0.22, 3500, 8); noise(0.06, 0.18, 2800, 8, 0.09); tone('square', 660, 600, 0.06, 0.04, 0.02); }),
    thud: play(function (near) { noise(0.22, near ? 0.45 : 0.22, 380, 0.8); tone('sine', 110, 45, 0.22, near ? 0.3 : 0.14); }),
    hurt: play(function () { noise(0.25, 0.4, 600, 0.7); tone('sawtooth', 180, 70, 0.25, 0.15); }),
    block: play(function () { tone('square', 1400, 1300, 0.08, 0.06); tone('triangle', 900, 880, 0.2, 0.14); noise(0.06, 0.2, 4000, 6); }),
    /** 산소 부족: 낮은 심장박동 (쿵-쿵) */
    heart: play(function () { tone('sine', 62, 40, 0.14, 0.42); tone('sine', 55, 38, 0.12, 0.3, 0.2); }),
    tick: play(function (k) { tone('square', 1320 + (k || 0) * 30, 1320 + (k || 0) * 30, 0.03, 0.03); }),
    slam: play(function () { noise(0.2, 0.35, 1200, 1); tone('triangle', 196, 392, 0.25, 0.2); }),
    coin: play(function () { tone('square', 1320, 1320, 0.05, 0.05); tone('square', 1760, 1760, 0.08, 0.05, 0.045); }),
    start: play(function () { [392, 523.25, 659.25].forEach(function (f, i) { tone('triangle', f, f, 0.14, 0.14, i * 0.06); }); }),
    win: play(function () { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.28, 0.18, i * 0.08); }); }),
    over: play(function () { [523.25, 392, 311.13, 261.63].forEach(function (f, i) { tone('triangle', f, f * 0.98, 0.3, 0.2, i * 0.12); }); }),
    bad: play(function () { tone('square', 200, 180, 0.06, 0.04); }),
    click: play(function () { tone('triangle', 660, 880, 0.06, 0.1); })
  };
})();

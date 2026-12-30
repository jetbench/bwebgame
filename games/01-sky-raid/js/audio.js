/* 효과음: Web Audio 합성 (파일 없음). 옛 1번 audio.js 의 tone/noise 를 가져와 고침.
 * 나무 "톡" 타격음, 오르골 아이템음, 폭발, 폭탄, 피격, 보스 북, 예고, 클리어. 첫 입력에서 AudioContext 를 연다. 음소거 저장. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG;

  var ac = null, master = null, noiseBuf = null;
  var muted = G.storage.getMute();
  var last = {};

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
  function limit(name, sec) { var now = ac.currentTime; if (last[name] && now - last[name] < sec) return false; last[name] = now; return true; }

  function tone(type, f0, f1, dur, vol, delay) {
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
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
  /* 오르골 한 음: 높은 사인 + 2배음, 빨리 줄어듦 */
  function bell(f, delay, vol) {
    tone('sine', f, f, 0.5, vol || 0.16, delay);
    tone('sine', f * 2.01, f * 2.01, 0.25, (vol || 0.16) * 0.35, delay);
  }

  G.audio = {
    unlock: ensure,
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted; G.storage.setMute(muted); ensure();
      if (master) master.gain.value = muted ? 0 : C.masterVolume;
      return muted;
    },
    /** 나무 "톡": 맞힘 */
    tok: function () {
      if (!ready() || !limit('tok', 0.055)) return;
      var f = 900 + Math.random() * 200;
      tone('triangle', f, f * 0.7, 0.045, 0.09);
      noise(0.03, 0.08, 2400, 4, 0, true);
    },
    /** 톡톡 + 퐁: 졸개 격파 */
    pop: function () {
      if (!ready() || !limit('pop', 0.04)) return;
      tone('triangle', 620, 300, 0.09, 0.14);
      noise(0.08, 0.14, 1600, 1.5);
    },
    /** 오르골: 아이템 */
    item: function (lv) {
      if (!ready()) return;
      var base = [784, 988, 1175, 1319, 1568][Math.min(4, lv || 0)];
      bell(base, 0); bell(base * 1.26, 0.08); bell(base * 1.5, 0.16);
    },
    graze: function () { if (!ready() || !limit('graze', 0.08)) return; tone('sine', 2100, 2300, 0.04, 0.035); },
    crack: function () { if (!ready()) return; noise(0.3, 0.5, 1200, 0.8); tone('square', 240, 70, 0.25, 0.12); bell(1568, 0.12, 0.1); },
    boom: function (big) {
      if (!ready() || !limit('boom', 0.06)) return;
      noise(big ? 0.9 : 0.35, big ? 0.6 : 0.4, big ? 700 : 1000, 0.7);
      tone('sine', big ? 120 : 160, 35, big ? 0.8 : 0.3, big ? 0.5 : 0.3);
    },
    bomb: function () { if (!ready()) return; noise(0.7, 0.5, 2600, 0.6); tone('sine', 300, 1200, 0.35, 0.18); bell(1047, 0.1, 0.12); bell(1319, 0.18, 0.12); },
    hurt: function () { if (!ready()) return; tone('sine', 620, 140, 0.3, 0.3); tone('square', 310, 90, 0.22, 0.05, 0.02); },
    drum: function () { if (!ready()) return; for (var i = 0; i < 3; i++) { tone('sine', 95, 45, 0.3, 0.45, i * 0.24); noise(0.12, 0.3, 300, 0.7, i * 0.24); } },
    warn: function () { if (!ready() || !limit('warn', 0.3)) return; tone('square', 660, 640, 0.09, 0.05); tone('square', 660, 640, 0.09, 0.05, 0.14); },
    zap: function () { if (!ready() || !limit('zap', 0.1)) return; noise(0.08, 0.15, 5000, 3, 0, true); tone('sawtooth', 1800, 600, 0.06, 0.04); },
    salmon: function () { if (!ready()) return; noise(0.6, 0.3, 900, 0.8); [659, 784, 988, 1319].forEach(function (f, i) { bell(f, i * 0.06, 0.12); }); },
    phase: function () { if (!ready()) return; tone('sawtooth', 220, 110, 0.5, 0.1); tone('sine', 110, 55, 0.6, 0.3); },
    /** 「강탈!」 도장 쾅: 낮은 쿵 + 짧은 종이 소리 + 금속 딸깍 */
    stamp: function () { if (!ready()) return; tone('sine', 150, 60, 0.18, 0.4); noise(0.09, 0.35, 900, 1.2); tone('square', 1200, 900, 0.04, 0.05, 0.03); },
    /** 부품이 버기에 붙음: 딸깍 + 오르골 두 음 */
    attach: function () { if (!ready()) return; noise(0.04, 0.2, 3200, 3, 0, true); bell(1319, 0.02, 0.12); bell(1760, 0.1, 0.12); },
    /** 도감 4장·8장: 짧은 팡파르 */
    milestone: function () { if (!ready()) return; [784, 988, 1175, 1568].forEach(function (f, i) { bell(f, i * 0.11, 0.15); }); tone('triangle', 392, 392, 0.5, 0.12, 0.33); },
    flip: function () { if (!ready()) return; noise(0.12, 0.2, 3000, 1); [1047, 1319, 1568, 2093].forEach(function (f, i) { bell(f, 0.25 + i * 0.09, 0.14); }); },
    click: function () { if (!ready()) return; tone('triangle', 880, 660, 0.06, 0.12); },
    over: function () { if (!ready()) return; [523.25, 392, 311.13, 261.63].forEach(function (f, i) { tone('triangle', f, f * 0.98, 0.3, 0.2, i * 0.12); }); },
    win: function () { if (!ready()) return; [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.2, i * 0.09); bell(f * 2, i * 0.09, 0.05); }); }
  };
})();

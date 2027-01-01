/* 사이트 공용 소리 엔진 (STATE 「5번 게임 첫 작업으로 audio 공통 통합」, 2026-12-31). 5번 버기 블록 직소가 처음 쓴다.
 * 1~4번은 아직 각자 js/audio.js 그대로(이 파일을 읽지 않음) → 이 파일을 고쳐도 1~4번은 안 바뀐다. 옮길 때는 한 게임씩, 그 게임 소리를 들어 보고.
 * 3번 audio.js 의 tone/noise 합성을 그대로 꺼냈다. Web Audio 합성(파일 없음), 첫 입력에서 연다. throw 하지 않음.
 * 쓰는 법: var A = BuggiAudio.create({ volume: 0.5, muted: store.getMute(), onMute: store.setMute });
 *          var hit = A.play(function (tone, noise) { tone('triangle', 660, 880, 0.06, 0.1); });  hit();
 *          A.unlock() (첫 입력) · A.toggleMute() · A.isMuted() */
(function (root) {
  'use strict';
  function create(opt) {
    opt = opt || {};
    var vol = opt.volume == null ? 0.5 : opt.volume;
    var ac = null, master = null, noiseBuf = null, muted = !!opt.muted;

    function ensure() {
      if (ac) { if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { /* 무시 */ } } return ac; }
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ac = new AC();
        master = ac.createGain();
        master.gain.value = muted ? 0 : vol;
        master.connect(ac.destination);
        var len = Math.floor(ac.sampleRate * 0.5);
        noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ac = null; }
      return ac;
    }
    function ready() { return ac && !muted && ac.state === 'running'; }
    function tone(type, f0, f1, dur, v, delay) {
      var t = ac.currentTime + (delay || 0);
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.02);
    }
    function noise(dur, v, freq, q, delay) {
      var t = ac.currentTime + (delay || 0);
      var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf;
      f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.3), t + dur);
      f.Q.value = q || 1;
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t); s.stop(t + dur + 0.02);
    }
    return {
      unlock: ensure,
      isMuted: function () { return muted; },
      toggleMute: function () {
        muted = !muted;
        try { if (opt.onMute) opt.onMute(muted); } catch (e) { /* 무시 */ }
        ensure();
        if (master) master.gain.value = muted ? 0 : vol;
        return muted;
      },
      /** 소리 함수 감싸기: 꺼져 있거나 아직 안 열렸으면 조용히 넘어감. fn(tone, noise, ...인자) */
      play: function (fn) {
        return function () {
          if (!ready()) return;
          var a = [tone, noise].concat(Array.prototype.slice.call(arguments));
          try { fn.apply(null, a); } catch (e) { /* 무시 */ }
        };
      },
      semi: function (f, n) { return f * Math.pow(2, n / 12); },
      /** 같은 AudioContext 를 함께 쓰기 (6번 분위기 소리 등). 없으면 null. 새 컨텍스트를 따로 만들지 않게 */
      context: function () { return ensure(); }
    };
  }
  root.BuggiAudio = { create: create, version: 1 };
})(typeof window !== 'undefined' ? window : globalThis);

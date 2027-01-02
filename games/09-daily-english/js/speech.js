/* 9번 말소리: 듣기 = speechSynthesis (en-US 우선, 없으면 en-*), 따라 말하기 = SpeechRecognition / webkitSpeechRecognition (en-US).
 * 둘 다 브라우저 기본 기능(외부 URL·라이브러리 없음). 마이크 권한은 start() 를 부를 때(버튼 누를 때)만 브라우저가 묻는다. */
(function () {
  'use strict';
  var G = window.G = window.G || {};

  /* ---------- 듣기 ---------- */
  var synth = window.speechSynthesis || null, voice = null;
  var endTimer = 0, endPrev = null;   // (스프린트 #21) 이전 말의 길이 어림 타이머 — 다음 말 시작·stop 때 취소 (예전엔 남아서 새 말의 단어 강조를 꺼 버림)
  function pickVoice() {
    if (!synth) return null;
    var vs = [];
    try { vs = synth.getVoices() || []; } catch (e) { vs = []; }
    function score(v) {
      var l = String(v.lang || '').replace('_', '-').toLowerCase(), s = 0;
      if (l === 'en-us') s += 100; else if (l.indexOf('en') === 0) s += 50; else return -1;
      if (/google|natural|neural|samantha|aria|jenny|guy/i.test(v.name)) s += 10;
      if (v.localService) s += 2;
      return s;
    }
    var best = null, bs = -1;
    for (var i = 0; i < vs.length; i++) { var s = score(vs[i]); if (s > bs) { bs = s; best = vs[i]; } }
    voice = best;
    return best;
  }
  if (synth) {
    pickVoice();
    try { synth.addEventListener('voiceschanged', pickVoice); } catch (e) { synth.onvoiceschanged = pickVoice; }
  }
  G.tts = {
    supported: !!(synth && window.SpeechSynthesisUtterance),
    voiceName: function () { return voice ? voice.name + ' (' + voice.lang + ')' : ''; },
    /** text 읽기. opt: {rate, pitch(버기 = 1.3), onWord(charIndex), onEnd} */
    speak: function (text, opt) {
      opt = opt || {};
      if (!this.supported) { if (opt.onEnd) opt.onEnd(false); return false; }
      try {
        if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
        if (endPrev) { endPrev.silence(); endPrev = null; }   // 끊긴 이전 말: 늦게 오는 onend/onerror·타이머가 새 말의 단어 강조를 끄지 않게 조용히 닫음
        synth.cancel();
        var u = new SpeechSynthesisUtterance(text);
        if (!voice) pickVoice();
        if (voice) u.voice = voice;
        u.lang = voice ? voice.lang : 'en-US';
        u.rate = opt.rate || 0.95; u.pitch = opt.pitch || 1;
        var done = false;
        function end(ok) { if (done) return; done = true; if (endPrev === end) { endPrev = null; if (endTimer) { clearTimeout(endTimer); endTimer = 0; } } if (opt.onEnd) opt.onEnd(ok); }
        end.silence = function () { done = true; };
        endPrev = end;
        u.onboundary = function (e) { if (opt.onWord && (e.name === 'word' || e.name == null)) opt.onWord(e.charIndex); };
        u.onend = function () { end(true); };
        u.onerror = function () { end(false); };
        synth.speak(u);
        // 일부 브라우저는 onend 를 안 줌 → 길이로 어림잡아 끝냄
        endTimer = setTimeout(function () { endTimer = 0; end(true); }, 1200 + text.length * 130 / (u.rate || 1));
        return true;
      } catch (e) { if (opt.onEnd) opt.onEnd(false); return false; }
    },
    stop: function () {
      if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
      if (endPrev) { endPrev.silence(); endPrev = null; }   // stop 은 부른 쪽이 화면을 직접 정리함 (onEnd 안 부름)
      try { if (synth) synth.cancel(); } catch (e) { /* 무시 */ }
    }
  };

  /* ---------- 따라 말하기 ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null, cur = null;
  G.rec = {
    supported: !!SR,
    listening: function () { return !!cur; },
    /** opt: {onInterim(text), onResult([후보 글]), onError(code), onEnd()} — code: not-allowed · no-speech · network · audio-capture · … */
    start: function (opt) {
      opt = opt || {};
      if (!SR) { if (opt.onError) opt.onError('unsupported'); return false; }
      if (cur) cur._stale = true;   // (v0.1.x) 새 인식을 시작하면 이전 인식기는 「지난 것」: 늦게 오는 onresult/onerror/onend 가 새 화면을 건드리지 않게
      this.stop();
      var r, gotFinal = false, ended = false;
      try {
        r = new SR();
        r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 4; r.continuous = false;
      } catch (e) { if (opt.onError) opt.onError('unsupported'); return false; }
      cur = r;
      r.onresult = function (ev) {
        if (r._stale) return;
        var interim = '', finals = null;
        for (var i = ev.resultIndex || 0; i < ev.results.length; i++) {
          var res = ev.results[i];
          if (res.isFinal) {
            finals = [];
            for (var k = 0; k < res.length; k++) if (res[k] && res[k].transcript) finals.push(res[k].transcript);
          } else if (res[0]) interim += res[0].transcript;
        }
        if (finals && finals.length && !gotFinal) { gotFinal = true; if (opt.onResult) opt.onResult(finals); try { r.stop(); } catch (e) { /* 무시 */ } }
        else if (interim && opt.onInterim) opt.onInterim(interim);
      };
      r.onerror = function (ev) { if (r._stale || ev.error === 'aborted') return; if (opt.onError) opt.onError(ev.error || 'error'); };
      r.onend = function () {
        if (ended) return; ended = true;
        if (cur === r) cur = null;
        if (r._stale) return;
        if (opt.onEnd) opt.onEnd(gotFinal);
      };
      try { r.start(); } catch (e) { cur = null; if (opt.onError) opt.onError('start'); return false; }
      return true;
    },
    stop: function () { var r = cur; cur = null; if (r) { try { r.stop(); } catch (e) { /* 무시 */ } } },
    abort: function () { var r = cur; cur = null; if (r) { try { r.abort(); } catch (e) { /* 무시 */ } } }
  };
})();

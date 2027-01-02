/* 9번 말소리: 듣기 = speechSynthesis (en-US 우선, 없으면 en-*), 따라 말하기 = SpeechRecognition / webkitSpeechRecognition (en-US).
 * 둘 다 브라우저 기본 기능(외부 URL·라이브러리 없음). 마이크 권한은 start() 를 부를 때(버튼 누를 때)만 브라우저가 묻는다. */
(function () {
  'use strict';
  var G = window.G = window.G || {};

  /* ---------- 듣기 ---------- */
  var synth = window.speechSynthesis || null, voice = null;
  var endTimer = 0, endPrev = null;
  var fbTimer = 0, fbIv = 0;   // (v0.2) onboundary 를 안 주는 목소리(크롬 Google 음성 등): 0.4초 안에 안 오면 단어 길이 비례 타이머로 단어 강조
  function fbStop() { if (fbTimer) { clearTimeout(fbTimer); fbTimer = 0; } if (fbIv) { clearInterval(fbIv); fbIv = 0; } }
  /** 글 → 단어 시작 글자 위치 · 길이 비례 시각표(ms). 글자당 62ms/속도, 단어 사이 한 글자 몫 */
  function wordPlan(text, rate) {
    var re = /\S+/g, m, out = [], t = 0, per = 62 / (rate || 1);
    while ((m = re.exec(text))) { out.push({ ci: m.index, at: t }); t += (m[0].length + 1) * per; }
    return { words: out, total: t };
  }   // (스프린트 #21) 이전 말의 길이 어림 타이머 — 다음 말 시작·stop 때 취소 (예전엔 남아서 새 말의 단어 강조를 꺼 버림)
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
        function end(ok) { if (done) return; done = true; fbStop(); if (endPrev === end) { endPrev = null; if (endTimer) { clearTimeout(endTimer); endTimer = 0; } } if (opt.onEnd) opt.onEnd(ok); }
        end.silence = function () { done = true; fbStop(); };
        endPrev = end;
        fbStop();
        var gotB = false, t0 = Date.now();
        u.onboundary = function (e) { if (done) return; if (!gotB) { gotB = true; fbStop(); } if (opt.onWord && (e.name === 'word' || e.name == null)) opt.onWord(e.charIndex); };
        if (opt.onWord) {
          var plan = wordPlan(text, u.rate);
          fbTimer = setTimeout(function () {
            fbTimer = 0;
            if (gotB || done) return;
            G.tts.fallback = (G.tts.fallback | 0) + 1;   // 검사용: 대신 타이머를 쓴 횟수
            var last = -1;
            function tick() {
              if (gotB || done) { fbStop(); return; }
              var el = Date.now() - t0, k = -1;
              for (var i = 0; i < plan.words.length; i++) if (plan.words[i].at <= el) k = i;
              if (el > plan.total + 300) { fbStop(); return; }
              if (k !== last && k >= 0) { last = k; opt.onWord(plan.words[k].ci); }
            }
            tick(); fbIv = setInterval(tick, 40);
          }, 400);
        }
        u.onend = function () { end(true); };
        u.onerror = function () { end(false); };
        synth.speak(u);
        // 일부 브라우저는 onend 를 안 줌 → 길이로 어림잡아 끝냄
        endTimer = setTimeout(function () { endTimer = 0; end(true); }, 1200 + text.length * 130 / (u.rate || 1));
        return true;
      } catch (e) { if (opt.onEnd) opt.onEnd(false); return false; }
    },
    stop: function () {
      fbStop();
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
    /** opt: {onInterim(text), onResult([후보 글]), onError(code), onEnd(gotFinal, lastInterim)} — code: not-allowed · no-speech · network · audio-capture · … */
    start: function (opt) {
      opt = opt || {};
      if (!SR) { if (opt.onError) opt.onError('unsupported'); return false; }
      if (cur) cur._stale = true;   // (v0.1.x) 새 인식을 시작하면 이전 인식기는 「지난 것」: 늦게 오는 onresult/onerror/onend 가 새 화면을 건드리지 않게
      this.stop();
      var r, gotFinal = false, ended = false, lastInterim = '';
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
        else if (interim) { lastInterim = interim; if (opt.onInterim) opt.onInterim(interim); }
      };
      r.onerror = function (ev) { if (r._stale || ev.error === 'aborted') return; if (opt.onError) opt.onError(ev.error || 'error'); };
      r.onend = function () {
        if (ended) return; ended = true;
        if (cur === r) cur = null;
        if (r._stale) return;
        if (opt.onEnd) opt.onEnd(gotFinal, lastInterim);   // (v0.2) 멈춤 · 끝났는데 최종 결과가 없으면 마지막 중간 글을 넘김 → 그 글로 채점 (시도가 사라지지 않게)
      };
      try { r.start(); } catch (e) { cur = null; if (opt.onError) opt.onError('start'); return false; }
      return true;
    },
    stop: function () { var r = cur; cur = null; if (r) { try { r.stop(); } catch (e) { /* 무시 */ } } },
    abort: function () { var r = cur; cur = null; if (r) { try { r.abort(); } catch (e) { /* 무시 */ } } }
  };
})();

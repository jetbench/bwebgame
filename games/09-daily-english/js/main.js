/* 9번 버기 매일 영어: 화면 (DOM). 첫 화면 · 오늘의 상황(대화: 버기 대사 → 내 대사 따라 말하기) · 출석부 · 상황 카드 · 복습 · 출석 축하.
 * 규칙은 core.js, 상황 은행은 scenes.js, 저장은 storage.js, 말소리는 speech.js. */
(function () {
  'use strict';
  var G = window.G, C = G.core, ST = G.store, CATS = G.CATS;
  var app = document.getElementById('app');
  var LVK = { easy: '쉬움', normal: '보통', hard: '어려움' };
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var BUGGI_PITCH = 1.3;   // 상대(버기) 목소리는 조금 높게, 내 본보기 발음은 기본
  var S = {
    screen: 'home', today: '', scene: null, set: [], idx: 0, mode: 'today', rv: null,
    listening: false, interim: '', result: null, msg: '', msgKind: '',
    micBlocked: ST.getMicBlocked(), selfChosen: false, listened: {}, speakingWord: -1, partnerTalk: false,
    calY: 0, calM: 0, rvTab: 'date', justStamped: '', recToken: 0,
    live: {}, fullT: 0, drill: null, partialRun: {}, comboNow: 0, comboBroke: false, shareText: ''
  };
  var F = window.BuggiFeel || null;   // 공용 손맛 모듈 (콤보 반음). 없으면 반음 계산만 직접
  function comboSemi(n) { return F ? F.comboSemi(n, 2, 7) : n >= 2 ? Math.min(7, n - 1) : 0; }
  var nowOverride = null;
  // (v0.2) 개발용 시계 (file://·localhost 에서만): ?devnow=YYYY-MM-DD 또는 YYYY-MM-DDTHH:MM (KST) → 그 시각부터 흐름 (다른 게임과 같은 규칙)
  (function () {
    try {
      var L = location, dev = L.protocol === 'file:' || L.hostname === 'localhost' || L.hostname === '127.0.0.1';
      var m = dev && /[?&]devnow=(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/.exec(L.search);
      if (m) { nowOverride = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0) - 9 * 3600000); nowOverride.set = Date.now(); }
    } catch (e) { /* 무시 */ }
  })();
  function now() { return nowOverride ? new Date(nowOverride.getTime() + (Date.now() - nowOverride.set)) : new Date(); }
  function todayKey() { return C.dateKey(now()); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel) { return app.querySelector(sel); }
  function fmtDate(k, withDow) {
    var p = C.parseKey(k); if (!p) return k;
    var s = p.m + '월 ' + p.d + '일';
    if (withDow) s += ' (' + WD[new Date(p.y, p.m - 1, p.d).getDay()] + ')';
    return s;
  }
  function catOf(c) { return CATS[c] || { name: c, icon: '💬' }; }

  /* ---------- 오늘 진행 ---------- */
  function newItem(id) { return { id: id, best: 0, stars: 0, passed: false, self: false, tries: 0, wrong: false, fixed: false }; }
  function ensureToday() {
    S.today = todayKey();
    S.scene = C.dailyScene(S.today);
    S.set = S.scene.lines;
  }
  /** 그날 줄 (없거나 문장이 다르면 새로). 저장은 실제로 연습했을 때만 → 안 한 날은 기록에 안 남음 */
  function rowFor(h, key) {
    var row = h[key];
    if (key === S.today && (!Array.isArray(row) || row.length !== 3 || row.some(function (it, i) { return !it || it.id !== S.set[i].id; }))) {
      row = h[key] = S.set.map(function (s) { return newItem(s.id); });
    }
    return row || [];
  }
  function todayItems() { return rowFor(ST.history(), S.today); }
  function passedCount() { return todayItems().filter(function (it) { return it.passed; }).length; }
  /** (v0.2) 연속 = 주 1회 「버기가 지켜줌」 반영 (C.streakGuard: 기존 도장에서 계산, 저장 안 바뀜) */
  function info() { return C.streakGuard(ST.stamps(), todayKey()); }
  function selfMode() { return !G.rec.supported || S.micBlocked || S.selfChosen; }
  function curSentence() {
    if (S.mode === 'review' && S.rv) return C.byId(S.rv.id);
    return S.set[S.idx];
  }
  function curItem(h) {
    h = h || ST.history();
    if (S.mode === 'review' && S.rv) return (h[S.rv.date] || [])[S.rv.i];
    return rowFor(h, S.today)[S.idx];
  }
  function cardCount() { return Object.keys(ST.cards()).length; }

  /* ---------- 날짜가 바뀌면 (자정) ---------- */
  function checkDay() {
    var k = todayKey();
    if (k === S.today) return false;
    var wasPractice = S.screen === 'practice' && S.mode === 'today';
    stopAll();
    ensureToday();
    S.idx = 0; S.result = null; S.msg = '';
    if (wasPractice) { toast('날짜가 바뀌었어요! 오늘의 새 상황이에요.'); S.screen = 'home'; }
    render();
    return true;
  }

  /* ---------- 공통 ---------- */
  var toastT = 0;
  function toast(t) {
    var el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t; el.classList.remove('hide');
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.add('hide'); }, 2600);
  }
  function stopAll() {
    S.recToken++; clearFull(); S.drill = null;
    if (G.rec.listening()) G.rec.abort();
    S.listening = false; S.interim = ''; S.partnerTalk = false;
    G.tts.stop(); S.speakingWord = -1;
  }
  function topBar(title, back) {
    return '<div class="top">' +
      (back ? '<button class="back" data-act="' + back + '" aria-label="뒤로">‹ ' + (back === 'home' ? '처음' : '목록') + '</button>'
            : '<button class="home" data-act="gameland" aria-label="게임랜드로"><img src="../../shared/home.svg" alt="" width="44" height="44">게임랜드</button>') +
      '<div class="ttl">' + esc(title) + '</div>' +
      '<button class="icon" data-act="mute" aria-label="소리 ' + (G.sfx.muted() ? '켜기' : '끄기') + '">' + (G.sfx.muted() ? '🔇' : '🔊') + '</button>' +
      '</div>';
  }
  function go(screen) { stopAll(); S.screen = screen; S.result = null; S.msg = ''; render(); window.scrollTo(0, 0); }

  /* ---------- 첫 화면 ---------- */
  function renderHome() {
    var items = todayItems(), n = passedCount(), inf = info(), done = n >= 3, sc = S.scene, cat = catOf(sc.c);
    var firstCur = items.findIndex(function (it) { return !it.passed; });
    var dots = items.map(function (it, i) { return '<div class="dot' + (it.passed ? ' ok' : i === firstCur ? ' cur' : '') + '">' + (it.passed ? '✓' : i + 1) + '</div>'; }).join('');
    var bubble = done ? '오늘 출석 완료! 내일은 다른 상황이에요 🎉<small>복습하면 더 또렷해져요.</small>'
      : n > 0 ? '좋아요, ' + n + '마디 했어요!<small>남은 ' + (3 - n) + '마디도 같이 해요.</small>'
      : !ST.onboarded() ? '안녕! 나는 버기야.<small>내가 먼저 말하면 너는 영어로 대답해 줘. 세 마디 다 하면 출석 도장!</small>'
      : '오늘은 「' + esc(sc.t) + '」 상황이야!<small>내가 먼저 말할게, 영어로 대답해 줘.</small>';
    var wb = C.weekBoard(ST.stamps(), S.today), guardMark = wb.guardUsed ? ' 🛡️' : '';
    var flame = inf.current > 0
      ? '<div class="flame" title="연속 출석"><span class="f' + (inf.todayDone ? '' : ' dim') + '">🔥</span><b>' + inf.current + '일' + guardMark + '</b><br><span>연속' + (inf.todayDone ? '' : ' · 오늘 하면 ' + (inf.current + 1)) + '</span></div>'
      : '<div class="flame"><span class="f dim">🔥</span><span>연속 0일</span></div>';
    var support = '';
    if (!G.rec.supported) support = '<div class="note"><b>이 브라우저는 음성 인식을 지원하지 않아요.</b> 원어민 발음을 듣고 소리 내어 따라 말한 뒤 「따라 말했어요」를 누르는 <b>스스로 체크</b>로도 출석할 수 있어요. (채점은 크롬·엣지·삼성 인터넷에서 돼요)</div>';
    else if (S.micBlocked) support = '<div class="note"><b>마이크 권한이 막혀 있어요.</b> 주소창 옆 자물쇠에서 마이크를 허용하면 채점돼요. 지금은 스스로 체크로 할 수 있어요.</div>';
    if (ST.memoryOnly()) support = '<div class="note warn" role="alert"><b>이 브라우저는 출석을 저장하지 못해요.</b> (시크릿 창·저장 꺼짐) 창을 닫으면 오늘 기록이 사라져요.</div>' + support;
    if (!G.tts.supported) support += '<div class="note">이 브라우저는 영어 읽어 주기를 지원하지 않아요. 문장을 보고 따라 읽어 보세요.</div>';
    app.innerHTML = topBar('버기 매일 영어') +
      '<div class="hero"><img src="assets/buggi.svg" alt="버기" width="104" height="124"><div class="bubble">' + bubble + '</div></div>' +
      '<div class="card today"><h2>' + esc(fmtDate(S.today, true)) + ' · 오늘의 상황</h2>' +
      '<div class="sit"><span class="sicon">' + cat.icon + '</span><div><b>' + esc(cat.name) + ' · ' + esc(sc.t) + '</b><span>' + esc(sc.d) + '</span></div></div>' +
      '<div class="prog"><div class="dots">' + dots + '</div><div class="count">' + n + '<small>/3</small></div>' + flame + '</div>' +
      (done ? '<div class="stampline">✓ 오늘 출석 도장 찍었어요 · 상황 카드 모음에 넣었어요</div>' : '') +
      weekStrip(wb, true) +
      '<button class="big" data-act="start">' + (done ? '오늘 대화 다시 연습' : n > 0 ? '이어서 하기 →' : '오늘의 대화 시작 →') + '</button>' +
      (done ? shareHtml() : '') +
      '</div>' + support +
      '<div class="row menu2"><button class="mid" data-act="cal">📅 출석부</button><button class="mid" data-act="cards">🃏 카드 ' + cardCount() + '</button><button class="mid" data-act="review">📖 복습</button></div>' +
      '<div class="mini">80% 넘게 맞으면 통과(별 1~3) · 세 마디 모두 통과하면 그날 출석<br>지난날은 소급해서 출석할 수 없어요</div>';
  }

  /* ---------- 대화 연습 ---------- */
  function wordsHtml(sent, res) {
    return sent.en.split(/\s+/).map(function (w, i) {
      var cls = 'w';
      if (res && res.words && res.words[i]) cls += res.words[i].ok ? ' good' : ' bad';
      else if (S.listening && S.live[i]) cls += ' good live';   // (v0.2) 말하는 동안 맞은 단어 점등 (다시 그려도 유지)
      if (S.drill && S.drill.i === i) cls += ' drill';
      if (S.speakingWord === i) cls += ' say';
      var lab = res && res.words && res.words[i] && !res.words[i].ok ? ' 틀림 · 눌러서 이 단어만 연습' : res && res.words && res.words[i] ? ' 맞음' : ' 읽기';
      return '<button class="' + cls + '" data-act="word" data-i="' + i + '" aria-label="' + esc(w) + lab + '">' + esc(w) + '</button>';
    }).join(' ');
  }
  function starsHtml(n) { var s = ''; for (var i = 0; i < 3; i++) s += '<span class="s' + (i < n ? '1' : '0') + '">⭐</span>'; return s; }
  function partnerHtml(line, live) {
    return '<div class="msg-b' + (live ? ' live' : '') + '"><img src="assets/buggi.svg" alt="버기" width="40" height="48">' +
      '<div class="bub"><div class="pen" lang="en">' + esc(line.partner) + '</div><div class="pko">' + esc(line.partnerKo) + '</div>' +
      (live ? '<button class="replay' + (S.partnerTalk ? ' on' : '') + '" data-act="partner" aria-label="버기 대사 다시 듣기"' + (G.tts.supported ? '' : ' disabled') + '>🔊</button>' : '') +
      '</div></div>';
  }
  function mineHtml(line, it) {
    return '<div class="msg-me' + (it && it.passed ? ' ok' : '') + '"><div class="bub"><span lang="en">' + esc(line.en) + '</span>' + (it && it.passed ? ' ✓' : '') + '</div></div>';
  }
  function renderPractice() {
    var sent = curSentence(), h = ST.history(), it = curItem(h) || newItem(sent.id), res = S.result;
    var review = S.mode === 'review';
    var sc = review ? C.sceneById(sent.scene) : S.scene, cat = catOf(sc.c);
    var steps = review ? '<span class="rvtag">복습 · ' + esc(fmtDate(S.rv.date)) + '</span>'
      : '<span class="steps">' + todayItems().map(function (x, i) {
          return '<button class="dot' + (x.passed ? ' ok' : '') + (i === S.idx ? ' cur' : '') + '" data-act="step" data-i="' + i + '" aria-label="' + (i + 1) + '번째 대사' + (x.passed ? ' 통과' : '') + '">' + (x.passed ? '✓' : i + 1) + '</button>';
        }).join('') + '</span>';
    var band = review ? '' : bandHtml(todayItems());
    var head = band + '<div class="scenehead"><span class="sicon">' + cat.icon + '</span><div class="st"><b>' + esc(sc.t) + '</b><span>' + esc(cat.name) + ' · ' + esc(sc.d) + '</span></div>' + steps + '</div>';
    var chat = '<div class="chat">';
    if (!review) { var items = todayItems(); for (var j = 0; j < S.idx; j++) chat += partnerHtml(S.set[j], false) + mineHtml(S.set[j], items[j]); }
    chat += partnerHtml(sent, true) + '</div>';
    var self = selfMode();
    var resHtml = '';
    if (res) {
      var face = C.reactionFor(res);   // (v0.2) 표하슬핑 반응 (그림 그대로, 위에 아무것도 안 그림)
      var faceImg = '<img class="face f-' + face.key + '" src="' + face.img + '" alt="표하슬핑 ' + ({ congrats: '축하', good: '좋아요', cheer: '힘내', huh: '엥?' })[face.key] + '" width="96" height="96" data-face="' + face.key + '">';
      var comboLine = S.comboNow >= 2 ? '<div class="combo">이어 말하기 ×' + C.comboMult(S.comboNow) + (res.self ? ' 🙋' : '') + '</div>'
        : S.comboBroke ? '<div class="combo off">콤보 끊김 · 띠는 그대로</div>' : '';
      if (res.self) {
        resHtml = '<div class="result pop">' + faceImg + '<div class="rtop"><div class="score pass" style="font-size:28px">스스로 체크 ✓</div><div class="stars">' + starsHtml(1) + '</div>' + comboLine + '<div class="msg">잘했어요! 소리 내어 말한 게 제일 중요해요.</div></div></div>';
      } else {
        var msg = res.partial ? '말이 끝나기 전에 멈췄어요 — 이번은 시도로 세지 않아요. 한 번 더 이러면 그때는 채점해요!' : res.score >= 100 ? '완벽해요! 원어민 같아요!' : res.pass ? '통과! 빨간 단어를 눌러 연습해 볼까요?' : res.score >= 50 ? '조금만 더! 빨간 단어를 눌러 연습해요.' : '천천히 듣고 다시 해 봐요.';
        resHtml = '<div class="result pop">' + faceImg + '<div class="rtop"><div class="score ' + (res.pass ? 'pass' : 'fail') + '">' + res.score + '%</div>' +
          (res.partial ? '<div class="stars">중간까지 들은 말</div>' : '<div class="stars">' + starsHtml(res.stars) + '</div>') + comboLine + '<div class="msg">' + msg + '</div></div>' +
          '<div class="said">들린 말: “' + esc(res.said || '') + '”</div></div>';
      }
    }
    var okNow = res && (res.pass || res.self);
    var nextBtn = '';
    if (!review) {
      if (okNow || it.passed) {
        var allDone = passedCount() >= 3;
        nextBtn = S.idx < 2 && !allDone ? '<button class="big yellow" data-act="next">다음 대사 →</button>'
          : allDone ? '<button class="big yellow" data-act="home">처음으로</button>'
          : '<button class="big yellow" data-act="nextopen">남은 대사로 →</button>';
      }
    } else if (okNow) nextBtn = '<button class="big yellow" data-act="back">목록으로</button>';
    var micBtn;
    if (self) {
      var canSelf = S.listened[sent.id] || !G.tts.supported;
      micBtn = '<div class="note">' + (S.selfChosen && G.rec.supported && !S.micBlocked ? '<b>스스로 체크 중이에요.</b> ' : '') +
        '① 🔊 듣고 ② 소리 내어 따라 말한 뒤 ③ 아래 버튼을 눌러요.</div>' +
        '<button class="mic self" data-act="self"' + (canSelf ? '' : ' disabled') + '>🙋 따라 말했어요<small>' + (canSelf ? '스스로 체크' : '먼저 🔊 듣기를 눌러요') + '</small></button>' +
        (S.selfChosen && G.rec.supported && !S.micBlocked ? '<div style="text-align:center"><button class="link" data-act="usemic">🎤 마이크 채점으로 돌아가기</button></div>' : '') +
        (G.rec.supported && S.micBlocked ? '<div style="text-align:center"><button class="link" data-act="usemic">🎤 마이크를 허용했다면 다시 시도</button></div>' : '');
    } else {
      micBtn = '<button class="mic' + (S.listening ? ' listen' : '') + '" data-act="mic">' + (S.listening ? '● 듣고 있어요…<small>말이 끝나면 자동으로 채점 · 누르면 멈춤</small>' : '🎤 따라 말하기<small>' + (res ? '다시 도전 (무제한)' : '누르고 영어로 대답해요') + '</small>') + '</button>';
    }
    var heard = S.listening ? (S.interim ? '“' + esc(S.interim) + '”' : '영어로 소리 내어 말해 보세요') : (S.msg ? esc(S.msg) : '');
    var offerSelf = !self && G.rec.supported && ((it.tries >= 3 && !it.passed && !okNow) || S.msgKind === 'err');
    app.innerHTML = topBar(review ? '복습' : '오늘의 상황', review ? 'back' : 'home') + head + chat +
      '<div class="card me' + (res && !res.pass && !res.self ? ' shake' : '') + '" id="sentCard">' +
      '<div class="melabel"><span>🙋 내 차례</span><span class="chip ' + sent.level + '">' + LVK[sent.level] + '</span></div>' +
      '<div class="sent" lang="en">' + wordsHtml(sent, res && !res.self ? res : null) + '</div>' +
      drillHtml(sent) +
      '<p class="ko">' + esc(sent.ko) + '</p>' + resHtml +
      '<p class="tipline">💡 ' + esc(sent.tip) + '</p>' +
      '<div class="row"><button class="mid" data-act="listen" data-rate="0.95"' + (G.tts.supported ? '' : ' disabled') + '>🔊 듣기</button>' +
      '<button class="mid" data-act="listen" data-rate="0.6"' + (G.tts.supported ? '' : ' disabled') + '>🐢 천천히</button></div>' +
      '<p class="tip">단어를 누르면 그 단어만 읽어 줘요</p>' +
      micBtn +
      '<div class="heard" id="heard">' + heard + '</div>' +
      (offerSelf ? '<div style="text-align:center"><button class="link" data-act="useself">인식이 잘 안 되나요? 스스로 체크로 하기</button></div>' : '') +
      '</div>' + nextBtn +
      (!review && passedCount() >= 3 && res ? shareHtml() : '') +
      (it.best && !res ? '<div class="mini">이 대사 최고 ' + it.best + '%' + (it.passed ? ' · 통과' : '') + '</div>' : '');
  }
  function setHeard(t) { var el = document.getElementById('heard'); if (el) el.textContent = t; }
  /** (v0.2) 상단 띠: 오늘 통과한 줄만큼 노랑으로 참 (실패해도 줄지 않음) + 이어 말하기 콤보 */
  function bandHtml(items) {
    var fill = C.bandFill(items), cur = items[S.idx] || {}, combo;
    if (cur.passed) combo = C.comboAt(items, S.idx);
    else combo = cur.tries > 0 ? 0 : S.idx > 0 ? C.comboAt(items, S.idx - 1) : 0;
    var seg = '';
    for (var i = 0; i < 3; i++) seg += '<i class="' + (i < fill ? 'on' : '') + (items[i] && items[i].first ? ' one' : '') + '"></i>';
    var lab = combo >= 2 ? '🔥 이어 말하기 ×' + C.comboMult(combo) : combo === 1 ? '한 번에 통과 1' : fill ? '통과 ' + fill + '/3' : '한 번에 통과하면 ×2 · ×3';
    return '<div class="band' + (combo >= 2 ? ' hot' : '') + '" aria-label="오늘 통과 ' + fill + '/3 · 콤보 ' + combo + '"><div class="segs">' + seg + '</div><span>' + lab + '</span></div>';
  }
  /** (v0.2) 빨간 단어 연습 칸 (점수·도장 안 바뀜) */
  function drillHtml(sent) {
    var d = S.drill; if (!d) return '';
    var canMic = G.rec.supported && !S.micBlocked;
    var st = d.st === 'ok' ? '<b class="dok">✓ 좋아요! 「' + esc(d.w) + '」</b>' : d.st === 'no' ? '<b class="dno">✗ 다시 한 번' + (d.heard ? ' · 들린 말 “' + esc(d.heard) + '”' : '') + '</b>' : d.st === 'listen' ? '● 「' + esc(d.w) + '」 만 말해요…' : '「' + esc(d.w) + '」 만 듣고 말해 봐요';
    return '<div class="drillbox" role="group" aria-label="단어 연습"><div class="dt">🎯 단어 연습 <small>점수·도장은 그대로</small></div><div class="ds">' + st + '</div>' +
      '<div class="row"><button class="mid" data-act="dlisten"' + (G.tts.supported ? '' : ' disabled') + '>🔊 ' + esc(d.w) + '</button>' +
      (canMic ? '<button class="mid dmic' + (d.st === 'listen' ? ' on' : '') + '" data-act="dmic">🎤 ' + (d.st === 'listen' ? '멈춤' : '말하기') + '</button>' : '') +
      '<button class="mid dclose" data-act="dclose" aria-label="연습 닫기">✕</button></div></div>';
  }

  /** 버기(상대) 대사 읽기 — 줄에 들어올 때 한 번 자동, 🔊 로 다시 */
  function playPartner() {
    var sent = curSentence();
    if (!sent || !G.tts.supported) return;
    S.partnerTalk = true;
    var b = $('.replay'); if (b) b.classList.add('on');
    G.tts.speak(sent.partner, { rate: 0.95, pitch: BUGGI_PITCH, onEnd: function () { S.partnerTalk = false; var r = $('.replay'); if (r) r.classList.remove('on'); } });
  }
  function enterLine() {
    render(); window.scrollTo(0, 0);
    var live = $('.msg-b.live');   // 앞 대화가 쌓였으면 지금 버기 대사가 맨 위로
    if (live && S.idx > 0 && S.mode === 'today') { try { live.scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); } catch (e) { /* 무시 */ } }
    setTimeout(function () { if (S.screen === 'practice' && !S.listening) playPartner(); }, 250); }
  function listen(rate) {
    var sent = curSentence();
    G.sfx.unlock();
    S.listened[sent.id] = true; partnerOff();
    var starts = [], pos = 0;
    sent.en.split(/\s+/).forEach(function (w) { var i = sent.en.indexOf(w, pos); starts.push(i); pos = i + w.length; });
    G.tts.speak(sent.en, {
      rate: rate,
      onWord: function (ci) {
        var k = 0; for (var i = 0; i < starts.length; i++) if (starts[i] <= ci) k = i;
        hiWord(k);
      },
      onEnd: function () { hiWord(-1); }
    });
    if (selfMode()) { var b = $('[data-act="self"]'); if (b && b.disabled) render(); }
  }
  /** 버기 대사 읽기 표시 끄기 (다른 말이 시작되면 이전 말의 onEnd 는 안 옴 — speech.js) */
  function partnerOff() { S.partnerTalk = false; var r = $('.replay'); if (r) r.classList.remove('on'); }
  function hiWord(k) {
    S.speakingWord = k;
    var ws = app.querySelectorAll('.w');
    for (var i = 0; i < ws.length; i++) ws[i].classList.toggle('say', i === k);
  }
  function wordAt(i) { var w = curSentence().en.split(/\s+/)[i]; return w ? w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '') : ''; }
  /** 단어 탭: 빨간 단어(채점 후 틀림)면 연습 칸을 열고 그 단어만 읽어 줌 · 아니면 그 단어만 읽기 */
  function tapWord(i) {
    var res = S.result;
    if (res && !res.self && res.words && res.words[i] && !res.words[i].ok && !S.listening) {
      if (G.rec.listening()) { S.recToken++; G.rec.abort(); }
      S.drill = { i: i, w: wordAt(i), st: '', heard: '' };
      render(); sayWord(i);
      return;
    }
    sayWord(i);
  }
  function drillMic() {
    var d = S.drill; if (!d) return;
    if (d.st === 'listen') { G.rec.stop(); return; }
    G.tts.stop(); hiWord(-1);
    var tok = ++S.recToken, done = false;
    d.st = 'listen'; d.heard = ''; render();
    function judge(alts) {
      if (done || tok !== S.recToken || S.drill !== d) return; done = true;
      var ok = alts.some(function (t) { var g = C.grade(d.w, t); return g.words[0] && g.words[0].ok && C.tokens(t).length > 0; });
      d.st = ok ? 'ok' : 'no'; d.heard = alts[0] || '';
      render();
      if (ok) G.sfx.drill(); else G.sfx.fail();
      if (G.debug) G.debug.drills = (G.debug.drills | 0) + 1;
    }
    var ok = G.rec.start({
      onInterim: function (t) { if (tok !== S.recToken || !S.drill) return; var g = C.grade(d.w, t); if (g.words[0] && g.words[0].ok) { G.rec.stop(); judge([t]); } },
      onResult: function (alts) { judge(alts); },
      onError: function () { if (tok !== S.recToken || S.drill !== d) return; if (!done) { done = true; d.st = 'no'; render(); } },
      onEnd: function (got, last) { if (tok !== S.recToken || S.drill !== d) return; if (!done) { if (last) judge([last]); else { done = true; d.st = ''; render(); } } }
    });
    if (!ok) { d.st = ''; render(); }
  }
  function sayWord(i) {
    var w = wordAt(i);
    if (!w) return;
    partnerOff(); hiWord(i);
    if (!G.tts.speak(w, { rate: 0.8, onEnd: function () { hiWord(-1); } })) { hiWord(-1); toast('이 브라우저는 읽어 주기를 지원하지 않아요'); }
  }

  function clearFull() { if (S.fullT) { clearTimeout(S.fullT); S.fullT = 0; } }
  /** (v0.2) 중간 결과마다 단어 LCS 채점 → 맞은 단어 즉시 점등 (소리 없음: 스피커 → 마이크 되먹임 방지). 한 번 켠 단어는 말하는 동안 유지 */
  function lightLive(text) {
    var g = C.grade(curSentence().en, text), ws = app.querySelectorAll('.sent .w');
    for (var i = 0; i < g.words.length; i++) {
      if (g.words[i].ok && !S.live[i]) S.live[i] = true;
      if (S.live[i] && ws[i]) ws[i].classList.add('good', 'live');
    }
    if (G.debug) G.debug.lastLight = { at: performance.now(), lit: Object.keys(S.live).length, score: g.score };
    return g;
  }
  function startMic() {
    if (S.listening) { G.rec.stop(); return; }
    G.sfx.unlock(); G.tts.stop(); hiWord(-1); S.partnerTalk = false; loadFaces();
    var tok = ++S.recToken, gotResult = false, sent = curSentence();
    clearFull(); S.drill = null;
    S.listening = true; S.interim = ''; S.msg = ''; S.msgKind = ''; S.result = null; S.live = {};
    render();   // (v0.2) 시작음 없음: 말하는 동안엔 불빛만
    if (G.debug) G.debug.micStarts = (G.debug.micStarts | 0) + 1;
    function finish(alts, partial) {   // 한 번만 채점 (최종 · 100% 조기 종료 · 멈춤/오류 때 중간 글)
      if (gotResult || tok !== S.recToken) return;
      gotResult = true; clearFull(); S.listening = false;
      var g = C.gradeBest(sent.en, alts);
      // (v0.2.1) 멈춤 버튼·네트워크 오류·최종 없이 끝남 = 중간 글: 점수만 보여 주고 시도로 세지 않음 (첫 시도·콤보 그대로).
      // (v0.2.2) 단, 통과선을 넘은 중간 글 · 같은 문장에서 2번 이어진 중간 글은 정식 채점 (최종 결과가 안 오는 환경에서 영원히 못 넘어가던 문제)
      if (partial && !C.partialCounts(g, S.partialRun[sent.id])) { S.partialRun[sent.id] = (S.partialRun[sent.id] | 0) + 1; onPartial(g); return; }
      S.partialRun[sent.id] = 0;
      onGraded(g);
    }
    var ok = G.rec.start({
      onInterim: function (t) {
        if (tok !== S.recToken || gotResult) return;
        S.interim = t; setHeard('“' + t + '”');
        var g = lightLive(t);
        // (v0.2) 100% 조기 종료: 중간 결과가 100% 로 0.3초 유지되면 멈추고 바로 결과
        if (g.score >= 100) { if (!S.fullT) S.fullT = setTimeout(function () { S.fullT = 0; if (tok !== S.recToken || gotResult) return; var last = S.interim; G.rec.stop(); if (G.debug) G.debug.early = (G.debug.early | 0) + 1; finish([last]); }, 300); }
        else clearFull();
      },
      onResult: function (alts) { if (tok !== S.recToken) return; finish(alts); },
      onError: function (code) {
        if (tok !== S.recToken || gotResult) return;
        clearFull();
        if (S.interim && code !== 'not-allowed' && code !== 'service-not-allowed' && code !== 'audio-capture') { finish([S.interim], true); return; }   // 중간 글이 있으면 그걸로 점수만 (시도 아님)
        S.listening = false;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          S.micBlocked = true; ST.setMicBlocked(true); S.msg = '마이크 권한이 막혀 있어요. 스스로 체크로 바꿨어요 (설정에서 허용하면 채점돼요).'; S.msgKind = 'err';
        } else if (code === 'no-speech') { S.msg = '소리가 안 들렸어요. 마이크 가까이에서 또박또박 말해 봐요!'; S.msgKind = 'warn'; }
        else if (code === 'audio-capture') { S.msg = '마이크를 찾을 수 없어요. 마이크 연결을 확인하거나 스스로 체크로 해요.'; S.msgKind = 'err'; }
        else if (code === 'network') { S.msg = '음성 인식 서버에 연결하지 못했어요(인터넷 확인). 스스로 체크로도 할 수 있어요.'; S.msgKind = 'err'; }
        else { S.msg = '인식이 잠깐 안 됐어요. 다시 눌러 주세요.'; S.msgKind = 'err'; }
        render();
      },
      onEnd: function (got, last) {
        if (tok !== S.recToken || gotResult) return;
        var lt = last || S.interim;
        if (S.listening && lt) { finish([lt], true); return; }   // (v0.2.1) 멈춤 버튼 · 최종 없이 끝남 → 중간 글로 점수만 (시도로 세지 않음)
        if (S.listening) { S.listening = false; if (!gotResult && !S.msg) { S.msg = '소리가 안 들렸어요. 다시 눌러 말해 봐요!'; S.msgKind = 'warn'; } render(); }
      }
    });
    if (!ok && S.listening) { S.listening = false; render(); }
  }

  /** (v0.2.1) 중간 글 점수: 기록(tries·best·wrong·passed)·콤보·소리 모두 그대로 두고 화면에만 */
  function onPartial(g) {
    var res = {}; for (var k in g) res[k] = g[k];
    res.partial = true; res.pass = false; res.stars = 0;
    S.result = res; S.msg = ''; S.msgKind = ''; S.drill = null; S.comboNow = 0; S.comboBroke = false;
    render();
    if (G.debug) { G.debug.resultAt = performance.now(); G.debug.partials = (G.debug.partials | 0) + 1; }
    showResult(document.querySelector('.result'));
  }
  function onGraded(res) {
    var h = ST.history(), it = curItem(h);
    if (!it) return;
    it.tries = (it.tries | 0) + 1;
    if (!res.self) {
      it.best = Math.max(it.best | 0, res.score);
      if (!res.pass) it.wrong = true;
    }
    var wasPassed = it.passed, ok = res.pass || res.self;
    if (ok) {
      it.stars = Math.max(it.stars | 0, res.self ? 1 : res.stars);
      if (S.mode === 'review') it.fixed = true;
      else { it.passed = true; if (res.self) it.self = true; if (!wasPassed && it.tries === 1) it.first = true; }   // (v0.2) 한 번에 통과 = first (덧붙인 칸)
    }
    ST.saveHistory(h);
    // (v0.2) 이어 말하기 콤보: 오늘 줄을 처음 통과할 때만 계산. 실패 · 다시 해서 통과 = 콤보 숫자만 끊김 (띠는 그대로)
    S.comboNow = 0; S.comboBroke = false;
    if (S.mode === 'today') {
      var items = rowFor(h, S.today);
      if (ok && !wasPassed) { S.comboNow = it.first ? C.comboAt(items, S.idx) : 0; S.comboBroke = !it.first && S.idx > 0 && C.comboAt(items, S.idx - 1) > 0; }
      else if (!ok) S.comboBroke = S.idx > 0 && C.comboAt(items, S.idx - 1) > 0;
    }
    var newCard = ok ? maybeCard(h) : null;
    S.result = res; S.msg = ''; S.msgKind = ''; S.drill = null;
    render();
    if (G.debug) G.debug.resultAt = performance.now();
    // (v0.2) 소리는 인식이 끝난 뒤: 맞은 단어 순서대로 도레미솔라 팝을 몰아서 → 통과음(콤보 반음 상승) / 부드러운 실패음
    var hits = res.self ? 0 : (res.words || []).filter(function (w) { return w.ok; }).length, gap = 0.055, after = hits ? Math.round(hits * gap * 1000) + 90 : 0;
    if (hits) G.sfx.pops(hits, gap);
    if (G.debug) G.debug.sound = { pops: hits, semi: ok ? comboSemi(S.comboNow) : 0, pass: ok, combo: S.comboNow };
    if (ok) {
      var semi = comboSemi(S.comboNow);
      setTimeout(function () { G.sfx.pass(semi); }, after);
      var n = res.self ? 1 : res.stars;
      for (var k = 0; k < n; k++) setTimeout(G.sfx.star, after + 350 + k * 160);
      var card = document.querySelector('.result');
      showResult(card);
      var r = card ? card.getBoundingClientRect() : null;
      burstFor(n, res.self, r ? r.left + r.width / 2 : null, r ? r.top + 30 : null);
      if (S.mode === 'today' && !wasPassed) maybeStamp(newCard);
      else if (newCard) setTimeout(function () { toast('새 상황 카드! ' + catOf(newCard.c).icon + ' ' + newCard.t); }, 700);
    } else { setTimeout(G.sfx.fail, after); showResult(document.querySelector('.result')); }
    ST.setOnboarded();
  }
  /** (v0.2) 꽃가루: 별 수에 따라 양·색 (별 1 = 초록 조금 · 별 2 = 네 색 · 별 3 = 금색·별 모양 가득) */
  var PAL = { 1: ['#00E07A', '#D9FBE9', '#FFFFFF'], 2: ['#00E07A', '#FFF200', '#3D7FC2', '#FFFFFF'], 3: ['#FFC94D', '#FFF200', '#00E07A', '#FF9ED2', '#FFFFFF'], gold: ['#FFC94D', '#FFE08A', '#FFF200', '#FFFFFF'] };
  function burstFor(stars, self, x, y) {
    if (self || stars <= 1) G.fx.burst(18, x, y, false, PAL[1]);
    else if (stars === 2) G.fx.burst(38, x, y, true, PAL[2]);
    else G.fx.burst(70, x, y, true, PAL[3]);
  }
  /** 채점 결과가 화면 밖이면 보이게 (다음 버튼까지) */
  function showResult(el) {
    if (!el) return;
    var nb = $('[data-act="next"]') || $('[data-act="nextopen"]') || $('button.big[data-act="back"]') || el, r = el.getBoundingClientRect(), rb = nb.getBoundingClientRect();   // (v0.2.1) 복습: 위쪽 뒤로 버튼이 아니라 「목록으로」
    var dy = rb.bottom > innerHeight ? Math.min(r.top - 70, rb.bottom - innerHeight + 16) : r.top < 60 ? r.top - 70 : 0;
    if (dy) { try { window.scrollBy(0, dy); } catch (e) { /* 무시 */ } }
  }
  function selfCheck() {
    G.sfx.unlock();
    onGraded({ self: true, pass: true, score: 0, stars: 1, words: [] });
  }

  /* ---------- 상황 카드 ---------- */
  /** 이 줄이 속한 날의 세 줄이 모두 통과(복습 통과 포함)면 그 장면 카드를 모음에 (처음 한 번) */
  function maybeCard(h) {
    var date = S.mode === 'review' && S.rv ? S.rv.date : S.today, row = h[date] || [];
    if (row.length !== 3 || !row.every(function (x) { return x && (x.passed || x.fixed); })) return null;
    var sid = String(row[0].id).split('-')[0], sc = C.sceneById(sid); if (!sc) return null;
    var cards = ST.cards(), stars = Math.max(1, Math.round(row.reduce(function (a, x) { return a + (x.stars | 0); }, 0) / 3));
    if (cards[sid]) { if (stars > (cards[sid].stars | 0)) { cards[sid].stars = stars; ST.saveCards(cards); } return null; }
    cards[sid] = { date: date, stars: stars };
    ST.saveCards(cards);
    return sc;
  }
  function renderCards() {
    var cards = ST.cards(), total = G.SCENES.length, got = Object.keys(cards).length, body = '';
    Object.keys(CATS).forEach(function (c) {
      var cat = CATS[c], list = [], have = 0;
      G.SCENES.forEach(function (sc, i) { if (sc.c === c) { var k = 's' + i; if (cards[k]) have++; list.push({ id: k, t: sc.t, card: cards[k] }); } });
      body += '<div class="rv-date">' + cat.icon + ' ' + esc(cat.name) + ' <span style="font-weight:700">' + have + '/' + list.length + '</span></div><div class="cards">' +
        list.map(function (x) {
          return x.card ? '<div class="sc-card got"><span class="ci">' + cat.icon + '</span><b>' + esc(x.t) + '</b><span class="cs">' + starsHtml(x.card.stars | 0) + '</span></div>'
            : '<div class="sc-card"><span class="ci">?</span><b>???</b></div>';
        }).join('') + '</div>';
    });
    app.innerHTML = topBar('상황 카드', 'home') +
      '<div class="card" style="text-align:center"><div style="font-size:30px;font-weight:900">' + got + '<small style="font-size:16px;color:#6B6F76"> / ' + total + '</small></div>' +
      '<div class="mini" style="margin-top:4px">하루 대화 세 마디를 모두 통과하면 그 상황 카드가 모여요<br>놓친 상황은 한 바퀴(' + total + '일) 뒤 다시 와요 · 복습으로 다 통과해도 모여요</div></div>' + body;
  }

  /* ---------- 출석 도장 ---------- */
  function maybeStamp(newCard) {
    if (passedCount() < 3) return;
    var k = todayKey();
    if (!C.canStamp(S.today, k)) {   // 자정을 넘김 → 어제 것은 소급 없음
      toast('자정이 지나서 어제 도장은 찍을 수 없어요. 오늘 상황으로 바꿀게요!');
      setTimeout(checkDay, 1200);
      return;
    }
    var before = ST.stamps();
    if (before.indexOf(k) >= 0) return;
    var prevBest = C.streakGuard(before, k).best, prevWeek = C.weekBoard(before, k).count;
    ST.saveStamps(C.addStamp(before, k, k));
    S.justStamped = k;
    // (v0.2) 세 마디 모두 한 번에 통과 → 금색 도장 · 「원어민!」 (하루 한 번: buggi9_gold 에 그날이 없을 때만)
    var gi = C.goldInfo(todayItems()), gold = gi.gold && ST.addGold(k);
    if (gold && G.debug) G.debug.goldShown = (G.debug.goldShown | 0) + 1;
    var wb = C.weekBoard(ST.stamps(), k), weekBadge = wb.badge && prevWeek < 5;
    var inf = info(), newBadge = C.badges(inf).filter(function (b) { return b.got && prevBest < b.days; })[0];
    setTimeout(function () { showStampModal(inf, newBadge, newCard, gold ? gi : null, weekBadge ? wb : null); }, 900);
  }
  function showStampModal(inf, badge, card, gold, weekB) {
    var m = document.createElement('div');
    m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', '오늘 출석 완료');
    m.innerHTML = '<div class="card' + (gold ? ' goldcard' : '') + '"><div style="font-weight:900;font-size:20px">' + (gold ? (gold.self ? '🙋 세 마디 모두 한 번에!' : '🏅 원어민! 세 마디 모두 한 번에!') : '오늘 대화 세 마디 모두 통과!') + '</div>' +
      '<div class="bigstamp' + (gold ? ' gold' : '') + '">' + (gold ? (gold.self ? '한 번에' : '원어민!') : '출석') + '<small>' + esc(fmtDate(S.today)) + '</small></div>' +
      (gold && gold.self ? '<div class="mini" style="margin:-4px 0 8px">스스로 체크로 한 번에 · 금색 도장</div>' : '') +
      '<div style="font-size:18px;font-weight:900;margin-bottom:4px">🔥 ' + inf.current + '일 연속</div>' +
      (weekB ? '<div class="note" style="text-align:center"><b>🗓️ 이번 주 ' + weekB.count + '칸! 주간 배지</b></div>' : '') +
      '<div style="color:#6B6F76;font-size:14px;margin-bottom:12px">최장 ' + inf.best + '일 · 총 ' + inf.total + '일</div>' +
      (card ? '<div class="sc-card got newcard"><span class="ci">' + catOf(card.c).icon + '</span><b>' + esc(card.t) + '</b><span class="cs">새 상황 카드 · ' + cardCount() + '/' + G.SCENES.length + '</span></div>' : '') +
      (badge ? '<div class="note" style="text-align:center;font-size:15px"><span style="font-size:28px">' + badge.icon + '</span><br><b>새 배지 「' + esc(badge.name) + '」!</b> ' + badge.days + '일 연속 출석</div>' : '') +
      shareHtml() +
      '<div class="row"><button class="mid" data-m="home">처음으로</button><button class="mid on" data-m="cal">출석부 보기</button></div></div>';
    document.body.appendChild(m);
    G.sfx.stamp();
    if (gold) { setTimeout(G.sfx.gold, 500); G.fx.burst(160, null, null, true, PAL.gold); } else G.fx.burst(120, null, null, true);
    m.addEventListener('click', function (e) {
      var sb = e.target.closest('[data-act="share"]'); if (sb) { copyShare(); return; }
      var b = e.target.closest('[data-m]'); if (!b) return;
      G.sfx.tap();
      m.remove();
      if (b.getAttribute('data-m') === 'cal') { var p = C.parseKey(S.today); S.calY = p.y; S.calM = p.m; go('cal'); } else go('home');
    });
  }

  /* ---------- 출석부 ---------- */
  function renderCal() {
    var tk = todayKey(), p = C.parseKey(tk);
    if (!S.calY) { S.calY = p.y; S.calM = p.m; }
    var stamps = ST.stamps(), set = {}, goldSet = {}, gset = {}; stamps.forEach(function (k) { set[k] = 1; });
    ST.gold().forEach(function (k) { goldSet[k] = 1; });
    var inf = info(), grid = C.monthGrid(S.calY, S.calM), wb = C.weekBoard(stamps, tk);
    inf.guarded.forEach(function (k) { gset[k] = 1; });
    var isNow = S.calY === p.y && S.calM === p.m, monthCount = grid.filter(function (k) { return k && set[k]; }).length;
    var cells = WD.map(function (w, i) { return '<div class="wd' + (i === 0 ? ' sun' : i === 6 ? ' sat' : '') + '">' + w + '</div>'; }).join('') +
      grid.map(function (k) {
        if (!k) return '<div></div>';
        var d = +k.slice(8), cls = 'day' + (k === tk ? ' today' : '') + (k > tk ? ' future' : '') + (set[k] ? ' stamped' : '') + (gset[k] ? ' guarded' : '');
        return '<div class="' + cls + '" aria-label="' + d + '일' + (set[k] ? (goldSet[k] ? ' 금색 출석' : ' 출석') : gset[k] ? ' 버기가 지켜줌' : '') + '">' + d +
          (set[k] ? '<span class="stp' + (goldSet[k] ? ' gold' : '') + (S.justStamped === k ? ' new' : '') + '"><i>' + d + '</i>' + (goldSet[k] ? '금' : '출석') + '</span>' : gset[k] ? '<span class="gd" aria-hidden="true">🛡️</span>' : '') + '</div>';
      }).join('');
    S.justStamped = '';
    var bd = C.badges(inf).map(function (b) {
      return '<div class="badge' + (b.got ? '' : ' no') + '"><span class="bi">' + b.icon + '</span><b>' + b.days + '일 연속</b><span>' + (b.got ? '받았어요!' : '최장 ' + inf.best + '/' + b.days) + '</span></div>';
    }).join('');
    app.innerHTML = topBar('출석부', 'home') +
      '<div class="card"><div class="stats">' +
      '<div class="stat"><b>🔥' + inf.current + '</b><span>연속 출석' + (inf.current && !inf.todayDone ? '(오늘 전)' : '') + '</span></div>' +
      '<div class="stat"><b>' + inf.best + '</b><span>최장 기록</span></div>' +
      '<div class="stat"><b>' + inf.total + '</b><span>총 출석일</span></div></div></div>' +
      '<div class="card"><h3>이번 주 도장판 <small class="wsub">월~일 · 5칸이면 주간 배지</small></h3>' + weekStrip(wb, false) +
      '<div class="mini" style="margin-top:8px">🛡️ 버기가 지켜줌: 한 주에 한 번, 하루 빠져도 🔥연속이 이어져요 (자동)' +
      (wb.guardUsed ? '<br><b style="color:#3C4047">이번 주 지켜줌 사용 · ' + esc(fmtDate(wb.guardUsed, true)) + '</b>' : wb.pending ? '<br><b style="color:#3C4047">어제 빠졌어요 — 오늘 하면 🛡️ 지켜줌으로 연속이 이어져요</b>' : '<br>이번 주 지켜줌 남음 1') +
      ' · 받은 주간 배지 ' + C.weekBadges(stamps) + '개</div>' + shareHtml() + '</div>' +
      '<div class="card"><div class="cal-h"><button class="icon" data-act="pm" aria-label="이전 달">‹</button><b>' + S.calY + '년 ' + S.calM + '월</b>' +
      '<button class="icon" data-act="nm" aria-label="다음 달"' + (isNow ? ' disabled' : '') + '>›</button></div>' +
      '<div class="cal">' + cells + '</div>' +
      '<div class="mini" style="margin-top:10px">이번 달 출석 ' + monthCount + '일 · 지난날은 소급 출석이 안 돼요</div></div>' +
      '<div class="card"><h3>배지</h3><div class="badges">' + bd + '</div></div>' +
      (inf.todayDone ? '' : '<button class="big" data-act="start">오늘 출석하러 가기 →</button>');
  }

  /* ---------- 복습 ---------- */
  function renderReview() {
    var h = ST.history(), keys = Object.keys(h).filter(function (k) { return C.parseKey(k); }).sort().reverse(), tk = S.today;
    var stamps = ST.stamps(), body = '';
    function row(k, i, it) {
      var s = it && C.byId(it.id); if (!s || (!it.tries && !it.passed)) return '';
      var sc = it.passed ? (it.self && !it.best ? '<span class="sc p">✓ 스스로</span>' : '<span class="sc p">' + (it.best || '✓') + (it.best ? '%' : '') + '</span>')
        : it.tries ? '<span class="sc f">' + (it.best | 0) + '%</span>' : '<span class="sc">—</span>';
      if (it.fixed) sc = '<span class="sc p">복습 ✓</span>';
      return '<button class="rv" data-act="rv" data-d="' + k + '" data-i="' + i + '"><span class="chip ' + s.level + '">' + LVK[s.level] + '</span>' +
        '<span class="t"><b lang="en">' + esc(s.en) + '</b><span>' + esc(s.ko) + '</span></span>' + sc + '</button>';
    }
    function dayHead(k, r) {
      var first = r.filter(Boolean)[0], s = first && C.byId(first.id), sc = s && C.sceneById(s.scene);
      return '<div class="rv-date">' + esc(fmtDate(k, true)) + (k === tk ? ' · 오늘' : '') + (stamps.indexOf(k) >= 0 ? ' · 출석 ✓' : '') +
        (sc ? '<br><span style="font-weight:700">' + catOf(sc.c).icon + ' ' + esc(sc.t) + '</span>' : '') + '</div>';
    }
    keys.forEach(function (k) {
      var r = h[k] || [];
      var rows = r.map(function (it, i) {
        if (S.rvTab === 'wrong' && !(it && !it.fixed && (it.wrong || (k < tk && !it.passed)))) return '';
        return row(k, i, it);
      }).join('');
      if (rows) body += dayHead(k, r) + rows;
    });
    if (!body) body = S.rvTab === 'date' ? '<div class="empty">아직 기록이 없어요.<br>오늘의 대화부터 시작해요!</div>'
      : '<div class="empty">틀렸던 문장이 없어요! 👏<br>80% 미만이었던 문장과 못 끝낸 지난 문장이 여기에 모여요.</div>';
    app.innerHTML = topBar('복습', 'home') +
      '<div class="tabs"><button class="' + (S.rvTab === 'date' ? 'on' : '') + '" data-act="tab" data-t="date">날짜별</button>' +
      '<button class="' + (S.rvTab === 'wrong' ? 'on' : '') + '" data-act="tab" data-t="wrong">틀렸던 문장</button></div>' +
      '<div class="mini" style="margin:0 0 4px">복습은 출석과 상관없이 마음껏 연습해요</div>' + body;
  }

  /* ---------- (v0.2) 주간 도장판 · 공유 ---------- */
  function weekStrip(wb, mini) {
    var ic = { stamp: '●', guard: '🛡️', miss: '·', today: '○', future: '' };
    var cells = wb.days.map(function (x) {
      return '<div class="wk ' + x.state + '" aria-label="' + WD[x.dow] + '요일 ' + ({ stamp: '출석', guard: '버기가 지켜줌', miss: '빠짐', today: '오늘', future: '' })[x.state] + '"><b>' + WD[x.dow] + '</b><span>' + ic[x.state] + '</span></div>';
    }).join('');
    return '<div class="week' + (mini ? ' mini' : '') + '"><div class="wks">' + cells + '</div>' +
      '<div class="wkc">' + (wb.badge ? '🗓️ 주간 배지!' : '이번 주 ' + wb.count + '/7') + (wb.guardUsed ? ' · 🛡️' : '') + '</div></div>';
  }
  function curShare() {
    var items = todayItems(), inf = info(), gold = ST.gold().indexOf(S.today) >= 0;
    return C.shareText(inf.current, items, S.scene.t, gold);
  }
  function shareHtml() {
    var t = curShare();
    return '<div class="share"><div class="stx" aria-label="공유 글">' + esc(t) + '</div><button class="mid" data-act="share">📋 자랑 복사</button></div>';
  }
  function copyShare() {
    var t = curShare(); S.shareText = t;
    if (G.debug) G.debug.lastShare = t;
    function fallback() {
      try { var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); toast(ok ? '복사했어요! 친구에게 붙여 넣어 자랑해요' : '글을 길게 눌러 복사해 주세요'); }
      catch (e) { toast('글을 길게 눌러 복사해 주세요'); }
    }
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { toast('복사했어요! 친구에게 붙여 넣어 자랑해요'); }, fallback); return; } } catch (e) { /* 아래 */ }
    fallback();
  }

  function render() {
    if (S.screen === 'practice') renderPractice();
    else if (S.screen === 'cal') renderCal();
    else if (S.screen === 'review') renderReview();
    else if (S.screen === 'cards') renderCards();
    else renderHome();
  }

  /* ---------- 입력 ---------- */
  function openToday(i) {
    S.mode = 'today'; S.rv = null;
    var items = todayItems();
    S.idx = i != null ? i : Math.max(0, items.findIndex(function (it) { return !it.passed; }));
    if (S.idx < 0 || S.idx > 2) S.idx = 0;
    stopAll(); S.screen = 'practice'; S.result = null; S.msg = '';
    enterLine();
  }
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    var act = b.getAttribute('data-act');
    G.sfx.unlock();
    if (act !== 'word' && act !== 'listen' && act !== 'mic' && act !== 'partner' && act !== 'dmic' && act !== 'dlisten') G.sfx.tap();
    if (checkDay() && act !== 'gameland' && act !== 'mute') return;
    switch (act) {
      case 'gameland':
        b.classList.add('press'); stopAll();
        setTimeout(function () { location.href = '../../index.html'; }, 120);
        break;
      case 'mute': G.sfx.toggle(); render(); break;
      case 'start': openToday(passedCount() >= 3 ? 0 : null); break;
      case 'home': go('home'); break;
      case 'cal': S.calY = 0; go('cal'); break;
      case 'cards': go('cards'); break;
      case 'review': go('review'); break;
      case 'back': go('review'); break;
      case 'step': stopAll(); S.idx = +b.getAttribute('data-i'); S.result = null; S.msg = ''; enterLine(); break;
      case 'next': stopAll(); S.idx = Math.min(2, S.idx + 1); S.result = null; S.msg = ''; enterLine(); break;
      case 'nextopen': openToday(null); break;
      case 'partner': playPartner(); break;
      case 'listen': listen(+b.getAttribute('data-rate')); break;
      case 'word': tapWord(+b.getAttribute('data-i')); break;
      case 'dlisten': if (S.drill) { if (S.drill.st === 'listen') { S.recToken++; G.rec.abort(); S.drill.st = ''; render(); } sayWord(S.drill.i); } break;
      case 'dmic': drillMic(); break;
      case 'dclose': if (S.drill && S.drill.st === 'listen') { S.recToken++; G.rec.abort(); } S.drill = null; G.tts.stop(); hiWord(-1); render(); break;
      case 'share': copyShare(); break;
      case 'mic': startMic(); break;
      case 'self': selfCheck(); break;
      case 'useself': stopAll(); S.selfChosen = true; S.msg = ''; S.msgKind = ''; render(); break;
      case 'usemic': S.selfChosen = false; if (S.micBlocked) { S.micBlocked = false; ST.setMicBlocked(false); } render(); break;
      case 'pm': S.calM--; if (S.calM < 1) { S.calM = 12; S.calY--; } render(); break;
      case 'nm': S.calM++; if (S.calM > 12) { S.calM = 1; S.calY++; } render(); break;
      case 'tab': S.rvTab = b.getAttribute('data-t'); render(); break;
      case 'rv':
        var d = b.getAttribute('data-d'), i = +b.getAttribute('data-i');
        if (d === S.today) { openToday(i); break; }
        var it = (ST.history()[d] || [])[i]; if (!it) break;
        S.mode = 'review'; S.rv = { date: d, i: i, id: it.id };
        stopAll(); S.screen = 'practice'; S.result = null; S.msg = '';
        enterLine();
        break;
    }
  });
  /* (v0.2) 키: e.code (한글 입력 상태에서도 같은 자리 키) · 꾹 누름(e.repeat) 무시 · Ctrl/Meta/Alt 조합은 브라우저 몫 */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('.modal')) return;
    var k = e.code || '';
    if (!k) { var kk = String(e.key || '').toLowerCase(); k = kk === ' ' ? 'Space' : kk.length === 1 ? 'Key' + kk.toUpperCase() : e.key; }
    var onBtn = e.target && e.target.tagName === 'BUTTON';
    if (e.repeat) { if (k === 'Space' && !onBtn && S.screen === 'practice') e.preventDefault(); return; }
    if (k === 'KeyM') { G.sfx.toggle(); render(); return; }
    if (S.screen !== 'practice') return;
    if (k === 'KeyL') listen(0.95);
    else if (k === 'KeyS') listen(0.6);
    else if (k === 'KeyB') playPartner();
    else if ((k === 'Space' && !onBtn) || k === 'KeyR') { e.preventDefault(); var mb = $('[data-act="mic"]') || $('[data-act="self"]'); if (mb && !mb.disabled) mb.click(); }
    else if ((k === 'Enter' || k === 'NumpadEnter') && !onBtn) { var nb = $('[data-act="next"]') || $('[data-act="nextopen"]'); if (nb) nb.click(); }
    else if (k === 'Escape') { if (S.drill) { var dc = $('[data-act="dclose"]'); if (dc) { dc.click(); return; } } var bb = $('.back'); if (bb) bb.click(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (S.listening || G.rec.listening()) { stopAll(); render(); } G.tts.stop(); }
    else checkDay();
  });
  setInterval(checkDay, 20000);

  /* ---------- 시작 ---------- */
  // (v0.2.1) 표하슬핑 반응 그림 4장: 첫 화면에서 바로 받지 않고, 첫 채점 직전(마이크 켤 때)이나 브라우저가 한가할 때 읽음
  var facesLoaded = false;
  function loadFaces() {
    if (facesLoaded) return; facesLoaded = true;
    ['02-huh', '03-cheer', '04-good', '05-congrats'].forEach(function (f) { try { var im = new Image(); im.src = 'assets/' + f + '.png'; } catch (e) { /* 무시 */ } });
    if (G.debug) G.debug.facesAt = performance.now();
  }
  G.loadFaces = loadFaces;
  try { if (window.requestIdleCallback) requestIdleCallback(loadFaces, { timeout: 8000 }); else setTimeout(loadFaces, 4000); } catch (e) { setTimeout(loadFaces, 4000); }
  ensureToday();
  render();
  if (location.hash === '#daily') openToday(null);

  var h = location.hostname;
  if (location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1') {
    G.debug = {
      S: S,
      /** 가짜 지금 시각 (Date) — 흐르는 시계 */
      setNow: function (d) { nowOverride = d ? new Date(d.getTime()) : null; if (nowOverride) nowOverride.set = Date.now(); return checkDay(); },
      today: function () { return S.today; },
      scene: function () { return S.scene; },
      set: function () { return S.set; },
      history: function () { return ST.history(); },
      stamps: function () { return ST.stamps(); },
      cards: function () { return ST.cards(); },
      info: info,
      gold: function () { return ST.gold(); },
      share: curShare,
      render: render
    };
  }
})();

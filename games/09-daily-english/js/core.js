/* 9번 버기 매일 영어: DOM 없는 순수 규칙 (node 단위 테스트 tools/unit-test.js 가 그대로 씀).
 *  - 날짜: (v0.1.x) 한국 시간(KST, UTC+9) 날짜 'YYYY-MM-DD' — 다른 게임과 같음(기기 시간대 무관), 일 번호 = UTC 자정 기준 일수
 *  - 오늘의 상황: 순환표 ROT(발표일 2027-01-01 기준 고정). 한 칸 = {from, n}: from 날부터 앞 장면 n 개로 만든 순서표에서 (그날부터 센 일 번호 mod n) 번째.
 *    첫 칸(from 없음) = v0.1 그대로(장면 126개 · 일 번호 mod 126) → 장면을 끝에 붙여도 오늘·지난 장면 안 바뀜. 새 장면을 쓰려면 새 칸 {from: 미래 날짜, n: 새 개수} 를 붙인다
 *  - 채점: 단어 단위 정렬(LCS) · 대소문자·문장부호 무시 · 축약형·숫자·동음어 정규화
 *  - 출석: 도장 날짜 목록 → 연속·최장·총·배지, 오늘만 찍힘(소급 없음) */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var G = root.G = root.G || {};

  /* ---------- 날짜 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var KST = 9 * 3600000;
  /** Date → 한국 시간 날짜 키 (기기 시간대 무관) */
  function dateKey(d) { var k = new Date(d.getTime() + KST); return k.getUTCFullYear() + '-' + pad(k.getUTCMonth() + 1) + '-' + pad(k.getUTCDate()); }
  function parseKey(k) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k || '');
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  }
  function dayNum(k) { var p = parseKey(k); return p ? Math.round(Date.UTC(p.y, p.m - 1, p.d) / 86400000) : NaN; }
  function keyFromNum(n) { var d = new Date(n * 86400000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addDays(k, n) { return keyFromNum(dayNum(k) + n); }

  /* ---------- 오늘의 3문장 ---------- */
  function rng(seed) {   // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* 장면 순서표: 분류마다 고정 시드로 섞고, 분류를 돌아가며 한 장면씩 → 이웃한 날은 늘 다른 상황. 일 번호 mod 장면 수 = 오늘 장면 */
  var LEVELS = ['easy', 'normal', 'hard'], orderCache = null;
  function order(scenes) {
    if (orderCache && orderCache.src === scenes) return orderCache.list;
    var cats = [], by = {}, i;
    for (i = 0; i < scenes.length; i++) { var c = scenes[i].c; if (!by[c]) { by[c] = []; cats.push(c); } by[c].push(i); }
    var r = rng(90909);
    cats.forEach(function (c) { var a = by[c]; for (var j = a.length - 1; j > 0; j--) { var k = Math.floor(r() * (j + 1)), t = a[j]; a[j] = a[k]; a[k] = t; } });
    var list = [], left = true, round = 0;
    while (left) {
      left = false;
      for (i = 0; i < cats.length; i++) { var q = by[cats[i]]; if (round < q.length) { list.push(q[round]); left = true; } }
      round++;
    }
    orderCache = { src: scenes, list: list };
    return list;
  }
  /** 단어 수(축약형 풀어서)로 단계: 4 이하 쉬움 · 6 이하 보통 · 그 위 어려움 */
  function levelOf(en) { var n = tokens(en).length; return n <= 4 ? 'easy' : n <= 6 ? 'normal' : 'hard'; }
  function sceneInfo(idx, scenes) {
    scenes = scenes || G.SCENES;
    var sc = scenes[idx]; if (!sc) return null;
    return {
      id: 's' + idx, c: sc.c, t: sc.t, d: sc.d,
      lines: sc.l.map(function (l, j) { return { id: 's' + idx + '-' + j, scene: 's' + idx, partner: l[0], partnerKo: l[1], en: l[2], ko: l[3], tip: l[4], level: levelOf(l[2]) }; })
    };
  }
  /** (v0.1.x) 장면 순환표: 발표일 기준 고정. 장면을 더 넣을 땐 아래에 { from: 'YYYY-MM-DD'(미래), n: 새 장면 수 } 를 붙인다 (지난 칸은 고치지 않음) */
  var ROT = [{ from: null, n: 126 }];
  var subCache = {};
  function orderN(scenes, n) {   // 앞 장면 n 개만으로 만든 순서표 (같은 배열·같은 n 이면 기억)
    if (n >= scenes.length) return order(scenes);
    var k = n, c = subCache[k];
    if (c && c.src === scenes) return c.list;
    var list = order(scenes.slice(0, n)); orderCache = null;
    subCache[k] = { src: scenes, list: list };
    return list;
  }
  function rotFor(key, rots) { rots = rots || ROT; var r = rots[0]; for (var i = 1; i < rots.length; i++) if (rots[i].from && key >= rots[i].from) r = rots[i]; return r; }
  /** 날짜 키 → 오늘의 장면 {id, c, t, d, lines: 3줄} */
  function dailyScene(key, scenes, rots) {
    scenes = scenes || G.SCENES;
    var r = rotFor(key, rots), n = Math.min(r.n, scenes.length), o = orderN(scenes, n), dn = dayNum(key) - (r.from ? dayNum(r.from) : 0);
    return sceneInfo(o[((dn % n) + n) % n], scenes);
  }
  function dailyPick(key, scenes) { return dailyScene(key, scenes).lines; }
  function byId(id, scenes) {
    var m = /^s(\d+)-(\d)$/.exec(id || ''); if (!m) return null;
    var sc = sceneInfo(+m[1], scenes);
    return sc ? sc.lines[+m[2]] || null : null;
  }
  function sceneById(id, scenes) { var m = /^s(\d+)$/.exec(id || ''); return m ? sceneInfo(+m[1], scenes) : null; }

  /* ---------- 채점 ---------- */
  var CONTR = {
    "i'm": 'i am', "you're": 'you are', "we're": 'we are', "they're": 'they are',
    "it's": 'it is', "that's": 'that is', "what's": 'what is', "there's": 'there is', "here's": 'here is',
    "he's": 'he is', "she's": 'she is', "who's": 'who is', "where's": 'where is', "how's": 'how is',
    "let's": 'let us', "can't": 'can not', "cannot": 'can not', "won't": 'will not', "don't": 'do not',
    "doesn't": 'does not', "didn't": 'did not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not',
    "weren't": 'were not', "haven't": 'have not', "hasn't": 'has not', "hadn't": 'had not',
    "couldn't": 'could not', "wouldn't": 'would not', "shouldn't": 'should not', "mustn't": 'must not',
    "ain't": 'is not', "gonna": 'going to', "wanna": 'want to', "gotta": 'got to', "ok": 'okay',
    "o'clock": 'oclock', "y'all": 'you all', "ma'am": 'madam'
  };
  var SUFFIX = [["n't", ' not'], ["'re", ' are'], ["'ve", ' have'], ["'ll", ' will'], ["'d", ' would'], ["'m", ' am']];
  // 인식기는 소리로만 쓰니 동음어는 같은 단어로 본다 (양쪽 모두 같은 규칙)
  var HOMO = { too: 'to', two: 'to', four: 'for', fore: 'for', know: 'no', here: 'hear', buy: 'by', bye: 'by',
    sea: 'see', eight: 'ate', one: 'won', write: 'right', their: 'there', whether: 'weather', hour: 'our',
    wood: 'would', knew: 'new', weak: 'week', meat: 'meet', mail: 'male', sun: 'son', tea: 'tee',
    flower: 'flour', pear: 'pair', piece: 'peace', steal: 'steel', wait: 'weight', whole: 'hole', made: 'maid' };
  var ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
    'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  var ORD = { first: 'one', second: 'two', third: 'three', fifth: 'five', eighth: 'eight', ninth: 'nine', twelfth: 'twelve' };
  function numWords(n) {
    if (n < 20) return ONES[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
    if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numWords(n % 100) : '');
    if (n < 1000000) return numWords(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + numWords(n % 1000) : '');
    return String(n);
  }
  /** 문장 → 비교용 단어 배열 (표시용 원문 단어와 연결하려고 src 번호도 같이) */
  function tokens(text) {
    var raw = String(text || '').toLowerCase().replace(/[\u2018\u2019\u02bc`´]/g, "'").split(/\s+/), out = [];
    for (var i = 0; i < raw.length; i++) {
      var w = raw[i];
      // 시각 7:30 → seven thirty, 금액·퍼센트 기호는 떼기
      w = w.replace(/(\d+):(\d+)/g, '$1 $2').replace(/[$%]/g, ' ');
      w = w.replace(/[^a-z0-9' \-]/g, ' ').replace(/-/g, ' ');
      var parts = w.split(' ');
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j].replace(/^'+|'+$/g, '');
        if (!p) continue;
        var exp = normWord(p).split(' ');
        for (var k = 0; k < exp.length; k++) if (exp[k]) out.push({ w: HOMO[exp[k]] || exp[k], src: i });
      }
    }
    return out;
  }
  function normWord(p) {
    var m;
    if (/^\d+$/.test(p)) return numWords(parseInt(p, 10));
    if ((m = /^(\d+)(st|nd|rd|th)$/.exec(p))) return numWords(parseInt(m[1], 10));
    if (ORD[p]) return ORD[p];
    if (CONTR[p]) return CONTR[p];
    for (var s = 0; s < SUFFIX.length; s++) {
      var suf = SUFFIX[s][0];
      if (p.length > suf.length && p.slice(-suf.length) === suf) return normWord(p.slice(0, -suf.length)) + SUFFIX[s][1];
    }
    if (/'s$/.test(p)) return normWord(p.slice(0, -2)) + ' is';   // Buggi's → buggi is (양쪽 같은 규칙)
    return p.replace(/'/g, '');
  }
  /** 원문 vs 인식 문장 → {score 0~100, words:[{text, ok}], extra, pass, stars} */
  function grade(ref, said) {
    var disp = String(ref).split(/\s+/).filter(Boolean);
    var R = tokens(ref), H = tokens(said), n = R.length, m = H.length, i, j;
    var L = [];
    for (i = 0; i <= n; i++) { L.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--)
      L[i][j] = R[i].w === H[j].w ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var hit = new Array(n).fill(false);
    i = 0; j = 0;
    while (i < n && j < m) {
      if (R[i].w === H[j].w) { hit[i] = true; i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) i++;
      else j++;
    }
    var matched = L[0][0], extra = Math.max(0, m - n);   // 바꿔 말한 단어는 한 번만 깎고, 원문보다 길게 말한 만큼만 덧붙임으로 봄
    // 표시 단어 하나가 비교 단어 여럿(I'm → i am)이면 모두 맞아야 초록
    var okSrc = disp.map(function () { return true; }), has = disp.map(function () { return false; });
    for (i = 0; i < n; i++) { has[R[i].src] = true; if (!hit[i]) okSrc[R[i].src] = false; }
    var words = disp.map(function (t, k) { return { text: t, ok: has[k] ? okSrc[k] : true }; });
    var score = n ? Math.round(100 * matched / (n + 0.5 * Math.max(0, extra))) : 0;
    if (!H.length) score = 0;
    return { score: score, words: words, extra: extra, pass: score >= 80, stars: starsFor(score) };
  }
  function starsFor(score) { return score >= 100 ? 3 : score >= 90 ? 2 : score >= 80 ? 1 : 0; }
  /** 인식 후보 여럿 중 가장 높은 점수 */
  function gradeBest(ref, alts) {
    var best = null;
    for (var i = 0; i < alts.length; i++) {
      var g = grade(ref, alts[i]); g.said = alts[i];
      if (!best || g.score > best.score) best = g;
    }
    return best || grade(ref, '');
  }
  /** (v0.2.2) 중간 글(멈춤·network 오류·최종 없이 끝남)을 정식 채점할까? g = 채점, prev = 같은 문장에서 바로 앞까지 이어진 중간 글 수.
   * 통과선(80) 이상이거나 중간 글이 2번째로 이어지면 정식 채점 — 최종 결과가 안 오는 환경에서도 영원히 못 넘어가는 일이 없게 */
  function partialCounts(g, prev) { return !!g && (g.pass || g.score >= 100 || (prev | 0) >= 1); }

  /* ---------- 출석 ---------- */
  function uniqSorted(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (k) { if (parseKey(k) && !seen[k]) { seen[k] = 1; out.push(k); } });
    return out.sort();
  }
  /** 도장 목록 + 오늘 → {current, best, total, todayDone, alive} — 오늘 안 했어도 어제까지 이어졌으면 current 유지(alive) */
  function streakInfo(stamps, today) {
    var s = uniqSorted(stamps), set = {}, best = 0, run = 0, prev = NaN;
    s.forEach(function (k) {
      set[k] = 1;
      var d = dayNum(k);
      run = d === prev + 1 ? run + 1 : 1; prev = d;
      if (run > best) best = run;
    });
    var todayDone = !!set[today], cur = 0, d0 = todayDone ? today : addDays(today, -1);
    while (set[d0]) { cur++; d0 = addDays(d0, -1); }
    return { current: cur, best: best, total: s.length, todayDone: todayDone, alive: cur > 0 };
  }
  var BADGES = [{ days: 7, name: '일주일 도장', icon: '🥉' }, { days: 30, name: '한 달 도장', icon: '🥈' }, { days: 100, name: '백일 도장', icon: '🥇' }];
  function badges(info) { return BADGES.map(function (b) { return { days: b.days, name: b.name, icon: b.icon, got: info.best >= b.days }; }); }
  /** 진행(progress.date 의 3문장)을 다 통과했을 때 도장을 찍어도 되는가: 그 날짜 == 지금 로컬 날짜 (지난날 소급 없음) */
  function canStamp(progressDate, nowKey) { return !!progressDate && progressDate === nowKey; }
  function addStamp(stamps, key, nowKey) {
    var s = uniqSorted(stamps);
    if (!canStamp(key, nowKey) || s.indexOf(key) >= 0) return s;
    s.push(key); return s.sort();
  }
  /** 달력 칸: 그 달 1일 요일만큼 빈칸(null) + 날짜 키 */
  function monthGrid(y, m) {
    var first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate(), out = [], i;
    for (i = 0; i < first; i++) out.push(null);
    for (i = 1; i <= days; i++) out.push(y + '-' + pad(m) + '-' + pad(i));
    return out;
  }

  /* ---------- (v0.2) 표하슬핑 반응 · 이어 말하기 콤보 ---------- */
  /** 채점 결과 → 표하슬핑 그림 (표정은 그림 그대로): 100% 축하 · 통과(스스로 체크 포함) 굿 · 50% 이상 힘내 · 50% 미만 엥 */
  var FACES = { congrats: '05-congrats', good: '04-good', cheer: '03-cheer', huh: '02-huh' };
  function reactionFor(res) {
    res = res || {};
    var k = res.self ? 'good' : (res.score | 0) >= 100 ? 'congrats' : res.pass ? 'good' : (res.score | 0) >= 50 ? 'cheer' : 'huh';
    return { key: k, img: 'assets/' + FACES[k] + '.png' };
  }
  /** 한 번에(첫 시도) 통과한 줄인가: it.first (v0.2 에서 덧붙인 칸) */
  function firstTry(it) { return !!(it && it.passed && it.first); }
  /** 오늘 줄 items 에서 idx 줄까지 이어진 한 번에 통과 수 (idx 줄이 한 번에 통과가 아니면 0) */
  function comboAt(items, idx) {
    var n = 0;
    for (var i = idx; i >= 0; i--) { if (firstTry(items[i])) n++; else break; }
    return n;
  }
  /** 콤보 배수 표시: 2 이상일 때 ×2 · ×3 (없으면 0) */
  function comboMult(combo) { return combo >= 2 ? Math.min(3, combo) : 0; }
  /** 세 줄 모두 한 번에 통과 = 금색 도장 · self = 스스로 체크가 섞였는지 (별도 표시) */
  function goldInfo(items) {
    var all = items && items.length === 3 && items.every(firstTry);
    return { gold: !!all, self: !!(all && items.some(function (x) { return x.self; })) };
  }
  /** 상단 띠: 오늘 통과한 줄 수 (실패해도 줄지 않음) */
  function bandFill(items) { return (items || []).filter(function (x) { return x && x.passed; }).length; }

  /* ---------- (v0.2) 주간 도장 (월~일, KST 날짜 키) · 주 1회 「버기가 지켜줌」 ---------- */
  /** 요일 0 = 일 … 6 = 토 (1970-01-01 = 목요일) */
  function weekday(k) { return ((dayNum(k) + 4) % 7 + 7) % 7; }
  /** 월요일 시작 주 번호 */
  function weekNo(k) { return Math.floor((dayNum(k) + 3) / 7); }
  /** 그 주 월~일 7칸 날짜 키 */
  function weekKeys(k) { var mon = addDays(k, -((weekday(k) + 6) % 7)), out = []; for (var i = 0; i < 7; i++) out.push(addDays(mon, i)); return out; }
  /** 도장 + 오늘 → 지켜줌 반영 연속. 하루만 빠진 날(앞날 도장 · 다음 날 도장)을 그 주 1번 자동으로 지켜 줌.
   *  (v0.2.1) 지켜줌은 「확정된」 빈 날에만: 어제 빠지고 오늘 아직이면 어제는 pending (지켜줌을 쓰지 않음, 연속은 살아 있음 — 오늘 하면 그때 지켜줌 사용).
   *  지켜준 날은 연속 일수에 더하지 않음(끊기지만 않음). {current, best, total, todayDone, alive, guarded: [날짜], guardWeek: {주번호: 날짜}, pending: 날짜|''} */
  function streakGuard(stamps, today) {
    var s = uniqSorted(stamps).filter(function (k) { return k <= today; }), set = {}, guarded = [], used = {}, pending = '';
    s.forEach(function (k) { set[k] = 1; });
    var run = 0, best = 0;
    if (s.length) {
      for (var d = dayNum(s[0]), end = dayNum(today); d <= end; d++) {
        var k = keyFromNum(d);
        if (set[k]) { run++; if (run > best) best = run; }
        else if (k === today) { /* 오늘은 아직 */ }
        else {
          var prev = keyFromNum(d - 1), next = keyFromNum(d + 1), w = weekNo(k);
          if (run > 0 && set[prev] && !used[w] && set[next]) { used[w] = k; guarded.push(k); }
          else if (run > 0 && set[prev] && !used[w] && next === today) pending = k;   // 오늘 하면 지켜짐 (아직 안 씀)
          else run = 0;
        }
      }
    }
    var todayDone = !!set[today];
    return { current: run, best: best, total: s.length, todayDone: todayDone, alive: run > 0, guarded: guarded, guardWeek: used, pending: pending };
  }
  /** 이번 주 도장판: 7칸 {key, dow, state: stamp|guard|miss|today|future} · count · badge(5칸 이상) · guardUsed(이번 주 지켜줌 날짜 또는 '') */
  function weekBoard(stamps, today) {
    var g = streakGuard(stamps, today), set = {}, gs = {};
    uniqSorted(stamps).forEach(function (k) { set[k] = 1; });
    g.guarded.forEach(function (k) { gs[k] = 1; });
    var days = weekKeys(today).map(function (k) {
      var st = set[k] ? 'stamp' : gs[k] ? 'guard' : k === today ? 'today' : k > today ? 'future' : 'miss';
      return { key: k, dow: weekday(k), state: st };
    });
    var count = days.filter(function (x) { return x.state === 'stamp'; }).length;
    return { days: days, count: count, badge: count >= 5, guardUsed: g.guardWeek[weekNo(today)] || '', pending: g.pending };
  }
  /** 주간 배지(5칸 이상인 주) 수 — 지난주까지 + 이번 주 */
  function weekBadges(stamps) {
    var by = {}, n = 0;
    uniqSorted(stamps).forEach(function (k) { var w = weekNo(k); by[w] = (by[w] || 0) + 1; });
    Object.keys(by).forEach(function (w) { if (by[w] >= 5) n++; });
    return n;
  }

  /* ---------- (v0.2) 이모지 공유 한 줄 (문장 원문 없음) ---------- */
  var SHARE_URL = 'https://jetbench.github.io/bwebgame/games/09-daily-english/';
  /** 줄 하나 → 칸: 🟩 한 번에 통과 · 🟨 다시 해서 통과 · ⬜ 아직 */
  function shareCells(items) { return [0, 1, 2].map(function (i) { var it = items && items[i]; return !it || !it.passed ? '⬜' : it.first ? '🟩' : '🟨'; }).join(''); }
  function shareText(streak, items, sceneTitle, gold) {
    return '버기 매일 영어 🔥' + (streak | 0) + '일 ' + shareCells(items) + (gold ? ' 🏅' : '') + ' — ' + String(sceneTitle || '') + '\n' + SHARE_URL;
  }

  G.core = {
    reactionFor: reactionFor, firstTry: firstTry, comboAt: comboAt, comboMult: comboMult, goldInfo: goldInfo, bandFill: bandFill,
    weekday: weekday, weekNo: weekNo, weekKeys: weekKeys, streakGuard: streakGuard, weekBoard: weekBoard, weekBadges: weekBadges,
    shareCells: shareCells, shareText: shareText, SHARE_URL: SHARE_URL,
    LEVELS: LEVELS, ROT: ROT, rotFor: rotFor, dateKey: dateKey, parseKey: parseKey, dayNum: dayNum, addDays: addDays,
    dailyPick: dailyPick, dailyScene: dailyScene, sceneInfo: sceneInfo, sceneById: sceneById, order: order, levelOf: levelOf, byId: byId, tokens: tokens, grade: grade, gradeBest: gradeBest, partialCounts: partialCounts, starsFor: starsFor, numWords: numWords,
    streakInfo: streakInfo, badges: badges, canStamp: canStamp, addStamp: addStamp, monthGrid: monthGrid
  };
})();

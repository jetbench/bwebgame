/* 메인: 화면 단계, 입력, 1/60 고정 스텝 루프, 이벤트 → 소리·손맛, 저장(진행·도감·최고 점수·오늘의 비행).
 * 주소 옵션: ?stage=N (바로 시작, 깬 스테이지+1 까지만) ?seed=N
 *   개발 주소만: ?daily=YYYY-MM-DD (그 날짜의 오늘의 비행) ?share=dl (공유: 다운로드·길게 눌러 저장 길로 강제)
 * 개발용 (localhost·127.0.0.1·file:// 에서만, 운영 주소에서는 무시): ?bot=1|2|3 (봇이 조종) ?debug=1 (치트 키: C 클리어, B 보스로, U 모두 열기) */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, SW = C.W, SH = C.H, DT = C.dt;
  var R = G.render, UI = R.UI, S = G.storage;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  /* 주소 쿼리: 잘못된 % 인코딩·숫자 아님이어도 멈추지 않는다 */
  var params = {};
  try {
    String(location.search || '').replace(/[?&]([^=&]+)=([^&]*)/g, function (m, k, v) {
      var val;
      try { val = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { val = ''; }
      try { k = decodeURIComponent(k); } catch (e2) { /* 그대로 */ }
      params[k] = val;
    });
  } catch (e) { params = {}; }
  function intParam(v) { var n = parseInt(v, 10); return isFinite(n) ? n : null; }
  /* 개발 주소인가 (운영 https/Pages 에서는 debug·bot 무시) */
  var DEV = (function () {
    try {
      var pr = location.protocol, h = location.hostname;
      return pr === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
    } catch (e) { return false; }
  })();

  var game = {
    screen: 'title', paused: false, world: null,
    cleared: S.getCleared(), cards: S.getCards(), best: S.getBest(),
    ribbon: null, bannerT: 0, result: null, overT: 0, nextT: 0, complete: null, over: null,
    showDot: false, bot: DEV && params.bot ? new G.Bot(Math.max(1, Math.min(3, intParam(params.bot) || 2)), 99) : null,
    debug: DEV && params.debug === '1', dev: DEV, fps: 60, frames: 0, fpsT: 0, minFps: 99, lastStageStart: 0,
    mode: 'normal', daily: null, milestone: null
  };
  G.game = game;
  game.dailyInfo = function () { return dailyInfo(); };
  G.fx.setShake(S.getShake());

  function seed() { var s = intParam(params.seed); return s != null ? (s >>> 0) : ((Date.now() ^ (Math.random() * 1e9)) >>> 0); }
  /** 시작할 수 있는 가장 높은 스테이지: 깬 스테이지 + 1 */
  function maxStage() { return Math.min(C.stageCount, game.cleared + 1); }

  /** 오늘 날짜 (KST). 개발 주소에서는 ?daily=YYYY-MM-DD 로 바꿔 볼 수 있다 */
  function dailyDate() { var q = DEV && params.daily; return q && /^\d{4}-\d\d-\d\d$/.test(q) ? q : G.daily.today(); }
  /** 타이틀에 보일 오늘 기록 (날짜가 바뀌면 새 기록) */
  function dailyInfo() { var d = dailyDate(); if (!game.daily || game.daily.date !== d) game.daily = S.getDaily(d); return game.daily; }

  function startStage(no, carry, daily) {
    G.fx.reset();
    if (daily) {
      var rec = S.getDaily(dailyDate());           // 다른 탭에서 바뀐 것도 반영
      rec.tries++; S.setDaily(rec); game.daily = rec;
      game.world = new G.World(G.daily.seedFor(rec.date));
      game.world.startDaily(null);
      game.mode = 'daily';
    } else {
      game.world = new G.World(seed());
      game.world.startStage(no, carry || null);
      game.mode = 'normal';
    }
    game.world.holdResult = true;   // 결과 화면은 탭해야 넘어간다
    game.screen = 'play'; game.paused = false; game.ribbon = null; game.bannerT = 2.4; game.result = null; game.overT = 0; game.over = null; game.complete = null; game.milestone = null;
    G.share.reset();
    game.lastStageStart = performance.now();
    G.input.releaseAll();
    if (game.bot) game.bot = new G.Bot(game.bot.tier, 99);
  }
  /** 게임오버 → 같은 스테이지 처음부터, 그 스테이지 기본 장비 (점수는 스테이지 시작 때로) */
  function retry() {
    var w = game.world;
    if (w.daily) { startStage(0, null, true); return; }   // 오늘의 비행은 같은 맵 처음부터 (시도 +1)
    startStage(w.no, { score: w.startScore, steals: w.startSteals });
  }
  function startDaily() { startStage(0, null, true); }
  function toTitle() { game.screen = 'title'; game.world = null; game.paused = false; G.fx.reset(); }
  function goHome() { location.href = '../../index.html'; }
  /** fin = 판이 끝났을 때 (게임오버·결과). 오늘의 비행은 끝난 판만 기록·완료(done)로 센다 (v0.2.1: 시작만 해도 허브가 「했음 0점」이던 것 고침) */
  function saveBest(fin) {
    var w = game.world, sc = w ? w.player.score : 0;
    if (w && w.daily) {   // 오늘의 비행 점수는 오늘 기록에만 (일반 최고 점수와 따로)
      if (!fin || w.dailyDone) return;   // 중간에 나가기·일시정지는 기록 안 함
      w.dailyDone = true;
      var rec = S.getDaily(game.daily ? game.daily.date : dailyDate());
      if (sc > rec.best) rec.best = sc;
      rec.done++; S.setDaily(rec);
      game.daily = rec;
      return;
    }
    if (sc > game.best) { game.best = sc; S.setBest(sc); }
  }
  function toggleShake() { var on = G.fx.shakeOn ? 0 : 1; G.fx.setShake(on); S.setShake(on); }

  /* ───────── 이벤트 → 손맛·소리 ───────── */
  var CNAME = { red: '빨강 확산!', blue: '파랑 관통 레이저!', green: '초록 유도!' };
  function handleEvents(w) {
    var fx = G.fx, au = G.audio, P = C.palette;
    for (var i = 0; i < w.events.length; i++) {
      var e = w.events[i];
      switch (e.type) {
        case 'hit': au.tok(); if (Math.random() < 0.3) fx.sparks(e.x, e.y, '#fff', 2); break;
        case 'hitBoss': au.tok(); if (Math.random() < 0.25) fx.sparks(e.x, e.y, P.gold, 2); break;
        case 'kill': au.pop(); fx.whiteFlash(e.x, e.y, (e.b || 12) + 2, 2); fx.gears(e.x, e.y, 4, P.metal, 140); break;
        case 'partBreak':   // 부품 강탈: 히트스톱 → 「강탈!」 도장 쾅 → 부품이 버기에게 날아옴 (world 가 날림)
          au.crack(); au.stamp(); fx.stop(C.steal.hitStop); fx.shake(1.5);
          fx.gears(e.x, e.y, 12, P.gold, 220); fx.ring(e.x, e.y, 6, 60, 0.4, '#fff', 4);
          fx.stamp(e.x, e.y - 8, C.steal.stampLife);
          fx.popup(e.x, e.y + 34, e.a + ' 파괴!', P.gold, 13); break;
        case 'pickSub': au.attach(); fx.popup(e.x, e.y - 30, G.World.SUB_NAMES[e.a] + ' 장착!', P.gold, 15); fx.ring(e.x, e.y, 8, 46, 0.35, P.gold, 4); fx.sparks(e.x, e.y, P.gold, 8); break;
        case 'pickWeapon': au.item(1); fx.popup(e.x, e.y - 24, CNAME[e.a], '#fff', 15); fx.ring(e.x, e.y, 6, 36, 0.3, '#fff', 3); break;
        case 'levelUp': au.item(e.a); fx.popup(e.x, e.y - 24, e.a >= 3 && e.a === 3 ? 'Lv3 윙맨 합류!' : 'Lv' + e.a + '!', '#fff', 16); fx.ring(e.x, e.y, 6, 40, 0.3, P.gold, 3); break;
        case 'maxBonus': au.item(2); fx.popup(e.x, e.y - 24, '최대! +5000', P.gold, 14); break;
        case 'bossIntro': au.drum(); game.ribbon = { name: e.a, role: e.b, t: 0 }; break;
        case 'bossLeave': fx.popup(e.x, e.y + 40, '도망갔다!', '#fff', 16); break;
        case 'phase': au.phase(); fx.popup(SW / 2, 180, e.a + '단계!', P.magenta, 22); fx.ring(e.x, e.y, 20, 140, 0.5, '#fff', 4); break;
        case 'bossDown':
          au.boom(true); fx.stop(0.12); fx.slow(0.35, 0.4); fx.shake(2);
          fx.gears(e.x, e.y, 30, P.gold, 300); fx.puffs(e.x, e.y, 14, '#fff'); fx.ring(e.x, e.y, 10, 180, 0.6, '#fff', 6);
          fx.popup(e.x, e.y, e.a === 'mid' ? '중간보스 격파!' : '보스 격파!', P.magenta, 22, 1.4); break;
        case 'cancel': if (Math.random() < 0.4) fx.spawn('spark', e.x, e.y, 0, -40, 2.5, 0.3, '#FFF6A0'); break;
        case 'warn': au.warn(); break;
        case 'hurt': au.hurt(); fx.hurt = 0.4; fx.ring(e.x, e.y, 6, 70, 0.35, '#FF5A7A', 4); fx.popup(e.x, e.y - 30, '아야!', '#FF5A7A', 16); break;
        case 'bomb': au.bomb(); fx.flash('#FFFFFF', 0.25); fx.ring(e.x, e.y, 10, 420, 0.6, '#9FFFD8', 8); fx.ring(e.x, e.y, 10, 300, 0.5, '#fff', 5); fx.gears(e.x, e.y, 10, P.gold, 260); break;
        case 'salmon': au.salmon(); fx.popup(SW / 2, SH * 0.45, '연어 돌진! 폭탄 +1', '#FFC8D8', 18, 1.2); break;
        case 'zap': au.zap(); break;
        case 'puff': fx.puffs(e.x, e.y, 3, '#F0ECFA'); break;
        case 'over': au.over(); saveBest(true); break;
        case 'result': onResult(w); break;
        case 'stageDone': onStageDone(w); break;
      }
    }
  }

  /** 실패 화면 정보 한 줄 (보상 아님): 도달한 보스 남은 HP %, 이 스테이지 카드 실루엣 */
  function onOver(w) {
    var lb = w.lastBoss;
    game.over = { boss: lb ? lb.name : null, role: lb ? lb.role : null, hpPct: lb ? Math.max(1, Math.ceil(lb.hp / lb.max * 100)) : 0, next: nextCard() };
  }
  /** 다음에 얻을 카드 (아직 없는 가장 앞 번호, 없으면 -1): 결과·실패 화면 정보 한 줄 (보상 아님) */
  function nextCard() { for (var i = 0; i < game.cards.length; i++) if (!game.cards[i]) return i; return -1; }
  /** 공유 카드에 넣을 값 (맵·적 배치는 넣지 않음) */
  function shareInfo() {
    var w = game.world;
    return { daily: !!w.daily, date: w.daily && game.daily ? game.daily.date : G.daily.today(), stage: w.no, clear: game.screen === 'play',
      score: w.player.score, steals: w.player.steals, dex: game.cards.filter(Boolean).length };
  }
  /* 도감 카드는 첫 클리어 때만. 결과 → (12장째면) 카드 뒤집기 끝 → 0.6초 → 완성 화면(탭해서 닫기) → 엔딩 */
  var FLIP_START = 0.5, FLIP_LEN = 1.2, COMPLETE_DELAY = 0.6;
  function onResult(w) {
    G.audio.win();
    G.fx.clearStamps();          // 강탈 도장은 결과 화면 전에 끝 (연출 겹침 없음)
    game.cards = S.getCards();   // 다른 탭에서 바뀐 것도 반영
    var idx = w.no - 1, newCard = -1, milestoneNow = 0, completeNow = false;
    if (!w.daily) {              // 오늘의 비행은 도감·진행에 손대지 않는다
      if (!game.cards[idx]) { game.cards[idx] = true; S.setCards(game.cards); newCard = idx; setTimeout(function () { G.audio.flip(); }, FLIP_START * 1000); }
      if (w.no > game.cleared) { game.cleared = w.no; S.setCleared(w.no); }
      var got = game.cards.filter(Boolean).length;
      completeNow = newCard >= 0 && got === C.stageCount && !S.getFlag('complete');
      // 4장·8장째: 12장 완성과 겹치지 않는다 (장 수가 다름). 한 번 본 단계는 다시 안 띄움
      if (newCard >= 0 && C.milestones.indexOf(got) >= 0 && S.getMilestone() < got) milestoneNow = got;
    }
    game.result = { hits: w.player.hits, newCard: newCard, card: idx, heartFull: !!w.heartFull, completeNow: completeNow, milestoneNow: milestoneNow, next: nextCard(), daily: !!w.daily };
    G.fx.confetti(SW / 2, SH * 0.3, 40);
    saveBest(true);
  }
  /** 결과 화면을 넘길 수 있는 시각 (카드 뒤집기가 끝난 뒤) */
  function resultReadyT() { return game.result && game.result.newCard >= 0 ? FLIP_START + FLIP_LEN : 0.8; }
  var MILESTONE_MIN = 1.4;
  function updateResult(w, real) {
    var r = game.result; if (!r || w.state !== 'result') return;
    var showAt = FLIP_START + FLIP_LEN + COMPLETE_DELAY;   // 카드 뒤집기가 다 끝난 뒤
    if (r.completeNow && !game.complete && w.stateT >= showAt) {
      S.setFlag('complete', true);
      game.complete = { t: 0 };
      G.fx.confetti(SW / 2, 200, 60); G.audio.win();
    }
    if (r.milestoneNow && !game.milestone && w.stateT >= showAt) {
      S.setMilestone(r.milestoneNow);
      game.milestone = { t: 0, n: r.milestoneNow, next: r.next };
      G.fx.confetti(SW / 2, 160, 36); G.audio.milestone();
    }
    if (game.complete) game.complete.t += real;
    if (game.milestone) {
      game.milestone.t += real;
      if (game.bot && game.milestone.t >= 2) { game.milestone = null; r.milestoneNow = 0; }
    }
    if (game.bot && !r.completeNow && !r.milestoneNow && w.stateT >= 3) w.continueResult();
  }
  /** 결과 화면 탭 */
  function tapResult(w, p) {
    var r = game.result; if (!r) return;
    if (game.milestone) {
      if (game.milestone.t < MILESTONE_MIN) return;
      game.milestone = null; r.milestoneNow = 0;    // 닫으면 결과 화면으로 (한 번 더 탭하면 계속)
      return;
    }
    if (r.milestoneNow) return;                      // 중간 연출이 곧 뜬다
    if (p && !r.completeNow && !game.complete && w.stateT >= resultReadyT() && R.inRect(p, UI.rShare)) { G.share.open(shareInfo(), params.share === 'dl' && DEV); return; }
    if (game.complete) {
      if (game.complete.t < COMPLETE_MIN) return;   // 12장이 다 튀어나온 뒤에 닫힘
      game.complete = null; r.completeNow = false;
      w.state = 'done'; onStageDone(w);              // 완성 화면 → 바로 엔딩
      return;
    }
    if (r.completeNow) return;                       // 완성 화면이 곧 뜬다
    if (w.stateT >= resultReadyT()) w.continueResult();
  }
  var COMPLETE_MIN = 12 * 0.15 + 0.9;
  function onStageDone(w) {
    saveBest(true);
    if (w.daily) { toTitle(); return; }               // 오늘의 비행은 한 판: 타이틀로
    if (w.no >= C.stageCount) { game.screen = 'ending'; return; }
    game.screen = 'next'; game.nextT = 3;
  }
  function goNext() { var w = game.world; startStage(w.no + 1, w.carry()); }

  /* ───────── 입력 ───────── */
  function onDown(p, secondary) {
    G.audio.unlock();
    var fx = G.fx;
    switch (game.screen) {
      case 'title':
        if (R.inRect(p, UI.tStart)) { G.audio.click(); startStage(maxStage()); }
        else if (R.inRect(p, UI.tDaily)) { G.audio.click(); startDaily(); }
        else if (R.inRect(p, UI.tSelect)) { G.audio.click(); game.screen = 'select'; }
        else if (R.inRect(p, UI.tDex)) { G.audio.click(); game.screen = 'dex'; }
        else if (R.inRect(p, UI.tSound)) { G.audio.toggleMute(); G.audio.click(); }
        else if (R.inRect(p, UI.tShake)) { toggleShake(); G.audio.click(); if (fx.shakeOn) fx.shake(2); }
        else if (R.inRect(p, UI.tHome)) G.home.press(goHome);
        return;
      case 'select':
        if (R.inRect(p, UI.back)) { game.screen = 'title'; return; }
        for (var i = 0; i < 12; i++) if (R.inRect(p, R.selRect(i)) && i <= game.cleared) { G.audio.click(); startStage(i + 1); return; }
        return;
      case 'dex':
        if (R.inRect(p, UI.back)) game.screen = 'title';
        return;
      case 'over':
        if (game.overT < 0.25) return;
        if (R.inRect(p, UI.oTitle)) { toTitle(); return; }
        if (R.inRect(p, UI.oHome)) { G.home.press(goHome); return; }   // 점수는 격추 때 이미 저장됨 (saveBest)
        if (R.inRect(p, UI.oShare)) { G.share.open(shareInfo(), params.share === 'dl' && DEV); return; }
        retry(); return;   // 어디를 눌러도 바로 다시 (1탭)
      case 'next':
        if (R.inRect(p, UI.nSelect)) { game.screen = 'select'; game.world = null; return; }
        if (R.inRect(p, UI.nNext)) goNext();
        return;
      case 'ending':
        if (R.inRect(p, UI.eDex)) { game.screen = 'dex'; game.world = null; }
        else if (R.inRect(p, UI.eTitle)) toTitle();
        return;
      case 'play':
        if (game.world && game.world.state === 'result' && !game.paused) { tapResult(game.world, p); return; }
        if (game.paused) {
          if (R.inRect(p, UI.pResume)) game.paused = false;
          else if (R.inRect(p, UI.pRestart)) { game.paused = false; retry(); }
          else if (R.inRect(p, UI.pSound)) G.audio.toggleMute();
          else if (R.inRect(p, UI.pShake)) toggleShake();
          else if (R.inRect(p, UI.pTitle)) { saveBest(); toTitle(); }
          else if (R.inRect(p, UI.pHome)) G.home.press(function () { saveBest(); goHome(); });
          return;
        }
        if (R.inRect(p, UI.pause)) { game.paused = true; return; }
        if (R.inRect(p, { x: UI.bomb.x - 6, y: UI.bomb.y - 6, w: UI.bomb.w + 12, h: UI.bomb.h + 12 })) { game.wantBomb = true; return; }
        return;
    }
  }

  function gatherInput(first) {
    var inp = { dx: 0, dy: 0, bomb: false };
    if (game.bot && game.world.state === 'play') return game.bot.decide(game.world);
    if (first) {
      var d = G.input.takeDrag();
      inp.dx = d.dx / R.view.s * C.player.dragK; inp.dy = d.dy / R.view.s * C.player.dragK;
    }
    var k = G.input.keys, sp = C.player.speed * DT;
    if (k.left) inp.dx -= sp; if (k.right) inp.dx += sp; if (k.up) inp.dy -= sp; if (k.down) inp.dy += sp;
    if (game.wantBomb) { inp.bomb = true; game.wantBomb = false; }
    return inp;
  }

  function processQueue() {
    var q = G.input.drain();
    if (G.share.isOpen()) { if (q.some(function (e) { return e.type === 'pause'; })) G.share.close(); return; }   // 공유 창이 열려 있으면 게임 입력 막음
    for (var i = 0; i < q.length; i++) {
      var e = q[i];
      if (e.type === 'down' || e.type === 'down2') {
        var p = R.toLogical(e.x, e.y);
        // 드래그 시작이 버튼 위가 아니면 그냥 이동 (주 포인터)
        onDown(p, e.type === 'down2');
      } else if (e.type === 'bomb') {
        if (game.screen === 'play' && !game.paused) game.wantBomb = true;
        else if (game.screen === 'over' && game.overT > 0.25) retry();
      } else if (e.type === 'pause') {
        if (game.screen === 'play') game.paused = !game.paused;
        else if (game.screen === 'select' || game.screen === 'dex') game.screen = 'title';
      } else if (e.type === 'enter') {
        if (game.screen === 'title') startStage(maxStage());
        else if (game.screen === 'play' && !game.paused && game.world && game.world.state === 'result') tapResult(game.world);
        else if (game.screen === 'over') retry();
        else if (game.screen === 'next') goNext();
        else if (game.screen === 'play' && game.paused) game.paused = false;
      } else if (e.type.indexOf('k:') === 0 && game.debug) debugKey(e.type.slice(2));
    }
  }

  /* ───────── 디버그 (치트) ───────── */
  var debug = {
    /** 지금 스테이지를 바로 클리어 (보스 격파 처리) */
    clearStage: function () {
      var w = game.world; if (!w || w.state !== 'play') return false;
      if (!w.boss || w.boss.role !== 'final') { w.seg = 'w2'; w.segT = w.stage.bossAt; w.timeline(0); }
      var b = w.boss; b.enterT = 0; b.inv = 0; w.killBoss(); return true;
    },
    toBoss: function (role) {
      var w = game.world; if (!w) return;
      if (role === 'mid') { w.seg = 'w1'; w.segT = w.stage.midAt - 0.01; }
      else { if (w.boss) w.boss = null; w.seg = 'w2'; w.segT = w.stage.bossAt - 0.01; }
    },
    /** 보스 부위 하나를 바로 부숨 (강탈 연출 확인) */
    breakPart: function () {
      var w = game.world, b = w && w.boss; if (!b || b.dead) return false;
      b.enterT = 0; b.inv = 0;
      w.events.length = 0;
      for (var i = 0; i < b.parts.length; i++) if (b.parts[i].alive) { w.damagePart(b.parts[i], 1e6); handleEvents(w); return true; }
      return false;
    },
    /** 카드 n 장 상태로 (도감 중간 연출 확인): 앞에서부터 n-1 장 + 이번 스테이지 */
    setCards: function (n) { var a = []; for (var i = 0; i < 12; i++) a.push(i < n); game.cards = a; S.setCards(a); },
    startDaily: startDaily,
    shareInfo: function () { return game.world ? shareInfo() : null; },
    unlockAll: function () { game.cleared = 12; S.setCleared(12); },
    resetSave: function () { game.cleared = 0; game.cards = S.getCards().map(function () { return false; }); S.setCleared(0); S.setCards(game.cards); S.setFlag('complete', false); S.setMilestone(0); },
    startStage: startStage,
    retry: retry,
    goNext: goNext,
    stress: function () { // 최대 부하: 적 탄 150, 적 40, 파티클 200
      var w = game.world; if (!w) return;
      for (var i = 0; i < 160; i++) w.eshot(20 + (i * 37) % 320, 40 + (i * 53) % 300, Math.PI / 2 + (i % 7 - 3) * 0.1, 20, i % 2, i % 3 === 0 ? 1 : 0, 'stress');
      for (var j = 0; j < 40; j++) { var e = w.spawnEnemy({ e: ['beetle', 'umbrella', 'kite', 'spinner', 'carrier'][j % 5], x: 0.1 + (j % 8) * 0.11 }, 0); if (e) { e.y = 30 + Math.floor(j / 8) * 50; e.hp = 9999; } }
      for (var k = 0; k < 200; k++) G.fx.spawn('gear', 180, 300, Math.cos(k) * 100, Math.sin(k) * 100, 4, 5, '#FFD23F');
    }
  };
  if (DEV) G.debug = debug;   // 운영 주소에서는 콘솔에도 안 내놓는다
  function debugKey(k) {
    if (k === 'c' || k === 'C') debug.clearStage();
    else if (k === 'n' || k === 'N') debug.breakPart();
    else if (k === 'b' || k === 'B') debug.toBoss('final');
    else if (k === 'm' || k === 'M') debug.toBoss('mid');
    else if (k === 'u' || k === 'U') debug.unlockAll();
  }

  /* ───────── 루프 ───────── */
  var acc = 0, last = 0, t = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    var real = last ? Math.min(0.1, (now - last) / 1000) : DT;
    last = now;
    t += real;
    // fps
    game.frames++; game.fpsT += real;
    if (game.fpsT >= 0.5) { game.fps = game.frames / game.fpsT; game.frames = 0; game.fpsT = 0; }
    processQueue();
    var fx = G.fx;
    fx.updateReal(real);
    var w = game.world;
    if (game.screen === 'play' && w && !game.paused) {
      if (game.ribbon) { game.ribbon.t += real; if (game.ribbon.t > 2.5) game.ribbon = null; }
      if (game.bannerT > 0) game.bannerT -= real;
      if (fx.hitStop > 0) { fx.hitStop -= real; G.input.takeDrag(); acc = 0; }
      else {
        acc += real * fx.timeScale();
        var n = 0, first = true;
        while (acc >= DT && n < 5) {
          w.step(DT, gatherInput(first));
          first = false;
          handleEvents(w);
          fx.update(DT);
          acc -= DT; n++;
          if (w.state === 'over') { game.screen = 'over'; game.overT = 0; onOver(w); break; }
          if (game.screen !== 'play') break;
        }
        if (n >= 5) acc = 0;
      }
      if (game.screen === 'play') updateResult(w, real);
      // 판정 점: 드래그 중·키보드 이동 중·적탄이 60px 안
      var p = w.player, k = G.input.keys, near = false, a = w.eb.a;
      for (var i = 0; i < a.length && !near; i++) if (a[i].on && Math.abs(a[i].x - p.x) < 60 && Math.abs(a[i].y - p.y) < 60) near = true;
      game.showDot = G.input.isHolding() || k.left || k.right || k.up || k.down || near || !!game.bot;
    } else if (game.screen === 'over') { game.overT += real; fx.update(real); }
    else if (game.screen === 'next') {
      game.nextT -= real; fx.update(real);
      if (game.nextT <= 0) goNext();
    } else fx.update(real);
    R.frame(ctx, game, t);
    fx.afterFrame();
  }

  function resize() { R.fit(canvas); }
  window.addEventListener('resize', resize);
  /* 탭 숨김·창 blur → 자동 일시정지 (규약 4). 결과 화면은 시간 흐름이 없어 그대로 */
  function autoPause() {
    G.input.releaseAll();
    if (game.screen === 'play' && !game.paused && !(game.world && game.world.state === 'result')) { game.paused = true; saveBest(); }
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) autoPause(); });
  window.addEventListener('blur', autoPause);

  G.share.init(canvas);
  G.sprites.init();
  R.loadPyo();
  G.input.init(canvas);
  resize();
  /* ?stage=N: 깬 스테이지+1 까지만 (넘으면 허용 최대로). 숫자가 아니면 무시 */
  var qs = intParam(params.stage);
  if (qs != null) startStage(Math.max(1, Math.min(maxStage(), qs)));
  /* #daily: 허브 「오늘의 버기」 띠에서 바로 오늘의 비행 (타이틀 버튼과 같은 길, 잠금 없음). 새로고침 반복을 막으려 해시는 지움 */
  else if (/^#daily$/.test(location.hash || '')) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 무시 */ }
    startDaily();
  }
  requestAnimationFrame(loop);
})();

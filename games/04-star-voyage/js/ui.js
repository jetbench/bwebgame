/* 화면 흐름 (DOM 유리 패널). 규칙은 모두 SV.Sim, 그림은 main.js 가 SV.scene 을 보고 그린다. */
(function () {
  'use strict';
  var SV = window.SV, Sim = SV.Sim, ST = SV.store;
  var $ui = document.getElementById('ui'), $hud = document.getElementById('hud'), $toast = document.getElementById('toast');
  var S = null;            // 현재 판 상태
  var lastRes = null;      // HUD 깜빡임·자원 떠오름용 (null = 방금 불러옴 → 떠오름·컷인 없음)
  var lastCap = null;
  var $rfl = document.getElementById('rfl'), $cut = document.getElementById('cut'), $vig = document.getElementById('vig');
  SV.fxLog = [];           // (v0.3) 떠오름·컷인 기록 (시험용, 최근 60개)
  function logFx(o) { o.at = performance.now(); SV.fxLog.push(o); if (SV.fxLog.length > 60) SV.fxLog.shift(); }
  var busy = false;        // 사건·동면·스캔 중에는 도감/설정을 열지 않음 (사건 건너뛰기 방지)
  SV.scene = { kind: 'title', t0: 0 };
  // 선택 소리: 패널·HUD 의 버튼을 누를 때 (사용 가능한 버튼만)
  [$ui, $hud].forEach(function (root) { root.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (b && !b.disabled && SV.audio) SV.audio.select(); }); });
  SV.liveCanvases = [];    // DOM 속 작은 캔버스 (main 이 매 프레임 그림)

  function el(html) { $ui.innerHTML = html; SV.liveCanvases = []; bindKeys(); return $ui; }
  function q(sel) { return $ui.querySelector(sel); }
  function on(sel, fn) { var n = q(sel); if (n) n.addEventListener('click', fn); return n; }
  function fmt(n) { return (n > 0 ? '+' : '') + Math.round(n); }
  function auStr(au) { return au < 0.01 ? (au * 149.6e6 / 10000).toFixed(0) + '만 km' : au.toFixed(2) + ' AU'; }

  /** 효과 칩 HTML. d = {o2:-5,...}. mark = 지금 위험(15 이하)한 자원을 깎는 칩에 빨강 테두리 */
  function chips(d, prefix, mark) {
    var out = [];
    for (var k in d) {
      var v = d[k]; if (!v) continue;
      var name = SV.RES_NAME[k] || k;
      if (k === 'days') { out.push('<span class="chip warn' + (mark && S && v > 0 && daysHurt(v) ? ' dz' : '') + '">⏳ 항해 +' + Math.round(v) + '일</span>'); continue; }
      var good = v > 0, dz = mark && !good && S && S.res[k] !== undefined && S.res[k] <= SV.WARN.danger;
      out.push('<span class="chip ' + (good ? 'pos' : 'neg') + (dz ? ' dz' : '') + '">' + (prefix || '') + SV.icon(k, 13) + name + ' ' + fmt(v) + (dz ? ' !' : '') + '</span>');
    }
    return out.length ? '<div class="chips">' + out.join('') + '</div>' : '';
  }
  /** 항해 일수가 늘면 깎이는 위험 자원이 있나 */
  function daysHurt(days) {
    var dr = Sim.dailyRates(S, false, Sim.curAU(S));
    return Sim.KEYS.some(function (k) { return S.res[k] <= SV.WARN.danger && dr[k] < 0; });
  }
  function toast(html, ms) {
    var d = document.createElement('div'); d.innerHTML = html; $toast.appendChild(d);
    setTimeout(function () { d.style.transition = 'opacity .3s'; d.style.opacity = '0'; setTimeout(function () { d.remove(); }, 320); }, ms || 2200);
    while ($toast.children.length > 3) $toast.firstChild.remove();
  }

  /* ───────── HUD ───────── */
  function hud(show) {
    if (!show || !S) { $hud.className = ''; return; }
    $hud.className = 'on';
    var st = SV.STOPS[S.stop], where, sub;
    if (S.travel) { where = st.name + ' → ' + SV.STOPS[S.travel.to].name; sub = '항해 ' + S.day + '일째 · 태양에서 ' + Sim.curAU(S).toFixed(2) + ' AU'; }
    else { where = st.name + (S.phase === 'end' ? '' : ' 궤도'); sub = S.day + '일째 · 태양에서 ' + st.au.toFixed(2) + ' AU'; }
    var h = '<div class="hrow"><button class="glh icon" id="hHome" aria-label="게임랜드로"><img src="../../shared/home.svg" alt="" width="44" height="44"></button><div class="where">' + where + '<small>' + sub + '</small></div>' +
      '<button class="ibtn" id="hDex" aria-label="도감">📖</button><button class="ibtn" id="hLog" aria-label="항해 일지">🔭</button><button class="ibtn" id="hSet" aria-label="설정">⚙</button></div><div class="res">';
    var changed = [], fresh = !lastRes;
    SV.RES.forEach(function (r) {
      var v = S.res[r.k], lv = warnLevel(v), dv = lastRes ? Math.round(v) - Math.round(lastRes[r.k]) : 0, bump = !!dv;
      if (dv) changed.push({ k: r.k, d: dv });
      // 위험 경고음: 같은 자원은 15 이하로 처음 내려갈 때 한 번 (16 이상으로 올라가면 다시 준비)
      if (lv === 2 && !warned[r.k]) { warned[r.k] = true; if (lastRes && SV.audio) SV.audio.warn(); }
      else if (lv < 2) warned[r.k] = false;
      h += '<div class="rc' + (lv === 2 ? ' danger' : lv === 1 ? ' caution' : '') + (bump ? ' pop' : '') + '" data-rk="' + r.k + '" title="' + r.name + (lv === 2 ? ' 위험' : lv === 1 ? ' 주의' : '') + '"><i style="width:' + v + '%;background:' + r.col + '"></i><span>' + SV.icon(r.k, 14) + ' ' + r.name + '</span><b>' + Math.round(v) + (lv === 2 ? '<em class="ex">!</em>' : '') + '</b></div>';
    });
    var dc = lastCap === null || fresh ? 0 : Math.round(S.capsule) - Math.round(lastCap);
    if (dc) changed.push({ k: 'capsule', d: dc });
    h += '<div class="rc' + (dc ? ' pop' : '') + '" data-rk="capsule" title="동면 캡슐 정비도"><i style="width:' + S.capsule + '%;background:#9b8cff"></i><span>' + SV.icon('capsule', 14) + ' 캡슐</span><b>' + Math.round(S.capsule) + '</b></div></div>';
    $hud.innerHTML = h;
    if (changed.length) floats(changed);
    lastRes = JSON.parse(JSON.stringify(S.res)); lastCap = S.capsule;
    crisisCheck(fresh);
    document.getElementById('hHome').onclick = pressHub;
    document.getElementById('hLog').onclick = function () { if (busy) return toast('지금 일을 먼저 끝내요!'); journal(resume); };
    document.getElementById('hDex').onclick = function () { if (busy) return toast('지금 일을 먼저 끝내요!'); dex(true); };
    document.getElementById('hSet').onclick = function () { if (busy) return toast('지금 일을 먼저 끝내요!'); settings(); };
  }
  /** (v0.3) 자원 떠오름: 바뀐 칩 위에 아이콘 14px + 「+3」/「−2」(굵기 900 · 15px), 24px 위로 700ms ease-out · 마지막 250ms 사라짐.
   * 늘면 #6DFFB0 · 줄면 #FF7A8A · 여러 개는 120ms 간격 · 소리도 하나씩(늘면 880Hz 사인 60ms · 줄면 220Hz 삼각 90ms, 음소거 존중). 칩 scale 1→1.12→1 180ms 는 CSS .rc.pop */
  function floats(list) {
    list.slice(0, 8).forEach(function (c, i) {
      var chip = $hud.querySelector('[data-rk="' + c.k + '"]'); if (!chip) return;
      var b = chip.getBoundingClientRect(), vb = (chip.querySelector('b') || chip).getBoundingClientRect(); if (!b.width) return;
      function go() {
        var d = document.createElement('div');
        d.className = 'rf ' + (c.d > 0 ? 'up' : 'dn');
        d.innerHTML = SV.icon(c.k, 14) + '<span>' + (c.d > 0 ? '+' : '−') + Math.abs(c.d) + '</span>';
        d.style.left = Math.round(Math.min(window.innerWidth - 26, (vb.left + vb.right) / 2)) + 'px'; d.style.top = Math.round(b.top - 12) + 'px';   // 칩의 숫자 위에서 시작
        $rfl.appendChild(d);
        setTimeout(function () { d.remove(); }, 760);
        if (SV.audio) SV.audio.tick(c.d > 0);
        logFx({ kind: 'float', k: c.k, d: c.d });
      }
      if (i === 0) go(); else setTimeout(go, i * 120);
    });
  }
  /** (v0.3) 위기 컷인: 자원이 20 이하로 처음 떨어질 때(항해당 자원별 1번, S.flags.cut). 가장자리 #FF5A6E 비네트 18% + 위쪽 56px 띠
   * (240ms 밀려 들어옴 → 1.2초 머묾 → 200ms 빠짐) + 표하슬핑 놀람 72px + 110Hz 150ms 두 번. 흔들림 없음. silent = 방금 불러온 상태(표시 없이 기록만) */
  var cutQ = [], cutOn = false;
  function crisisCheck(silent) {
    if (!S || S.phase === 'over' || S.phase === 'end') return;
    var ks = Sim.crisisNew(S);
    if (!ks.length || silent) return;
    ks.sort(function (a, b) { return S.res[a] - S.res[b]; }).forEach(function (k) { cutQ.push(k); });
    if (!cutOn) nextCut();
  }
  function nextCut() {
    var k = cutQ.shift();
    if (!k || !S) { cutOn = false; return; }
    cutOn = true;
    var v = Math.max(0, Math.round(S.res[k]));
    $cut.innerHTML = '<img src="assets/pyo/01-surprised.png" alt="" width="72" height="72"><span>' + SV.icon(k, 20) + '<b>' + SV.RES_NAME[k] + ' ' + v + '% — 지금 고르세요</b></span>';
    $cut.className = 'in'; $vig.className = 'on';
    if (SV.audio) SV.audio.cut();
    logFx({ kind: 'cut', k: k, v: v });
    setTimeout(function () { $cut.className = 'in out'; $vig.className = ''; }, 240 + 1200);
    setTimeout(function () { $cut.className = ''; nextCut(); }, 240 + 1200 + 200);
  }
  function goHub() { location.href = '../../index.html'; }
  /** 회의 #14 「게임랜드」 버튼: scale 0.92 120ms 뒤 이동 (그림 shared/home.svg). 저장은 원래처럼 자동 저장 그대로 */
  function pressHub(e) { var b = e && e.currentTarget; if (b) b.classList.add('press'); setTimeout(goHub, 120); }
  SV.pressHub = pressHub;
  /** 자원 경고 단계: 0 보통 · 1 주의(30 이하) · 2 위험(15 이하) */
  function warnLevel(v) { return v <= SV.WARN.danger ? 2 : v <= SV.WARN.caution ? 1 : 0; }
  var warned = {};

  /* 키보드: 숫자 = 그 번호 버튼, Enter = 주 버튼 */
  function bindKeys() { /* 버튼마다 data-k 를 붙여 두면 main.js 가 처리 */ }
  SV.uiKey = function (key) {
    if (SV.scene.kind === 'mini' || SV.scene.kind === 'explore') return false;
    var btn = null, root = $ui.querySelector('.cfm') || $ui;   // 확인 창이 떠 있으면 그 안의 버튼만
    if (key === 'Enter') btn = root.querySelector('[data-primary]:not(:disabled)');
    else if (/^[1-9]$/.test(key)) btn = root.querySelector('[data-k="' + key + '"]:not(:disabled)');
    else if (key === 'Escape') btn = root.querySelector('[data-esc]');
    if (btn) { btn.click(); return true; }
    return false;
  };

  /* ───────── 타이틀 ───────── */
  function title() {
    busy = false;
    SV.scene = { kind: 'title', t0: now() };
    hud(false);
    var save = ST.getSave(), best = ST.getBest(), dexN = Object.keys(ST.getDex()).length;
    var si = SV.Save.info(ST.raw), sm = save ? si.save : null, pvOnly = !save && si.prev ? si.prev : null;
    var contSub = save ? SV.STOPS[save.stop].name + ' 궤도 · ' + save.day + '일째' + (sm && (sm.live || sm.died) ? ' · 다시하기 1번 씀 (' + Math.max(0, sm.left - 1) + '번 남음)' : '') : '';
    el('<div class="title"><div class="logo">버기 별길 항해<small>BUGGI STAR VOYAGE</small></div></div>' +
      '<div class="menu">' +
      (save ? '<button class="btn pri" id="bCont" data-primary data-k="1"><span class="ic">▶</span><span class="bd">이어하기<small>' + contSub + '</small></span></button>' : '') +
      // 이어하기 저장이 지워지고 이전 궤도 저장만 남았을 때 (v0.2.1)
      (pvOnly ? '<button class="btn pri" id="bPrevT" data-primary data-k="1"><span class="ic">↩</span><span class="bd">이전 궤도(' + SV.STOPS[pvOnly.stop].name + ')에서 다시<small>' + pvOnly.day + '일째 상태 · 사건은 새로 섞여요 · 다시하기 ' + Math.max(0, pvOnly.left - (pvOnly.live || pvOnly.died ? 1 : 0)) + '번 남음</small></span></button>' : '') +
      '<button class="btn ' + (save || pvOnly ? '' : 'pri') + '" id="bNew" ' + (save || pvOnly ? 'data-k="2"' : 'data-primary data-k="1"') + '><span class="ic">🚀</span><span class="bd">새 항해 시작<small>지구 → 태양권 끝 (약 120 AU)' + (best ? ' · 최고 기록 ' + SV.STOPS[best].name : '') + '</small></span></button>' +
      '<div class="grid3" style="margin-top:6px"><button class="btn" id="bDex"><span class="ic">📖</span><span class="bd">도감 ' + dexN + '/12</span></button><button class="btn" id="bLog"><span class="ic">🔭</span><span class="bd">일지 ' + Object.keys(ST.getStickers()).length + '/6</span></button><button class="btn" id="bSet"><span class="ic">⚙</span><span class="bd">설정</span></button></div>' +
      '</div><button class="glh tl" id="bHub" data-esc aria-label="게임랜드로"><img src="../../shared/home.svg" alt="" width="40" height="40">게임랜드</button>');
    on('#bCont', function () { loadSlot('save'); toast('🛰️ ' + SV.STOPS[S.stop].name + ' 궤도에서 다시 출발해요'); });
    on('#bPrevT', function () { loadSlot('prev'); toast('↩ ' + SV.STOPS[S.stop].name + ' 궤도에서 다시 출발해요'); });
    on('#bNew', function () { if (!save && !pvOnly) return newGame(); askBox('저장된 항해가 지워져요.<br>새로 시작할까요?', '새로 시작', '그만두기', newGame); });
    on('#bDex', function () { dex(false); });
    on('#bLog', function () { journal(title); });
    on('#bSet', settings);
    on('#bHub', pressHub);
  }
  function now() { return performance.now() / 1000; }
  /** 게임 안 확인 창 (window.confirm 대신): 지금 화면 위에 얹는다. 숫자 1 = 예, 2/Esc = 아니오 */
  function askBox(msg, yes, no, onYes, onNo) {
    var w = document.createElement('div');
    w.className = 'modalwrap cfm';
    w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true');
    w.innerHTML = '<div class="modal glass" style="max-width:340px;text-align:center"><h2>⚠ 확인</h2><p>' + msg + '</p>' +
      '<div class="grid2"><button class="btn" data-k="2" data-esc id="cNo" style="justify-content:center"><span class="bd" style="flex:none">' + no + '</span></button>' +
      '<button class="btn pri" data-k="1" data-primary id="cYes" style="justify-content:center"><span class="bd" style="flex:none">' + yes + '</span></button></div></div>';
    $ui.appendChild(w);
    function close() { w.remove(); }
    w.querySelector('#cYes').addEventListener('click', function () { close(); if (onYes) onYes(); });
    w.querySelector('#cNo').addEventListener('click', function () { close(); if (onNo) onNo(); });
    w.addEventListener('click', function (e) { if (e.target === w) { close(); if (onNo) onNo(); } });
    setTimeout(function () { var b = w.querySelector('#cNo'); if (b) b.focus(); }, 0);
  }

  /** 저장 칸 불러오기 (rng 다시 섞기·다시하기 횟수는 SV.Save 가 처리) */
  function loadSlot(slot) {
    var s = SV.Save.load(ST.raw, slot, (Math.random() * 4294967295) >>> 0);
    if (!s) return title();
    S = s; SV.S = S; lastRes = null; lastCap = null; warned = {};
    orbit();
  }
  function newGame() {
    S = Sim.newGame((Math.random() * 4294967295) >>> 0); SV.S = S; lastRes = null; lastCap = null; warned = {};
    SV.Save.clear(ST.raw);
    ST.addDex('earth', 1);
    launch();
  }
  /** (v0.3) 첫 30초: 시작하자마자 3-2-1 발사(0.42초씩) → 지구 출발 → 그다음에 글 패널 */
  function launch() {
    busy = true;
    SV.scene = { kind: 'launch', t0: now() };
    hud(true);
    el('<div class="cd" id="cd" aria-live="polite"><b>3</b></div>');
    if (SV.audio) SV.audio.count(false);
    var n = 3;
    SV.every(0.42, function () {
      n--;
      var c = q('#cd');
      if (n > 0) { if (c) c.innerHTML = '<b>' + n + '</b>'; if (SV.audio) SV.audio.count(false); return; }
      if (n === 0) { if (c) c.innerHTML = '<b class="go">발사!</b>'; if (SV.audio) SV.audio.count(true); Sim.depart(S); SV.scene = { kind: 'travel', t0: now(), boost: now() }; return; }
      intro(); return true;
    });
  }
  function intro() {
    busy = false;
    hud(true);
    modal('<h2>🚀 혼자 떠나는 별길 항해</h2>' +
      '<p>버기는 작은 우주선을 타고 태양계 끝, <b>태양권 끝(헬리오포즈)</b>까지 날아가요.</p>' +
      '<p class="sub">· 산소·물·식량·전력·선체·체력·마음 중 하나라도 0이 되면 항해가 끝나요.<br>· 태양에서 멀어질수록 태양전지가 약해져요(거리²에 반비례).<br>· 먼 길은 <b>동면 캡슐</b>로 건너뛰어요. 조건: 전력 ' + SV.SLEEP.power + '↑, 식량 ' + SV.SLEEP.food + '↑, 캡슐 정비도 ' + SV.SLEEP.capsule + '↑<br>· 행성을 스캔해 도감을 모으고, 내려가 탐험해 봐요.</p>' +
      '<p class="sub">· <b>깨어서</b> 가면 창밖의 <b>관측 순간</b>을 만나요. 탭하면 항해 일지 스티커! (동면하면 그 구간은 지나가요)</p>' +
      '<button class="btn pri" data-primary data-k="1" id="mOk"><span class="ic">🌙</span><span class="bd">달까지 날아가기<small>약 3일 · 창밖을 잘 봐요!</small></span></button>' +
      '<button class="btn" data-k="2" id="mScan"><span class="ic">🔭</span><span class="bd">떠나는 지구 스캔<small>도감 카드 + 퀴즈</small></span></button>');
    on('#mOk', travel);
    on('#mScan', function () { Sim.scan(S, 'earth'); card('earth', true, travel); });
  }

  function modal(inner, cls) {
    el('<div class="modalwrap"><div class="modal glass ' + (cls || '') + '">' + inner + '</div></div>');
    return q('.modal');
  }

  /* ───────── 궤도 ───────── */
  function orbit() {
    if (S.phase === 'end') return ending();
    if (S.phase === 'over') return over();
    busy = false;
    SV.scene = { kind: 'orbit', t0: now(), bodies: SV.STOPS[S.stop].bodies };
    hud(true);
    var st = SV.STOPS[S.stop], acts = Sim.orbitActions(S), h = '';
    var route = '<div class="route">' + SV.STOPS.map(function (x, i) { return '<span class="' + (i < S.stop ? 'done' : i === S.stop ? 'now' : '') + '">' + x.name.replace('태양권 끝', '끝') + '</span>'; }).join('') + '</div>';
    h += route;
    if (S.stop > 0) h += '<div class="row"><b style="font-size:13px">작업 시간</b><span class="dots">' + dots(S.work, SV.WORK_PER_ORBIT) + '</span><span class="sp"></span><span class="sub">작업마다 1 · 궤도마다 ' + SV.WORK_PER_ORBIT + '</span></div>';
    var k = 1, top = [], work = [];
    acts.forEach(function (a) {
      if (a.kind === 'scan') top.push('<button class="btn" data-a="' + a.id + '" data-k="' + (k++) + '"><span class="ic">🔭</span><span class="bd">' + SV.BODIES[a.body].name + ' 스캔<small>도감 카드 + 퀴즈 (작업 시간 안 씀)</small></span></button>');
      else if (a.kind === 'explore') {
        var B = SV.BODIES[a.body], cost = Sim.landCost(a.body);
        top.push('<button class="btn" data-a="' + a.id + '" data-k="' + (k++) + '"' + (a.ok ? '' : ' disabled') + '><span class="ic">' + (B.gas ? '🛸' : '🧑‍🚀') + '</span><span class="bd">' + B.name + (B.gas ? ' 대기 비행 관찰' : ' 착륙 탐험') + '<small>' + modeName(B) + ' · 중력 ' + B.g + 'g</small>' + chips(cost) + '</span></button>');
      } else if (a.kind === 'rescue') top.push('<button class="btn" data-a="rescue" data-k="' + (k++) + '"' + (a.ok ? '' : ' disabled') + '><span class="ic">🆘</span><span class="bd">화성 기지 구조 신호 <span class="tag imag">상상</span><small>' + (a.ok ? '구급 상자 1개로 도와줄 수 있어요' : a.why) + '</small></span></button>');
      else if (a.kind === 'medkit') top.push('<button class="btn" data-a="medkit"><span class="ic">🩹</span><span class="bd">구급 상자 쓰기 (' + S.medkit + '개)<small>체력 +25 · 작업 시간 안 씀</small></span></button>');
      else if (a.kind === 'work') {
        var A = SV.ACTIONS[a.id];
        work.push('<button class="btn" data-a="' + a.id + '"' + (a.ok ? '' : ' disabled') + '><span class="ic">' + (SV.icon('a_' + a.id, 22) || A.icon) + '</span><span class="bd">' + A.name + (a.used ? ' ✓' : '') + chips(a.fx) + '</span></button>');
      }
    });
    h += top.join('');
    if (work.length) h += '<h3>정비 작업</h3><div class="grid2">' + work.join('') + '</div>';
    // 출발
    var next = SV.STOPS[S.stop + 1];
    h += '<h3>다음 목적지</h3><button class="btn pri" id="bGo" data-primary data-k="' + (k++) + '"><span class="ic">🧭</span><span class="bd">' + next.name + '(으)로 출발<small>' + (next.km || auStr(next.legAU)) + ' · 약 ' + next.legDays + '일 · 태양에서 ' + next.au + ' AU</small></span></button>';
    var pv = SV.Save.info(ST.raw).prev;
    if (pv) h += '<button class="btn" id="bPrev" style="margin-top:6px"><span class="ic">↩</span><span class="bd">이전 궤도(' + SV.STOPS[pv.stop].name + ', ' + pv.day + '일째)로 돌아가기<small>여기 자원으로는 다음 길이 힘들 때</small></span></button>';
    var sheet = el('<div class="sheet glass">' + h + '</div>');
    on('#bPrev', function () { askBox(SV.STOPS[pv.stop].name + ' 궤도 저장으로 돌아갈까요?<br><span class="sub">지금 궤도의 진행은 사라져요.</span>', '돌아가기', '그만두기', function () { loadSlot('prev'); toast('↩ ' + SV.STOPS[pv.stop].name + ' 궤도로 돌아왔어요'); }); });
    sheet.querySelectorAll('[data-a]').forEach(function (b) { b.addEventListener('click', function () { orbitAction(b.getAttribute('data-a')); }); });
    on('#bGo', departMenu);
  }
  function dots(n, m) { var s = ''; for (var i = 0; i < m; i++) s += '<i class="' + (i < n ? '' : 'off') + '"></i>'; return s; }
  function modeName(B) { return { walk: '걸어서', rover: '로버 타고', jetpack: '제트팩', glide: '날개 달고 비행', fly: '셔틀로 구름 위 비행' }[B.mode] || ''; }

  function orbitAction(id) {
    if (id.indexOf('scan:') === 0) return scan(id.slice(5));
    if (id.indexOf('explore:') === 0) return exploreConfirm(id.slice(8));
    if (id === 'medkit') { var dm = Sim.useMedkit(S); toast('🩹 구급 상자 ' + chips(dm)); return orbit(); }
    if (id === 'rescue') return rescue();
    var A = SV.ACTIONS[id], d = Sim.doWork(S, id);
    if (!d) return;
    var extra = '';
    if (id === 'msg') { var lm = Sim.lightMin(SV.STOPS[S.stop].au); extra = '<p class="sub">지구까지 전파가 가는 데 약 ' + (lm < 1 ? Math.round(lm * 60) + '초' : lm < 90 ? Math.round(lm) + '분' : (lm / 60).toFixed(1) + '시간') + ', 답장까지 그 2배 걸려요.</p>'; }
    if (id === 'solar') { var au = SV.STOPS[S.stop].au; extra = '<p class="sub">여기 햇빛 세기는 지구의 약 ' + (100 / (au * au)).toFixed(au > 3 ? 1 : 0) + '%예요 (1 ÷ ' + au.toFixed(2) + '²).</p>'; }
    modal('<h2>' + (SV.icon('a_' + id, 22) || A.icon) + ' ' + A.name + '</h2>' + chips(d) + extra + '<div class="why">' + A.why + '</div><button class="btn pri" data-primary data-k="1" id="mOk" style="margin-top:12px"><span class="bd">좋아요</span></button>');
    hud(true);
    on('#mOk', orbit);
  }

  function rescue() {
    modal('<h2>🆘 화성 기지 구조 신호 <span class="tag imag">상상</span></h2>' +
      '<p>오래전 비워진 화성 연구 기지(게임 속 상상)에서 삐- 삐- 신호가 와요. 가 보니 배터리가 다 된 정비 로봇이 쓰러져 있어요!</p>' +
      '<p class="sub">구급 상자 속 부품과 배터리를 쓰면 고칠 수 있어요. (구급 상자 −1, 작업 시간 −1)</p>' +
      '<button class="btn pri" data-primary data-k="1" id="mYes"><span class="ic">🔧</span><span class="bd">고쳐 주기</span></button>' +
      '<button class="btn" data-k="2" data-esc id="mNo"><span class="bd">지금은 그냥 두기</span></button>');
    on('#mYes', function () { Sim.rescue(S); ST.addCrew('nutri'); hud(true); crewJoin('nutri', orbit); });
    on('#mNo', orbit);
  }
  function crewJoin(id, next) {
    var C = SV.CREW[id];
    modal('<h2>🎉 동료가 생겼어요!</h2><canvas class="scene" id="cj" width="400" height="160"></canvas>' +
      '<p><b>' + C.name + '</b> · ' + C.role + ' <span class="tag imag">상상 캐릭터</span></p><p>“' + C.hello + '”</p>' +
      '<div class="why" style="background:rgba(109,255,176,0.12);border-color:rgba(109,255,176,0.3)">' + '함께하면: ' + C.passive + '</div>' +
      '<button class="btn pri" data-primary data-k="1" id="mOk" style="margin-top:12px"><span class="bd">같이 가자!</span></button>');
    liveCanvas('#cj', function (c, w, h, t) { SV.art.space(c, w, h, t, t * 10, 0.2); (id === 'nutri' ? SV.art.nutri : SV.art.muri)(c, w * 0.62, h * 0.5, 1.8, t); SV.buggi.draw(c, w * 0.36, h * 0.82, 70, { helmet: true }); });
    on('#mOk', next);
  }
  function liveCanvas(sel, fn) {
    var c = q(sel); if (!c) return;
    SV.liveCanvases.push({ c: c, fn: fn });
  }

  /* ───────── 스캔 → 도감 카드 + 퀴즈 ───────── */
  function scan(body) {
    busy = true;
    var B = SV.BODIES[body];
    modal('<h2>🔭 ' + B.name + ' 스캔 중…</h2><div class="prog"><i id="sp" style="width:0%"></i></div><p class="sub">빛의 색(스펙트럼)을 나눠 보면 공기에 어떤 기체가 있는지 알 수 있어요.</p>');
    var p = 0, bar = q('#sp');
    SV.every(0.06, function () { p += 8; if (bar) bar.style.width = Math.min(100, p) + '%'; if (p >= 100) { Sim.scan(S, body); ST.addDex(body, 1); card(body, true); return true; } });
  }
  function dataTable(B) {
    var rows = [['종류', B.type], ['지름', B.dia], ['중력', B.g === null ? '-' : B.g + ' g (지구 = 1)'], ['평균 온도', B.temp === null ? '-' : B.temp + ' °C'], ['대기', B.atm], ['하루', B.day], ['1년(공전)', B.year], ['위성', B.moons], ['태양까지', B.au + ' AU']];
    return '<table class="data">' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>';
  }
  /** 도감 카드. withQuiz = 이번 판에서 처음 스캔 → 퀴즈 */
  function card(body, withQuiz, back) {
    var B = SV.BODIES[body];
    var h = '<h2>' + B.name + ' <span class="sub" style="font-size:12px">' + B.en + '</span></h2><canvas class="scene" id="ls" width="440" height="150"></canvas>' + dataTable(B) +
      '<div class="why" style="margin-top:8px">' + B.fact + '</div>';
    if (B.mode && B.g) h += '<p class="sub">탐험 물리: 점프 높이 지구의 ' + (B.gas ? '-' : (1 / B.g).toFixed(1) + '배') + ' · 슈트 히터 ' + (B.temp < -150 ? '많이' : B.temp < -80 ? '조금 더' : '보통') + ' 씀</p>';
    if (withQuiz && S && S.quiz[body] === undefined) {
      var opts = B.quiz.a.map(function (a, i) { return { a: a, ok: i === 0 }; });
      for (var i = opts.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp; }
      h += '<h3>퀴즈 — ' + B.quiz.q + '</h3>' + opts.map(function (o, i) { return '<button class="btn" data-q="' + (o.ok ? 1 : 0) + '" data-k="' + (i + 1) + '"><span class="kk">' + (i + 1) + '</span><span class="bd">' + o.a + '</span></button>'; }).join('');
      h += '<div id="qr"></div>';
    } else h += '<button class="btn pri" data-primary data-esc data-k="1" id="mOk" style="margin-top:10px"><span class="bd">닫기</span></button>';
    modal(h);
    liveCanvas('#ls', function (c, w, hh, t) { SV.art.landscape(c, body, w, hh, t); });
    on('#mOk', back || orbit);
    $ui.querySelectorAll('[data-q]').forEach(function (b) {
      b.addEventListener('click', function () {
        var ok = b.getAttribute('data-q') === '1', d = Sim.answerQuiz(S, body, ok);
        if (ok) ST.addDex(body, 2);
        $ui.querySelectorAll('[data-q]').forEach(function (x) { x.disabled = true; x.removeAttribute('data-k'); if (x.getAttribute('data-q') === '1') x.style.borderColor = '#6dffb0'; });
        q('#qr').innerHTML = '<div style="margin-top:8px;overflow:hidden"><img class="pyo" src="assets/pyo/' + (ok ? '04-good' : '11-studying') + '.png" alt="">' +
          '<p><b>' + (ok ? '정답이에요!' : '아쉬워요! 정답은 「' + B.quiz.a[0] + '」') + '</b></p>' + (ok ? '<p class="sub">보너스 자원</p>' + chips(d || {}) : '<p class="sub">도감에서 언제든 다시 볼 수 있어요.</p>') + '</div>' +
          '<button class="btn pri" data-primary data-k="1" id="mOk2" style="margin-top:8px"><span class="bd">계속</span></button>';
        hud(true);
        on('#mOk2', back || orbit);
      });
    });
  }

  /* ───────── 탐험 ───────── */
  function exploreConfirm(body) {
    var B = SV.BODIES[body], cost = Sim.landCost(body);
    var jh = B.gas ? null : (1 / B.g);
    modal('<h2>' + (B.gas ? '🛸 ' + B.name + ' 대기 비행' : '🧑‍🚀 ' + B.name + ' 착륙 탐험') + '</h2>' +
      '<p>' + (B.gas ? '가스 행성은 딛고 설 땅이 없어요. 작은 셔틀로 구름 위를 날며 관찰 지점 4곳을 찍고 돌아와요.' : modeName(B) + ' 표본 4개를 모아 착륙선으로 돌아와요.') + '</p>' +
      '<table class="data"><tr><td>중력</td><td>' + B.g + ' g → ' + (B.gas ? (B.g > 1.5 ? '무거워서 위로 오르기 힘들어요' : '지구와 비슷해요') : '점프 높이 약 ' + jh.toFixed(1) + '배') + '</td></tr><tr><td>온도</td><td>' + B.temp + ' °C → 슈트 히터 전력 ' + (B.temp < -150 ? '많이' : B.temp < -80 ? '조금 더' : '보통') + '</td></tr><tr><td>표본</td><td>' + B.samples.icon + ' ' + B.samples.name + ' → ' + chips(B.samples.fx).replace(/<\/?div[^>]*>/g, '') + ' (개당)</td></tr></table>' +
      (body === 'europa' ? (S.scanned.europa ? '<p class="sub">📶 스캔에서 얼음 밑 신호가 잡혔어요! 오른쪽 끝을 살펴봐요. <span class="tag imag">상상</span></p>' : '<p class="sub">먼저 스캔하면 무언가 알게 될지도…</p>') : '') +
      '<p class="sub">착륙 준비(슈트 채우기)</p>' + chips(cost) +
      '<button class="btn pri" data-primary data-k="1" id="mGo" style="margin-top:10px"><span class="ic">🚀</span><span class="bd">출발! (작업 시간 −1)</span></button><button class="btn" data-k="2" data-esc id="mNo"><span class="bd">취소</span></button>');
    on('#mNo', orbit);
    on('#mGo', function () {
      Sim.startExplore(S, body); hud(true); hud(false);   // (v0.3) 착륙 비용도 떠오름으로 보여 주고 숨김
      el(''); SV.scene = { kind: 'explore', body: body };
      SV.ui.exploreHud(true);
      SV.explore.start(body, !!S.scanned.europa, function (n, met, why) {
        SV.ui.exploreHud(false);
        var r = Sim.finishExplore(S, body, n, met);
        if (r.joined) ST.addCrew(r.joined);
        hud(true);
        SV.scene = { kind: 'orbit', t0: now(), bodies: SV.STOPS[S.stop].bodies };
        var B2 = SV.BODIES[body];
        modal('<h2>' + (n >= 4 ? '🎉 ' : '') + why + '</h2><p>' + B2.samples.icon + ' ' + B2.samples.name + ' ' + n + '/4개</p>' + chips(r.delta) + '<div class="why">' + B2.why + '</div><button class="btn pri" data-primary data-k="1" id="mOk" style="margin-top:12px"><span class="bd">우주선으로</span></button>');
        on('#mOk', function () { if (r.joined) crewJoin(r.joined, orbit); else orbit(); });
      });
    });
  }
  var $eh = document.getElementById('ehud'), $em = document.getElementById('emsg'), $ctl = document.getElementById('ctl');
  function exploreHud(onOff) {
    $eh.className = 'ehud glass' + (onOff ? ' on' : ''); $ctl.className = onOff ? 'on' : ''; $em.style.display = 'none';
    var E = SV.explore.cur();
    if (onOff && E) { var up = $ctl.querySelector('.u'); up.textContent = E.mode === 'walk' || E.mode === 'rover' ? '⤒' : '🔥'; }
  }
  function exploreHudTick() {
    var E = SV.explore.cur(); if (!E || !$eh.classList.contains('on')) return;
    var B = E.B;
    $eh.innerHTML = '<div class="row"><b>' + B.name + '</b><span class="sub">중력 ' + B.g + 'g · ' + B.temp + '°C</span><span class="sp"></span><b>' + B.samples.icon + ' ' + E.got + '/' + E.samples.length + '</b></div>' +
      '<div class="bars"><div>🫧 슈트 산소<div class="mini"><i style="width:' + E.o2 + '%;background:#7fd6ff"></i></div></div><div>🔋 슈트 전력<div class="mini"><i style="width:' + E.pw + '%;background:#ffe14d"></i></div></div><span></span></div>';
    if (E.msgT > 0) { $em.style.display = 'block'; $em.textContent = E.msg; } else $em.style.display = 'none';
  }

  /* ───────── 출발: 깨어서 / 동면 ───────── */
  function departMenu() {
    var next = SV.STOPS[S.stop + 1];
    if (S.stop === 0) { Sim.depart(S); toast('🚀 출발! 달까지 약 3일'); return travel(); }
    var fa = Sim.forecast(S, false), fs = Sim.forecast(S, true), chk = Sim.sleepCheck(S), can = Sim.canSleep(S);
    modal('<h2>🧭 ' + next.name + '까지 약 ' + next.legDays + '일</h2><p class="sub">' + (next.km || auStr(next.legAU)) + ' · 사건을 뺀 예상 소모량이에요.</p>' +
      '<button class="btn" id="mAwake" data-k="1"><span class="ic">☕</span><span class="bd">깨어서 항해<small>항로를 고르며 가요. 사건이 자주 와요.</small>' + chips(fa.d) + (fa.short.length ? '<div class="chips"><span class="chip neg">⚠ 모자람: ' + fa.short.map(function (k) { return SV.RES_NAME[k]; }).join(', ') + '</span></div>' : '') + '</span></button>' +
      '<button class="btn sleep" id="mSleep" data-k="2"' + (can ? '' : ' disabled') + '><span class="ic">🛏️</span><span class="bd">동면 점프<small>캡슐에서 자며 한 번에 건너가요. 깨면 생긴 일 1~2개.</small>' + chips(fs.d) +
      '<div class="chips">' + chk.map(function (c) { return '<span class="chip ' + (c.ok ? 'pos' : 'neg') + '">' + (c.ok ? '✓ ' : '✗ ') + c.name + ' ' + c.have + '/' + c.need + '</span>'; }).join('') + '</div></span></button>' +
      '<div class="why">동면하면 몸이 에너지를 아주 조금만 써서 산소·물·식량이 거의 줄지 않아요. 대신 캡슐이 닳고, 깨어 있지 않으니 수경재배를 돌볼 수 없어요.</div>' +
      '<button class="btn" data-esc data-k="3" id="mNo" style="margin-top:8px"><span class="bd">← 궤도로</span></button>');
    on('#mNo', orbit);
    on('#mAwake', function () { Sim.depart(S); travel(); });
    on('#mSleep', function () { doSleep(); });
  }

  /* ───────── 항해 ───────── */
  function travel() {
    if (S.phase !== 'travel') return orbit();
    SV.Save.markLive(ST.raw);   // 저장한 궤도를 떠남 → 진행 중 (새로고침 뒤 다시 불러오면 다시하기 1번)
    busy = false;
    SV.scene = { kind: 'travel', t0: now() };
    hud(true);
    var t = S.travel, st = SV.STOPS[t.to], left = Math.round(st.legDays * (1 - t.prog));
    var h = '<div class="row"><b>' + SV.STOPS[t.to - 1].name + ' → ' + st.name + '</b><span class="sp"></span><span class="sub">구간 ' + (t.step + 1) + '/' + t.steps + ' · 남은 약 ' + left + '일</span></div><div class="prog"><i style="width:' + (t.prog * 100) + '%"></i></div><h3>어느 항로로 갈까요?</h3>';
    t.nodes.forEach(function (n, i) {
      var N = SV.NODES[n];
      h += '<button class="btn" data-n="' + i + '" data-k="' + (i + 1) + '"><span class="ic">' + N.icon + '</span><span class="bd">' + N.name + ' · ' + Sim.stepDays(S, n) + '일<small>' + N.desc + ' · 사건 ' + Math.round(N.ev * 100) + '%</small></span></button>';
    });
    if (t.to > 1) {
      var can = Sim.canSleep(S);
      h += '<button class="btn sleep" id="bSleep" data-k="3"' + (can ? '' : ' disabled') + '><span class="ic">🛏️</span><span class="bd">남은 길 동면하기<small>' + (can ? '조건 충족 ✓' : Sim.sleepCheck(S).filter(function (c) { return !c.ok; }).map(function (c) { return c.name + ' ' + c.have + '/' + c.need; }).join(' · ') + ' 필요') + '</small></span></button>';
    }
    var sh = el('<div class="sheet glass">' + h + '</div>');
    sh.querySelectorAll('[data-n]').forEach(function (b) { b.addEventListener('click', function () { step(+b.getAttribute('data-n')); }); });
    on('#bSleep', doSleep);
  }
  function step(i) {
    busy = true;
    var r = Sim.chooseNode(S, i);
    SV.scene = { kind: 'travel', t0: now(), boost: now() };
    el('<div class="sheet glass" style="text-align:center"><p><b>' + SV.NODES[r.node].icon + ' ' + SV.NODES[r.node].name + '</b> · ' + r.days + '일 항해 중…</p>' + chips(r.delta) + '</div>');
    hud(true);
    SV.after(0.9, function () {
      if (S.phase === 'over') return over();
      function cont() {
        if (r.gain && Object.keys(r.gain).length) toast((r.node === 'salvage' ? '📦 보급 상자! ' : '✨ 쉬었어요 ') + chips(r.gain), 2600);
        hud(true);
        if (r.card) eventCard(r.card, false, nextAfterStep);
        else nextAfterStep();
      }
      if (r.obs) obsMoment(r.obs, cont); else cont();
    });
  }
  /* ───────── 관측 순간 (v0.3) ───────── */
  function obsById(id) { for (var i = 0; i < SV.OBS.length; i++) if (SV.OBS[i].id === id) return SV.OBS[i]; return null; }
  /** 깨어서 지나간 칸의 관측 순간: 장면을 보여 주고 탭하면 스티커(96px 원형·흰 테두리 4px·외곽선 #10151C 2px, −8° 회전하며 320ms 붙음) */
  function obsMoment(id, next) {
    busy = true;
    var O = obsById(id); if (!O) return next();
    if (SV.audio) SV.audio.dex();
    modal('<span class="tag obst">🔭 깨어 있어서 만난 관측 순간</span><h2 style="margin-top:6px">' + O.icon + ' ' + O.name + '</h2>' +
      '<canvas class="scene obs" id="obsC" width="440" height="220" aria-label="' + O.name + ' 장면 (탭하면 스티커)"></canvas><p>' + O.text + '</p>' +
      '<div id="obsR"><button class="btn pri" data-primary data-k="1" id="obsTap"><span class="ic">📸</span><span class="bd">찰칵! 항해 일지에 붙이기<small>장면이나 이 단추를 탭해요</small></span></button></div>', 'obsm');
    liveCanvas('#obsC', function (c, w, h, t) { SV.obsArt.scene(c, id, w, h, t); });
    var taken = false;
    function take() {
      if (taken) return; taken = true;
      Sim.seeObs(S, id);
      var isNew = ST.addSticker(id, S.day), n = Object.keys(ST.getStickers()).length;
      if (SV.audio) SV.audio.sticker();
      logFx({ kind: 'sticker', id: id, fresh: isNew });
      q('#obsR').innerHTML = '<div class="row" style="gap:12px;margin-top:6px"><canvas class="stk stick" id="obsS" width="192" height="192" aria-hidden="true"></canvas><div><b>' + (isNew ? '스티커를 붙였어요!' : '또 만났어요! (이미 붙인 스티커)') + '</b><p class="sub" style="margin:2px 0">🔭 항해 일지 ' + n + '/6</p></div></div>' +
        '<div class="why">' + O.fact + '</div><button class="btn pri" data-primary data-k="1" id="obsOk" style="margin-top:10px"><span class="bd">계속 항해</span></button>';
      SV.obsArt.sticker(q('#obsS'), id, true);
      on('#obsOk', next);
    }
    on('#obsTap', take);
    var c = q('#obsC'); if (c) c.addEventListener('click', take);
  }
  function nextAfterStep() {
    if (S.phase === 'over') return over();
    var before = S.stop;
    Sim.afterStep(S);
    if (S.phase === 'end') return ending();
    if (S.phase === 'orbit' && S.stop !== before) return arrived();
    travel();
  }
  function arrived() {
    var r = SV.Save.onArrive(ST.raw, S); ST.setBest(S.stop);
    var st = SV.STOPS[S.stop], next = SV.STOPS[S.stop + 1];
    toast('🪐 ' + st.name + ' 도착! (' + S.day + '일째) · 저장했어요', 2600);
    if (r.ok || !next) return orbit();
    // 막다른 저장 경고: 이번 궤도 작업을 다 해도 다음 길 예상 소모를 못 버팀
    busy = false;
    SV.scene = { kind: 'orbit', t0: now(), bodies: st.bodies };
    if (SV.audio) SV.audio.crisis();
    modal('<img class="pyo" style="width:64px;height:64px" src="assets/pyo/02-huh.png" alt=""><h2>⚠ 다음 길이 힘들어요</h2>' +
      '<p>' + next.name + '까지 가는 동안 <b>' + r.short.map(function (k) { return SV.icon(k, 15) + ' ' + SV.RES_NAME[k]; }).join(', ') + '</b>이(가) 모자랄 것 같아요. 궤도 작업을 다 해도, 동면해도 부족해요 (사건 빼고 계산).</p>' +
      (r.prev ? '<p class="sub">' + SV.STOPS[r.prev.stop].name + ' 궤도 저장을 남겨 두었어요. 거기서 다시 준비할 수 있어요.</p>' : '<p class="sub">보급 상자 항로·사건으로 채울 수도 있어요.</p>') +
      '<button class="btn pri" data-primary data-k="1" id="mHere"><span class="ic">🛰️</span><span class="bd">여기서 해 볼게요</span></button>' +
      (r.prev ? '<button class="btn" data-k="2" id="mPrev"><span class="ic">↩</span><span class="bd">이전 궤도(' + SV.STOPS[r.prev.stop].name + ')로 돌아가기<small>' + r.prev.day + '일째 상태 그대로 (사건은 새로 섞여요)</small></span></button>' : ''));
    on('#mHere', orbit);
    on('#mPrev', function () { loadSlot('prev'); toast('↩ ' + SV.STOPS[S.stop].name + ' 궤도로 돌아왔어요'); });
  }

  /* ───────── 위기 카드 ───────── */
  function eventCard(id, sleepWake, next) {
    busy = true;
    var shownAt = now();   // (v0.3.1) 동면 점프를 탭(pointerdown)으로 넘기면 같은 탭의 click 이 곧 뜬 카드 선택지에 떨어질 수 있음 → 카드가 뜬 뒤 300ms 안 click 무시
    var c = Sim.findCard(id);
    if (SV.audio) SV.audio.crisis();
    var h = '<img class="pyo" style="width:64px;height:64px" src="assets/pyo/01-surprised.png" alt="">' + (sleepWake ? '<span class="tag">💤 자는 동안 생긴 일</span>' : '<span class="tag" style="background:rgba(255,122,138,0.22);color:#ffc2cb">⚠ 위기</span>') +
      '<h2 style="margin-top:6px">' + c.icon + ' ' + c.title + '</h2><p>' + c.text + '</p>';
    c.opts.forEach(function (o, i) {
      var en = Sim.optEnabled(S, o), worst = o.fail ? Sim.worstFx(o) : null;
      h += '<button class="btn" data-o="' + i + '" data-k="' + (i + 1) + '"' + (en ? '' : ' disabled') + '><span class="kk">' + (i + 1) + '</span><span class="bd">' + o.t + (o.game ? ' <span class="tag">🎮 ' + gameName(o.game) + '</span>' : '') +
        chips(o.fx, '', true) + (o.fail ? '<small>잘 못하면 최대: ' + chips(o.fail, '', true).replace(/<\/?div[^>]*>/g, '') + '</small>' : '') + (en ? '' : '<small>필요: ' + needStr(o.need) + '</small>') + '</span></button>';
    });
    modal(h);
    $ui.querySelectorAll('[data-o]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        if ((now() - shownAt) * 1000 < CARD_GUARD_MS) { if (e) { e.preventDefault(); e.stopPropagation(); } return; }
        var i = +b.getAttribute('data-o'), o = c.opts[i];
        if (o.game) playMini(o.game, function (score) { result(c, i, score, next); });
        else result(c, i, 1, next);
      });
    });
  }
  var CARD_GUARD_MS = 300;   // (v0.3.1) 카드 뜬 뒤 입력 무시 시간
  function gameName(g) { return { meteor: '방어막', fire: '불 끄기', fix: '타이밍 수리' }[g]; }
  function needStr(n) { var s = []; for (var k in n) s.push(SV.RES_NAME[k] + ' ' + n[k]); return s.join(', '); }
  function result(c, i, score, next) {
    var o = c.opts[i], d = Sim.resolve(S, c.id, i, score);
    hud(true);
    SV.scene.kind = SV.scene.kind === 'mini' ? 'travel' : SV.scene.kind;
    if (SV.scene.kind === 'travel' || SV.scene.kind === 'sleep') { /* 그대로 */ } else SV.scene = { kind: 'travel', t0: now() };
    var bad = Object.keys(d).some(function (k) { return d[k] < -10; });
    if (bad && SV.fx) SV.fx.shake(2);
    modal('<h2>' + c.icon + ' ' + o.t + '</h2>' + (o.game ? '<p class="sub">' + gameName(o.game) + ' 성공률 ' + Math.round(score * 100) + '%</p>' : '') +
      (Object.keys(d).length ? chips(d) : '<p class="sub">아무 일도 없었어요.</p>') + '<div class="why">' + o.why + '</div>' +
      '<button class="btn pri" data-primary data-k="1" id="mOk" style="margin-top:12px"><span class="bd">계속</span></button>');
    on('#mOk', function () { if (S.phase === 'over') over(); else next(); });
  }
  function playMini(kind, done) {
    el('');
    SV.scene = { kind: 'mini' };
    var $m = document.getElementById('mhud');
    SV.mini.start(kind, function (score) { $m.className = 'mhud glass'; SV.mini.stop(); SV.scene = { kind: 'travel', t0: now() }; done(score); });
    $m.className = 'mhud glass on'; $m.textContent = SV.mini.cur().info;
  }

  /* ───────── 동면 ───────── */
  function doSleep() {
    var from = S.travel ? S.travel.to - 1 : S.stop, before = JSON.parse(JSON.stringify(S.res));
    var r = Sim.sleep(S); if (!r) return;
    SV.Save.markLive(ST.raw);
    busy = true;
    if (SV.audio) SV.audio.sleep();
    SV.scene = { kind: 'sleep', t0: now(), days: r.days, day0: S.day - r.days };
    hud(true);
    var to = SV.STOPS[S.travel ? S.travel.to : S.stop], day0 = S.day - r.days, missed = r.missed || [];
    // (v0.3) 동면 점프 연출: 별빛 늘어남 + 날짜 카운터, 1.1초(≤1.2초), 탭·키로 넘어감. 지나친 관측이 있으면 카운터 옆에 회색 「놓친 관측 −n」
    el('<div class="sheet glass" style="text-align:center" id="slp"><h2>💤 동면 점프</h2><p class="zrow"><b id="zd">' + day0 + '</b>일째' + (missed.length ? ' <span class="miss" id="zm">놓친 관측 −' + missed.length + '</span>' : '') + '</p><p class="sub">' + SV.STOPS[from].name + ' → ' + to.name + ' · ' + r.days + '일을 건너요 · 탭하면 넘어가요</p>' + chips(r.delta) + '</div>');
    var t0 = SV.clock, JUMP = 1.1, skipped = false;
    function skip(e) { if (e && e.type === 'keydown' && e.repeat) return; skipped = true; }
    window.addEventListener('pointerdown', skip, true); window.addEventListener('keydown', skip, true);
    logFx({ kind: 'sleep', days: r.days, missed: missed.length });
    SV.every(0.03, function () {
      var k = skipped ? 1 : Math.min(1, (SV.clock - t0) / JUMP), n = document.getElementById('zd'); if (n) n.textContent = Math.round(day0 + r.days * k);
      SV.scene.warp = k;
      if (k >= 1) {
        window.removeEventListener('pointerdown', skip, true); window.removeEventListener('keydown', skip, true);
        logFx({ kind: 'sleepEnd', skipped: skipped, sec: SV.clock - t0, shown: n ? +n.textContent : null });
        if (S.phase === 'over') { over(); return true; }
        toast('⏰ 깨어났어요! ' + r.days + '일이 지났어요' + (Sim.has(S, 'muri') ? ' · 뮤리가 반겨 줘요 💗' : ''), 2600);
        var queue = r.wake.slice();
        var nextWake = function () {
          if (S.phase === 'over') return over();
          if (queue.length) return eventCard(queue.shift(), true, nextWake);
          nextAfterStep();
        };
        nextWake();
        return true;
      }
    });
  }

  /* ───────── 끝 ───────── */
  function over() {
    busy = false;
    SV.scene = { kind: 'over', t0: now() };
    hud(true);
    var E = SV.ENDINGS[S.cause] || SV.ENDINGS.hp;
    var reached = S.stop, st = SV.STOPS[reached], au = Sim.curAU(S);
    ST.setBest(reached);
    // 죽음은 판마다 한 번만 센다 (도감·설정에서 돌아와 over() 가 다시 불려도)
    if (!S.deathCounted) { S.deathCounted = true; lastDeath = SV.Save.onDeath(ST.raw); }
    var dz = lastDeath || SV.Save.info(ST.raw), save = dz.save, prev = dz.prev, gone = dz.removed && dz.removed.length;
    function retryBtn(slot, m, k, pri) {
      return '<button class="btn' + (pri ? ' pri' : '') + '" data-k="' + k + '"' + (pri ? ' data-primary' : '') + ' id="bLoad' + slot + '" style="margin-top:8px"><span class="ic">' + (slot === 'save' ? '🛰️' : '↩') + '</span><span class="bd">' + (slot === 'save' ? '마지막' : '이전') + ' 궤도(' + SV.STOPS[m.stop].name + ')에서 다시<small>' + m.day + '일째 상태 · 사건은 새로 섞여요 · 다시하기 ' + m.left + '번 남음</small></span></button>';
    }
    modal('<h2>' + E.title + '</h2><p>' + E.text + '</p><div class="why">' + E.why + '</div>' + stickerLine() +
      '<table class="data"><tr><td>도착한 곳</td><td>' + st.name + (S.travel ? ' 다음 길 (태양에서 ' + au.toFixed(2) + ' AU)' : '') + '</td></tr><tr><td>항해 일수</td><td>' + S.day + '일</td></tr><tr><td>도감</td><td>' + Object.keys(ST.getDex()).length + '/12</td></tr><tr><td>동료</td><td>' + (S.crew.length ? S.crew.map(function (c) { return SV.CREW[c].name; }).join(', ') : '없음') + '</td></tr></table>' +
      (gone && !save && !prev ? '<div class="why" style="margin-top:10px">같은 저장으로 ' + SV.Save.MAX_RETRY + '번 다시 했어요. 저장을 지웠어요 — 지구에서 새 항해로 다시 준비해요! (도감·동료는 그대로 남아요)</div>' : '') +
      (save ? retryBtn('save', save, 1, true) : '') + (prev ? retryBtn('prev', prev, save ? 4 : 1, !save) : '') +
      '<button class="btn' + (save || prev ? '' : ' pri') + '" data-k="2"' + (save || prev ? '' : ' data-primary') + ' id="bNew" style="margin-top:8px"><span class="ic">🚀</span><span class="bd">지구에서 새 항해</span></button>' +
      shareBtn() + '<button class="btn" data-k="3" data-esc id="bT"><span class="bd">처음 화면</span></button>');
    bindShare();
    on('#bLoadsave', function () { loadSlot('save'); });
    on('#bLoadprev', function () { loadSlot('prev'); });
    on('#bNew', newGame);
    on('#bT', title);
  }
  var lastDeath = null;
  function ending() {
    busy = false;
    SV.scene = { kind: 'end', t0: now() };
    ST.addDex('helio', 1); ST.setBest(SV.STOPS.length - 1); SV.Save.clear(ST.raw);
    hud(true);
    modal('<img class="pyo" src="assets/pyo/05-congrats.png" alt=""><h2>🌌 태양권 끝 도착!</h2><p>버기는 ' + S.day + '일(약 ' + (S.day / 365).toFixed(1) + '년) 동안 약 120 AU를 날아, 태양의 바람이 끝나는 곳에 닿았어요.</p>' +
      '<div class="why">' + SV.BODIES.helio.fact + '</div>' + stickerLine() +
      '<table class="data"><tr><td>동면 횟수</td><td>' + S.stats.sleeps + '번</td></tr><tr><td>모은 표본</td><td>' + S.stats.samples + '개</td></tr><tr><td>도감</td><td>' + Object.keys(ST.getDex()).length + '/12</td></tr><tr><td>동료</td><td>' + (S.crew.length ? S.crew.map(function (c) { return SV.CREW[c].name; }).join(', ') : '혼자서!') + '</td></tr></table>' +
      '<button class="btn pri" data-primary data-k="1" id="bDex" style="margin-top:12px"><span class="ic">📖</span><span class="bd">도감 보기</span></button><button class="btn" data-k="3" id="bLogE"><span class="ic">🔭</span><span class="bd">항해 일지</span></button>' + shareBtn() + '<button class="btn" data-k="2" id="bNew"><span class="ic">🚀</span><span class="bd">새 항해</span></button>');
    bindShare();
    on('#bLogE', function () { journal(ending); });
    on('#bDex', function () { dex(false, ending); });
    on('#bNew', newGame);
  }

  /* ───────── (v0.3) 결과: 스티커 한 줄 + 자랑 글 (이모지 텍스트) ───────── */
  var SHARE_URL = 'https://jetbench.github.io/bwebgame/games/04-star-voyage/';
  function stickerLine() {
    var n = Object.keys(ST.getStickers()).length, run = Sim.obsCount(S);
    return '<p class="stkl"><b>🔭 스티커 ' + n + '/6</b>' + (run ? ' <span class="sub">· 이번 항해 ' + run + '장 만남</span>' : ' <span class="sub">· 깨어서 가면 관측 순간을 만나요</span>') + '</p>';
  }
  function shareText() {
    var all = ST.getStickers(), n = Object.keys(all).length;
    var cells = SV.OBS.map(function (o) { return all[o.id] ? o.icon : '⬛'; }).join('');
    var head = S.phase === 'end' ? '🌌 태양권 끝 도착! ' + S.day + '일' : '🚀 ' + SV.STOPS[S.stop].name + '까지 ' + S.day + '일';
    return '버기 별길 항해 ' + head + '\n🔭 스티커 ' + n + '/6 ' + cells + '\n' + SHARE_URL;
  }
  function shareBtn() { return '<button class="btn" id="bShare"><span class="ic">📋</span><span class="bd">자랑 글 복사<small class="shp">' + shareText().split('\n').slice(0, 2).join(' · ') + '</small></span></button>'; }
  function bindShare() {
    on('#bShare', function () {
      var t = shareText(); SV.lastShare = t;
      function done(ok) { toast(ok ? '📋 복사했어요 — 붙여 넣어 자랑해요!' : '복사가 막혀 있어요. 글을 길게 눌러 복사해요'); }
      function old() { try { var a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); var ok = document.execCommand('copy'); a.remove(); done(ok); } catch (e) { done(false); } }
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { done(true); }, old); else old(); } catch (e) { old(); }
    });
  }

  /* ───────── (v0.3) 항해 일지: 관측 스티커 6칸 (미획득 = 실루엣) ───────── */
  function journal(back) {
    var st = ST.getStickers(), n = Object.keys(st).length;
    back = back || title;
    var h = '<div class="row"><h2>🔭 항해 일지 ' + n + '/6</h2><span class="sp"></span><button class="ibtn" data-esc id="jx" aria-label="닫기">✕</button></div>' +
      '<p class="sub">깨어서 항해할 때만 만나는 관측 순간을 탭하면 스티커가 붙어요. 동면으로 건너뛰면 그 구간의 순간은 지나가요.</p><div class="jr">';
    SV.OBS.forEach(function (o) {
      var got = !!st[o.id];
      h += '<button data-j="' + o.id + '" class="' + (got ? 'got' : 'lock') + '" aria-label="' + (got ? o.name : '아직 못 본 관측 순간') + '"><canvas class="stk" width="192" height="192"></canvas><b>' + (got ? o.name : '???') + '</b><small>' + o.where + '</small></button>';
    });
    h += '</div><div id="jd" class="why" style="display:none"></div>';
    modal(h);
    $ui.querySelectorAll('.jr button').forEach(function (b) {
      var id = b.getAttribute('data-j'), O = obsById(id), got = !!st[id];
      SV.obsArt.sticker(b.querySelector('canvas'), id, got);
      b.addEventListener('click', function () {
        var d = q('#jd'); d.style.display = 'block';
        d.innerHTML = got ? '<b>' + O.icon + ' ' + O.name + '</b> (' + st[id] + '일째에 처음 봄) — ' + O.fact : '<b>어디서?</b> ' + O.where + ' — 깨어서 지나가면 만나요.';
      });
    });
    on('#jx', back);
  }

  /* ───────── 도감 ───────── */
  function dex(inGame, back) {
    var d = ST.getDex(), crew = ST.getCrew();
    back = back || (inGame ? resume : title);
    var h = '<div class="row"><h2>📖 행성 도감 ' + Object.keys(d).length + '/12</h2><span class="sp"></span><button class="ibtn" data-esc id="dx">✕</button></div><p class="sub">궤도에서 스캔하면 열려요. ★ = 퀴즈 정답</p><div class="dex">';
    SV.DEX_ORDER.forEach(function (id) {
      var B = SV.BODIES[id], got = !!d[id];
      h += '<button data-id="' + id + '" class="' + (got ? '' : 'lock') + '"' + (got ? '' : ' disabled') + '><canvas width="90" height="90"></canvas>' + (got ? B.name + (d[id] >= 2 ? ' ★' : '') : '???') + '</button>';
    });
    h += '</div><h3>동료 <span class="tag imag">상상 캐릭터</span></h3><div class="crewrow">';
    ['nutri', 'muri'].forEach(function (id) {
      var C = SV.CREW[id], got = !!crew[id];
      h += '<div><canvas width="128" height="128" data-crew="' + id + '"></canvas><b>' + (got ? C.name : '???') + '</b> · ' + C.role + '<br><span class="sub">' + (got ? C.passive : '조건: ' + C.how) + '</span></div>';
    });
    h += '</div><h3>승무원</h3><div class="row" style="gap:10px"><img src="../../assets/buggi-original-2023-06-24.png" alt="버기 원본 그림" style="width:84px;height:84px;border-radius:12px;object-fit:cover"><p class="sub" style="margin:0">초록 버기 — 더듬이 2개, 노란 스카프. 친구 버카·노란 버기와 함께 그려진 원본 그림(2023.6.24).</p></div>';
    modal(h);
    $ui.querySelectorAll('.dex button').forEach(function (b) {
      var id = b.getAttribute('data-id'), c = b.querySelector('canvas'), g = c.getContext('2d');
      g.fillStyle = '#080c22'; g.fillRect(0, 0, 90, 90);
      if (d[id]) SV.art.body(g, id, 45, 45, id === 'saturn' ? 22 : 30, 0);
      else { g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(45, 45, 28, 0, Math.PI * 2); g.fill(); g.fillStyle = '#a9b6d8'; g.font = '900 28px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 45, 47); }
      b.addEventListener('click', function () { card(id, false, function () { dex(inGame, back); }); });
    });
    $ui.querySelectorAll('[data-crew]').forEach(function (c) {
      var id = c.getAttribute('data-crew');
      SV.liveCanvases.push({ c: c, fn: function (g, w, hh, t) { g.clearRect(0, 0, w, hh); g.fillStyle = '#080c22'; g.fillRect(0, 0, w, hh); if (crew[id]) (id === 'nutri' ? SV.art.nutri : SV.art.muri)(g, w / 2, hh / 2, 1.6, t); else { g.fillStyle = '#a9b6d8'; g.font = '900 40px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, hh / 2); } } });
    });
    on('#dx', back);
  }
  function resume() {
    if (!S) return title();
    if (S.phase === 'travel') return travel();
    if (S.phase === 'over') return over();
    if (S.phase === 'end') return ending();
    orbit();
  }
  function settings() {
    var sh = ST.getShake();
    var mu = SV.audio ? SV.audio.isMuted() : true;
    modal('<h2>⚙ 설정</h2><button class="btn" id="sShake" data-k="1"><span class="ic">📳</span><span class="bd">화면 흔들림: <b>' + (sh ? '켬 (약하게, 2px 이하)' : '끔') + '</b><small>끄면 경고 테두리도 움직이지 않고 색만 바뀌어요</small></span></button>' +
      '<button class="btn" id="sSnd" data-k="3"><span class="ic">' + (mu ? '🔇' : '🔊') + '</span><span class="bd">소리: <b>' + (mu ? '끔' : '켬 (작게)') + '</b><small>M 키로도 켜고 꺼요</small></span></button>' +
      '<p class="sub">게임 속 날짜·거리는 버기 우주선(상상 속 빠른 엔진) 기준이에요. 행성 자료는 NASA 행성 자료표에서 가져왔어요.</p>' +
      '<button class="btn pri" data-primary data-esc data-k="2" id="sOk"><span class="bd">닫기</span></button>');
    on('#sShake', function () { ST.setShake(!sh); SV.fx.on = !sh; document.body.classList.toggle('calm', sh); if (!sh) SV.fx.shake(2); settings(); });
    on('#sSnd', function () { if (SV.audio) SV.audio.toggleMute(); settings(); });
    on('#sOk', function () { if (SV.scene.kind === 'title' || !S) title(); else resume(); });
  }

  SV.ui = { title: title, exploreHud: exploreHud, exploreHudTick: exploreHudTick, toast: toast, hud: hud, orbit: orbit, resume: resume };
  // 테스트 훅: file://·localhost·127.0.0.1 에서만 (docs/CONVENTIONS.md)
  var h = location.hostname;
  if (location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1') {
    SV.ui.eventCard = function (id) { eventCard(id, false, nextAfterStep); };
    // (v0.3) 시험 훅: 관측 순간 바로 띄우기 · 자원 바꾸고 HUD 갱신 · 항해 일지 열기
    SV.ui.obs = function (id) { obsMoment(id, function () { if (S.phase === 'travel') travel(); else orbit(); }); };
    SV.ui.setRes = function (k, v) { if (k === 'capsule') S.capsule = v; else S.res[k] = v; hud(true); };
    SV.ui.journal = function () { journal(resume); };
  }
})();

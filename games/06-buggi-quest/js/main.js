/* 버기 모험단 — 시작·화면 전환·입력·고정 걸음 루프·사건 → 효과/소리/알림·쉼터 창(상점·강화·가방)·지도·오늘의 보스·방치 보상·저장.
 * 메뉴는 DOM(논리 360×640 층을 캔버스와 같은 배율로 늘림), 필드는 캔버스. 창이 열리면 게임 시간이 멈춘다. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, K = G.core, R = G.render, AU = G.audio, ST = G.storage, P = C.palette;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('game'), ui = $('ui'), hudL = $('hudL'), U = { scale: 1, ox: 0, oy: 0 };
  var S = null, W = null, mode = 'title', modalOpen = false, modalKind = '', acc = 0, last = 0, saveT = 0;
  var killN = 0, curGoal = null, qScroll = null, qUlt = false, qDodge = false, combo = { n: 0, t: 0, best: 0 }, atkRef = 10, hitStop = 0, V = { scale: 1, ox: 0, oy: 0, dpr: 1 }, joy = null, keys = {}, clickTo = null, qSkill = -1, qPot = null, toastT = {}, pickDue = 0, helpT = 0;
  G.state = { shake: ST.getShake(), dark: ST.getDark(), parts: ST.getParts() };
  var DARK_N = { on: '어둠: 보통', weak: '어둠: 약하게', off: '어둠: 끄기' };
  var ESC = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' };
  function esc(s) { return String(s).replace(/[<>&"]/g, function (c) { return ESC[c]; }); }

  // ---------- 화면 크기 ----------
  function resize() {
    var w = window.innerWidth, h = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    // 게임 화면 = 창 전체 (PC 전용). 논리 높이 600 (넓은 창은 옆으로 더 보임), 너비는 960 이상
    V.scale = Math.min(h / 600, w / 960); V.vw = w / V.scale; V.vh = h / V.scale; V.ox = 0; V.oy = 0; V.dpr = dpr; V.pc = true;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    hudL.style.width = V.vw + 'px'; hudL.style.height = V.vh + 'px'; hudL.style.transform = 'scale(' + V.scale + ')';
    // 메뉴·창 = 가운데 360×640 기둥 (높이에 맞춤)
    U.scale = Math.min(w / 360, h / 640); U.ox = (w - 360 * U.scale) / 2; U.oy = (h - 640 * U.scale) / 2;
    ui.style.transform = 'translate(' + U.ox + 'px,' + U.oy + 'px) scale(' + U.scale + ')';
    if (mode === 'title') drawTitle();
    if (G.inv) G.inv.resize(V);
  }
  function toLogical(e) { return { x: e.clientX / V.scale, y: e.clientY / V.scale }; }

  // ---------- 알림 ----------
  function toast(s, key, ms) {
    var now = performance.now(); if (key) { if (toastT[key] && now - toastT[key] < 1500) return; toastT[key] = now; }
    var box = $('toasts'); while (box.children.length >= 3) box.removeChild(box.firstChild);
    var d = document.createElement('div'); d.className = 'toast'; d.innerHTML = s; box.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 2400);
  }

  // ---------- 창 ----------
  function openModal(kind, html, onBind) {
    modalOpen = true; modalKind = kind; joy = null;
    $('sheet').innerHTML = html; $('modal').classList.remove('hidden'); $('sheet').classList.toggle('wide', kind === 'codex');
    $('sheet').scrollTop = 0;
    if (onBind) onBind($('sheet'));
  }
  function closeModal() { modalOpen = false; modalKind = ''; $('modal').classList.add('hidden'); $('sheet').innerHTML = ''; last = performance.now(); save(); }
  function on(root, sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), function (b) { b.addEventListener('click', function (e) { AU.click(); fn(b, e); }); }); }
  function confirmBox(msg, yes, onYes) {
    openModal('confirm', '<h2>잠깐!</h2><p>' + msg + '</p><div class="row" style="margin-top:12px"><button class="btn" data-a="no">아니요</button><button class="btn red" data-a="yes">' + esc(yes) + '</button></div>', function (r) {
      on(r, '[data-a=no]', function () { closeModal(); }); on(r, '[data-a=yes]', function () { closeModal(); onYes(); });
    });
  }

  // ---------- 저장 ----------
  // 다른 탭이 같은 저장으로 놀기 시작하면 이 탭은 저장을 멈춤 (서로 10초마다 덮어쓰지 않게)
  var TAB = Math.random().toString(36).slice(2) + Date.now().toString(36), tabLost = false;
  function claimTab() { tabLost = false; ST.setTab(TAB); }
  function save() {
    if (!S || tabLost) return;
    S.lastSeen = Date.now();   // 늘 지금 (시계를 앞으로 돌렸다 되돌려도 미래 값에 묶이지 않음, 보상은 한 번에 2시간 상한)
    if (W) K.saveFog(S, W); ST.setSave(S);
    if (mode === 'play') ST.setTab(TAB);
  }
  window.addEventListener('storage', function (e) {
    if (e.key !== ST.tabKey || mode !== 'play' || tabLost) return;
    var o = null; try { o = JSON.parse(e.newValue || 'null'); } catch (er) { o = null; }
    if (!o || o.id === TAB) return;
    tabLost = true;
    openModal('tab', '<h2>다른 탭에서 하는 중이에요</h2><p>같은 캐릭터를 다른 탭(창)에서 열었어요. 저장이 서로 덮이지 않게 <b>이 탭은 저장을 멈췄어요.</b></p><p class="note">여기서 하려면 아래 버튼 → 다른 탭의 마지막 저장을 불러와 이어 가요.</p><div class="col"><button class="btn gold" data-a="here">여기서 이어하기</button></div>',
      function (r) { on(r, '[data-a=here]', function () { var sv = ST.getSave(); closeModal(); if (sv) { S = sv; claimTab(); startPlay(false); } else claimTab(); }); });
  });
  /** 방치 보상: 이어하기·새로고침 때, 그리고 탭으로 돌아올 때도 (꺼 둔 시간 = 지금 − lastSeen, 미래 lastSeen 은 지금으로) */
  function giveOffline() {
    var now = Date.now();
    if (!(S.lastSeen > 0) || S.lastSeen > now) { S.lastSeen = now; return; }
    var res = K.offline(S, (now - S.lastSeen) / 1000);
    save();   // 받은 즉시 lastSeen 을 지금으로 (새로고침을 거듭해도 두 번 못 받게)
    if (res) {
      var m = Math.floor(res.sec / 60), h = Math.floor(m / 60);
      openModal('offline', '<h2>버기가 쉬는 동안 🌙</h2><p class="bigt">' + (h ? h + '시간 ' : '') + (m % 60) + '분</p>' +
        '<p>「' + esc(res.region) + '」 근처에서 조금씩 모았어요.</p><p>✨ 경험치 +' + res.exp + (res.to > res.from ? ' (Lv ' + res.from + ' → ' + res.to + ')' : '') + '<br>🪙 골드 +' + res.gold + '</p>' +
        '<p class="note">꺼 둔 시간은 <b>최대 2시간</b>까지만 쌓여요' + (res.capped ? ' (이번엔 2시간으로 꽉 찼어요)' : '') + '. 장비·강화 재료는 사냥해야만 나와요.</p>' +
        '<div class="col"><button class="btn gold" data-a="ok">좋아요!</button></div>', function (r) { on(r, '[data-a=ok]', function () { closeModal(); checkPick(); }); });
      if (res.to > res.from) buildSkills();
    }
  }

  // ---------- 첫 화면 ----------
  function show(id) { ['scr-title', 'scr-class', 'hud'].forEach(function (s) { $(s).classList.toggle('on', s === id); }); if (id !== 'hud') startMenuAnim(); }
  function drawTitle() {
    var c = $('titleArt').getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 360, 230);
    c.fillStyle = 'rgba(94,156,74,.35)'; c.beginPath(); c.ellipse(180, 214, 170, 26, 0, 0, Math.PI * 2); c.fill();
    G.sprites.draw(c, 'buka', 40, 214, 0, 1, 1.1); G.sprites.draw(c, 'ybuggi', 322, 214, 0, 1, 1.1);
    var tt = performance.now() / 1000;
    G.heroes.draw(c, 'mage', 112, 210, { t: tt + 1.3, face: 1 }, 1.45); G.heroes.draw(c, 'fairy', 250, 210, { t: tt + 0.6, face: -1 }, 1.5); G.heroes.draw(c, 'knight', 180, 220, { t: tt }, 1.75);
  }
  // 첫 화면·직업 고르기: 세 캐릭터가 각자 대기 모션 (그 화면이 보일 때만 돌림)
  var menuRaf = 0;
  function menuAnim() {
    menuRaf = 0;
    var tOn = $('scr-title').classList.contains('on'), cOn = $('scr-class').classList.contains('on');
    if (!tOn && !cOn) return;
    if (tOn) drawTitle();
    if (cOn) paintClassCards();
    menuRaf = requestAnimationFrame(menuAnim);
  }
  function startMenuAnim() { if (!menuRaf) menuRaf = requestAnimationFrame(menuAnim); }
  function paintClassCards() {
    var tt = performance.now() / 1000;
    Array.prototype.forEach.call(document.querySelectorAll('#cards canvas[data-cls]'), function (cvc, i) {
      var g = cvc.getContext('2d'), id = cvc.dataset.cls; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 92, 120);
      g.fillStyle = 'rgba(126,174,106,.3)'; g.beginPath(); g.ellipse(46, 112, 36, 7, 0, 0, Math.PI * 2); g.fill();
      G.heroes.draw(g, id, 46, 112, { t: tt + i * 0.9 }, 98 / G.heroes.HEIGHT[id]);
    });
  }
  function refreshTitle() {
    var sv = ST.getSave();
    $('bCont').classList.toggle('hidden', !sv);
    if (sv) $('bCont').textContent = '이어하기 · ' + C.classes[sv.cls].name + ' Lv ' + sv.lv;
    $('tMute').textContent = AU.isMuted() ? '소리 끔' : '소리 켬';
    $('tShake').textContent = G.state.shake === 'on' ? '흔들림 켬' : '흔들림 끔'; $('tDark').textContent = DARK_N[G.state.dark]; $('tParts').textContent = PARTS_N[G.state.parts];
    $('verT').textContent = C.version + ' · 확률·보상 모두 화면에 공개 · 유료 요소 없음';
    drawTitle();
  }
  function goHub() {
    var b = this && this.classList ? this : $('homeT');
    if (b.classList) b.classList.add('press');
    save();
    G.home.press(function () { window.location.href = C.hubUrl; });
  }
  function toggleDark() { G.state.dark = { on: 'weak', weak: 'off', off: 'on' }[G.state.dark] || 'on'; ST.setDark(G.state.dark); }
  var PARTS_N = { on: '입자 켬', off: '입자 끔' };   // (v0.6.1) 다른 단추처럼 지금 상태를 보여 줌
  function toggleParts() { G.state.parts = G.state.parts === 'off' ? 'on' : 'off'; ST.setParts(G.state.parts); }
  function toggleShake() { G.state.shake = G.state.shake === 'on' ? 'off' : 'on'; ST.setShake(G.state.shake); if (G.state.shake === 'on') R.shake(2); }

  // ---------- 직업 고르기 ----------
  function classCards() {
    var box = $('cards'); box.innerHTML = '';
    ['knight', 'mage', 'fairy'].forEach(function (id) {
      var c = C.classes[id], b = document.createElement('button'); b.className = 'ccard';
      var hp = Math.min(100, c.hp[0] / 1.4), atk = Math.min(100, c.atk[0] / c.aspd * 4.2), rng = Math.min(100, c.range / 1.8), spd = Math.min(100, (c.spd - 90) * 1.9);
      b.innerHTML = '<canvas width="184" height="240"></canvas><div><h3>' + c.icon + ' ' + c.name + '</h3><p>' + esc(c.desc) + '</p><div class="st">' +
        '<span>체력</span><i style="--v:' + hp + '%"></i><span>공격</span><i style="--v:' + atk + '%"></i><span>사거리</span><i style="--v:' + rng + '%"></i><span>빠르기</span><i style="--v:' + spd + '%"></i></div>' +
        '<div class="skl" style="font-size:11px;font-weight:700;color:#5A4A3A;margin-top:3px">스킬 7개 중 4개를 골라 끼워요: ' + C.skillSets[id].slice(0, 4).map(function (s) { return C.skills[s].name; }).join(' · ') + ' …</div></div>';
      box.appendChild(b);
      b.querySelector('canvas').dataset.cls = id;
      b.addEventListener('click', function () { AU.unlock(); AU.click(); pickClass(id); });
    });
  }
  function pickClass(id) {
    var sv = ST.getSave();
    function go() { S = K.newChar(id, Date.now()); ST.setSave(S); startPlay(true); }
    if (sv) confirmBox('지금 모험(' + C.classes[sv.cls].name + ' Lv ' + sv.lv + ')이 지워지고 새로 시작해요.', '새로 시작', go); else go();
  }

  // ---------- 플레이 시작 ----------
  function startPlay(fresh) {
    W = K.newWorld(S, (Date.now() & 0xffffff) | 1);
    if (G.art && G.art.mobSprite && !startPlay.baked) { startPlay.baked = 1; Object.keys(C.mobs).forEach(function (k) { G.art.mobSprite(k); }); }   // v0.4 몬스터 그림을 미리 구워 둠 (처음 만날 때 끊김 없음)
    R.resetCam(); G.inv.close(); mode = 'play'; show('hud'); buildSkills(); last = performance.now(); acc = 0;
    if (fresh || !ST.isOnboarded()) { $('help').classList.remove('hidden'); helpT = 9; }
    claimTab();
    if (!fresh) giveOffline();
    save();
  }

  // ---------- HUD ----------
  var skEls = [$('sk0'), $('sk1'), $('sk2'), $('sk3')], glyph = { dash: '➶', whirl: '◎', wall: '▣', quake: '✸', roar: '♥', fireball: '●', frost: '❄', spring: '◇', meteor: '★', chain: 'ϟ', spirit: '✿', triple: '⋔', windstep: '↯', rain: '⇣', bigspirit: '❀', bash: '⛊', blades: '✣', icespear: '➹', orb: '✪', vine: '❦', pierce: '➵' };
  function hudCd(b, cd, full) {
    b.querySelector('.cd').style.background = cd > 0 ? 'conic-gradient(rgba(6,4,10,.72) ' + (cd / full * 360) + 'deg, transparent 0)' : 'transparent';
    b.querySelector('.cdt').textContent = cd > 0 ? Math.ceil(cd) : '';
  }
  function buildSkills() {
    var U = C.ult[S.cls], D = C.dodge[S.cls];
    $('skU').querySelector('.g').textContent = S.cls === 'knight' ? '✷' : S.cls === 'mage' ? '✺' : '❂'; $('skU').querySelector('.nm').textContent = U.name; $('skU').setAttribute('aria-label', U.name + ': ' + U.desc + ' (쿨 ' + U.cd + '초)'); $('skU').title = U.name + ' (T) — ' + U.desc;
    $('skD').querySelector('.g').textContent = S.cls === 'mage' ? '✧' : '»'; $('skD').querySelector('.nm').textContent = D.name; $('skD').setAttribute('aria-label', D.name + ' (쿨 ' + D.cd + '초)'); $('skD').title = D.name + ' (Space)';
    var sl = K.slots(S);
    skEls.forEach(function (b, i) {
      var s = sl[i]; b.classList.toggle('hidden', !s);
      if (s) { b.querySelector('.g').textContent = glyph[s.id] || '✦'; b.querySelector('.nm').textContent = C.skills[s.id].name + (s.up ? '+' + s.up : ''); b.setAttribute('aria-label', C.skills[s.id].name + ': ' + C.skills[s.id].desc); b.title = C.skills[s.id].name + ' (' + 'QWER'[i] + (i === rmbSlot ? ' · 오른클릭' : '') + ') — ' + C.skills[s.id].desc; }
    });
  }
  function updHud() {
    var st = K.stats(S), p = W.p, need = C.expNeed(S.lv);
    $('hLv').textContent = S.lv; $('hCls').textContent = C.classes[S.cls].name;
    $('hHp').style.height = Math.max(0, p.hp / st.hp * 100) + '%'; $('hHpT').textContent = Math.ceil(p.hp) + ' / ' + st.hp;
    $('hMp').style.height = Math.max(0, p.mp / st.mp * 100) + '%'; $('hMpT').textContent = Math.floor(p.mp) + ' / ' + st.mp;
    $('hGold').textContent = S.gold; $('hMats').textContent = S.mats;
    var ri = K.regionAt(p.x, p.y); $('hReg').textContent = ri === 6 ? '마을' : C.regions[ri] ? C.regions[ri].name : '';
    var ef = S.lv >= C.maxLv ? 100 : S.exp / need * 100; $('hExp').style.width = ef + '%'; $('hExpT').textContent = S.lv >= C.maxLv ? '최고 레벨!' : 'EXP ' + ef.toFixed(1) + '%  (' + Math.floor(S.exp) + ' / ' + need + ')';
    $('pHpN').textContent = S.pots.hp + S.pots.hpL; $('pMpN').textContent = S.pots.mp; $('pHp').classList.toggle('auto', S.autoPot);
    $('pBufN').textContent = S.pots.haste + S.pots.brave; $('pMorN').textContent = S.scrolls.morph; $('pHomeN').textContent = S.scrolls.home; $('pCapN').textContent = S.scrolls.cap || 0;
    $('pMor').classList.toggle('off', !S.scrolls.morph); $('pHome').classList.toggle('off', !S.scrolls.home); skEls[rmbSlot].classList.add('rm');
    var bt0 = Math.max(S.buff.haste, S.buff.brave, S.buff.morph); $('pBufT').textContent = bt0 > 0 ? (S.buff.haste > 0 ? '🍃' : '') + (S.buff.brave > 0 ? '🔥' : '') + (S.buff.morph > 0 ? '🎭' : '') + Math.ceil(bt0 / 60) + '분' : '';
    atkRef = st.atk;
    hudCd($('skU'), p.ultCd, C.ult[S.cls].cd); $('skU').classList.toggle('ready', p.ultCd <= 0);
    hudCd($('skD'), p.dgCd, C.dodge[S.cls].cd);
    var sl = K.slots(S);
    skEls.forEach(function (b, i) {
      var s = sl[i]; if (!s) return;
      var cd = p.cd[i], full = K.skillCd(s), sk = C.skills[s.id];
      b.querySelector('.cd').style.background = cd > 0 ? 'conic-gradient(rgba(6,4,10,.72) ' + (cd / full * 360) + 'deg, transparent 0)' : 'transparent';
      b.querySelector('.cdt').textContent = cd > 0 ? Math.ceil(cd) : '';
      b.classList.toggle('nomp', p.mp < sk.mp);
    });
    // 다음 목표 한 줄 (+ 화면에 방향 화살표: R.frame 의 ui.goal)
    curGoal = K.nextGoal(S, W);
    var ge = $('goal'); if (ge.textContent !== curGoal.text) ge.textContent = curGoal.text;
    // 쉼터·도전의 돌 버튼
    var cn = K.campNear(W), act = $('bAct');
    if (p.dead <= 0 && cn >= 0 && !W.arena) { act.classList.remove('hidden'); act.textContent = cn === 0 ? '🏡 마을: 상점·강화' : '🏕 쉼터: 상점·강화'; act.dataset.a = 'camp'; }
    else if (p.dead <= 0 && K.stoneNear(W) && !W.arena) { act.classList.remove('hidden'); act.textContent = '⚔ 오늘의 보스'; act.dataset.a = 'stone'; }
    else if (K.dgNear(W) >= 0) { var dgi = K.dgNear(W), dge = K.dgEntrances()[dgi]; act.classList.remove('hidden'); act.textContent = (dge.kind === 'ch' ? '⏳ ' : '⛏ ') + dge.name; act.dataset.a = 'dg'; act.dataset.i = dgi; }
    else act.classList.add('hidden');
    // 보스 예고 시계·오늘의 보스 시간
    var bt = $('bossT');
    if (W.boss.state === 'warn') { bt.classList.remove('hidden'); bt.style.top = ''; bt.textContent = '⚠ ' + C.mobs[C.regions[W.boss.region].boss].name + '까지 ' + Math.max(0, Math.ceil(W.bossT[W.boss.region])) + '초'; }
    else if (W.boss.state === 'alive') { bt.classList.remove('hidden'); bt.textContent = '보스가 떠나기까지 ' + Math.max(0, Math.ceil(W.boss.t)) + '초'; bt.style.top = (R.fx.popup ? 260 : 182) + 'px'; }
    else bt.classList.add('hidden');
    var at = $('arenaT');
    if (W.arena) { at.classList.remove('hidden'); at.textContent = '⏱ ' + Math.ceil(W.arena.t) + '초 · 돌에서 너무 멀어지면 포기'; } else at.classList.add('hidden');
  }

  // ---------- 입력 (PC 전용: 마우스 + 키보드) ----------
  // 왼클릭 = 그곳으로 걷기 / 몬스터 클릭 = 그 몬스터에게 다가가 공격 (누르고 있으면 커서 쪽으로 계속 걸음)
  // 오른클릭 = 🖱 스킬 (기본 Q 칸, 스킬 칸에 오른클릭해 바꿈) · 스킬은 커서 쪽으로 조준 · Shift = 제자리
  var capWant = 0, mouse = { sx: -1, sy: -1, in: false }, lmb = false, lmbT = 0, focusId = 0, hoverId = 0, rmbSlot = 0, tabOn = false, altOn = false;
  function mouseWorld() { var c = R.cam(); return { x: c.x + mouse.sx, y: c.y + mouse.sy }; }
  function mobAt(wx, wy) {
    if (!W) return null; var best = null, bd = 1e9;
    for (var i = 0; i < W.mobs.length; i++) { var o = W.mobs[i]; if (o.hp <= 0) continue; var r = C.mobs[o.type].r, d = K.dist(wx, wy, o.x, o.y - r); if (d < r * 1.6 + 12 && d < bd) { bd = d; best = o; } }
    return best;
  }
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  cv.addEventListener('pointermove', function (e) { var pt = toLogical(e); mouse.sx = pt.x; mouse.sy = pt.y; mouse.in = true; });
  cv.addEventListener('pointerleave', function () { mouse.in = false; lmb = false; });
  cv.addEventListener('pointerdown', function (e) {
    AU.unlock(); var pt = toLogical(e); mouse.sx = pt.x; mouse.sy = pt.y; mouse.in = true;
    if (mode !== 'play' || modalOpen || !W || G.inv.isOpen()) return;
    if (helpT > 0) helpT = Math.min(helpT, 1.5);
    if (e.button === 2) { qSkill = rmbSlot; return; }
    if (e.button !== 0) return;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
    var m = mouseWorld(), mob = mobAt(m.x, m.y);
    lmb = true; lmbT = performance.now(); clickTo = null;
    capWant = 0;
    if (mob) { focusId = mob.id; if (mob.subT > 0 && (S.scrolls.cap || 0) > 0) { capWant = mob.id; toast('⛓ 봉인 가능 — 다가가서 격리해요 (X)', 'capw', 1400); } } else { focusId = 0; if (!keys.shift) clickTo = m; }   // v0.6 무력화 몹을 누르면 때리지 않고 다가가 봉인
  });
  function lmbUp(e) { if (e.button === 0 || e.type === 'pointercancel') lmb = false; }
  cv.addEventListener('pointerup', lmbUp); cv.addEventListener('pointercancel', lmbUp);
  skEls.forEach(function (b, i) {
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); AU.unlock(); if (e.button === 2) { rmbSlot = i; skEls.forEach(function (x, j) { x.classList.toggle('rm', j === i); }); toast('🖱 오른클릭 = 「' + (K.slots(S)[i] ? C.skills[K.slots(S)[i].id].name : '빈 칸') + '」', 'rmb'); return; } qSkill = i; });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  $('bSkills').addEventListener('click', function () { AU.click(); $('bSkills').classList.remove('new'); openSkills(); });
  $('pHp').addEventListener('pointerdown', function (e) { e.preventDefault(); qPot = 'hp'; });
  $('pMp').addEventListener('pointerdown', function (e) { e.preventDefault(); qPot = 'mp'; });
  $('pBuf').addEventListener('pointerdown', function (e) { e.preventDefault(); qPot = 'buff'; });
  $('pMor').addEventListener('pointerdown', function (e) { e.preventDefault(); qScroll = 'morph'; });
  $('pHome').addEventListener('pointerdown', function (e) { e.preventDefault(); qScroll = 'home'; });
  $('bCodex').addEventListener('click', function () { AU.click(); openCodex(); });
  $('pCap').addEventListener('pointerdown', function (e) { e.preventDefault(); qScroll = 'cap'; });
  $('skU').addEventListener('pointerdown', function (e) { e.preventDefault(); AU.unlock(); qUlt = true; });
  $('skD').addEventListener('pointerdown', function (e) { e.preventDefault(); AU.unlock(); qDodge = true; });
  $('bFull').addEventListener('click', toggleFull);
  $('bChar').addEventListener('click', function () { AU.click(); openChar(); });
  function toggleFull() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (er) { /* 무시 */ } }
  // 키 판정은 물리 키(e.code) 기준: 한/영이 한글이어도 Q(ㅂ)·I(ㅑ) 등이 그대로 동작. 입력 칸 타이핑은 건드리지 않음.
  var CODE_K = { Space: ' ', ShiftLeft: 'shift', ShiftRight: 'shift', AltLeft: 'alt', AltRight: 'alt', Tab: 'tab', Escape: 'escape', Enter: 'enter', ControlLeft: 'control', ControlRight: 'control' };
  function keyOf(e) {
    var c = e.code || '';
    if (/^Key[A-Z]$/.test(c)) return c.charAt(3).toLowerCase();
    if (/^(Digit|Numpad)[0-9]$/.test(c)) return c.charAt(c.length - 1);
    if (CODE_K[c]) return CODE_K[c];
    if (/^Arrow/.test(c)) return c.toLowerCase();
    return String(e.key || '').toLowerCase();
  }
  function typing(e) { var t = e.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); }
  G.keyOf = keyOf;
  window.addEventListener('keydown', function (e) {
    if (typing(e)) return;
    var k = keyOf(e); keys[k] = true; AU.unlock();
    if (k === 'tab' || k === 'alt') e.preventDefault();
    if (mode !== 'play') return;
    if (G.inv.isOpen() && !modalOpen) {   // 장비·캐릭터 창이 열려 있으면 창 키만
      if (k === 'escape') G.inv.close(); else if (k === 'i' || k === 'b') G.inv.toggle('bag'); else if (k === 'c') G.inv.toggle('char'); else G.inv.key(k);
      return;
    }
    if (k === 'escape') { if (modalOpen) { if (modalKind !== 'pick') closeModal(); } else openPause(); return; }
    if (modalOpen) { if ((k === 'i' && modalKind === 'bag') || (k === 'c' && modalKind === 'char') || (k === 'k' && modalKind === 'skills') || (k === 'm' && modalKind === 'map') || (k === 'j' && modalKind === 'codex')) closeModal(); return; }
    if (e.repeat && k !== 'tab' && k !== 'alt') return;
    var sk = { q: 0, w: 1, e: 2, r: 3 }[k]; if (sk != null) qSkill = sk;
    if (k === 't') qUlt = true; if (k === ' ') { e.preventDefault(); qDodge = true; }
    if (k === '1') qPot = 'hp'; if (k === '2') qPot = 'mp'; if (k === '3') qPot = 'buff'; if (k === '4') qScroll = 'morph';
    if (k === 'h') qScroll = 'home'; if (k === 'g') qScroll = 'tele'; if (k === 'x') qScroll = 'cap'; if (k === 'j') openCodex();
    if (k === 'i' || k === 'b') { bagSel = -1; openBag(); } if (k === 'c') openChar(); if (k === 'k' || k === 'u') { $('bSkills').classList.remove('new'); openSkills(); } if (k === 'm' || k === 'n') openMap();
    if (k === 'o') { AU.toggleMute(); toast(AU.isMuted() ? '소리 끔' : '소리 켬', 'm'); }
    if (k === 'tab') tabOn = true; if (k === 'alt') altOn = true;
    if (k === 'f') { var a = $('bAct'); if (!a.classList.contains('hidden')) a.click(); }
  });
  window.addEventListener('keyup', function (e) { if (typing(e)) return; var k = keyOf(e); keys[k] = false; if (G.inv.isOpen()) G.inv.keyUp(k); if (k === 'tab') tabOn = false; if (k === 'alt') { altOn = false; e.preventDefault(); } });
  window.addEventListener('blur', function () { keys = {}; lmb = false; tabOn = false; altOn = false; });
  function inputVec() {
    var x = (keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0), y = (keys.arrowdown ? 1 : 0) - (keys.arrowup ? 1 : 0);
    if (x || y) { clickTo = null; focusId = 0; capWant = 0; var l = Math.sqrt(x * x + y * y); return { mx: x / l, my: y / l }; }
    if (keys.shift) return { mx: 0, my: 0 };
    // 왼쪽 누르고 있기: 커서 쪽으로 계속 걸음 (몬스터를 눌렀으면 그 몬스터는 코어가 다가가 때림)
    if (lmb && !focusId && mouse.in && performance.now() - lmbT > 120) { var m = mouseWorld(), dx = m.x - W.p.x, dy = m.y - W.p.y, d = Math.sqrt(dx * dx + dy * dy); clickTo = null; if (d > 14) return { mx: dx / d, my: dy / d }; return { mx: 0, my: 0 }; }
    if (clickTo) { var dx2 = clickTo.x - W.p.x, dy2 = clickTo.y - W.p.y, d2 = Math.sqrt(dx2 * dx2 + dy2 * dy2); if (d2 < 10) clickTo = null; else return { mx: dx2 / d2, my: dy2 / d2 }; }
    return { mx: 0, my: 0 };
  }
  // 캐릭터 창 (C): 능력치 · 기록
  function openChar() { if (modalOpen) return; G.inv.toggle('char'); }
  function openCharOld() {
    if (modalOpen && modalKind !== 'char') return;
    var st = K.stats(S), c = C.classes[S.cls], pc = function (v) { return Math.round(v * 1000) / 10 + '%'; };
    var rows = [['공격', st.atk], ['방어', st.def], ['체력', st.hp], ['마나', st.mp], ['공격 간격', st.aspd.toFixed(2) + '초'], ['걷기', Math.round(st.spd)], ['피하기', pc(st.evade)], ['치명타', pc(C.crit + (st.crit || 0))], ['스킬 위력', '+' + pc(st.skDmg || 0)], ['대기시간 줄임', pc(st.cdr || 0)], ['초당 체력 회복', st.hpRegen.toFixed(1)], ['골드 더 얻기', '+' + pc(st.gold || 0)]];
    var html = '<h2>' + c.name + ' · Lv ' + S.lv + '</h2><p style="text-align:center" class="note">전투력 <b>' + K.power(S) + '</b></p><div class="cmp">' + rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>' +
      '<h3>기록</h3><div class="cmp"><div><span>처치</span><b>' + S.stats.kills + '</b></div><div><span>대장</span><b>' + S.stats.bossKills + '</b></div><div><span>던전 클리어</span><b>' + S.stats.dgClear + ' / ' + S.stats.dgTry + '</b></div><div><span>「' + C.dungeon.ch.name + '」 최고</span><b>' + (S.stats.chBest ? K.fmtT(S.stats.chBest) : '—') + '</b></div><div><span>최고 강화</span><b>+' + K.bestEnh(S) + '</b></div></div>' +
      '<div class="col"><button class="btn" data-a="close">닫기 (C)</button></div>';
    openModal('char', html, function (r) { on(r, '[data-a=close]', closeModal); });
  }
  G.ui = G.ui || {};


  // ---------- 사건 → 효과 ----------
  var regionNames = function (ri) { return ri === 6 ? C.town.name : C.regions[ri].name; };
  function onEvents(ev) {
    var nHit = 0; for (var h0 = 0; h0 < ev.length; h0++) if (ev[h0].k === 'hit' || ev[h0].k === 'kill') nHit++;
    var busy = nHit > 5 || crowdN > 25;   // v0.4 무리 사냥: 글자를 줄여 화면이 보이게 (치명타·정예만 숫자)
    hitStop = 0; hitIds.length = 0; killCs.length = 0; var aoeN = 0;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      switch (e.k) {
        case 'hit':
          if (e.id) { hitIds.push(e.id); var hm0 = K.mobById ? K.mobById(W, e.id) : null; if (hm0) hm0.hitAt = performance.now(); }
          R.dmg(e.x + (Math.random() - 0.5) * 12, e.y - (e.crit ? 6 : 0), e.v, e.crit);   // v0.5 숫자: 동시에 8개까지, 나머지는 「×N 합계」 한 줄
          if (e.aoe) aoeN++;
          if (e.crit) { R.burst(e.x, e.y, '#FFE38A', 9, 120, 0.35); R.ring(e.x, e.y, 26, '#FFE38A', 0.22, 3); hitStop = Math.max(hitStop, 0.07); if (R.flash()) { AU.boomLow(1); G.lastAccent = { k: 'crit', at: performance.now() }; } }   // (v0.6.1) 치명타 = 멈춤은 그대로(≤50ms) · 저음 한 겹 + 1프레임 흰 번쩍임
          else if (S.cls === 'knight') hitStop = Math.max(hitStop, 0.035);
          R.spark(e.x, e.y, S.cls); AU.hit(e.crit);
          if (e.crit || e.big || e.boss) { if (sndT.thud <= 0) { AU.thud(e.crit || e.boss); sndT.thud = 0.09; } if (e.crit && (e.big || e.boss)) R.shake(1.2); }
          else if (S.cls === 'knight' && sndT.thud <= 0) { AU.thud(false); sndT.thud = 0.12; }
          break;
        case 'miss': R.text(e.x, e.y, '피함!', '#C8F5A0', 12); break;
        case 'hurt': R.text(e.x, e.y, '-' + e.v, '#FF8A7A', 14); AU.hurt(); if (e.big) R.shake(2); break;
        case 'swing': R.fx.arcs.push({ x: e.x, y: e.y, a: Math.atan2(e.ty - e.y, e.tx - e.x), t: 0 }); AU.swing(); break;
        case 'shoot': AU.shoot(S.cls === 'mage'); break;
        case 'cast': AU.cast(e.id); if (e.id === 'frost' || e.id === 'icespear') AU.ice(); R.text(e.x, e.y - 60, C.skills[e.id].name, '#FFF7E6', 12, 0.9, 16); if (e.r) R.ring(e.x, e.y, e.r * 1.6, '#FFF7E6', 0.35, 3);
          R.circle(e.x, e.y, S.cls === 'mage' ? 46 : 34, S.cls === 'mage' ? '#B79CFF' : S.cls === 'knight' ? '#FFE38A' : '#9CF0B0', 0.7); break;
        case 'boom': R.blast(e.x, e.y, e.r, e.color, e.big); AU.boom(e.big); if (e.big) R.shake(1); break;
        case 'meteor': R.circle(e.x, e.y, (e.r || 60) * 1.1, '#FF9A5A', 0.9); break;
        case 'chain': R.fx.chains.push({ x: e.x, y: e.y, pts: e.pts, t: 0 }); break;
        case 'rainTick': R.burst(e.x, e.y - 30, '#F2E28A', 8, 60, 0.3); break;
        case 'split': { var ds = C.mobs[e.type]; R.burst(e.x, e.y - ds.r, '#7DD65A', 18, 150, 0.5, 40); R.ring(e.x, e.y, 46, '#7DD65A', 0.4, 4); R.text(e.x, e.y - ds.r * 2.6 - 24, '갈라졌다!', '#7DD65A', 12, 0.9, 30); break; }
        case 'eshield': R.ring(e.x, e.y - e.r, e.r * 2.2, '#B48CFF', 0.4, 4); break;
        case 'kill': {
          var d = C.mobs[e.type];
          if (e.cont) { R.shards(e.x, e.y - d.r, e.boss ? 40 : 22); R.ring(e.x, e.y, 80, '#B8D6FF', 0.6, 4); R.circle(e.x, e.y, d.r * 1.6, '#DDEBFF', 0.6); combo.n++; combo.t = 3; break; }
          R.corpse(e, d, W.p);   // 날아가며 터지는 몸 + 젤리 조각 (v0.6: 0.1초 공격 반대 방향으로 밀림)
          var kc = R.fx.corpses[R.fx.corpses.length - 1]; if (kc) { kc.big = !!(e.boss || e.elite); kc.holdMs = kc.big ? C.look.killStop.big : C.look.killStop.norm; killCs.push(kc); }   // (v0.6) 처치 멈춤 차등: 정예·대장 50ms / 일반 25ms (몸 그림만)
          if (e.boss || e.elite) R.killPulse();   // 가장자리 어둠 조였다 풀기 + 횃불 깜박
          R.burst(e.x, e.y - d.r, C.mood && C.mood.on ? C.mood.ink[1] : d.color, e.boss ? 40 : e.elite ? 24 : 10, e.boss ? 200 : 130, e.boss ? 0.9 : 0.5, 40);
          killN++;
          combo.n++; combo.t = 3; if (combo.n > combo.best) combo.best = combo.n;
          if ([10, 25, 50, 100, 200].indexOf(combo.n) >= 0) { R.banner(['', '', '우르르 ', '쓸어 담기 ', '폭풍 사냥 ', '전설의 사냥 '][[0, 0, 10, 25, 50, 100].indexOf(combo.n) + 1 || 5] + combo.n + '연속!', '#FFD23F', 1.6); AU.success(); }
          if (e.elite) { R.text(e.x, e.y - d.r * 2.6 - 12, '정예 쓰러뜨림!', '#FF9AE0', 13, 1.2, 30); R.ring(e.x, e.y, 70, '#FF9AE0', 0.5, 4); }
          if (e.exp && (!busy || e.elite || e.boss)) R.text(e.x, e.y - d.r * 2 - 8, '+' + e.exp + ' EXP', '#FFE38A', 11, 1, 26);
          for (var f = 0; f < Math.min(4, 1 + (e.gold > 0 ? 2 : 0)); f++) R.fly(e.x, e.y - 8, P.gold, 'gold');
          if (e.mats) { for (var m = 0; m < Math.min(5, e.mats); m++) R.fly(e.x, e.y - 8, '#9FE7FF', 'mat'); toast('💎 반짝돌 +' + e.mats, 'mat'); }
          if (e.hook === 2) { R.banner('매복 대장을 쓰러뜨렸다 — 빛기둥을 주워요', '#FFD23F', 2.4); }
          AU.kill(); var kn = performance.now(); if (kn - killSemi.t > C.look.killSemi.gap * 1000) killSemi.n = 0; killSemi.t = kn; killSemi.last = Math.min(C.look.killSemi.max, killSemi.n++); if (sndT.low <= 0) { AU.killLow(d.fx === 'bone', killSemi.last); sndT.low = 0.06; } if (e.gold) setTimeout(AU.coin, 300);   // v0.6 연속 처치: 낮은 처치음 반음씩 (최대 +7, 1.5초 끊기면 처음)
          break;
        }
        case 'lvup': R.lvup(e.lv); AU.lvup(); toast('🎉 Lv ' + e.lv + '! 체력·공격·방어가 올랐어요', 'lv'); buildSkills(); break;
        case 'pick': break;
        case 'skillNew': R.banner('✨ 새 스킬 「' + C.skills[e.id].name + '」' + (e.auto ? ' — 빈 칸에 끼웠어요' : ' — 스킬 창(✦)에서 바꿔 끼워요'), '#FFE38A', 3); buildSkills(); $('bSkills').classList.add('new'); break;
        case 'line': R.beam(e); break;
        case 'bash': R.ring(e.x + Math.cos(e.a) * 40, e.y - 10 + Math.sin(e.a) * 20, 50, '#FFE38A', 0.3, 5); R.burst(e.x + Math.cos(e.a) * 40, e.y - 16, '#FFF7E6', 10, 160, 0.3); hitStop = Math.max(hitStop, 0.06); break;
        case 'vine': R.circle(e.x, e.y, e.r, '#7ED957', 0.8); R.burst(e.x, e.y - 10, '#7ED957', 16, 120, 0.5, 60); break;
        case 'unlock': toast('🗺 이제 「' + C.regions[e.region].name + '」(권장 Lv' + C.regions[e.region].lv[0] + '~)에 도전할 만해요', null, 3600); break;
        case 'region': {
          if (e.r === 6) R.popup(C.town.name, '상점 · 강화소 · 오늘의 보스', P.ink);
          else { var rg = C.regions[e.r]; R.popup(rg.name, '권장 Lv ' + rg.lv[0] + '~' + rg.lv[1] + (rg.fx === 'slow' ? ' · 모래라 조금 느려요' : rg.fx === 'slip' ? ' · 얼음이 미끄러워요' : rg.fx === 'lava' ? ' · 용암 조심!' : rg.fx === 'dark' ? ' · 어두워요' : ''), P.ink, e.first && !e.initial); }
          AU.region(); if (AU.ambRegion) AU.ambRegion(e.r); break;
        }
        case 'pot': AU.pot(); R.ring(e.x, e.y - 20, 40, /hp/.test(e.kind) ? '#E25A4E' : e.kind === 'mp' ? '#4E86E2' : '#7ED957', 0.4, 3);
          if (!/hp|mp/.test(e.kind)) toast(e.kind.split('+').map(function (b) { return C.shop[b].icon + ' ' + C.shop[b].name; }).join(' · ') + ' 3분!', 'buf'); break;
        case 'loot': { var lg = C.gear.grades[e.it.grade]; R.ring(e.x, e.y - 20, 30, lg.color, 0.35, 3); AU.coin();
          toast('<span style="color:' + lg.color + ';text-shadow:0 1px 0 #2B2118">' + lg.name + '</span> ' + esc(K.itemName(S, e.it)) + ' 주웠어요' + (K.itemScore(e.it, S.cls) > K.itemScore(S.gear[K.slotKey(S, e.it)], S.cls) ? ' <b style="color:#2E9E4A">▲ 더 좋아요</b>' : ''), null, 3000); break; }
        case 'ult':
          AU.cast('meteor'); R.text(e.x, e.y - 150, C.ult[e.cls].name + '!', '#FFD8F0', 20, 1.1, 24);
          AU.boomLow(4); R.flash(); G.lastAccent = { k: 'ult', at: performance.now() };   // (v0.6.1) 궁극기 = 저음 한 겹 + 1프레임 흰 번쩍임 (흔들림 끔이면 번쩍임 없음)
          if (e.cls === 'knight') { R.circle(e.x, e.y, e.r * 0.9, '#FFE38A', 0.55); R.blast(e.x, e.y, e.r * 0.55, '#FFF7E6', true); R.slash(e.x, e.y, e.r * 0.7); hitStop = Math.max(hitStop, 0.08); }
          else if (e.cls === 'mage') R.circle(e.x, e.y, 60, '#B79CFF', 0.9);
          else R.circle(e.x, e.y, e.r * 0.8, '#9CF0B0', 0.8);
          break;
        case 'ultHit':
          if (e.cls === 'mage') { R.circle(e.x, e.y, e.r, '#B79CFF', 0.7); R.blast(e.x, e.y, e.r * 0.7, '#C9B5FF', true); R.burst(e.x, e.y - 30, '#FFF7E6', 26, 260, 0.8, 60); hitStop = Math.max(hitStop, 0.08); }
          else { R.gust(e.x, e.y, e.r); }
          AU.boom(e.cls === 'mage'); break;
        case 'dodge': R.afterimage(e); if (e.cls === 'mage') { AU.blink(); R.ring(e.x, e.y, 40, '#9A6BFF', 0.35, 4); R.burst(e.x, e.y - 30, '#6A3CFF', 12, 160, 0.4); } else AU.cast('dash'); break;
        case 'noMp': toast('마나가 모자라요', 'nmp', 900); break;
        case 'chainBoom':   // 먹불 번짐: 검보라 먹불이 터지며 옆으로 번짐 (깊을수록 더 짙게)
          R.blast(e.x, e.y - 8, e.r * 0.8, e.d > 2 ? '#3A1060' : '#6A2CC8', e.d <= 1);
          if (R.fx.parts.length < 200) R.burst(e.x, e.y - 14, e.d > 1 ? '#B070FF' : '#E0B0FF', 6, 150, 0.4);
          if (sndT.boom <= 0) { AU.boomLow(e.n + e.d); sndT.boom = 0.12; }
          chainN++; break;
        case 'sigil': toast('🔻 인장석 +1 (모두 ' + e.n + ') · 강화소에서 옵션 다시 굴리기', 'sig', 1800); R.ring(e.x, e.y - 10, 30, '#E04A5A', 0.5, 3); break;
        case 'alert': R.banner('⚠ 격리 경보 ' + C.alert[e.n - 1].name, C.alert[e.n - 1].col, 2.4); AU.elite(); break;
        case 'orb': R.ring(e.x, e.y - 20, 22, e.kind === 'hp' ? '#FF6A7A' : '#6AA8FF', 0.3, 3); AU.coin(); break;
        case 'land': {   // v0.5 드롭 신호 3겹: 색 → +소리 → +빛기둥 (일반 조용 · 희귀 작은 소리 · 영웅 소리+짧은 빛기둥 · 전설 전용 소리+긴 빛기둥+0.1초 정지)
          var gq = C.gear.grades[e.grade];
          if (e.grade >= 1) R.ring(e.x, e.y, 26 + e.grade * 8, gq.color, 0.4 + e.grade * 0.1, 3);
          if (e.grade === 1 && sndT.d1 <= 0) { AU.drop1(); sndT.d1 = 0.15; }
          else if (e.grade === 2 && sndT.d2 <= 0) { AU.drop2(); sndT.d2 = 0.3; R.banner('✨ ' + gq.name + ' 장비!', gq.color, 1.6); }
          else if (e.grade >= 3) { AU.dropLegend(); freezeAll(100); R.ring(e.x, e.y, 90, gq.color, 0.9, 5); R.burst(e.x, e.y - 30, gq.color, 26, 220, 0.9, 80); R.banner('★ ' + gq.name + ' 장비가 떨어졌다!', gq.color, 2.6); }
          break;
        }
        case 'hookWarn': R.hookWarn(e.t, C.hook.r); R.banner('⚠ 발밑이 갈라진다 — 둘러싸인다!', '#E0242A', 1.4); AU.elite(); AU.ambTension && AU.ambTension(1); break;
        case 'hook':
          e.pts.forEach(function (q) { R.burst(q[0], q[1] - 10, '#2A2233', 8, 140, 0.5, 30); R.ring(q[0], q[1], 30, '#E0242A', 0.4, 3); });
          R.ring(e.ex, e.ey, 60, '#FF3A2A', 0.6, 5); R.shake(1.5); AU.boomLow(6);
          R.banner('⚡ 포위! T — 「' + C.ult[S.cls].name + '」 로 한꺼번에 쓸어버려요', '#FFB04A', 3.2); ultHinted = true; break;
        case 'scroll': R.ring(e.x, e.y - 20, 50, '#9FE7FF', 0.5, 4); R.burst(e.x, e.y - 20, '#9FE7FF', 16, 140, 0.6); R.resetCam(); R.ring(e.tx, e.ty - 20, 60, '#9FE7FF', 0.6, 4); R.burst(e.tx, e.ty - 20, '#FFF7E6', 18, 120, 0.7); AU.region();
          toast(C.shop[e.kind].icon + ' ' + C.shop[e.kind].name + '!', 'scr'); break;
        case 'noScroll': toast(e.why === 'town' ? '마을에선 바람길이 안 열려요' : e.why === 'morph' ? '먼저 몬스터를 하나 잡아야 흉내 낼 수 있어요' : e.why === 'morphLv' ? '마지막에 잡은 몬스터가 Lv' + e.lv + ' 이라 아직 못 흉내 내요' : e.why === 'dg' ? '던전 안에선 바람길이 안 열려요' : e.why === 'cap' ? '⛓ 곁에 무력화된 이상체가 없어요' : '오늘의 보스와 싸우는 중엔 못 써요', 'nsc'); break;
        case 'morph': R.burst(e.x, e.y - 24, '#FF9AE0', 24, 160, 0.6); R.ring(e.x, e.y - 20, 50, '#FF9AE0', 0.5, 4); R.circle(e.x, e.y, 44, '#FF9AE0', 0.7); AU.lvup(); toast('🎭 ' + C.mobs[e.type].name + ' 흉내 5분! 걷기·공격이 빨라져요', 'mor', 2600); break;
        case 'unmorph': R.burst(e.x, e.y - 24, '#FFF7E6', 14, 120, 0.5); toast('🎭 흉내가 풀렸어요', 'mor'); break;
        case 'dead': AU.dead(); break;
        case 'subdue': { var sd = C.mobs[e.type]; R.ring(e.x, e.y, sd.r * 2.4, '#B8D6FF', 0.7, 5); R.text(e.x, e.y - sd.r * 2.6 - 14, '무력화!', '#B8D6FF', 15, 1.4, 30); hitStop = Math.max(hitStop, 0.1); AU.horn && AU.success();
          R.banner('⛓ ' + e.code + ' 무력화 — ' + ((S.scrolls.cap || 0) > 0 ? 'X 로 격리 (' + C.capture.dur + '초)' : '봉인 장치가 없어요'), '#B8D6FF', 2.2); break; }
        case 'capStart': R.ring(e.x, e.y, 60, '#DDEBFF', 0.5, 3); toast('⛓ 격리 중… 움직이지 마세요 (성공 확률 ' + Math.round(e.p * 100) + '%)', 'cap', 1600); AU.cast('spring'); break;
        case 'capStop': toast(e.why === 'hit' ? '⛓ 맞아서 격리가 끊겼어요' : e.why === 'move' ? '⛓ 움직여서 격리가 끊겼어요' : '⛓ 격리가 끊겼어요', 'cap'); break;
        case 'contain': { var LO = G.LORE, ce = LO.byType[e.type];
          R.banner('⛓ 격리 성공 · ' + e.code + ' ' + e.name, LO.grades[ce.grade].color, 3); AU.lvup();
          toast('📘 기록 +1 · 연구 ' + e.rp + ' · 🪙 ' + e.gold + (e.mats ? ' · 💎 ' + e.mats : '') + (e.perk ? ' · 새 효과: ' + esc(e.perk) : ''), 'cont', 3600);
          for (var cf = 0; cf < 3; cf++) R.fly(e.x, e.y - 8, P.gold, 'gold'); break; }
        case 'escape': { var ed = C.mobs[e.type]; R.ring(e.x, e.y, ed.r * 3, '#FF5A4A', 0.6, 6); R.burst(e.x, e.y - ed.r, '#FF5A4A', 24, 200, 0.6); AU.horn();
          R.banner('⚠ ' + e.code + ' 탈출! — ' + (e.why === 'fail' ? '격리 실패' : '시간 초과') + ' · 더 사나워졌어요', '#FF7A6A', 2.6); break; }
        case 'doc': toast('📄 문서 「' + esc(e.title) + '」 손에 넣음 (도감 J)', 'doc', 3200); break;
        case 'respawn': R.resetCam(); toast('🏕 ' + esc(W.wd.camps[e.camp].name) + '에서 다시 일어났어요', 'resp'); break;
        case 'bossWarn': R.banner('⚠ 30초 뒤 ' + C.mobs[e.type].name + '이(가) 나타나요!', '#FFE38A', 4); AU.horn(); break;
        case 'boss': R.banner(C.mobs[e.type].name + ' 등장!', '#FF9A8A', 3); R.ring(e.x, e.y, 160, '#E2483B', 0.6, 5); AU.horn();
          if (C.bossHint[e.type] && !ST.getHint('boss_' + e.type)) { ST.setHint('boss_' + e.type); G.lastHint = C.bossHint[e.type]; toast('💀 ' + C.bossHint[e.type], 'bhint', 6500); }   // v0.6 첫 만남 한 줄 힌트 (한 번만, buggi6_hints)
          break;
        case 'bossDown': R.banner('🏆 ' + C.mobs[e.type].name + '을(를) 물리쳤어요!', '#FFE38A', 3.5); break;
        case 'open': toast('🗺 「' + C.regions[e.r].name + '」 입구가 지도에 밝게 열렸어요! (지도 N)', 'open'); if (e.x != null) { R.ring(e.x, e.y, 60, '#FFE38A'); R.burst(e.x, e.y, '#FFE38A', 18); } break;
        case 'bossLeave': R.banner(C.mobs[e.type].name + '이(가) 떠났어요 · 3분 뒤 다시 와요', '#FFF7E6', 3); break;
        case 'telegraph': AU.telegraph(); break;
        case 'slam': R.ring(e.x, e.y, e.r * 2, '#E2483B', 0.35, 5); R.burst(e.x, e.y, '#C9A26A', 14, 140, 0.5); R.shake(2); AU.boom(true); break;
        case 'bagFull': toast('🎒 가방이 꽉 찼어요 (20칸) · 쉼터에서 팔거나 정리해요', 'bag'); break;
        case 'lava': R.burst(e.x, e.y, '#F28A2E', 4, 50, 0.4, 30); toast('🔥 앗 뜨거! 용암 위는 조금씩 아파요', 'lava'); break;
        case 'noTarget': toast('가까운 몬스터가 없어요', 'nt', 1200); break;
        case 'arenaStart': R.banner('⚔ 오늘의 보스: ' + C.mobs[e.type].name + '!', '#FFE38A', 3); AU.horn(); break;
        case 'dgEnter': R.resetCam(); R.banner((e.kind === 'ch' ? '⏳ ' : '⛏ ') + e.name + (e.limit ? ' · ' + K.fmtT(e.limit) + ' 안에!' : ''), e.kind === 'ch' ? '#FFD36A' : '#9FE3FF', 2.4); AU.region(); break;
        case 'dgRoom': toast('방 정리! (' + e.i + '/' + (e.n - 1) + ')', 'dgr'); break;
        case 'dgBossDown': R.banner('대장을 쓰러뜨렸어요! 보상 상자를 열어요', '#FFD36A', 2.4); break;
        case 'dgChest': R.burst(e.x, e.y - 20, '#FFD36A', 30, 200, 0.8, 50); R.ring(e.x, e.y, 80, '#FFD36A', 0.6, 5); AU.lvup(); toast('🎁 상자: 🪙 +' + e.gold + ' · 💎 +' + e.mats + ' · 장비 ' + e.grades.length + '개', 'dgc', 3200); break;
        case 'dgEnd': R.resetCam(); save(); toast(e.win ? '🏆 ' + esc(e.name) + ' 클리어! ' + K.fmtT(e.t) : esc(e.name) + ' — ' + ({ dead: '쓰러져서 밖으로 나왔어요', time: '시간이 다 됐어요', home: '귀환 두루마리로 나왔어요' }[e.why] || '밖으로 나왔어요'), 'dge', 3600); break;
        case 'dgNo': toast(e.why === 'lv' ? 'Lv ' + e.lv + '부터 들어갈 수 있어요' : '입구가 쉬는 중이에요 (' + K.fmtT(e.t) + ')', 'dgn'); break;
        case 'arenaEnd': setTimeout(function () { arenaResult(e); }, 600); break;
      }
    }
    if (aoeN >= 2 && sndT.tail <= 0) { AU.tail(aoeN); sndT.tail = 0.12; G.lastTail = aoeN; }   // (v0.6.1) 범위 스킬 여러 마리 = 맞은 수만큼 살짝 높아지는 꼬리음 1개
    applyFreeze();
  }
  // ---------- 스킬 창 (v0.3): 4칸에 골라 끼우기 + 스킬마다 변형 고르기 (언제든 바꿈, 돈 안 듦) ----------
  var skSlotSel = 0;
  function skillsHtml() {
    var sl = K.slots(S), un = K.unlocked(S);
    var h = '<h2>스킬</h2><p class="note" style="text-align:center">칸을 누르고 → 아래 스킬을 누르면 끼워요. 변형은 스킬마다 하나 (언제든 바꿔요)</p><div class="sksl">';
    for (var i = 0; i < C.skillSlots; i++) {
      var s = sl[i];
      h += '<button class="skc' + (i === skSlotSel ? ' sel' : '') + '" data-slot="' + i + '"><b>' + (s ? glyph[s.id] || '✦' : '+') + '</b><small>' + (s ? C.skills[s.id].name : '빈 칸') + '</small><i>' + (i + 1) + '</i></button>';
    }
    h += '</div><div class="sklist">';
    C.skillSets[S.cls].forEach(function (id, idx) {
      var uq = K.uniqOf(S), open = un.indexOf(id) >= 0, sk = C.skills[id], v = S.vars[id] | 0, eq = S.equip.indexOf(id), real = K.skillOf(id, v, uq[id]);
      h += '<div class="skrow' + (open ? '' : ' lock') + (eq >= 0 ? ' on' : '') + '"><button class="skpick" data-sk="' + id + '"' + (open ? '' : ' disabled') + '><b>' + (glyph[id] || '✦') + '</b></button><div class="skd"><b>' + sk.name + (eq >= 0 ? ' <span class="eqn">' + (eq + 1) + '번 칸</span>' : '') + '</b><small>' + (open ? sk.desc + ' · 쿨 ' + (+real.cd.toFixed(1)) + '초 · 마나 ' + Math.round(real.mp) : 'Lv' + C.unlockLv[idx] + ' 에 열려요') + '</small>' + (uq[id] ? '<small class="uq">★ ' + C.gear.uniques[uq[id]].name + ': ' + C.gear.uniques[uq[id]].desc + '</small>' : '');
      if (open && C.vars[id]) h += '<div class="vrow">' + C.vars[id].map(function (va, vi) { return '<button class="vch' + (vi === v ? ' on' : '') + '" data-var="' + id + ':' + vi + '"><b>' + va.n + '</b><small>' + va.d + '</small></button>'; }).join('') + '</div>';
      h += '</div></div>';
    });
    return h + '</div><div class="col"><button class="btn gold" data-a="close">닫기</button></div>';
  }
  function openSkills() {
    if (modalOpen && modalKind !== 'skills') return;
    openModal('skills', skillsHtml(), function (r) {
      on(r, '[data-slot]', function (b) { skSlotSel = +b.dataset.slot; openSkills(); });
      on(r, '[data-sk]', function (b) { if (K.equipSkill(S, skSlotSel, b.dataset.sk)) { W.p.cd[skSlotSel] = Math.max(W.p.cd[skSlotSel] || 0, 1); buildSkills(); save(); skSlotSel = (skSlotSel + 1) % C.skillSlots; } openSkills(); });
      on(r, '[data-var]', function (b) { var a = b.dataset.var.split(':'); if (K.setVar(S, a[0], +a[1])) { buildSkills(); save(); } openSkills(); });
      on(r, '[data-a=close]', closeModal);
    });
  }
  // ---------- 봉인 도감 (J) ----------
  var cdxTab = 'ent';
  function codexHtml() {
    var LO = G.LORE, rk = K.rankOf(S), got = LO.entities.filter(function (e) { return S.codex[e.code] > 0; }).length;
    var h = '<h2>⛓ ' + esc(LO.agency.name) + ' 격리 기록</h2><div class="cdxhd"><b>' + esc(rk.name) + '</b> · 연구 ' + (S.rp || 0) + (rk.next != null ? ' / ' + rk.next : '') + ' · 기록 ' + got + '/' + LO.entities.length + ' · 문서 ' + S.docs.length + '/' + LO.docs.length + ' · 봉인 장치 ⛓ ' + (S.scrolls.cap || 0) + '</div>';
    h += '<div class="tabs">' + [['ent', '기록'], ['doc', '문서'], ['res', '연구']].map(function (t) { return '<button data-ct="' + t[0] + '" class="' + (cdxTab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (cdxTab === 'ent') {
      h += '<div class="cdx">' + LO.entities.map(function (e) {
        var n = S.codex[e.code] || 0, g = LO.grades[e.grade], rg = C.regions[e.r] || {};
        if (!n) return '<div class="ce lk"><div class="cc">' + e.code + '</div><div class="cn">???</div><div class="cg" style="color:' + g.color + '">' + g.name + '</div><p>' + esc(rg.name || '') + '의 ' + (e.boss ? '우두머리' : '정예') + '를 무력화해 격리하면 기록돼요.</p></div>';
        return '<div class="ce"><div class="cc">' + e.code + '</div><div class="cn">' + esc(e.name) + ' <small>×' + n + '</small></div><div class="cg" style="color:' + g.color + '">' + g.name + '</div><p><b>관찰</b> ' + esc(e.obs) + '</p><p><b>격리</b> ' + esc(e.how) + '</p><p class="pk">효과 · ' + esc(e.perk.t) + '</p></div>';
      }).join('') + '</div>';
    } else if (cdxTab === 'doc') {
      h += '<div class="cdx docs">' + LO.docs.map(function (d) { var has = S.docs.indexOf(d.id) >= 0;
        return has ? '<div class="ce"><div class="cc">' + d.id + '</div><div class="cn">' + esc(d.title) + '</div><p>' + esc(d.text) + '</p></div>' : '<div class="ce lk"><div class="cc">' + d.id + '</div><div class="cn">???</div><p>던전 상자 · 우두머리 · 첫 격리에서 나와요.</p></div>'; }).join('') + '</div>';
    } else {
      var pk = K.perksOf(S), names = { hpP: '최대 생명', atkP: '공격력', defP: '방어력', spd: '걷기 속도', evade: '피하기', mp: '최대 마나', crit: '치명타', skDmg: '스킬 피해', cdr: '재사용 단축', gold: '금화 획득', hpReg: '생명 회복' };
      h += '<div class="cdxres"><p>' + esc(LO.intro) + '</p><h3>계급</h3><ol>' + LO.ranks.map(function (q, i) { return '<li class="' + (i === rk.i ? 'on' : i < rk.i ? 'ok' : '') + '">' + esc(q.name) + ' <small>연구 ' + q.at + '</small></li>'; }).join('') + '</ol><p class="dim">계급이 오를수록 격리 성공 확률 +' + Math.round(C.capture.rankP * 100) + '%p</p>';
      var ks = Object.keys(pk);
      h += '<h3>쌓인 효과</h3>' + (ks.length ? '<ul>' + ks.map(function (k) { var v = pk[k]; return '<li>' + (names[k] || k) + ' +' + (Math.abs(v) < 1 ? Math.round(v * 1000) / 10 + '%' : v) + '</li>'; }).join('') + '</ul>' : '<p class="dim">아직 없어요. 정예·우두머리를 HP ' + Math.round(C.capture.at * 100) + '% 아래로 몰아 무력화한 뒤 봉인 장치(X)로 격리하세요.</p>') + '</div>';
    }
    return h + '<div class="col"><button class="btn" data-a="close">닫기 (J)</button></div>';
  }
  function openCodex() {
    if (modalOpen && modalKind !== 'codex') return;
    if (G.inv.isOpen()) G.inv.close();
    openModal('codex', codexHtml(), function (r) {
      on(r, '[data-ct]', function (b) { cdxTab = b.dataset.ct; openCodex(); });
      on(r, '[data-a=close]', closeModal);
    });
  }
  function checkPick() { }   // 옛 5레벨 2택1 (없앰)

  // ---------- 쉼터 창 (상점 · 강화 · 가방) ----------
  var campTab = 'shop', enhSlot = 'w', bagSel = -1;
  function npcCanvas(kind) { return '<canvas data-npc="' + kind + '" width="108" height="120"></canvas>'; }
  function paintNpcs(r) { Array.prototype.forEach.call(r.querySelectorAll('canvas[data-npc]'), function (c) { var g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); G.sprites.draw(g, c.dataset.npc, 27, 56, 0, 1, 0.95); }); }
  function openCamp(tab) {
    if (tab === 'bag' || tab === 'stash') { if (modalOpen) closeModal(); G.inv.open(tab); return; }
    if (G.inv.isOpen()) G.inv.close();
    campTab = tab || campTab; if (campTab === 'bag' || campTab === 'stash') campTab = 'shop';
    var cn = K.campNear(W), camp = W.wd.camps[Math.max(0, cn)], html = '<h2>' + esc(camp.name) + '</h2><div class="tabs">' +
      [['shop', '상점'], ['forge', '강화소'], ['alert', '격리 경보'], ['bag', '가방'], ['stash', '창고']].map(function (t) { return '<button data-t="' + t[0] + '" class="' + (campTab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (campTab === 'shop') html += shopHtml(); else if (campTab === 'forge') html += forgeHtml(); else if (campTab === 'alert') html += alertHtml(); else html += bagHtml(true);
    html += '<div class="col"><button class="btn" data-a="close">모험 계속하기</button></div>';
    openModal('camp', html, function (r) {
      paintNpcs(r);
      on(r, '[data-t]', function (b) { openCamp(b.dataset.t); });
      on(r, '[data-a=close]', closeModal);
      bindShop(r); bindForge(r); bindBag(r, true); bindAlert(r);
    });
  }
  // v0.4 격리 경보 단계 · 줍기 거르기 · 인장석 옵션 다시 굴리기
  function alertHtml() {
    var mx = K.alertMax(S), h = '<p class="note" style="text-align:center">단계가 높을수록 몬스터가 많고 질기고 세지만, 경험치·골드·장비가 더 많이 나와요</p><div class="col">';
    C.alert.forEach(function (a, i) {
      var n = i + 1, lock = n > mx;
      h += '<button class="btn' + (S.alert === n ? ' gold' : '') + '" data-al="' + n + '"' + (lock ? ' disabled' : '') + ' style="border-left:6px solid ' + a.col + '">' + a.name + ' · 무리 ×' + a.pack + ' · 체력 ×' + a.hp + ' · 보상 ×' + a.rew + (lock ? ' (Lv' + a.lv + ')' : '') + '</button>';
    });
    h += '</div><div class="row"><button class="btn small" data-a="hideC" style="flex:1">흔한 장비: ' + (S.hideCommon ? '바로 골드로 (숨김)' : '땅에 떨어짐') + '</button></div>';
    h += '<h3>🔻 인장석 ' + (S.sigils || 0) + '개 — 옵션 다시 굴리기 (1개)</h3><div class="row">' + ['w', 'a', 'helm', 'ringL', 'neck'].map(function (k) { var it = S.gear[k]; return it ? '<button class="btn small" data-rr="' + k + '"' + ((S.sigils || 0) < C.sigil.rerollCost ? ' disabled' : '') + '>' + esc(K.itemName(S, it)) + '</button>' : ''; }).join('') + '</div>';
    return h;
  }
  function bindAlert(r) {
    on(r, '[data-al]', function (b) { if (K.setAlert(S, W, +b.dataset.al)) { onEvents(W.ev); W.ev.length = 0; save(); openCamp('alert'); } });
    on(r, '[data-a=hideC]', function () { S.hideCommon = !S.hideCommon; save(); openCamp('alert'); });
    on(r, '[data-rr]', function (b) { if (K.reroll(S, S.gear[b.dataset.rr], Math.random)) { AU.lvup(); save(); toast('🔻 옵션을 다시 굴렸어요', 'rr'); openCamp('alert'); } });
  }
  function shopHtml() {
    var h = '<div class="npc">' + npcCanvas('buka') + '<p><b>상인 버카</b><br>물약과 두루마리만 팔아요. 장비는 사냥으로만 나와요!</p></div>';
    C.potKeys.concat(C.scrollKeys).forEach(function (k) {
      var it = C.shop[k], pr = K.potPrice(S, k), have = it.kind === 'scroll' ? S.scrolls[k] : S.pots[k], lock = it.minLv && S.lv < it.minLv;
      h += '<div class="item" style="margin-bottom:4px"><div class="ic">' + it.icon + '</div><div style="flex:1"><b>' + it.name + ' · ' + pr + '골드</b><small>' + it.desc + ' · 가진 것 ' + have + '개</small></div></div>' +
        '<div class="row" style="margin-bottom:8px">' + (lock ? '<p class="note">Lv' + it.minLv + '부터 살 수 있어요</p>' : [1, 5, 10].map(function (n) { return '<button class="btn small" data-buy="' + k + ':' + n + '"' + (S.gold < pr * n ? ' disabled' : '') + '>' + n + '개 · ' + pr * n + '</button>'; }).join('')) + '</div>';
    });
    h += autoRow() + '<p class="note">🪙 가진 골드 ' + S.gold + '</p>';
    return h;
  }
  function autoRow() {
    return '<div class="row"><button class="btn small" data-a="auto" style="flex:1">자동 물약: ' + (S.autoPot ? '체력 ' + Math.round(S.autoAt * 100) + '% 아래' : '끔') + '</button><button class="btn small" data-a="pick" style="flex:1">자동 줍기: ' + (S.autoPick ? '켬' : '끔') + '</button></div>';
  }
  function bindAuto(r, again) {
    // 자동 물약: 30% → 50% → 70% → 끔 → 30% … 차례로
    on(r, '[data-a=auto]', function () { var o = C.autoAtOpts, i = o.indexOf(S.autoAt); if (!S.autoPot) { S.autoPot = true; S.autoAt = o[0]; } else if (i < o.length - 1) S.autoAt = o[i + 1]; else S.autoPot = false; save(); again(); });
    on(r, '[data-a=pick]', function () { S.autoPick = !S.autoPick; save(); again(); });
  }
  function bindShop(r) {
    on(r, '[data-buy]', function (b) { var a = b.dataset.buy.split(':'); if (K.buy(S, a[0], +a[1])) { AU.coin(); save(); openCamp('shop'); } });
    bindAuto(r, function () { openCamp('shop'); });
  }
  function itemIcon(it) {
    if (!it) return '';
    if (it.slot === 'w') return S.cls === 'knight' ? '🗡' : S.cls === 'mage' ? '🪄' : '🏹';
    if (it.slot === 'off') return C.gear.offIcon[S.cls];
    return C.gear.slotIcon[it.slot] || '🛡';
  }
  function itemLine(it) {
    var v = K.gearVal(it, S.cls), o = [];
    if (v.atk) o.push('공격 +' + v.atk); if (v.def) o.push('방어 +' + v.def); if (v.hp) o.push('체력 +' + v.hp); if (v.mp) o.push('마나 +' + v.mp);
    if (v.spd) o.push('걷기 +' + v.spd); if (v.aspd) o.push('공속 +' + Math.round(v.aspd * 100) + '%'); if (v.evade) o.push('피하기 +' + Math.round(v.evade * 100) + '%');
    return o.join(' · ') || '없음';
  }
  var CMPK = ['atk', 'def', 'hp', 'mp', 'spd', 'aspd', 'evade', 'skDmg', 'cdr', 'crit', 'hpReg', 'gold', 'boomR', 'chainN', 'blinkCd'];
  var CMPN = { atk: '공격', def: '방어', hp: '체력', mp: '마나', spd: '걷기', aspd: '공속', evade: '피하기' };
  function statName(k) { return CMPN[k] || C.gear.affix[k].name; }
  function fmtV(k, v) { var A = C.gear.affix[k]; return (A && A.pct) || k === 'aspd' || k === 'evade' ? Math.round(v * 1000) / 10 + '%' : k === 'hpReg' ? (Math.round(v * 10) / 10) + '' : Math.round(v) + ''; }
  /** 장비 하나의 모든 능력 (기본 + 랜덤 옵션) */
  function totOf(it) { var o = {}; if (!it) return o; var v = K.gearVal(it, S.cls), a = K.affOf(it), k; for (k in v) if (v[k]) o[k] = v[k]; for (k in a) o[k] = (o[k] || 0) + a[k]; return o; }
  function affHtml(it) {
    var h = (it.af || []).map(function (a) { return '<i class="af">◆ ' + statName(a[0]) + ' +' + fmtV(a[0], a[1]) + '</i>'; }).join('');
    if (it.u) { var U = C.gear.uniques[it.u]; h += '<i class="af uq">★ ' + U.name + ' — ' + U.desc + '</i>'; }
    return h;
  }
  /** 비교 툴팁: 새 장비 − 지금 장비. 초록 ▲ 좋아짐 / 빨강 ▼ 나빠짐 */
  function cmpHtml(it, cur) {
    var a = totOf(it), b = totOf(cur), rows = [];
    CMPK.forEach(function (k) {
      var x = a[k] || 0, y = b[k] || 0; if (!x && !y) return;
      var d = x - y, cls = Math.abs(d) < 1e-6 ? 'eq' : d > 0 ? 'upg' : 'dn';
      rows.push('<div class="' + cls + '"><span>' + statName(k) + '</span><b>' + fmtV(k, x) + '</b><em>' + (cls === 'eq' ? '=' : (d > 0 ? '▲ +' : '▼ −') + fmtV(k, Math.abs(d))) + '</em></div>');
    });
    if (it.u) rows.push('<div class="upg"><span>★ 고유</span><b>' + C.gear.uniques[it.u].name + '</b><em>▲ 새 효과</em></div>');
    if (cur && cur.u && cur.u !== it.u) rows.push('<div class="dn"><span>★ 고유</span><b>' + C.gear.uniques[cur.u].name + '</b><em>▼ 잃음</em></div>');
    var sd = K.itemScore(it, S.cls) - K.itemScore(cur, S.cls);
    return '<div class="cmp"><p>' + (cur ? '비교: 지금 낀 <b>' + esc(K.itemName(S, cur)) + '</b>' : '빈 칸에 끼워요') + ' · <b class="' + (sd >= 0 ? 'upg' : 'dn') + '">' + (sd >= 0 ? '▲ 더 좋아요' : '▼ 더 약해요') + '</b></p>' + rows.join('') + '</div>';
  }
  function itemBox(it, extra) { if (!it) return '<div class="item"><div class="ic"></div><div style="flex:1"><b>비어 있어요</b></div></div>'; var gr = C.gear.grades[it.grade]; return '<div class="item" style="--g:' + gr.color + '"><div class="ic">' + itemIcon(it) + '</div><div style="flex:1"><b>' + esc(K.itemName(S, it)) + '</b><small><span style="color:' + gr.color + ';text-shadow:0 1px 0 #2B2118">' + gr.name + '</span> · ' + C.regions[it.tier].name + ' · ' + itemLine(it) + '</small>' + affHtml(it) + '</div>' + (extra || '') + '</div>'; }
  G.ui = { itemIcon: itemIcon, itemLabel: function (it) { return (it.u ? '★ ' : '') + K.itemName(S, it); } };
  function forgeHtml() {
    var it = S.gear[enhSlot], c = K.enhCost(it), E = C.enhance;
    var h = '<div class="npc">' + npcCanvas('ybuggi') + '<p><b>강화 장인 노란 버기</b><br>+3까지는 꼭 붙어요. 그 뒤 실패하면 <b>한 단계만</b> 내려가요. 부서지거나 사라지지 않아요!</p></div>';
    h += '<div class="tabs"><button data-slot="w" class="' + (enhSlot === 'w' ? 'on' : '') + '">무기</button><button data-slot="a" class="' + (enhSlot === 'a' ? 'on' : '') + '">갑옷</button></div>';
    h += itemBox(it);
    if (!c) h += '<p class="bigt" style="margin-top:10px">최고 강화 +10 완성! 🏆</p>';
    else {
      var nx = { slot: it.slot, tier: it.tier, grade: it.grade, enh: c.to };
      h += '<p style="text-align:center;margin-top:8px">+' + it.enh + ' → <b>+' + c.to + '</b> · ' + itemLine(it) + ' → <b>' + itemLine(nx) + '</b></p>';
      h += '<div class="rate" style="color:' + (c.rate >= 100 ? '#2E9E4A' : c.rate >= 50 ? '#B8862B' : '#E2483B') + '">' + c.rate + '%</div>';
      h += '<p class="note" style="text-align:center">' + (c.safe ? '안전 구간: 실패 없음' : '실패하면 +' + Math.max(3, it.enh - 1) + '(으)로 내려가요 · 재료는 써요') + '</p>';
      h += '<p style="text-align:center">💎 반짝돌 ' + c.mats + '개 (가진 것 ' + S.mats + ') · 🪙 ' + c.gold + '골드 (가진 것 ' + S.gold + ')</p>';
      h += '<div class="forge hidden" id="forgeFx"><canvas width="600" height="240"></canvas></div>';
      h += '<div class="col"><button class="btn gold" data-a="enh"' + (S.mats < c.mats || S.gold < c.gold ? ' disabled' : '') + '>🔨 강화하기</button></div>';
      if (S.mats < c.mats) h += '<p class="note" style="text-align:center">반짝돌은 몬스터에게서만 나와요 (먼 지역일수록 잘 나와요 · 보스는 확정)</p>';
    }
    h += '<h3>확률표 (모두 공개)</h3><div class="ptable">' + E.rate.slice(1).map(function (r, i) { return '<div class="' + (i + 1 === (c && c.to) ? 'now' : '') + '">+' + (i + 1) + '<br>' + r + '%</div>'; }).join('') + '</div>';
    h += '<p class="note">재료: +1~3 1개 · +4~6 2개 · +7~8 3개 · +9~10 4개. 돈으로 사는 강화·확률 올리기 없음.</p>';
    return h;
  }
  var forging = false;
  function bindForge(r) {
    on(r, '[data-slot]', function (b) { if (forging) return; enhSlot = b.dataset.slot; openCamp('forge'); });
    on(r, '[data-a=enh]', function (b) {
      if (forging) return; forging = true; b.disabled = true;
      var res = K.enhance(S, enhSlot, Math.random()); if (res.err) { forging = false; openCamp('forge'); return; }
      save();
      var box = r.querySelector('#forgeFx'); box.classList.remove('hidden');
      var g = box.querySelector('canvas').getContext('2d'), t0 = performance.now(), hits = 0;
      box.addEventListener('pointerdown', function () { t0 -= 5; });   // 탭하면 연출 건너뛰기
      (function anim() {
        var t = (performance.now() - t0) / 1000; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 300, 120);
        G.sprites.draw(g, 'ybuggi', 70, 112, Math.sin(t * 12) * 0.12, 1, 1.1);
        G.art.el(g, 190, 96, 40, 10, '#5A4A3A', 2.5); G.art.poly(g, [[160, 96], [170, 70], [210, 70], [220, 96]], '#7A7286', 2.5);
        var it = S.gear[enhSlot]; g.font = '900 26px sans-serif'; g.fillText(itemIcon(it), 176, 66);
        var hn = Math.floor(t / 0.28); if (hn > hits && hits < 3) { hits = hn; AU.forge(hits); for (var s = 0; s < 6; s++) G.art.el(g, 190 + (Math.random() - 0.5) * 50, 60 + Math.random() * 20, 3, 3, '#FFE38A'); }
        if (t < 0.95 && t >= 0) requestAnimationFrame(anim);
        else { forging = false; enhResult(res); }
      })();
    });
  }
  function enhResult(res) {
    if (res.ok) AU.success(); else AU.fail();
    var it = S.gear[enhSlot];
    openModal('enh', res.ok ? '<h2>강화 성공! ✨</h2><img class="pyo" src="assets/pyo/05-congrats.png" alt="표하슬핑 축하"><p class="bigt">+' + res.from + ' → +' + res.to + '</p>' + itemBox(it) + '<p class="note" style="text-align:center">표하슬핑도 축하해요!</p>' :
      '<h2>아쉬워요…</h2><p class="bigt">+' + res.from + ' → +' + res.to + '</p>' + itemBox(it) + '<p class="note" style="text-align:center">' + (res.to === res.from ? '+3 아래로는 내려가지 않아요.' : '한 단계만 내려갔어요. 장비는 그대로예요!') + ' (확률 ' + res.rate + '%)</p>',
    function (r) { r.insertAdjacentHTML('beforeend', '<div class="col"><button class="btn gold" data-a="ok">강화소로</button></div>'); on(r, '[data-a=ok]', function () { closeModal(); openCamp('forge'); }); });
    if (res.ok && res.to >= 5) R.burst(W.p.x, W.p.y - 30, P.gold, 20, 120, 0.8);
  }
  var eqSel = null;
  function slotLabel(k) { return k === 'off' ? C.gear.offName[S.cls] : C.gear.slotName[k]; }
  function slotIco(k) { return k === 'w' ? itemIcon({ slot: 'w' }) : k === 'off' ? C.gear.offIcon[S.cls] : C.gear.slotIcon[k.indexOf('ring') === 0 ? 'ring' : k] || '🛡'; }
  function bagHtml(atCamp) {
    // 끼는 칸 10개 (2줄 × 5칸): 무기·갑옷·모자·망토·장갑 / 신발·보조·반지·반지·목걸이
    var h = '<h3 style="margin-top:0">끼고 있는 것 (10칸)</h3><div class="eqg">' + C.gear.keys.map(function (k) {
      var it = S.gear[k];
      if (!it) return '<button class="cell empty" data-eq="' + k + '" aria-label="' + slotLabel(k) + ' 칸 비어 있음">' + slotIco(k) + '<small>' + slotLabel(k) + '</small></button>';
      var gr = C.gear.grades[it.grade];
      return '<button class="cell' + (eqSel === k ? ' sel' : '') + '" data-eq="' + k + '" style="--g:' + gr.color + '" aria-label="' + esc(K.itemName(S, it)) + '">' + itemIcon(it) + (it.enh ? '<span class="e">+' + it.enh + '</span>' : '') + '<small>' + slotLabel(k) + '</small></button>';
    }).join('') + '</div>';
    if (eqSel && S.gear[eqSel]) h += '<div style="margin-top:6px">' + itemBox(S.gear[eqSel]) + (eqSel !== 'w' && eqSel !== 'a' ? '<div class="row"><button class="btn small" data-a="uneq"' + (S.bag.length >= C.gear.bag ? ' disabled' : '') + '>빼서 가방에 넣기</button></div>' : '') + '</div>';
    h += '<h3>가방 ' + S.bag.length + '/' + C.gear.bag + '</h3>';
    h += '<div class="grid">';
    for (var i = 0; i < C.gear.bag; i++) {
      var it = S.bag[i];
      if (!it) { h += '<div class="cell empty"></div>'; continue; }
      var gr = C.gear.grades[it.grade], up = K.itemScore(it, S.cls) > K.itemScore(S.gear[K.slotKey(S, it)], S.cls);
      h += '<button class="cell' + (i === bagSel ? ' sel' : '') + '" data-bi="' + i + '" style="--g:' + gr.color + '" aria-label="' + esc(K.itemName(S, it)) + '">' + itemIcon(it) + (up ? '<span class="up">▲</span>' : '') + (it.enh ? '<span class="e">+' + it.enh + '</span>' : '') + '</button>';
    }
    h += '</div>';
    var sel = S.bag[bagSel];
    if (sel) {
      var cur = S.gear[K.slotKey(S, sel)];
      h += '<div style="margin-top:8px">' + itemBox(sel) + cmpHtml(sel, cur) + '<div class="row"><button class="btn small gold" data-a="eq">끼기</button><button class="btn small" data-a="sell"' + (atCamp ? '' : ' disabled') + '>팔기 · ' + K.sellPrice(sel) + '골드</button></div>' + (atCamp ? '' : '<p class="note">팔기는 쉼터에서만 돼요</p>') + '</div>';
    }
    if (atCamp && S.bag.length) h += '<div class="row" style="margin-top:8px"><button class="btn small" data-a="sellN">더 안 좋은 일반 장비 모두 팔기</button></div>';
    // 물약·두루마리: 눌러서 바로 쓰기
    h += '<h3>물약 · 두루마리 (눌러서 쓰기)</h3><div class="cons">' + C.potKeys.concat(C.scrollKeys).map(function (k) {
      var it = C.shop[k], n = it.kind === 'scroll' ? S.scrolls[k] : S.pots[k];
      return '<button data-use="' + k + '" class="' + (n ? '' : 'off') + '" aria-label="' + it.name + ' ' + n + '개">' + it.icon + '<b>' + n + '</b></button>';
    }).join('') + '</div>';
    h += autoRow() + '<p class="note">땅에 떨어진 장비는 빛기둥으로 보여요. 자동 줍기를 켜면 가까이만 가도 주워요.</p>';
    return h;
  }
  function bindBag(r, atCamp) {
    var reopen = function () { if (modalKind === 'camp') openCamp('bag'); else openBag(); };
    on(r, '[data-bi]', function (b) { bagSel = +b.dataset.bi; eqSel = null; reopen(); });
    on(r, '[data-eq]', function (b) { eqSel = S.gear[b.dataset.eq] ? b.dataset.eq : null; bagSel = -1; reopen(); });
    on(r, '[data-a=uneq]', function () { if (K.unequip(S, eqSel)) { eqSel = null; save(); reopen(); } });
    on(r, '[data-a=eq]', function () { if (K.equip(S, bagSel)) { bagSel = -1; save(); AU.success(); reopen(); } });
    on(r, '[data-a=sell]', function () { if (!atCamp) return; var g = K.sell(S, bagSel); bagSel = -1; save(); AU.coin(); toast('🪙 +' + g, 'sell'); reopen(); });
    on(r, '[data-a=sellN]', function () { var g = 0; for (var i = S.bag.length - 1; i >= 0; i--) { var it = S.bag[i]; if (it.grade === 0 && K.itemScore(it, S.cls) <= K.itemScore(S.gear[K.slotKey(S, it)], S.cls)) g += K.sell(S, i); } bagSel = -1; save(); if (g) { AU.coin(); toast('🪙 +' + g, 'sell'); } reopen(); });
    on(r, '[data-use]', function (b) {
      var k = b.dataset.use;
      if (C.shop[k].kind === 'scroll') { if (S.scrolls[k] > 0) { qScroll = k; closeModal(); } return; }
      qPot = k; closeModal();
    });
    bindAuto(r, reopen);
  }
  function openBag() { if (modalOpen) return; G.inv.toggle('bag'); }
  function openBagOld() { if (modalOpen && modalKind !== 'bag') return; var atCamp = K.campNear(W) >= 0; openModal('bag', '<h2>가방</h2>' + bagHtml(atCamp) + '<div class="col"><button class="btn" data-a="close">닫기</button></div>', function (r) { bindBag(r, atCamp); on(r, '[data-a=close]', closeModal); }); }

  // ---------- 지도 ----------
  function openMap() {
    if (modalOpen) return;
    var html = '<h2>전체 지도</h2><canvas id="mapCv" width="640" height="640"></canvas><div class="legend">● 초록 = 버기 · ● 흰 점 = 마을 · ● 금 점 = 쉼터(상점·강화) · 어두운 곳 = 아직 안 가 본 곳<br>' +
      C.regions.map(function (rg, i) { return (S.seen & (1 << i) ? '✅ ' + rg.name : '❔ ???') + ' Lv' + rg.lv[0] + '~' + rg.lv[1]; }).join(' · ') + '<br>모든 지역은 걸어서 이어져 있어요. 먼 곳일수록 몬스터가 세요.</div><div class="col"><button class="btn" data-a="close">닫기</button></div>';
    openModal('map', html, function (r) {
      var cvm = r.querySelector('#mapCv'), c = cvm.getContext('2d'), t0 = performance.now(); c.setTransform(2, 0, 0, 2, 0, 0); R.drawWorldMap(c, S, W, 320, 0);
      if (S.stats.opened) (function loop() { if (!cvm.isConnected) return; R.drawWorldMap(c, S, W, 320, (performance.now() - t0) / 1000); requestAnimationFrame(loop); })();   // 열린 입구가 반짝임
      on(r, '[data-a=close]', closeModal);
    });
  }

  // ---------- 오늘의 보스 ----------
  function openStone() {
    var date = G.daily.today(), info = K.dailyInfo(date), rec = ST.getDaily(date), d = C.mobs[info.boss];
    var html = '<h2>⚔ 오늘의 보스</h2><p style="text-align:center" class="note">' + date + ' (한국 시간 0시에 바뀌어요)</p>' +
      '<p class="bigt">' + esc(d.name) + '</p><p style="text-align:center">변형: <b>' + esc(info.mod.name) + '</b> — ' + esc(info.mod.desc) + '<br>내 레벨(Lv ' + S.lv + ')에 맞춰 세기가 정해져요 · 제한 ' + C.daily.time + '초</p>' +
      '<p style="text-align:center">오늘 첫 승리 보상: 💎 ' + C.daily.mats + ' · 🪙 ' + (C.daily.goldPerLv * S.lv) + ' · 희귀 장비 1</p>' +
      '<p style="text-align:center" class="note">오늘 도전 ' + rec.tries + '번 · ' + (rec.cleared ? '✅ 오늘 보상 받음 (다시 도전은 연습)' : '아직 못 이겼어요') + '<br>쓰러지거나 시간이 다 돼도 잃는 것은 없어요 (보상도 없어요)</p>';
    var ok = S.lv >= C.daily.minLv;
    html += '<div class="col"><button class="btn gold" data-a="go"' + (ok ? '' : ' disabled') + '>' + (ok ? '도전하기!' : 'Lv ' + C.daily.minLv + '부터 도전할 수 있어요') + '</button><button class="btn" data-a="close">나중에</button></div>';
    openModal('stone', html, function (r) {
      on(r, '[data-a=close]', closeModal);
      on(r, '[data-a=go]', function () { closeModal(); rec.tries++; ST.setDaily(rec); K.startDaily(S, W, info); });
    });
  }
  // ---------- 던전 입구 창 ----------
  function openDg(ei) {
    var E = K.dgEntrances()[ei], D = C.dungeon, ch = E.kind === 'ch', tier = K.dgTier(S, E), rg = C.regions[tier], rest = K.dgRest(W, ei);
    var html = '<h2>' + (ch ? '⏳ ' : '⛏ ') + esc(E.name) + '</h2>' +
      (ch ? '<p style="text-align:center">시간 제한 도전 던전 · 방 ' + (D.ch.rooms - 1) + '개 + 대장 · <b>' + K.fmtT(D.ch.time) + '</b> 안에 상자까지!<br>빨리 깰수록 상자가 좋아져요 (전설 확률 ↑) · 지금 내 지역 「' + rg.name + '」 세기</p>' +
        '<p style="text-align:center" class="note">최고 기록: ' + (S.stats.chBest ? K.fmtT(S.stats.chBest) : '아직 없음') + '</p>'
        : '<p style="text-align:center">짧은 던전 · 방 ' + (D.rooms - 1) + '개(정예 많음) → 끝 방 대장 → <b>보상 상자</b> (장비 ' + D.chest.n + '개 · 💎 ' + D.chest.mats + ')<br>3~5분 · 권장 Lv ' + rg.lv[0] + '~' + rg.lv[1] + '</p>') +
      '<p style="text-align:center" class="note">안은 어두워요. 횃불과 내 둘레만 밝아요. 쓰러지거나 귀환 두루마리를 쓰면 밖으로 나와요 (잃는 것 없음)</p>';
    var ok = !rest && (!ch || S.lv >= D.ch.minLv);
    html += '<div class="col"><button class="btn gold" data-a="go"' + (ok ? '' : ' disabled') + '>' + (rest ? '쉬는 중 · ' + K.fmtT(rest) : ch && S.lv < D.ch.minLv ? 'Lv ' + D.ch.minLv + '부터' : '들어가기') + '</button><button class="btn" data-a="close">나중에</button></div>';
    openModal('dg', html, function (r) {
      on(r, '[data-a=close]', closeModal);
      on(r, '[data-a=go]', function () { closeModal(); if (K.enterDungeon(S, W, ei)) { R.resetCam(); save(); } });
    });
  }
  function arenaResult(e) {
    var date = e.info.date, rec = ST.getDaily(date), reward = null;
    if (e.win && !rec.cleared) { rec.cleared = true; reward = K.dailyReward(S); }   // 그 보스의 날짜 기록에 1번만 (23:59 에 시작해 0시 넘어 잡아도 1번, 새 날 보스는 따로)
    ST.setDaily(rec); save();
    var why = { time: '시간이 다 됐어요', left: '돌에서 너무 멀어졌어요', dead: '쓰러졌어요' }[e.why] || '';
    openModal('arena', e.win ? '<h2>오늘의 보스를 이겼어요! 🏆</h2><img class="pyo" src="assets/pyo/03-cheer.png" alt="표하슬핑 응원">' +
      (reward ? '<p class="bigt">💎 +' + reward.mats + ' · 🪙 +' + reward.gold + '</p>' + (reward.gear ? itemBox(reward.gear) : '<p class="note">가방이 꽉 차서 장비는 골드로 바꿨어요</p>') : '<p style="text-align:center">오늘 보상은 이미 받았어요. 내일 또 만나요!</p>') :
      '<h2>오늘의 보스</h2><p class="bigt">' + why + '</p><p style="text-align:center">잃는 것은 없어요. 레벨을 올리거나 강화하고 다시 도전해 봐요!</p>',
    function (r) { r.insertAdjacentHTML('beforeend', '<div class="col"><button class="btn gold" data-a="ok">좋아요</button></div>'); on(r, '[data-a=ok]', closeModal); });
  }

  // ---------- 일시정지 ----------
  function openPause() {
    if (modalOpen) return;
    var st = K.stats(S), sl = K.slots(S);
    var html = '<h2>잠깐 쉬어요</h2><p style="text-align:center"><b>' + C.classes[S.cls].icon + ' ' + C.classes[S.cls].name + ' Lv ' + S.lv + '</b> · 전투력 ' + K.power(S) + '<br>체력 ' + st.hp + ' · 마나 ' + st.mp + ' · 공격 ' + st.atk + ' · 방어 ' + st.def + '<br>스킬: ' + sl.filter(Boolean).map(function (s) { return C.skills[s.id].name + '(' + C.vars[s.id][s.v].n + ')'; }).join(' · ') +
      '<br>잡은 몬스터 ' + S.stats.kills + ' · 보스 ' + S.stats.bossKills + ' · 최고 강화 +' + K.bestEnh(S) + '</p>' +
      '<div class="col"><button class="btn gold" data-a="close">계속하기</button><button class="btn" data-a="share">📸 공유 카드</button>' +
      '<div class="row"><button class="btn small" data-a="mute">' + (AU.isMuted() ? '소리 끔' : '소리 켬') + '</button><button class="btn small" data-a="shake">' + (G.state.shake === 'on' ? '흔들림 켬' : '흔들림 끔') + '</button><button class="btn small" data-a="dark">' + DARK_N[G.state.dark] + '</button><button class="btn small" data-a="parts">' + PARTS_N[G.state.parts] + '</button></div>' +
      '<p class="note">조작: 왼클릭 = 걷기·공격(누르고 있으면 계속) · Shift+클릭 = 제자리 공격 · 오른클릭·Q W E R = 스킬 · T 한 방 · Space 피하기 · 1·2·3 물약 · 4 변신 · H 귀환 · X 봉인 장치(무력화된 정예·우두머리 격리) · J 격리 기록 · I 장비·가방 · C 캐릭터 · K 스킬 · M 지도 · Tab 큰 지도 · Alt 장비 이름 · F 쉼터 · O 소리</p>' +
      '<button class="btn small" data-a="title">첫 화면으로 (저장됨)</button>' +
      '<button class="home" data-a="hub" style="position:static;align-self:flex-start"><img src="../../shared/home.svg" alt=""><span>게임랜드로</span></button></div>';
    openModal('pause', html, function (r) {
      on(r, '[data-a=close]', closeModal);
      on(r, '[data-a=mute]', function () { AU.toggleMute(); closeModal(); openPause(); });
      on(r, '[data-a=shake]', function () { toggleShake(); closeModal(); openPause(); });
      on(r, '[data-a=dark]', function () { toggleDark(); closeModal(); openPause(); });
      on(r, '[data-a=parts]', function () { toggleParts(); closeModal(); openPause(); });
      on(r, '[data-a=share]', function () { closeModal(); openShare(); });
      on(r, '[data-a=title]', function () { closeModal(); G.inv.close(); save(); mode = 'title'; W = null; show('scr-title'); refreshTitle(); });
      on(r, '[data-a=hub]', function (b) { b.classList.add('press'); save(); G.home.press(function () { window.location.href = C.hubUrl; }); });
    });
  }
  function openShare() {
    var card = G.share.card(S);
    openModal('share', '<h2>공유 카드</h2><div id="cardBox"></div><p class="note" style="text-align:center">레벨·직업·최고 강화·전투력만 담겨요</p><div class="col"><button class="btn gold" data-a="send">보내기 / 복사</button><button class="btn" data-a="close">닫기</button></div>', function (r) {
      card.style.width = '316px'; card.style.border = '2px solid #2B2118'; card.style.borderRadius = '12px'; r.querySelector('#cardBox').appendChild(card);
      on(r, '[data-a=close]', closeModal);
      on(r, '[data-a=send]', function () { G.share.send(S, card, function (how) { toast(how === 'shared' ? '보냈어요!' : how === 'copied' ? '글을 복사했어요' : how === 'cancel' ? '취소했어요' : '보내기를 못 했어요', 'sh'); }); });
    });
  }

  // ---------- 버튼 ----------
  $('homeT').addEventListener('click', goHub);
  $('homeC').addEventListener('click', function () { AU.click(); show('scr-title'); mode = 'title'; refreshTitle(); });
  $('bCont').addEventListener('click', function () { AU.unlock(); AU.click(); S = ST.getSave(); if (S) startPlay(false); });
  $('bNew').addEventListener('click', function () { AU.unlock(); AU.click(); mode = 'class'; show('scr-class'); classCards(); });
  $('tMute').addEventListener('click', function () { AU.unlock(); AU.toggleMute(); refreshTitle(); });
  $('tShake').addEventListener('click', function () { toggleShake(); refreshTitle(); });
  $('tDark').addEventListener('click', function () { AU.click(); toggleDark(); refreshTitle(); });
  $('tParts').addEventListener('click', function () { AU.click(); toggleParts(); refreshTitle(); });
  $('bPause').addEventListener('click', function () { AU.click(); openPause(); });
  $('bBag').addEventListener('click', function () { AU.click(); bagSel = -1; openBag(); });
  $('bMap').addEventListener('click', function () { AU.click(); openMap(); });
  $('bAct').addEventListener('click', function () { AU.click(); if (this.dataset.a === 'dg') openDg(+this.dataset.i); else if (this.dataset.a === 'stone') openStone(); else { bagSel = -1; openCamp('shop'); } });
  $('modal').addEventListener('pointerdown', function (e) { if (e.target === $('modal') && ['map', 'bag', 'pause', 'share', 'char', 'skills'].indexOf(modalKind) >= 0) closeModal(); });

  // 화면을 떠나면 멈추고 저장
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { AU.ambHold && AU.ambHold(true); save(); if (mode === 'play' && !modalOpen) openPause(); }   // 숨긴 탭은 그림 루프가 멈추므로 여기서 바로 분위기 소리 정지
    else if (mode === 'play' && S && !tabLost && modalKind !== 'offline') giveOffline();   // 돌아올 때도 방치 보상 (2분 넘게 떠나 있었으면)
  });
  window.addEventListener('blur', function () { if (mode === 'play' && !modalOpen) { save(); openPause(); } });
  window.addEventListener('pagehide', save);
  window.addEventListener('resize', resize);

  // ---------- v0.4 긴장감: 가까이 쫓아오는 무리 수 → 낮은 긴장 음악, 처음 보는 정예·대장 → 어둠 속 빛나는 눈 + 낮은 울림 ----------
  var crowdN = 0, sndT = { tail: 0, thud: 0, boom: 0, leg: 0, elite: 0, scr: 0, low: 0, d1: 0, d2: 0 }, chainN = 0, dreadT = 0, ultHinted = false;
  function dread() {
    var p = W.p, n = 0, el = null; crowdN = 0;
    for (var i = 0; i < W.mobs.length; i++) {
      var o = W.mobs[i]; if (o.hp <= 0) continue;
      var dx = o.x - p.x, dy = o.y - p.y, d2 = dx * dx + dy * dy;
      if (o.st !== 'idle' && d2 < 380 * 380) n++; if (d2 < 700 * 700) crowdN++;
      if ((o.elite || o.boss) && !o.seenE && d2 < 520 * 520) { o.seenE = 1; el = o; }
    }
    if (AU.ambTension) AU.ambTension(Math.min(1, n / 12));
    if (n >= 10 && sndT.scr <= 0) { AU.screech(); sndT.scr = 9; }
    if (el && sndT.elite <= 0) {
      var d = C.mobs[el.type]; sndT.elite = 4; AU.elite();
      R.ring(el.x, el.y, d.r * 3.2, '#E0242A', 0.6, 4); R.text(el.x, el.y - d.r * 3 - 30, el.boss ? '대장의 눈빛…' : '어둠 속 붉은 눈…', '#FF5A4A', 13, 1.4, 20);
    }
    if (!ultHinted && W.mobs.some(function (o) { return o.hp > 0 && o.st !== 'idle'; }) && W.p.ultCd <= 0 && S.stats.kills >= 3 && S.stats.kills < 400) {
      ultHinted = true; R.banner('⚡ T — 「' + C.ult[S.cls].name + '」 준비됨! 무리 한가운데서 써 보세요', '#FFB04A', 3.2);
    }
  }
  // ---------- 루프 ----------
  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    if (mode !== 'play' || !W) return;
    var paused = modalOpen || G.inv.isOpen();   // 창(가방·캐릭터 포함)이 열리면 멈춤 (1인용) — 툴팁 보다가 맞지 않음
    if (!paused) {
      acc += dt;
      while (acc >= C.step) {
        acc -= C.step;
        var v = inputVec();   // v0.5: 계산은 절대 멈추지 않음 (타격 정지는 맞은 몹 그림만, 실제 시간 기준 · 이동 입력 유실 없음)
        snapPrev();
        var aimW = mouse.in ? mouseWorld() : null;
        if (focusId && !W.mobs.some(function (o) { return o.id === focusId && o.hp > 0; })) focusId = 0;
        if (capWant) { var cw = K.mobById(W, capWant); if (!cw || !(cw.subT > 0) || W.p.cap || !((S.scrolls.cap || 0) > 0)) capWant = 0; else if (K.dist(cw.x, cw.y, W.p.x, W.p.y) - C.mobs[cw.type].r < C.capture.range - 10) { qScroll = 'cap'; capWant = 0; } }
        K.step(S, W, C.step, { mx: v.mx, my: v.my, skill: qSkill, pot: qPot, scroll: qScroll, ult: qUlt, dodge: qDodge, aim: aimW, focus: focusId, hold: !!keys.shift });
        qSkill = -1; qPot = null; qScroll = null; qUlt = false; qDodge = false;
        killN = 0; chainN = 0; for (var sk0 in sndT) sndT[sk0] -= C.step; onEvents(W.ev);
        if (killN >= 4) { R.text(W.p.x, W.p.y - 96, '한 방에 ' + killN + '마리!', '#FFD23F', 18 + Math.min(10, killN), 1.2, 30); AU.boom(false); }
      }
      // 연속 처치: 3초 안에 다음 처치가 없으면 끊김
      if (combo.t > 0) { combo.t -= dt; if (combo.t <= 0) combo.n = 0; }
      var ce = $('combo'), cn2 = combo.n >= 3 ? combo.n : 0;
      if (ce.dataset.n !== String(cn2)) { ce.dataset.n = cn2; ce.style.opacity = cn2 ? 1 : 0; if (cn2) { ce.firstChild.textContent = cn2; ce.classList.remove('pop'); void ce.offsetWidth; ce.classList.add('pop'); } }
      if (pickDue > 0) { pickDue -= dt; if (pickDue <= 0) checkPick(); }
      dreadT -= dt; if (dreadT <= 0) { dreadT = 0.25; dread(); }
      saveT += dt; if (saveT > 10) { saveT = 0; save(); }
      if (helpT > 0) { helpT -= dt; if (helpT <= 0) { $('help').classList.add('hidden'); ST.setOnboarded(); } }
    }
    if (mouse.in && !paused) { var mw = mouseWorld(), hm = mobAt(mw.x, mw.y); hoverId = hm ? hm.id : 0; } else hoverId = 0;
    cv.style.cursor = hoverId ? 'pointer' : 'crosshair';
    AU.ambHold && AU.ambHold(paused || document.hidden);
    var lerpK = paused ? 1 : Math.min(1, acc / C.step), tSave = lerpOn(lerpK);
    freezeOn(now);
    R.frame(S, W, V, paused ? 0 : dt, { joy: null, goal: curGoal, hover: hoverId || focusId, alt: altOn, tab: tabOn });
    freezeOff(); lerpOff(tSave);
    frameStat(dt);
    updHud();
  }

  // ---------- v0.4 부드러운 화면: 고정 간격(1/30초) 계산 사이를 그림에서 보간 ----------
  // 계산은 30번/초 그대로(봇과 같은 결과), 그림은 화면 주사율(60·120·144Hz)마다 직전 → 지금 위치 사이로 섞어 그림 → 끊김 없음
  var LERP = [];
  function snapPrev() {
    var p = W.p; p.ix = p.x; p.iy = p.y;
    for (var i = 0; i < W.mobs.length; i++) { var o = W.mobs[i]; o.ix = o.x; o.iy = o.y; }
    for (var j = 0; j < W.shots.length; j++) { W.shots[j].ix = W.shots[j].x; W.shots[j].iy = W.shots[j].y; }
    for (var k = 0; k < W.eshots.length; k++) { W.eshots[k].ix = W.eshots[k].x; W.eshots[k].iy = W.eshots[k].y; }
    W.it0 = W.t;
  }
  function lerp1(o, k) { if (o.ix == null) return; var dx = o.x - o.ix, dy = o.y - o.iy; if (dx * dx + dy * dy > 90 * 90) return; LERP.push(o, o.x, o.y); o.x = o.ix + dx * k; o.y = o.iy + dy * k; }
  function lerpOn(k) {
    LERP.length = 0; if (k >= 1) return null;
    lerp1(W.p, k); for (var i = 0; i < W.mobs.length; i++) lerp1(W.mobs[i], k);
    for (var j = 0; j < W.shots.length; j++) lerp1(W.shots[j], k); for (var q = 0; q < W.eshots.length; q++) lerp1(W.eshots[q], k);
    var t = W.t; if (W.it0 != null && W.t - W.it0 < C.step * 1.5) W.t = W.it0 + (W.t - W.it0) * k; return t;
  }
  function lerpOff(t) { for (var i = 0; i < LERP.length; i += 3) { LERP[i].x = LERP[i + 1]; LERP[i].y = LERP[i + 2]; } LERP.length = 0; if (t != null) W.t = t; }
  // ---------- v0.5 타격 정지: 맞은 몹만 그림에서 잠깐 멈춤 (실제 시간 · 최대 50ms). 플레이어·입력·계산은 그대로 ----------
  var hitIds = [], killCs = [], FRZ = {}, FRZL = [], HS = { max: 0, n: 0, skipped: 0, kill: 0, killMax: 0, killMaxN: 0, killMaxB: 0, nN: 0, nB: 0 }, killSemi = { n: 0, t: -1e9, last: 0 };
  // (v0.5.2) 처치 히트스톱: 죽은 몹(hp ≤ 0)은 목록에서 빠져 FRZ 로 못 멈춤 → 그 몹의 쓰러지는 몸(corpse)을 ≤50ms 제자리에 (render.js)
  G.killStop = function (ms, big) { HS.kill++; if (ms > HS.killMax) HS.killMax = ms; if (big) { HS.nB++; if (ms > HS.killMaxB) HS.killMaxB = ms; } else { HS.nN++; if (ms > HS.killMaxN) HS.killMaxN = ms; } };
  function applyFreeze() {
    var now = performance.now();
    for (var k = 0; k < killCs.length; k++) if (killCs[k] && !killCs[k].hold) killCs[k].hold = now + killCs[k].holdMs;   // (v0.6) 처치 멈춤: 몸마다 제 길이
    if (!hitIds.length || hitStop <= 0) return;
    var ms = Math.min(50, hitStop * 1000);
    for (var i = 0; i < hitIds.length; i++) { var o = K.mobById(W, hitIds[i]); if (!o || o.hp <= 0) continue; var f = FRZ[o.id]; if (f && f.until > now) { f.until = Math.max(f.until, f.t0 + ms); continue; } FRZ[o.id] = { x: o.x, y: o.y, t0: now, until: now + ms, first: 0, last: 0 }; }
  }
  function freezeAll(ms) {   // 전설 장비: 화면 안 몹 전부 잠깐 멈춤 (그림만)
    var now = performance.now();
    for (var i = 0; i < W.mobs.length; i++) { var o = W.mobs[i]; if (o.hp <= 0 || Math.abs(o.x - W.p.x) > V.vw || Math.abs(o.y - W.p.y) > V.vh) continue; FRZ[o.id] = { x: o.x, y: o.y, t0: now, until: now + ms, first: 0, last: 0, big: 1 }; }
  }
  function freezeOn(now) {
    FRZL.length = 0;
    for (var id in FRZ) {
      var f = FRZ[id], o = K.mobById(W, +id);
      if (!o || now >= f.until) { if (f.first && !f.big) { var d = f.last - f.first; HS.n++; if (d > HS.max) HS.max = d; } delete FRZ[id]; continue; }
      if (!f.first) f.first = now; f.last = now;
      FRZL.push(o, o.x, o.y); o.x = f.x; o.y = f.y;
    }
  }
  function freezeOff() { for (var i = 0; i < FRZL.length; i += 3) { FRZL[i].x = FRZL[i + 1]; FRZL[i].y = FRZL[i + 2]; } FRZL.length = 0; }
  // 프레임 시간 기록 (check.js · 봇 보고용: 평균 fps · 1% 최저 · 최대 프레임 시간)
  var FT = [];
  function frameStat(dt) { FT.push(dt * 1000); if (FT.length > 1200) FT.shift(); }
  function frameReport() { var a = FT.slice(5).sort(function (x, y) { return x - y; }); if (!a.length) return null; var sum = 0; a.forEach(function (v) { sum += v; }); var n1 = Math.max(1, Math.floor(a.length * 0.01)), worst = a.slice(-n1), ws = 0; worst.forEach(function (v) { ws += v; }); return { n: a.length, avgFps: +(1000 / (sum / a.length)).toFixed(1), low1: +(1000 / (ws / n1)).toFixed(1), maxMs: +a[a.length - 1].toFixed(1) }; }

  // ---------- 장비·가방·캐릭터 창 (js/inv.js) ----------
  G.inv.init({ S: function () { return S; }, W: function () { return W; }, save: function () { save(); }, toast: toast, AU: AU, itemIcon: itemIcon, keys: function () { return keys; },
    confirm: confirmBox, use: function (k) { if (C.shop[k].kind === 'scroll') qScroll = k; else qPot = k; }, changed: function () { if (W && mode === 'play') updHud(); } });

  // ---------- 시작 ----------
  // 모바일(손가락만 있는 기기)은 안내 화면 — PC 전용
  var touchOnly = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  if (touchOnly) $('pcOnly').classList.remove('hidden');
  G.sprites.init(); R.init(cv); resize(); startMenuAnim();
  show('scr-title'); refreshTitle();
  setTimeout(refreshTitle, 400);   // 버기 그림(png) 읽은 뒤 다시
  // v0.5.1 (스프린트 #23 허브 핫픽스): 허브 「오늘의 보스」 칸은 #daily 로 들어온다.
  // PC: 저장(캐릭터)이 있으면 이어하기로 들어가 마을 동쪽 「도전의 돌」 옆에 서서 오늘의 보스 창을 연다 (게임 안 돌 → 창과 같은 길, 잠금 우회 없음: Lv 조건 그대로).
  // 저장이 없으면 첫 화면에 안내. 모바일(손가락만): PC 전용 안내에 「오늘의 보스는 PC에서」 줄을 보여 줌.
  function enterDaily() {
    if (touchOnly) { $('pcOnlyDaily').classList.remove('hidden'); return 'pc'; }
    var sv0 = ST.getSave();
    if (!sv0) { toast('⚔ 오늘의 보스: 새 모험을 시작해 Lv ' + C.daily.minLv + '부터 마을 동쪽 「도전의 돌」에서 도전해요', 'daily', 5000); return 'nosave'; }
    S = sv0; startPlay(false);
    var sp = K.stonePx(); W.p.x = sp.x; W.p.y = sp.y + 60; W.p.ix = W.p.x; W.p.iy = W.p.y; R.resetCam();
    $('help').classList.add('hidden');
    setTimeout(openStone, 60);
    return 'stone';
  }
  if (/#daily/.test(location.hash)) G.dailyEntry = enterDaily();
  requestAnimationFrame(function (t) { last = t; loop(t); });

  // 테스트 훅: file://·localhost 에서만 (운영 주소에서는 undefined)
  if (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    G.debug = {
      frames: function (reset) { var r = frameReport(); if (reset) FT.length = 0; return r; },
      hitStop: function (reset) { var r = { maxMs: +HS.max.toFixed(1), n: HS.n, skipped: HS.skipped, kill: HS.kill, killMaxMs: +HS.killMax.toFixed(1), killN: HS.nN, killMaxNorm: +HS.killMaxN.toFixed(1), killBig: HS.nB, killMaxBig: +HS.killMaxB.toFixed(1), semi: killSemi.last }; if (reset) { HS.max = 0; HS.n = 0; HS.kill = 0; HS.killMax = 0; HS.killMaxN = 0; HS.killMaxB = 0; HS.nN = 0; HS.nB = 0; } return r; }, keys: function () { return keys; }, q: function () { return { skill: qSkill, ult: qUlt, dodge: qDodge, scroll: qScroll, pot: qPot }; },
      S: function () { return S; }, W: function () { return W; },
      start: function (cls, o) { S = K.newChar(cls || 'knight', Date.now()); if (!(o && o.hook)) S.hook = 2;   /* 확인 도구는 기본으로 첫 훅을 건너뜀 (start(cls, {hook:true}) 로 켬) */ ST.setSave(S); startPlay(true); $('help').classList.add('hidden'); helpT = 0; },
      lv: function (n) { while (S.lv < n) K.addExp(S, W, C.expNeed(S.lv) - S.exp); buildSkills(); },
      give: function (g, m) { S.gold += g || 0; S.mats += m || 0; },
      tp: function (tx, ty) { W.p.x = (tx + 0.5) * C.world.tile; W.p.y = (ty + 0.5) * C.world.tile; W.ckT = 0; R.resetCam(); },
      region: function (i) { var s = C.regions[i].seed; this.tp(s[0], s[1]); },
      camp: function (i) { var c = W.wd.camps[i]; this.tp(c.x, c.y + 1); },
      inv: function () { return G.inv; }, invOpen: function (k) { G.inv.open(k); }, invClose: function () { G.inv.close(); },
      open: function (n, a) { ({ camp: openCamp, bag: function () { G.inv.open('bag'); }, char: function () { G.inv.open('char'); }, stash: function () { G.inv.open('stash'); }, map: openMap, pause: openPause, share: openShare, stone: openStone, pick: openSkills, skills: openSkills, codex: function (t) { if (t) cdxTab = t; openCodex(); } })[n](a); },
      close: function () { closeModal(); G.inv.close(); }, modal: function () { return modalKind; },
      lvupFx: function () { R.lvup(S.lv); AU.lvup(); },
      boss: function () { W.bossT[K.regionAt(W.p.x, W.p.y)] = 1; },
      dg: function (i) { var ok = K.enterDungeon(S, W, i); if (ok) R.resetCam(); return ok; },
      seek: function () { var n = K.nearestMob(W, W.p.x, W.p.y, 1e9); if (n && K.dist(n.x, n.y, W.p.x, W.p.y) > C.autoAggro) clickTo = { x: n.x, y: n.y }; },
      enh: function (slot, r) { var res = K.enhance(S, slot, r); enhSlot = slot; enhResult(res); return res; }
    };
  }
})();

/* 6번 v0.3 7단계 (1/1 인터페이스 회의): 장비창(페이퍼돌) + 가방 40칸 + 캐릭터 창 + 쉼터 창고.
 * 화면 양옆에 붙는 창 (왼쪽 = 캐릭터 C / 창고, 오른쪽 = 장비·가방 I). 둘 다 열어도 가운데 전투 화면이 보임. 열려 있으면 게임이 멈춤(1인용).
 * 조작: 끌어 놓기(가방 ↔ 몸 칸 ↔ 창고 · 상점 칸 = 팔기 · 창 밖(땅) = 버리기), 오른클릭 = 바로 끼기/빼기, Ctrl+클릭 또는 L = 잠금,
 *       마우스를 올리면 지금 낀 것과 나란히 비교(▲ 초록 / ▼ 빨강), Shift = 자세히. 모양·아이콘·이름 모두 오리지널. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, K = G.core;
  var X = null, root = null, dockL = null, dockR = null, tip = null, ghost = null;
  var L = '', Rr = '', tab = 'eq', ctab = 'stat', bulkG = 0, hover = null, drag = null, dollT = 0, raf = 0, PS = 1;
  var ESC = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' };
  function esc(s) { return String(s).replace(/[<>&"]/g, function (c) { return ESC[c]; }); }
  function S() { return X.S(); }
  function W() { return X.W(); }
  function gcol(it) { return C.gear.grades[it.grade].color; }
  function atCamp() { return W() && K.campNear(W()) >= 0; }

  // ---------- 몸 칸 자리 (페이퍼돌, 그림 250×300 안 좌표, 칸 40) ----------
  // 투구 = 머리 위 · 목걸이 = 목 옆 · 망토 = 어깨 옆 · 갑옷 = 몸 옆 · 무기 = 오른손 옆(세로로 긴 칸) · 보조 = 왼손 옆 · 장갑·반지 = 손 옆 · 신발 = 발 밑
  var SLOT = {
    helm: [105, 4, 40, 40], neck: [168, 56, 40, 40], cape: [42, 56, 40, 40], a: [204, 104, 40, 40], w: [204, 152, 40, 84],
    off: [6, 104, 40, 60], glove: [6, 172, 40, 40], ringL: [6, 220, 40, 40], ringR: [204, 244, 40, 40], boots: [105, 256, 40, 40]
  };
  var SIL = { helm: '⛑', neck: '📿', cape: '🧣', a: '🥋', w: '⚔', off: '🛡', glove: '🧤', ringL: '💍', ringR: '💍', boots: '👢' };
  function slotName(k) { return k === 'off' ? C.gear.offName[S().cls] : C.gear.slotName[k]; }

  // ---------- 능력 비교 ----------
  var CMPK = ['atk', 'def', 'hp', 'mp', 'spd', 'aspd', 'evade', 'skDmg', 'cdr', 'crit', 'hpReg', 'gold', 'boomR', 'chainN', 'blinkCd'];
  var CMPN = { atk: '공격', def: '방어', hp: '체력', mp: '마나', spd: '걷기', aspd: '공속', evade: '피하기' };
  function statName(k) { return CMPN[k] || C.gear.affix[k].name; }
  function fmtV(k, v) { var A = C.gear.affix[k]; return (A && A.pct) || k === 'aspd' || k === 'evade' ? Math.round(v * 1000) / 10 + '%' : k === 'hpReg' ? (Math.round(v * 10) / 10) + '' : Math.round(v) + ''; }
  function totOf(it) { var o = {}; if (!it) return o; var v = K.gearVal(it, S().cls), a = K.affOf(it), k; for (k in v) if (v[k]) o[k] = v[k]; for (k in a) o[k] = (o[k] || 0) + a[k]; return o; }
  function keyFor(it) { return K.slotKey(S(), it); }
  /** 정말 더 좋은가 (끼워 본 뒤 능력 점수가 오를 때만 ▲) */
  function gain(it) { return K.upgradeGain(S(), it, keyFor(it)); }
  function isUp(it) { return gain(it) > 0.5; }

  /** 장비 카드 (툴팁 한 장). cmpTo 가 있으면 줄마다 ▲▼ */
  function card(it, title, cmpTo, detail) {
    var s = S(), gr = C.gear.grades[it.grade], a = totOf(it), b = cmpTo !== undefined ? totOf(cmpTo) : null, rows = [];
    CMPK.forEach(function (k) {
      var x = a[k] || 0, y = b ? b[k] || 0 : 0; if (!x && !(b && y)) return;
      var d = x - y, cls = !b || Math.abs(d) < 1e-6 ? '' : (k === 'aspd' ? d > 0 : d > 0) ? 'up' : 'dn';
      rows.push('<div class="r ' + cls + '"><span>' + statName(k) + '</span><b>' + (x ? '+' + fmtV(k, x) : '—') + '</b>' + (b ? '<em>' + (cls ? (d > 0 ? '▲' : '▼') + fmtV(k, Math.abs(d)) : '') + '</em>' : '') + '</div>');
    });
    var h = '<div class="tcard" style="--g:' + gr.color + '"><div class="tt">' + esc(title) + '</div><div class="th"><span class="ti">' + X.itemIcon(it) + '</span><div><b>' + esc(K.itemName(s, it)) + '</b><small><i style="color:' + gr.color + '">' + gr.name + '</i> · ' + slotName(it.slot === 'ring' ? 'ringL' : it.slot) + (it.lk ? ' · 🔒 잠김' : '') + '</small></div></div>';
    h += '<div class="trs">' + rows.join('') + '</div>';
    if (it.u) { var U = C.gear.uniques[it.u]; h += '<div class="tu">★ ' + esc(U.name) + '<br><small>' + esc(U.desc) + '</small></div>'; }
    if (detail) h += '<div class="td">' + C.regions[it.tier].name + ' 단계(' + (it.tier + 1) + ') · 강화 +' + it.enh + '<br>판매 🪙' + K.sellPrice(it) + ' · 분해 💎' + K.salvageOf(it) + '<br>옵션 ' + (it.af || []).length + '줄' + (it.u ? ' + 고유' : '') + '</div>';
    return h + '</div>';
  }
  function tipHtml(src, detail) {
    var s = S(), it = itemOf(src); if (!it) return '';
    if (src.list === 'eq') return '<div class="tcol">' + card(it, '착용 중 · ' + slotName(src.i), undefined, detail) + '</div>' + (detail ? '' : '<p class="th2">오른클릭 = 빼기 · 끌어서 가방으로</p>');
    var key = keyFor(it), cur = s.gear[key], g = gain(it);
    var verdict = '<p class="verd ' + (g > 0.5 ? 'up' : 'dn') + '">' + (cur ? (g > 0.5 ? '▲ 지금 것보다 좋아요 (+' + Math.round(g) + ')' : '▼ 지금 것보다 약해요 (' + Math.round(g) + ')') : (g > 0.5 ? '▲ 빈 칸에 끼면 세져요' : '')) + '</p>';
    var h = '<div class="tcol">' + card(it, src.list === 'stash' ? '창고' : '가방', cur || null, detail) + verdict + '</div>';
    if (cur) h += '<div class="tcol">' + card(cur, '착용 중 · ' + slotName(key), undefined, detail) + '</div>';
    if (!detail) h += '<p class="th2">오른클릭 = 끼기 · 끌어 놓기 · Ctrl+클릭/L = 잠금 · Shift = 자세히</p>';
    return h;
  }
  function itemOf(src) { var s = S(); if (!src) return null; return src.list === 'eq' ? s.gear[src.i] : src.list === 'stash' ? s.stash[src.i] : s.bag[src.i]; }
  function parseSrc(str) { if (!str) return null; var a = str.split(':'); return { list: a[0], i: a[0] === 'eq' ? a[1] : +a[1] }; }

  // ---------- 칸 그리기 ----------
  function cellHtml(it, src, dz, extra) {
    if (!it) return '<div class="c em" data-dz="' + dz + '"></div>';
    return '<div class="c" data-src="' + src + '" data-dz="' + dz + '" style="--g:' + gcol(it) + '">' + X.itemIcon(it) + (it.enh ? '<span class="e">+' + it.enh + '</span>' : '') + (it.u ? '<span class="u">★</span>' : '') + (it.lk ? '<span class="lk">🔒</span>' : '') + (extra || '') + '</div>';
  }
  function bagCells() {
    var s = S(), h = '';
    for (var i = 0; i < C.gear.bag; i++) { var it = s.bag[i]; h += cellHtml(it, 'bag:' + i, 'bag:' + i, it && isUp(it) ? '<span class="up">▲</span>' : ''); }
    return h;
  }
  function consCells() {
    var s = S(), list = [{ ic: '💎', n: s.mats, nm: '반짝돌 (강화 재료)' }];
    C.potKeys.concat(C.scrollKeys).forEach(function (k) { var it = C.shop[k], n = it.kind === 'scroll' ? s.scrolls[k] : s.pots[k]; list.push({ ic: it.icon, n: n, nm: it.name, use: k }); });
    var h = list.map(function (q) { return '<div class="c cs' + (q.n ? '' : ' off') + '"' + (q.use ? ' data-use="' + q.use + '"' : '') + ' title="' + esc(q.nm) + (q.use ? ' · 눌러서 쓰기' : '') + '">' + q.ic + '<b>' + q.n + '</b></div>'; }).join('');
    for (var i = list.length; i < 20; i++) h += '<div class="c em"></div>';
    return h;
  }
  function dollHtml() {
    var s = S(), h = '<div class="doll"><canvas id="dollCv"></canvas>';
    C.gear.keys.forEach(function (k) {
      var it = s.gear[k], q = SLOT[k], st = 'left:' + q[0] + 'px;top:' + q[1] + 'px;width:' + q[2] + 'px;height:' + q[3] + 'px';
      if (!it) h += '<div class="c ds em" data-dz="eq:' + k + '" style="' + st + '" title="' + slotName(k) + '"><span class="sil">' + (k === 'off' ? C.gear.offIcon[s.cls] : SIL[k]) + '</span></div>';
      else h += '<div class="c ds" data-src="eq:' + k + '" data-dz="eq:' + k + '" style="' + st + ';--g:' + gcol(it) + '">' + X.itemIcon(it) + (it.enh ? '<span class="e">+' + it.enh + '</span>' : '') + (it.u ? '<span class="u">★</span>' : '') + '</div>';
    });
    var st = K.stats(s);
    h += '</div><div class="dst"><div><span>전투력</span><b>' + K.power(s) + '</b></div><div><span>공격</span><b>' + st.atk + '</b></div><div><span>방어</span><b>' + st.def + '</b></div><div><span>체력 · 마나</span><b>' + st.hp + ' · ' + st.mp + '</b></div></div>';
    return h;
  }
  function renderR() {
    var s = S(), camp = atCamp(), h = '<div class="dk-h"><b>장비 · 가방</b><kbd>I</kbd>' + (camp ? '<button class="hb" data-a="stash">📦 창고</button>' : '') + '<button class="x" data-a="closeR" aria-label="닫기">✕</button></div><div class="dk-b inv">';
    h += '<div class="lc">' + dollHtml() + '</div><div class="rc">';
    h += '<div class="tabs2"><button data-tab="eq" class="' + (tab === 'eq' ? 'on' : '') + '">장비 ' + s.bag.length + '/' + C.gear.bag + '</button><button data-tab="mat" class="' + (tab === 'mat' ? 'on' : '') + '">재료 · 두루마리</button><span class="sp"></span>' + (tab === 'eq' ? '<button data-a="sort" class="sb">정렬</button>' : '') + '</div>';
    if (tab === 'eq') {
      h += '<div class="bgrid" data-zone="bag">' + bagCells() + '</div>';
      var opts = C.gear.grades.slice(0, 3).map(function (g, i) { return '<option value="' + i + '"' + (bulkG === i ? ' selected' : '') + '>' + g.name + (i ? ' 이하' : '만') + '</option>'; }).join('');
      var pv = preview(bulkG);
      h += '<div class="bulk"><select data-a="bulkG" aria-label="일괄 등급">' + opts + '</select><button data-a="bsell"' + (pv.n ? '' : ' disabled') + '>일괄 판매 🪙' + pv.gold + '</button><button data-a="bsalv"' + (pv.mats ? '' : ' disabled') + '>일괄 분해 💎' + pv.mats + '</button><small>' + pv.n + '개 · 🔒 잠긴 것 빼고</small></div>';
      if (camp) {
        h += '<div class="sellz" data-dz="sell">🪙 여기에 끌어 놓으면 팔아요</div>';
        var bb = W().buyback || [];
        h += '<div class="bbr"><span>되사기</span>' + bb.map(function (q, i) { return '<div class="c bb" data-bb="' + i + '" style="--g:' + gcol(q.it) + '" title="' + esc(K.itemName(s, q.it)) + ' · 🪙' + q.g + '">' + X.itemIcon(q.it) + '<b>' + q.g + '</b></div>'; }).join('') + (bb.length ? '' : '<small>판 것이 여기 남아요 (' + C.gear.buyback + '개)</small>') + '</div>';
      }
    } else h += '<div class="bgrid cons">' + consCells() + '</div>';
    h += '<div class="money">🪙 ' + s.gold + ' · 💎 ' + s.mats + '</div>';
    h += '<p class="hint">오른클릭 = 끼기 · 끌어서 옮기기 · 창 밖(땅)으로 끌면 버리기' + (camp ? ' · 상점 칸으로 끌면 팔기' : '') + ' · Ctrl+클릭 = 잠금</p>';
    h += '</div></div>';
    dockR.innerHTML = h; dockR.classList.remove('hidden');
  }
  function preview(maxG) {
    var r = { n: 0, gold: 0, mats: 0 };
    S().bag.forEach(function (it) { if (it.lk || it.grade > maxG) return; r.n++; r.gold += K.sellPrice(it); r.mats += K.salvageOf(it); });
    return r;
  }
  function renderStash() {
    var s = S(), h = '<div class="dk-h"><b>창고</b><small>' + s.stash.length + '/' + C.gear.stash + '</small><button class="hb" data-a="ssort">정렬</button><button class="x" data-a="closeL" aria-label="닫기">✕</button></div><div class="dk-b"><div class="sgrid" data-zone="stash">';
    for (var i = 0; i < C.gear.stash; i++) h += cellHtml(s.stash[i], 'stash:' + i, 'stash:' + i);
    h += '</div><p class="hint">가방과 창고 사이를 끌어 놓아요 · 오른클릭 = 반대쪽으로 · 쉼터마다 같은 창고</p></div>';
    dockL.innerHTML = h; dockL.classList.remove('hidden');
  }
  function renderChar() {
    var s = S(), st = K.stats(s), c = C.classes[s.cls], pc = function (v) { return Math.round(v * 1000) / 10 + '%'; };
    var h = '<div class="dk-h"><b>' + c.icon + ' ' + c.name + ' · Lv ' + s.lv + '</b><kbd>C</kbd><button class="x" data-a="closeL" aria-label="닫기">✕</button></div><div class="dk-b"><canvas id="charCv"></canvas>';
    h += '<div class="pw">전투력 <b>' + K.power(s) + '</b></div><div class="tabs2"><button data-ctab="stat" class="' + (ctab === 'stat' ? 'on' : '') + '">능력치</button><button data-ctab="rec" class="' + (ctab === 'rec' ? 'on' : '') + '">기록</button></div>';
    var rows = ctab === 'stat' ? [['공격', st.atk], ['방어', st.def], ['체력', st.hp], ['마나', st.mp], ['공격 간격', st.aspd.toFixed(2) + '초'], ['걷기', Math.round(st.spd)], ['피하기', pc(st.evade)], ['치명타', pc(C.crit + (st.crit || 0))], ['스킬 위력', '+' + pc(st.skDmg || 0)], ['대기시간 줄임', pc(st.cdr || 0)], ['초당 체력 회복', st.hpRegen.toFixed(1)], ['골드 더 얻기', '+' + pc(st.gold || 0)]] :
      [['처치', s.stats.kills], ['대장', s.stats.bossKills], ['던전 클리어', s.stats.dgClear + ' / ' + s.stats.dgTry], ['「' + C.dungeon.ch.name + '」 최고', s.stats.chBest ? K.fmtT(s.stats.chBest) : '—'], ['최고 강화', '+' + K.bestEnh(s)], ['쓰러짐', s.stats.deaths], ['노는 시간', Math.round(s.stats.playSec / 60) + '분']];
    if (ctab === 'stat') {   // v0.4 세팅 요약: 어떤 스킬이 얼마나 커졌나
      var bl = []; if (st.boomR) bl.push('광역 범위 +' + pc(st.boomR)); if (st.chainN) bl.push('연쇄 +' + st.chainN); if (st.blinkCd) bl.push(C.dodge[s.cls].name + ' 대기 −' + pc(st.blinkCd)); if (st.skDmg) bl.push('스킬 위력 +' + pc(st.skDmg)); if (st.cdr) bl.push('대기 −' + pc(st.cdr));
      var A = C.alert[(s.alert || 1) - 1];
      rows = rows.concat([['세팅', bl.length ? bl.join(' · ') : '아직 없음'], ['격리 경보', '<span style="color:' + A.col + '">' + A.name + '</span>'], ['인장석', s.sigils || 0]]);
    }
    h += '<div class="stab">' + rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div></div>';
    dockL.innerHTML = h; dockL.classList.remove('hidden');
  }
  function render() {
    if (Rr) renderR(); else { dockR.classList.add('hidden'); dockR.innerHTML = ''; }
    dockL.classList.toggle('st', L === 'stash');
    if (L === 'stash') renderStash(); else if (L === 'char') renderChar(); else { dockL.classList.add('hidden'); dockL.innerHTML = ''; }
    sizeCanvases(); paint(); hideTip();
  }

  // ---------- 그림 (페이퍼돌 · 캐릭터 창) ----------
  function sizeCanvases() {
    var dpr = Math.min(2, window.devicePixelRatio || 1) * PS;
    [['dollCv', 250, 300], ['charCv', 276, 210]].forEach(function (q) { var c = document.getElementById(q[0]); if (c) { c.width = Math.round(q[1] * dpr); c.height = Math.round(q[2] * dpr); c.style.width = q[1] + 'px'; c.style.height = q[2] + 'px'; c.dataset.k = dpr; } });
  }
  function paint() {
    var s = S(); if (!s) return;
    [['dollCv', 125, 250, 190], ['charCv', 138, 192, 160]].forEach(function (q) {
      var c = document.getElementById(q[0]); if (!c) return;
      var g = c.getContext('2d'), k = +c.dataset.k || 1; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, 0, 0);
      var gr = g.createRadialGradient(q[1], q[2] - q[3] * 0.45, 10, q[1], q[2] - q[3] * 0.45, q[3] * 0.75); gr.addColorStop(0, 'rgba(120,110,150,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      G.heroes.draw(g, s.cls, q[1], q[2], { t: dollT, face: 1, gear: s.gear }, q[3] / G.heroes.HEIGHT[s.cls]);
    });
  }
  function tick(now) {
    raf = 0; if (!isOpen()) return;
    dollT = now / 1000; paint(); raf = requestAnimationFrame(tick);
  }

  // ---------- 툴팁 ----------
  var mx = 0, my = 0;
  function showTip(src) {
    hover = src; if (!src || !itemOf(src)) { hideTip(); return; }
    tip.innerHTML = tipHtml(src, !!X.keys().shift); tip.classList.remove('hidden'); placeTip();
  }
  function placeTip() {
    if (tip.classList.contains('hidden')) return;
    var w = tip.offsetWidth * PS, h = tip.offsetHeight * PS, x = mx + 18, y = my + 14;
    if (x + w > window.innerWidth - 6) x = mx - w - 18; if (x < 6) x = 6;
    if (y + h > window.innerHeight - 6) y = window.innerHeight - h - 6; if (y < 6) y = 6;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function hideTip() { hover = null; if (tip) tip.classList.add('hidden'); }

  // ---------- 행동 ----------
  function after(msg, snd) { X.save(); if (msg) X.toast(msg, 'inv'); if (snd) X.AU[snd](); render(); X.changed(); }
  function act(src, dz, ev) {
    var s = S(), w = W(), it = itemOf(src); if (!it) return;
    var t = dz ? parseSrc(dz) : null;
    if (src.list === 'bag') {
      if (!t) return dropToGround(src.i);
      if (t.list === 'bag') { if (K.bagMove(s, src.i, t.i)) after(); return; }
      if (t.list === 'eq') { if (K.equipTo(s, src.i, t.i)) after('끼었어요: ' + K.itemName(s, s.gear[t.i]), 'success'); else X.toast('그 칸엔 안 맞아요 (' + slotName(t.i) + ' 칸)', 'inv'); return; }
      if (t.list === 'stash') { if (K.stashPut(s, src.i, t.i < s.stash.length ? t.i : null)) after(); else X.toast('창고가 꽉 찼어요', 'inv'); return; }
      if (t.list === 'sell') { sellOne(src.i); return; }
    } else if (src.list === 'eq') {
      if (t && t.list === 'bag') { if (K.unequipTo(s, src.i, t.i < s.bag.length ? t.i : null)) after('뺐어요'); else X.toast(src.i === 'w' || src.i === 'a' ? slotName(src.i) + '는 다른 ' + slotName(src.i) + ' 위에 놓아 바꿔 껴요' : '가방이 꽉 찼어요', 'inv'); return; }
      if (t && t.list === 'eq' && /^ring/.test(src.i) && /^ring/.test(t.i) && src.i !== t.i) { K.swapRings(s); after(); return; }
      if (!t) X.toast('낀 장비는 가방으로 먼저 빼요', 'inv');
    } else if (src.list === 'stash') {
      if (t && t.list === 'bag') { if (K.stashTake(s, src.i, t.i < s.bag.length ? t.i : null)) after(); else X.toast('가방이 꽉 찼어요', 'inv'); return; }
      if (t && t.list === 'stash') { if (K.stashMove(s, src.i, t.i)) after(); return; }
    }
    void w; void ev;
  }
  function sellOne(bi) {
    var s = S(), it = s.bag[bi]; if (!it) return;
    if (it.lk) { X.toast('🔒 잠긴 장비는 못 팔아요 (Ctrl+클릭으로 풀기)', 'inv'); return; }
    var g = K.sellBB(s, W(), bi); after('🪙 +' + g + ' (되사기 칸에 남아요)', 'coin');
  }
  function dropToGround(bi) {
    var s = S(), it = s.bag[bi]; if (!it) return;
    if (it.lk) { X.toast('🔒 잠긴 장비는 못 버려요', 'inv'); return; }
    var go = function () { if (K.dropItem(s, W(), bi)) after('발밑에 내려놓았어요 (다시 주울 수 있어요)'); };
    if (it.grade >= 1) X.confirm('<b style="color:' + gcol(it) + '">' + esc(K.itemName(s, it)) + '</b> (' + C.gear.grades[it.grade].name + ') 을 땅에 버릴까요? 다시 주울 수 있어요.', '버리기', go); else go();
  }
  function rightClick(src) {
    var s = S(), it = itemOf(src); if (!it) return;
    if (src.list === 'bag') { if (L === 'stash') { if (K.stashPut(s, src.i, null)) after(); else X.toast('창고가 꽉 찼어요', 'inv'); return; } if (K.equip(s, src.i)) after('끼었어요', 'success'); }
    else if (src.list === 'eq') { if (K.unequip(s, src.i)) after('뺐어요'); else X.toast(src.i === 'w' || src.i === 'a' ? slotName(src.i) + '는 늘 끼고 있어요 (바꿔 끼기만)' : '가방이 꽉 찼어요', 'inv'); }
    else if (src.list === 'stash') { if (K.stashTake(s, src.i, null)) after(); else X.toast('가방이 꽉 찼어요', 'inv'); }
  }
  function lock(src) { if (!src || src.list === 'eq') return; if (K.toggleLock(S(), src.list === 'stash' ? 'stash' : 'bag', src.i)) { var it = itemOf(src); after(it.lk ? '🔒 잠갔어요 (팔기·버리기·일괄에서 빠져요)' : '🔓 잠금을 풀었어요'); } }
  function bulkDo(mode) {
    var pv = preview(bulkG); if (!pv.n) return;
    var nm = C.gear.grades[bulkG].name + (bulkG ? ' 이하' : '');
    X.confirm(nm + ' 장비 ' + pv.n + '개를 ' + (mode === 'salvage' ? '분해해 💎 ' + pv.mats + '개를 얻을까요?' : '팔아 🪙 ' + pv.gold + '을 얻을까요?') + ' (🔒 잠긴 것은 빠져요)', mode === 'salvage' ? '분해' : '팔기', function () {
      var r = K.bulk(S(), mode === 'salvage' ? null : W(), bulkG, mode); after(mode === 'salvage' ? '💎 +' + r.mats + ' (' + r.n + '개 분해)' : '🪙 +' + r.gold + ' (' + r.n + '개 판매)', 'coin');
    });
  }

  // ---------- 끌어 놓기 (마우스) ----------
  function dzAt(x, y) {
    var el = document.elementFromPoint(x, y); if (!el) return { dz: null, out: true };
    var z = el.closest ? el.closest('[data-dz]') : null; if (z) return { dz: z.dataset.dz };
    var inDock = el.closest && el.closest('.dock'); return { dz: null, out: !inDock && el.id === 'game' };
  }
  function onDown(e) {
    var c = e.target.closest && e.target.closest('[data-src]'); if (!c) return;
    var src = parseSrc(c.dataset.src);
    if (e.button === 2) { e.preventDefault(); rightClick(src); return; }
    if (e.button !== 0) return;
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); lock(src); return; }
    e.preventDefault();
    drag = { src: src, x0: e.clientX, y0: e.clientY, on: false, el: c };
  }
  function onMove(e) {
    mx = e.clientX; my = e.clientY;
    if (drag) {
      if (!drag.on && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 5) {
        drag.on = true; drag.el.classList.add('dragging'); ghost.innerHTML = X.itemIcon(itemOf(drag.src)); ghost.style.setProperty('--g', gcol(itemOf(drag.src))); ghost.classList.remove('hidden');
        showTip(drag.src);   // 끄는 동안에도 비교 툴팁 유지
      }
      if (drag.on) {
        ghost.style.left = (e.clientX - 22) + 'px'; ghost.style.top = (e.clientY - 22) + 'px';
        var d = dzAt(e.clientX, e.clientY), sz = dockR.querySelector('.sellz');
        Array.prototype.forEach.call(document.querySelectorAll('.dock .hov'), function (q) { q.classList.remove('hov'); });
        if (d.dz) { var zel = document.querySelector('[data-dz="' + d.dz + '"]'); if (zel) zel.classList.add('hov'); }
        if (sz) sz.textContent = d.dz === 'sell' && drag.src.list === 'bag' ? '🪙 +' + K.sellPrice(itemOf(drag.src)) + ' 에 팔기 (놓으면 판매)' : '🪙 여기에 끌어 놓으면 팔아요';
        root.classList.toggle('outdrop', !!d.out && drag.src.list === 'bag');
        placeTip();
      }
      return;
    }
    var c = e.target.closest && e.target.closest('.dock [data-src]');
    if (c) { var src = parseSrc(c.dataset.src); if (!hover || hover.list !== src.list || hover.i !== src.i) showTip(src); else placeTip(); }
    else if (hover) hideTip();
  }
  function onUp(e) {
    if (!drag) return;
    var d0 = drag; drag = null; ghost.classList.add('hidden'); root.classList.remove('outdrop');
    Array.prototype.forEach.call(document.querySelectorAll('.dock .hov, .dock .dragging'), function (q) { q.classList.remove('hov'); q.classList.remove('dragging'); });
    if (!d0.on) return;
    var d = dzAt(e.clientX, e.clientY);
    if (!d.dz && !d.out) { render(); return; }   // 창 안의 빈 곳: 그대로
    act(d0.src, d.dz, e);
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-a],[data-tab],[data-ctab],[data-use],[data-bb]'); if (!b || b.tagName === 'SELECT') return;
    X.AU.click();
    if (b.dataset.tab) { tab = b.dataset.tab; render(); return; }
    if (b.dataset.ctab) { ctab = b.dataset.ctab; render(); return; }
    if (b.dataset.use) { var k = b.dataset.use; if (!(C.shop[k].kind === 'scroll' ? S().scrolls[k] : S().pots[k])) return; close(); X.use(k); return; }
    if (b.dataset.bb != null) { if (K.buyBack(S(), W(), +b.dataset.bb)) after('되샀어요', 'coin'); else X.toast('골드가 모자라거나 가방이 꽉 찼어요', 'inv'); return; }
    var a = b.dataset.a;
    if (a === 'closeR') { Rr = ''; if (L === 'stash') L = ''; render(); X.changed(); }
    else if (a === 'closeL') { L = ''; render(); X.changed(); }
    else if (a === 'stash') { L = L === 'stash' ? '' : 'stash'; render(); }
    else if (a === 'sort') { K.sortBag(S()); after('정렬했어요'); }
    else if (a === 'ssort') { var s = S(), keep = s.bag; s.bag = s.stash; K.sortBag(s); s.stash = s.bag; s.bag = keep; after('창고를 정렬했어요'); }
    else if (a === 'bsell') bulkDo('sell');
    else if (a === 'bsalv') bulkDo('salvage');
  }

  // ---------- 열기 · 닫기 ----------
  function isOpen() { return !!(L || Rr); }
  function open(kind) {
    if (kind === 'bag') Rr = 'bag';
    else if (kind === 'char') L = 'char';
    else if (kind === 'stash') { Rr = 'bag'; L = 'stash'; }
    render(); if (!raf) raf = requestAnimationFrame(tick); X.changed();
  }
  function toggle(kind) {
    if (kind === 'bag') { if (Rr) { Rr = ''; if (L === 'stash') L = ''; render(); X.changed(); return; } }
    else if (kind === 'char') { if (L === 'char') { L = ''; render(); X.changed(); return; } }
    open(kind);
  }
  function close() { L = ''; Rr = ''; drag = null; if (ghost) ghost.classList.add('hidden'); render(); X.changed(); }
  function resize(V) {
    if (!root) return;
    PS = Math.min(V.scale, 1.25);   // 1920×1080 에서 C + I 를 같이 열어도 가운데 650px 보임, 칸 47px
    var top = Math.round(58 * V.scale);
    dockR.style.transform = 'scale(' + PS + ')'; dockR.style.top = top + 'px';
    dockL.style.transform = 'scale(' + PS + ')'; dockL.style.top = top + 'px';
    tip.style.transform = 'scale(' + PS + ')'; ghost.style.transform = 'scale(' + PS + ')';
    // 아래 HUD(구슬·스킬 바) 위까지만: 창 높이에 맞춰 줄임
    var maxH = (window.innerHeight - top - 8) / PS; dockR.style.maxHeight = maxH + 'px'; dockL.style.maxHeight = maxH + 'px';
    if (isOpen()) { sizeCanvases(); paint(); }
  }
  function init(ctx) {
    X = ctx;
    root = document.createElement('div'); root.id = 'docks';
    root.innerHTML = '<div class="dock L hidden" id="dockL"></div><div class="dock R hidden" id="dockR"></div><div id="itip" class="hidden"></div><div id="ghost" class="hidden"></div>';
    document.body.appendChild(root);
    dockL = document.getElementById('dockL'); dockR = document.getElementById('dockR'); tip = document.getElementById('itip'); ghost = document.getElementById('ghost');
    [dockL, dockR].forEach(function (d) {
      d.addEventListener('pointerdown', onDown); d.addEventListener('click', onClick);
      d.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      d.addEventListener('change', function (e) { if (e.target.dataset.a === 'bulkG') { bulkG = +e.target.value; render(); } });
      d.addEventListener('pointerleave', function () { if (!drag) hideTip(); });
    });
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
  }
  /** 열려 있을 때 키 (main 이 넘김). 처리했으면 true */
  function key(k) {
    if (k === 'l' && hover) { lock(hover); return true; }
    if (k === 'shift' && hover) { showTip(hover); return true; }
    return false;
  }
  function keyUp(k) { if (k === 'shift' && hover) showTip(hover); }
  G.inv = { init: init, open: open, toggle: toggle, close: close, isOpen: isOpen, resize: resize, key: key, keyUp: keyUp, refresh: function () { if (isOpen()) render(); }, side: function () { return { L: L, R: Rr }; }, act: act, rightClick: rightClick, isUp: isUp };
})();

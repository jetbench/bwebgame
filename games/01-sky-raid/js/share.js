/* 공유 카드: 결과 화면(클리어·게임오버)의 「공유」. 캔버스로 PNG 카드를 그린다
 * (게임 이름·날짜·스테이지·점수·강탈 수·도감 n/12·버기 비행기). 맵·적 배치·보스 이름은 넣지 않는다 (스포일러 없음).
 * navigator.share({ files }) → 안 되면 그림 창: 다운로드 버튼 + 「이미지를 길게 눌러 저장」 안내.
 * file:// 에서 버기 PNG 를 그리면 캔버스가 더럽혀져 PNG 를 못 뽑으므로, 그때는 같은 path 로 구운 버기로 다시 그린다. */
(function () {
  'use strict';
  var G = window.G;
  var C = G.CONFIG, P = C.palette;
  var CW = 720, CH = 960, K = 2;   // 논리 360 x 480, 2배

  var overlay = null, lastUrl = null;

  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function dateKo(d) { var a = d.split('-'); return a[0] + '. ' + (+a[1]) + '. ' + (+a[2]) + '.'; }

  function draw(c, info) {
    var A = G.art, F = A.FONT, INK = P.ink;
    c.setTransform(K, 0, 0, K, 0, 0);
    var g = c.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, P.skyTop); g.addColorStop(1, P.skyBot);
    c.fillStyle = g; c.fillRect(0, 0, 360, 480);
    A.cloud(c, 60, 120, 150, '#fff', 0.7); A.cloud(c, 300, 70, 130, '#fff', 0.6); A.cloud(c, 290, 260, 170, '#fff', 0.5);
    function t(s, x, y, size, col, stroke, align) {
      c.font = '900 ' + size + 'px ' + F; c.textAlign = align || 'center'; c.textBaseline = 'middle';
      if (stroke) { c.lineJoin = 'round'; c.lineWidth = stroke; c.strokeStyle = INK; c.strokeText(s, x, y); }
      c.fillStyle = col; c.fillText(s, x, y);
    }
    t('버기 스카이 레이드', 180, 42, 30, '#fff', 6);
    var sub = info.daily ? '☀ 오늘의 비행 · ' + dateKo(info.date)
      : '스테이지 ' + info.stage + (info.clear ? ' 클리어!' : ' 도전') + ' · ' + dateKo(info.date);
    if (info.daily && G.daily.isNewYear(info.date)) { sub = '2027 첫 기록 · ' + sub; t(sub, 180, 78, 13, P.scarf, 4); }   // 2027-01-01 하루, 오늘의 비행 공유만 (v0.2.1: 일반 스테이지엔 안 붙음)
    else t(sub, 180, 78, 15, P.scarf, 4);
    // 버기 비행기 (소품: 비행기·고글·스카프 꼬리. 버기 몸은 그대로, 같은 비율로 키우기만)
    c.save(); c.translate(180, 168); c.scale(2.4, 2.4); A.plane(c, 0, 0, 0.35, 0, 1); c.restore();
    // 기록 판
    A.rr(c, 36, 266 + 5, 288, 156, 20); c.fillStyle = 'rgba(26,34,51,0.9)'; c.fill();
    A.rr(c, 36, 266, 288, 156, 20); c.fillStyle = P.cream; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    t('점수', 60, 296, 14, '#5A6070', 0, 'left'); t(fmt(info.score), 300, 296, 24, P.magenta, 0, 'right');
    c.fillStyle = 'rgba(26,34,51,0.12)'; c.fillRect(56, 318, 248, 2);
    t('⚙ 강탈', 60, 344, 15, INK, 0, 'left'); t(info.steals + '개', 300, 344, 19, INK, 0, 'right');
    t('표하슬핑 도감', 60, 386, 15, INK, 0, 'left'); t(info.dex + ' / 12', 300, 386, 19, info.dex >= 12 ? '#C08A00' : INK, 0, 'right');
    t('나도 날아 보기 ▶', 180, 446, 14, '#fff', 4);
    t('jetbench.github.io/bwebgame', 180, 468, 10, INK, 0);
  }

  /** 카드 캔버스 + PNG dataURL. 더럽혀진 캔버스면 path 버기로 다시 */
  function build(info) {
    var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    var c = cv.getContext('2d');
    draw(c, info);
    var url = null;
    try { url = cv.toDataURL('image/png'); } catch (e) { url = null; }
    if (!url) {
      G.sprites.useVector(true);
      try { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, CW, CH); draw(c, info); url = cv.toDataURL('image/png'); }
      catch (e2) { url = null; }
      G.sprites.useVector(false);
      if (!url) { cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; c = cv.getContext('2d'); G.sprites.useVector(true); draw(c, info); G.sprites.useVector(false); try { url = cv.toDataURL('image/png'); } catch (e3) { url = null; } }
    }
    return { canvas: cv, url: url };
  }
  function toFile(url, name) {
    var b64 = url.split(',')[1], bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    var blob = new Blob([u8], { type: 'image/png' });
    try { return new File([blob], name, { type: 'image/png' }); } catch (e) { blob.name = name; return blob; }
  }
  function text(info) {
    var what = info.daily ? '오늘의 비행(' + info.date + ')' : '스테이지 ' + info.stage + (info.clear ? ' 클리어' : '');
    return (info.daily && G.daily.isNewYear(info.date) ? '🎉 2027 첫 기록 · ' : '') + '버기 스카이 레이드 ' + what + ' · 점수 ' + fmt(info.score) + ' · 강탈 ' + info.steals + '개 · 도감 ' + info.dex + '/12\n' + C.shareUrl;
  }

  function close() { if (overlay) { overlay.remove(); overlay = null; } }
  /** 대체 길: 카드 그림 + 다운로드 + 길게 눌러 저장 안내 */
  function showOverlay(url, name, info, why) {
    close();
    var d = document.createElement('div');
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '공유 카드');
    d.style.cssText = 'position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;' +
      'background:rgba(26,34,51,0.82);padding:16px;box-sizing:border-box;font-family:' + G.art.FONT + ';color:#fff;touch-action:auto;';
    var img = document.createElement('img');
    img.src = url; img.alt = '버기 스카이 레이드 공유 카드';
    img.style.cssText = 'max-width:min(86vw,360px);max-height:62vh;border-radius:16px;border:3px solid #1A2233;box-shadow:0 6px 0 #1A2233;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto;touch-action:auto;';
    var p = document.createElement('div');
    p.style.cssText = 'font-weight:800;font-size:14px;text-align:center;line-height:1.5;max-width:360px;';
    p.textContent = (why ? why + ' ' : '') + '이미지를 길게 눌러 저장하거나, 다운로드를 눌러 주세요.';
    var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;';
    var bs = 'min-width:120px;min-height:44px;border-radius:14px;border:2.5px solid #1A2233;font:900 16px ' + G.art.FONT + ';color:#1A2233;cursor:pointer;';
    var a = document.createElement('a');
    a.href = url; a.download = name; a.textContent = '다운로드';
    a.style.cssText = bs + 'background:' + P.buggi + ';color:#fff;display:flex;align-items:center;justify-content:center;text-decoration:none;';
    var x = document.createElement('button'); x.type = 'button'; x.textContent = '닫기'; x.style.cssText = bs + 'background:' + P.cream + ';';
    x.addEventListener('click', close);
    var u = document.createElement('div'); u.style.cssText = 'font-size:11px;opacity:0.8;user-select:all;-webkit-user-select:all;'; u.textContent = C.shareUrl;
    row.appendChild(a); row.appendChild(x);
    d.appendChild(img); d.appendChild(p); d.appendChild(row); d.appendChild(u);
    d.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    document.body.appendChild(d);
    overlay = d;
  }

  G.share = {
    init: function () { /* 지금은 준비할 것 없음 */ },
    reset: function () { close(); lastUrl = null; },
    isOpen: function () { return !!overlay; },
    close: close,
    build: build,
    /** 공유 열기. forceFallback: navigator.share 를 건너뛰고 그림 창으로 (개발용 ?share=dl) */
    open: function (info, forceFallback) {
      var b = build(info);
      if (!b.url) { showOverlay('', '', info, '카드를 만들 수 없어요.'); return 'fail'; }
      lastUrl = b.url;
      var name = 'buggi-sky-raid-' + (info.daily ? 'daily-' + info.date : 'stage' + info.stage) + '.png';
      var file = null;
      try { file = toFile(b.url, name); } catch (e) { file = null; }
      var nav = window.navigator;
      var can = false;
      try { can = !forceFallback && file && nav.share && nav.canShare && nav.canShare({ files: [file] }); } catch (e2) { can = false; }
      if (can) {
        try {
          nav.share({ files: [file], title: '버기 스카이 레이드', text: text(info) }).catch(function (err) {
            if (err && err.name === 'AbortError') return;     // 사용자가 닫음
            showOverlay(b.url, name, info, '공유 창을 열 수 없었어요.');
          });
          return 'share';
        } catch (e3) { /* 아래 대체 길 */ }
      }
      showOverlay(b.url, name, info, '');
      return 'fallback';
    },
    lastUrl: function () { return lastUrl; }
  };
})();

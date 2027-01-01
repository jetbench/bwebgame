/* (v0.5.1 스프린트 #22) 「오늘의 던전」 공유: 이모지 격자 글(3줄, 스포일러 없음) 복사 + 결과 카드 PNG(360×480).
 * 복사(legacyCopy)는 games/07-buggi-chalk/js/share.js 와 같은 방법. 카드는 render.drawCard 가 오프스크린 캔버스에 그림.
 * 글에는 몬스터·부적 가게 내용·판 모양을 넣지 않는다 (도달 층 · 공명 줄 색 · 별 · 최고 콤보만). */
(function (root) {
  'use strict';
  var G = root.G = root.G || {};
  var C = G.CONFIG;
  var FAM_EMO = { red: '🔴', blue: '🔵', green: '🟢' };

  /** 층 격자: 깬 층 🟨 · 쓰러진 층 🟥 · 못 간 층 ⬛ (5칸) */
  function grid(o) {
    var s = '';
    for (var f = 1; f <= 5; f++) s += o.win || f < o.floor ? '🟨' : f === o.floor ? '🟥' : '⬛';
    return s;
  }
  function text(o) {
    if (!o) return '';
    var md = (+o.date.slice(5, 7)) + '/' + (+o.date.slice(8));
    var fams = [];
    (o.reso || []).forEach(function (id) { var ch = G.core.CHARMS[id], e = ch && FAM_EMO[ch.fam]; if (e && fams.indexOf(e) < 0) fams.push(e); });
    var l1 = '🧱 버기 블록 레이드 · 오늘의 던전 ' + md + (o.official === false ? ' (연습)' : '');
    var l2 = grid(o) + ' ' + (o.win ? '👑 정복' : o.quit ? o.floor + '층 (나감)' : o.floor + '층') + ' · ' + (fams.length ? '공명 ' + fams.join('') : '공명 없음');
    var l3 = '⭐'.repeat(o.stars | 0) + '☆'.repeat(3 - (o.stars | 0)) + ' 최고 콤보 ' + (o.combo | 0) + ' · ' + C.daily.url.replace(/^https:\/\//, '').replace(/games\/02-block-raid\/$/, '');
    return l1 + '\n' + l2 + '\n' + l3;
  }

  function legacyCopy(s) {
    try {
      var ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, s.length);
      var ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  /** 복사 (복사 버튼이라 공유 창은 안 띄움). done(ok) */
  function copy(s, done) {
    done = done || function () {};
    G.share.lastText = s;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(s).then(function () { done(true); }, function () { done(legacyCopy(s)); });
        return;
      }
    } catch (e) { /* 아래로 */ }
    done(legacyCopy(s));
  }

  /** 결과 카드 캔버스 (360×480 픽셀) */
  function card(o) {
    if (!o) return null;
    try {
      var cv = document.createElement('canvas');
      cv.width = C.daily.cardW; cv.height = C.daily.cardH;
      G.render.drawCard(cv.getContext('2d'), o);
      return cv;
    } catch (e) { return null; }
  }
  /** PNG 저장: 폰이면 파일 공유(되면), 아니면 내려받기. done(how) how = 'shared' | 'saved' | 'cancel' | 'failed' */
  function saveCard(cv, o, done) {
    done = done || function () {};
    var name = 'buggi-block-daily-' + (o && o.date || 'today') + '.png';
    function download() {
      try {
        var a = document.createElement('a');
        a.href = cv.toDataURL('image/png'); a.download = name; a.style.display = 'none';
        document.body.appendChild(a); a.click(); a.remove();
        done('saved');
      } catch (e) { done('failed'); }
    }
    try {
      if (cv.toBlob && navigator.canShare && window.File && !G.shareNoNative) {
        cv.toBlob(function (b) {
          try {
            var f = b && new File([b], name, { type: 'image/png' });
            if (f && navigator.canShare({ files: [f] })) {
              navigator.share({ files: [f] }).then(function () { done('shared'); }, function (e) { if (e && e.name === 'AbortError') done('cancel'); else download(); });
              return;
            }
          } catch (e) { /* 아래로 */ }
          download();
        }, 'image/png');
        return;
      }
    } catch (e) { /* 아래로 */ }
    download();
  }

  G.share = { text: text, grid: grid, copy: copy, card: card, saveCard: saveCard, lastText: '' };
})(typeof window !== 'undefined' ? window : globalThis);

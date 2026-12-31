/* 공유 카드 (레벨·직업·최고 강화·전투력·가 본 지역): 캔버스 그림 한 장 + 글. 지역 이름은 가 본 곳만 (스포일러 없음).
 * 보내기: navigator.share({files}) → 안 되면 글만 share → 클립보드 복사 → 숨은 textarea. */
(function () {
  'use strict';
  var G = window.G, C = G.CONFIG, P = C.palette;
  function text(S) {
    var cl = C.classes[S.cls], seen = C.regions.filter(function (r, i) { return S.seen & (1 << i); }).length;
    return '🗡 버기 모험단: 레벨업\n' + cl.icon + ' ' + cl.name + ' Lv ' + S.lv + ' · 최고 강화 +' + G.core.bestEnh(S) + ' · 전투력 ' + G.core.power(S) + '\n' +
      '가 본 지역 ' + seen + '/' + C.regions.length + ' · 보스 ' + S.stats.bossKills + '마리\n' + C.shareUrl;
  }
  function card(S) {
    var W = 600, H = 340, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'), cl = C.classes[S.cls];
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#FFF7E6'); gr.addColorStop(1, '#F1DDB0'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(126,174,106,.35)'; g.beginPath(); g.ellipse(170, 300, 210, 70, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6; g.strokeStyle = P.ink; G.art.rr(g, 8, 8, W - 16, H - 16, 22); g.stroke();
    g.lineWidth = 3; g.strokeStyle = P.gold; G.art.rr(g, 20, 20, W - 40, H - 40, 16); g.stroke();
    G.heroes.draw(g, S.cls, 165, 290, { t: 0.4, shadow: false, gear: S.gear }, 3.6 * 64 / G.heroes.HEIGHT[S.cls]);
    var F = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
    g.fillStyle = P.ink; g.textAlign = 'left';
    g.font = '900 24px ' + F; g.fillText('버기 모험단: 레벨업', 318, 70);
    g.font = '900 54px ' + F; g.fillText('Lv ' + S.lv, 318, 140);
    g.font = '800 26px ' + F; g.fillText(cl.icon + ' ' + cl.name, 318, 182);
    g.font = '700 20px ' + F;
    g.fillText('최고 강화  +' + G.core.bestEnh(S), 318, 222);
    g.fillText('전투력  ' + G.core.power(S), 318, 252);
    var seen = C.regions.filter(function (r, i) { return S.seen & (1 << i); }).length;
    g.fillText('가 본 지역 ' + seen + '/' + C.regions.length + ' · 보스 ' + S.stats.bossKills, 318, 282);
    return cv;
  }
  function legacyCopy(s) {
    try { var ta = document.createElement('textarea'); ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
  }
  function send(S, cv, done) {
    var s = text(S); done = done || function () {};
    function copy() {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { done('copied'); }, function () { done(legacyCopy(s) ? 'copied' : 'failed'); });
      else done(legacyCopy(s) ? 'copied' : 'failed');
    }
    function shareText() { try { navigator.share({ text: s }).then(function () { done('shared'); }, function (e) { if (e && e.name === 'AbortError') done('cancel'); else copy(); }); } catch (e) { copy(); } }
    if (!navigator.share) return copy();
    try {
      cv.toBlob(function (b) {
        var f = b && typeof File === 'function' ? new File([b], 'buggi-quest.png', { type: 'image/png' }) : null;
        if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
          navigator.share({ files: [f], text: s }).then(function () { done('shared'); }, function (e) { if (e && e.name === 'AbortError') done('cancel'); else shareText(); });
        } else shareText();
      });
    } catch (e) { shareText(); }
  }
  G.share = { text: text, card: card, send: send };
})();

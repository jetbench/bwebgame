/* 자원 아이콘 (v0.2): 이모지 대신 SVG. 24 그리드, 외곽선 #10151C 2px, 자원 색 채움. 자원 7종 + 캡슐 = 8종만 (나머지 이모지는 v0.3).
 * SV.icon(k, px) → <svg> 문자열 (모르는 k 면 ''). */
(function () {
  'use strict';
  var SV = window.SV, INK = '#10151C';
  var COL = { o2: '#7fd6ff', water: '#4f9dff', food: '#ffb347', power: '#ffe14d', hull: '#b9c3d6', hp: '#ff6b8a', mind: '#d59bff', capsule: '#9b8cff' };
  var A = ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
  function f(k) { return ' fill="' + COL[k] + '"' + A; }
  var BODY = {
    // 산소: 큰 방울 + 작은 방울
    o2: '<circle cx="10" cy="14" r="7"' + f('o2') + '/><circle cx="18" cy="6.5" r="3.5"' + f('o2') + '/><path d="M7 11.5a3.5 3.5 0 0 1 3-2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    // 물: 물방울
    water: '<path d="M12 2.5C12 2.5 5 10.5 5 15a7 7 0 0 0 14 0C19 10.5 12 2.5 12 2.5Z"' + f('water') + '/><path d="M8.6 15.2a3.4 3.4 0 0 0 2.4 3.2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    // 식량: 당근
    food: '<path d="M14.5 5.5L21 2.8M14.5 5.5L19.5 8.5M14.5 5.5L16 1.5" fill="none"' + A + '/><path d="M3.5 21L10.5 7.5Q14 5 16.5 7.5Q19 10 16.5 13.5Z"' + f('food') + '/><path d="M9 13l2 1.5M7 17l2 1.2" fill="none" stroke="' + INK + '" stroke-width="1.4" stroke-linecap="round"/>',
    // 전력: 번개
    power: '<path d="M13.5 2L5 13.5H11L9.5 22L19 9.5H13Z"' + f('power') + '/>',
    // 선체: 방패
    hull: '<path d="M12 2.5L20 5.5V11.5C20 16.5 16.5 20 12 21.5C7.5 20 4 16.5 4 11.5V5.5Z"' + f('hull') + '/><path d="M12 6v12" fill="none" stroke="' + INK + '" stroke-width="1.4"/>',
    // 체력: 하트
    hp: '<path d="M12 20.5C5 15.5 2.5 12 2.5 8.5A4.5 4.5 0 0 1 12 6.5A4.5 4.5 0 0 1 21.5 8.5C21.5 12 19 15.5 12 20.5Z"' + f('hp') + '/>',
    // 마음: 웃는 얼굴
    mind: '<circle cx="12" cy="12" r="9"' + f('mind') + '/><circle cx="9" cy="10" r="1.3" fill="' + INK + '"/><circle cx="15" cy="10" r="1.3" fill="' + INK + '"/><path d="M8.5 14a4 4 0 0 0 7 0" fill="none"' + A + '/>',
    // 캡슐: 동면 캡슐 (둥근 통 + 창)
    capsule: '<rect x="2.5" y="7" width="19" height="10" rx="5"' + f('capsule') + '/><path d="M8 9.8h8a2.2 2.2 0 0 1 0 4.4H8a2.2 2.2 0 0 1 0-4.4Z" fill="#e8f4ff"' + A + ' stroke-width="1.4"/>'
  };
  SV.ICON_COL = COL;
  SV.icon = function (k, px) {
    if (!BODY[k]) return '';
    px = px || 14;
    return '<svg class="ri" viewBox="0 0 24 24" width="' + px + '" height="' + px + '" aria-hidden="true">' + BODY[k] + '</svg>';
  };
})();

/* 15스테이지 그림(문자열 도트맵)을 도형으로 그려 뽑는 도구. 출력 줄을 js/levels.js 의 pic 에 붙인다 (그림은 전부 자체 도트: 버기 세계 사물).
 * 실행: node tools/draw-pics.js [번호] */
'use strict';
function grid(n, bg) { var g = []; for (var y = 0; y < n; y++) { g.push([]); for (var x = 0; x < n; x++) g[y].push(bg); } return g; }
function P(g, x, y, c) { if (y >= 0 && y < g.length && x >= 0 && x < g.length) g[y][x] = c; }
function rect(g, x, y, w, h, c) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) P(g, x + i, y + j, c); }
function disc(g, cx, cy, r, c) { for (var y = 0; y < g.length; y++) for (var x = 0; x < g.length; x++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) g[y][x] = c; }
function ring(g, cx, cy, r0, r1, c) { for (var y = 0; y < g.length; y++) for (var x = 0; x < g.length; x++) { var d = (x - cx) * (x - cx) + (y - cy) * (y - cy); if (d <= r1 * r1 && d > r0 * r0) g[y][x] = c; } }
function diamond(g, cx, cy, r, c) { for (var y = 0; y < g.length; y++) for (var x = 0; x < g.length; x++) if (Math.abs(x - cx) + Math.abs(y - cy) <= r) g[y][x] = c; }
function rows(g, list) { list.forEach(function (s, y) { for (var x = 0; x < s.length; x++) if (s[x] !== ' ') P(g, x, y, s[x]); }); }
function out(g) { return g.map(function (r) { return r.join(''); }); }
var PICS = {
  1: function () { var g = grid(10, 'b'); rect(g, 3, 2, 4, 6, 'o'); rect(g, 2, 3, 6, 4, 'o'); rows(g, ['', '', 'o        o', 'oo      oo', 'ooo    ooo', 'ooo    ooo', 'oo      oo', 'o        o']); return g; },
  2: function () { var g = grid(10, 's'); disc(g, 4.5, 3.2, 3.4, 'p'); rect(g, 2, 5, 6, 3, 'o'); rect(g, 3, 8, 4, 1, 'o'); rect(g, 1, 4, 8, 1, 'p'); return g; },
  3: null,
  4: function () { var g = grid(11, 'b'); disc(g, 5, 4, 4.6, 'p'); rect(g, 0, 6, 11, 5, 'b'); rect(g, 1, 5, 9, 1, 'p'); rect(g, 3, 6, 5, 4, 'o'); rect(g, 2, 10, 7, 1, 'o');
    [[3, 2], [7, 2], [5, 3], [2, 4], [8, 4], [5, 1], [4, 7], [6, 8]].forEach(function (q) { P(g, q[0], q[1], 'y'); }); P(g, 1, 9, 's'); P(g, 9, 9, 's'); P(g, 0, 10, 's'); P(g, 10, 10, 's'); return g; },
  5: function () { var g = grid(11, 'o'); rect(g, 2, 0, 7, 2, 'b'); rect(g, 1, 2, 9, 9, 's'); rect(g, 2, 3, 7, 7, 'p'); rect(g, 2, 6, 7, 4, 'y'); rect(g, 2, 8, 7, 2, 'b');
    [[3, 4], [6, 5], [4, 7], [7, 7], [3, 9], [6, 9]].forEach(function (q) { P(g, q[0], q[1], 'o'); }); rect(g, 4, 0, 3, 1, 'y'); return g; },
  6: function () { var g = grid(12, 'b'); rect(g, 1, 4, 10, 8, 'p'); rect(g, 5, 4, 2, 8, 'y'); rect(g, 1, 7, 10, 1, 'y');
    rows(g, ['   s    s   ', '  sss  sss  ', '   ssyyss   ']); rect(g, 2, 5, 2, 2, 'O'); rect(g, 8, 5, 2, 2, 'O'); rect(g, 2, 9, 2, 2, 'O'); rect(g, 8, 9, 2, 2, 'O'); P(g, 0, 4, 's'); P(g, 11, 4, 's'); P(g, 0, 11, 's'); P(g, 11, 11, 's'); return g; },
  7: function () { var g = grid(12, 'b'); rows(g, ['', '      ss', '     ssss', '  oooooooo', ' ooooyoooooo', 'oooooooooooss', 'oppppppppposs', ' pppppppppp s', '  pppppppp', '    ss', '   ss']); return g; },
  8: function () { var g = grid(11, 'p'); diamond(g, 5, 5, 5, 'y'); diamond(g, 5, 5, 3, 'o'); rows(g, ['y    y    y', '', '', '', '', 'y         y', '', '', '', '', 'y    y    y']); return g; },
  9: function () { var g = grid(12, 'b'); disc(g, 5.5, 4.5, 4.8, 's'); disc(g, 5.5, 4.5, 3.8, 'y'); rows(g, ['', '', '    p  p', '    p  p', '     pp', '     pp', '     pp']); P(g, 3, 3, 'o'); P(g, 8, 5, 'o'); P(g, 2, 6, 'o');
    rect(g, 3, 8, 6, 4, 'o'); rect(g, 4, 9, 4, 1, 's'); rect(g, 4, 11, 4, 1, 's'); rect(g, 3, 10, 6, 1, 'p'); rect(g, 0, 11, 3, 1, 'b'); rect(g, 9, 11, 3, 1, 'b'); return g; },
  10: function () { var g = grid(12, 's'); ring(g, 5.5, 4, 2.6, 4.2, 'o'); rect(g, 0, 4, 12, 8, 's'); rect(g, 1, 5, 10, 7, 'y'); rect(g, 5, 7, 2, 3, 'b'); P(g, 4, 7, 'b'); P(g, 7, 7, 'b'); rect(g, 1, 5, 10, 1, 'o'); rect(g, 1, 11, 10, 1, 'o'); return g; },
  11: function () { var g = grid(13, 'p'); disc(g, 6, 6, 5.4, 'b'); rect(g, 5, 0, 3, 13, 'b'); rect(g, 0, 5, 13, 3, 'b'); disc(g, 6, 6, 3.6, 's'); disc(g, 6, 6, 2, 'o'); rect(g, 6, 6, 1, 1, 'y'); P(g, 5, 6, 'y'); P(g, 7, 6, 'y'); P(g, 6, 5, 'y'); P(g, 6, 7, 'y'); return g; },
  12: function () { var g = grid(13, 's'); disc(g, 3.5, 4, 3.2, 'p'); disc(g, 8.5, 4, 3.2, 'p'); for (var y = 4; y < 13; y++) for (var x = 0; x < 13; x++) if (Math.abs(x - 6) <= 12 - y - (y > 7 ? 0 : 0) && y <= 12 && Math.abs(x - 6) <= (12 - y) * 0.9 + 0.5) g[y][x] = 'p'; P(g, 3, 3, 'o'); P(g, 4, 3, 'o'); P(g, 3, 4, 'o'); return g; },
  13: function () { var g = grid(14, 'b'); rows(g, ['      pp', '     pppp', '    ssssss', '    syyyys', '    syppys', '    syppys', '    syyyys', '    ssssss', '   pssssssp', '  ppssssssp', '  pp oooo pp', '     oyyo', '      oo']); return g; },
  14: function () { var g = grid(14, 's'); rect(g, 2, 3, 2, 5, 'b'); rect(g, 10, 3, 2, 5, 'b'); rows(g, [' yy       yy', 'yyyy     yyyy', ' yy       yy']); rect(g, 5, 5, 3, 3, 'p'); rect(g, 0, 7, 14, 7, 'o');
    [[1, 8], [6, 8], [11, 8]].forEach(function (q) { rect(g, q[0], q[1], 2, 2, 'y'); }); rect(g, 1, 11, 3, 3, 'b'); rect(g, 10, 11, 3, 3, 'b'); rect(g, 5, 11, 4, 3, 'p'); P(g, 2, 12, 'Y'); P(g, 11, 12, 'Y'); return g; },
  15: function () { var g = grid(14, 's'); rows(g, ['       p', '       pp', '       ppp', '       y']); rect(g, 1, 4, 12, 6, 'y'); rect(g, 2, 5, 10, 4, 'p'); rect(g, 3, 6, 8, 2, 'O'); P(g, 6, 6, 'Y'); P(g, 7, 7, 'Y');
    rect(g, 0, 10, 14, 1, 'o'); rect(g, 1, 11, 12, 1, 'o'); rect(g, 2, 12, 3, 2, 'b'); rect(g, 9, 12, 3, 2, 'b'); return g; }
};
if (require.main === module) {
  var only = process.argv[2];
  Object.keys(PICS).forEach(function (k) { if (only && k !== only) return; if (!PICS[k]) return; var r = out(PICS[k]()); console.log(k + ':'); r.forEach(function (s) { console.log("      '" + s + "',"); }); });
}
module.exports = function (k) { return PICS[k] ? out(PICS[k]()) : null; };

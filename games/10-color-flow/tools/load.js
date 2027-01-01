/* node 에서 게임 규칙 파일을 그대로 올림 (config → core → bots → levels → stages). 브라우저와 같은 코드 */
'use strict';
var path = require('path'), fs = require('fs'), vm = require('vm');
module.exports = function load() {
  var ctx = { console: console };
  ctx.globalThis = ctx; vm.createContext(ctx);
  ['config', 'core', 'bots', 'levels', 'daily-table', 'stages'].forEach(function (f) {
    var p = path.join(__dirname, '..', 'js', f + '.js');
    if (!fs.existsSync(p)) return;
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
  });
  return ctx.G;
};

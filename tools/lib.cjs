// 从 index.html 中抽取核心与预设元数据，供离线构建与单测共用
const fs = require('fs');
const path = require('path');
const HTML = path.join(__dirname, '..', 'index.html');
function between(src, a, b) {
  const i = src.indexOf(a), j = src.indexOf(b);
  if (i < 0 || j < 0) throw new Error('marker not found: ' + a);
  return src.slice(i, j + b.length);
}
function load() {
  const html = fs.readFileSync(HTML, 'utf8');
  const core = new Function(between(html, '// ===CORE START===', '// ===CORE END===') + '\nreturn SnakeCore;')();
  const meta = new Function(between(html, '// ===PRESET META START===', '// ===PRESET META END===') + '\nreturn PRESET_META;')();
  const data = new Function(between(html, '// ===PRESET DATA START===', '// ===PRESET DATA END===') + '\nreturn PRESET_DATA;')();
  return { html, core, meta, data, HTML };
}
module.exports = { load, between };

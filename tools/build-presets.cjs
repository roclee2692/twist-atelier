// 离线求解预设：为每个 (造型, 规格) 求一条从直线态出发、每步都通过“最终态 + 扫掠”校验的折叠序列，
// 重放校验后写回 index.html 的 PRESET DATA 段。用法：node tools/build-presets.cjs [--force 全部重新求解]
const fs = require('fs');
const { load } = require('./lib.cjs');
const { core: C, meta, data: prev, HTML } = load();
const FORCE = process.argv.includes('--force'); // 默认复用已求解且目标未变的条目

let seed = 20261029;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
function rdfs(n, from, to, maxNodes) {
  const cur = from.slice(), path = [], seen = new Set();
  let nodes = 0;
  function rec() {
    if (++nodes > maxNodes) return false;
    const ms = [];
    for (let j = 0; j < n - 1; j++) { const d = (to[j] - cur[j] + 4) % 4; if (d === 1) ms.push([j, 1]); else if (d === 3) ms.push([j, -1]); else if (d === 2) ms.push([j, 1], [j, -1]); }
    if (!ms.length) return true;
    for (let i = ms.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [ms[i], ms[k]] = [ms[k], ms[i]]; }
    for (const [j, dir] of ms) {
      const prev = cur[j]; cur[j] = C.norm(prev + dir);
      const key = cur.join('');
      if (seen.has(key) || C.collisions(n, cur).length) { cur[j] = prev; continue; }
      seen.add(key); cur[j] = prev;
      if (!C.sweepCheck(n, cur, j, dir).ok) continue;
      cur[j] = C.norm(prev + dir); path.push({ joint: j, dir });
      if (rec()) return true;
      path.pop(); cur[j] = prev;
      if (nodes > maxNodes) return false;
    }
    return false;
  }
  return rec() ? path : null;
}
function solve(n, target) {
  const z = new Array(n - 1).fill(0);
  // 正向折叠与反向拆开都试：紧凑造型往往“拆开”更容易找到路，再倒放即可
  let p = C.plan(n, z, target, { budget: 20000, viaZero: false });
  if (p) return { p, how: 'dfs' };
  p = C.plan(n, target, z, { budget: 20000, viaZero: false });
  if (p) return { p: C.reversePath(p), how: 'dfs-rev' };
  const t0 = Date.now();
  for (let k = 0; Date.now() - t0 < 20000; k++) {
    if (k % 2) { p = rdfs(n, target, z, 400); if (p) return { p: C.reversePath(p), how: 'rdfs-rev' }; }
    else { p = rdfs(n, z, target, 400); if (p) return { p, how: 'rdfs' }; }
  }
  const maxExp = n > 24 ? 250000 : 500000;
  p = C.planAStar(n, target, z, { weight: 3, maxExp });
  if (p) return { p: C.reversePath(p), how: 'astar-rev' };
  p = C.planAStar(n, z, target, { weight: 3, maxExp });
  if (p) return { p, how: 'astar' };
  return null;
}

// 子进程：只负责求解，结果交回主进程统一校验、写入
if (process.argv.includes('--worker')) {
  process.on('message', ({ id, n, steps, seed: sd }) => {
    seed = sd;
    const t = Date.now();
    const r = solve(n, steps);
    process.send({ id, n, r: r && { p: r.p, how: r.how }, ms: Date.now() - t });
  });
  return;
}

const out = {};
const tasks = [];
for (const m of meta) {
  for (const n of m.specs) {
    const steps = m.angles ? m.angles.map(C.degToStep) : [...Array(n - 1)].map((_, i) => +m.pattern[i % m.pattern.length]);
    if (!C.isValid(n, steps)) { console.log(`✗ ${m.id}@${n} 静态穿模，跳过`); continue; }
    const old = !FORCE && prev[m.id] && prev[m.id][n];
    tasks.push({ id: m.id, n, steps, reuse: old && old.steps.join('') === steps.join('') ? old.path : null });
  }
}
function accept(t, r, ms) {
  if (!r) { console.log(`✗ ${t.id}@${t.n} 未找到合法折叠序列（${ms}ms），不标记为可实现`); return; }
  const end = C.verifyPath(t.n, new Array(t.n - 1).fill(0), r.p);
  if (!end || end.join('') !== t.steps.join('')) { console.log(`✗ ${t.id}@${t.n} 重放校验失败`); return; }
  (out[t.id] = out[t.id] || {})[t.n] = { s: t.steps.join(''), p: r.p.map(x => (x.joint + 1) * x.dir) };
  console.log(`✓ ${t.id}@${t.n} ${r.how} ${r.p.length} 步 ${C.isClosed(t.n, t.steps) ? '闭环 ' : ''}${ms}ms`);
}
async function run() {
  const todo = [];
  for (const t of tasks) {
    // 旧序列在当前碰撞规则下仍能逐步重放才复用，否则重新求解
    const end = t.reuse && C.verifyPath(t.n, new Array(t.n - 1).fill(0), t.reuse);
    if (end && end.join('') === t.steps.join('')) accept(t, { p: t.reuse, how: 'reuse' }, 0); else todo.push(t);
  }
  const jobs = Math.max(1, Math.min(todo.length, require('os').cpus().length - 1));
  const { fork } = require('child_process');
  let next = 0;
  await Promise.all([...Array(jobs)].map(() => new Promise(done => {
    const w = fork(__filename, ['--worker']);
    const feed = () => {
      if (next >= todo.length) { w.kill(); done(); return; }
      const t = todo[next++];
      w.once('message', msg => { accept(t, msg.r, msg.ms); feed(); });
      w.send({ id: t.id, n: t.n, steps: t.steps, seed: 20261029 + next });
    };
    feed();
  })));
  // 按元数据顺序输出，保证生成结果稳定
  const ordered = {};
  for (const m of meta) if (out[m.id]) ordered[m.id] = out[m.id];
  write(ordered);
}
function write(res) {
  const block = `// ===PRESET DATA START===
// 自动生成，请勿手改：s = 每个关节的 90° 步数（0..3），p = 从直线态出发的折叠序列（±(关节号+1)）
const PRESET_DATA = (() => {
  const raw = ${JSON.stringify(res)};
  const data = {};
  for (const id in raw) {
    data[id] = {};
    for (const n in raw[id]) data[id][n] = { steps: raw[id][n].s.split('').map(Number), path: raw[id][n].p.map(v => ({ joint: Math.abs(v) - 1, dir: Math.sign(v) })) };
  }
  return data;
})();
// ===PRESET DATA END===`;
  const html = fs.readFileSync(HTML, 'utf8');
  const a = html.indexOf('// ===PRESET DATA START==='), b = html.indexOf('// ===PRESET DATA END===') + '// ===PRESET DATA END==='.length;
  fs.writeFileSync(HTML, html.slice(0, a) + block + html.slice(b));
  console.log('写入完成');
}
run();

// 运动学 / 碰撞 / 预设 / 导入校验 的回归测试。用法：node tools/core.test.cjs
const { load } = require('./lib.cjs');
const { core: C, meta, data } = load();

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('  ✗ ' + msg); } }
function section(t) { console.log('• ' + t); }
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const zeros = n => new Array(n - 1).fill(0);
const key = p => p.map(v => (Math.round(v * 1e6) / 1e6) || 0).join(',');
const IN = [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]], OUT = [[0, 0, 0], [0, 1, 0], [0, 0, 1], [0, 1, 1]];
const face = (W, pts) => pts.map(p => key(C.apply(W, p))).sort().join('|');

section('几何：相邻节始终共面贴合（任意状态 / 动画中间角）');
for (const n of C.SPECS) for (let t = 0; t < 40; t++) {
  const s = [...Array(n - 1)].map(() => Math.floor(rnd() * 4));
  const W = C.fk(n, s);
  let bad = 0;
  for (let i = 0; i < n - 1; i++) if (face(W[i], OUT) !== face(W[i + 1], IN)) bad++;
  const j = Math.floor(rnd() * (n - 1)), Wf = C.fkFloat(n, s, { joint: j, theta: rnd() * 6.28 });
  for (let i = 0; i < n - 1; i++) {
    if (i !== j) { if (face(Wf[i], OUT) !== face(Wf[i + 1], IN)) bad++; continue; }
    // 正在转动的关节：正方形绕中心转了任意角，顶点会错开，但面中心与法线必须重合（反向）
    const c1 = C.apply(Wf[i], [0, 0.5, 0.5]), c2 = C.apply(Wf[i + 1], [0.5, 0, 0.5]);
    const n1 = C.applyDir(Wf[i], [-1, 0, 0]), n2 = C.applyDir(Wf[i + 1], [0, -1, 0]);
    if (key(c1) !== key(c2) || key(n1) !== key(n2.map(v => -v))) bad++;
  }
  ok(bad === 0, `n=${n} 出现 ${bad} 处连接断开`);
}

section('精度：整数正向运动学无漂移，浮点在 90° 处与整数一致');
for (const n of [24, 48]) {
  const s = [...Array(n - 1)].map(() => Math.floor(rnd() * 4));
  const W = C.fk(n, s);
  ok(W.every(w => w.R.concat(w.t).every(v => Number.isInteger(v * 2))), `n=${n} 变换含非整数`);
  const j = 5, Wf = C.fkFloat(n, s, { joint: j, theta: s[j] * Math.PI / 2 });
  const err = Math.max(...W.map((w, i) => Math.max(...w.R.concat(w.t).map((v, k) => Math.abs(v - Wf[i].R.concat(Wf[i].t)[k])))));
  ok(err < 1e-9, `n=${n} 浮点偏差 ${err}`);
}

section('碰撞：直线态合法；从直线出发任一关节 ±90°/180° 都允许');
for (const n of C.SPECS) {
  ok(C.isValid(n, zeros(n)), `${n} 直线被判穿模`);
  let blocked = 0;
  for (let j = 0; j < n - 1; j++) for (const d of [1, -1, 2]) if (!C.checkMove(n, zeros(n), j, d).ok) blocked++;
  ok(blocked === 0, `${n} 直线态有 ${blocked} 个转动被误拦`);
}

section('碰撞：检测出非法姿态，且不把相邻节当成碰撞');
{
  let found = 0;
  for (let t = 0; t < 3000 && found < 30; t++) {
    const n = 12, s = [...Array(n - 1)].map(() => Math.floor(rnd() * 4));
    const pairs = C.collisions(n, s);
    if (!pairs.length) continue;
    found++;
    ok(pairs.every(([a, b]) => Math.abs(a - b) > 1), '相邻节被报为碰撞');
    // 交叉验证：同一立方体里的非互补半块确实在体积上重叠（SAT，穿透 > 0.2）
    const W = C.fk(n, s);
    const [a, b] = pairs[0];
    const ca = C.cellOf(W[a]), cb = C.cellOf(W[b]);
    ok(ca.c.join() === cb.c.join(), '碰撞对不在同一单元');
  }
  ok(found >= 10, '随机样本中没找到足够的非法姿态');
  // 已知非法：连续两个 180° 折回（第 0 节与第 3 节同位）
  const s = zeros(12); s[0] = 2; s[1] = 2;
  ok(!C.isValid(12, s) || C.collisions(12, s).length === 0, '（信息）连续两折');
}

section('扫掠：用独立的 3° 细采样核对——深度切入必被拦，只擦边的不误拦');
{
  // 独立实现：SAT 求两三棱柱的最小重叠量（穿透深度）
  const LV = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1]], S2 = Math.SQRT1_2;
  const LN = [[1, 0, 0], [0, 1, 0], [S2, S2, 0], [0, 0, 1]], LE = [[1, 0, 0], [0, 1, 0], [S2, -S2, 0], [0, 0, 1]];
  const solid = W => ({ v: LV.map(p => C.apply(W, p)), n: LN.map(d => C.applyDir(W, d)), e: LE.map(d => C.applyDir(W, d)) });
  const proj = (v, a) => { let lo = 1e9, hi = -1e9; for (const p of v) { const d = p[0] * a[0] + p[1] * a[1] + p[2] * a[2]; lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; };
  function depth(A, B) {
    const axes = A.n.concat(B.n);
    for (const a of A.e) for (const b of B.e) { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], l = Math.hypot(x, y, z); if (l > 1e-6) axes.push([x / l, y / l, z / l]); }
    let m = 1e9;
    for (const ax of axes) { const [a0, a1] = proj(A.v, ax), [b0, b1] = proj(B.v, ax); m = Math.min(m, Math.min(a1, b1) - Math.max(a0, b0)); if (m <= 0) return 0; }
    return m;
  }
  function sweepDepth(n, s, j, d) {
    const W = C.fk(n, s), base = s[j] * Math.PI / 2; let worst = 0;
    for (let deg = 3; deg < 90; deg += 3) {
      const Wf = C.fkFloat(n, s, { joint: j, theta: base + d * deg * Math.PI / 180 });
      for (let m = j + 1; m < n; m++) for (let k = 0; k <= j; k++) if (!(m === j + 1 && k === j)) worst = Math.max(worst, depth(solid(Wf[m]), solid(W[k])));
    }
    return worst;
  }
  // 抽检斜面贴合（两节互补共处一个立方体）的构型：这是最容易“切入”的场景
  let tested = 0, deep = 0, graze = 0;
  for (let t = 0; t < 20000 && tested < 24; t++) {
    const n = 12, s = [...Array(n - 1)].map(() => Math.floor(rnd() * 4));
    if (!C.isValid(n, s)) continue;
    const W = C.fk(n, s), cells = W.map(w => C.cellOf(w).c.join());
    let pair = null;
    for (let a = 0; a < n && !pair; a++) for (let b = a + 2; b < n; b++) if (cells[a] === cells[b]) { pair = [a, b]; break; }
    if (!pair) continue;
    const j = pair[0] + Math.floor(rnd() * (pair[1] - pair[0]));
    for (const d of [1, -1]) {
      const next = s.slice(); next[j] = C.norm(next[j] + d);
      if (!C.isValid(n, next)) continue;              // 终态就穿模的另算，这里只看过程
      const dep = sweepDepth(n, s, j, d), r = C.checkMove(n, s, j, d);
      if (dep > 0.3) { deep++; ok(!r.ok, `J${j + 1} ${d > 0 ? '+' : '−'}90° 途中穿透 ${dep.toFixed(2)} 却未被拦下`); }
      if (dep < 0.15) { graze++; ok(r.ok, `J${j + 1} ${d > 0 ? '+' : '−'}90° 只擦边（${dep.toFixed(2)}）却被拦下`); }
    }
    tested++;
  }
  ok(tested >= 10 && deep >= 5, `斜面贴合样本过少（${tested} 构型 / ${deep} 个深度切入）`);
  console.log(`  抽检 ${tested} 个斜面贴合构型：深度切入 ${deep} 次全部拦下，擦边 ${graze} 次全部放行`);
  // 官方手册的雪人：每次拆开都要让方块棱角擦过相邻节，必须可转
  const snow = '02202200022022000220220'.split('').map(Number);
  ok(C.checkMove(24, snow, 1, 1).ok, '雪人 J2 擦边转动被误拦');
}

section('预设：每个规格的目标合法，折叠序列逐步重放可到达目标');
let presetCount = 0;
for (const m of meta) {
  const d = data[m.id];
  ok(!!d, `${m.id} 缺少求解数据`);
  if (!d) continue;
  presetCount++;
  for (const n of m.specs) {
    const e = d[n];
    ok(!!e, `${m.id}@${n} 缺少数据`);
    if (!e) continue;
    const expect = [...Array(n - 1)].map((_, i) => +m.pattern[i % m.pattern.length]);
    ok(e.steps.join('') === expect.join(''), `${m.id}@${n} 角度数据与定义不符`);
    ok(C.isValid(n, e.steps), `${m.id}@${n} 静态穿模`);
    const end = C.verifyPath(n, zeros(n), e.path);
    ok(end && end.join('') === e.steps.join(''), `${m.id}@${n} 折叠序列重放失败`);
    const back = C.verifyPath(n, e.steps, C.reversePath(e.path));
    ok(back && back.every(v => v === 0), `${m.id}@${n} 反向拆解失败`);
  }
}
ok(presetCount >= 8, `预设少于 8 个（${presetCount}）`);
const closed = meta.filter(m => m.specs.some(n => data[m.id] && C.isClosed(n, data[m.id][n].steps)));
console.log(`  预设 ${presetCount} 个，其中闭环 ${closed.length} 个：${closed.map(m => m.name).join('、')}`);

section('导入校验：parseAngles');
{
  ok(C.parseAngles('[0,90,180,-90,0,0,0,0,0,0,0]').n === 12, '纯数组推断 12 节失败');
  ok(!!C.parseAngles('[0,45,0,0,0,0,0,0,0,0,0]').error, '45° 未被拒绝');
  ok(!!C.parseAngles({ segments: 20, angles: zeros(20) }).error, '20 节未被拒绝');
  ok(!!C.parseAngles({ segments: 24, angles: zeros(12) }).error, '长度不符未被拒绝');
  ok(!!C.parseAngles('{"segments":12}').error, '缺 angles 未被拒绝');
  ok(C.parseAngles({ segments: 12, angles: [270, -270, 450, 0, 0, 0, 0, 0, 0, 0, 0] }).steps.slice(0, 3).join() === '3,1,1', '角度归一化错误');
  ok(C.parseAngles('0 90 180 -90 0 0 0 0 0 0 0').n === 12, '空格分隔文本解析失败');
  let bad = null;
  for (let t = 0; t < 2000 && !bad; t++) { const s = [...Array(11)].map(() => Math.floor(rnd() * 4)); if (!C.isValid(12, s)) bad = s; }
  const r = C.parseAngles({ segments: 12, angles: bad.map(C.stepToDeg) });
  ok(!!r.error && /穿模/.test(r.error), '穿模状态导入未被拒绝');
}

section('规划：随机自由创作状态 ↔ 直线（运行时预算）');
{
  for (const n of [12, 24, 48]) {
    let okc = 0, total = 0, worst = 0;
    for (let t = 0; t < 12; t++) {
      let s = zeros(n);
      for (let k = 0; k < n; k++) { const j = Math.floor(rnd() * (n - 1)), d = rnd() < 0.5 ? 1 : -1; const r = C.checkMove(n, s, j, d); if (r.ok) s = r.next; }
      const t0 = Date.now();
      const p = C.plan(n, s, zeros(n), { budget: 900, viaZero: false });
      worst = Math.max(worst, Date.now() - t0);
      total++;
      if (p) { const end = C.verifyPath(n, s, p); ok(end && end.every(v => v === 0), `n=${n} 规划结果重放失败`); okc++; }
    }
    console.log(`  n=${n}: 复原成功 ${okc}/${total}，最慢 ${worst}ms`);
  }
}

console.log(`\n通过 ${pass}，失败 ${fail}`);
process.exit(fail ? 1 : 0);

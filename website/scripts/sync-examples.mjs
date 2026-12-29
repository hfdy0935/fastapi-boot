// 把示例项目源码同步为网站快照，并刷新调试面板使用的 OpenAPI 快照。
// 由 package.json 的 predev / prebuild 自动执行，也可手动：node scripts/sync-examples.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.resolve(__dirname, '../examples');

const PROJECTS = [
  {
    name: 'test_project',
    src: 'tests/src/test_project',
    out: 'feature/files.json',
    // 文件树路径与代码中的 import 保持一致（从 tests/ 运行目录起算）
    prefix: 'src/test_project',
    // 示例项目的统一启动入口（tests/main.py），与 src 并列显示在文件树顶层
    extra: [{ path: 'main.py', src: 'tests/main.py' }],
  },
  {
    name: 'order_system',
    src: 'tests/src/order_system',
    out: 'order/files.json',
    prefix: 'src/order_system',
    // 点餐系统自己的启动入口，以顶层 main.py 显示（与功能示例结构一致）
    skip: ['main.py'],
    extra: [{ path: 'main.py', src: 'tests/src/order_system/main.py' }],
  },
  {
    name: 'subapp_demo',
    src: 'tests/src/subapp_demo',
    out: 'subapp/files.json',
    prefix: '',
  },
  {
    name: 'tortoise_demo',
    src: 'tests/src/tortoise_demo',
    out: 'tortoise/files.json',
    prefix: '',
  },
];

function walk(dir, rel = '') {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__pycache__' || entry.name.startsWith('.')) continue;
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, relPath));
    } else if (entry.name.endsWith('.py')) {
      out.push({ path: relPath, content: readFileSync(full, 'utf8') });
    }
  }
  return out;
}

for (const project of PROJECTS) {
  const extra = (project.extra ?? []).map((e) => ({
    path: e.path,
    content: readFileSync(path.resolve(ROOT, e.src), 'utf8'),
  }));
  const files = [
    ...walk(path.resolve(ROOT, project.src))
      .filter((f) => !(project.skip ?? []).includes(f.path))
      .map((f) => ({
        ...f,
        path: project.prefix ? `${project.prefix}/${f.path}` : f.path,
      })),
    ...extra,
  ].sort((a, b) => a.path.localeCompare(b.path));
  const out = path.join(OUT_DIR, project.out);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ name: project.name, files }, null, 2));
  console.log(
    `[sync-examples] ${files.length} files -> ${path.relative(process.cwd(), out)}`,
  );
}

// 若示例服务正在运行，顺带刷新调试面板使用的 OpenAPI 快照；
// 服务未启动时静默跳过，保留仓库内已提交的内置快照。
const OPENAPI_BASE = process.env.EXAMPLE_BASE_URL || 'http://127.0.0.1:8000';
const ORDER_BASE = process.env.ORDER_BASE_URL || 'http://127.0.0.1:8001';

async function refreshSpec(name, url, out) {
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const spec = await res.json();
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(spec, null, 2)}\n`);
    console.log(
      `[sync-examples] ${path.relative(OUT_DIR, out)} refreshed from ${url}`,
    );
  } catch {
    /* server not running: keep the committed snapshot */
  }
}

await Promise.all([
  refreshSpec(
    'app1',
    `${OPENAPI_BASE}/app1/openapi.json`,
    path.join(OUT_DIR, 'feature/openapi/app1.json'),
  ),
  refreshSpec(
    'app2',
    `${OPENAPI_BASE}/app2/openapi.json`,
    path.join(OUT_DIR, 'feature/openapi/app2.json'),
  ),
  refreshSpec(
    'order',
    `${ORDER_BASE}/openapi.json`,
    path.join(OUT_DIR, 'order/openapi/order.json'),
  ),
]);

// 把示例项目源码同步为网站快照，并刷新调试面板使用的 OpenAPI 快照。
// 由 package.json 的 predev / prebuild 自动执行，也可手动：node scripts/sync-examples.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDependencyGraph } from './graph/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.resolve(__dirname, '../examples');

const PROJECTS = [
  {
    name: 'api_showcase',
    src: 'example_projects/api_showcase',
    out: 'api-showcase/files.json',
    prefix: '',
    fallbackApp: 'api-showcase',
  },
  {
    name: 'order_system',
    src: 'example_projects/order_system',
    out: 'order-system/files.json',
    prefix: '',
    fallbackApp: 'order',
  },
  {
    name: 'subapp_demo',
    src: 'example_projects/subapp_demo',
    out: 'subapp/files.json',
    prefix: '',
    fallbackApp: 'subapp',
  },
  {
    name: 'tortoise_demo',
    src: 'example_projects/tortoise_demo',
    out: 'tortoise/files.json',
    prefix: '',
    fallbackApp: 'tortoise',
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

// 编辑器显示的代码内容（files.json 只有路径）：从示例源码生成 TS 模块，
// 供 data/exampleProjects/sources.ts 引用；产物在 .generated/ 下，不提交。
const SOURCES_OUT = path.resolve(
  __dirname,
  '../data/exampleProjects/.generated/example-sources.ts',
);
const sourceModules = {};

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
  sourceModules[project.name] = Object.fromEntries(
    files.map((f) => [f.path, f.content]),
  );
  const out = path.join(OUT_DIR, project.out);
  mkdirSync(path.dirname(out), { recursive: true });
  // files.json 只存路径（相对示例源码根目录），代码内容在构建时从源码读取
  writeFileSync(
    out,
    JSON.stringify(
      { name: project.name, files: files.map((f) => ({ path: f.path })) },
      null,
      2,
    ),
  );
  console.log(
    `[sync-examples] ${files.length} files -> ${path.relative(process.cwd(), out)}`,
  );

  // 构建期解析依赖图，前端直接读取生成的 graph.json
  const graphMapPath = path.join(
    OUT_DIR,
    project.out.replace(/files\.json$/, 'graph_map.json'),
  );
  let graphMap;
  try {
    graphMap = JSON.parse(readFileSync(graphMapPath, 'utf8'));
  } catch {
    graphMap = undefined;
  }
  const graph = buildDependencyGraph(files, project.fallbackApp, graphMap);
  const graphOut = path.join(OUT_DIR, project.out.replace(/files\.json$/, 'graph.json'));
  writeFileSync(graphOut, `${JSON.stringify(graph, null, 2)}\n`);
  console.log(
    `[sync-examples] ${graph.nodes.length} nodes / ${graph.edges.length} edges -> ${path.relative(process.cwd(), graphOut)}`,
  );
}

// 写编辑器用的源码内容模块（与 files.json 的路径清单配套）
mkdirSync(path.dirname(SOURCES_OUT), { recursive: true });
writeFileSync(
  SOURCES_OUT,
  `// 自动生成，请勿手动修改（scripts/sync-examples.mjs）\n` +
    `// 由示例源码读取的 { path: content }，供编辑器按 files.json 的路径显示\n` +
    `const sources = ${JSON.stringify(sourceModules, null, 2)};\n` +
    `export default sources;\n`,
);
console.log(
  `[sync-examples] ${Object.values(sourceModules).reduce((n, m) => n + Object.keys(m).length, 0)} sources -> ${path.relative(process.cwd(), SOURCES_OUT)}`,
);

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
    path.join(OUT_DIR, 'api-showcase/openapi/app1.json'),
  ),
  refreshSpec(
    'app2',
    `${OPENAPI_BASE}/app2/openapi.json`,
    path.join(OUT_DIR, 'api-showcase/openapi/app2.json'),
  ),
  refreshSpec(
    'order',
    `${ORDER_BASE}/openapi.json`,
    path.join(OUT_DIR, 'order-system/openapi/order.json'),
  ),
]);

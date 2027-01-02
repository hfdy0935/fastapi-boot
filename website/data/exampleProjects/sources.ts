// 构建期把示例源码读成 { path, content }：files.json 只保存路径清单，
// 代码内容由 scripts/gen-example-sources.mjs 在构建前从 example_projects 源码读取，
// 生成到 .generated/example-sources.ts（构建产物，不提交）。
import type { ExampleSnippet } from './types';
import sources from './.generated/example-sources';

type SourceMap = Record<string, Record<string, string>>;

function snippetsOf(project: string): ExampleSnippet[] {
  const files = (sources as SourceMap)[project] ?? {};
  return Object.entries(files)
    .map(([filePath, content]) => ({ path: filePath, content }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export const apiShowcaseSnippets = snippetsOf('api_showcase');
export const orderSystemSnippets = snippetsOf('order_system');
export const subappSnippets = snippetsOf('subapp_demo');
export const tortoiseSnippets = snippetsOf('tortoise_demo');

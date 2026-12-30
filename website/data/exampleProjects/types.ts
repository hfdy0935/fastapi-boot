import type { Lang, Spec } from '../../components/debugPanel/types';
import type { DependencyGraph, GraphMap } from '../../components/dependencyGraph/types';
import type { MockResponse } from '../exampleMock/types';

export type ExampleProjectId = 'api-showcase' | 'order-system' | 'subapp' | 'tortoise';

export type DebugApp = {
  key: string;
  label: string;
  spec: Spec;
};

export type TableColumn = {
  key: string;
  title: string;
  // 主键列：表头展示 PK 徽标
  primaryKey?: boolean;
};

export type TableConfig = {
  // 物理表名（Tortoise Meta.table）
  name: string;
  columns: TableColumn[];
  // 从当前 mock 状态实时读取行
  getRows: (state: unknown) => Record<string, unknown>[];
};

export type DebugEnLabels = {
  // 中文分组名 -> 英文分组名
  tags?: Record<string, string>;
  // "METHOD /path" -> 英文接口描述
  purposes?: Record<string, string>;
};

export type DebugConfig = {
  apps: DebugApp[];
  // 分组固定顺序（按文档教程章节）；未列出的 tag 按出现顺序排在后面
  tagOrder?: string[];
  // 按应用归属的数据库表（仅该 app 展示）
  tablesByApp?: Record<string, TableConfig[]>;
  // 英文页面的分组名与接口描述映射（按 app 区分）
  en?: Record<string, DebugEnLabels>;
  mcpToolKeys: Record<string, Set<string>>;
  createInitialState: (lang?: Lang) => unknown;
  mockRequest: (
    appKey: string,
    method: string,
    path: string,
    params: Record<string, string>,
    bodyText: string,
    state: unknown,
    headers?: Record<string, string>,
    lang?: Lang,
  ) => MockResponse;
};

export type EndpointLocation = {
  file: string;
  startLine: number;
  endLine: number;
};

export type ExampleProjectConfig = {
  id: ExampleProjectId;
  srcDir: string;
  files: { path: string; content: string }[];
  endpointMap: Record<string, Record<string, EndpointLocation>>;
  // 构建期生成的依赖图数据
  graph: DependencyGraph;
  // 依赖图 App 节点与挂载关系的源码锚点
  graphMap?: GraphMap;
  // 纯代码浏览项目（如子应用最小示例）可不提供调试面板配置
  debug?: DebugConfig;
};

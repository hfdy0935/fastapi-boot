import type { Lang, Spec } from '../../components/debugPanel/types';
import type { DependencyGraph, GraphMap } from '../../components/dependencyGraph/types';
import type { McpToolResult, MockResponse } from '../exampleMock/types';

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

// MCP list_tools 得到的工具信息（名称、描述与 JSON Schema）
export type McpToolInfo = {
  name: string;
  title?: string | null;
  description?: string | null;
  inputSchema?: Record<string, unknown>;
  tags?: string[];
};

export type McpToolConfig = McpToolInfo & {
  // 工具对应的源码锚点（用于代码高亮定位）
  location?: EndpointLocation;
  // 工具对应的 HTTP 接口键（"METHOD /path"），用于按接口执行调试
  httpKey?: string;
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
  // 按应用归属的 MCP 工具（名称、JSON Schema、源码锚点）
  mcpToolsByApp?: Record<string, McpToolConfig[]>;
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
  // MCP tools/call：按工具名分派，返回 CallToolResult（与 HTTP 响应分开）
  callMcpTool?: (
    appKey: string,
    toolName: string,
    args: Record<string, unknown>,
    state: unknown,
  ) => McpToolResult;
};

export type EndpointLocation = {
  file: string;
  startLine: number;
  endLine: number;
};

// 构建期从示例源码读取的文件内容（由 import.meta.glob 生成，供编辑器显示）
export type ExampleSnippet = { path: string; content: string };

export type ExampleProjectConfig = {
  id: ExampleProjectId;
  srcDir: string;
  // 文件清单（只有 path），来自 files.json
  files: { path: string }[];
  // 按 path 从示例源码读出的代码内容
  snippets: ExampleSnippet[];
  endpointMap: Record<string, Record<string, EndpointLocation>>;
  // 构建期生成的依赖图数据
  graph: DependencyGraph;
  // 依赖图 App 节点与挂载关系的源码锚点
  graphMap?: GraphMap;
  // 纯代码浏览项目（如子应用最小示例）可不提供调试面板配置
  debug?: DebugConfig;
};

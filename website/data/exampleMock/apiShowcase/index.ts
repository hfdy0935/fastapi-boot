// 示例项目 example_projects/api_showcase 的本地模拟：调试面板不连接真实后端，
// 这里按示例项目的控制器、校验规则与内存/数据库状态逐接口还原响应。

import { app1MiscHandlers } from './misc';
import { app2Handlers } from './app2';
import { dependencyHandlers } from './dependency';
import { localizeResponse, respond } from '../http';
import { mcpHandlers } from './mcp';
import { mcpToolHandlers } from './mcpTools';
import { mcpError } from '../mcpResult';
import type {
  McpToolResult,
  MockContext,
  MockHandler,
  MockLang,
  MockResponse,
  MockState,
} from '../types';
import { userHandlers } from './user';

export type { MockResponse, MockState, McpToolResult } from '../types';
export { createInitialMockState } from './state';

const ROUTES: Record<string, MockHandler> = {
  ...userHandlers,
  ...dependencyHandlers,
  ...app1MiscHandlers,
  ...app2Handlers,
  ...mcpHandlers,
};

export function mockRequest(
  appKey: 'app1' | 'app2',
  method: string,
  path: string,
  params: Record<string, string>,
  bodyText: string,
  state: MockState,
  lang: MockLang = 'zh',
): MockResponse {
  const handler = ROUTES[`${appKey} ${method} ${path}`];
  if (!handler) return respond(404, { detail: 'Not Found' });
  const ctx: MockContext = { params, bodyText, state, lang };
  return localizeResponse(handler(ctx), lang);
}

// MCP tools/call：按工具名分派，结果走 CallToolResult（isError + content），
// 与 HTTP 的 status/detail 分开。示例项目只有 app1 有 MCP 工具。
export function callMcpTool(
  appKey: 'app1' | 'app2',
  toolName: string,
  args: Record<string, unknown>,
  state: MockState,
): McpToolResult {
  if (appKey !== 'app1') {
    return mcpError(`Unknown tool: ${toolName}`);
  }
  const handler = mcpToolHandlers[toolName];
  if (!handler) return mcpError(`Unknown tool: ${toolName}`);
  return handler({ args, state });
}

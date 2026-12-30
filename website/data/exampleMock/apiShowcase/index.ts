// 示例项目 example_projects/api_showcase 的本地模拟：调试面板不连接真实后端，
// 这里按示例项目的控制器、校验规则与内存/数据库状态逐接口还原响应。

import { app1MiscHandlers } from './misc';
import { app2Handlers } from './app2';
import { dependencyHandlers } from './dependency';
import { localizeResponse, respond } from '../http';
import { mcpHandlers } from './mcp';
import type {
  MockContext,
  MockHandler,
  MockLang,
  MockResponse,
  MockState,
} from '../types';
import { userHandlers } from './user';

export type { MockResponse, MockState } from '../types';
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

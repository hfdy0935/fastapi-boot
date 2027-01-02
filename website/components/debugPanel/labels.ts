import type { Lang } from './types';

export type DebugLabels = {
  title: string;
  mockMode: string;
  reset: string;
  resetDone: string;
  mcpTag: string;
  pkTag: string;
  pkHint: string;
  authTag: string;
  authHint: string;
  pathParams: string;
  queryParams: string;
  headerParams: string;
  authHeaderHint: string;
  body: string;
  execute: string;
  executing: string;
  response: string;
  noResponse: string;
  invalidJson: string;
  viewCode: string;
  otherGroup: string;
  endpointCount: (n: number) => string;
  tableCount: (n: number) => string;
  mcpToolCount: (n: number) => string;
  mcpToolTitle: string;
  mcpToolSchema: string;
  mcpToolExecute: string;
  mcpToolError: string;
  mcpToolSuccess: string;
  mcpToolNoResponse: string;
  mcpToolParams: string;
  mcpToolFormat: string;
  emptyTable: string;
};

export const labels: Record<Lang, DebugLabels> = {
  zh: {
    title: '接口调试',
    mockMode: '模拟数据',
    reset: '重置',
    resetDone: '重置成功',
    mcpTag: 'MCP',
    pkTag: 'PK',
    pkHint: '主键',
    authTag: 'Auth',
    authHint: '需要认证：在 Authorization 请求头填写 Bearer <用户ID>',
    pathParams: '路径参数',
    queryParams: '查询参数',
    headerParams: '请求头',
    authHeaderHint: '格式：Bearer <用户ID>，例如 Bearer 1；前缀固定，只需填写 ID，缺失或非法返回 401。',
    body: '请求体（JSON）',
    execute: '发送请求',
    executing: '请求中…',
    response: '响应',
    noResponse: '尚未发送请求',
    invalidJson: '请求体不是合法 JSON',
    viewCode: '查看代码',
    otherGroup: '其他',
    endpointCount: (n: number) => `${n} 个接口`,
    tableCount: (n: number) => `${n} 张表`,
    mcpToolCount: (n: number) => `${n} 个 MCP tool`,
    mcpToolTitle: 'MCP 工具',
    mcpToolSchema: '查看 JSON Schema',
    mcpToolExecute: '调用工具',
    mcpToolError: '调用失败',
    mcpToolSuccess: '调用成功',
    mcpToolNoResponse: '尚未调用工具',
    mcpToolParams: '参数',
    mcpToolFormat: '格式化',
    emptyTable: '暂无数据',
  },
  en: {
    title: 'API Debug',
    mockMode: 'Mock data',
    reset: 'Reset',
    resetDone: 'Reset successful',
    mcpTag: 'MCP',
    pkTag: 'PK',
    pkHint: 'Primary key',
    authTag: 'Auth',
    authHint: 'Authentication required: use Bearer <user-id> in the Authorization header',
    pathParams: 'Path parameters',
    queryParams: 'Query parameters',
    headerParams: 'Headers',
    authHeaderHint: 'Format: Bearer <user-id>, e.g. Bearer 1; the prefix is fixed, enter only the id. Missing/invalid value returns 401.',
    body: 'Request body (JSON)',
    execute: 'Execute',
    executing: 'Sending…',
    response: 'Response',
    noResponse: 'No request sent yet',
    invalidJson: 'Request body is not valid JSON',
    viewCode: 'View code',
    otherGroup: 'Other',
    endpointCount: (n: number) => `${n} endpoints`,
    tableCount: (n: number) => `${n} tables`,
    mcpToolCount: (n: number) => `${n} MCP tools`,
    mcpToolTitle: 'MCP tool',
    mcpToolSchema: 'View JSON Schema',
    mcpToolExecute: 'Call',
    mcpToolError: 'Call failed',
    mcpToolSuccess: 'Call succeeded',
    mcpToolNoResponse: 'No tool call yet',
    mcpToolParams: 'Parameters',
    mcpToolFormat: 'Format',
    emptyTable: 'No rows',
  },
};

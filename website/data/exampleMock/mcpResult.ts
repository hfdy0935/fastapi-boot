import type { McpToolResult } from './types';

// MCP tools/call 的返回沿用 FastMCP（MCP SDK CallToolResult）的约定：
// - 成功：工具函数返回值被包成 content: [{ type: 'text', text: <JSON 字符串> }]，
//   同时给出 structuredContent（结构化对象，MCP 客户端可直接读取，无需解析 text）
// - 失败：isError: true，同样以 text 内容描述错误
// 与 HTTP 的 422 detail 结构分开，方便调试面板区分两类调用。
export function mcpSuccess(payload: unknown): McpToolResult {
  const text = JSON.stringify(payload, null, 2);
  return {
    isError: false,
    text,
    raw: {
      content: [{ type: 'text', text }],
      structuredContent: payload,
    },
  };
}

export function mcpError(message: string): McpToolResult {
  return {
    isError: true,
    text: message,
    raw: { isError: true, content: [{ type: 'text', text: message }] },
  };
}

// 工具参数校验：与 MCP schema 一致，必传参数缺失/类型不对时返回 isError 结果
export function mcpRequireString(
  args: Record<string, unknown>,
  name: string,
): { ok: true; value: string } | { ok: false; result: McpToolResult } {
  const value = args[name];
  if (value === undefined || value === null || value === '') {
    return {
      ok: false,
      result: mcpError(`Input validation error: ${name} is required`),
    };
  }
  if (typeof value !== 'string') {
    return {
      ok: false,
      result: mcpError(
        `Input validation error: ${name} should be a string, got ${typeof value}`,
      ),
    };
  }
  return { ok: true, value };
}

export function mcpRequireInt(
  args: Record<string, unknown>,
  name: string,
): { ok: true; value: number } | { ok: false; result: McpToolResult } {
  const value = args[name];
  if (value === undefined || value === null || value === '') {
    return {
      ok: false,
      result: mcpError(`Input validation error: ${name} is required`),
    };
  }
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return {
      ok: false,
      result: mcpError(
        `Input validation error: ${name} should be an integer, got ${JSON.stringify(value)}`,
      ),
    };
  }
  return { ok: true, value };
}

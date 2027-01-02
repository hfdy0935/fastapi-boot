// MCP 工具调用的本地模拟（tools/call）：与 HTTP 路由模拟分开，
// 返回 MCP 协议的 CallToolResult（isError + content），不使用 HTTP 的 status/detail。
// 各工具的行为逐条对齐 example_projects/api_showcase/app1/src/mcp/*.py。
import {
  mcpError,
  mcpRequireInt,
  mcpRequireString,
  mcpSuccess,
} from '../mcpResult';
import type { McpToolHandler } from '../types';

// offset 系列 use_dep 的计算（app1/src/mcp/deps.py）：
//   use_default_offset() -> 1
//   use_offset_with_default(step=2) -> step * 10，step 为可选参数
//   use_chained_offset() -> offset * 100，offset 取上面的默认依赖
function offsets(stepRaw: unknown) {
  const num = Number(stepRaw);
  const step =
    stepRaw === undefined || stepRaw === null || stepRaw === ''
      ? 2
      : Number.isFinite(num)
        ? num
        : 2;
  return { offset: 1, scaled: step * 10, chained: 100 };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// 请求体模型 user: OrderUser（id: int, name: str, age: int, friends: list[int]）
// -> 与 pydantic 校验一致的报错；未传时返回 undefined（body default=None）
function parseUser(
  value: unknown,
): { ok: true; user: unknown } | { ok: false; result: ReturnType<typeof mcpError> } {
  if (value === undefined || value === null) return { ok: true, user: null };
  if (!isObject(value)) {
    return {
      ok: false,
      result: mcpError(
        `Input validation error: user should be a valid dictionary, got ${JSON.stringify(value)}`,
      ),
    };
  }
  const issues: string[] = [];
  const fields = [
    ['id', 'integer'],
    ['name', 'string'],
    ['age', 'integer'],
    ['friends', 'array'],
  ] as const;
  for (const [field, type] of fields) {
    const v = value[field];
    if (v === undefined) {
      issues.push(`${field}: Field required`);
      continue;
    }
    if (type === 'integer' && (typeof v !== 'number' || !Number.isInteger(v))) {
      issues.push(`${field}: Input should be a valid integer`);
    } else if (type === 'string' && typeof v !== 'string') {
      issues.push(`${field}: Input should be a valid string`);
    } else if (
      type === 'array' &&
      (!Array.isArray(v) || v.some((n) => typeof n !== 'number' || !Number.isInteger(n)))
    ) {
      issues.push(`${field}: Input should be a valid list of integers`);
    }
  }
  if (issues.length > 0) {
    return {
      ok: false,
      result: mcpError(`Input validation error: user -> ${issues.join('; ')}`),
    };
  }
  const user = value as Record<string, unknown>;
  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      age: user.age,
      friends: user.friends,
    },
  };
}

// 对应工具函数返回的 BaseResp：FastMCP 再把模型包成 content text
function baseResp(data: unknown) {
  return { code: 200, msg: '请求成功', data };
}

// endpoint 模式的参数：FastMCP 直接按函数签名解析（a: int, b: str,
// both: Depends(use_default_offset), user: OrderUser = Body(default=None)）
// route 模式通过 OpenAPI 展平：user 的字段出现在顶层（id/name/age/friends）
// 两种模式的返回体相同
function cbvPayload(
  args: Record<string, unknown>,
  mode: 'endpoint' | 'route',
) {
  const a = mcpRequireInt(args, 'a');
  if (!a.ok) return a.result;
  const b = mcpRequireString(args, 'b');
  if (!b.ok) return b.result;
  let user: unknown = null;
  if (mode === 'endpoint') {
    const parsed = parseUser(args.user);
    if (!parsed.ok) return parsed.result;
    user = parsed.user;
  } else {
    // route：order user 字段被展平到顶层，全部缺省时 body 为 None
    const fields = ['id', 'name', 'age', 'friends'] as const;
    if (fields.some((f) => args[f] !== undefined)) {
      const body: Record<string, unknown> = {};
      for (const f of fields) if (args[f] !== undefined) body[f] = args[f];
      const parsed = parseUser(body);
      if (!parsed.ok) return parsed.result;
      user = parsed.user;
    }
  }
  // route 模式 step 来自 OpenAPI（可选 query 默认 2），endpoint 模式是依赖默认 2
  // route 走 HTTP：step 非法时由 FastAPI 422 拦截，FastMCP 包成 isError
  if (args.step !== undefined && args.step !== null && args.step !== '') {
    const stepNum = Number(args.step);
    if (!Number.isInteger(stepNum)) {
      return mcpError(
        `Error calling tool: fastmcp.tools.tool → HTTP 422 Unprocessable Entity: {"detail":[{"type":"int_parsing","loc":["query","step"],"msg":"Input should be a valid integer, unable to parse string as an integer","input":${JSON.stringify(args.step)}}]}`,
      );
    }
  }
  const { offset, scaled, chained } = offsets(args.step);
  return mcpSuccess(
    baseResp({
      a: a.value,
      b: b.value,
      // both 来自 Depends(use_default_offset)
      both: 1,
      offset,
      scaled,
      chained,
      user,
    }),
  );
}

// 单参数工具（q: int）：/mcp-bare、/mcp-fbv/endpoint、/mcp-bare-route、/mcp-fbv/route
const singleArg = (args: Record<string, unknown>) => {
  const value = mcpRequireInt(args, 'q');
  if (!value.ok) return value.result;
  return mcpSuccess(baseResp({ q: value.value }));
};

// 工具名（mcp_tools.json 的键）-> MCP 工具实现
export const mcpToolHandlers: Record<string, McpToolHandler> = {
  cbv_endpoint: ({ args }) => cbvPayload(args, 'endpoint'),

  route_mode_mcp_route_get: ({ args }) => cbvPayload(args, 'route'),

  // endpoint 模式 + use_dep(Request)：use_user_agent(request) 的 Request 形参
  // 无法被 FastMCP 解析，参数通过校验后调用报错
  endpoint_request_dep: () =>
    mcpError(
      'Error calling tool \'endpoint_request_dep\': RuntimeError("Could not resolve dependency: <function use_user_agent>: parameter \'request\' has no annotation resolvable by FastMCP (unable to parse dependency Request)")',
    ),

  // route 模式走 HTTP：Request 由 FastAPI 注入，FastMCP 内部用 httpx 发请求
  route_request_dep_mcp_route_request_dep_get: () =>
    mcpSuccess(baseResp({ ua: 'python-httpx/0.28.1' })),

  tool_name: ({ args }) => singleArg(args),

  fbv_endpoint: ({ args }) => singleArg(args),

  new_tool_name_for_toute_mcp_tool_type: ({ args }) => singleArg(args),

  fbv_route_mcp_fbv_route_get: ({ args }) => singleArg(args),

  // native @mcp.tool：user_id: str（路径参数）与 position: str 都是必传
  get_user: ({ args }) => {
    const userId = mcpRequireString(args, 'user_id');
    if (!userId.ok) return userId.result;
    const position = mcpRequireString(args, 'position');
    if (!position.ok) return position.result;
    return mcpSuccess(
      baseResp({ id: userId.value, position: position.value }),
    );
  },
};

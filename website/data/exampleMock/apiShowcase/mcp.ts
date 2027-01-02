import { baseResp, respond, validationFailure } from '../http';
import { requireQueryString } from '../params';
import type { MockHandler, ValidationIssue } from '../types';

// offset 系列 use_dep 的计算（与 api_showcase/app1/src/mcp/deps.py 对齐）：
//   use_default_offset() -> 1
//   use_offset_with_default(step=2) -> step * 10，step 可选（OpenAPI 里是可选 query 参数）
//   use_chained_offset() -> offset * 100，offset 取上面的默认依赖
function offsets(stepRaw: string | undefined) {
  const step = stepRaw !== undefined ? Number(stepRaw) : 2;
  return { offset: 1, scaled: step * 10, chained: 100 };
}

function requireInt(params: Record<string, string>, name: string): number | ReturnType<typeof validationFailure> {
  const raw = params[name];
  if (raw === undefined || raw === '') {
    return validationFailure([
      { type: 'missing', loc: ['query', name], msg: 'Field required', input: null },
    ]);
  }
  const value = Number(raw);
  if (!Number.isInteger(value)) {
    return validationFailure([
      {
        type: 'int_parsing',
        loc: ['query', name],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: raw,
      },
    ]);
  }
  return value;
}

// endpoint / route 两种模式共用的 CBV 返回体
function cbvPayload(params: Record<string, string>) {
  const a = requireInt(params, 'a');
  if (typeof a !== 'number') return a;
  const b = requireQueryString(params, 'b');
  if (!b.ok) return b.response;
  const { offset, scaled, chained } = offsets(params.step);
  return baseResp({
    a,
    b: b.value,
    both: 1,
    offset,
    scaled,
    chained,
    user: null,
  });
}

export const mcpHandlers: Record<string, MockHandler> = {
  'app1 get /mcp/endpoint': ({ params }) => cbvPayload(params),

  'app1 get /mcp/route': ({ params }) => cbvPayload(params),

  'app1 get /mcp/endpoint/request-dep': () => baseResp({ ua: '' }),

  'app1 get /mcp/route/request-dep': () => baseResp({ ua: '' }),

  'app1 get /mcp-bare': ({ params }) => {
    const q = requireInt(params, 'q');
    if (typeof q !== 'number') return q;
    return baseResp({ q });
  },

  'app1 get /mcp-fbv/endpoint': ({ params }) => {
    const q = requireInt(params, 'q');
    if (typeof q !== 'number') return q;
    return baseResp({ q });
  },

  'app1 get /mcp-bare-route': ({ params }) => {
    const q = requireInt(params, 'q');
    if (typeof q !== 'number') return q;
    return baseResp({ q });
  },

  'app1 get /mcp-fbv/route': ({ params }) => {
    const q = requireInt(params, 'q');
    if (typeof q !== 'number') return q;
    return baseResp({ q });
  },

  'app1 get /mcp/native/user/{user_id}': ({ params }) => {
    const position = requireQueryString(params, 'position');
    if (!position.ok) return position.response;
    return baseResp({ id: params.user_id ?? '', position: position.value });
  },
};

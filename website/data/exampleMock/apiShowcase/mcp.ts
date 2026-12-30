import { baseResp } from '../http';
import type { MockHandler } from '../types';
import { requireQueryString } from '../params';

export const mcpHandlers: Record<string, MockHandler> = {
  'app1 get /mcp/greet': ({ params }) => {
    const name = requireQueryString(params, 'name');
    if (!name.ok) return name.response;
    return baseResp(`hello ${name.value}`);
  },

  'app1 get /mcp/echo/{text}': ({ params }) => baseResp({ text: params.text ?? '' }),

  'app1 get /mcp-bare': ({ params }) => {
    const q = requireQueryString(params, 'q');
    if (!q.ok) return q.response;
    return baseResp({ q: q.value });
  },

  'app1 get /mcp-fbv/get': () => baseResp('mcp_fbv_get'),

  'app2 get /mcp/user/{user_id}': ({ params, lang }) => {
    const position = requireQueryString(params, 'position');
    if (!position.ok) return position.response;
    return baseResp({
      id: params.user_id ?? '',
      name: lang === 'en' ? 'Zhang San' : '张三',
      gender: lang === 'en' ? 'male' : '男',
      position: position.value,
      department: lang === 'en' ? 'Platform R&D' : '平台研发',
      level: 1,
    });
  },
};

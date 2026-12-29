import { baseResp } from './http';
import type { MockHandler } from './types';

export const mcpHandlers: Record<string, MockHandler> = {
  'app1 get /mcp/greet': ({ params }) => baseResp(`hello ${params.name ?? ''}`),

  'app1 get /mcp/echo/{text}': ({ params }) => baseResp({ text: params.text ?? '' }),

  'app1 get /mcp-bare': ({ params }) => baseResp({ q: params.q ?? '' }),

  'app1 get /mcp-fbv/get': () => baseResp('mcp_fbv_get'),

  'app2 get /mcp/user/{user_id}': ({ params, lang }) =>
    baseResp({
      id: params.user_id ?? '',
      name: lang === 'en' ? 'Zhang San' : '张三',
      gender: lang === 'en' ? 'male' : '男',
      position: params.position ?? '',
      department: lang === 'en' ? 'Platform R&D' : '平台研发',
      level: 1,
    }),
};

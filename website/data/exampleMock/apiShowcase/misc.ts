import { baseResp } from '../http';
import type { MockHandler } from '../types';
import { requireQueryString } from '../params';

export const app1MiscHandlers: Record<string, MockHandler> = {
  'app1 get /bare': ({ params }) => {
    const q = requireQueryString(params, 'q');
    if (!q.ok) return q.response;
    return baseResp({ q: q.value });
  },

  'app1 get /mcp1/get': ({ params }) => {
    const name = requireQueryString(params, 'name');
    if (!name.ok) return name.response;
    return baseResp({ name: name.value });
  },

  'app1 get /cbv': () => baseResp('cbv_get'),

  'app1 get /cbv/multi': () => baseResp('multi_method'),

  'app1 post /cbv/multi': () => baseResp('multi_method'),

  'app1 head /cbv/head': () => ({ status: 200, statusText: 'OK', body: '' }),

  'app1 patch /cbv/patch': () => baseResp('patch'),

  'app1 options /cbv/options': () => baseResp('options'),

  'app1 trace /cbv/trace': () => baseResp('trace'),

  'app1 post /cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7': () =>
    baseResp('cbv_prefix_post'),

  'app1 put /fbv': () => baseResp('fbv_put'),

  'app1 get /middleware/local': () => baseResp('ok'),

  'app1 get /middleware/scoped/local': () => baseResp('scoped ok'),

  'app1 get /hello': () => baseResp('world from subapp1'),
};

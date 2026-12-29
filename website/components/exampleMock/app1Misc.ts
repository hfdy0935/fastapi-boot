import { baseResp } from './http';
import type { MockHandler } from './types';

export const app1MiscHandlers: Record<string, MockHandler> = {
  'app1 get /bare': ({ params }) => baseResp({ q: params.q ?? '' }),

  'app1 get /mcp1/get': ({ params }) => baseResp({ name: params.name ?? '' }),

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

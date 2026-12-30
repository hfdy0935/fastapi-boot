import { baseResp } from '../http';
import type { MockHandler } from '../types';
import { requireQueryString } from '../params';

export const app2Handlers: Record<string, MockHandler> = {
  'app2 get /hello': () => baseResp('world from subapp2'),

  'app2 get /user/{user_id}': ({ params, lang }) => {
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

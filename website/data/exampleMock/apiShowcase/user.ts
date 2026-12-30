import { baseResp } from '../http';
import type { MockHandler } from '../types';
import { requireQueryString } from '../params';
import { parseUserDTO } from './validation';

export const userHandlers: Record<string, MockHandler> = {
  'app1 get /user/all': ({ state }) => baseResp(state.users.map((u) => ({ ...u }))),

  'app1 get /user/cnt': ({ state }) => baseResp(state.users.length),

  'app1 get /user': ({ params, state }) => {
    const name = requireQueryString(params, 'name');
    if (!name.ok) return name.response;
    return baseResp(
      state.users.filter((u) => u.name === name.value).map((u) => ({ ...u })),
    );
  },

  'app1 post /user': ({ bodyText, state }) => {
    const parsed = parseUserDTO(bodyText);
    if (!parsed.ok) return parsed.response;
    // 原生 SQL 只写入 name/age，id 由 SQLite 自增生成，DTO 中的 id 不参与插入
    state.users.push({ id: state.nextUserId++, name: parsed.data.name, age: parsed.data.age });
    return baseResp(1);
  },

  'app1 put /user': ({ bodyText, state }) => {
    const parsed = parseUserDTO(bodyText);
    if (!parsed.ok) return parsed.response;
    let cnt = 0;
    for (const user of state.users) {
      if (user.name === parsed.data.name) {
        user.age = parsed.data.age;
        cnt += 1;
      }
    }
    return baseResp(cnt);
  },

  'app1 delete /user/all': ({ state }) => {
    const cnt = state.users.length;
    state.users = [];
    return baseResp(cnt);
  },

  'app1 delete /user': ({ params, state }) => {
    const name = requireQueryString(params, 'name');
    if (!name.ok) return name.response;
    const before = state.users.length;
    state.users = state.users.filter((u) => u.name !== name.value);
    return baseResp(before - state.users.length);
  },
};

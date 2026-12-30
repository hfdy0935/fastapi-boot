import { baseResp, notFound } from '../http';
import type { MockHandler, MockLang } from '../types';
import { parsePathInt, requireQueryString } from '../params';

const ITEMS: Record<MockLang, Record<number, string>> = {
  zh: { 1: '苹果', 2: '香蕉' },
  en: { 1: 'Apple', 2: 'Banana' },
};

export const dependencyHandlers: Record<string, MockHandler> = {
  'app1 get /di/greet': ({ params, lang }) => {
    const name = requireQueryString(params, 'name');
    if (!name.ok) return name.response;
    return baseResp(
      lang === 'en'
        ? `hello, ${name.value}`
        : `hello, ${name.value} / 你好，${name.value} / hello/你好`,
    );
  },

  'app1 get /items/{item_id}': ({ params, lang }) => {
    const id = parsePathInt(params, 'item_id');
    if (!id.ok) return id.response;
    const name = ITEMS[lang][id.data];
    return name ? baseResp(name) : notFound('Item Not Found');
  },
};

import { baseResp, notFound } from './http';
import type { MockHandler, MockLang } from './types';

const ITEMS: Record<MockLang, Record<number, string>> = {
  zh: { 1: '苹果', 2: '香蕉' },
  en: { 1: 'Apple', 2: 'Banana' },
};

export const dependencyHandlers: Record<string, MockHandler> = {
  'app1 get /di/greet': ({ params, lang }) => {
    const name = params.name ?? '';
    return baseResp(
      lang === 'en' ? `hello, ${name}` : `hello, ${name} / 你好，${name} / hello/你好`,
    );
  },

  'app1 get /items/{item_id}': ({ params, lang }) => {
    const itemId = Number(params.item_id);
    const name = ITEMS[lang][itemId];
    return name ? baseResp(name) : notFound('Item Not Found');
  },
};

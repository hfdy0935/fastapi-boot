import { baseResp, notFound, validationFailure } from '../http';
import { parseObjectBody } from '../body';
import type { MockContext, MockHandler, MockLang, ValidationIssue } from '../types';
import { parsePathInt, requireQueryString } from '../params';

// 初始物品：id -> 名称（zh / en 两套文案）
const INITIAL_ITEMS: Record<MockLang, Record<number, string>> = {
  zh: { 1: '苹果', 2: '香蕉' },
  en: { 1: 'Apple', 2: 'Banana' },
};

function itemsOf(ctx: MockContext): Record<number, string> {
  return ctx.state.items[ctx.lang === 'en' ? 'en' : 'zh'];
}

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

  'app1 get /items/{item_id}': (ctx) => {
    const { params, lang } = ctx;
    const id = parsePathInt(params, 'item_id');
    if (!id.ok) return id.response;
    const name = itemsOf(ctx)[id.data];
    return name ? baseResp(name) : notFound('物品不存在');
  },

  // DELETE /items/{item_id}：同样依赖外层 use_dep 的 item_id 校验
  'app1 delete /items/{item_id}': (ctx) => {
    const id = parsePathInt(ctx.params, 'item_id');
    if (!id.ok) return id.response;
    const items = itemsOf(ctx);
    if (!(id.data in items)) return notFound('物品不存在');
    delete items[id.data];
    return baseResp(true);
  },

  // PUT /items：item_id 与 name 都走请求体，不受外层 use_dep 路径校验影响
  'app1 put /items': (ctx) => {
    const parsed = parseObjectBody(ctx.bodyText);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    const issues: ValidationIssue[] = [];
    if (!('item_id' in body)) {
      issues.push({ type: 'missing', loc: ['body', 'item_id'], msg: 'Field required', input: body });
    } else if (typeof body.item_id !== 'number' || !Number.isInteger(body.item_id)) {
      issues.push({
        type: 'int_type',
        loc: ['body', 'item_id'],
        msg: 'Input should be a valid integer',
        input: body.item_id,
      });
    }
    if (!('name' in body)) {
      issues.push({ type: 'missing', loc: ['body', 'name'], msg: 'Field required', input: body });
    } else if (typeof body.name !== 'string') {
      issues.push({
        type: 'string_type',
        loc: ['body', 'name'],
        msg: 'Input should be a valid string',
        input: body.name,
      });
    }
    if (issues.length > 0) return validationFailure(issues);
    const itemId = body.item_id as number;
    const name = body.name as string;
    const items = itemsOf(ctx);
    if (!(itemId in items)) return notFound('物品不存在');
    items[itemId] = name;
    return baseResp(name);
  },

  // use_dep 依赖函数之间可以互相依赖（composed 层复用 use_item_name）
  'app1 get /items/composed/{item_id}': (ctx) => {
    const id = parsePathInt(ctx.params, 'item_id');
    if (!id.ok) return id.response;
    return baseResp(itemsOf(ctx)[id.data]);
  },
};

/** 供 state.ts 初始化用 */
export function createItemsState(): Record<MockLang, Record<number, string>> {
  return { zh: { ...INITIAL_ITEMS.zh }, en: { ...INITIAL_ITEMS.en } };
}

import { baseResp, localizeResponse, respond, validationFailure } from './http';
import type { MockLang, MockResponse, ValidationIssue } from './types';

type OrderUser = { id: number; name: string; phone: string };
type OrderDish = { id: number; name: string; price: number; stock: number };
type OrderItem = {
  id: number;
  user_id: number;
  dish_id: number;
  quantity: number;
  status: 'created' | 'cancelled';
};

export type OrderMockState = {
  users: OrderUser[];
  dishes: OrderDish[];
  orders: OrderItem[];
  nextUserId: number;
  nextDishId: number;
  nextOrderId: number;
};

export function createInitialOrderMockState(lang: MockLang = 'zh'): OrderMockState {
  const en = lang === 'en';
  return {
    users: [{ id: 1, name: en ? 'Zhang San' : '张三', phone: '13800000000' }],
    dishes: [
      { id: 1, name: en ? 'Kung Pao Chicken' : '宫保鸡丁', price: 28, stock: 10 },
      { id: 2, name: en ? 'Fish-flavored Pork' : '鱼香肉丝', price: 26, stock: 8 },
    ],
    orders: [],
    nextUserId: 2,
    nextDishId: 3,
    nextOrderId: 1,
  };
}

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: MockResponse };

function parseObjectBody(bodyText: string): ParseResult<Record<string, unknown>> {
  if (!bodyText.trim()) {
    return {
      ok: false,
      response: validationFailure([
        { type: 'missing', loc: ['body'], msg: 'Field required', input: null },
      ]),
    };
  }
  const value: unknown = JSON.parse(bodyText);
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'model_attributes_type',
          loc: ['body'],
          msg: 'Input should be a valid dictionary or object to extract fields from',
          input: value,
        },
      ]),
    };
  }
  return { ok: true, data: value as Record<string, unknown> };
}

function validateString(
  body: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
  maxLength?: number,
): string | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  if (typeof value !== 'string') {
    issues.push({
      type: 'string_type',
      loc: ['body', field],
      msg: 'Input should be a valid string',
      input: value,
    });
    return undefined;
  }
  if (maxLength !== undefined && value.length > maxLength) {
    issues.push({
      type: 'string_too_long',
      loc: ['body', field],
      msg: `String should have at most ${maxLength} characters`,
      input: value,
      ctx: { max_length: maxLength },
    });
    return undefined;
  }
  return value;
}

function validateInt(
  body: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
  bound?: { gt?: number; ge?: number },
): number | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  let num: number | undefined;
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) {
      issues.push({
        type: 'int_from_float',
        loc: ['body', field],
        msg: 'Input should be a valid integer, got a number with a fractional part',
        input: value,
      });
      return undefined;
    }
    num = value;
  } else if (typeof value === 'boolean') {
    num = value ? 1 : 0;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[+-]?\d+$/.test(trimmed)) {
      num = Number(trimmed);
    } else {
      issues.push({
        type: 'int_parsing',
        loc: ['body', field],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: value,
      });
      return undefined;
    }
  } else {
    issues.push({
      type: 'int_type',
      loc: ['body', field],
      msg: 'Input should be a valid integer',
      input: value,
    });
    return undefined;
  }
  if (bound?.gt !== undefined && !(num > bound.gt)) {
    issues.push({
      type: 'greater_than',
      loc: ['body', field],
      msg: `Input should be greater than ${bound.gt}`,
      input: value,
      ctx: { gt: bound.gt },
    });
    return undefined;
  }
  if (bound?.ge !== undefined && !(num >= bound.ge)) {
    issues.push({
      type: 'greater_than_equal',
      loc: ['body', field],
      msg: `Input should be greater than or equal to ${bound.ge}`,
      input: value,
      ctx: { ge: bound.ge },
    });
    return undefined;
  }
  return num;
}

function parseUserCreate(bodyText: string): ParseResult<{ name: string; phone: string }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const name = validateString(body, 'name', issues, 20);
  const phone = validateString(body, 'phone', issues);
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return { ok: true, data: { name: name as string, phone: phone as string } };
}

function parseDishCreate(
  bodyText: string,
): ParseResult<{ name: string; price: number; stock: number }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const name = validateString(body, 'name', issues, 50);
  const price = validateInt(body, 'price', issues, { gt: 0 });
  const stock = validateInt(body, 'stock', issues, { ge: 0 });
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return {
    ok: true,
    data: { name: name as string, price: price as number, stock: stock as number },
  };
}

function parseOrderCreate(
  bodyText: string,
): ParseResult<{ user_id: number; dish_id: number; quantity: number }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const userId = validateInt(body, 'user_id', issues);
  const dishId = validateInt(body, 'dish_id', issues);
  const quantity = validateInt(body, 'quantity', issues, { gt: 0 });
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return {
    ok: true,
    data: {
      user_id: userId as number,
      dish_id: dishId as number,
      quantity: quantity as number,
    },
  };
}

function parsePathInt(
  params: Record<string, string>,
  name: string,
): { ok: true; value: number } | { ok: false; response: MockResponse } {
  const raw = params[name] ?? '';
  const trimmed = raw.trim();
  if (/^[+-]?\d+$/.test(trimmed)) {
    return { ok: true, value: Number(trimmed) };
  }
  return {
    ok: false,
    response: validationFailure([
      {
        type: 'int_parsing',
        loc: ['path', name],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: raw,
      },
    ]),
  };
}

function parseQueryInt(
  params: Record<string, string>,
  name: string,
  fallback: number,
  bound?: { ge?: number; le?: number },
): { ok: true; value: number } | { ok: false; response: MockResponse } {
  const raw = name in params ? params[name] : String(fallback);
  const trimmed = raw.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'int_parsing',
          loc: ['query', name],
          msg: 'Input should be a valid integer, unable to parse string as an integer',
          input: raw,
        },
      ]),
    };
  }
  const num = Number(trimmed);
  if (bound?.ge !== undefined && num < bound.ge) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'greater_than_equal',
          loc: ['query', name],
          msg: `Input should be greater than or equal to ${bound.ge}`,
          input: raw,
          ctx: { ge: bound.ge },
        },
      ]),
    };
  }
  if (bound?.le !== undefined && num > bound.le) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'less_than_equal',
          loc: ['query', name],
          msg: `Input should be less than or equal to ${bound.le}`,
          input: raw,
          ctx: { le: bound.le },
        },
      ]),
    };
  }
  return { ok: true, value: num };
}

function parsePage(
  params: Record<string, string>,
): { ok: true; offset: number; limit: number } | { ok: false; response: MockResponse } {
  const page = parseQueryInt(params, 'page', 1, { ge: 1 });
  if (!page.ok) return page;
  const pageSize = parseQueryInt(params, 'page_size', 10, { ge: 1, le: 100 });
  if (!pageSize.ok) return pageSize;
  return {
    ok: true,
    offset: (page.value - 1) * pageSize.value,
    limit: pageSize.value,
  };
}

function notFound(detail: string): MockResponse {
  return respond(404, { detail });
}

type Ctx = {
  params: Record<string, string>;
  bodyText: string;
  state: OrderMockState;
  headers: Record<string, string>;
};
type Handler = (ctx: Ctx) => MockResponse;

function requireAuth(headers: Record<string, string>): number | MockResponse {
  // HTTP 头大小写不敏感；Authorization: Bearer <user-id>
  const raw = headers['Authorization'] ?? headers['authorization'] ?? '';
  if (!raw.startsWith('Bearer ')) {
    return respond(401, {
      detail: 'Missing or invalid Authorization header',
    });
  }
  const token = raw.slice('Bearer '.length).trim();
  const userId = Number(token);
  if (!/^\d+$/.test(token) || userId <= 0) {
    return respond(401, { detail: 'Invalid token' });
  }
  return userId;
}

const ROUTES: Record<string, Handler> = {
  'get /users/all': ({ params, state }) => {
    const page = parsePage(params);
    if (!page.ok) return page.response;
    return baseResp(
      state.users.slice(page.offset, page.offset + page.limit).map((u) => ({ ...u })),
    );
  },

  'get /users/{user_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'user_id');
    if (!id.ok) return id.response;
    const user = state.users.find((u) => u.id === id.value);
    return user ? baseResp({ ...user }) : notFound('User Not Found');
  },

  'post /users': ({ bodyText, state }) => {
    const parsed = parseUserCreate(bodyText);
    if (!parsed.ok) return parsed.response;
    state.users.push({ id: state.nextUserId++, ...parsed.data });
    return baseResp(1);
  },

  'get /menu/dishes': ({ params, state }) => {
    const page = parsePage(params);
    if (!page.ok) return page.response;
    return baseResp(
      state.dishes.slice(page.offset, page.offset + page.limit).map((d) => ({ ...d })),
    );
  },

  'get /menu/dishes/{dish_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'dish_id');
    if (!id.ok) return id.response;
    const dish = state.dishes.find((d) => d.id === id.value);
    return dish ? baseResp({ ...dish }) : notFound('Dish Not Found');
  },

  'post /menu/dishes': ({ bodyText, state }) => {
    const parsed = parseDishCreate(bodyText);
    if (!parsed.ok) return parsed.response;
    state.dishes.push({ id: state.nextDishId++, ...parsed.data });
    return baseResp(1);
  },

  'get /orders/all': ({ params, state }) => {
    const page = parsePage(params);
    if (!page.ok) return page.response;
    return baseResp(
      state.orders.slice(page.offset, page.offset + page.limit).map((o) => ({ ...o })),
    );
  },

  'get /orders/{order_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'order_id');
    if (!id.ok) return id.response;
    const order = state.orders.find((o) => o.id === id.value);
    return order ? baseResp({ ...order }) : notFound('Order Not Found');
  },

  'post /orders': ({ bodyText, state, headers }) => {
    const auth = requireAuth(headers);
    if (typeof auth !== 'number') return auth;
    const parsed = parseOrderCreate(bodyText);
    if (!parsed.ok) return parsed.response;
    const { user_id, dish_id, quantity } = parsed.data;
    if (user_id !== auth) return respond(403, { detail: 'Forbidden' });
    if (!state.users.some((u) => u.id === user_id)) return notFound('User Not Found');
    const dish = state.dishes.find((d) => d.id === dish_id);
    if (!dish) return notFound('Dish Not Found');
    if (dish.stock < quantity) return respond(400, { detail: 'Out of stock' });
    state.orders.push({
      id: state.nextOrderId++,
      user_id,
      dish_id,
      quantity,
      status: 'created',
    });
    dish.stock -= quantity;
    return baseResp(1);
  },

  'post /orders/{order_id}/cancel': ({ params, state, headers }) => {
    const auth = requireAuth(headers);
    if (typeof auth !== 'number') return auth;
    const id = parsePathInt(params, 'order_id');
    if (!id.ok) return id.response;
    const order = state.orders.find((o) => o.id === id.value);
    if (!order) return notFound('Order Not Found');
    if (order.user_id !== auth) return respond(403, { detail: 'Forbidden' });
    if (order.status !== 'created') {
      return respond(400, { detail: 'Order Already Cancelled' });
    }
    order.status = 'cancelled';
    const dish = state.dishes.find((d) => d.id === order.dish_id);
    if (dish) dish.stock += order.quantity;
    return baseResp({ ...order });
  },
};

export function orderMockRequest(
  method: string,
  path: string,
  params: Record<string, string>,
  bodyText: string,
  state: OrderMockState,
  headers: Record<string, string> = {},
  lang: MockLang = 'zh',
): MockResponse {
  const handler = ROUTES[`${method} ${path}`];
  if (!handler) return respond(404, { detail: 'Not Found' });
  return localizeResponse(handler({ params, bodyText, state, headers }), lang);
}

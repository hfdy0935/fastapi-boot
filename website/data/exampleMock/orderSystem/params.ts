import { respond, validationFailure } from '../http';
import type { MockResponse } from '../types';
import type { OrderMockState } from './state';

export function parsePathInt(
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

export function parseQueryInt(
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

export function parsePage(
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

export function notFound(detail: string): MockResponse {
  return respond(404, { detail });
}

export function requireAuth(headers: Record<string, string>): number | MockResponse {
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

export function salesMap(state: OrderMockState): Map<number, number> {
  const sales = new Map<number, number>();
  for (const order of state.orders) {
    if (order.status !== 'created') continue;
    sales.set(order.dish_id, (sales.get(order.dish_id) ?? 0) + order.quantity);
  }
  return sales;
}

export function rankDishes(state: OrderMockState) {
  const sales = salesMap(state);
  return [...state.dishes]
    .sort((a, b) => (sales.get(b.id) ?? 0) - (sales.get(a.id) ?? 0) || a.id - b.id)
    .map((d) => ({ ...d, sales: sales.get(d.id) ?? 0 }));
}

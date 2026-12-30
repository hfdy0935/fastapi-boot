import { baseResp, respond } from '../http';
import type { MockResponse } from '../types';
import type { OrderMockState } from './state';
import {
  notFound,
  parsePage,
  parsePathInt,
  parseQueryInt,
  rankDishes,
  requireAuth,
  salesMap,
} from './params';
import { parseDishCreate, parseOrderCreate, parseUserCreate } from './validation';

type Ctx = {
  params: Record<string, string>;
  bodyText: string;
  state: OrderMockState;
  headers: Record<string, string>;
};
type Handler = (ctx: Ctx) => MockResponse;

export const ROUTES: Record<string, Handler> = {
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

  'get /users/{user_id}/orders': ({ params, state }) => {
    const id = parsePathInt(params, 'user_id');
    if (!id.ok) return id.response;
    if (!state.users.some((u) => u.id === id.value)) return notFound('User Not Found');
    const page = parsePage(params);
    if (!page.ok) return page.response;
    const orders = state.orders.filter((o) => o.user_id === id.value);
    return baseResp(
      orders.slice(page.offset, page.offset + page.limit).map((o) => ({ ...o })),
    );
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

  'get /menu/dishes/{dish_id}/orders': ({ params, state }) => {
    const id = parsePathInt(params, 'dish_id');
    if (!id.ok) return id.response;
    if (!state.dishes.some((d) => d.id === id.value)) return notFound('Dish Not Found');
    const page = parsePage(params);
    if (!page.ok) return page.response;
    const orders = state.orders.filter((o) => o.dish_id === id.value);
    return baseResp(
      orders.slice(page.offset, page.offset + page.limit).map((o) => ({ ...o })),
    );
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

  'get /orders/user/{user_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'user_id');
    if (!id.ok) return id.response;
    if (!state.users.some((u) => u.id === id.value)) return notFound('User Not Found');
    const page = parsePage(params);
    if (!page.ok) return page.response;
    const orders = state.orders.filter((o) => o.user_id === id.value);
    return baseResp(
      orders.slice(page.offset, page.offset + page.limit).map((o) => ({ ...o })),
    );
  },

  'get /orders/{order_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'order_id');
    if (!id.ok) return id.response;
    const order = state.orders.find((o) => o.id === id.value);
    return order ? baseResp({ ...order }) : notFound('Order Not Found');
  },

  'get /orders/{order_id}/dish': ({ params, state }) => {
    const id = parsePathInt(params, 'order_id');
    if (!id.ok) return id.response;
    const order = state.orders.find((o) => o.id === id.value);
    if (!order) return notFound('Order Not Found');
    const dish = state.dishes.find((d) => d.id === order.dish_id);
    return dish ? baseResp({ ...dish }) : notFound('Dish Not Found');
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

  'get /stats/overview': ({ state }) => {
    return baseResp({
      users: state.users.length,
      dishes: state.dishes.length,
      orders: state.orders.length,
      cancelled_orders: state.orders.filter((o) => o.status === 'cancelled').length,
      total_stock: state.dishes.reduce((sum, d) => sum + d.stock, 0),
    });
  },

  'get /recommend/dishes': ({ params, state }) => {
    const limit = parseQueryInt(params, 'limit', 3, { ge: 1, le: 20 });
    if (!limit.ok) return limit.response;
    return baseResp(rankDishes(state).slice(0, limit.value));
  },

  'get /recommend/dishes/{dish_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'dish_id');
    if (!id.ok) return id.response;
    const dish = state.dishes.find((d) => d.id === id.value);
    if (!dish) return notFound('Dish Not Found');
    return baseResp({ ...dish, sales: salesMap(state).get(dish.id) ?? 0 });
  },
};

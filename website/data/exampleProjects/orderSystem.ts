import orderData from '../../examples/order-system/files.json';
import orderEndpointMap from '../../examples/order-system/endpoint_map.json';
import orderGraph from '../../examples/order-system/graph.json';
import orderGraphMap from '../../examples/order-system/graph_map.json';
import orderSpecJson from '../../examples/order-system/openapi/order.json';
import type { Spec } from '../../components/debugPanel/types';
import type { DependencyGraph, GraphMap } from '../../components/dependencyGraph/types';
import {
  createInitialOrderMockState,
  orderMockRequest,
  type OrderMockState,
} from '../exampleMock/orderSystem';
import type { EndpointLocation, ExampleProjectConfig } from './types';
import { orderSystemSnippets } from './sources';

export const orderSystemProject: ExampleProjectConfig = {
  id: 'order-system',
  srcDir: 'example_projects/order_system',
  files: orderData.files as { path: string }[],
  snippets: orderSystemSnippets,
  endpointMap: orderEndpointMap as Record<
    string,
    Record<string, EndpointLocation>
  >,
  graph: orderGraph as DependencyGraph,
  graphMap: orderGraphMap as GraphMap,
  debug: {
    apps: [
      {
        key: 'order',
        label: 'order',
        spec: orderSpecJson as unknown as Spec,
      },
    ],
    tablesByApp: {
      order: [
        {
          name: 'user',
          columns: [
            { key: 'id', title: 'id', primaryKey: true },
            { key: 'name', title: 'name' },
            { key: 'phone', title: 'phone' },
          ],
          getRows: (state) =>
            (state as OrderMockState).users.map((u) => ({ ...u })),
        },
        {
          name: 'dish',
          columns: [
            { key: 'id', title: 'id', primaryKey: true },
            { key: 'name', title: 'name' },
            { key: 'price', title: 'price' },
            { key: 'stock', title: 'stock' },
          ],
          getRows: (state) =>
            (state as OrderMockState).dishes.map((d) => ({ ...d })),
        },
        {
          name: 'order',
          columns: [
            { key: 'id', title: 'id', primaryKey: true },
            { key: 'user_id', title: 'user_id' },
            { key: 'dish_id', title: 'dish_id' },
            { key: 'quantity', title: 'quantity' },
            { key: 'status', title: 'status' },
          ],
          getRows: (state) =>
            (state as OrderMockState).orders.map((o) => ({ ...o })),
        },
      ],
    },
    en: {
      order: {
        tags: {
          '用户': 'Users',
          '菜品': 'Dishes',
          '订单': 'Orders',
          '统计': 'Stats',
          '推荐': 'Recommend',
        },
        purposes: {
          'GET /users/all': 'List all users',
          'GET /users/{user_id}': 'Get user details',
          'POST /users': 'Create a user',
          'GET /users/{user_id}/orders': 'List orders of a user',
          'GET /menu/dishes': 'List all dishes',
          'POST /menu/dishes': 'Create a dish',
          'GET /menu/dishes/{dish_id}': 'Get dish details',
          'GET /menu/dishes/{dish_id}/orders': 'List orders for a dish',
          'GET /orders/all': 'List all orders',
          'GET /orders/user/{user_id}': 'List orders of a user',
          'GET /orders/{order_id}': 'Get order details',
          'GET /orders/{order_id}/dish': 'Get the dish of an order',
          'POST /orders': 'Create an order',
          'POST /orders/{order_id}/cancel': 'Cancel order',
          'GET /stats/overview': 'Get system overview',
          'GET /recommend/dishes': 'Recommend dishes by sales',
          'GET /recommend/dishes/{dish_id}': 'Get sales rank of a dish',
        },
      },
    },
    mcpToolKeys: { order: new Set() },
    createInitialState: (lang) => createInitialOrderMockState(lang),
    mockRequest: (_appKey, method, path, params, bodyText, state, headers, lang) =>
      orderMockRequest(
        method,
        path,
        params,
        bodyText,
        state as OrderMockState,
        headers,
        lang,
      ),
  },
};

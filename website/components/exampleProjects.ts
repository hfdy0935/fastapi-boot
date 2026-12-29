import featureData from '../examples/feature/files.json';
import featureEndpointMap from '../examples/feature/endpoint_map.json';
import app1SpecJson from '../examples/feature/openapi/app1.json';
import app2SpecJson from '../examples/feature/openapi/app2.json';
import orderData from '../examples/order/files.json';
import orderEndpointMap from '../examples/order/endpoint_map.json';
import orderSpecJson from '../examples/order/openapi/order.json';
import subappData from '../examples/subapp/files.json';
import tortoiseData from '../examples/tortoise/files.json';
import type { Lang, Spec } from './debugPanel/types';
import {
  createInitialMockState,
  mockRequest as featureMockRequest,
  type MockResponse,
  type MockState,
} from './exampleMock';
import {
  createInitialOrderMockState,
  orderMockRequest,
  type OrderMockState,
} from './exampleMock/order';

export type ExampleProjectId = 'feature' | 'order' | 'subapp' | 'tortoise';

export type DebugApp = {
  key: string;
  label: string;
  spec: Spec;
};

export type TableColumn = {
  key: string;
  title: string;
  // 主键列：表头展示 PK 徽标
  primaryKey?: boolean;
};

export type TableConfig = {
  // 物理表名（Tortoise Meta.table）
  name: string;
  columns: TableColumn[];
  // 从当前 mock 状态实时读取行
  getRows: (state: unknown) => Record<string, unknown>[];
};

export type DebugEnLabels = {
  // 中文分组名 -> 英文分组名
  tags?: Record<string, string>;
  // "METHOD /path" -> 英文接口描述
  purposes?: Record<string, string>;
};

export type DebugConfig = {
  apps: DebugApp[];
  // 分组固定顺序（按文档教程章节）；未列出的 tag 按出现顺序排在后面
  tagOrder?: string[];
  // 按应用归属的数据库表（仅该 app 展示）
  tablesByApp?: Record<string, TableConfig[]>;
  // 英文页面的分组名与接口描述映射（按 app 区分）
  en?: Record<string, DebugEnLabels>;
  mcpToolKeys: Record<string, Set<string>>;
  createInitialState: (lang?: Lang) => unknown;
  mockRequest: (
    appKey: string,
    method: string,
    path: string,
    params: Record<string, string>,
    bodyText: string,
    state: unknown,
    headers?: Record<string, string>,
    lang?: Lang,
  ) => MockResponse;
};

export type EndpointLocation = {
  file: string;
  startLine: number;
  endLine: number;
};

export type ExampleProjectConfig = {
  id: ExampleProjectId;
  srcDir: string;
  files: { path: string; content: string }[];
  endpointMap: Record<string, Record<string, EndpointLocation>>;
  // 纯代码浏览项目（如子应用最小示例）可不提供调试面板配置
  debug?: DebugConfig;
};

export const EXAMPLE_PROJECTS: Record<ExampleProjectId, ExampleProjectConfig> = {
  feature: {
    id: 'feature',
    srcDir: 'tests',
    files: featureData.files as { path: string; content: string }[],
    endpointMap: featureEndpointMap as Record<
      string,
      Record<string, EndpointLocation>
    >,
    debug: {
      apps: [
        {
          key: 'app1',
          label: 'app1',
          spec: app1SpecJson as unknown as Spec,
        },
        {
          key: 'app2',
          label: 'app2',
          spec: app2SpecJson as unknown as Spec,
        },
      ],
      tagOrder: [
        '路由与视图',
        '依赖注入',
        '公共依赖',
        '中间件',
        '子应用',
        'MCP',
        'Tortoise',
      ],
      tablesByApp: {
        app1: [
          {
            name: 'user',
            columns: [
              { key: 'id', title: 'id', primaryKey: true },
              { key: 'name', title: 'name' },
              { key: 'age', title: 'age' },
            ],
            getRows: (state) =>
              (state as MockState).users.map((u) => ({ ...u })),
          },
        ],
      },
      en: {
        app1: {
          tags: {
            '路由与视图': 'Routing & Views',
            '依赖注入': 'Dependency Injection',
            '公共依赖': 'Common Dependencies',
            '中间件': 'Middleware',
            '子应用': 'Sub-app',
            MCP: 'MCP',
            Tortoise: 'Tortoise',
          },
          purposes: {
            'GET /cbv': 'CBV basic GET endpoint',
            'GET /cbv/multi': 'Multi-method route endpoint',
            'POST /cbv/multi': 'Multi-method route endpoint',
            'HEAD /cbv/head': 'HEAD endpoint (no response body)',
            'PATCH /cbv/patch': 'PATCH endpoint',
            'OPTIONS /cbv/options': 'OPTIONS endpoint',
            'TRACE /cbv/trace': 'TRACE endpoint',
            'POST /cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7':
              'Nested prefix endpoint',
            'GET /bare': 'Top-level FBV endpoint',
            'PUT /fbv': 'Chained FBV endpoint',
            'GET /mcp1/get': 'Chained controller GET endpoint',
            'GET /di/greet': 'Named and collection dependency injection example',
            'GET /items/{item_id}':
              'Validates the path param with use_dep and returns the item name',
            'GET /middleware/local': 'HTTP middleware endpoint',
            'GET /middleware/scoped/local': 'Prefix-scoped middleware endpoint',
            'GET /hello': 'app1 sub-app endpoint',
            'GET /mcp/greet': 'MCP greeting endpoint',
            'GET /mcp/echo/{text}': 'MCP echo endpoint',
            'GET /mcp-bare': 'MCP top-level FBV endpoint',
            'GET /mcp-fbv/get': 'MCP chained FBV endpoint',
            'GET /user/all': 'List all users',
            'DELETE /user/all': 'Clear all users',
            'GET /user/cnt': 'Count users',
            'GET /user': 'Find users by name',
            'POST /user': 'Create a user',
            'PUT /user': 'Update user age',
            'DELETE /user': 'Delete user by name',
          },
        },
        app2: {
          tags: {
            '子应用': 'Sub-app',
            MCP: 'MCP',
          },
          purposes: {
            'GET /hello': 'app2 sub-app endpoint',
            'GET /user/{user_id}': 'Get user info',
            'GET /mcp/user/{user_id}': 'MCP get user info',
          },
        },
      },
      mcpToolKeys: {
        app1: new Set([
          'GET /mcp/greet',
          'GET /mcp/echo/{text}',
          'GET /mcp-bare',
          'GET /mcp-fbv/get',
        ]),
        app2: new Set(['GET /mcp/user/{user_id}']),
      },
      createInitialState: () => createInitialMockState(),
      mockRequest: (appKey, method, path, params, bodyText, state, _headers, lang) =>
        featureMockRequest(
          appKey as 'app1' | 'app2',
          method,
          path,
          params,
          bodyText,
          state as MockState,
          lang,
        ),
    },
  },
  order: {
    id: 'order',
    srcDir: 'tests',
    files: orderData.files as { path: string; content: string }[],
    endpointMap: orderEndpointMap as Record<
      string,
      Record<string, EndpointLocation>
    >,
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
          },
          purposes: {
            'GET /users/all': 'List all users',
            'GET /users/{user_id}': 'Get user details',
            'POST /users': 'Create a user',
            'GET /menu/dishes': 'List all dishes',
            'POST /menu/dishes': 'Create a dish',
            'GET /menu/dishes/{dish_id}': 'Get dish details',
            'GET /orders/all': 'List all orders',
            'GET /orders/{order_id}': 'Get order details',
            'POST /orders': 'Create an order',
            'POST /orders/{order_id}/cancel': 'Cancel order',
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
  },
  subapp: {
    id: 'subapp',
    srcDir: 'tests/src/subapp_demo',
    files: subappData.files as { path: string; content: string }[],
    endpointMap: {},
  },
  tortoise: {
    id: 'tortoise',
    srcDir: 'tests/src/tortoise_demo',
    files: tortoiseData.files as { path: string; content: string }[],
    endpointMap: {},
  },
};

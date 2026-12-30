import featureData from '../../examples/api-showcase/files.json';
import featureEndpointMap from '../../examples/api-showcase/endpoint_map.json';
import featureGraph from '../../examples/api-showcase/graph.json';
import featureGraphMap from '../../examples/api-showcase/graph_map.json';
import app1SpecJson from '../../examples/api-showcase/openapi/app1.json';
import app2SpecJson from '../../examples/api-showcase/openapi/app2.json';
import type { Spec } from '../../components/debugPanel/types';
import type { DependencyGraph, GraphMap } from '../../components/dependencyGraph/types';
import {
  createInitialMockState,
  mockRequest as featureMockRequest,
  type MockState,
} from '../exampleMock/apiShowcase';
import type { EndpointLocation, ExampleProjectConfig } from './types';

export const apiShowcaseProject: ExampleProjectConfig = {
  id: 'api-showcase',
  srcDir: 'example_projects/api_showcase',
  files: featureData.files as { path: string; content: string }[],
  endpointMap: featureEndpointMap as Record<
    string,
    Record<string, EndpointLocation>
  >,
  graph: featureGraph as DependencyGraph,
  graphMap: featureGraphMap as GraphMap,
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
};

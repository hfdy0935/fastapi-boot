import featureData from '../../examples/api-showcase/files.json';
import featureEndpointMap from '../../examples/api-showcase/endpoint_map.json';
import featureGraph from '../../examples/api-showcase/graph.json';
import featureGraphMap from '../../examples/api-showcase/graph_map.json';
import app1SpecJson from '../../examples/api-showcase/openapi/app1.json';
import app2SpecJson from '../../examples/api-showcase/openapi/app2.json';
import featureMcpTools from '../../examples/api-showcase/mcp_tools.json';
import type { Spec } from '../../components/debugPanel/types';
import type { DependencyGraph, GraphMap } from '../../components/dependencyGraph/types';
import {
  callMcpTool as featureCallMcpTool,
  createInitialMockState,
  mockRequest as featureMockRequest,
  type MockState,
} from '../exampleMock/apiShowcase';
import type {
  EndpointLocation,
  ExampleProjectConfig,
  McpToolInfo,
} from './types';
import { apiShowcaseSnippets } from './sources';

// MCP list_tools 的工具名 -> 触发它的 HTTP 接口键
const MCP_HTTP_KEYS: Record<string, string> = {
  cbv_endpoint: 'GET /mcp/endpoint',
  endpoint_request_dep: 'GET /mcp/endpoint/request-dep',
  route_mode_mcp_route_get: 'GET /mcp/route',
  route_request_dep_mcp_route_request_dep_get: 'GET /mcp/route/request-dep',
  tool_name: 'GET /mcp-bare',
  fbv_endpoint: 'GET /mcp-fbv/endpoint',
  new_tool_name_for_toute_mcp_tool_type: 'GET /mcp-bare-route',
  fbv_route_mcp_fbv_route_get: 'GET /mcp-fbv/route',
  get_user: 'GET /mcp/native/user/{user_id}',
};

const apiShowcaseMcpTools = Object.values(
  featureMcpTools as Record<string, McpToolInfo>,
).map((tool) => {
  const httpKey = MCP_HTTP_KEYS[tool.name];
  return {
    ...tool,
    httpKey,
    location: httpKey
      ? (
          featureEndpointMap as Record<string, Record<string, EndpointLocation>>
        ).app1?.[httpKey]
      : undefined,
  };
});


export const apiShowcaseProject: ExampleProjectConfig = {
  id: 'api-showcase',
  srcDir: 'example_projects/api_showcase',
  files: featureData.files as { path: string }[],
  snippets: apiShowcaseSnippets,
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
          'GET /fbv': 'Chained FBV endpoint',
          'GET /di/greet': 'Named and collection dependency injection example',
          'GET /items/{item_id}':
            'Validates the path param with use_dep and returns the item name',
          'DELETE /items/{item_id}': 'Deletes the item by path param',
          'PUT /items': 'Updates the item name (request body, bypasses outer use_dep)',
          'GET /items/composed/{item_id}':
            'use_dep functions depending on each other',
          'GET /middleware/local': 'HTTP middleware endpoint',
          'GET /middleware/scoped/local': 'Prefix-scoped middleware endpoint',
          'GET /middleware/no-mw/item/{item_id}':
            'Parameterized route without HTTP middleware',
          'GET /hello': 'app1 sub-app endpoint',
          'GET /mcp/endpoint': 'endpoint-mode MCP tool (CBV)',
          'GET /mcp/route': 'route-mode MCP tool (CBV)',
          'GET /mcp-bare': 'endpoint-mode top-level FBV MCP tool',
          'GET /mcp-fbv/endpoint': 'endpoint-mode chained FBV MCP tool',
          'GET /mcp-bare-route': 'route-mode top-level FBV MCP tool',
          'GET /mcp-fbv/route': 'route-mode chained FBV MCP tool',
          'GET /mcp/native/user/{user_id}': 'native @mcp.tool MCP tool',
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
        },
        purposes: {
          'GET /hello': 'app2 sub-app endpoint',
        },
      },
    },
    mcpToolKeys: {
      app1: new Set([
        'GET /mcp/endpoint',
        'GET /mcp/endpoint/request-dep',
        'GET /mcp/route',
        'GET /mcp/route/request-dep',
        'GET /mcp-bare',
        'GET /mcp-fbv/endpoint',
        'GET /mcp-bare-route',
        'GET /mcp-fbv/route',
        'GET /mcp/native/user/{user_id}',
      ]),
      app2: new Set(),
    },
    mcpToolsByApp: { app1: apiShowcaseMcpTools, app2: [] },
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
    callMcpTool: (appKey, toolName, args, state) =>
      featureCallMcpTool(
        appKey as 'app1' | 'app2',
        toolName,
        args,
        state as MockState,
      ),
  },
};

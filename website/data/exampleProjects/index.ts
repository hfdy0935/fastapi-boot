import { apiShowcaseProject } from './apiShowcase';
import { orderSystemProject } from './orderSystem';
import { subappProject, tortoiseProject } from './simpleProjects';
import type { ExampleProjectConfig, ExampleProjectId } from './types';

export type {
  DebugApp,
  DebugConfig,
  DebugEnLabels,
  EndpointLocation,
  ExampleProjectConfig,
  ExampleProjectId,
  McpToolConfig,
  McpToolInfo,
  TableColumn,
  TableConfig,
} from './types';

export const EXAMPLE_PROJECTS: Record<ExampleProjectId, ExampleProjectConfig> = {
  'api-showcase': apiShowcaseProject,
  'order-system': orderSystemProject,
  subapp: subappProject,
  tortoise: tortoiseProject,
};

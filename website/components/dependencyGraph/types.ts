export type BeanRole = 'app' | 'controller' | 'service' | 'repository' | 'bean';

export type GraphNode = {
  id: string;
  // 节点主标题：类名，或 @Bean 返回类型
  name: string;
  role: BeanRole;
  file: string;
  // 节点定义所在行号，点击图标时用于高亮
  line?: number;
  module: string;
  // 附加信息：命名 Bean 的名字、Controller 前缀或 @Bean 标记
  detail?: string;
  typeKey: string;
  beanName?: string;
};

export type GraphEdge = {
  id: string;
  source: string;
  target: string;
};

export type DependencyGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

export type GraphSourceFile = { path: string; content: string };
export type DepRef = { typeKey: string; name?: string };
export type ParsedDecorator = { name: string; args: string };
export type RawBean = GraphNode & { deps: DepRef[] };

export type GraphNodeAnchor = {
  file: string;
  line: number;
  // App 节点可选显示描述（如 root、app1）
  label?: string;
  // App 节点挂载的子 App 节点 ID
  mounts?: string[];
};

// 依赖图节点的源码锚点，与 endpoint_map.json 类似提前维护
export type GraphMap = {
  nodes: Record<string, GraphNodeAnchor>;
};

export const GRAPH_CANVAS = { width: 1760, height: 760 };
export const GRAPH_NODE = { width: 208, height: 52 };
export const ROLE_ORDER: BeanRole[] = ['app', 'controller', 'service', 'repository', 'bean'];

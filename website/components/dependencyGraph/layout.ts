import {
  GRAPH_CANVAS,
  GRAPH_NODE,
  ROLE_ORDER,
  type DependencyGraph,
  type GraphNode,
} from './types';

export function layoutGraph(
  graph: DependencyGraph,
): Record<string, { x: number; y: number }> {
  const positions: Record<string, { x: number; y: number }> = {};
  const columns: GraphNode[][] = [];

  const appNodes = graph.nodes.filter((node) => node.role === 'app');
  if (appNodes.length > 0) {
    const appIds = new Set(appNodes.map((node) => node.id));
    const parents = new Map<string, string[]>();
    for (const edge of graph.edges) {
      if (!appIds.has(edge.source) || !appIds.has(edge.target)) continue;
      const list = parents.get(edge.target);
      if (list) list.push(edge.source);
      else parents.set(edge.target, [edge.source]);
    }
    const depthCache = new Map<string, number>();
    const depthOf = (id: string): number => {
      const cached = depthCache.get(id);
      if (cached !== undefined) return cached;
      const list = parents.get(id) ?? [];
      const depth = list.length === 0 ? 0 : 1 + Math.max(...list.map(depthOf));
      depthCache.set(id, depth);
      return depth;
    };
    const byDepth = new Map<number, GraphNode[]>();
    for (const node of appNodes) {
      const depth = depthOf(node.id);
      const list = byDepth.get(depth);
      if (list) list.push(node);
      else byDepth.set(depth, [node]);
    }
    for (const depth of [...byDepth.keys()].sort((a, b) => a - b)) {
      columns.push(byDepth.get(depth)!);
    }
  }

  for (const role of ROLE_ORDER) {
    if (role === 'app') continue;
    const nodes = graph.nodes.filter((node) => node.role === role);
    if (nodes.length > 0) columns.push(nodes);
  }

  const paddingX = 36;
  const usableWidth = GRAPH_CANVAS.width - paddingX * 2 - GRAPH_NODE.width;
  columns.forEach((nodes, columnIndex) => {
    const x =
      columns.length === 1
        ? (GRAPH_CANVAS.width - GRAPH_NODE.width) / 2
        : paddingX + columnIndex * (usableWidth / (columns.length - 1));
    const count = nodes.length;
    const available = GRAPH_CANVAS.height - 80;
    const gap =
      count > 1
        ? Math.min(16, Math.max(8, (available - count * GRAPH_NODE.height) / (count - 1)))
        : 0;
    const totalHeight = count * GRAPH_NODE.height + Math.max(0, count - 1) * gap;
    const startY = Math.max(24, (GRAPH_CANVAS.height - totalHeight) / 2);
    nodes.forEach((node, index) => {
      positions[node.id] = {
        x,
        y: startY + index * (GRAPH_NODE.height + gap),
      };
    });
  });

  return positions;
}

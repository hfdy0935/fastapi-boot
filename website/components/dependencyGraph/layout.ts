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
  // 列间距有一个上限（140）和一个下限（让节点间留白），
  // 列多时自动收缩间距，保证最后一列不超出画布右边界；
  // 列少时保持紧凑，整个布局在画布内水平居中。
  const MIN_COLUMN_GAP = 24;
  const MAX_COLUMN_GAP = 140;
  const availableGapWidth =
    GRAPH_CANVAS.width - paddingX * 2 - columns.length * GRAPH_NODE.width;
  const columnGap =
    columns.length > 1
      ? Math.min(
          MAX_COLUMN_GAP,
          Math.max(
            MIN_COLUMN_GAP,
            availableGapWidth / (columns.length - 1),
          ),
        )
      : 0;
  const totalWidth =
    columns.length > 1
      ? columns.length * GRAPH_NODE.width + (columns.length - 1) * columnGap
      : GRAPH_NODE.width;
  const startX = Math.max(paddingX, (GRAPH_CANVAS.width - totalWidth) / 2);
  columns.forEach((nodes, columnIndex) => {
    const x = startX + columnIndex * (GRAPH_NODE.width + columnGap);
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

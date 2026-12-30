import { GRAPH_NODE, type GraphEdge } from './types';

export type Position = { x: number; y: number };

export type EdgeGeometry = {
  edge: GraphEdge;
  path: string;
  arrow: string;
  color: string;
};

// 连线锚点按两节点相对位置选择左右/上下边，控制点随距离变化，
// 因此拖动节点时只有位置与弯曲度变化，起点/终点仍绑定到同一对节点实例。
export function buildEdgeGeometry(
  edge: GraphEdge,
  source: Position,
  target: Position,
  color: string,
): EdgeGeometry {
  const w = GRAPH_NODE.width;
  const h = GRAPH_NODE.height;
  const sCx = source.x + w / 2;
  const sCy = source.y + h / 2;
  const tCx = target.x + w / 2;
  const tCy = target.y + h / 2;
  const dx = tCx - sCx;
  const dy = tCy - sCy;

  let x1: number;
  let y1: number;
  let x2: number;
  let y2: number;
  let cx1: number;
  let cy1: number;
  let cx2: number;
  let cy2: number;

  if (Math.abs(dx) >= Math.abs(dy) * 0.6) {
    const dir = dx >= 0 ? 1 : -1;
    x1 = dir > 0 ? source.x + w : source.x;
    y1 = sCy;
    x2 = dir > 0 ? target.x : target.x + w;
    y2 = tCy;
    const curve = Math.max(36, Math.min(180, Math.abs(dx) * 0.45 + Math.abs(dy) * 0.12));
    cx1 = x1 + dir * curve;
    cy1 = y1;
    cx2 = x2 - dir * curve;
    cy2 = y2;
  } else {
    const dir = dy >= 0 ? 1 : -1;
    x1 = sCx;
    y1 = dir > 0 ? source.y + h : source.y;
    x2 = tCx;
    y2 = dir > 0 ? target.y : target.y + h;
    const curve = Math.max(30, Math.min(140, Math.abs(dy) * 0.45 + Math.abs(dx) * 0.12));
    cx1 = x1;
    cy1 = y1 + dir * curve;
    cx2 = x2;
    cy2 = y2 - dir * curve;
  }

  const path = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
  const angle = Math.atan2(y2 - cy2, x2 - cx2);
  const size = 11;
  const p2x = x2 - size * Math.cos(angle - 0.42);
  const p2y = y2 - size * Math.sin(angle - 0.42);
  const p3x = x2 - size * Math.cos(angle + 0.42);
  const p3y = y2 - size * Math.sin(angle + 0.42);
  const arrow = `${x2},${y2} ${p2x},${p2y} ${p3x},${p3y}`;

  return { edge, path, arrow, color };
}

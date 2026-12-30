import { useRef, type Dispatch, type PointerEvent, type RefObject, type SetStateAction } from 'react';
import type { EdgeGeometry, Position } from './geometry';
import { GraphNodeCard } from './GraphNodeCard';
import { GRAPH_CANVAS, GRAPH_NODE, type DependencyGraph } from './types';
import type { ViewState } from './useGraphViewport';

type ViewportHandlers = {
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (e: PointerEvent<HTMLDivElement>) => void;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function GraphCanvas({
  graph,
  positions,
  setPositions,
  edgeGeometries,
  activeId,
  setActiveId,
  draggingId,
  setDraggingId,
  neighborIds,
  view,
  panning,
  viewportRef,
  canvasRef,
  viewportHandlers,
  viewCodeLabel,
  onOpenFile,
}: {
  graph: DependencyGraph;
  positions: Record<string, Position>;
  setPositions: Dispatch<SetStateAction<Record<string, Position>>>;
  edgeGeometries: EdgeGeometry[];
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  draggingId: string | null;
  setDraggingId: (id: string | null) => void;
  neighborIds: Set<string>;
  view: ViewState;
  panning: boolean;
  viewportRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLDivElement | null>;
  viewportHandlers: ViewportHandlers;
  viewCodeLabel: string;
  onOpenFile?: (file: string, line?: number) => void;
}) {
  const dragRef = useRef<{
    id: string;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    scale: number;
  } | null>(null);

  const onNodePointerDown = (e: PointerEvent<HTMLDivElement>, id: string) => {
    const pos = positions[id];
    const canvas = canvasRef.current;
    if (!pos || !canvas) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    const scale = view.scale;
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: (e.clientX - rect.left) / scale - pos.x,
      offsetY: (e.clientY - rect.top) / scale - pos.y,
      scale,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingId(id);
    setActiveId(id);
  };

  const onNodePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clamp(
      (e.clientX - rect.left) / drag.scale - drag.offsetX,
      6,
      GRAPH_CANVAS.width - GRAPH_NODE.width - 6,
    );
    const y = clamp(
      (e.clientY - rect.top) / drag.scale - drag.offsetY,
      6,
      GRAPH_CANVAS.height - GRAPH_NODE.height - 6,
    );
    setPositions((prev) => ({ ...prev, [drag.id]: { x, y } }));
  };

  const endNodeDrag = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDraggingId(null);
  };

  return (
    <div className="eb-graph-body">
      <div
        className={`eb-graph-viewport${panning ? ' is-panning' : ''}`}
        ref={viewportRef}
        {...viewportHandlers}
      >
        <div
          className="eb-graph-canvas"
          ref={canvasRef}
          style={{
            width: GRAPH_CANVAS.width,
            height: GRAPH_CANVAS.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <svg
            className="eb-graph-edges"
            width={GRAPH_CANVAS.width}
            height={GRAPH_CANVAS.height}
            aria-hidden="true"
          >
            {edgeGeometries.map(({ edge, path, arrow, color }) => {
              const active =
                activeId !== null &&
                (edge.source === activeId || edge.target === activeId);
              const dimmed = activeId !== null && !active;
              return (
                <g
                  key={edge.id}
                  className={`eb-graph-edge${active ? ' is-active' : ''}${
                    dimmed ? ' is-dimmed' : ''
                  }`}
                >
                  <path d={path} style={{ stroke: color }} />
                  <polygon
                    className="eb-graph-arrow"
                    points={arrow}
                    style={{ fill: color }}
                  />
                </g>
              );
            })}
          </svg>
          {graph.nodes.map((node) => {
            const pos = positions[node.id];
            if (!pos) return null;
            return (
              <GraphNodeCard
                key={node.id}
                node={node}
                position={pos}
                active={activeId === node.id}
                dimmed={
                  activeId !== null &&
                  activeId !== node.id &&
                  !neighborIds.has(node.id)
                }
                dragging={draggingId === node.id}
                viewCodeLabel={viewCodeLabel}
                onPointerDown={(e) => onNodePointerDown(e, node.id)}
                onPointerMove={onNodePointerMove}
                onPointerUp={endNodeDrag}
                onPointerCancel={endNodeDrag}
                onPointerEnter={() => setActiveId(node.id)}
                onPointerLeave={() => {
                  if (draggingId !== node.id) setActiveId(null);
                }}
                onOpenFile={
                  node.file && onOpenFile
                    ? () => onOpenFile(node.file, node.line)
                    : undefined
                }
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

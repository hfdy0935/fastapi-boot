import type { PointerEvent } from 'react';
import { HoverHint } from '../common/HoverHint';
import type { Position } from './geometry';
import { GRAPH_NODE, type GraphNode } from './types';

export function GraphNodeCard({
  node,
  position,
  active,
  dimmed,
  dragging,
  viewCodeLabel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerEnter,
  onPointerLeave,
  onOpenFile,
}: {
  node: GraphNode;
  position: Position;
  active: boolean;
  dimmed: boolean;
  dragging: boolean;
  viewCodeLabel: string;
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onOpenFile?: () => void;
}) {
  return (
    <div
      className={`eb-graph-node role-${node.role}${active ? ' is-active' : ''}${
        dimmed ? ' is-dimmed' : ''
      }${dragging ? ' is-dragging' : ''}`}
      style={{
        width: GRAPH_NODE.width,
        height: GRAPH_NODE.height,
        transform: `translate(${position.x}px, ${position.y}px)`,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <span className="eb-graph-node-main">
        <span className="eb-graph-node-name">{node.name}</span>
        {node.role !== 'bean' && node.detail && (
          <span className="eb-graph-node-meta">{node.detail}</span>
        )}
      </span>
      {onOpenFile && (
        <HoverHint content={viewCodeLabel} className="eb-tip-trigger">
          <button
            type="button"
            className="eb-graph-node-code"
            aria-label={viewCodeLabel}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenFile();
            }}
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5M9 3.5l-2 9"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </HoverHint>
      )}
    </div>
  );
}

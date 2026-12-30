import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { buildEdgeGeometry, type EdgeGeometry, type Position } from './geometry';
import { GraphCanvas } from './GraphCanvas';
import { GraphHeader } from './GraphHeader';
import { labels, type GraphLang } from './labels';
import { layoutGraph } from './layout';
import { buildGraphSvg, downloadPng, downloadSvg, type GraphTheme } from './export';
import { useGraphViewport } from './useGraphViewport';
import type { BeanRole, DependencyGraph, GraphNode } from './types';

export function DependencyGraphModal({
  lang = 'zh',
  graph,
  onClose,
  onOpenFile,
}: {
  lang?: GraphLang;
  graph: DependencyGraph;
  onClose: () => void;
  onOpenFile?: (file: string, line?: number) => void;
}) {
  const t = labels[lang];
  const initialPositions = useMemo(() => layoutGraph(graph), [graph]);
  const [positions, setPositions] = useState<Record<string, Position>>(initialPositions);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const hasNodes = graph.nodes.length > 0;
  const { view, panning, viewportRef, centerView, resetView, viewportHandlers } =
    useGraphViewport(hasNodes);

  useEffect(() => {
    setPositions(initialPositions);
    setActiveId(null);
    setDraggingId(null);
    centerView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPositions]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const nodeById = useMemo(() => {
    const map = new Map<string, GraphNode>();
    for (const node of graph.nodes) map.set(node.id, node);
    return map;
  }, [graph.nodes]);

  const roleCounts = useMemo(() => {
    const counts: Record<BeanRole, number> = {
      app: 0,
      controller: 0,
      service: 0,
      repository: 0,
      bean: 0,
    };
    for (const node of graph.nodes) counts[node.role]++;
    return counts;
  }, [graph.nodes]);

  const neighborIds = useMemo(() => {
    const ids = new Set<string>();
    if (!activeId) return ids;
    for (const edge of graph.edges) {
      if (edge.source === activeId) ids.add(edge.target);
      else if (edge.target === activeId) ids.add(edge.source);
    }
    return ids;
  }, [activeId, graph.edges]);

  const edgeGeometries = useMemo(() => {
    const list: EdgeGeometry[] = [];
    for (const edge of graph.edges) {
      const source = positions[edge.source];
      const target = positions[edge.target];
      if (!source || !target) continue;
      const role = nodeById.get(edge.source)?.role ?? 'bean';
      list.push(buildEdgeGeometry(edge, source, target, `var(--eb-graph-${role})`));
    }
    return list;
  }, [graph.edges, nodeById, positions]);

  const resetPositions = () => {
    setPositions(initialPositions);
    setActiveId(null);
    setDraggingId(null);
    resetView();
  };

  const readTheme = (): GraphTheme => {
    const el = modalRef.current ?? document.documentElement;
    const styles = getComputedStyle(el);
    const css = (name: string) => styles.getPropertyValue(name).trim();
    return {
      canvas: css('--eb-graph-canvas') || '#fbfbfd',
      nodeBg: css('--eb-graph-elev') || '#f7f8fa',
      border: css('--eb-graph-border') || '#e2e5ea',
      text: css('--eb-graph-text') || '#1f2329',
      muted: css('--eb-graph-muted') || '#6b7280',
      grid: css('--eb-graph-grid') || 'rgba(31, 35, 41, 0.09)',
      roles: {
        app: {
          color: css('--eb-graph-app') || '#0f766e',
          soft: css('--eb-graph-app-soft') || 'rgba(15, 118, 110, 0.14)',
        },
        controller: {
          color: css('--eb-graph-controller') || '#b08a1e',
          soft: css('--eb-graph-controller-soft') || 'rgba(176, 138, 30, 0.14)',
        },
        service: {
          color: css('--eb-graph-service') || '#0e639c',
          soft: css('--eb-graph-service-soft') || 'rgba(14, 99, 156, 0.13)',
        },
        repository: {
          color: css('--eb-graph-repository') || '#1a7f37',
          soft: css('--eb-graph-repository-soft') || 'rgba(26, 127, 55, 0.13)',
        },
        bean: {
          color: css('--eb-graph-bean') || '#8250df',
          soft: css('--eb-graph-bean-soft') || 'rgba(130, 80, 223, 0.13)',
        },
      },
    };
  };

  const buildSvg = () =>
    buildGraphSvg(graph, positions, edgeGeometries, nodeById, readTheme());
  const handleExportSvg = () => downloadSvg(buildSvg(), 'dependency-graph.svg');
  const handleExportPng = async () => {
    await downloadPng(buildSvg(), 'dependency-graph.png');
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="eb-graph-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="eb-graph-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t.title}
        ref={modalRef}
      >
        <GraphHeader
          labels={t}
          roleCounts={roleCounts}
          onReset={resetPositions}
          onExportSvg={handleExportSvg}
          onExportPng={handleExportPng}
          onClose={onClose}
        />
        {graph.nodes.length === 0 ? (
          <div className="eb-graph-empty">{t.empty}</div>
        ) : (
          <GraphCanvas
            graph={graph}
            positions={positions}
            setPositions={setPositions}
            edgeGeometries={edgeGeometries}
            activeId={activeId}
            setActiveId={setActiveId}
            draggingId={draggingId}
            setDraggingId={setDraggingId}
            neighborIds={neighborIds}
            view={view}
            panning={panning}
            viewportRef={viewportRef}
            canvasRef={canvasRef}
            viewportHandlers={viewportHandlers}
            viewCodeLabel={t.viewCode}
            onOpenFile={onOpenFile}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}

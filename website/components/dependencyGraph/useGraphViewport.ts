import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { GRAPH_CANVAS } from './types';

export type ViewState = { scale: number; x: number; y: number };

const MIN_SCALE = 0.5;
const MAX_SCALE = 2.5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function useGraphViewport(enabled: boolean) {
  const [view, setView] = useState<ViewState>({ scale: 1, x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    distance: number;
    scale: number;
    originX: number;
    originY: number;
    localMidX: number;
    localMidY: number;
  } | null>(null);

  // Command/Ctrl + 滚轮缩放（以指针位置为中心）；普通滚轮平移
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.metaKey || e.ctrlKey) {
        const rect = vp.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        setView((prev) => {
          const factor = Math.exp(-e.deltaY * 0.0015);
          const scale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
          const ratio = scale / prev.scale;
          return {
            scale,
            x: px - (px - prev.x) * ratio,
            y: py - (py - prev.y) * ratio,
          };
        });
        return;
      }
      setView((prev) => ({
        ...prev,
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY,
      }));
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [enabled]);

  const centerView = () => {
    const vp = viewportRef.current;
    if (!vp) {
      setView({ scale: 1, x: 0, y: 0 });
      return;
    }
    const scale = clamp(
      Math.min(
        1,
        (vp.clientWidth - 8) / GRAPH_CANVAS.width,
        (vp.clientHeight - 8) / GRAPH_CANVAS.height,
      ),
      MIN_SCALE,
      1,
    );
    setView({
      scale,
      x: Math.max(0, (vp.clientWidth - GRAPH_CANVAS.width * scale) / 2),
      y: Math.max(0, (vp.clientHeight - GRAPH_CANVAS.height * scale) / 2),
    });
  };

  const resetView = () => {
    pointersRef.current.clear();
    pinchRef.current = null;
    panRef.current = null;
    setPanning(false);
    centerView();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('.eb-graph-node')) return;
    const vp = viewportRef.current;
    if (!vp) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()];
      const rect = vp.getBoundingClientRect();
      pinchRef.current = {
        distance: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        scale: view.scale,
        originX: view.x,
        originY: view.y,
        localMidX: (pts[0].x + pts[1].x) / 2 - rect.left,
        localMidY: (pts[0].y + pts[1].y) / 2 - rect.top,
      };
      panRef.current = null;
      setPanning(true);
      return;
    }
    if (pointersRef.current.size === 1) {
      panRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: view.x,
        originY: view.y,
      };
      setPanning(true);
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const vp = viewportRef.current;
    if (!vp) return;
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = [...pointersRef.current.values()];
      const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const rect = vp.getBoundingClientRect();
      const localMidX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const localMidY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const pinch = pinchRef.current;
      const scale = clamp(
        (pinch.scale * distance) / Math.max(1, pinch.distance),
        MIN_SCALE,
        MAX_SCALE,
      );
      const ratio = scale / pinch.scale;
      setView({
        scale,
        x: localMidX - (pinch.localMidX - pinch.originX) * ratio,
        y: localMidY - (pinch.localMidY - pinch.originY) * ratio,
      });
      return;
    }
    const pan = panRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      setView((prev) => ({
        ...prev,
        x: pan.originX + (e.clientX - pan.startX),
        y: pan.originY + (e.clientY - pan.startY),
      }));
    }
  };

  const endPointer = (e: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (panRef.current?.pointerId === e.pointerId) panRef.current = null;
    if (pointersRef.current.size === 0) setPanning(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return {
    view,
    panning,
    viewportRef,
    centerView,
    resetView,
    viewportHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endPointer,
      onPointerCancel: endPointer,
    },
  };
}

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

type JsonHoverCardProps = {
  // 触发元素的 aria 标签
  content: string;
  // 触发元素内容
  children: ReactNode;
  // 气泡内展示的内容（通常为格式化后的 JSON 文本）
  panel: ReactNode;
  className?: string;
  // 额外挂到气泡上的类名
  panelClassName?: string;
};

type CardPos = {
  left: number;
  top: number;
  placement: 'top' | 'bottom';
  // 气泡与触发元素的水平对齐方向：向左展开时右边缘贴触发元素，避免盖住右侧输入框
  align: 'left' | 'right';
};

const SHOW_DELAY = 120;
const HIDE_DELAY = 180;
const GAP = 8;
const VIEWPORT_MARGIN = 8;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

// 可交互的悬浮卡片：鼠标可以从触发元素移入气泡内（滚动查看、选中复制），
// 离开触发元素后留出时间移动，移入气泡保持打开，离开气泡后关闭。
// 气泡 portal 到 body，避免被折叠卡片/滚动容器裁剪。
export function JsonHoverCard({
  content,
  children,
  panel,
  className,
  panelClassName,
}: JsonHoverCardProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const showTimer = useRef<number | null>(null);
  const hideTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<CardPos | null>(null);
  // 点击固定的状态：固定后不响应鼠标移出
  const [pinned, setPinned] = useState(false);

  const clearTimers = () => {
    if (showTimer.current) {
      window.clearTimeout(showTimer.current);
      showTimer.current = null;
    }
    if (hideTimer.current) {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const scheduleShow = () => {
    clearTimers();
    showTimer.current = window.setTimeout(() => setOpen(true), SHOW_DELAY);
  };

  const scheduleHide = () => {
    if (pinned) return;
    clearTimers();
    hideTimer.current = window.setTimeout(() => setOpen(false), HIDE_DELAY);
  };

  // 打开后测量气泡尺寸，计算上下翻转与水平避让
  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    const panel = panelRef.current;
    if (!el || !panel) return;
    const rect = el.getBoundingClientRect();
    const panelW = panel.offsetWidth;
    const panelH = panel.offsetHeight;
    const placement: 'top' | 'bottom' =
      rect.top - GAP - panelH < VIEWPORT_MARGIN ? 'bottom' : 'top';
    // 一律向左展开：气泡右边缘对齐触发元素右边缘，不遮挡右侧的输入框；
    // 若左侧超出视口，则夹紧到视口左边缘（仍不会盖住右侧输入框）
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - panelW - VIEWPORT_MARGIN);
    const align: 'left' | 'right' = 'right';
    const left = clamp(rect.right - panelW, VIEWPORT_MARGIN, maxLeft);
    const top = placement === 'top' ? rect.top - GAP - panelH : rect.bottom + GAP;
    setPos({ left, top, placement, align });
  }, [open, panel]);

  // 关闭后清空位置，下次打开重新测量
  useEffect(() => {
    if (!open) setPos(null);
  }, [open]);

  // Esc 关闭并取消固定
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPinned(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const togglePinned = () => {
    clearTimers();
    setPinned((p) => {
      const next = !p;
      if (next) setOpen(true);
      return next;
    });
  };

  // 鼠标从触发元素移向气泡时，先经过两者之间的空隙；气泡自身用 ::after
  // 覆盖这段空隙，所以进入气泡前不会触发关闭。若浏览器把空隙判定为中转，
  // 这里再按 relatedTarget 兜底：目标仍在气泡内就保持打开。
  const onTriggerLeave = (e: MouseEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && panelRef.current?.contains(next)) {
      clearTimers();
      return;
    }
    scheduleHide();
  };

  const onPanelLeave = (e: MouseEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && ref.current?.contains(next)) {
      clearTimers();
      return;
    }
    scheduleHide();
  };

  const onPanelEnter = () => clearTimers();

  return (
    <>
      <span
        ref={ref}
        className={className}
        aria-label={content}
        onMouseEnter={scheduleShow}
        onMouseLeave={onTriggerLeave}
        onFocus={() => {
          clearTimers();
          setOpen(true);
        }}
        onBlur={scheduleHide}
        onClick={togglePinned}
      >
        {children}
      </span>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            className={`eb-json-card${panelClassName ? ` ${panelClassName}` : ''} eb-json-card-${pos?.placement ?? 'top'} eb-json-card-align-${pos?.align ?? 'right'}${pos ? ' is-open' : ''}${pinned ? ' is-pinned' : ''}`}
            style={
              pos
                ? ({ left: pos.left, top: pos.top } as CSSProperties)
                : { left: 0, top: 0, visibility: 'hidden' }
            }
            role="tooltip"
            onMouseEnter={onPanelEnter}
            onMouseLeave={onPanelLeave}
          >
            {panel}
          </div>,
          document.body,
        )}
    </>
  );
}

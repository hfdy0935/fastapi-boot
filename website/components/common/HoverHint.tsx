import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

type HoverHintProps = {
  content: string;
  children: ReactNode;
  className?: string;
  // 仅在文本被省略号截断（实际溢出）时才显示提示
  onlyWhenOverflow?: boolean;
};

type HintPos = {
  left: number;
  top: number;
  arrowLeft: number;
  placement: 'top' | 'bottom';
};

// Ant Design Tooltip 风格：延迟出现、深色气泡 + 箭头、缩放淡入、视口避让
const SHOW_DELAY = 100;
const HIDE_DELAY = 100;
const GAP = 8;
const VIEWPORT_MARGIN = 8;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

// 挂在 body 下的固定定位提示，避免被折叠卡片/滚动容器裁剪
export function HoverHint({
  content,
  children,
  className,
  onlyWhenOverflow = false,
}: HoverHintProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const showTimer = useRef<number | null>(null);
  const hideTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<HintPos | null>(null);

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

  const canShow = () => {
    const el = ref.current;
    if (!el) return false;
    if (onlyWhenOverflow) {
      const target = el.firstElementChild as HTMLElement | null;
      if (!target || target.scrollWidth <= target.clientWidth) return false;
    }
    return true;
  };

  const scheduleShow = () => {
    if (!canShow()) return;
    clearTimers();
    showTimer.current = window.setTimeout(() => setOpen(true), SHOW_DELAY);
  };

  const scheduleHide = () => {
    clearTimers();
    hideTimer.current = window.setTimeout(() => setOpen(false), HIDE_DELAY);
  };

  // 打开后测量气泡尺寸，计算上下翻转、水平避让与箭头位置
  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    const tip = tipRef.current;
    if (!el || !tip) return;
    const rect = el.getBoundingClientRect();
    const tipW = tip.offsetWidth;
    const tipH = tip.offsetHeight;
    const placement: 'top' | 'bottom' =
      rect.top - GAP - tipH < VIEWPORT_MARGIN ? 'bottom' : 'top';
    const targetCenter = rect.left + rect.width / 2;
    const half = tipW / 2;
    const centerX = clamp(
      targetCenter,
      half + VIEWPORT_MARGIN,
      window.innerWidth - half - VIEWPORT_MARGIN,
    );
    const left = centerX - half;
    const top = placement === 'top' ? rect.top - GAP - tipH : rect.bottom + GAP;
    const arrowLeft = clamp(targetCenter - left, 12, Math.max(tipW - 12, 12));
    setPos({ left, top, arrowLeft, placement });
  }, [open, content]);

  // 关闭后清空位置，下次打开重新测量
  useEffect(() => {
    if (!open) setPos(null);
  }, [open]);

  return (
    <>
      <span
        ref={ref}
        className={className}
        onMouseEnter={scheduleShow}
        onMouseLeave={scheduleHide}
        onFocus={() => {
          if (canShow()) {
            clearTimers();
            setOpen(true);
          }
        }}
        onBlur={scheduleHide}
      >
        {children}
      </span>
      {open &&
        createPortal(
          <div
            ref={tipRef}
            className={`eb-hint eb-hint-${pos?.placement ?? 'top'}${pos ? ' is-open' : ''
              }`}
            style={
              pos
                ? ({ left: pos.left, top: pos.top } as CSSProperties)
                : { left: 0, top: 0, visibility: 'hidden' }
            }
            role="tooltip"
          >
            {content}
            <span
              className="eb-hint-arrow"
              style={{ left: pos?.arrowLeft ?? 12 }}
              aria-hidden="true"
            />
          </div>,
          document.body,
        )}
    </>
  );
}

// 锁定页面滚动时补偿滚动条宽度，避免弹窗打开/关闭时页面内容左右跳动。
// 经典滚动条（Windows）占布局宽度：body 的 overflow 传播到视口后滚动条消失，
// 内容右移；关闭时又左移回来。这里在 body 上补回滚动条宽度。
let lockCount = 0;
let savedPadding = '';

function compensate(): void {
  const scrollbarWidth =
    window.innerWidth - document.documentElement.clientWidth;
  if (scrollbarWidth <= 0) return;
  savedPadding = document.body.style.paddingRight;
  const current = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
  document.body.style.paddingRight = `${current + scrollbarWidth}px`;
}

function release(): void {
  document.body.style.paddingRight = savedPadding;
  savedPadding = '';
}

// 锁定 body 滚动并返回解锁函数（支持多个弹窗叠加，引用计数）
export function lockBodyScroll(): () => void {
  if (lockCount === 0) {
    compensate();
    document.body.style.overflow = 'hidden';
  }
  lockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      release();
      document.body.style.overflow = '';
    }
  };
}

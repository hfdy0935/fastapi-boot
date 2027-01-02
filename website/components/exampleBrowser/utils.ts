const GITHUB_REPO = 'https://github.com/hfdy0935/fastapi-boot';

export const TREE_COLLAPSED_KEY = 'eb-tree-collapsed';
export const DEBUG_COLLAPSED_KEY = 'eb-debug-collapsed';

// 调试面板里已展开的接口 / tag 分组 / MCP tool 状态；按项目区分，刷新页面后保持展开
export const DEBUG_OPEN_STATE_KEY = 'eb-debug-open-state';

// 读取调试面板展开状态（形如 { openKey, expandedTags, openMcpTool, tables }）
export function readStoredOpenState<T>(key: string): Partial<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<T>;
  } catch {
    return null;
  }
}

export function writeStoredOpenState(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 隐私模式等场景忽略写入失败
  }
}

// 目录树中的路径相对项目源码根目录，GitHub 上需拼到 blob 路径下
export function githubFileUrl(filePath: string, srcDir: string): string {
  const encoded = filePath.split('/').map(encodeURIComponent).join('/');
  return `${GITHUB_REPO}/blob/main/${srcDir}/${encoded}`;
}

export function readStoredFlag(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

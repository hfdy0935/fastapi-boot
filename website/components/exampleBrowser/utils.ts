const GITHUB_REPO = 'https://github.com/hfdy0935/fastapi-boot';

export const TREE_COLLAPSED_KEY = 'eb-tree-collapsed';
export const DEBUG_COLLAPSED_KEY = 'eb-debug-collapsed';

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

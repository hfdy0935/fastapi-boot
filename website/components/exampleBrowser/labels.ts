import type { Lang } from './types';

export const labels = {
  zh: {
    treeTitle: '文件结构',
    treeToggle: '文件目录',
    treeHide: '隐藏文件目录',
    treeShow: '显示文件目录',
    debugToggle: '接口调试',
    debugHide: '隐藏接口调试面板',
    debugShow: '显示接口调试面板',
    graphToggle: '依赖图',
    copy: '复制代码',
    copied: '已复制',
    copyPath: '复制文件路径',
    pathCopied: '已复制路径',
    github: 'GitHub 查看',
  },
  en: {
    treeTitle: 'Files',
    treeToggle: 'File tree',
    treeHide: 'Hide file tree',
    treeShow: 'Show file tree',
    debugToggle: 'API Debug',
    debugHide: 'Hide API debug panel',
    debugShow: 'Show API debug panel',
    graphToggle: 'Dependencies',
    copy: 'Copy',
    copied: 'Copied',
    copyPath: 'Copy file path',
    pathCopied: 'Path copied',
    github: 'View on GitHub',
  },
} as const satisfies Record<Lang, Record<string, string>>;

export type ExampleBrowserLabels = { [K in keyof typeof labels.zh]: string };

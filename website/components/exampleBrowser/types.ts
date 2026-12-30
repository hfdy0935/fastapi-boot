export type Lang = 'zh' | 'en';

export type FileEntry = { path: string; content: string };

export type TreeNode = {
  name: string;
  path: string;
  type: 'dir' | 'file';
  children: TreeNode[];
};

export type LineRange = {
  startLine: number;
  endLine: number;
};

import type { FileEntry, TreeNode } from './types';

export function buildTree(files: FileEntry[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', type: 'dir', children: [] };
  for (const file of files) {
    const parts = file.path.split('/');
    let node = root;
    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      const path = parts.slice(0, index + 1).join('/');
      let child = node.children.find((c) => c.name === part);
      if (!child) {
        child = {
          name: part,
          path,
          type: isFile ? 'file' : 'dir',
          children: [],
        };
        node.children.push(child);
      }
      node = child;
    });
  }
  const sort = (nodes: TreeNode[]): TreeNode[] => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => sort(n.children));
    return nodes;
  };
  return sort(root.children);
}

export function collectDirPaths(nodes: TreeNode[]): Set<string> {
  const dirs = new Set<string>();
  const walk = (list: TreeNode[]) => {
    for (const node of list) {
      if (node.type === 'dir') {
        dirs.add(node.path);
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return dirs;
}

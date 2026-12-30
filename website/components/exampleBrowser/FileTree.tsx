import { Chevron, FolderIcon, PythonIcon } from './icons';
import type { TreeNode } from './types';

type TreeProps = {
  nodes: TreeNode[];
  depth: number;
  selected: string;
  expanded: Set<string>;
  onToggle: (path: string) => void;
  onSelect: (path: string) => void;
};

function TreeNodes({ nodes, depth, selected, expanded, onToggle, onSelect }: TreeProps) {
  return (
    <>
      {nodes.map((node) => {
        if (node.type === 'dir') {
          const open = expanded.has(node.path);
          return (
            <div key={node.path}>
              <button
                type="button"
                className="eb-node"
                style={{ paddingLeft: 6 + depth * 5 }}
                onClick={() => onToggle(node.path)}
              >
                <Chevron open={open} />
                <FolderIcon />
                <span className="eb-name">{node.name}</span>
              </button>
              <div className={`eb-collapse${open ? ' is-open' : ''}`}>
                <div className="eb-collapse-inner">
                  <div className="eb-children">
                    <TreeNodes
                      nodes={node.children}
                      depth={depth + 1}
                      selected={selected}
                      expanded={expanded}
                      onToggle={onToggle}
                      onSelect={onSelect}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        }
        return (
          <button
            key={node.path}
            type="button"
            className={`eb-node${selected === node.path ? ' is-active' : ''}`}
            style={{ paddingLeft: 6 + depth * 5 }}
            onClick={() => onSelect(node.path)}
          >
            <span className="eb-chevron-spacer" />
            <PythonIcon />
            <span className="eb-name">{node.name}</span>
          </button>
        );
      })}
    </>
  );
}

export function FileTree({
  title,
  tree,
  selected,
  expanded,
  treeOpen,
  isNarrow,
  treeCollapsed,
  onToggle,
  onSelect,
}: {
  title: string;
  tree: TreeNode[];
  selected: string;
  expanded: Set<string>;
  treeOpen: boolean;
  isNarrow: boolean;
  treeCollapsed: boolean;
  onToggle: (path: string) => void;
  onSelect: (path: string) => void;
}) {
  return (
    <aside
      id="eb-tree"
      className={`eb-tree${treeOpen ? ' is-open' : ''}`}
      aria-label={title}
      aria-hidden={isNarrow ? !treeOpen : treeCollapsed}
    >
      <div className="eb-tree-head">{title}</div>
      <div className="eb-tree-scroll">
        <TreeNodes
          nodes={tree}
          depth={0}
          selected={selected}
          expanded={expanded}
          onToggle={onToggle}
          onSelect={onSelect}
        />
      </div>
    </aside>
  );
}

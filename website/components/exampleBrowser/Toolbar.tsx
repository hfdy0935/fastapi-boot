import { HoverHint } from '../common/HoverHint';
import type { ExampleBrowserLabels } from './labels';
import {
  DebugPanelIcon,
  GithubIcon,
  GraphIcon,
  PathCopyIcon,
  TreeToggleIcon,
} from './icons';

export function ExampleToolbar({
  t,
  selected,
  copied,
  pathCopied,
  isNarrow,
  treeOpen,
  treeCollapsed,
  debugCollapsed,
  hideDebug,
  hideGithub,
  githubUrl,
  onToggleTree,
  onCopyPath,
  onOpenGraph,
  onToggleDebug,
  onCopy,
}: {
  t: ExampleBrowserLabels;
  selected: string;
  copied: boolean;
  pathCopied: boolean;
  isNarrow: boolean;
  treeOpen: boolean;
  treeCollapsed: boolean;
  debugCollapsed: boolean;
  hideDebug: boolean;
  hideGithub: boolean;
  githubUrl: string;
  onToggleTree: () => void;
  onCopyPath: () => void;
  onOpenGraph: () => void;
  onToggleDebug: () => void;
  onCopy: () => void;
}) {
  const treeLabel = isNarrow ? t.treeToggle : treeCollapsed ? t.treeShow : t.treeHide;
  const copyLabel = copied ? t.copied : t.copy;
  const debugLabel = debugCollapsed ? t.debugShow : t.debugHide;

  return (
    <div className="eb-bar">
      <HoverHint content={treeLabel} className="eb-tip-trigger">
        <button
          type="button"
          className={`eb-tree-toggle${
            isNarrow ? (treeOpen ? ' is-open' : '') : treeCollapsed ? '' : ' is-open'
          }`}
          onClick={onToggleTree}
          aria-label={treeLabel}
          aria-expanded={isNarrow ? treeOpen : !treeCollapsed}
          aria-controls="eb-tree"
        >
          <TreeToggleIcon />
        </button>
      </HoverHint>
      <span className="eb-path-wrap">
        <span className="eb-path">{selected}</span>
        <HoverHint content={pathCopied ? t.pathCopied : t.copyPath} className="eb-tip-trigger">
          <button
            type="button"
            className={`eb-path-copy${pathCopied ? ' is-done' : ''}`}
            onClick={onCopyPath}
            aria-label={t.copyPath}
          >
            <PathCopyIcon done={pathCopied} />
          </button>
        </HoverHint>
      </span>
      <div className="eb-actions">
        <HoverHint content={t.graphToggle} className="eb-tip-trigger">
          <button
            type="button"
            className="eb-btn eb-graph-toggle"
            onClick={onOpenGraph}
            aria-label={t.graphToggle}
          >
            <GraphIcon />
          </button>
        </HoverHint>
        {!hideDebug && (
          <HoverHint content={debugLabel} className="eb-tip-trigger">
            <button
              type="button"
              className={`eb-btn eb-debug-toggle${debugCollapsed ? '' : ' is-active'}`}
              onClick={onToggleDebug}
              aria-expanded={!debugCollapsed}
              aria-controls="eb-debug-panel"
              aria-label={debugLabel}
            >
              <DebugPanelIcon />
            </button>
          </HoverHint>
        )}
        <HoverHint content={copyLabel} className="eb-tip-trigger">
          <button
            type="button"
            className={`eb-btn${copied ? ' is-done' : ''}`}
            onClick={onCopy}
            aria-label={copyLabel}
          >
            <PathCopyIcon done={copied} />
          </button>
        </HoverHint>
        {!hideGithub && (
          <HoverHint content={t.github} className="eb-tip-trigger">
            <a
              className="eb-btn eb-github-btn"
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={t.github}
            >
              <GithubIcon />
            </a>
          </HoverHint>
        )}
      </div>
    </div>
  );
}

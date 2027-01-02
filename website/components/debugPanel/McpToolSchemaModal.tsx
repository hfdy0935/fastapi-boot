import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { McpToolConfig } from '../../data/exampleProjects';
import { lockBodyScroll } from '../common/bodyScrollLock';
import { highlightJsonLines } from '../exampleBrowser/jsonSyntax';
import type { DebugLabels } from './labels';

export function McpToolSchemaModal({
  tool,
  labels,
  onClose,
}: {
  tool: McpToolConfig;
  labels: DebugLabels;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const unlockScroll = lockBodyScroll();
    return () => {
      window.removeEventListener('keydown', onKey);
      unlockScroll();
    };
  }, [onClose]);

  const schemaLines = useMemo(
    () => highlightJsonLines(tool.inputSchema ?? {}),
    [tool.inputSchema],
  );

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="ed-mcp-schema-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="ed-mcp-schema-modal"
        role="dialog"
        aria-modal="true"
        aria-label={labels.mcpToolTitle}
      >
        <div className="ed-mcp-schema-head">
          <span className="ed-mcp-schema-title">{tool.name}</span>
          <span className="ed-mcp-tag">{labels.mcpTag}</span>
          <button
            type="button"
            className="ed-mcp-schema-close"
            aria-label={labels.mcpToolTitle}
            onClick={onClose}
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        {tool.description && (
          <div className="ed-mcp-schema-desc">{tool.description}</div>
        )}
        <div className="ed-mcp-schema-scroll">
          <div className="ed-mcp-schema-gutter" aria-hidden="true">
            {schemaLines.map((_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
          <pre className="ed-mcp-schema-body">
            <code>
              {schemaLines.map((nodes, i) => (
                <span key={i} className="ed-mcp-schema-line">
                  {nodes.length > 0 ? nodes : '\u200b'}
                </span>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </div>,
    document.body,
  );
}

import { HoverHint } from '../common/HoverHint';
import { CloseIcon, GraphModalIcon, ResetIcon } from './icons';
import type { GraphLabels } from './labels';
import { ROLE_ORDER, type BeanRole } from './types';

export function GraphHeader({
  labels,
  roleCounts,
  onReset,
  onExportSvg,
  onExportPng,
  onClose,
}: {
  labels: GraphLabels;
  roleCounts: Record<BeanRole, number>;
  onReset: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onClose: () => void;
}) {
  return (
    <header className="eb-graph-head">
      <div className="eb-graph-heading">
        <span className="eb-graph-heading-icon">
          <GraphModalIcon />
        </span>
        <div>
          <h3>{labels.title}</h3>
          <p>{labels.hint}</p>
        </div>
      </div>
      <div className="eb-graph-legend" aria-label="legend">
        {ROLE_ORDER.map((role) => (
          <span key={role} className={`eb-graph-legend-item role-${role}`}>
            <span className="eb-graph-legend-dot" />
            {labels.roles[role]}
            <span className="eb-graph-legend-count">{roleCounts[role]}</span>
          </span>
        ))}
      </div>
      <div className="eb-graph-actions">
        <div className="eb-graph-export-menu">
          <HoverHint content={labels.export} className="eb-tip-trigger">
            <button
              type="button"
              className="eb-graph-export"
              aria-haspopup="menu"
              aria-label={labels.export}
            >
              {labels.export}
              <svg
                className="eb-graph-export-caret"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 4.5L6 7.5l3-3"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </HoverHint>
          <div className="eb-graph-export-dropdown" role="menu">
            <div className="eb-graph-export-list">
              <button
                type="button"
                role="menuitem"
                className="eb-graph-export-item"
                onClick={onExportSvg}
              >
                {labels.exportSvg}
              </button>
              <button
                type="button"
                role="menuitem"
                className="eb-graph-export-item"
                onClick={onExportPng}
              >
                {labels.exportPng}
              </button>
            </div>
          </div>
        </div>
        <HoverHint content={labels.reset} className="eb-tip-trigger">
          <button
            type="button"
            className="eb-graph-reset"
            onClick={onReset}
            aria-label={labels.reset}
          >
            <ResetIcon />
            {labels.reset}
          </button>
        </HoverHint>
      </div>
      <HoverHint content={labels.close} className="eb-tip-trigger">
        <button
          type="button"
          className="eb-graph-close"
          onClick={onClose}
          aria-label={labels.close}
        >
          <CloseIcon />
        </button>
      </HoverHint>
    </header>
  );
}

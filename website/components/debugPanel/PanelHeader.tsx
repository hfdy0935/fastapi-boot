import { HoverHint } from '../common/HoverHint';
import type { DebugLabels } from './labels';

type PanelHeaderProps = {
  onReset: () => void;
  labels: DebugLabels;
};

export function PanelHeader({ onReset, labels }: PanelHeaderProps) {
  return (
    <div className="ed-head">
      <span className="ed-title">{labels.title}</span>
      <HoverHint content={labels.mockMode} className="eb-tip-trigger">
        <span className="ed-mock-badge">
          <span className="ed-mock-dot" aria-hidden="true" />
          Mock
        </span>
      </HoverHint>
      <div className="ed-head-actions">
        <HoverHint content={labels.reset} className="eb-tip-trigger">
          <button
            type="button"
            className="ed-reset-btn"
            onClick={onReset}
            aria-label={labels.reset}
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </HoverHint>
      </div>
    </div>
  );
}

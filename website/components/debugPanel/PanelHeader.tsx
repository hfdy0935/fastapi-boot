import type { DebugLabels } from './labels';
import type { AppKey } from './types';

type PanelHeaderProps = {
  apps: { key: AppKey; label: string }[];
  appKey: AppKey;
  onAppChange: (app: AppKey) => void;
  onReset: () => void;
  labels: DebugLabels;
};

export function PanelHeader({
  apps,
  appKey,
  onAppChange,
  onReset,
  labels,
}: PanelHeaderProps) {
  return (
    <div className="ed-head">
      <span className="ed-title">{labels.title}</span>
      <span className="ed-mock-badge" title={labels.mockMode}>
        <span className="ed-mock-dot" aria-hidden="true" />
        Mock
      </span>
      {apps.length > 1 && (
        <div className="ed-tabs" role="tablist">
          {apps.map((app) => (
            <button
              key={app.key}
              type="button"
              role="tab"
              aria-selected={app.key === appKey}
              className={`ed-tab${app.key === appKey ? ' is-active' : ''}`}
              onClick={() => onAppChange(app.key)}
            >
              {app.label}
            </button>
          ))}
        </div>
      )}
      <div className="ed-head-actions">
        <button
          type="button"
          className="ed-reset-btn"
          onClick={onReset}
          title={labels.reset}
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
          {labels.reset}
        </button>
      </div>
    </div>
  );
}

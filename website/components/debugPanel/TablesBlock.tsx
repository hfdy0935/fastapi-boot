import { useEffect, useMemo, useState } from 'react';
import type { TableConfig } from '../../data/exampleProjects';
import { HoverHint } from '../common/HoverHint';
import { TableIcon } from './icons';
import type { DebugLabels } from './labels';

type TablesBlockProps = {
  tables: TableConfig[];
  state: unknown;
  // 每次调试请求或重置后递增，驱动表格读取最新 mock 状态
  tick: number;
  labels: DebugLabels;
  // 持久化展开状态的键（按 app 区分）
  storageKey: string;
};

export function TablesBlock({
  tables,
  state,
  tick,
  labels,
  storageKey,
}: TablesBlockProps) {
  // 展开的表持久化到 localStorage，刷新页面后保持展开
  const [expanded, setExpanded] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) return JSON.parse(stored) as string[];
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(expanded));
    } catch {
      // ignore
    }
  }, [expanded, storageKey]);

  const rowsByTable = useMemo(() => {
    const map = new Map<string, Record<string, unknown>[]>();
    for (const table of tables) {
      map.set(table.name, table.getRows(state));
    }
    return map;
    // tick 变化时重新读取原地更新的 mock state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tables, state, tick]);

  if (tables.length === 0) return null;

  const toggle = (name: string) =>
    setExpanded((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );

  return (
    <div className="ed-tables">
      <div className="ed-count ed-table-count">{labels.tableCount(tables.length)}</div>
      {tables.map((table) => {
        const rows = rowsByTable.get(table.name) ?? [];
        const isOpen = expanded.includes(table.name);
        // 全为数值的列右对齐并使用等宽数字，避免 id/数量列参差不齐
        const columns = table.columns.map((col) => {
          const values = rows.map((row) => row[col.key]);
          const hasValue = values.some((v) => v !== null && v !== undefined);
          const numeric =
            hasValue &&
            values.every(
              (v) => v === null || v === undefined || typeof v === 'number',
            );
          return { ...col, numeric };
        });
        return (
          <div
            key={table.name}
            className={`ed-table-item${isOpen ? ' is-open' : ''}`}
          >
            <button
              type="button"
              className="ed-table-toggle"
              aria-expanded={isOpen}
              onClick={() => toggle(table.name)}
            >
              <span className="ed-chevron" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none">
                  <path
                    d="M6 4l4 4-4 4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="ed-table-icon" aria-hidden="true">
                <TableIcon name={table.name} />
              </span>
              <span className="ed-table-name">{table.name}</span>
              <span className="ed-tag-count">{rows.length}</span>
            </button>
            <div className="ed-collapse">
              <div className="ed-collapse-inner">
                {rows.length === 0 ? (
                  <div className="ed-table-empty">{labels.emptyTable}</div>
                ) : (
                  <div className="ed-table-wrap">
                    <table className="ed-table">
                      <thead>
                        <tr>
                          {columns.map((col) => (
                            <th
                              key={col.key}
                              className={col.numeric ? 'is-num' : undefined}
                            >
                              <span className="ed-th-inner">
                                {col.title}
                                {col.primaryKey && (
                                  <HoverHint content={labels.pkHint}>
                                    <span className="ed-pk-tag">{labels.pkTag}</span>
                                  </HoverHint>
                                )}
                              </span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, index) => (
                          <tr key={String(row.id ?? index)}>
                            {columns.map((col) => {
                              const value = row[col.key];
                              return (
                                <td
                                  key={col.key}
                                  className={col.numeric ? 'is-num' : undefined}
                                >
                                  {value === null || value === undefined ? (
                                    <span className="ed-cell-null">NULL</span>
                                  ) : (
                                    String(value)
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

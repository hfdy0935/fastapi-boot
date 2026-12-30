import { useEffect, useMemo, useRef } from 'react';
import { highlightLines } from './syntax';
import type { LineRange } from './types';

export function CodeViewer({
  fileKey,
  content,
  target,
}: {
  fileKey: string;
  content: string;
  target: LineRange | null;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const highlightedLines = useMemo(() => highlightLines(content), [content]);
  const lineCount = content.split('\n').length;
  const isTargetLine = (line: number) =>
    target !== null && line >= target.startLine && line <= target.endLine;

  useEffect(() => {
    if (!target) return;
    const el = scrollRef.current;
    if (!el) return;
    const lineEl = el.querySelector('.eb-code-line.is-target') as HTMLElement | null;
    if (!lineEl) return;
    const top =
      lineEl.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    el.scrollTo({ top: Math.max(0, top - 80), behavior: 'smooth' });
  }, [fileKey, target]);

  return (
    <div className="eb-code-scroll" ref={scrollRef}>
      <div className="eb-gutter" aria-hidden="true">
        {Array.from({ length: lineCount }, (_, i) => (
          <span key={i} className={isTargetLine(i + 1) ? 'is-target' : undefined}>
            {i + 1}
          </span>
        ))}
      </div>
      <pre className="eb-code">
        <code>
          {highlightedLines.map((nodes, i) => (
            <span
              key={i}
              className={`eb-code-line${isTargetLine(i + 1) ? ' is-target' : ''}`}
            >
              {nodes.length > 0 ? nodes : '\u200b'}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

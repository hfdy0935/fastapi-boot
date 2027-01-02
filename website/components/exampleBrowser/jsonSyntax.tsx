import type { ReactNode } from 'react';

// JSON 语法高亮：复用代码区的 tok-* 配色，键蓝、字符串橙、数字/布尔浅绿
const JSON_TOKEN_RE =
  /"(?:[^"\\]|\\.)*"(?=\s*:)|"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b/g;

export function highlightJsonLines(value: unknown): ReactNode[][] {
  const lines: ReactNode[][] = [[]];
  const push = (part: string, className?: string) => {
    const parts = part.split('\n');
    parts.forEach((p, i) => {
      if (i > 0) lines.push([]);
      if (!p) return;
      lines[lines.length - 1].push(
        className ? (
          <span key={`${lines.length}-${i}-${className}`} className={className}>
            {p}
          </span>
        ) : (
          p
        ),
      );
    });
  };
  const text = JSON.stringify(value, null, 4);
  let last = 0;
  for (const match of text.matchAll(JSON_TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > last) push(text.slice(last, index));
    const token = match[0];
    const isKey = token.endsWith('"') && /^\s*:/.test(text.slice(index + token.length));
    let className: string;
    if (isKey) className = 'tok-variable';
    else if (token.startsWith('"')) className = 'tok-string';
    else if (/^(true|false|null)$/.test(token)) className = 'tok-keyword';
    else className = 'tok-number';
    push(token, className);
    last = index + token.length;
  }
  if (last < text.length) push(text.slice(last));
  return lines;
}

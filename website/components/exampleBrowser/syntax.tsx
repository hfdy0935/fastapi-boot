import type { ReactNode } from 'react';

// 配色对齐 Trae 暗色主题（Dark+ 系）：控制流/import 紫、关键字蓝、字符串橙、注释绿、
// 函数/装饰器黄、类名/模块名青、变量/参数/self 浅蓝、数字浅绿
const TOKEN_RE =
  /(?<comment>#[^\n]*)|(?<string>"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(?<importFrom>\bfrom\s+(?<module>\.*[A-Za-z_][\w.]*)\s+import\b)|(?<importMod>\bimport\s+(?<moduleName>\.*[A-Za-z_][\w.]*))|(?<defName>\b(?:def|class)\b\s+(?<defIdent>[A-Za-z_]\w*))|(?<control>\b(?:if|elif|else|for|while|return|try|except|finally|with|yield|raise|pass|break|continue|lambda|and|or|in|is|not|from|import|as)\b)|(?<keyword>\b(?:async|await|global|nonlocal|assert|del|True|False|None)\b)|(?<decorator>@[A-Za-z_][\w.]*)|(?<number>\b\d+(?:\.\d+)?\b)|(?<callName>[A-Za-z_]\w*)(?=\s*\()|(?<bare>[A-Za-z_]\w*)/g;

type TokenSegment = { text: string; className?: string };

function tokenize(code: string): TokenSegment[] {
  const segments: TokenSegment[] = [];
  let last = 0;
  for (const match of code.matchAll(TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ text: code.slice(last, index) });
    const g = match.groups ?? {};
    const token = match[0];

    if (g.comment) {
      segments.push({ text: token, className: 'tok-comment' });
    } else if (g.string) {
      segments.push({ text: token, className: 'tok-string' });
    } else if (g.importFrom) {
      // from <module> import：from/import 紫，模块路径青
      const mod = g.module;
      const mid = token.indexOf(mod);
      segments.push({ text: token.slice(0, 4), className: 'tok-control' });
      segments.push({ text: token.slice(4, mid) });
      segments.push({ text: mod, className: 'tok-class' });
      segments.push({ text: token.slice(mid + mod.length), className: 'tok-control' });
    } else if (g.importMod) {
      // import <module>：import 紫，模块路径青
      const mod = g.moduleName;
      const mid = token.indexOf(mod);
      segments.push({ text: token.slice(0, mid), className: 'tok-control' });
      segments.push({ text: mod, className: 'tok-class' });
    } else if (g.defName) {
      // def/class 关键字蓝，名字按类（青）/函数（黄）着色
      const ident = g.defIdent;
      const mid = token.indexOf(ident);
      segments.push({ text: token.slice(0, mid), className: 'tok-keyword' });
      segments.push({
        text: ident,
        className: token.startsWith('class') ? 'tok-class' : 'tok-fn',
      });
    } else if (g.control) {
      segments.push({ text: token, className: 'tok-control' });
    } else if (g.keyword) {
      segments.push({ text: token, className: 'tok-keyword' });
    } else if (g.decorator) {
      segments.push({ text: token, className: 'tok-decorator' });
    } else if (g.number) {
      segments.push({ text: token, className: 'tok-number' });
    } else if (g.callName) {
      // 大写开头的调用视为类构造（青），其余为函数调用（黄）
      segments.push({
        text: token,
        className: /^[A-Z]/.test(token) ? 'tok-class' : 'tok-fn',
      });
    } else if (g.bare) {
      // 大写开头按类型/类名（青），其余按变量、参数、属性、self（浅蓝）
      segments.push({
        text: token,
        className: /^[A-Z]/.test(token) ? 'tok-class' : 'tok-variable',
      });
    } else {
      segments.push({ text: token });
    }
    last = index + token.length;
  }
  if (last < code.length) segments.push({ text: code.slice(last) });
  return segments;
}

export function highlightLines(code: string): ReactNode[][] {
  const lines: ReactNode[][] = [[]];
  let key = 0;
  for (const segment of tokenize(code)) {
    const parts = segment.text.split('\n');
    parts.forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (!part) return;
      lines[lines.length - 1].push(
        segment.className ? (
          <span key={key++} className={segment.className}>
            {part}
          </span>
        ) : (
          part
        ),
      );
    });
  }
  return lines;
}

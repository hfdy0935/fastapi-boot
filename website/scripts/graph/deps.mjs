import { countIndent, findMatchingBracket, findTopLevelChar, parenBalance, splitTopLevel, stripComment, } from './pythonText.mjs';
import { parseType } from './pythonTypes.mjs';
const PRIMITIVE_TYPES = new Set([
    'str',
    'int',
    'float',
    'bool',
    'bytes',
    'Any',
    'object',
    'None',
    'NoneType',
    'list',
    'dict',
    'tuple',
    'set',
    'Callable',
    'Request',
    'Response',
    'WebSocket',
    'FastAPI',
    'Depends',
    'Query',
    'Path',
    'Header',
    'Body',
    'Form',
    'File',
    'UploadFile',
    'Annotated',
    'Optional',
    'Union',
    'Literal',
    'Final',
    'ClassVar',
    'Self',
    'Type',
]);
function findInjectCalls(text) {
    const deps = [];
    const re = /\binject\s*\(\s*([A-Za-z_][\w.]*)\s*(?:,\s*(['"])([\s\S]*?)\2)?\s*\)/g;
    let m;
    while ((m = re.exec(text))) {
        const parsed = parseType(m[1]);
        deps.push({ typeKey: parsed.typeKey, name: m[3] });
    }
    return deps;
}
export function parseParams(paramsText) {
    const deps = [];
    for (const rawParam of splitTopLevel(paramsText, ',')) {
        const param = rawParam.trim();
        if (!param)
            continue;
        if (param === '*' || param === '/' || param.startsWith('*'))
            continue;
        if (param === 'self' || param === 'cls')
            continue;
        // 有默认值的参数不会走容器注入
        if (findTopLevelChar(param, '=') !== -1)
            continue;
        const colon = findTopLevelChar(param, ':');
        if (colon === -1)
            continue;
        const parsed = parseType(param.slice(colon + 1));
        if (parsed.typeKey && !PRIMITIVE_TYPES.has(parsed.typeKey)) {
            deps.push({ typeKey: parsed.typeKey, name: parsed.name });
        }
    }
    return deps;
}
export function collectClassDeps(bodyLines) {
    const deps = [];
    let defIndent = null;
    let tripleQuote = null;
    for (let j = 0; j < bodyLines.length; j++) {
        const rawLine = bodyLines[j];
        if (tripleQuote) {
            if (rawLine.includes(tripleQuote))
                tripleQuote = null;
            continue;
        }
        const openTriple = rawLine.includes('"""')
            ? '"""'
            : rawLine.includes("'''")
                ? "'''"
                : null;
        if (openTriple && rawLine.split(openTriple).length % 2 === 0) {
            tripleQuote = openTriple;
            continue;
        }
        const line = stripComment(rawLine);
        if (!line.trim())
            continue;
        const indent = countIndent(rawLine);
        if (defIndent !== null && indent <= defIndent)
            defIndent = null;
        const trimmed = line.trim();
        if (/^class\s+/.test(trimmed))
            continue;
        const defMatch = trimmed.match(/^(?:async\s+)?def\s+(\w+)\s*\(/);
        if (defMatch) {
            let sig = line;
            let k = j;
            while (parenBalance(sig) > 0 && k + 1 < bodyLines.length) {
                k++;
                sig += '\n' + stripComment(bodyLines[k]);
            }
            if (defMatch[1] === '__init__') {
                const open = sig.indexOf('(');
                const close = findMatchingBracket(sig, open, '(', ')');
                const paramsText = close > open ? sig.slice(open + 1, close) : '';
                deps.push(...parseParams(paramsText));
            }
            defIndent = indent;
            j = k;
            continue;
        }
        if (defIndent !== null && indent > defIndent) {
            deps.push(...findInjectCalls(trimmed));
            continue;
        }
        if (trimmed.startsWith('@'))
            continue;
        const attrMatch = trimmed.match(/^([A-Za-z_]\w*)\s*:\s*(.+)$/);
        if (attrMatch) {
            let typeText = attrMatch[2];
            const eq = findTopLevelChar(typeText, '=');
            if (eq !== -1)
                typeText = typeText.slice(0, eq);
            const parsed = parseType(typeText);
            if (parsed.typeKey && !PRIMITIVE_TYPES.has(parsed.typeKey)) {
                deps.push({ typeKey: parsed.typeKey, name: parsed.name });
            }
        }
        deps.push(...findInjectCalls(trimmed));
    }
    return deps;
}
export function findBodyEnd(lines, startIndex) {
    let end = startIndex + 1;
    // 顶层函数/类的多行签名可能在第 0 列闭合括号，需要先按括号平衡跳过签名行
    let balance = parenBalance(stripComment(lines[startIndex]));
    while (end < lines.length) {
        const raw = lines[end];
        const trimmed = raw.trim();
        if (balance <= 0 && trimmed && !trimmed.startsWith('#') && countIndent(raw) === 0)
            break;
        balance += parenBalance(stripComment(raw));
        end++;
    }
    return end;
}
export function moduleOf(file) {
    const appMatch = file.match(/(?:^|\/)(app\d+)\//);
    const app = appMatch?.[1];
    const moduleMatch = file.match(/\/modules\/([^/]+)\//);
    if (moduleMatch)
        return app ? `${app}/${moduleMatch[1]}` : moduleMatch[1];
    const parts = file.split('/');
    const parent = parts.length >= 2 ? parts[parts.length - 2] : parts[0]?.replace(/\.py$/, '') || 'root';
    if (app && parent !== app)
        return `${app}/${parent}`;
    return app ?? parent;
}
// 应用级作用域：用于同名 Bean（如多个子应用各自都有 SubAppController）消歧
export function scopeOf(file) {
    const modulesIndex = file.indexOf('/modules/');
    if (modulesIndex !== -1)
        return file.slice(0, modulesIndex);
    const parts = file.split('/');
    return parts.slice(0, Math.max(0, parts.length - 2)).join('/') || parts[0] || '';
}
export function inferRole(name, _file, decoratorName) {
    if (decoratorName === 'Controller')
        return 'controller';
    if (decoratorName === 'Bean')
        return 'bean';
    if (/Service$/i.test(name))
        return 'service';
    if (/(Dao|Repository|Repo)$/i.test(name))
        return 'repository';
    return 'bean';
}

import { findMatchingBracket, splitTopLevel } from './pythonText.mjs';
function extractStringLiteral(raw) {
    const m = raw.trim().match(/^(['"])([\s\S]*)\1$/);
    return m ? m[2] : undefined;
}
export function parseType(raw) {
    let s = raw.trim();
    if (!s)
        return { typeKey: 'Any' };
    if (/^Annotated\s*\[/.test(s)) {
        const open = s.indexOf('[');
        const close = findMatchingBracket(s, open, '[', ']');
        if (close !== -1) {
            const inner = s.slice(open + 1, close);
            const args = splitTopLevel(inner, ',');
            const first = parseType(args[0] ?? '');
            let name = first.name;
            for (const arg of args.slice(1)) {
                const lit = extractStringLiteral(arg);
                if (lit !== undefined) {
                    name = lit;
                    break;
                }
            }
            return { typeKey: first.typeKey, name };
        }
    }
    for (const wrapper of ['Optional', 'Union']) {
        if (new RegExp(`^${wrapper}\\s*\\[`).test(s)) {
            const open = s.indexOf('[');
            const close = findMatchingBracket(s, open, '[', ']');
            if (close !== -1) {
                const args = splitTopLevel(s.slice(open + 1, close), ',');
                if (wrapper === 'Optional')
                    return parseType(args[0] ?? '');
                const nonNone = args.find((a) => !/^(None|NoneType)$/.test(a.trim()));
                return parseType(nonNone ?? args[0] ?? '');
            }
        }
    }
    const unionParts = splitTopLevel(s, '|')
        .map((p) => p.trim())
        .filter(Boolean);
    if (unionParts.length > 1) {
        const nonNone = unionParts.filter((p) => p !== 'None' && p !== 'NoneType');
        return parseType(nonNone[0] ?? unionParts[0]);
    }
    const generic = s.match(/^([A-Za-z_][\w.]*)\s*\[([\s\S]*)\]$/);
    if (generic) {
        const base = generic[1].split('.').pop() ?? generic[1];
        const args = splitTopLevel(generic[2], ',').map((a) => parseType(a).typeKey);
        return { typeKey: `${base}[${args.join(', ')}]` };
    }
    s = s.replace(/^['"]|['"]$/g, '').trim();
    const simple = s.split('.').pop()?.trim() ?? s;
    return { typeKey: simple };
}
export function parseDecorator(text) {
    const m = text.trim().match(/^@([A-Za-z_][\w.]*)\s*(?:\(([\s\S]*)\))?$/);
    if (!m)
        return null;
    return { name: m[1].split('.').pop() ?? m[1], args: m[2] ?? '' };
}
export function firstStringArg(args) {
    const trimmed = args.trim();
    if (!trimmed)
        return undefined;
    const m = trimmed.match(/^(['"])([\s\S]*?)\1(?:\s*,|$)/);
    return m ? m[2] : undefined;
}

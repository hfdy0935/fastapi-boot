// 从示例源码中提取 Bean 依赖关系：Controller / Service / Repository / 其他 Bean。
// 解析以 Python 源码的声明结构为主（类、装饰器、类属性注解、构造函数参数、@Bean 工厂），
// 不执行代码，也不依赖运行时信息。
import { countIndent, findMatchingBracket, parenBalance, stripComment, } from './pythonText.mjs';
import { firstStringArg, parseDecorator, parseType } from './pythonTypes.mjs';
import { collectClassDeps, findBodyEnd, inferRole, moduleOf, parseParams, scopeOf, } from './deps.mjs';
import { ROLE_ORDER, } from './constants.mjs';
function appNameOfFile(file, fallback) {
    const match = file.match(/(?:^|\/)(app\d+)\//);
    return match ? match[1] : fallback;
}
export function buildDependencyGraph(files, fallbackApp = 'app', graphMap) {
    const rawBeans = [];
    for (const file of files) {
        if (!file.path.endsWith('.py'))
            continue;
        const lines = file.content.split('\n');
        const module = moduleOf(file.path);
        let pendingDecorators = [];
        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i];
            const line = stripComment(rawLine).trim();
            if (!line)
                continue;
            if (line.startsWith('@')) {
                let decText = line;
                let k = i;
                while (parenBalance(decText) > 0 && k + 1 < lines.length) {
                    k++;
                    decText += '\n' + stripComment(lines[k]).trim();
                }
                pendingDecorators.push(decText);
                i = k;
                continue;
            }
            const indent = countIndent(rawLine);
            const classMatch = line.match(/^class\s+([A-Za-z_]\w*)/);
            if (classMatch && indent === 0) {
                const clsName = classMatch[1];
                const decorators = pendingDecorators
                    .map(parseDecorator)
                    .filter((d) => d !== null);
                pendingDecorators = [];
                const end = findBodyEnd(lines, i);
                const controllerDec = decorators.find((d) => d.name === 'Controller');
                const injectableDec = decorators.find((d) => d.name === 'Injectable');
                if (controllerDec || injectableDec) {
                    const dec = controllerDec ?? injectableDec;
                    const role = inferRole(clsName, file.path, dec.name);
                    const beanName = dec.name === 'Injectable' ? firstStringArg(dec.args) : undefined;
                    const prefix = controllerDec ? firstStringArg(controllerDec.args) : undefined;
                    rawBeans.push({
                        id: `${file.path}::${clsName}`,
                        name: clsName,
                        role,
                        file: file.path,
                        line: i + 1,
                        module,
                        detail: beanName ?? prefix,
                        typeKey: clsName,
                        beanName,
                        deps: collectClassDeps(lines.slice(i + 1, end)),
                    });
                }
                i = end - 1;
                continue;
            }
            const defMatch = line.match(/^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/);
            if (defMatch && indent === 0) {
                const decorators = pendingDecorators
                    .map(parseDecorator)
                    .filter((d) => d !== null);
                pendingDecorators = [];
                const end = findBodyEnd(lines, i);
                const beanDec = decorators.find((d) => d.name === 'Bean');
                if (beanDec) {
                    const sigLines = [];
                    let balance = 0;
                    for (let k = i; k < end; k++) {
                        const sigLine = stripComment(lines[k]);
                        sigLines.push(sigLine);
                        balance = parenBalance(sigLines.join('\n'));
                        if (balance === 0 && sigLine.includes(':'))
                            break;
                    }
                    const sig = sigLines.join('\n').trim();
                    const funcName = defMatch[1];
                    const open = sig.indexOf('(');
                    const close = findMatchingBracket(sig, open, '(', ')');
                    const paramsText = close > open ? sig.slice(open + 1, close) : '';
                    const afterParams = close >= 0 ? sig.slice(close + 1) : '';
                    let returnType = 'Any';
                    const arrow = afterParams.indexOf('->');
                    if (arrow !== -1) {
                        returnType = afterParams
                            .slice(arrow + 2)
                            .replace(/:\s*$/, '')
                            .trim();
                    }
                    const parsedReturn = parseType(returnType);
                    const beanName = firstStringArg(beanDec.args);
                    rawBeans.push({
                        id: `${file.path}::${funcName}`,
                        name: parsedReturn.typeKey,
                        role: 'bean',
                        file: file.path,
                        line: i + 1,
                        module,
                        detail: beanName ?? '@Bean',
                        typeKey: parsedReturn.typeKey,
                        beanName,
                        deps: parseParams(paramsText),
                    });
                }
                i = end - 1;
                continue;
            }
            if (indent === 0)
                pendingDecorators = [];
        }
    }
    const controllerApps = rawBeans
        .filter((bean) => bean.role === 'controller')
        .map((bean) => ({ bean, appName: appNameOfFile(bean.file, fallbackApp) }));
    const multiApp = new Set(controllerApps.map((item) => item.appName)).size > 1;
    const appNodes = new Map();
    const appEdges = [];
    const ensureAppNode = (keyOrId) => {
        const id = keyOrId.startsWith('__app__:') ? keyOrId : `__app__:${keyOrId}`;
        const existing = appNodes.get(id);
        if (existing)
            return existing;
        const key = id.slice('__app__:'.length);
        const anchor = graphMap?.nodes[id];
        const node = {
            id,
            name: 'FastAPI',
            role: 'app',
            file: anchor?.file ?? '',
            line: anchor?.line ?? 1,
            module: 'app',
            detail: anchor?.label ?? (key === 'root' ? 'root' : multiApp ? key : undefined),
            typeKey: key,
        };
        appNodes.set(id, node);
        return node;
    };
    if (graphMap) {
        for (const [id, anchor] of Object.entries(graphMap.nodes)) {
            if (!id.startsWith('__app__:'))
                continue;
            const source = ensureAppNode(id);
            for (const targetId of anchor.mounts ?? []) {
                const target = ensureAppNode(targetId);
                appEdges.push({
                    id: `${source.id}->${target.id}`,
                    source: source.id,
                    target: target.id,
                });
            }
        }
    }
    for (const { bean, appName } of controllerApps) {
        const appNode = ensureAppNode(appName);
        appEdges.push({
            id: `${appNode.id}->${bean.id}`,
            source: appNode.id,
            target: bean.id,
        });
    }
    const nodes = [
        ...appNodes.values(),
        ...rawBeans.map(({ deps: _deps, ...node }) => {
            const anchor = graphMap?.nodes[node.id];
            return anchor ? { ...node, file: anchor.file, line: anchor.line } : node;
        }),
    ];
    nodes.sort((a, b) => {
        const roleDiff = ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role);
        if (roleDiff !== 0)
            return roleDiff;
        const moduleDiff = a.module.localeCompare(b.module);
        if (moduleDiff !== 0)
            return moduleDiff;
        return a.name.localeCompare(b.name);
    });
    const byType = new Map();
    for (const bean of rawBeans) {
        const list = byType.get(bean.typeKey);
        if (list)
            list.push(bean);
        else
            byType.set(bean.typeKey, [bean]);
    }
    const edges = [...appEdges];
    const seen = new Set(appEdges.map((e) => e.id));
    for (const bean of rawBeans) {
        for (const dep of bean.deps) {
            let candidates = byType.get(dep.typeKey) ?? [];
            if (candidates.length === 0)
                continue;
            if (dep.name) {
                const named = candidates.filter((c) => c.beanName === dep.name);
                if (named.length > 0)
                    candidates = named;
            }
            // 同名类型优先限定在来源模块/应用作用域内，避免跨子应用误连；
            // 若范围内只剩自身（如 Controller 里 inject 自己），视为自依赖，不画边。
            const sameModule = candidates.filter((c) => c.module === bean.module);
            if (sameModule.length > 0)
                candidates = sameModule;
            else {
                const scope = scopeOf(bean.file);
                const sameScope = candidates.filter((c) => scopeOf(c.file) === scope);
                if (sameScope.length > 0)
                    candidates = sameScope;
            }
            const target = candidates.find((c) => c.id !== bean.id);
            if (!target)
                continue;
            const id = `${bean.id}->${target.id}`;
            if (seen.has(id))
                continue;
            seen.add(id);
            edges.push({ id, source: bean.id, target: target.id });
        }
    }
    return { nodes, edges };
}

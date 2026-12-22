import { parse } from 'svelte/compiler';

interface AstNode {
  type?: string;
  start?: number;
  end?: number;
  [key: string]: unknown;
}

interface Range {
  start: number;
  end: number;
}

function isTilesSpread(node: AstNode, namespaces: ReadonlySet<string>) {
  if (node.type !== 'SpreadElement') {
    return false;
  }
  const argument = node.argument as AstNode | undefined;
  return (
    argument?.type === 'Identifier' &&
    typeof argument.name === 'string' &&
    namespaces.has(argument.name)
  );
}

/**
 * Removes the `import * as tiles from './tiles.js'` helper and its
 * corresponding object spread from example source snippets, preserving the
 * rest of the source verbatim.
 */
export function removeTilesNamespace(code: string): string {
  if (!code.includes("'./tiles.js'") && !code.includes('"./tiles.js"')) {
    return code;
  }
  const ast = parse(code, { modern: true });
  const namespaces = new Set<string>();
  const ranges: Range[] = [];

  if (ast.instance) {
    for (const statement of ast.instance.content.body) {
      if (statement.type !== 'ImportDeclaration') {
        continue;
      }
      const source = statement.source as { value?: unknown };
      if (source.value !== './tiles.js') {
        continue;
      }
      if (
        statement.specifiers.length === 1 &&
        statement.specifiers[0].type === 'ImportNamespaceSpecifier'
      ) {
        namespaces.add(statement.specifiers[0].local.name);
        const node = statement as unknown as AstNode;
        let start = node.start ?? 0;
        let end = node.end ?? 0;
        while (
          start > 0 &&
          (code[start - 1] === ' ' || code[start - 1] === '\t')
        ) {
          start--;
        }
        if (code[end] === '\r') {
          end++;
        }
        if (code[end] === '\n') {
          end++;
        }
        ranges.push({ start, end });
      }
    }
  }

  if (namespaces.size > 0) {
    const collectSpreads = (node: unknown) => {
      if (Array.isArray(node)) {
        for (const child of node) {
          collectSpreads(child);
        }
        return;
      }
      if (node === null || typeof node !== 'object') {
        return;
      }
      const current = node as AstNode;
      if (
        current.type === 'ObjectExpression' &&
        Array.isArray(current.properties)
      ) {
        const properties = current.properties as AstNode[];
        let runStart = -1;
        for (let i = 0; i <= properties.length; i++) {
          const matches =
            i < properties.length && isTilesSpread(properties[i], namespaces);
          if (matches && runStart === -1) {
            runStart = i;
          }
          if (!matches && runStart !== -1) {
            const runEnd = i - 1;
            if (runStart === 0 && i === properties.length) {
              ranges.push({
                start: properties[runStart].start!,
                end: properties[runEnd].end!,
              });
            } else if (i < properties.length) {
              ranges.push({
                start: properties[runStart].start!,
                end: properties[i].start!,
              });
            } else {
              ranges.push({
                start: properties[runStart - 1].end!,
                end: properties[runEnd].end!,
              });
            }
            runStart = -1;
          }
        }
      }
      for (const [key, value] of Object.entries(current)) {
        if (
          key === 'loc' ||
          key === 'start' ||
          key === 'end' ||
          key === 'range' ||
          key === 'parent'
        ) {
          continue;
        }
        collectSpreads(value);
      }
    };
    collectSpreads(ast);
  }

  if (ranges.length === 0) {
    return code;
  }

  let result = code;
  let previousStart = code.length + 1;
  for (const { start, end } of ranges.sort((a, b) => b.start - a.start)) {
    if (end > previousStart) {
      continue;
    }
    result = result.slice(0, start) + result.slice(end);
    previousStart = start;
  }
  return result;
}

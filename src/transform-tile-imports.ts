import type {
  Program,
  ImportDeclaration,
  ImportSpecifier,
  ImportNamespaceSpecifier,
  Literal,
  Identifier,
} from 'estree';
import type { AST } from 'svelte/compiler';
import { walk } from 'zimmerframe';

type ImportKind = 'type' | 'value';

interface SvelteImportSpecifier extends ImportSpecifier {
  importKind?: ImportKind;
}

interface SvelteImportDeclaration extends ImportDeclaration {
  importKind?: ImportKind;
}

type CollectedSpecifier =
  | {
      type: 'ImportSpecifier';
      imported: Identifier | Literal;
      local: Identifier;
      importKind: ImportKind;
    }
  | {
      type: 'ImportNamespaceSpecifier';
      local: Identifier;
      importKind: ImportKind;
    };

function importKindOf(node: object): ImportKind | undefined {
  if ('importKind' in node) {
    const kind = node.importKind;
    if (kind === 'type' || kind === 'value') {
      return kind;
    }
  }
  return undefined;
}

export function transformTileImports(ast: Program): Program {
  const libImportSpecifiers: CollectedSpecifier[] = [];
  const nodesToRemove = new Set<object>();
  let firstLibImportIndex = -1;

  walk<AST.SvelteNode, null>(ast, null, {
    ImportDeclaration(node: SvelteImportDeclaration) {
      if (typeof node.source.value !== 'string') {
        return;
      }
      const source = node.source.value;

      if (source.startsWith('#lib/shared/')) {
        const newSource = source
          .replace('#lib', 'svelte-tiler')
          .replace(/\.js$/, '');

        node.source.value = newSource;
        if (node.source.raw) {
          node.source.raw = `'${newSource}'`;
        }
      } else if (source.startsWith('#lib/')) {
        if (firstLibImportIndex === -1) {
          firstLibImportIndex = ast.body.indexOf(node);
        }

        const isTypeImport = importKindOf(node) === 'type';

        for (const spec of node.specifiers) {
          if (spec.type === 'ImportDefaultSpecifier') {
            libImportSpecifiers.push({
              type: 'ImportSpecifier',
              imported: {
                type: 'Identifier',
                name: spec.local.name,
              },
              local: {
                type: 'Identifier',
                name: spec.local.name,
              },
              importKind: isTypeImport ? 'type' : 'value',
            });
          } else if (spec.type === 'ImportSpecifier') {
            libImportSpecifiers.push({
              type: 'ImportSpecifier',
              imported: spec.imported,
              local: spec.local,
              importKind: isTypeImport
                ? 'type'
                : (importKindOf(spec) ?? 'value'),
            });
          } else if (spec.type === 'ImportNamespaceSpecifier') {
            libImportSpecifiers.push({
              type: 'ImportNamespaceSpecifier',
              local: spec.local,
              importKind: isTypeImport ? 'type' : 'value',
            });
          }
        }

        nodesToRemove.add(node);
      }
    },
  });

  ast.body = ast.body.filter((node) => !nodesToRemove.has(node));

  if (libImportSpecifiers.length > 0) {
    const typeSpecs: SvelteImportSpecifier[] = [];
    const valueSpecs: (ImportSpecifier | ImportNamespaceSpecifier)[] = [];

    for (const spec of libImportSpecifiers) {
      if (spec.type === 'ImportNamespaceSpecifier') {
        valueSpecs.push({
          type: 'ImportNamespaceSpecifier',
          local: spec.local,
        });
        continue;
      }

      const specifier: ImportSpecifier = {
        type: 'ImportSpecifier',
        imported: spec.imported,
        local: spec.local,
      };

      if (spec.importKind === 'type') {
        typeSpecs.push({
          ...specifier,
          importKind: 'type',
        });
      } else {
        valueSpecs.push(specifier);
      }
    }

    const allSpecifiers = [...valueSpecs, ...typeSpecs];

    const combinedImport: ImportDeclaration = {
      type: 'ImportDeclaration',
      specifiers: allSpecifiers,
      attributes: [],
      source: {
        type: 'Literal',
        value: 'svelte-tiler',
        raw: "'svelte-tiler'",
      },
    };

    let insertIndex = firstLibImportIndex;

    let removedBefore = 0;
    for (let i = 0; i < firstLibImportIndex; i++) {
      if (nodesToRemove.has(ast.body[i])) {
        removedBefore++;
      }
    }
    insertIndex -= removedBefore;

    ast.body.splice(insertIndex, 0, combinedImport);
  }

  return ast;
}

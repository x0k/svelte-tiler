import { readFile } from 'fs/promises';
import * as path from 'path';

import diff from '@shikijs/langs/diff';
import json from '@shikijs/langs/json';
import shellscript from '@shikijs/langs/shellscript';
import svelte from '@shikijs/langs/svelte';
import ts from '@shikijs/langs/typescript';
import monokai from '@shikijs/themes/monokai';
import vitesseDark from '@shikijs/themes/vitesse-dark';
import { Marked } from 'marked';
import markedAlert from 'marked-alert';
import { format } from 'oxfmt';
import { createHighlighterCoreSync } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import { parse, print } from 'svelte/compiler';
import type { Plugin } from 'vite';

import { transformTileImports } from './transform-tile-imports.ts';

type ThemeName = 'monokai' | 'vitesse-dark';

function themeFromQuery(query: URLSearchParams): ThemeName {
  return query.get('theme') === 'vitesse-dark' ? 'vitesse-dark' : 'monokai';
}

const shiki = createHighlighterCoreSync({
  themes: [monokai, vitesseDark],
  langs: [ts, svelte, shellscript, json, diff],
  engine: createJavaScriptRegexEngine(),
});

function createMarked(theme: ThemeName) {
  const instance = new Marked();
  instance.use(markedAlert()).use({
    renderer: {
      code({ text, lang }) {
        return shiki.codeToHtml(text, {
          lang: lang ?? 'text',
          theme,
        });
      },
    },
  });
  return instance;
}

const markedByTheme: Record<ThemeName, Marked> = {
  monokai: createMarked('monokai'),
  'vitesse-dark': createMarked('vitesse-dark'),
};

export function shikiImport(): Plugin {
  const virtualModulePrefix = '\0shiki:';
  return {
    name: 'vite-plugin-shiki-import',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.startsWith(virtualModulePrefix)) {
        return source;
      }
      const queryIndex = source.indexOf('?');
      if (queryIndex >= 0) {
        const query = new URLSearchParams(source.slice(queryIndex + 1));
        if (query.has('shiki')) {
          let sourcePath = source.slice(0, queryIndex);
          if (
            importer &&
            (sourcePath.startsWith('./') || sourcePath.startsWith('../'))
          ) {
            sourcePath = path.resolve(path.dirname(importer), sourcePath);
          }
          const theme = themeFromQuery(query);
          return `${virtualModulePrefix}${sourcePath}.shiki.${theme}.js`;
        }
      }
      return null;
    },
    async load(id) {
      if (!id.startsWith(virtualModulePrefix)) {
        return null;
      }
      const raw = id.slice(virtualModulePrefix.length, -'.js'.length);
      const marker = '.shiki.';
      const markerIndex = raw.lastIndexOf(marker);
      if (markerIndex < 0) return null;
      const filePath = raw.slice(0, markerIndex);
      const theme = raw.slice(markerIndex + marker.length) as ThemeName;
      try {
        let code = await readFile(filePath, 'utf-8');
        const ext = filePath.split('.').pop();
        const langMap: Record<string, string> = {
          ts: 'typescript',
          svelte: 'svelte',
          json: 'json',
        };
        const lang = ext && langMap[ext];
        if (!lang) {
          throw new Error(`invalid lang detected: "${ext}"`);
        }
        if (lang === 'svelte' && filePath.includes('/src/examples/')) {
          code = fixImportsAndStyles(code);
        }
        // if (lang === 'svelte' && filePath.includes('/src/lib/tiles/')) {
        //   code = await fixTileImports(code);
        // }
        const highlighted = shiki.codeToHtml(code, {
          lang,
          theme,
        });
        return `export default ${JSON.stringify(highlighted)};`;
      } catch (error) {
        this.error(`Failed to highlight file: ${filePath}\n${error}`);
      }
    },
  };
}

export function exampleImport(): Plugin {
  const virtualModulePrefix = '\0example:';
  return {
    name: 'vite-plugin-example-import',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.startsWith(virtualModulePrefix)) {
        return source;
      }
      if (source.endsWith('?example')) {
        const [sourcePath] = source.split('?');
        if (
          importer &&
          (sourcePath.startsWith('./') || sourcePath.startsWith('../'))
        ) {
          source = path.resolve(path.dirname(importer), sourcePath);
        }
        return `${virtualModulePrefix}${source}.example.js`;
      }
      return null;
    },
    async load(id) {
      if (!id.startsWith(virtualModulePrefix)) {
        return null;
      }
      const filePath = id.slice(virtualModulePrefix.length, -11);
      try {
        const content = await readFile(filePath, 'utf-8');
        const fixed = await (
          filePath.includes('lib/tiles/') ? fixTileImports : fixImportsAndStyles
        )(content);
        return `export default ${JSON.stringify(fixed)};`;
      } catch (error) {
        this.error(`Failed to fix example file: ${filePath}\n${error}`);
      }
    },
  };
}

export function markedImport(): Plugin {
  return {
    name: 'vite-plugin-marked-import',
    enforce: 'pre',
    async load(id) {
      const queryIndex = id.indexOf('?');
      if (queryIndex < 0) {
        return null;
      }
      const query = new URLSearchParams(id.slice(queryIndex + 1));
      if (!query.has('marked')) {
        return null;
      }
      const filePath = id.slice(0, queryIndex);
      try {
        const content = await readFile(filePath, 'utf-8');
        const parsed =
          await markedByTheme[themeFromQuery(query)].parse(content);
        return `export default ${JSON.stringify(parsed)};`;
      } catch (error) {
        this.error(`Failed to highlight file: ${filePath}\n${error}`);
      }
    },
  };
}

function fixImportsAndStyles(code: string): string {
  return code
    .replaceAll('#lib', 'svelte-tiler')
    .replaceAll('/index.js', '')
    .replaceAll('.js', '')
    .replaceAll(':global .example', ':global');
}

async function fixTileImports(code: string): Promise<string> {
  const ast = parse(code, { modern: true });
  if (ast.module) {
    ast.module.content = transformTileImports(ast.module.content);
  }
  if (ast.instance) {
    ast.instance.content = transformTileImports(ast.instance.content);
  }
  const transformed = print(ast).code.replace('../model.js', 'svelte-tiler');
  const formatted = await format('tile.svelte', transformed, {
    useTabs: false,
    singleQuote: true,
    trailingComma: 'es5',
    printWidth: 80,
    svelte: {},
  });
  if (formatted.errors.length > 0) {
    throw new Error(formatted.errors.map((error) => error.message).join('\n'));
  }
  return formatted.code;
}

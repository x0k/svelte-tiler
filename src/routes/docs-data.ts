import type { Component } from 'svelte';

import { getFileExtension } from './file-tree.ts';

export const files = Object.assign(
  import.meta.glob(['./docs/*', './*.md'], {
    base: '../../',
    import: 'default',
    query: '?marked',
  }),
  import.meta.glob(['./lib/**/*', './examples/*.svelte'], {
    base: '../',
    import: 'default',
    query: '?shiki',
  }),
  import.meta.glob('./package.json', {
    base: '../../',
    import: 'default',
    query: '?shiki',
  })
);

export const freecadFiles = Object.assign(
  import.meta.glob(['./docs/*', './*.md'], {
    base: '../../',
    import: 'default',
    query: '?marked&theme=vitesse-dark',
  }),
  import.meta.glob(['./lib/**/*', './examples/*.svelte'], {
    base: '../',
    import: 'default',
    query: '?shiki&theme=vitesse-dark',
  }),
  import.meta.glob('./package.json', {
    base: '../../',
    import: 'default',
    query: '?shiki&theme=vitesse-dark',
  })
);

export const examples = import.meta.glob('./examples/*', {
  base: '../',
  import: 'default',
}) as Record<string, () => Promise<Component>>;

export const exampleContents = import.meta.glob(
  ['./examples/*', './lib/tiles/*.svelte'],
  {
    base: '../',
    import: 'default',
    query: '?example',
  }
) as Record<string, () => Promise<string>>;

export function isExamplePath(path: string) {
  return path.startsWith('./examples/') && getFileExtension(path) === 'svelte';
}

export function isTilePath(path: string) {
  return path.startsWith('./lib/tiles/');
}

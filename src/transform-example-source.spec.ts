import { describe, expect, test } from 'vitest';

import { removeTilesNamespace } from './transform-example-source.ts';

const template = (definitions: string) => `<script lang="ts">
  import * as tiles from './tiles.js';
  const x = 1;
</script>

<Tiler definitions=${definitions} />
`;

describe('removeTilesNamespace', () => {
  test('removes the tiles import and matching spread', () => {
    expect(removeTilesNamespace(template('{{ ...tiles, leaf: Leaf }}'))).toBe(
      `<script lang="ts">
  const x = 1;
</script>

<Tiler definitions={{ leaf: Leaf }} />
`
    );
  });

  test('removes a trailing spread and leaves other spreads intact', () => {
    expect(removeTilesNamespace(template('{{ leaf: Leaf, ...tiles }}'))).toBe(
      `<script lang="ts">
  const x = 1;
</script>

<Tiler definitions={{ leaf: Leaf }} />
`
    );
    expect(
      removeTilesNamespace(template('{{ ...other, ...tiles, leaf: Leaf }}'))
    ).toBe(
      `<script lang="ts">
  const x = 1;
</script>

<Tiler definitions={{ ...other, leaf: Leaf }} />
`
    );
  });

  test('does not require a specific binding name or spread position', () => {
    const source = `<script lang="ts">
  import * as helpers from './tiles.js';
</script>

<Tiler definitions={{ a: 1, ...helpers, b: 2 }} />
`;
    expect(removeTilesNamespace(source)).toBe(`<script lang="ts">
</script>

<Tiler definitions={{ a: 1, b: 2 }} />
`);
  });
});

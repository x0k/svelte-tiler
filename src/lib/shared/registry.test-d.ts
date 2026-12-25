import { expectTypeOf, test } from 'vitest';

import { fromConstant, fromRecord, type Registry } from './registry.js';

test('fromConstant returns a string-keyed registry', () => {
  expectTypeOf(fromConstant('value')).toEqualTypeOf<Registry<string, string>>();
});

test('fromRecord preserves record keys and values', () => {
  expectTypeOf(fromRecord({ first: 1, second: 'two' })).toEqualTypeOf<
    Registry<'first' | 'second', number | string>
  >();
});

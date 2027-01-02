import { given, then, when } from 'test-fns';

import { asKeysAbsent } from './asKeysAbsent';

describe('asKeysAbsent', () => {
  const TEST_CASES: Array<{
    description: string;
    given: { before: Record<string, unknown>; after: Record<string, unknown> };
    expect: { output: string[] };
  }> = [
    {
      description: 'a key that after lacks is named',
      given: { before: { a: 1, b: 2 }, after: { a: 1 } },
      expect: { output: ['b'] },
    },
    {
      description: 'no key is absent where after has each',
      given: { before: { a: 1 }, after: { a: 2, z: 3 } },
      expect: { output: [] },
    },
    {
      description: 'every key is absent from an empty object',
      given: { before: { a: 1, b: 2 }, after: {} },
      expect: { output: ['a', 'b'] },
    },
    {
      description:
        'a key named like a prototype member is judged by the object alone',
      given: { before: { toString: 1 }, after: {} },
      expect: { output: ['toString'] },
    },
  ];

  given('[case1] two objects', () => {
    TEST_CASES.forEach((thisCase) =>
      when(`[t0] ${thisCase.description}`, () => {
        then('the keys absent are those of before that after lacks', () => {
          expect(asKeysAbsent(thisCase.given)).toEqual(thisCase.expect.output);
        });
      }),
    );
  });
});

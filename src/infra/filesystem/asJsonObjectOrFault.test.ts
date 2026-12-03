import { given, then, when } from 'test-fns';

import { asJsonObjectOrFault } from './asJsonObjectOrFault';

const TEST_CASES = [
  {
    description: 'an object parses ok',
    text: '{"email":"a@example.com"}',
    expect: { status: 'ok', value: { email: 'a@example.com' } },
  },
  {
    description: 'a truncated file is a fault, named by its syntax error',
    text: '{"email":',
    expect: { status: 'fault' },
  },
  {
    description: 'a null is a fault, never an empty object',
    text: 'null',
    expect: { status: 'fault', reason: 'the json is not an object' },
  },
  {
    description: 'an array is a fault',
    text: '[]',
    expect: { status: 'fault', reason: 'the json is not an object' },
  },
];

describe('asJsonObjectOrFault', () => {
  TEST_CASES.map((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      when('[t0] the text is cast', () => {
        then('it yields the expected status', () => {
          const result = asJsonObjectOrFault({ text: thisCase.text });
          expect(result).toMatchObject(thisCase.expect);
        });
      });
    }),
  );

  given('[case5] a truncated file', () => {
    when('[t0] the text is cast', () => {
      then('the reason names the syntax error', () => {
        const result = asJsonObjectOrFault({ text: '{"email":' });
        expect(result.status === 'fault' ? result.reason : null).toContain(
          'SyntaxError',
        );
      });
    });
  });
});

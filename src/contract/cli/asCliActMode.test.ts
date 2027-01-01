import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { asCliActMode } from './asCliActMode';

describe('asCliActMode', () => {
  given('[case1] a mode that is plan, apply, or not said', () => {
    const CASES: { raw: string | undefined; expect: 'plan' | 'apply' }[] = [
      { raw: undefined, expect: 'plan' },
      { raw: 'plan', expect: 'plan' },
      { raw: 'apply', expect: 'apply' },
    ];

    CASES.forEach((thisCase, index) =>
      when(`[t${index}] it is ${thisCase.raw ?? 'not said'}`, () => {
        then(`it is ${thisCase.expect}`, () => {
          expect(asCliActMode({ raw: thisCase.raw })).toEqual(thisCase.expect);
        });
      }),
    );
  });

  given('[case2] a mode that is neither', () => {
    when('[t0] it is asked', () => {
      then('it is refused, with the two it may be', async () => {
        const error = await getError(async () => asCliActMode({ raw: 'now' }));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('unknown --mode "now"');
        expect(error.message).toContain('--mode plan');
        expect(error.message).toContain('--mode apply');
      });
    });
  });
});

import { getError, MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { loadBrainTokenCounter } from './loadBrainTokenCounter';

describe('loadBrainTokenCounter', () => {
  given('a loader that returns a counter', () => {
    when('[t0] the load runs', () => {
      then('it returns the counter unchanged', () => {
        const counter = () => ({ chars: 3, tokens: 1 });
        expect(loadBrainTokenCounter({ via: () => counter })).toBe(counter);
      });
    });
  });

  given('a loader whose module will not resolve', () => {
    when('[t1] the load runs', () => {
      then('a MalfunctionError names the module and the fix', () => {
        const error = getError(() =>
          loadBrainTokenCounter({
            via: () => {
              throw new Error("Cannot find module 'js-tiktoken'");
            },
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('js-tiktoken could not be loaded');
        expect(JSON.stringify(error)).toContain('pnpm install');
        expect(error).toHaveProperty(
          'cause',
          new Error("Cannot find module 'js-tiktoken'"),
        );
      });
    });
  });

  given('a loader that throws a non-Error with a not-found message', () => {
    when('[t3] the load runs, as bun may throw a ResolveMessage', () => {
      then('a MalfunctionError still names the fix', () => {
        const error = getError(() =>
          loadBrainTokenCounter({
            via: () => {
              throw {
                message: "Cannot find package 'js-tiktoken' from '/x/y.js'",
              };
            },
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(JSON.stringify(error)).toContain('pnpm install');
      });
    });
  });

  given('a loader whose error carries the node not-found code', () => {
    when('[t4] the message names js-tiktoken with no not-found words', () => {
      then('the code alone marks it as absent', () => {
        const absent = Object.assign(new Error('js-tiktoken absent'), {
          code: 'MODULE_NOT_FOUND',
        });
        const error = getError(() =>
          loadBrainTokenCounter({
            via: () => {
              throw absent;
            },
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error).toHaveProperty('cause', absent);
      });
    });
  });

  given('a loader that fails to find some other module', () => {
    when('[t5] the load runs', () => {
      then('the error rethrows unchanged, with no install hint', () => {
        const other = Object.assign(new Error("Cannot find module './rank'"), {
          code: 'MODULE_NOT_FOUND',
        });
        const error = getError(() =>
          loadBrainTokenCounter({
            via: () => {
              throw other;
            },
          }),
        );
        expect(error).toBe(other);
      });
    });
  });

  given('a loader that fails for another reason', () => {
    when('[t2] the load runs', () => {
      then('the error rethrows unchanged', () => {
        const defect = new Error('rank table is corrupt');
        const error = getError(() =>
          loadBrainTokenCounter({
            via: () => {
              throw defect;
            },
          }),
        );
        expect(error).toBe(defect);
      });
    });
  });
});

import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { asCloneRef } from './asCloneRef';

const A_UUID = '7f3a1b2c-0d4e-4f6a-8b9c-1d2e3f4a5b6c';

describe('asCloneRef', () => {
  given('[case1] a slug address', () => {
    when('[t0] via the @: sigil', () => {
      then('it parses as a slug ref', () => {
        expect(asCloneRef({ raw: '@:driver' })).toEqual({
          by: 'slug',
          slug: 'driver',
        });
      });
    });

    when('[t1] via the clone:// uri', () => {
      then('it parses as a slug ref', () => {
        expect(asCloneRef({ raw: 'clone://driver' })).toEqual({
          by: 'slug',
          slug: 'driver',
        });
      });
    });
  });

  given('[case2] a serial address', () => {
    when('[t0] a uuid-shaped body', () => {
      then('it parses as a serial ref (primary)', () => {
        expect(asCloneRef({ raw: `@:${A_UUID}` })).toEqual({
          by: 'serial',
          serial: A_UUID,
        });
      });
    });
  });

  given('[case3] the WRONG grain — an actor address', () => {
    when('[t0] a bare @<actor>', () => {
      then('it fails loud and names the @: fix', async () => {
        const error = await getError(() => asCloneRef({ raw: '@mechanic' }));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('@:mechanic');
      });

      then(
        'it carries the fix in the metadata hint (for --output json)',
        async () => {
          // a machine consumer reads metadata.hint (asCliErrorJson), never the prose
          const error = await getError(() => asCloneRef({ raw: '@mechanic' }));
          expect(error).toMatchObject({
            metadata: { hint: `use '@:mechanic'` },
          });
        },
      );
    });
  });

  given('[case4] a dropped sigil', () => {
    when('[t0] a bare body with no @:', () => {
      then('it fails loud and names the @: fix', async () => {
        const error = await getError(() => asCloneRef({ raw: 'driver' }));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('@:driver');
      });

      then(
        'it carries the fix in the metadata hint (for --output json)',
        async () => {
          const error = await getError(() => asCloneRef({ raw: 'driver' }));
          expect(error).toMatchObject({ metadata: { hint: `use '@:driver'` } });
        },
      );
    });
  });

  given('[case5] the clone this process runs in', () => {
    when('[t0] `@self`, `@:self`, or `clone://self`', () => {
      then('each parses as the self ref', () => {
        expect(asCloneRef({ raw: '@self' })).toEqual({ by: 'self' });
        expect(asCloneRef({ raw: '@:self' })).toEqual({ by: 'self' });
        expect(asCloneRef({ raw: 'clone://self' })).toEqual({ by: 'self' });
      });
    });

    when('[t1] `@me`, a self word that is no address', () => {
      then('it fails loud and names `@self`, never `@:me`', async () => {
        const error = await getError(() => asCloneRef({ raw: '@me' }));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          `'@me' is not an address; the clone this process runs in is '@self'`,
        );
        expect(error.message).not.toContain('@:me');
        expect(error).toMatchObject({ metadata: { hint: `use '@self'` } });
      });
    });

    when('[t2] a bare `self`, the self word with no sigil', () => {
      then('it fails loud and names `@self`, never `@:self`', async () => {
        const error = await getError(() => asCloneRef({ raw: 'self' }));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          `'self' is not an address; the clone this process runs in is '@self'`,
        );
        expect(error.message).not.toContain('@:self');
        expect(error).toMatchObject({ metadata: { hint: `use '@self'` } });
      });
    });
  });

  given('[case6] an empty body', () => {
    when('[t0] just the @: sigil', () => {
      then('it fails loud with a metadata hint', async () => {
        const error = await getError(() => asCloneRef({ raw: '@:' }));
        expect(error).toBeInstanceOf(ConstraintError);
        // the hint names how to fix an empty address, for a machine consumer
        expect(error).toMatchObject({
          metadata: {
            hint: "name a clone after the @: sigil, e.g. '@:driver' or '@:reviewer'",
          },
        });
      });
    });
  });

  given('[case7] a body no safe slug may carry', () => {
    when('[t0] a path hop, a bad charset, or a dash first', () => {
      ['@:../x', '@:a/b', '@:Driver', '@:-x', 'clone://../../x'].forEach(
        (raw) =>
          then(
            `'${raw}' is refused at the parse, never read as a slug`,
            async () => {
              const error = await getError(() => asCloneRef({ raw }));
              expect(error).toBeInstanceOf(ConstraintError);
              expect(error.message).toContain('is not a safe handle');
            },
          ),
      );
    });

    when('[t1] the unsafe body rides an actor sigil or a dropped sigil', () => {
      ['@Driver', '@repo=ambient', '@hash=9c1e', 'driver!', 'my slug'].forEach(
        (raw) =>
          then(
            `'${raw}' is refused, and no dead '@:' form is suggested`,
            async () => {
              const error = await getError(() => asCloneRef({ raw }));
              expect(error).toBeInstanceOf(ConstraintError);
              expect(error.message).toContain('lowercase letters, digits');
              expect(error.message).not.toContain('did you mean');
              expect(error).toMatchObject({
                metadata: {
                  hint: "use lowercase letters, digits, and - . _ after the @: sigil, e.g. '@:driver'",
                },
              });
            },
          ),
      );
    });
  });

  given('[case8] an actor sigil with no body', () => {
    when('[t0] `@` or `actor://` alone', () => {
      ['@', 'actor://'].forEach((raw) =>
        then(`'${raw}' fails loud, and suggests no bare '@:'`, async () => {
          const error = await getError(() => asCloneRef({ raw }));
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('names no clone');
          expect(error.message).not.toContain("'@:'?");
          expect(error).toMatchObject({
            metadata: {
              hint: "name a clone after the @: sigil, e.g. '@:driver' or '@:reviewer'",
            },
          });
        }),
      );
    });
  });

  given('[case9] every refusal of the parser', () => {
    // one input per refusal branch: self words, actor grain, dropped sigil, each empty body,
    // and each unsafe body (which has no `@:` form to suggest, so its hint names the charset)
    const REFUSED = [
      '@me',
      'self',
      '@driver',
      'actor://driver',
      'driver',
      '@:',
      '@',
      'actor://',
      '@:Driver',
      '@Driver',
      '@repo=ambient',
      'driver!',
    ];

    when('[t0] its hint names an address', () => {
      REFUSED.forEach((raw) =>
        then(
          `the address the '${raw}' hint names parses with no throw`,
          async () => {
            const error = await getError(() => asCloneRef({ raw }));
            expect(error).toBeInstanceOf(ConstraintError);
            const hint =
              error instanceof ConstraintError
                ? String(error.metadata?.hint ?? '')
                : '';
            const suggested = Array.from(
              hint.matchAll(/'([^']+)'/g),
              (found) => found[1] ?? '',
            );
            expect(suggested.length).toBeGreaterThan(0);
            suggested.forEach((address) =>
              expect(() => asCloneRef({ raw: address })).not.toThrow(),
            );
          },
        ),
      );
    });
  });
});

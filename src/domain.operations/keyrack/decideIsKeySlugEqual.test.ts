import { given, then, when } from 'test-fns';

import { decideIsKeySlugEqual } from './decideIsKeySlugEqual';

describe('decideIsKeySlugEqual', () => {
  given('[case1] exact match', () => {
    when('[t0] slugs are identical', () => {
      then('returns true', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'org.test.API_KEY',
            proposed: 'org.test.API_KEY',
          }),
        ).toBe(true);
      });
    });
  });

  given('[case2] env=all fallback', () => {
    when('[t0] proposed is env=all version of desired', () => {
      then('returns true', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'org.test.API_KEY',
            proposed: 'org.all.API_KEY',
          }),
        ).toBe(true);
      });
    });

    when('[t1] desired is env=prod', () => {
      then('env=all fallback works', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'org.prod.API_KEY',
            proposed: 'org.all.API_KEY',
          }),
        ).toBe(true);
      });
    });

    when('[t2] key name contains dots', () => {
      then('fallback handles dotted key names', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'org.test.AWS.PROFILE.NAME',
            proposed: 'org.all.AWS.PROFILE.NAME',
          }),
        ).toBe(true);
      });
    });
  });

  given('[case3] no match', () => {
    when('[t0] different key names', () => {
      then('returns false', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'org.test.API_KEY',
            proposed: 'org.test.OTHER_KEY',
          }),
        ).toBe(false);
      });
    });

    when('[t1] different orgs', () => {
      then('returns false', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'org1.test.API_KEY',
            proposed: 'org2.test.API_KEY',
          }),
        ).toBe(false);
      });
    });

    when('[t2] env=all cannot match specific env request in reverse', () => {
      then('returns false', () => {
        // if desired is env=all, proposed env=test does NOT satisfy it
        expect(
          decideIsKeySlugEqual({
            desired: 'org.all.API_KEY',
            proposed: 'org.test.API_KEY',
          }),
        ).toBe(false);
      });
    });
  });

  given('[case4] an org demand, answered by an @all key', () => {
    when('[t0] proposed is the org=@all twin at the same env', () => {
      then('returns true', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'ahbode.test.OPENROUTER_API_KEY',
            proposed: '@all.test.OPENROUTER_API_KEY',
          }),
        ).toBe(true);
      });
    });

    when('[t1] proposed is the org=@all, env=all twin', () => {
      then('returns true', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'ahbode.test.OPENROUTER_API_KEY',
            proposed: '@all.all.OPENROUTER_API_KEY',
          }),
        ).toBe(true);
      });
    });

    when('[t2] proposed is @all at another env', () => {
      then('returns false', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'ahbode.test.OPENROUTER_API_KEY',
            proposed: '@all.prod.OPENROUTER_API_KEY',
          }),
        ).toBe(false);
      });
    });

    when('[t3] proposed is @all under another key name', () => {
      then('returns false', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'ahbode.test.OPENROUTER_API_KEY',
            proposed: '@all.test.ANTHROPIC_API_KEY',
          }),
        ).toBe(false);
      });
    });
  });

  given('[case5] an @all demand', () => {
    when('[t0] proposed is a real org key of the same name', () => {
      then('returns false — @all covers orgs, never the reverse', () => {
        expect(
          decideIsKeySlugEqual({
            desired: '@all.test.OPENROUTER_API_KEY',
            proposed: 'ahbode.test.OPENROUTER_API_KEY',
          }),
        ).toBe(false);
      });
    });

    when('[t1] proposed is its env=all twin', () => {
      then('returns true, unchanged', () => {
        expect(
          decideIsKeySlugEqual({
            desired: '@all.test.OPENROUTER_API_KEY',
            proposed: '@all.all.OPENROUTER_API_KEY',
          }),
        ).toBe(true);
      });
    });
  });

  given('[case6] malformed slugs', () => {
    when('[t0] slug has fewer than 3 parts', () => {
      then('still handles gracefully (no fallback)', () => {
        expect(
          decideIsKeySlugEqual({
            desired: 'simple',
            proposed: 'simple',
          }),
        ).toBe(true);

        expect(
          decideIsKeySlugEqual({
            desired: 'simple',
            proposed: 'other',
          }),
        ).toBe(false);
      });
    });
  });
});

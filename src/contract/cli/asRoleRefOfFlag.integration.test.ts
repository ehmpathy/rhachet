import { getError } from 'helpful-errors';
import { genTempDir, given, then, when } from 'test-fns';

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { asRoleRefOfFlag } from './asRoleRefOfFlag';

describe('asRoleRefOfFlag', () => {
  given('[case1] a tree with two roles of one name, and one of its own', () => {
    const gitroot = genTempDir({ slug: 'role-of-flag' });
    for (const role of [
      'repo=.this/role=tides',
      'repo=reefco/role=surfer',
      'repo=surfshop/role=surfer',
      'repo=surfshop/role=waxer',
    ])
      mkdirSync(join(gitroot, '.agent', role), { recursive: true });
    const read = (raw: string | undefined, scope: 'tree' | 'grove' = 'tree') =>
      asRoleRefOfFlag({ raw, scope }, { gitroot });

    when('[t0] the flag leads to one role', () => {
      then('it is that one, by its bare name or its whole one', () => {
        expect(read('waxer')).toEqual({ repo: 'surfshop', role: 'waxer' });
        expect(read('tides')).toEqual({ repo: '.this', role: 'tides' });
        expect(read('reefco/surfer')).toEqual({
          repo: 'reefco',
          role: 'surfer',
        });
      });
    });

    when('[t1] the flag is left out', () => {
      then('it is null', () => {
        expect(read(undefined)).toEqual(null);
      });
    });

    when('[t2] two repos have a role of that name', () => {
      then('it is refused, and says how to name one', async () => {
        const error = await getError(async () => read('surfer'));
        expect(error.message).toContain(
          '2 repos here have a role named "surfer"',
        );
        expect(error.message).toMatchSnapshot();
      });
    });

    when('[t3] no role has that name', () => {
      then(
        'it is refused with the near ones, bare or whole as typed',
        async () => {
          const bare = await getError(async () => read('waxr'));
          expect(bare.message).toContain('no role here is named "waxr"');
          expect(bare.message).toMatchSnapshot();
          const whole = await getError(async () => read('surfshop/waxr'));
          expect(whole.message).toContain('surfshop/waxer');
          expect(whole.message).toMatchSnapshot();
        },
      );
    });

    when('[t4] the grove is asked of', () => {
      then('a whole name is taken, though no such role is linked here', () => {
        expect(read('peerco/diver', 'grove')).toEqual({
          repo: 'peerco',
          role: 'diver',
        });
      });
    });
  });
});

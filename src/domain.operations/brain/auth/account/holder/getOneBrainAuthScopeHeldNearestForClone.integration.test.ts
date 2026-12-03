import { genTempDir, given, then, when } from 'test-fns';

import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getOneBrainAuthScopeFromInput } from './getOneBrainAuthScopeFromInput';
import { getOneBrainAuthScopeHeldNearestForClone } from './getOneBrainAuthScopeHeldNearestForClone';
import { isBrainAuthScopeSame } from './isBrainAuthScopeSame';
import { setBrainAuthHolder } from './setBrainAuthHolder';

/**
 * .what = whether a `use` reaches a live clone: its next spawn reads the moved scope first
 * .why = case=4 [t0], case=7 — `use --scope @:driver2` must name driver2 alone, and `use --scope
 *   grove` must not name a clone that a nearer holder keeps on its own account
 */
describe('getOneBrainAuthScopeHeldNearestForClone', () => {
  given(
    '[case1] a checkout with a grove holder, a tree holder, and a clone holder for driver2',
    () => {
      const home = genTempDir({ slug: 'brains-auth-nearest-clone-home' });
      const cwd = genTempDir({
        slug: 'brains-auth-nearest-clone-tree',
        git: true,
      });
      const grove = getOneBrainAuthScopeFromInput({ scope: 'grove', cwd });
      const tree = getOneBrainAuthScopeFromInput({ scope: 'tree', cwd });
      const driver2 = getOneBrainAuthScopeFromInput({
        scope: '@:driver2',
        cwd,
      });
      const write = (scope: BrainAuthScope, email: string) =>
        setBrainAuthHolder({
          home,
          brain: 'claude',
          holder: new BrainAuthHolder({ scope, email, token: `tok-${email}` }),
        });
      const reaches = (input: {
        clone: { serial: string; slug: string | null };
        scope: BrainAuthScope;
      }) => {
        const nearest = getOneBrainAuthScopeHeldNearestForClone({
          home,
          brain: 'claude',
          cwd,
          clone: input.clone,
        });
        return (
          !!nearest && isBrainAuthScopeSame({ a: nearest, b: input.scope })
        );
      };
      const cloneDriver2 = { serial: 'serial-2', slug: 'driver2' };
      const cloneDriver3 = { serial: 'serial-3', slug: 'driver3' };
      beforeAll(() => {
        write(grove, 'a@example.com');
        write(tree, 'b@example.com');
        write(driver2, 'c@example.com');
      });

      when('[t0] the clone scope @:driver2 is asked', () => {
        then('it reaches driver2', () => {
          expect(reaches({ clone: cloneDriver2, scope: driver2 })).toBe(true);
        });
        then('it does not reach a peer clone of another slug', () => {
          expect(reaches({ clone: cloneDriver3, scope: driver2 })).toBe(false);
        });
      });

      when('[t1] the tree scope is asked', () => {
        then('it reaches a clone with no clone holder', () => {
          expect(reaches({ clone: cloneDriver3, scope: tree })).toBe(true);
        });
        then('it does not reach a clone with its own holder', () => {
          expect(reaches({ clone: cloneDriver2, scope: tree })).toBe(false);
        });
      });

      when('[t2] the grove scope is asked', () => {
        then(
          'it reaches no clone of this checkout, since the tree holder is nearer',
          () => {
            expect(reaches({ clone: cloneDriver3, scope: grove })).toBe(false);
            expect(reaches({ clone: cloneDriver2, scope: grove })).toBe(false);
          },
        );
      });

      when('[t3] a holder sits at the clone serial, not its slug', () => {
        const cloneUnnamed = { serial: 'serial-9', slug: null };
        beforeAll(() =>
          write(
            getOneBrainAuthScopeFromInput({ scope: '@:serial-9', cwd }),
            'd@example.com',
          ),
        );
        then('the serial scope reaches it', () => {
          expect(
            reaches({
              clone: cloneUnnamed,
              scope: getOneBrainAuthScopeFromInput({
                scope: '@:serial-9',
                cwd,
              }),
            }),
          ).toBe(true);
        });
      });
    },
  );

  given('[case2] a checkout with no holder at any scope', () => {
    const home = genTempDir({ slug: 'brains-auth-nearest-clone-none' });
    const cwd = genTempDir({
      slug: 'brains-auth-nearest-clone-bare',
      git: true,
    });

    when('[t0] a clone asks which scope it reads', () => {
      then('none: no scope holds an account', () => {
        expect(
          getOneBrainAuthScopeHeldNearestForClone({
            home,
            brain: 'claude',
            cwd,
            clone: { serial: 'serial-1', slug: 'driver1' },
          }),
        ).toEqual(null);
      });
    });
  });
});

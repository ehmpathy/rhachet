import { getError, given, then, when } from 'test-fns';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import { asRoleRefsOfActorExpanded } from './asRoleRefsOfActorExpanded';
import type { ActorExpanded } from './getActorExpanded';

const REFS_LINKED: RoleLinkRef[] = [
  { repo: 'ehmpathy', role: 'mechanic' },
  { repo: 'ehmpathy', role: 'architect' },
  { repo: 'bhrain', role: 'driver' },
];

const asExpanded = (input: { roles: string[] }): ActorExpanded => ({
  slug: 'crew',
  brain: 'claude',
  roles: input.roles,
  rolesVia: {},
  warnings: [],
});

describe('asRoleRefsOfActorExpanded', () => {
  given('[case1] no actor (no manifest)', () => {
    when('[t0] the refs are derived over package roles alone', () => {
      then('every linked package ref is the repo actor role set', () => {
        expect(
          asRoleRefsOfActorExpanded({
            refsLinked: REFS_LINKED,
            expanded: null,
          }),
        ).toEqual(REFS_LINKED);
      });
    });

    when('[t1] native roles are linked beside the package roles', () => {
      const refsLinked: RoleLinkRef[] = [
        { repo: '.this', role: 'keyrack' },
        { repo: '.this', role: 'any' },
        { repo: '.this', role: 'architect' },
        ...REFS_LINKED,
      ];
      // case=30: of the native roles only `.this/any` is ambient; the rest stay linked for a name
      then('of the native roles, `.this/any` alone is ambient', () => {
        expect(
          asRoleRefsOfActorExpanded({ refsLinked, expanded: null }),
        ).toEqual([{ repo: '.this', role: 'any' }, ...REFS_LINKED]);
      });
    });

    when('[t2] no `.this/any` is linked', () => {
      const refsLinked: RoleLinkRef[] = [
        { repo: '.this', role: 'keyrack' },
        ...REFS_LINKED,
      ];
      then('no native role is ambient; the package roles are', () => {
        expect(
          asRoleRefsOfActorExpanded({ refsLinked, expanded: null }),
        ).toEqual(REFS_LINKED);
      });
    });
  });

  given('[case1b] an actor whose roles name a native role', () => {
    when('[t0] the refs are derived', () => {
      then('the manifest alone makes the native role ambient', () => {
        const refsLinked: RoleLinkRef[] = [
          { repo: '.this', role: 'any' },
          { repo: '.this', role: 'keyrack' },
          ...REFS_LINKED,
        ];
        expect(
          asRoleRefsOfActorExpanded({
            refsLinked,
            expanded: asExpanded({ roles: ['.this/keyrack'] }),
          }),
        ).toEqual([{ repo: '.this', role: 'keyrack' }]);
      });
    });
  });

  given(
    '[case1c] an actor whose roles list `.this/any` beside package roles',
    () => {
      when('[t0] the refs are derived', () => {
        // #966 third test: a manifest that lists `.this/any` gives today's result alone
        then('the listed roles are ambient, and no other native role', () => {
          const refsLinked: RoleLinkRef[] = [
            { repo: '.this', role: 'any' },
            { repo: '.this', role: 'keyrack' },
            ...REFS_LINKED,
          ];
          expect(
            asRoleRefsOfActorExpanded({
              refsLinked,
              expanded: asExpanded({
                roles: ['.this/any', 'ehmpathy/mechanic', 'bhrain/driver'],
              }),
            }),
          ).toEqual([
            { repo: '.this', role: 'any' },
            { repo: 'ehmpathy', role: 'mechanic' },
            { repo: 'bhrain', role: 'driver' },
          ]);
        });
      });
    },
  );

  given('[case2] an actor whose every role is linked', () => {
    when('[t0] the refs are derived', () => {
      then('only the declared roles remain', () => {
        expect(
          asRoleRefsOfActorExpanded({
            refsLinked: REFS_LINKED,
            expanded: asExpanded({
              roles: ['ehmpathy/mechanic', 'bhrain/driver'],
            }),
          }),
        ).toEqual([
          { repo: 'ehmpathy', role: 'mechanic' },
          { repo: 'bhrain', role: 'driver' },
        ]);
      });
    });
  });

  given('[case3] an actor that declares a role not linked', () => {
    when('[t0] the refs are derived', () => {
      then('it is refused, names the role, and names `rhx init`', async () => {
        const error = await getError(() =>
          asRoleRefsOfActorExpanded({
            refsLinked: REFS_LINKED,
            expanded: asExpanded({
              roles: ['ehmpathy/mechanic', 'ehmpathy/ergonomist'],
            }),
          }),
        );
        expect(error.message).toContain(
          "@crew declares role 'ehmpathy/ergonomist', which is not linked",
        );
        expect(error.message).toContain('run `rhx init`');
      });
    });
  });
});

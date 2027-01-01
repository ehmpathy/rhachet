import { given, then, when } from 'test-fns';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import { asRoleSlugsOfRefsPinned } from './asRoleSlugsOfRefsPinned';

const REFS_LINKED: RoleLinkRef[] = [
  { repo: '.this', role: 'architect' },
  { repo: '.this', role: 'any' },
  { repo: 'ehmpathy', role: 'architect' },
  { repo: 'ehmpathy', role: 'mechanic' },
];

describe('asRoleSlugsOfRefsPinned', () => {
  given(
    '[case1] an ambient set that names every linked ref of each slug',
    () => {
      when('[t0] the slugs are cast', () => {
        then('each slug stays bare', () => {
          expect(
            asRoleSlugsOfRefsPinned({
              refs: REFS_LINKED,
              refsLinked: REFS_LINKED,
            }),
          ).toEqual(['architect', 'any', 'mechanic']);
        });
      });
    },
  );

  given(
    '[case2] a package role whose slug a `.this` role also ships, the `.this` role left out',
    () => {
      const refs: RoleLinkRef[] = [
        { repo: '.this', role: 'any' },
        { repo: 'ehmpathy', role: 'architect' },
        { repo: 'ehmpathy', role: 'mechanic' },
      ];
      when('[t0] the slugs are cast', () => {
        then('the shared slug is pinned as repo/role', () => {
          expect(
            asRoleSlugsOfRefsPinned({ refs, refsLinked: REFS_LINKED }),
          ).toEqual(['any', 'ehmpathy/architect', 'mechanic']);
        });
      });
    },
  );

  given('[case3] no linked ref outside the set shares a slug', () => {
    when('[t0] the slugs are cast', () => {
      then('every slug stays bare', () => {
        expect(
          asRoleSlugsOfRefsPinned({
            refs: [{ repo: 'ehmpathy', role: 'mechanic' }],
            refsLinked: REFS_LINKED,
          }),
        ).toEqual(['mechanic']);
      });
    });
  });
});

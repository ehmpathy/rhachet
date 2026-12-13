import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { getOneRepoActorRecordPath } from '@src/domain.operations/actor/repo/getOneRepoActorRecordPath';

import { dirname } from 'node:path';
import type { ActorExpanded } from './getActorExpanded';
import { getAllRepoActorRoleRefsOfExpanded } from './getAllRepoActorRoleRefsOfExpanded';

const refsLinked: RoleLinkRef[] = [
  { repo: '.this', role: 'any' },
  { repo: '.this', role: 'persona.carol' },
  { repo: '.this', role: 'persona.dave' },
  { repo: 'ehmpathy', role: 'mechanic' },
  { repo: 'bhrain', role: 'driver' },
];

/**
 * .what = a temp repo whose repo actor record names the given roles, curated
 */
const genRepoWithCuratedRecord = (input: {
  slug: string;
  roles: string[];
}): string => {
  const repoPath = genTempDir({ slug: input.slug });
  genSampleFileTree({
    dir: dirname(getOneRepoActorRecordPath({ repoPath })),
    files: {
      'actor.json': JSON.stringify({
        schemaVersion: 1,
        brain: 'claude',
        roles: input.roles,
        rolesCurated: true,
        rolesDelta: null,
      }),
    },
  });
  return repoPath;
};

/**
 * .what = the one home of the ambient rule: the record with no manifest, the manifest actor under one
 * .note = INTEGRATION grain: the no-manifest branch reads the record from the filesystem
 */
describe('getAllRepoActorRoleRefsOfExpanded', () => {
  given('[case1] a repo whose record names one lens of two', () => {
    const scene = useBeforeAll(async () => ({
      repoPath: genRepoWithCuratedRecord({
        slug: 'repo-actor-refs-of-expanded',
        roles: ['any', 'persona.carol', 'mechanic', 'driver'],
      }),
    }));

    when('[t0] no manifest actor is expanded', () => {
      then(
        'the record decides: the lens it names boots, the lens it omits does not',
        () => {
          const refs = getAllRepoActorRoleRefsOfExpanded({
            repoPath: scene.repoPath,
            refsLinked,
            expanded: null,
          });
          expect(refs).toEqual([
            { repo: '.this', role: 'any' },
            { repo: '.this', role: 'persona.carol' },
            { repo: 'ehmpathy', role: 'mechanic' },
            { repo: 'bhrain', role: 'driver' },
          ]);
        },
      );
    });

    when('[t1] a manifest actor is expanded', () => {
      then('the roles the actor declares win over the record', () => {
        const expanded: ActorExpanded = {
          slug: 'crew',
          brain: 'claude',
          roles: ['bhrain/driver'],
          rolesVia: {},
          warnings: [],
        };
        const refs = getAllRepoActorRoleRefsOfExpanded({
          repoPath: scene.repoPath,
          refsLinked,
          expanded,
        });
        expect(refs).toEqual([{ repo: 'bhrain', role: 'driver' }]);
      });
    });
  });
});

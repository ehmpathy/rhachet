import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';

import { dirname } from 'node:path';
import { getAllAmbientRoleRefs } from './getAllAmbientRoleRefs';
import { getOneRepoActorRecordPath } from './getOneRepoActorRecordPath';

const refsLinked = [
  { repo: '.this', role: 'any' },
  { repo: '.this', role: 'persona.carol' },
  { repo: 'ehmpathy', role: 'mechanic' },
];

/**
 * .what = a temp repo whose repo actor record holds the given fields, or none
 */
const genRepoWithRecord = (input: {
  slug: string;
  record: Record<string, unknown> | null;
}): string => {
  const repoPath = genTempDir({ slug: input.slug });
  if (input.record !== null)
    genSampleFileTree({
      dir: dirname(getOneRepoActorRecordPath({ repoPath })),
      files: { 'actor.json': JSON.stringify(input.record) },
    });
  return repoPath;
};

/**
 * .what = the one read of "ambient" for enroll, the boot render and the delta re-derive
 * .note = INTEGRATION grain: it reads the record from the filesystem
 */
describe('getAllAmbientRoleRefs', () => {
  given('[case1] the three record states', () => {
    const scene = useBeforeAll(async () => {
      const recordBase = {
        schemaVersion: 1,
        brain: 'claude',
        rolesDelta: null,
      };
      const roles = ['any', 'mechanic', 'persona.carol'];
      return {
        absent: getAllAmbientRoleRefs({
          repoPath: genRepoWithRecord({ slug: 'ambient-absent', record: null }),
          refsLinked,
        }),
        uncurated: getAllAmbientRoleRefs({
          repoPath: genRepoWithRecord({
            slug: 'ambient-uncurated',
            record: { ...recordBase, roles },
          }),
          refsLinked,
        }),
        current: getAllAmbientRoleRefs({
          repoPath: genRepoWithRecord({
            slug: 'ambient-current',
            record: { ...recordBase, roles, rolesCurated: true },
          }),
          refsLinked,
        }),
      };
    });

    when('[t0] the record is absent', () => {
      then('it reads as its seed: any and every package role, no lens', () => {
        expect(scene.absent.map((ref) => ref.role)).toEqual([
          'any',
          'mechanic',
        ]);
      });
    });

    when('[t1] the record is uncurated, and lists the lens', () => {
      then(
        'it reads as its seed, so the lens does not boot before the next init (F7)',
        () => {
          expect(scene.uncurated.map((ref) => ref.role)).toEqual([
            'any',
            'mechanic',
          ]);
        },
      );
    });

    when('[t2] the record is current, and lists the lens', () => {
      then('the lens is ambient, since init recorded it', () => {
        expect(scene.current.map((ref) => ref.role)).toEqual([
          'any',
          'persona.carol',
          'mechanic',
        ]);
      });
    });
  });
});

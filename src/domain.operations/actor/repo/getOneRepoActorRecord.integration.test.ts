import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';

import { dirname } from 'node:path';
import { getOneRepoActorRecord } from './getOneRepoActorRecord';
import { getOneRepoActorRecordPath } from './getOneRepoActorRecordPath';

/**
 * .what = a temp repo whose repo actor record holds the given text, or none
 */
const genRepoWithRecordText = (input: {
  slug: string;
  text: string | null;
}): string => {
  const repoPath = genTempDir({ slug: input.slug });
  if (input.text !== null)
    genSampleFileTree({
      dir: dirname(getOneRepoActorRecordPath({ repoPath })),
      files: { 'actor.json': input.text },
    });
  return repoPath;
};

/**
 * .what = the read every reader of "ambient" starts from
 * .note = INTEGRATION grain: it reads the record from the filesystem
 */
describe('getOneRepoActorRecord', () => {
  given('[case1] no record on disk', () => {
    when('[t0] the record is read', () => {
      then('it is null', () => {
        const repoPath = genRepoWithRecordText({
          slug: 'record-absent',
          text: null,
        });
        expect(getOneRepoActorRecord({ repoPath })).toEqual(null);
      });
    });
  });

  given('[case2] a curated record on disk', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = genRepoWithRecordText({
        slug: 'record-curated',
        text: JSON.stringify({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'mechanic'],
          rolesDelta: null,
          rolesCurated: true,
        }),
      });
      return { record: getOneRepoActorRecord({ repoPath }) };
    });

    when('[t0] the record is read', () => {
      then('it carries the brain, the roles and the curated mark', () => {
        expect(scene.record).toEqual({
          brain: 'claude',
          roles: ['any', 'mechanic'],
          rolesCurated: true,
        });
      });
    });
  });

  given('[case3] a legacy record on disk, with no curated mark', () => {
    when('[t0] the record is read', () => {
      then('it reads as not curated', () => {
        const repoPath = genRepoWithRecordText({
          slug: 'record-legacy',
          text: JSON.stringify({
            schemaVersion: 1,
            brain: 'claude',
            roles: ['any', 'mechanic', 'persona.carol'],
            rolesDelta: null,
          }),
        });
        expect(getOneRepoActorRecord({ repoPath })?.rolesCurated).toEqual(
          false,
        );
      });
    });
  });

  given('[case4] a corrupt record on disk', () => {
    when('[t0] the record is read', () => {
      then('it fails loud, never reads as absent', async () => {
        const repoPath = genRepoWithRecordText({
          slug: 'record-corrupt',
          text: 'not json',
        });
        const error = await getError(async () =>
          getOneRepoActorRecord({ repoPath }),
        );
        expect(error).toBeInstanceOf(Error);
        expect(error.message).toContain('actor.json');
      });
    });
  });
});

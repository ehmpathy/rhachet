import { ConstraintError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';
import { setActorOndiskManifestWithinLock } from '@src/domain.operations/actor/enrolled/setActorOndiskManifest';

import { mkdirSync, readFileSync } from 'node:fs';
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
      then('it carries the brain, the roles and `rolesCurated: true`', () => {
        expect(scene.record).toEqual({
          brain: 'claude',
          roles: ['any', 'mechanic'],
          rolesCurated: true,
        });
      });
    });
  });

  given(
    '[case3] an uncurated record on disk, with no `rolesCurated: true`',
    () => {
      when('[t0] the record is read', () => {
        then('it reads as not curated', () => {
          const repoPath = genRepoWithRecordText({
            slug: 'record-uncurated',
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
    },
  );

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
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('actor.json');
        expect(error.message).toContain('rhx init');
      });
    });
  });

  given('[case5] a record left with merge conflict markers', () => {
    // two branches each added a role; the merge left both sides in the tracked record
    when('[t0] the record is read', () => {
      then(
        'it is a ConstraintError whose hint names the conflict and the delete cost',
        async () => {
          const repoPath = genRepoWithRecordText({
            slug: 'record-conflict',
            text: [
              '{',
              '  "schemaVersion": 1,',
              '  "brain": "claude",',
              '  "roles": [',
              '    "any",',
              '<<<<<<< HEAD',
              '    "mechanic",',
              '=======',
              '    "persona.carol",',
              '>>>>>>> lens',
              '  ],',
              '  "rolesDelta": null,',
              '  "rolesCurated": true',
              '}',
            ].join('\n'),
          });
          const error = await getError(async () =>
            getOneRepoActorRecord({ repoPath }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(JSON.stringify(error)).toContain('merge conflict');
          expect(JSON.stringify(error)).toContain('a delete drops the lenses');
        },
      );

      then(
        'the fault carries no second class, and the hint names the record by its repo path',
        async () => {
          const repoPath = genRepoWithRecordText({
            slug: 'record-conflict-verdict',
            text: 'not json',
          });
          const error = await getError(async () =>
            getOneRepoActorRecord({ repoPath }),
          );
          expect(error.message).not.toContain('MalfunctionError');
          expect(error.message).toContain(
            'git checkout HEAD -- .agent/.actors/actor.via.repo=ambient/actor.json',
          );
        },
      );
    });
  });

  given('[case6] a record that the one writer wrote', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = genTempDir({ slug: 'record-written' });
      const actorDir = dirname(getOneRepoActorRecordPath({ repoPath }));
      mkdirSync(actorDir, { recursive: true });
      setActorOndiskManifestWithinLock({
        actorDir,
        brain: 'claude',
        roles: ['any', 'mechanic', 'persona.carol'],
        rolesDelta: null,
        rolesCurated: true,
      });
      return {
        repoPath,
        text: readFileSync(getOneRepoActorRecordPath({ repoPath }), 'utf8'),
      };
    });

    when('[t0] the record text is read', () => {
      then('each role sits on its own line, so a diff names one role', () => {
        expect(scene.text).toContain('\n    "persona.carol"');
        expect(scene.text).toMatchSnapshot();
      });

      then('it reads back to the same record', () => {
        expect(getOneRepoActorRecord({ repoPath: scene.repoPath })).toEqual({
          brain: 'claude',
          roles: ['any', 'mechanic', 'persona.carol'],
          rolesCurated: true,
        });
      });
    });
  });
});

import { ConstraintError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import {
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname } from 'node:path';
import { getOneRepoActorRecord } from './getOneRepoActorRecord';
import { getOneRepoActorRecordPath } from './getOneRepoActorRecordPath';
import { setRepoActorRecordConverged } from './setRepoActorRecordConverged';

const refsLinked = [
  { repo: '.this', role: 'any' },
  { repo: '.this', role: 'persona.carol' },
  { repo: 'ehmpathy', role: 'mechanic' },
];
const slugsThis = ['any', 'persona.carol'];
const slugsKnown = [...slugsThis, 'mechanic', 'reviewer'];
const deltasNone = { additions: [], subtractions: [], absolute: null };

/**
 * .what = read the record file as written
 */
const getRecordOnDisk = (input: { repoPath: string }) =>
  JSON.parse(readFileSync(getOneRepoActorRecordPath(input), 'utf8'));

/**
 * .what = the one writer of the repo actor record, against a real temp repo
 * .note = INTEGRATION grain: it reads and writes the filesystem, under the repo mutex
 */
describe('setRepoActorRecordConverged', () => {
  given('[case1] a repo with no record', () => {
    const scene = useBeforeAll(async () => ({
      repoPath: realpathSync(
        genTempDir({ slug: 'record-converge-absent', git: true }),
      ),
    }));

    when('[t0] the record converges with no delta', () => {
      const result = useBeforeAll(async () =>
        setRepoActorRecordConverged({
          repoPath: scene.repoPath,
          refsLinked,
          slugsThis,
          slugsKnown,
          deltas: deltasNone,
        }),
      );

      then('it is created from the seed — the lens is not ambient', () => {
        expect(result.effect).toEqual('CREATED');
        expect(result.roles).toEqual(['any', 'mechanic']);
      });

      then('the file holds the seed, marked as curated', () => {
        expect(getRecordOnDisk({ repoPath: scene.repoPath })).toEqual({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'mechanic'],
          rolesDelta: null,
          rolesCurated: true,
        });
      });
    });

    when('[t1] the record converges again with no delta', () => {
      const result = useBeforeAll(async () => {
        const mtimeBefore = statSync(
          getOneRepoActorRecordPath({ repoPath: scene.repoPath }),
        ).mtimeMs;
        const next = await setRepoActorRecordConverged({
          repoPath: scene.repoPath,
          refsLinked,
          slugsThis,
          slugsKnown,
          deltas: deltasNone,
        });
        const mtimeAfter = statSync(
          getOneRepoActorRecordPath({ repoPath: scene.repoPath }),
        ).mtimeMs;
        return { next, mtimeBefore, mtimeAfter };
      });

      then('it is found, and the tracked file is not rewritten', () => {
        expect(result.next.effect).toEqual('FOUND');
        expect(result.mtimeAfter).toEqual(result.mtimeBefore);
      });
    });

    when('[t2] the lens is added', () => {
      const result = useBeforeAll(async () =>
        setRepoActorRecordConverged({
          repoPath: scene.repoPath,
          refsLinked,
          slugsThis,
          slugsKnown,
          deltas: { ...deltasNone, additions: ['persona.carol'] },
        }),
      );

      then('the record names it, and a reread agrees', () => {
        expect(result.effect).toEqual('UPDATED');
        expect(
          getOneRepoActorRecord({ repoPath: scene.repoPath })?.roles,
        ).toEqual(['any', 'mechanic', 'persona.carol']);
      });
    });

    when('[t3] any is asked to leave', () => {
      then(
        'it is refused as a constraint, and the record keeps any',
        async () => {
          const error = await getError(
            setRepoActorRecordConverged({
              repoPath: scene.repoPath,
              refsLinked,
              slugsThis,
              slugsKnown,
              deltas: { ...deltasNone, subtractions: ['any'] },
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(
            getOneRepoActorRecord({ repoPath: scene.repoPath })?.roles,
          ).toContain('any');
        },
      );
    });
  });

  given('[case2] a legacy record that lists a lens', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = realpathSync(
        genTempDir({ slug: 'record-converge-legacy', git: true }),
      );
      // a legacy record: written by an enroll before this release, no curated mark
      mkdirSync(dirname(getOneRepoActorRecordPath({ repoPath })), {
        recursive: true,
      });
      writeFileSync(
        getOneRepoActorRecordPath({ repoPath }),
        JSON.stringify({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'mechanic', 'persona.carol'],
          rolesDelta: null,
        }),
      );
      return { repoPath };
    });

    when('[t0] the record converges', () => {
      const result = useBeforeAll(async () =>
        setRepoActorRecordConverged({
          repoPath: scene.repoPath,
          refsLinked,
          slugsThis,
          slugsKnown,
          deltas: deltasNone,
        }),
      );

      then('it is re-seeded once, and the dropped lens is named', () => {
        expect(result.effect).toEqual('RESEEDED');
        expect(result.dropped).toEqual([
          { slug: 'persona.carol', cause: 'lens' },
        ]);
        expect(getRecordOnDisk({ repoPath: scene.repoPath }).rolesCurated).toBe(
          true,
        );
      });
    });
  });
});

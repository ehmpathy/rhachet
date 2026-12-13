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
const slugsInstalled = ['mechanic', 'reviewer'];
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
          slugsInstalled,
          hasPackageErrors: false,
          deltas: deltasNone,
        }),
      );

      then('it is created from the seed — the lens is not ambient', () => {
        expect(result.effect).toEqual('CREATED');
        expect(result.roles).toEqual(['any', 'mechanic']);
      });

      then('the file holds the seed, with `rolesCurated: true`', () => {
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
      // a write is a temp file renamed over the record, so a new inode proves a write; the
      //   same inode proves none, where a coarse mtime could not
      const result = useBeforeAll(async () => {
        const path = getOneRepoActorRecordPath({ repoPath: scene.repoPath });
        const inoBefore = statSync(path).ino;
        const next = await setRepoActorRecordConverged({
          repoPath: scene.repoPath,
          refsLinked,
          slugsThis,
          slugsInstalled,
          hasPackageErrors: false,
          deltas: deltasNone,
        });
        return { next, inoBefore, inoAfter: statSync(path).ino };
      });

      then('it is found, and the tracked file is not rewritten', () => {
        expect(result.next.effect).toEqual('FOUND');
        expect(result.inoAfter).toEqual(result.inoBefore);
      });
    });

    when('[t2] the lens is added', () => {
      const result = useBeforeAll(async () =>
        setRepoActorRecordConverged({
          repoPath: scene.repoPath,
          refsLinked,
          slugsThis,
          slugsInstalled,
          hasPackageErrors: false,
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
              slugsInstalled,
              hasPackageErrors: false,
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

  given('[case2] an uncurated record that lists a lens', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = realpathSync(
        genTempDir({ slug: 'record-converge-uncurated', git: true }),
      );
      // an uncurated record: written by an enroll before this release, no `rolesCurated: true`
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
          slugsInstalled,
          hasPackageErrors: false,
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

  given(
    '[case3] a curated record written on one line, by a prior release',
    () => {
      const scene = useBeforeAll(async () => {
        const repoPath = realpathSync(
          genTempDir({ slug: 'record-converge-one-line', git: true }),
        );
        mkdirSync(dirname(getOneRepoActorRecordPath({ repoPath })), {
          recursive: true,
        });
        writeFileSync(
          getOneRepoActorRecordPath({ repoPath }),
          JSON.stringify({
            schemaVersion: 1,
            brain: 'claude',
            roles: ['any', 'mechanic'],
            rolesDelta: null,
            rolesCurated: true,
          }),
        );
        return { repoPath };
      });

      when('[t0] the record converges with no delta', () => {
        const result = useBeforeAll(async () =>
          setRepoActorRecordConverged({
            repoPath: scene.repoPath,
            refsLinked,
            slugsThis,
            slugsInstalled,
            hasPackageErrors: false,
            deltas: deltasNone,
          }),
        );

        then('it is found, with the same roles', () => {
          expect(result.effect).toEqual('FOUND');
          expect(result.roles).toEqual(['any', 'mechanic']);
        });

        then(
          'the file is rewritten one role per line, so the next change diffs as one line',
          () => {
            const text = readFileSync(
              getOneRepoActorRecordPath({ repoPath: scene.repoPath }),
              'utf8',
            );
            expect(text).toContain('\n    "mechanic"');
            expect(text).toMatchSnapshot();
          },
        );
      });

      when('[t1] the record converges again', () => {
        const result = useBeforeAll(async () => {
          const path = getOneRepoActorRecordPath({ repoPath: scene.repoPath });
          const inoBefore = statSync(path).ino;
          await setRepoActorRecordConverged({
            repoPath: scene.repoPath,
            refsLinked,
            slugsThis,
            slugsInstalled,
            hasPackageErrors: false,
            deltas: deltasNone,
          });
          return { inoBefore, inoAfter: statSync(path).ino };
        });

        then('the canonical file is not rewritten', () => {
          expect(result.inoAfter).toEqual(result.inoBefore);
        });
      });
    },
  );

  given(
    '[case4] a curated record that names a role whose package fails to load',
    () => {
      const scene = useBeforeAll(async () => {
        const repoPath = realpathSync(
          genTempDir({ slug: 'record-converge-package-errors', git: true }),
        );
        mkdirSync(dirname(getOneRepoActorRecordPath({ repoPath })), {
          recursive: true,
        });
        writeFileSync(
          getOneRepoActorRecordPath({ repoPath }),
          JSON.stringify({
            schemaVersion: 1,
            brain: 'claude',
            roles: ['any', 'designer', 'mechanic'],
            rolesDelta: null,
            rolesCurated: true,
          }),
        );
        return { repoPath };
      });

      when('[t0] the record converges while a package fails to load', () => {
        const result = useBeforeAll(async () =>
          setRepoActorRecordConverged({
            repoPath: scene.repoPath,
            refsLinked,
            slugsThis,
            slugsInstalled,
            hasPackageErrors: true,
            deltas: deltasNone,
          }),
        );

        then(
          'the role the record names stays: the known slugs come from the record read under the lock',
          () => {
            expect(result.roles).toEqual(['any', 'designer', 'mechanic']);
            expect(result.dropped).toEqual([]);
          },
        );
      });

      when('[t1] the record converges once the install loads whole', () => {
        const result = useBeforeAll(async () =>
          setRepoActorRecordConverged({
            repoPath: scene.repoPath,
            refsLinked,
            slugsThis,
            slugsInstalled,
            hasPackageErrors: false,
            deltas: deltasNone,
          }),
        );

        then('the role no installed package has is dropped as absent', () => {
          expect(result.roles).toEqual(['any', 'mechanic']);
          expect(result.dropped).toEqual([
            { slug: 'designer', cause: 'absent' },
          ]);
        });
      });
    },
  );
});

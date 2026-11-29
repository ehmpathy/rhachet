import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllIntakeMarksOfRepo } from './getAllIntakeMarksOfRepo';

/**
 * .what = a repo whose one role declares the given `intake.yml` text
 */
const genRepoWithIntakeYml = (input: {
  slug: string;
  text: string;
}): string => {
  const repoPath = genTempDir({ slug: input.slug });
  const roleDir = join(repoPath, '.agent', 'repo=.this', 'role=any');
  mkdirSync(roleDir, { recursive: true });
  writeFileSync(join(roleDir, 'intake.yml'), input.text);
  return repoPath;
};

describe('getAllIntakeMarksOfRepo', () => {
  given('[case1] a role whose intake.yml declares a drop and a doubt', () => {
    when('[t0] the marks are read', () => {
      then('each mark is returned', () => {
        const repoPath = genRepoWithIntakeYml({
          slug: 'intake-marks-valid',
          text: ["drop: ['📞 text from']", "doubt: ['🦫 ']"].join('\n'),
        });
        expect(getAllIntakeMarksOfRepo({ repoPath })).toEqual({
          drop: ['📞 text from'],
          doubt: ['🦫 '],
        });
      });
    });
  });

  given('[case2] a role whose intake.yml is not valid yaml', () => {
    when('[t0] the marks are read', () => {
      then(
        'it refuses as a ConstraintError that names the file and the fix',
        async () => {
          const repoPath = genRepoWithIntakeYml({
            slug: 'intake-marks-badyaml',
            text: "drop: ['📞 text from'\ndoubt: [",
          });
          const error = await getError(async () =>
            getAllIntakeMarksOfRepo({ repoPath }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('intake.yml has invalid yaml');
          expect(error.message).toContain('drop:');
        },
      );
    });
  });

  given('[case3] a role whose intake.yml names a drop that is no list', () => {
    when('[t0] the marks are read', () => {
      then('it refuses as a ConstraintError that names the key', async () => {
        const repoPath = genRepoWithIntakeYml({
          slug: 'intake-marks-badlist',
          text: 'drop: 7',
        });
        const error = await getError(async () =>
          getAllIntakeMarksOfRepo({ repoPath }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('`drop` must be a list of prefixes');
      });
    });
  });

  given('[case4] a repo with no .agent dir', () => {
    when('[t0] the marks are read', () => {
      then('no mark is returned', () => {
        const repoPath = genTempDir({ slug: 'intake-marks-none' });
        expect(getAllIntakeMarksOfRepo({ repoPath })).toEqual({
          drop: [],
          doubt: [],
        });
      });
    });
  });
});

import { given, then, when } from 'test-fns';

import { genTempDirPhysical } from '@src/.test/infra/genTempDirPhysical';

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneGitIgnoreRuleOrNull } from './getOneGitIgnoreRuleOrNull';

const RECORD = '.agent/.actors/actor.via.repo=ambient/actor.json';

/**
 * .what = a git repo whose root .gitignore has the given lines, and whose actors dir re-includes
 *         the record as `rhx init` writes it
 */
const genRepoWithGitignore = (input: { slug: string; lines: string[] }) => {
  const repo = genTempDirPhysical({ slug: input.slug });
  spawnSync('git', ['init', '-q'], { cwd: repo });
  writeFileSync(join(repo, '.gitignore'), `${input.lines.join('\n')}\n`);
  mkdirSync(join(repo, '.agent/.actors/actor.via.repo=ambient'), {
    recursive: true,
  });
  writeFileSync(
    join(repo, '.agent/.actors/.gitignore'),
    [
      '/*',
      '!/.gitignore',
      '!/actor.via.repo=ambient/',
      '/actor.via.repo=ambient/*',
      '!/actor.via.repo=ambient/actor.json',
      '',
    ].join('\n'),
  );
  writeFileSync(join(repo, RECORD), '{}\n');
  return repo;
};

describe('getOneGitIgnoreRuleOrNull (integration)', () => {
  given('[case1] a root rule that ignores the whole actors dir', () => {
    const repo = genRepoWithGitignore({
      slug: 'git-ignore-rule-dir',
      lines: ['node_modules', '.agent/.actors'],
    });
    when('[t0] the record is asked about', () => {
      then('the rule is named by source, line, and pattern', () => {
        expect(getOneGitIgnoreRuleOrNull({ repo, path: RECORD })).toEqual(
          '.gitignore:2:.agent/.actors',
        );
      });
    });
  });

  given('[case2] a root rule that ignores the actors dir contents only', () => {
    const repo = genRepoWithGitignore({
      slug: 'git-ignore-rule-contents',
      lines: ['.agent/.actors/*'],
    });
    when('[t0] the record is asked about', () => {
      then('it is null: the actors .gitignore re-includes the record', () => {
        expect(getOneGitIgnoreRuleOrNull({ repo, path: RECORD })).toBeNull();
      });
    });
  });

  given('[case3] a dir that is no git repo', () => {
    const dir = genTempDirPhysical({ slug: 'git-ignore-rule-norepo' });
    when('[t0] a path is asked about', () => {
      then('it is null, never a throw', () => {
        expect(
          getOneGitIgnoreRuleOrNull({ repo: dir, path: RECORD }),
        ).toBeNull();
      });
    });
  });
});

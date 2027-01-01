import { genTempDir, given, then, when } from 'test-fns';

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneGitDirOrNull } from './getOneGitDirOrNull';
import { getOneGitOperationMidway } from './getOneGitOperationMidway';

const ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Test Human',
  GIT_AUTHOR_EMAIL: 'human@example.com',
  GIT_COMMITTER_NAME: 'Test Human',
  GIT_COMMITTER_EMAIL: 'human@example.com',
  GIT_EDITOR: 'true',
};

/** two branches that each wrote the one line of `tide.txt`, so any of them on the other is a conflict */
const genRepoOfTwo = (): string => {
  const root = realpathSync(genTempDir({ slug: 'git-midway' }));
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: root, env: ENV, stdio: 'pipe' });
  const commit = (text: string): void => {
    writeFileSync(join(root, 'tide.txt'), `${text}\n`);
    git('add', 'tide.txt');
    git('commit', '-m', text);
  };
  git('init', '-b', 'main');
  commit('low');
  git('checkout', '-b', 'swell');
  commit('high');
  git('checkout', 'main');
  commit('slack');
  return root;
};

const CASES = [
  { begin: ['rebase', 'swell'], over: ['rebase', '--abort'], is: 'rebase' },
  {
    begin: ['rebase', '--apply', 'swell'],
    over: ['rebase', '--abort'],
    is: 'rebase',
  },
  { begin: ['merge', 'swell'], over: ['merge', '--abort'], is: 'merge' },
  {
    begin: ['cherry-pick', 'swell'],
    over: ['cherry-pick', '--abort'],
    is: 'cherry-pick',
  },
  {
    begin: ['revert', 'HEAD~1'],
    over: ['revert', '--abort'],
    is: 'revert',
  },
  { begin: ['bisect', 'start'], over: ['bisect', 'reset'], is: 'bisect' },
];

describe('getOneGitOperationMidway', () => {
  given('[case1] a real git, in a checkout and in a linked worktree', () => {
    const root = genRepoOfTwo();
    const linked = join(
      realpathSync(genTempDir({ slug: 'git-midway-linked' })),
      'tree',
    );
    execFileSync('git', ['worktree', 'add', '--detach', linked], {
      cwd: root,
      env: ENV,
      stdio: 'pipe',
    });

    CASES.forEach(({ begin, over, is }, index) =>
      when(`[t${index}] \`git ${begin.join(' ')}\` stops on a conflict`, () => {
        for (const [at, peer] of [
          [root, linked],
          [linked, root],
        ] as const)
          then(
            `it is a ${is} there till that is over, and none in ${at === root ? 'the linked one' : 'the main checkout'}`,
            () => {
              const git = (args: string[]) =>
                spawnSync('git', args, { cwd: at, env: ENV, stdio: 'pipe' });
              expect(getOneGitOperationMidway({ repoRoot: at })).toEqual(null);
              git(begin);
              expect(getOneGitOperationMidway({ repoRoot: at })).toEqual(is);
              expect(getOneGitOperationMidway({ repoRoot: peer })).toEqual(
                null,
              );
              expect(git(over).status).toEqual(0);
              expect(getOneGitOperationMidway({ repoRoot: at })).toEqual(null);
            },
          );
      }),
    );
  });

  given('[case2] a `.git` file', () => {
    when('[t0] its path begins at the worktree', () => {
      then('the git dir is found from there', () => {
        const root = genTempDir({ slug: 'git-dir-near' });
        mkdirSync(join(root, 'tree'));
        writeFileSync(join(root, 'tree/.git'), 'gitdir: ../main/.git/x\n');
        expect(getOneGitDirOrNull({ repoRoot: join(root, 'tree') })).toEqual(
          join(root, 'main/.git/x'),
        );
      });
    });

    when('[t1] it names none, or there is no `.git`', () => {
      then('there is no git dir, and no operation', () => {
        const root = genTempDir({ slug: 'git-dir-none' });
        expect(getOneGitDirOrNull({ repoRoot: root })).toEqual(null);
        writeFileSync(join(root, '.git'), 'words of no kind\n');
        expect(getOneGitDirOrNull({ repoRoot: root })).toEqual(null);
        expect(getOneGitOperationMidway({ repoRoot: root })).toEqual(null);
      });
    });
  });
});

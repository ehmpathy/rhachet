import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { setSceneGitRun } from '@src/.test/assets/setSceneGitRun';

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { genRepoHooksGitattributes } from './genRepoHooksGitattributes';

const MANIFEST =
  '.agent/.actors/actor.via.repo=ambient/brain/.claude/hooks.dispatch.manifest';
const SETTINGS =
  '.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json';

const git = setSceneGitRun;

const hasConflictLines = (input: { cwd: string; path: string }): boolean =>
  /^(<<<<<<<|=======|>>>>>>>)/m.test(
    readFileSync(join(input.cwd, input.path), 'utf8'),
  );

const isJson = (input: { cwd: string; path: string }): boolean => {
  const content = readFileSync(join(input.cwd, input.path), 'utf8');
  try {
    JSON.parse(content);
    return true;
  } catch (error) {
    // only a syntax fault means "not json"; the read above let each file fault surface
    if (error instanceof SyntaxError) return false;
    throw error;
  }
};

const manifestOf = (input: { rules: string[] }): string =>
  ['# rhachet hooks.dispatch manifest v1', ...input.rules, ''].join('\n');

/**
 * .what = a repo whose main and whose branch each changed the two generated hook files, as two
 *         upgrades of one role do; with the `-merge` block or without it
 * .why = the done-when test of the wish: a merge, a rebase, a stash pop and a checkout -m leave
 *        neither file with conflict lines, so a clone keeps its guards with no human
 */
const genScene = async (input: { slug: string; withBlock: boolean }) => {
  const cwd = genTempDir({ slug: input.slug, git: true });
  git({ cwd, args: ['config', 'user.email', 'test@example.com'] });
  git({ cwd, args: ['config', 'user.name', 'Test Human'] });
  mkdirSync(join(cwd, MANIFEST, '..'), { recursive: true });

  if (input.withBlock) await genRepoHooksGitattributes({ repoPath: cwd });
  writeFileSync(join(cwd, MANIFEST), manifestOf({ rules: ['base'] }));
  writeFileSync(join(cwd, SETTINGS), '{"base":true}\n');
  git({ cwd, args: ['add', '.'] });
  git({ cwd, args: ['commit', '-m', 'base'] });
  git({ cwd, args: ['branch', '-M', 'main'] });

  // the branch: one upgrade
  git({ cwd, args: ['checkout', '-b', 'feat'] });
  writeFileSync(join(cwd, MANIFEST), manifestOf({ rules: ['base', 'feat'] }));
  writeFileSync(join(cwd, SETTINGS), '{"base":true,"feat":true}\n');
  git({ cwd, args: ['commit', '-am', 'feat upgrade'] });

  // main: another upgrade
  git({ cwd, args: ['checkout', 'main'] });
  writeFileSync(join(cwd, MANIFEST), manifestOf({ rules: ['base', 'main'] }));
  writeFileSync(join(cwd, SETTINGS), '{"base":true,"main":true}\n');
  git({ cwd, args: ['commit', '-am', 'main upgrade'] });
  return { cwd };
};

/**
 * .what = each strategy of a merge git runs, applied to the scene's conflict
 */
const STRATEGIES = {
  rebase: (input: { cwd: string }) => {
    git({ cwd: input.cwd, args: ['checkout', 'feat'] });
    git({ cwd: input.cwd, args: ['rebase', 'main'], exits: [1] });
  },
  merge: (input: { cwd: string }) => {
    git({ cwd: input.cwd, args: ['checkout', 'feat'] });
    git({ cwd: input.cwd, args: ['merge', 'main'], exits: [1] });
  },
  stashPop: (input: { cwd: string }) => {
    // the local edit is the branch's upgrade; the pop meets main's
    git({ cwd: input.cwd, args: ['checkout', 'feat'] });
    writeFileSync(
      join(input.cwd, MANIFEST),
      manifestOf({ rules: ['base', 'local'] }),
    );
    writeFileSync(join(input.cwd, SETTINGS), '{"base":true,"local":true}\n');
    git({
      cwd: input.cwd,
      args: ['stash', 'push', '-m', 'pr993-done-when'],
    });
    git({ cwd: input.cwd, args: ['checkout', 'main'] });
    git({ cwd: input.cwd, args: ['stash', 'pop'], exits: [1] });
  },
  checkoutMerge: (input: { cwd: string }) => {
    // local edits on main, then a checkout of feat that carries them across with -m
    writeFileSync(
      join(input.cwd, MANIFEST),
      manifestOf({ rules: ['base', 'local'] }),
    );
    writeFileSync(join(input.cwd, SETTINGS), '{"base":true,"local":true}\n');
    // `checkout -m` writes the conflict into the file and exits 0, as git's own docs say: the
    //   exit is no sign of a conflict, so the green case reads the files
    git({ cwd: input.cwd, args: ['checkout', '-m', 'feat'], exits: [0] });
  },
} as const;

describe('the `-merge` block keeps conflict lines out of the generated hook files', () => {
  Object.entries(STRATEGIES).forEach(([name, strategy]) => {
    given(
      `[case:${name}:without] a conflict between two upgrades, without the block`,
      () => {
        const scene = useBeforeAll(async () => {
          const made = await genScene({
            slug: `conflict-${name}-red`,
            withBlock: false,
          });
          strategy(made);
          return made;
        });

        when('[t0] git runs the strategy', () => {
          then('red: conflict lines land in a generated file', () => {
            expect(
              hasConflictLines({ cwd: scene.cwd, path: MANIFEST }) ||
                hasConflictLines({ cwd: scene.cwd, path: SETTINGS }),
            ).toEqual(true);
          });
        });
      },
    );

    given(
      `[case:${name}:with] a conflict between two upgrades, with the block`,
      () => {
        const scene = useBeforeAll(async () => {
          const made = await genScene({
            slug: `conflict-${name}-green`,
            withBlock: true,
          });
          strategy(made);
          return made;
        });

        when('[t0] git runs the strategy', () => {
          then(
            'green: neither generated file has conflict lines, and the settings parse',
            () => {
              expect(
                hasConflictLines({ cwd: scene.cwd, path: MANIFEST }),
              ).toEqual(false);
              expect(
                hasConflictLines({ cwd: scene.cwd, path: SETTINGS }),
              ).toEqual(false);
              expect(isJson({ cwd: scene.cwd, path: SETTINGS })).toEqual(true);
            },
          );
        });
      },
    );
  });
});

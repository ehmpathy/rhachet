import { genTempDir, given, then, when } from 'test-fns';

import { mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { getOneRepoActorDirOfRepo } from './getOneRepoActorDirOfRepo';

const REPO_ACTOR_DIR = '.agent/.actors/actor.via.repo=ambient';

describe('getOneRepoActorDirOfRepo', () => {
  given(
    '[case1] a repo whose .claude is the arrow into the repo actor brain dir',
    () => {
      when('[t0] the repo actor dir is read', () => {
        then('it is the repo actor dir', () => {
          const repoPath = genTempDir({ slug: 'repo-actor-linked' });
          mkdirSync(join(repoPath, REPO_ACTOR_DIR, 'brain/.claude'), {
            recursive: true,
          });
          symlinkSync(
            join(REPO_ACTOR_DIR, 'brain/.claude'),
            join(repoPath, '.claude'),
          );
          expect(getOneRepoActorDirOfRepo({ repoPath })).toEqual(
            join(repoPath, REPO_ACTOR_DIR),
          );
        });
      });
    },
  );

  given('[case2] a repo with no .claude', () => {
    when('[t0] the repo actor dir is read', () => {
      then('it is null', () => {
        const repoPath = genTempDir({ slug: 'repo-actor-none' });
        mkdirSync(join(repoPath, REPO_ACTOR_DIR, 'brain/.claude'), {
          recursive: true,
        });
        expect(getOneRepoActorDirOfRepo({ repoPath })).toEqual(null);
      });
    });
  });

  given('[case3] a repo whose .claude is a dir of its own', () => {
    when('[t0] the repo actor dir is read', () => {
      then('it is null', () => {
        const repoPath = genTempDir({ slug: 'repo-actor-apart' });
        mkdirSync(join(repoPath, REPO_ACTOR_DIR, 'brain/.claude'), {
          recursive: true,
        });
        mkdirSync(join(repoPath, '.claude'));
        expect(getOneRepoActorDirOfRepo({ repoPath })).toEqual(null);
      });
    });
  });
});

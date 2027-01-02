import { given, then, when } from 'test-fns';

import { asFileRelOfBrainDirFile } from './asFileRelOfBrainDirFile';

describe('asFileRelOfBrainDirFile', () => {
  given('[case1] a brain dir of the repo actor', () => {
    when('[t0] the path of one file is asked for', () => {
      then('it is relative to the repo, in the form `git diff` shows', () => {
        expect(
          asFileRelOfBrainDirFile({
            repoPath: '/repo',
            brainDir:
              '/repo/.agent/.actors/actor.via.repo=ambient/brain/.claude',
            filename: 'settings.of.repo.json',
          }),
        ).toEqual(
          '.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json',
        );
      });
    });
  });
});

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { getOneStopSweepRelevance } from './getOneStopSweepRelevance';

/**
 * .what = clamps which stop sweep checks a repo arms, so a stop runs only those
 * .why = a hook reads only what its event concerns (`rule.require.narrow-hooks-to-their-relevance`);
 *        a check that runs where its declaration is absent is a cost on every stop
 *
 * .note = INTEGRATION grain: it reads the filesystem
 */
describe('getOneStopSweepRelevance', () => {
  given('[case1] a bare repo', () => {
    const scene = useBeforeAll(async () => ({
      relevance: getOneStopSweepRelevance({
        gitroot: genTempDir({ slug: 'sweep-relevance-bare' }),
      }),
    }));

    when('[t0] its relevance is read', () => {
      then('no check is relevant', () => {
        expect(scene.relevance).toEqual({
          isBudgeted: false,
          isModded: false,
          isCloned: false,
        });
      });
    });
  });

  given('[case2] a repo with clones and an unbudgeted .this boot', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'sweep-relevance-cloned' });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.this', 'role=any'),
        files: { 'boot.yml': 'briefs:\n  say: []\n' },
      });
      mkdirSync(
        join(
          repo,
          '.agent',
          '.actors',
          'actor.via.hash=abc',
          'clones',
          'serial=abc',
        ),
        { recursive: true },
      );
      return { relevance: getOneStopSweepRelevance({ gitroot: repo }) };
    });

    when('[t0] its relevance is read', () => {
      then(
        'only the drift check is relevant: no budget verdict, no mod pins',
        () => {
          expect(scene.relevance).toEqual({
            isBudgeted: false,
            isModded: false,
            isCloned: true,
          });
        },
      );
    });
  });

  given('[case2.1] an initialized repo whose actors have no clone', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'sweep-relevance-unspawned' });
      mkdirSync(
        join(repo, '.agent', '.actors', 'actor.via.repo=ambient', 'brain'),
        { recursive: true },
      );
      mkdirSync(
        join(repo, '.agent', '.actors', 'actor.via.hash=abc', 'clones'),
        {
          recursive: true,
        },
      );
      return { relevance: getOneStopSweepRelevance({ gitroot: repo }) };
    });

    when('[t0] its relevance is read', () => {
      then(
        'the drift check is not relevant: an actors dir alone is no clone',
        () => {
          expect(scene.relevance.isCloned).toEqual(false);
        },
      );
    });
  });

  given('[case3] a budgeted .this boot beside a mod', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'sweep-relevance-budgeted' });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.this', 'role=any'),
        files: { 'boot.yml': 'budget:\n  tokens: 5_000\nbriefs:\n  say: []\n' },
      });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.mods', 'role=surfer'),
        files: { 'boot.yml': 'of: test/surfer@1.0.0\n' },
      });
      return { relevance: getOneStopSweepRelevance({ gitroot: repo }) };
    });

    when('[t0] its relevance is read', () => {
      then(
        'the budget and the mod checks are relevant; the drift is not',
        () => {
          expect(scene.relevance).toEqual({
            isBudgeted: true,
            isModded: true,
            isCloned: false,
          });
        },
      );
    });
  });

  given('[case4] a .this boot whose budget fails to parse', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'sweep-relevance-malformed' });
      genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.this', 'role=any'),
        files: { 'boot.yml': 'budget:\n  tokens: lots\n' },
      });
      return { relevance: getOneStopSweepRelevance({ gitroot: repo }) };
    });

    when('[t0] its relevance is read', () => {
      then(
        'it reads as budgeted, so the verdict runs and names the fault',
        () => {
          expect(scene.relevance.isBudgeted).toEqual(true);
        },
      );
    });
  });
});

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { describeBrainLiveOnDemand } from '@src/.test/infra/describeBrainLiveOnDemand';

import { setupEnrollFixture } from '@/blackbox/.test/infra/enrollCloneHarness';
import { envIsolated } from '@/blackbox/.test/infra/envIsolated';
import { genIsolatedClaudeHome } from '@/blackbox/.test/infra/genIsolatedClaudeHome';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';

jest.setTimeout(300_000);

// a line only the architect role's boot carries: a plain claude can answer it only from its prompt
const MARKER = 'reserved boards';

/**
 * .what = the want of #975, end to end: after `rhx init`, a plain `claude` at the repo root,
 *         with no enroll, boots the ambient roles as its system prompt
 * .why = the render, the tracked key, and the `.claude` symlink are each unit-proven; only a real
 *        claude proves the symlink is followed and the agent is the prompt
 *
 * .note = a live turn on a paid key, so it runs only on the named flag
 *   (`rule.require.live-brain-tests-run-on-a-named-flag`): `rhx test.acceptance.brainlive`
 */
describeBrainLiveOnDemand('rhx init, then a plain claude boots the ambient roles (acceptance, real haiku)', () => {
  given('[case1] a repo with a brief in its .this role, after rhx init', () => {
    const scene = useBeforeAll(async () => {
      const { home, binDir } = genIsolatedClaudeHome({ slug: 'init-plain-claude-home' });
      const dir = genTempDir({ slug: 'init-plain-claude-repo' });
      setupEnrollFixture({ dir });

      // the render, run against the temp home so it reads and writes no host file
      const init = invokeRhachetCliBinary({
        args: ['init'],
        cwd: dir,
        env: envIsolated(home),
      });
      // every inherited CLAUDE* var is dropped: a runner that is itself a claude leaks its session env
      const env = {
        ...Object.fromEntries(
          Object.entries(process.env).filter(([key]) => !key.startsWith('CLAUDE')),
        ),
        ...envIsolated(home),
        PATH: `${binDir}${delimiter}${process.env.PATH ?? ''}`,
      };
      return { dir, env, init };
    });

    when('[t0] rhx init has run', () => {
      then('the agent file and the tracked key are in the repo actor brain dir', () => {
        expect(scene.init.status).toEqual(0);
        const brainDir = join(
          scene.dir,
          '.agent',
          '.actors',
          'actor.via.repo=ambient',
          'brain',
          '.claude',
        );
        expect(readFileSync(join(brainDir, 'agents', 'ambient.md'), 'utf8')).toContain(
          MARKER,
        );
        expect(
          JSON.parse(readFileSync(join(brainDir, 'settings.of.repo.json'), 'utf8')),
        ).toEqual(expect.objectContaining({ agent: 'ambient' }));
      });
    });

    when('[t1] a plain claude starts at the repo root, with no enroll', () => {
      const run = useThen('it answers', () =>
        spawnSync(
          'claude',
          [
            '-p',
            'your system prompt holds a brief that defines an invariant and gives a first example about boards and stock. quote that example verbatim, and reply with no other text',
            '--model',
            'haiku',
            '--output-format',
            'text',
          ],
          {
            cwd: scene.dir,
            env: scene.env,
            encoding: 'utf-8',
            timeout: 240_000,
          },
        ),
      );

      then('🔴 it answers from the brief: the symlink is followed and the agent is the prompt', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain(MARKER);
      });
    });
  });
});

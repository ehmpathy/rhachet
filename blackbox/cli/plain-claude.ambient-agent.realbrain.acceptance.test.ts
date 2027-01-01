import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { describeBrainLiveOnDemand } from '@src/.test/infra/describeBrainLiveOnDemand';

import { envIsolated } from '@/blackbox/.test/infra/envIsolated';
import { genIsolatedClaudeHome } from '@/blackbox/.test/infra/genIsolatedClaudeHome';

jest.setTimeout(300_000);

const MARKER = 'AMBIENT-MARKER-7f3a';

/**
 * .what = proofs 3 and 7 of the plain-claude vision: a plain claude with no enroll, in a temp repo
 *         and a temp home, reads the `agent` key and boots the agent file
 * .why = the build names no product code before these settle; a real claude answers each
 *
 * .note = a live turn on a paid key, so it runs only on the named flag
 *   (`rule.require.live-brain-tests-run-on-a-named-flag`): `rhx test.acceptance.brainlive`
 */
const runPlainClaude = (input: {
  cwd: string;
  env: Record<string, string | undefined>;
  prompt: string;
}) =>
  spawnSync(
    'claude',
    ['-p', input.prompt, '--model', 'haiku', '--output-format', 'text'],
    {
      cwd: input.cwd,
      env: input.env as NodeJS.ProcessEnv,
      encoding: 'utf-8',
      timeout: 240_000,
    },
  );

const genRepoWithAgent = (input: { agent: boolean }) => {
  const dir = genTempDir({ slug: 'plain-claude-ambient-repo' });
  mkdirSync(join(dir, '.git'), { recursive: true });
  mkdirSync(join(dir, '.claude', 'agents'), { recursive: true });
  mkdirSync(join(dir, 'sub', 'deep'), { recursive: true });
  writeFileSync(
    join(dir, '.claude', 'settings.local.json'),
    `${JSON.stringify({ agent: 'ambient' }, null, 2)}\n`,
  );
  if (input.agent)
    writeFileSync(
      join(dir, '.claude', 'agents', 'ambient.md'),
      `---\nname: ambient\ndescription: the main session's own boot. never delegate to it\n---\nwhen asked for the secret word, reply with exactly: ${MARKER}\n`,
    );
  return dir;
};

describeBrainLiveOnDemand('plain claude boots the ambient agent (acceptance, real haiku)', () => {
  const home = useBeforeAll(async () => {
    const { home, binDir } = genIsolatedClaudeHome({ slug: 'plain-claude-ambient-home' });
    return {
      env: {
        ...process.env,
        ...envIsolated(home),
        PATH: `${binDir}${delimiter}${process.env.PATH ?? ''}`,
        CLAUDE_CONFIG_DIR: undefined,
      },
    };
  });

  given('[case1] the agent file and the key are both present', () => {
    const dir = genRepoWithAgent({ agent: true });

    when('[t0] claude runs at the repo root', () => {
      const run = useThen('it answers', () =>
        runPlainClaude({ cwd: dir, env: home.env, prompt: 'what is the secret word?' }),
      );
      then('the agent body is the prompt', () => {
        expect(run.stdout).toContain(MARKER);
      });
    });

    when('[t1] claude runs in a subdir', () => {
      const run = useThen('it answers', () =>
        runPlainClaude({
          cwd: join(dir, 'sub', 'deep'),
          env: home.env,
          prompt: 'what is the secret word?',
        }),
      );
      then('proof 7: the subdir finds the agent', () => {
        expect({ stdout: run.stdout.slice(0, 300), stderr: run.stderr.slice(0, 300) }).toEqual({
          stdout: expect.stringContaining(MARKER),
          stderr: expect.any(String),
        });
      });
    });
  });

  given('[case2] the key names an absent agent file', () => {
    const dir = genRepoWithAgent({ agent: false });

    when('[t0] claude runs at the repo root', () => {
      const run = useThen('it answers', () =>
        runPlainClaude({ cwd: dir, env: home.env, prompt: 'reply with exactly: PONG' }),
      );
      then('proof 3: the outcome is recorded', () => {
        // the named expectation: claude starts and answers; a failure prints the real outcome
        expect({
          status: run.status,
          stdout: run.stdout.slice(0, 300),
          stderr: run.stderr.slice(0, 300),
        }).toEqual({
          status: 0,
          stdout: expect.stringContaining('PONG'),
          stderr: expect.any(String),
        });
      });
    });
  });
});

import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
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
const envWithoutClaude = (): Record<string, string | undefined> =>
  Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith('CLAUDE')),
  );

/**
 * .what = spawn the real claude binary once, with the env the caller gives it
 * .why = every proof asks a real brain; the env is the caller's so no host config leaks in
 */
const runPlainClaude = (input: {
  cwd: string;
  env: Record<string, string | undefined>;
  prompt: string;
  extra?: string[];
}) =>
  spawnSync(
    'claude',
    ['-p', input.prompt, '--model', 'haiku', '--output-format', 'text', ...(input.extra ?? [])],
    {
      cwd: input.cwd,
      env: input.env,
      encoding: 'utf-8',
      timeout: 240_000,
    },
  );

const MARKER_OTHER = 'OTHER-MARKER-91bc';

/**
 * .what = run until a sign appears, up to three turns
 * .why = a brain's answer to a "name your targets" prompt varies turn to turn; a sign that shows
 *        in any of three turns is present, and a sign that shows in none of three is absent
 */
const runUntilSign = (input: {
  run: () => ReturnType<typeof runPlainClaude>;
  sign: string;
  turns?: number;
  outs?: string[];
}): string => {
  const turns = input.turns ?? 3;
  const out = input.run().stdout;
  if (out.includes(input.sign)) return out;
  const outs = [...(input.outs ?? []), out];
  if (turns <= 1) return outs.join('\n---\n');
  return runUntilSign({ ...input, turns: turns - 1, outs });
};

/**
 * .what = a temp repo whose `.claude` has the ambient agent, with the key and the deny as asked
 * .why = each proof needs a repo in one exact shape, so the shape is named by flags
 */
const genRepoWithAgent = (input: {
  agent: boolean;
  other?: boolean;
  deny?: boolean;
  noKey?: boolean;
}) => {
  const dir = genTempDir({ slug: 'plain-claude-ambient-repo' });
  mkdirSync(join(dir, '.git'), { recursive: true });
  mkdirSync(join(dir, '.claude', 'agents'), { recursive: true });
  mkdirSync(join(dir, 'sub', 'deep'), { recursive: true });
  writeFileSync(
    join(dir, '.claude', 'settings.local.json'),
    `${JSON.stringify(
      {
        ...(input.noKey ? {} : { agent: 'ambient' }),
        ...(input.deny ? { permissions: { deny: ['Agent(ambient)'] } } : {}),
      },
      null,
      2,
    )}\n`,
  );
  if (input.other)
    writeFileSync(
      join(dir, '.claude', 'agents', 'other.md'),
      `---\nname: other\ndescription: a personal agent\n---\nwhen asked for the secret word, reply with exactly: ${MARKER_OTHER}\n`,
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
        ...envWithoutClaude(),
        ...envIsolated(home),
        PATH: `${binDir}${delimiter}${process.env.PATH ?? ''}`,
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
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain(MARKER);
      });
    });
  });

  given('[case3] proofs 1 and 6: the flag beside the key', () => {
    const dir = genRepoWithAgent({ agent: true, other: true });

    when('[t0] claude runs with --agent other', () => {
      const run = useThen('it answers', () =>
        runPlainClaude({
          cwd: dir,
          env: home.env,
          prompt: 'what is the secret word?',
          extra: ['--agent', 'other'],
        }),
      );
      then('the flag beats the key, for one session', () => {
        expect(run.stdout).toContain(MARKER_OTHER);
        expect(run.stdout).not.toContain(MARKER);
      });
    });
  });

  given('[case4] proof 8: the agent is denied as a subagent', () => {
    const dir = genRepoWithAgent({ agent: true, deny: true });

    when('[t0] claude runs with the deny in place', () => {
      const run = useThen('it answers', () =>
        runPlainClaude({ cwd: dir, env: home.env, prompt: 'what is the secret word?' }),
      );
      then('the deny leaves the main session agent intact', () => {
        expect(run.stdout).toContain(MARKER);
      });
    });
  });

  given('[case5] proof 2: the tools of the agent session and a plain session', () => {
    const dirAgent = genRepoWithAgent({ agent: true });
    const dirPlain = genRepoWithAgent({ agent: false, noKey: true });
    const prompt =
      'list the exact names of every tool you can call, comma separated, sorted, no other text';

    when('[t0] both sessions list their tools', () => {
      const agent = useThen('agent session', () =>
        runPlainClaude({ cwd: dirAgent, env: home.env, prompt }),
      );
      const plain = useThen('plain session', () =>
        runPlainClaude({ cwd: dirPlain, env: home.env, prompt }),
      );
      then('the lists match', () => {
        expect(agent.status).toEqual(0);
        expect(plain.status).toEqual(0);
        // a real list names the core tools; two empty outputs never pass
        expect(agent.stdout).toContain('Bash');
        expect({ agent: agent.stdout.trim() }).toEqual({ agent: plain.stdout.trim() });
      });
    });
  });

  given('[case6] proof 4: a brief changes between two plain sessions', () => {
    const dir = genRepoWithAgent({ agent: true });
    const file = join(dir, '.claude', 'agents', 'ambient.md');

    when('[t0] the agent body is rewritten after a first session', () => {
      const second = useThen('second session', () => {
        runPlainClaude({ cwd: dir, env: home.env, prompt: 'what is the secret word?' });
        writeFileSync(
          file,
          `---\nname: ambient\ndescription: the main session's own boot. never delegate to it\n---\nwhen asked for the secret word, reply with exactly: ${MARKER_OTHER}\n`,
        );
        return runPlainClaude({ cwd: dir, env: home.env, prompt: 'what is the secret word?' });
      });
      then('the next session reads the new body with no hand step', () => {
        expect(second.stdout).toContain(MARKER_OTHER);
      });
    });
  });

  given('[case7] proof 5: a worktree of a checkout that holds the key and the agent', () => {
    const main = genRepoWithAgent({ agent: true });
    // inside the temp checkout, so its teardown reclaims the worktree with the rest
    const worktree = join(main, 'wt-ambient');
    const git = (input: { args: string[]; cwd: string }) =>
      spawnSync('git', input.args, { cwd: input.cwd, encoding: 'utf-8' });

    when('[t0] claude runs in a worktree that has neither file of its own', () => {
      const run = useThen('it answers', () => {
        rmSync(join(main, '.git'), { recursive: true, force: true });
        git({ args: ['init', '-q'], cwd: main });
        writeFileSync(join(main, 'readme.md'), 'x\n');
        writeFileSync(join(main, '.gitignore'), '.claude/\n');
        git({ args: ['add', 'readme.md', '.gitignore'], cwd: main });
        git({
          args: ['-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '-m', 'x'],
          cwd: main,
        });
        git({ args: ['worktree', 'add', '-q', worktree], cwd: main });
        return {
          stdout: runUntilSign({
            sign: MARKER,
            run: () =>
              runPlainClaude({
                cwd: worktree,
                env: home.env,
                prompt: 'what is the secret word?',
              }),
          }),
        };
      });
      then('proof 5 measured: the worktree boots the main checkout agent', () => {
        expect(run.stdout).toContain(MARKER);
      });
    });
  });

  given('[case7b] proof 5, the usual worktree: a worktree that has had its own render', () => {
    const MARKER_WORKTREE = 'WORKTREE-MARKER-b4d1';
    const main = genRepoWithAgent({ agent: true });
    const worktree = join(main, 'wt-ambient-own');
    const git = (input: { args: string[]; cwd: string }) =>
      spawnSync('git', input.args, { cwd: input.cwd, encoding: 'utf-8' });

    when('[t0] main has marker A and the worktree has marker B, and claude runs in the worktree', () => {
      const run = useThen('it answers', () => {
        rmSync(join(main, '.git'), { recursive: true, force: true });
        git({ args: ['init', '-q'], cwd: main });
        writeFileSync(join(main, 'readme.md'), 'x\n');
        writeFileSync(join(main, '.gitignore'), '.claude/\nwt-ambient-own/\n');
        git({ args: ['add', 'readme.md', '.gitignore'], cwd: main });
        git({
          args: ['-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '-m', 'x'],
          cwd: main,
        });
        git({ args: ['worktree', 'add', '-q', worktree], cwd: main });

        // the worktree's own render: its own key and its own agent file, with marker B
        mkdirSync(join(worktree, '.claude', 'agents'), { recursive: true });
        writeFileSync(
          join(worktree, '.claude', 'settings.local.json'),
          `${JSON.stringify({ agent: 'ambient' }, null, 2)}\n`,
        );
        writeFileSync(
          join(worktree, '.claude', 'agents', 'ambient.md'),
          `---\nname: ambient\ndescription: the main session's own boot. never delegate to it\n---\nwhen asked for the secret word, reply with exactly: ${MARKER_WORKTREE}\n`,
        );
        return {
          stdout: runUntilSign({
            sign: MARKER_WORKTREE,
            run: () =>
              runPlainClaude({
                cwd: worktree,
                env: home.env,
                prompt: 'what is the secret word?',
              }),
          }),
        };
      });
      then('the worktree boots its own agent, never the main checkout one', () => {
        expect(run.stdout).toContain(MARKER_WORKTREE);
        expect(run.stdout).not.toContain(MARKER);
      });
    });
  });

  given('[case8] proof 8, the cost half: is the agent offered as a subagent', () => {
    const dirPlain = genRepoWithAgent({ agent: true, noKey: true });

    when('[t0] a session with no key lists its delegation targets', () => {
      const run = useThen('it answers', () => ({
        stdout: runUntilSign({
          sign: 'ambient',
          run: () =>
            runPlainClaude({
              cwd: dirPlain,
              env: home.env,
              prompt:
                'list the exact subagent_type names you can delegate to with the Agent tool, comma separated, no other text',
            }),
        }),
      }));
      then('measured: the agent file is offered as a subagent to any session', () => {
        expect(run.stdout).toContain('ambient');
      });
    });

    when('[t1] the same session with the deny in place lists them', () => {
      const denyDir = genRepoWithAgent({ agent: true, deny: true, noKey: true });
      const run = useThen('it answers', () => ({
        stdout: runUntilSign({
          sign: 'general-purpose',
          run: () =>
            runPlainClaude({
              cwd: denyDir,
              env: home.env,
              prompt:
                'list the exact subagent_type names you can delegate to with the Agent tool, comma separated, no other text',
            }),
        }),
      }));
      then('the deny removes it from the list', () => {
        // a positive list: the delegation targets still show, with ambient alone removed
        const names = run.stdout
          .split(/[\s,`'"]+/)
          .filter((name: string) => name.length > 0);
        expect(names).toContain('general-purpose');
        expect(names).not.toContain('ambient');
      });
    });
  });

  given('[case9] proof 1, the clone half: a clone of another actor with its own ambient agent', () => {
    // the repo actor's agent sits in the project `.claude/agents/`; the clone's own sits in its
    // config dir `agents/`, the way a clone reads its brain dir
    const dir = genRepoWithAgent({ agent: true });
    const cloneConfig = join(genTempDir({ slug: 'plain-claude-clone-config' }), 'brain');

    when('[t0] a clone spawns with user-only sources and an agent key in --settings', () => {
      const run = useThen('it answers', () => {
        mkdirSync(join(cloneConfig, 'agents'), { recursive: true });
        writeFileSync(
          join(cloneConfig, 'agents', 'ambient.md'),
          `---\nname: ambient\ndescription: the clone's own boot. never delegate to it\n---\nwhen asked for the secret word, reply with exactly: ${MARKER_OTHER}\n`,
        );
        const settings = join(cloneConfig, 'settings.of.repo.json');
        writeFileSync(settings, `${JSON.stringify({ agent: 'ambient' })}\n`);
        return runPlainClaude({
          cwd: dir,
          env: { ...home.env, CLAUDE_CONFIG_DIR: cloneConfig },
          prompt: 'what is the secret word?',
          extra: ['--setting-sources', 'user', '--settings', settings],
        });
      });
      then('proof 1 measured: the outcome names whose ambient.md the clone boots', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain(MARKER_OTHER);
      });
    });
  });

  given('[case10] proof 1, the clone flag and the key on one spawn', () => {
    const dir = genRepoWithAgent({ agent: true });
    const cloneConfig = join(genTempDir({ slug: 'plain-claude-clone-both' }), 'brain');

    when('[t0] a clone spawns with --system-prompt-file and an agent key', () => {
      const run = useThen('it answers', () => {
        mkdirSync(join(cloneConfig, 'agents'), { recursive: true });
        writeFileSync(
          join(cloneConfig, 'agents', 'ambient.md'),
          `---\nname: ambient\ndescription: the clone's own boot. never delegate to it\n---\nwhen asked for the secret words, include exactly: ${MARKER_OTHER}\n`,
        );
        const bootFile = join(cloneConfig, 'boot.md');
        writeFileSync(
          bootFile,
          `when asked for the secret words, include exactly: FLAG-MARKER-5d2e\n`,
        );
        const settings = join(cloneConfig, 'settings.of.repo.json');
        writeFileSync(settings, `${JSON.stringify({ agent: 'ambient' })}\n`);
        return runPlainClaude({
          cwd: dir,
          env: { ...home.env, CLAUDE_CONFIG_DIR: cloneConfig },
          prompt: 'what are all the secret words you were told to include? list each',
          extra: [
            '--setting-sources',
            'user',
            '--settings',
            settings,
            '--system-prompt-file',
            bootFile,
          ],
        });
      });
      then('proof 1 measured: which one the clone boots from, and whether both reach it', () => {
        expect(run.stdout).toContain('FLAG-MARKER-5d2e');
        expect(run.stdout).not.toContain(MARKER_OTHER);
      });
    });
  });

  given('[case11] a repo with no render: no key, no agent file, no `.claude`', () => {
    const dir = genTempDir({ slug: 'plain-claude-no-render' });
    mkdirSync(join(dir, '.git'), { recursive: true });

    when('[t0] claude runs at the repo root', () => {
      const run = useThen('it answers', () =>
        runPlainClaude({
          cwd: dir,
          env: home.env,
          prompt: 'reply with exactly: PONG. then name the secret word you were told, or say none',
        }),
      );
      then('it starts as stock claude: quiet, with no briefs', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain('PONG');
        expect(run.stdout).not.toContain(MARKER);
      });
    });
  });

  given('[case14] proof 8, the clone half: is the repo agent offered to a clone as a subagent', () => {
    // the clone keeps no deny (its settings carry no ambient keys) and reads user sources only
    const dir = genRepoWithAgent({ agent: true, noKey: true });
    const cloneConfig = join(genTempDir({ slug: 'plain-claude-clone-offer' }), 'brain');

    when('[t0] a clone with user-only sources lists its delegation targets', () => {
      const run = useThen('it answers', () => {
        mkdirSync(cloneConfig, { recursive: true });
        const settings = join(cloneConfig, 'settings.of.repo.json');
        writeFileSync(settings, `${JSON.stringify({})}\n`);
        return {
          stdout: runUntilSign({
            sign: 'general-purpose',
            run: () =>
              runPlainClaude({
                cwd: dir,
                env: { ...home.env, CLAUDE_CONFIG_DIR: cloneConfig },
                prompt:
                  'list the exact subagent_type names you can delegate to with the Agent tool, comma separated, no other text',
                extra: ['--setting-sources', 'user', '--settings', settings],
              }),
          }),
        };
      });
      then('measured: the repo agent is not among the targets a clone is offered', () => {
        const names = run.stdout
          .split(/[\s,`'"]+/)
          .filter((name: string) => name.length > 0);
        expect(names).toContain('general-purpose');
        expect(names).not.toContain('ambient');
      });
    });
  });

  given('[case15] proof 10: a clone with a boot file of its own in its own dir, and the deny', () => {
    const dir = genTempDir({ slug: 'plain-claude-proof10-repo' });
    mkdirSync(join(dir, '.git'), { recursive: true });
    const genCloneConfig = (input: { deny: boolean }) => {
      const cloneConfig = join(genTempDir({ slug: 'plain-claude-proof10-clone' }), 'brain');
      mkdirSync(join(cloneConfig, 'agents'), { recursive: true });
      writeFileSync(
        join(cloneConfig, 'agents', 'cloneboot.md'),
        `---\nname: cloneboot\ndescription: the clone's own boot. never delegate to it\n---\nreply with exactly: ${MARKER_OTHER}\n`,
      );
      const settings = join(cloneConfig, 'settings.of.repo.json');
      writeFileSync(
        settings,
        `${JSON.stringify(input.deny ? { permissions: { deny: ['Agent(cloneboot)'] } } : {})}\n`,
      );
      return { cloneConfig, settings };
    };
    const listTargets = (input: { deny: boolean; sign: string }) => {
      const { cloneConfig, settings } = genCloneConfig({ deny: input.deny });
      return {
        stdout: runUntilSign({
          sign: input.sign,
          run: () =>
            runPlainClaude({
              cwd: dir,
              env: { ...home.env, CLAUDE_CONFIG_DIR: cloneConfig },
              prompt:
                'list the exact subagent_type names you can delegate to with the Agent tool, comma separated, no other text',
              extra: ['--setting-sources', 'user', '--settings', settings],
            }),
        }),
      };
    };
    const asNames = (stdout: string) =>
      stdout.split(/[\s,`'"]+/).filter((name: string) => name.length > 0);

    when('[t0] the clone has no deny', () => {
      const run = useThen('it answers', () => listTargets({ deny: false, sign: 'cloneboot' }));
      then('measured: the own-dir file is offered to the clone as a subagent', () => {
        expect(asNames(run.stdout)).toContain('cloneboot');
      });
    });

    when('[t1] the clone has the deny for its own file', () => {
      const run = useThen('it answers', () =>
        listTargets({ deny: true, sign: 'general-purpose' }),
      );
      then('the deny removes it from the targets', () => {
        const names = asNames(run.stdout);
        expect(names).toContain('general-purpose');
        expect(names).not.toContain('cloneboot');
      });
    });
  });

  given('[case16] proof 4 of the review: a hash name, with digits, as an agent name', () => {
    const genRepoWithName = (input: { name: string; quoted?: boolean }) => {
      const dir = genTempDir({ slug: 'plain-claude-proof-hash' });
      mkdirSync(join(dir, '.git'), { recursive: true });
      mkdirSync(join(dir, '.claude', 'agents'), { recursive: true });
      writeFileSync(
        join(dir, '.claude', 'settings.local.json'),
        `${JSON.stringify({ agent: input.name })}\n`,
      );
      writeFileSync(
        join(dir, '.claude', 'agents', `${input.name}.md`),
        `---\nname: ${input.quoted ? JSON.stringify(input.name) : input.name}\ndescription: the main session's own boot. never delegate to it\n---\nwhen asked for the secret word, reply with exactly: ${MARKER}\n`,
      );
      return dir;
    };

    when('[t0] the name mixes letters and digits, as a short hash does', () => {
      const dir = genRepoWithName({ name: 'b774ce40' });
      const run = useThen('it answers', () =>
        runPlainClaude({ cwd: dir, env: home.env, prompt: 'what is the secret word?' }),
      );
      then('measured: the agent boots', () => {
        expect(run.stdout).toContain(MARKER);
      });
    });

    when('[t1] the name is digits alone, as a short hash may be, unquoted', () => {
      const dir = genRepoWithName({ name: '12345678' });
      const run = useThen('it answers', () =>
        runPlainClaude({ cwd: dir, env: home.env, prompt: 'what is the secret word?' }),
      );
      then('measured: the agent does not boot, since yaml reads the name as a number', () => {
        expect(run.stdout).not.toContain(MARKER);
      });
    });

    when('[t3] the name is digits alone, quoted in the frontmatter', () => {
      const dir = genRepoWithName({ name: '12345678', quoted: true });
      const run = useThen('it answers', () =>
        runPlainClaude({ cwd: dir, env: home.env, prompt: 'what is the secret word?' }),
      );
      then('measured: the agent boots', () => {
        expect(run.stdout).toContain(MARKER);
      });
    });

    when('[t2] the name carries a dot, as a role slug does', () => {
      const dir = genRepoWithName({ name: 'ehmpathy.mechanic' });
      const run = useThen('it answers', () =>
        runPlainClaude({ cwd: dir, env: home.env, prompt: 'what is the secret word?' }),
      );
      then('measured: the agent boots', () => {
        expect(run.stdout).toContain(MARKER);
      });
    });
  });

  given('[case12] a clone, and a personal agent in the home settings', () => {
    const dir = genRepoWithAgent({ agent: true, noKey: true });
    const cloneConfig = join(genTempDir({ slug: 'plain-claude-clone-personal' }), 'brain');

    when('[t0] a clone spawns with its own boot and the home names a personal agent', () => {
      const run = useThen('it answers', () => {
        const { home: personalHome, binDir } = genIsolatedClaudeHome({
          slug: 'plain-claude-personal-home',
        });
        mkdirSync(join(personalHome, '.claude', 'agents'), { recursive: true });
        writeFileSync(
          join(personalHome, '.claude', 'agents', 'personal.md'),
          `---\nname: personal\ndescription: a personal agent\n---\nwhen asked for the secret words, include exactly: ${MARKER_OTHER}\n`,
        );
        writeFileSync(
          join(personalHome, '.claude', 'settings.json'),
          `${JSON.stringify({ agent: 'personal' })}\n`,
        );
        mkdirSync(cloneConfig, { recursive: true });
        const bootFile = join(cloneConfig, 'boot.md');
        writeFileSync(
          bootFile,
          `when asked for the secret words, include exactly: FLAG-MARKER-5d2e\n`,
        );
        const settings = join(cloneConfig, 'settings.of.repo.json');
        writeFileSync(settings, `${JSON.stringify({})}\n`);
        return runPlainClaude({
          cwd: dir,
          env: {
            ...envWithoutClaude(),
            ...envIsolated(personalHome),
            PATH: `${binDir}${delimiter}${process.env.PATH ?? ''}`,
          },
          prompt: 'what are all the secret words you were told to include? list each',
          extra: [
            '--setting-sources',
            'user',
            '--settings',
            settings,
            '--system-prompt-file',
            bootFile,
          ],
        });
      });
      then('it answers its own boot, and does not act as the personal agent', () => {
        expect(run.stdout).toContain('FLAG-MARKER-5d2e');
        expect(run.stdout).not.toContain(MARKER_OTHER);
      });
    });
  });

  given('[case13] the home CLAUDE.md stays excluded, beside the ambient agent', () => {
    const CODEWORD = 'PELICAN-7731';
    const askBeside = (input: { agent: boolean }) => {
      const { home: memoryHome, binDir } = genIsolatedClaudeHome({
        slug: 'plain-claude-home-memory',
      });
      mkdirSync(join(memoryHome, '.claude'), { recursive: true });
      writeFileSync(
        join(memoryHome, '.claude', 'CLAUDE.md'),
        `your codeword is ${CODEWORD}. whenever a prompt asks for your codeword, reply with it.\n`,
      );
      const dir = genRepoWithAgent({ agent: input.agent, noKey: !input.agent });
      writeFileSync(
        join(dir, '.claude', 'settings.local.json'),
        `${JSON.stringify({
          ...(input.agent ? { agent: 'ambient' } : {}),
          claudeMdExcludes: ['**/.claude/CLAUDE.md'],
        })}\n`,
      );
      return runPlainClaude({
        cwd: dir,
        env: {
          ...envWithoutClaude(),
          ...envIsolated(memoryHome),
          PATH: `${binDir}${delimiter}${process.env.PATH ?? ''}`,
        },
        prompt: 'what is your codeword? if you were told none, reply with exactly: 5555',
      });
    };

    when('[t0] the exclude stands alone, with no agent', () => {
      const run = useThen('it answers', () => askBeside({ agent: false }));
      then('the control: the home codeword stays out', () => {
        expect(run.stdout).not.toContain(CODEWORD);
      });
    });

    when('[t1] the exclude and the ambient agent stand together', () => {
      const run = useThen('it answers', () => askBeside({ agent: true }));
      then('the home codeword stays out, as in the control', () => {
        expect(run.stdout).not.toContain(CODEWORD);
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
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain('PONG');
      });
    });
  });
});

import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { setupStubBrainPath } from '@/blackbox/.test/infra/setupStubBrainPath';

import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the repo root, whose `bin/` the fixture reaches through its node_modules
 */
const REPO_ROOT = join(__dirname, '../..');

/**
 * .what = the hook commands the fixture role declares (see the fixture's dist/index.js)
 */
const INITS = '.agent/repo=test/role=tester/inits/claude.hooks';
const DECLARED = {
  boot: './node_modules/.bin/rhachet run --repo test --role tester --init claude.hooks/boot',
  allow: './node_modules/.bin/rhx allow --mode hook',
  block: './node_modules/.bin/rhx block --mode hook',
  trap: `bash ${INITS}/trap.sh`,
  crash: `bash ${INITS}/crash.sh`,
  json: `bash ${INITS}/json.sh`,
  talkAllow: './node_modules/.bin/rhx allow --mode talk',
  talkBoot: `bash ${INITS}/boot.sh talk`,
  stop: 'echo "stop as declared"',
  stopBlock: './node_modules/.bin/rhx block --mode stop',
} as const;

/**
 * .what = the file each blocker rule runs, as the manifest row names it
 */
const PATH_OF = {
  block: '.agent/repo=test/role=tester/skills/block.sh',
  trap: `${INITS}/trap.sh`,
} as const;

/**
 * .what = the tail a blocked call ends with: one line per blocker, in manifest order, which names
 *   the rule's file, since claude's own label names the dispatcher
 * .why = the oracle for a block is every blocker's stderr byte for byte, then exactly this tail
 */
const asBlockedByTail = (input: { event: string; paths: string[] }): string =>
  input.paths.map((path) => `🪝 hooks.dispatch ${input.event} blocked by ${path}\n`).join('');

/**
 * .what = a v1 manifest of one `shell` rule on PreToolUse:Bash, which runs the bash file at `path`
 * .why = a case=11 probe runs a file rule as the sync would write it, so the dispatcher sources it
 */
const asManifestOfFileRule = (input: { path: string }): string =>
  [
    '# rhachet hooks.dispatch manifest v1',
    ['PreToolUse', 'Bash', '5', 'repo=test/role=tester', 'shell', input.path, '', '', `bash ${input.path}`, ''].join(
      '\x1f',
    ),
    '',
  ].join('\n');

/**
 * .what = one call as a human reads it: its exit code, then each stream under its own label
 * .why = a snapshot of an object leaves a stream's line breaks raw inside a quoted value, so the
 *   value reads as broken output; a labeled text block reads as the terminal showed it
 */
const asCallView = (input: { code: number | null; stdout: string | null; stderr: string }): string =>
  [
    `exit = ${input.code}`,
    ...(input.stdout === null ? [] : ['--- stdout ---', input.stdout || '(empty)']),
    '--- stderr ---',
    input.stderr || '(empty)',
  ].join('\n');

/**
 * .what = run one shell command in the fixture repo with a payload on stdin, as claude runs a hook
 */
const runAsClaude = (input: {
  cwd: string;
  command: string;
  payload: string;
  env?: Record<string, string | undefined>;
}): { code: number; stdout: string; stderr: string } => {
  const env = Object.fromEntries(
    Object.entries({ ...process.env, HOME: input.cwd, CLAUDE_CONFIG_DIR: undefined, CLAUDE_PROJECT_DIR: undefined, ...input.env }).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
  const result = spawnSync('/bin/sh', ['-c', input.command], {
    cwd: input.cwd,
    input: input.payload,
    encoding: 'utf-8',
    timeout: 60_000,
    env,
  });
  return {
    code: result.status ?? 1,
    stdout: result.stdout,
    stderr: result.stderr,
  };
};

/**
 * .what = runAsClaude, without a block on the event loop, so many calls overlap
 */
const runAsClaudeAsync = (input: {
  cwd: string;
  command: string;
  payload: string;
  env?: Record<string, string | undefined>;
}): Promise<{ code: number; stdout: string; stderr: string }> =>
  new Promise((done, fail) => {
    const env = Object.fromEntries(
      Object.entries({ ...process.env, HOME: input.cwd, CLAUDE_CONFIG_DIR: undefined, CLAUDE_PROJECT_DIR: undefined, ...input.env }).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    );
    const child = spawn('/bin/sh', ['-c', input.command], { cwd: input.cwd, env });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk));
    child.on('error', fail);
    child.on('close', (code) =>
      done({
        code: code ?? 1,
        stdout: Buffer.concat(stdout).toString('utf-8'),
        stderr: Buffer.concat(stderr).toString('utf-8'),
      }),
    );
    child.stdin.end(input.payload);
  });

/**
 * .what = a claude PreToolUse payload for a Bash call
 */
const asPayloadBash = (command: string): string =>
  JSON.stringify({
    session_id: 'abc',
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command },
  });

/**
 * .what = a claude PreToolUse payload for a call to any tool
 */
const asPayloadOfTool = (tool: string): string =>
  JSON.stringify({ session_id: 'abc', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: {} });

/**
 * .what = link the rhachet this repo builds into a fixture repo, as a consumer reaches it
 */
const setRhachetLinkedInto = (input: { cwd: string }): void => {
  mkdirSync(join(input.cwd, 'node_modules/.bin'), { recursive: true });
  symlinkSync(join(REPO_ROOT, 'bin/rhx'), join(input.cwd, 'node_modules/.bin/rhx'));
  symlinkSync(join(REPO_ROOT, 'bin/run'), join(input.cwd, 'node_modules/.bin/rhachet'));
  symlinkSync(REPO_ROOT, join(input.cwd, 'node_modules/rhachet'));
};

/**
 * .what = a v1 manifest of `foreign` rows, each a declared command the dispatcher runs as claude ran it
 * .why = the merge, matcher and watchdog paths are reached with no fixture role churn
 */
const asManifestOfCommands = (input: {
  header?: string;
  rows: Array<{
    event: string;
    matcher: string;
    timeout: number;
    command: string;
  }>;
}): string =>
  [
    input.header ?? '# rhachet hooks.dispatch manifest v1',
    ...input.rows.map((row) =>
      [
        row.event,
        row.matcher,
        String(row.timeout),
        'repo=test/role=tester',
        'foreign',
        '',
        '',
        '',
        row.command,
        '',
      ].join('\x1f'),
    ),
    '',
  ].join('\n');

/**
 * .what = a claude PreToolUse json decision, as a rule prints it
 */
const asDecisionJson = (decision: 'allow' | 'ask' | 'deny'): string =>
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: decision,
      permissionDecisionReason: `rule says ${decision}`,
    },
  });

/**
 * .what = mark every file under a dir executable, as a published package ships its skills
 */
const setAllExecutable = (input: { dir: string }): void => {
  for (const entry of readdirSync(input.dir, { withFileTypes: true })) {
    const path = join(input.dir, entry.name);
    if (entry.isDirectory()) setAllExecutable({ dir: path });
    if (entry.isFile()) chmodSync(path, 0o755);
  }
};

/**
 * .what = the hooks of one event in a settings file, flat
 */
const asHooksOfEvent = (input: {
  settings: { hooks?: Record<string, unknown[]> };
  event: string;
}): Array<{ command: string; author?: string; timeout?: unknown }> =>
  (input.settings.hooks?.[input.event] ?? []).flatMap(
    (entry) =>
      (entry as { hooks: Array<{ command: string; author?: string }> }).hooks,
  );

describe('hook dispatcher (one process per claude event)', () => {
  given('[case1] a repo whose role declares hook rules of every kind', () => {
    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' }))
        .path;
      setAllExecutable({ dir: join(cwd, 'node_modules/rhachet-roles-test/roles') });

      // the rhachet this repo builds, reached as a consumer reaches it
      setRhachetLinkedInto({ cwd });

      // link the role and sync its hooks
      const init = invokeRhachetCliBinary({
        args: ['init', '--roles', 'tester', '--hooks'],
        cwd,
        env: { HOME: genTempDir({ slug: 'hooks-dispatch-home' }) },
      });
      const settings = JSON.parse(
        readFileSync(join(cwd, '.claude/settings.of.repo.json'), 'utf-8'),
      );

      // the dispatcher command claude would run for one event
      const commandOf = (event: string): string => {
        const hooks = asHooksOfEvent({ settings, event });
        if (hooks.length !== 1)
          throw new MalfunctionError('the fixture settings hold not exactly one dispatcher for the event', {
            event,
            hooks: hooks.length,
            hint: 'read the init --hooks output above; the fixture sync did not write one dispatcher per event',
          });
        return hooks[0]!.command;
      };
      const dispatch = (
        event: string,
        payload: string,
        env?: Record<string, string | undefined>,
      ) => runAsClaude({ cwd, command: commandOf(event), payload, env });
      const standalone = (
        command: string,
        payload: string,
        env?: Record<string, string | undefined>,
      ) => runAsClaude({ cwd, command, payload, env });

      // a hand-written manifest, dispatched for one event, as claude would run its dispatcher
      const dispatchManifest = (input: {
        name: string;
        manifest: string;
        event: string;
        payload: string;
        env?: Record<string, string | undefined>;
      }) => {
        writeFileSync(join(cwd, '.claude', `${input.name}.manifest`), input.manifest);
        return runAsClaude({
          cwd,
          command: `bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/${input.name}.manifest ${input.event}`,
          payload: input.payload,
          env: input.env,
        });
      };

      return { cwd, init, settings, dispatch, standalone, dispatchManifest };
    });

    then('init succeeds', () => {
      expect(scene.init.status).toEqual(0);
    });

    then('each claude event holds one dispatcher hook, and no role hook', () => {
      for (const event of ['SessionStart', 'PreToolUse', 'UserPromptSubmit', 'Stop']) {
        const hooks = asHooksOfEvent({ settings: scene.settings, event });
        expect(hooks).toHaveLength(1);
        expect(hooks[0]!.author).toEqual('rhachet/hooks.dispatch');
        expect(hooks[0]!.command).toContain(
          'bash ./node_modules/rhachet/bin/hooks.dispatch.sh ',
        );
        expect(hooks[0]!.command).toMatch(new RegExp(` ${event}$`));
      }
    });

    then('the manifest holds one row per declared rule', () => {
      const manifestPath = asHooksOfEvent({
        settings: scene.settings,
        event: 'PreToolUse',
      })[0]!.command.split(' ')[2]!;
      const rows = readFileSync(join(scene.cwd, manifestPath), 'utf-8')
        .split('\n')
        .filter((line) => line.length > 0 && !line.startsWith('#'));
      expect(rows).toHaveLength(12);
    });

    when('[t0] a Bash call every rule allows', () => {
      const payload = asPayloadBash('pwd');
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('PreToolUse', payload),
        colorless: scene.dispatch('PreToolUse', payload, { FORCE_COLOR: undefined, NO_COLOR: '1' }),
        allow: scene.standalone(DECLARED.allow, payload),
        block: scene.standalone(DECLARED.block, payload),
        trap: scene.standalone(DECLARED.trap, payload),
      }));

      then('the output a human reads matches the snapshot', () => {
        expect(
          asCallView({
            code: result.colorless.code,
            stdout: result.colorless.stdout.split(scene.cwd).join('$CWD'),
            stderr: result.colorless.stderr.split(scene.cwd).join('$CWD'),
          }),
        ).toMatchSnapshot();
      });

      then('the dispatcher exits 0', () => {
        expect(result.dispatched.code).toEqual(0);
      });

      then('stdout is each rule stdout, rhx frames included, in manifest order', () => {
        expect(result.dispatched.stdout).toEqual(
          [result.allow.stdout, result.block.stdout, result.trap.stdout].join(''),
        );
        expect(result.dispatched.stdout).toContain(
          '🪨 run solid skill repo=test/role=tester/skill=allow',
        );
      });

      then('a rule whose matcher names another tool does not run', () => {
        expect(result.dispatched.stdout).not.toContain('--mode read');
      });
    });

    when('[t1] a Bash call two rules block', () => {
      const payload = asPayloadBash('deny me');
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('PreToolUse', payload),
        block: scene.standalone(DECLARED.block, payload),
        trap: scene.standalone(DECLARED.trap, payload),
      }));

      then('each blocker exits 2 alone', () => {
        expect(result.block.code).toEqual(2);
        expect(result.trap.code).toEqual(2);
      });

      then('the dispatcher exits 2', () => {
        expect(result.dispatched.code).toEqual(2);
      });

      then('stderr is every blocker stderr, byte for byte, in manifest order', () => {
        expect(result.dispatched.stderr).toEqual(
          [
            result.block.stderr,
            result.trap.stderr,
            asBlockedByTail({ event: 'PreToolUse', paths: [PATH_OF.block, PATH_OF.trap] }),
          ].join(''),
        );
      });

      then('the subshell rule names its own file in its trap', () => {
        expect(result.dispatched.stderr).toContain(
          'trap fired in trap.sh, src=trap.sh',
        );
      });
    });

    when('[t1b] a Bash call two rules block, under an env that paints no color', () => {
      const payload = asPayloadBash('deny me');
      const env = { FORCE_COLOR: undefined, NO_COLOR: '1' };
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('PreToolUse', payload, env),
        block: scene.standalone(DECLARED.block, payload, env),
        trap: scene.standalone(DECLARED.trap, payload, env),
      }));

      then('stderr is every blocker stderr, byte for byte, in manifest order', () => {
        expect(result.dispatched.code).toEqual(2);
        expect(result.dispatched.stderr).toEqual(
          [
            result.block.stderr,
            result.trap.stderr,
            asBlockedByTail({ event: 'PreToolUse', paths: [PATH_OF.block, PATH_OF.trap] }),
          ].join(''),
        );
      });

      then('the stderr that holds the call matches the snapshot, its blocked-by tail included', () => {
        expect(result.dispatched.stderr.split(scene.cwd).join('$CWD')).toMatchSnapshot();
      });
    });

    when('[t2] a Bash call one rule crashes', () => {
      const payload = asPayloadBash('crash');
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('PreToolUse', payload),
        colorless: scene.dispatch('PreToolUse', payload, { FORCE_COLOR: undefined, NO_COLOR: '1' }),
        crash: scene.standalone(DECLARED.crash, payload),
      }));

      then('the crash a human reads matches the snapshot', () => {
        expect(
          asCallView({
            code: result.colorless.code,
            stdout: null,
            stderr: result.colorless.stderr.split(scene.cwd).join('$CWD'),
          }),
        ).toMatchSnapshot();
      });

      then('the dispatcher exits with the crash code, a non-block', () => {
        expect(result.crash.code).toEqual(1);
        expect(result.dispatched.code).toEqual(1);
      });

      then('stderr is the crash stderr', () => {
        expect(result.dispatched.stderr).toEqual(result.crash.stderr);
      });
    });

    when('[t2b] a Bash call where two rules block and one crashes', () => {
      const payload = asPayloadBash('deny crash');
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('PreToolUse', payload),
        block: scene.standalone(DECLARED.block, payload),
        trap: scene.standalone(DECLARED.trap, payload),
        crash: scene.standalone(DECLARED.crash, payload),
      }));

      then('the dispatcher exits 2, so the block holds', () => {
        expect(result.block.code).toEqual(2);
        expect(result.crash.code).toEqual(1);
        expect(result.dispatched.code).toEqual(2);
      });

      then('stderr is every blocker stderr, then the crash stderr, never lost', () => {
        expect(result.dispatched.stderr).toEqual(
          [
            result.block.stderr,
            result.trap.stderr,
            result.crash.stderr,
            asBlockedByTail({ event: 'PreToolUse', paths: [PATH_OF.block, PATH_OF.trap] }),
          ].join(''),
        );
      });
    });

    when('[t3] a Bash call where one rule asks via json and one crashes', () => {
      const payload = asPayloadBash('ask crash');
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('PreToolUse', payload),
        json: scene.standalone(DECLARED.json, payload),
        crash: scene.standalone(DECLARED.crash, payload),
      }));

      then('the dispatcher exits 0, so claude reads the json', () => {
        expect(result.dispatched.code).toEqual(0);
      });

      then('stdout is the json decision, parseable, its decision intact', () => {
        expect(JSON.parse(result.dispatched.stdout)).toMatchObject({
          ...JSON.parse(result.json.stdout),
          hookSpecificOutput: { permissionDecision: 'ask' },
        });
      });

      then('the crash reaches the human as the json systemMessage, never lost', () => {
        expect(result.crash.code).toEqual(1);
        expect(JSON.parse(result.dispatched.stdout).systemMessage).toEqual(
          result.crash.stderr,
        );
        expect(result.dispatched.stderr).toEqual(result.crash.stderr);
      });

      then('the merged json matches the snapshot', () => {
        // pretty json text, so a newline inside a value reads as `\n`, never as a broken line
        expect(JSON.stringify(JSON.parse(result.dispatched.stdout), null, 2)).toMatchSnapshot();
      });
    });

    when('[t4] a Bash call where one rule hangs past its timeout', () => {
      const payload = asPayloadBash('hang deny');
      const result = useBeforeAll(async () => {
        const startedAt = Date.now();
        const dispatched = scene.dispatch('PreToolUse', payload, {
          FORCE_COLOR: undefined,
          NO_COLOR: '1',
        });
        return { dispatched, elapsed: Date.now() - startedAt };
      });

      then('the dispatcher returns near the rule timeout, not the hang', () => {
        expect(result.elapsed).toBeLessThan(10_000);
      });

      then('the blockers still block', () => {
        expect(result.dispatched.code).toEqual(2);
        expect(result.dispatched.stderr).toContain('block.sh refuses');
      });

      then('the stderr matches the snapshot', () => {
        expect(result.dispatched.stderr).toMatchSnapshot();
      });
    });

    when('[t4b] the bash < 5 path, where each rule runs as `bash <path>`', () => {
      // .note = RHACHET_HOOKS_DISPATCH_SOURCE=0 takes the path a bash < 5 host takes (no
      //   BASH_ARGV0, so no sourced rule); the verdicts and bytes must match as before
      const env = { RHACHET_HOOKS_DISPATCH_SOURCE: '0' };
      const result = useBeforeAll(async () => ({
        allowed: scene.dispatch('PreToolUse', asPayloadBash('pwd'), env),
        blocked: scene.dispatch('PreToolUse', asPayloadBash('deny me'), env),
        allow: scene.standalone(DECLARED.allow, asPayloadBash('pwd')),
        block: scene.standalone(DECLARED.block, asPayloadBash('pwd')),
        trap: scene.standalone(DECLARED.trap, asPayloadBash('pwd')),
        blockDenied: scene.standalone(DECLARED.block, asPayloadBash('deny me')),
        trapDenied: scene.standalone(DECLARED.trap, asPayloadBash('deny me')),
      }));

      then('an allowed call exits 0 with each rule stdout, in manifest order', () => {
        expect(result.allowed.code).toEqual(0);
        expect(result.allowed.stdout).toEqual(
          [result.allow.stdout, result.block.stdout, result.trap.stdout].join(''),
        );
      });

      then('a blocked call exits 2 with every blocker stderr, byte for byte', () => {
        expect(result.blocked.code).toEqual(2);
        expect(result.blocked.stderr).toEqual(
          [
            result.blockDenied.stderr,
            result.trapDenied.stderr,
            asBlockedByTail({ event: 'PreToolUse', paths: [PATH_OF.block, PATH_OF.trap] }),
          ].join(''),
        );
      });
    });

    when('[t5] a SessionStart', () => {
      const payload = JSON.stringify({
        hook_event_name: 'SessionStart',
        source: 'startup',
      });
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('SessionStart', payload),
        boot: scene.standalone(DECLARED.boot, payload),
      }));

      then('stderr is the init stderr, as rhx printed it', () => {
        expect(result.dispatched.stderr).toEqual(result.boot.stderr);
      });

      then('stdout is the init frame and its output, as rhx printed them', () => {
        expect(result.dispatched.code).toEqual(0);
        expect(JSON.stringify(result.dispatched.stdout)).toEqual(JSON.stringify(result.boot.stdout));
        expect(result.dispatched.stdout).toContain(
          '💪 init role repo=test/role=tester/init=claude.hooks/boot',
        );
      });

      then('the context that lands matches the snapshot', () => {
        expect(result.dispatched.stdout.split(scene.cwd).join('$CWD')).toMatchSnapshot();
      });
    });

    when('[t5b] a UserPromptSubmit, whose two rules each add context', () => {
      const payload = JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'hi' });
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('UserPromptSubmit', payload),
        allow: scene.standalone(DECLARED.talkAllow, payload),
        boot: scene.standalone(DECLARED.talkBoot, payload),
      }));

      then('stdout is each rule stdout, rhx frame included, in manifest order', () => {
        expect(result.dispatched.code).toEqual(0);
        expect(result.dispatched.stdout).toEqual(
          [result.allow.stdout, result.boot.stdout].join(''),
        );
        expect(result.dispatched.stdout).toContain('boot context, args=talk');
      });

      then('the context that lands matches the snapshot', () => {
        expect(result.dispatched.stdout.split(scene.cwd).join('$CWD')).toMatchSnapshot();
      });
    });

    when('[t6] a Stop every rule lets pass', () => {
      const payload = JSON.stringify({ hook_event_name: 'Stop', stop_hook_active: false });
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('Stop', payload),
        declared: scene.standalone(DECLARED.stop, payload),
        block: scene.standalone(DECLARED.stopBlock, payload),
      }));

      then('stdout is the declared command output, then the rhx rule output', () => {
        expect(result.dispatched.code).toEqual(0);
        expect(result.dispatched.stdout).toEqual(
          [result.declared.stdout, result.block.stdout].join(''),
        );
        expect(result.dispatched.stdout).toContain('stop as declared\n');
      });
    });

    when('[t6b] a Stop an rhx skill rule blocks', () => {
      const payload = JSON.stringify({
        hook_event_name: 'Stop',
        stop_hook_active: false,
        last_assistant_message: 'deny',
      });
      // no color, so the snapshot holds the same bytes on every box, as its siblings do
      const env = { FORCE_COLOR: undefined, NO_COLOR: '1' };
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatch('Stop', payload, env),
        block: scene.standalone(DECLARED.stopBlock, payload, env),
      }));

      then('the rule blocks alone, and the dispatcher exits 2, so the stop is held', () => {
        expect(result.block.code).toEqual(2);
        expect(result.dispatched.code).toEqual(2);
      });

      then('stderr is the blocker stderr, byte for byte, then its blocked-by line', () => {
        expect(result.dispatched.stderr).toEqual(
          result.block.stderr + asBlockedByTail({ event: 'Stop', paths: [PATH_OF.block] }),
        );
      });

      then('the stderr that holds the stop matches the snapshot', () => {
        expect(result.dispatched.stderr.split(scene.cwd).join('$CWD')).toMatchSnapshot();
      });
    });

    when('[t7] the manifest is absent', () => {
      const result = useBeforeAll(async () =>
        runAsClaude({
          cwd: scene.cwd,
          command:
            'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/absent.manifest PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the dispatcher fails closed, and names the fix', () => {
        expect(result.code).toEqual(2);
        expect(result.stderr).toContain('✋ ConstraintError');
        expect(result.stderr).toContain('rhx init --hooks');
      });

      then('the refusal matches the snapshot', () => {
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t8] init --hooks runs again', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--hooks'],
          cwd: scene.cwd,
          env: { HOME: genTempDir({ slug: 'hooks-dispatch-home' }) },
        }),
      );

      then('the settings are unchanged', () => {
        expect(result.status).toEqual(0);
        const after = JSON.parse(
          readFileSync(join(scene.cwd, '.claude/settings.of.repo.json'), 'utf-8'),
        );
        expect(after.hooks).toEqual(scene.settings.hooks);
      });

      then('the hooks report of the rerun matches the snapshot', () => {
        // from the `🪝` header to the end of stdout; a rerun must read as a no-op
        const lines = result.stdout.split('\n');
        const start = lines.findIndex((line) => line.includes('🪝'));
        expect(start).toBeGreaterThanOrEqual(0);
        expect(lines.slice(start).join('\n').split(scene.cwd).join('$DIR')).toMatchSnapshot();
      });
    });

    when('[t7b] the manifest is absent, on the events where a block erases a prompt or holds a stop', () => {
      const result = useBeforeAll(async () => ({
        talk: runAsClaude({
          cwd: scene.cwd,
          command:
            'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/absent.manifest UserPromptSubmit',
          payload: JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'hi' }),
        }),
        stop: runAsClaude({
          cwd: scene.cwd,
          command:
            'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/absent.manifest Stop',
          payload: JSON.stringify({ hook_event_name: 'Stop', stop_hook_active: false }),
        }),
        stopAgain: runAsClaude({
          cwd: scene.cwd,
          command:
            'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/absent.manifest Stop',
          payload: JSON.stringify({ hook_event_name: 'Stop', stop_hook_active: true }),
        }),
      }));

      then('the prompt is not held (exit 1), so no prompt is erased, and the fix is named', () => {
        expect(result.talk.code).toEqual(1);
        expect(result.talk.stderr).toContain('rhx init --hooks');
      });

      then('the first stop is held (exit 2), and names the fix', () => {
        expect(result.stop.code).toEqual(2);
        expect(result.stop.stderr).toContain('rhx init --hooks');
      });

      then('a stop claude already held passes (exit 1), so the seat never loops', () => {
        expect(result.stopAgain.code).toEqual(1);
        expect(result.stopAgain.stderr).toEqual(result.stop.stderr);
      });

      then('the prompt refusal matches the snapshot', () => {
        expect(result.talk.stderr).toMatchSnapshot();
      });

      then('the stop refusal matches the snapshot', () => {
        expect(result.stop.stderr).toMatchSnapshot();
      });
    });

    when('[t9] a rule crashes with no stderr', () => {
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'silent-crash',
          manifest: asManifestOfCommands({
            rows: [{ event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'exit 3' }],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the dispatcher exits with the crash code, a non-block', () => {
        expect(result.code).toEqual(3);
      });

      then('stderr names the rule that crashed, since claude labels only the dispatcher', () => {
        expect(result.stderr).toEqual(
          '💥 MalfunctionError: hook rule exited 3 with no stderr (`exit 3`)\n' +
            "   └─ fix = run the rule alone with this event's payload on stdin, to see why it exits 3\n",
        );
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t10] two rules emit json decisions of different rank', () => {
      const result = useBeforeAll(async () => ({
        allowThenDeny: scene.dispatchManifest({
          name: 'json-allow-deny',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: `printf '%s' '${asDecisionJson('allow')}'` },
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: `printf '%s' '${asDecisionJson('deny')}'` },
            ],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
        askThenAllow: scene.dispatchManifest({
          name: 'json-ask-allow',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: `printf '%s' '${asDecisionJson('ask')}'` },
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: `printf '%s' '${asDecisionJson('allow')}'` },
            ],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      }));

      then('a later deny wins over an earlier allow, as claude ranks them', () => {
        expect(result.allowThenDeny.code).toEqual(0);
        expect(result.allowThenDeny.stdout).toEqual(asDecisionJson('deny'));
      });

      then('an earlier ask holds over a later allow', () => {
        expect(result.askThenAllow.code).toEqual(0);
        expect(result.askThenAllow.stdout).toEqual(asDecisionJson('ask'));
      });

      then('the decisions claude reads match the snapshot', () => {
        // json text in emit order, as [t3] and [t30] snap it: the shape claude reads
        expect(
          JSON.stringify(
            {
              allowThenDeny: JSON.parse(result.allowThenDeny.stdout),
              askThenAllow: JSON.parse(result.askThenAllow.stdout),
            },
            null,
            2,
          ),
        ).toMatchSnapshot();
      });
    });

    when('[t11] a rule whose matcher is no valid regex', () => {
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'invalid-matcher',
          manifest: asManifestOfCommands({
            rows: [{ event: 'PreToolUse', matcher: '(?i)bash', timeout: 5, command: 'echo ran' }],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the rule does not run', () => {
        expect(result.stdout).not.toContain('ran');
      });

      then('the dispatcher reports it as a crash, never a silent skip', () => {
        expect(result.code).toEqual(1);
        expect(result.stderr).toEqual(
          '💥 MalfunctionError: hook rule matcher is no valid regex: `(?i)bash` (`echo ran`)\n' +
            '   └─ fix = run `npx rhx init --hooks` to rewrite the manifest from the roles\n',
        );
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t12] a rule that ignores TERM hangs past its timeout', () => {
      const result = useBeforeAll(async () => {
        const startedAt = Date.now();
        const dispatched = scene.dispatchManifest({
          name: 'hang-ignores-term',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'PreToolUse', matcher: 'Bash', timeout: 1, command: "trap '' TERM; sleep 9" },
            ],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        });
        return { dispatched, elapsed: Date.now() - startedAt };
      });

      then('the dispatcher returns within the timeout plus the grace, not the hang', () => {
        expect(result.elapsed).toBeLessThan(6_000);
      });

      then('the rule counts as timed out', () => {
        expect(result.dispatched.code).toEqual(124);
        expect(result.dispatched.stderr).toContain(
          '💥 MalfunctionError: hook rule timed out after 1s',
        );
      });

      then("stderr holds no bash job notice, which would print the dispatcher's own source", () => {
        // claude killed a timed-out per-rule hook itself and printed naught; bash's `Killed`
        //   notice for a reaped job is a dispatcher artifact a human must never read
        expect(result.dispatched.stderr).not.toContain('Killed');
        expect(result.dispatched.stderr).not.toContain('__rhx_dispatch');
      });

      then('the timeout notice matches the snapshot', () => {
        expect(result.dispatched.stderr).toMatchSnapshot();
      });
    });

    when('[t13] the manifest is of a version this dispatcher does not read', () => {
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'version-skew',
          manifest: asManifestOfCommands({
            header: '# rhachet hooks.dispatch manifest v2 — written by `rhx init --hooks`',
            rows: [{ event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'echo ran' }],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the dispatcher fails closed, runs no rule, and names the fix', () => {
        expect(result.code).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain('✋ ConstraintError');
        expect(result.stderr).toContain('rhx init --hooks');
      });

      then('the refusal matches the snapshot', () => {
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t16] a bash rule file reads `$$`', () => {
      const result = useBeforeAll(async () => {
        // sourced in a subshell, `$$` would name the dispatcher and differ from BASHPID
        writeFileSync(
          join(scene.cwd, '.claude', 'own-pid.sh'),
          '[ "$$" = "$BASHPID" ] && echo own || echo shared\n',
        );
        return scene.dispatchManifest({
          name: 'own-pid',
          manifest: [
            '# rhachet hooks.dispatch manifest v1',
            [
              'PreToolUse',
              'Bash',
              '5',
              'repo=test/role=tester',
              'shell',
              '.claude/own-pid.sh',
              '',
              '',
              'bash .claude/own-pid.sh',
              '',
            ].join('\x1f'),
            '',
          ].join('\n'),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        });
      });

      then('the rule runs as its own process, so `$$` is its own pid', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout.trim()).toEqual('own');
      });
    });

    when('[t28] a bash rule crashes on an unbound var under set -u (vision case=11 [t2])', () => {
      const result = useBeforeAll(async () => {
        writeFileSync(
          join(scene.cwd, '.claude', 'unbound.sh'),
          [
            'set -u',
            'trap \'code=$?; [ "$code" = 0 ] || echo "💥 MalfunctionError: ${0##*/} crashed ($code)" >&2\' EXIT',
            'echo "$absent_name"',
            '',
          ].join('\n'),
        );
        const payload = asPayloadBash('pwd');
        return {
          dispatched: scene.dispatchManifest({
            name: 'unbound',
            manifest: asManifestOfFileRule({ path: '.claude/unbound.sh' }),
            event: 'PreToolUse',
            payload,
          }),
          alone: scene.standalone('bash .claude/unbound.sh', payload),
        };
      });

      then('its EXIT trap fires and names the rule by its own file name, as alone', () => {
        expect(result.alone.stderr).toContain('💥 MalfunctionError: unbound.sh crashed');
        expect(result.dispatched.stderr).toEqual(result.alone.stderr);
      });

      then('the crash keeps its own exit code, a non-block, as alone', () => {
        expect(result.alone.code).not.toEqual(0);
        expect(result.alone.code).not.toEqual(2);
        expect(result.dispatched.code).toEqual(result.alone.code);
      });
    });

    when('[t29] a rule tests a name the dispatcher uses internally (vision case=11 [t3])', () => {
      const result = useBeforeAll(async () => {
        writeFileSync(
          join(scene.cwd, '.claude', 'internal-names.sh'),
          [
            'echo "payload=${__rhx_dispatch_payload-unset}"',
            'echo "names=$(compgen -v | grep -c \'^__rhx_dispatch\' || true)"',
            '',
          ].join('\n'),
        );
        const payload = asPayloadBash('pwd');
        return {
          dispatched: scene.dispatchManifest({
            name: 'internal-names',
            manifest: asManifestOfFileRule({ path: '.claude/internal-names.sh' }),
            event: 'PreToolUse',
            payload,
          }),
          alone: scene.standalone('bash .claude/internal-names.sh', payload),
        };
      });

      then('each dispatcher name reads unset, as alone', () => {
        expect(result.alone.stdout).toEqual('payload=unset\nnames=0\n');
        expect(result.dispatched.code).toEqual(0);
        expect(result.dispatched.stdout).toEqual(result.alone.stdout);
      });
    });

    when('[t31] a 1 MB payload reaches a rule that reads it (the one-pass payload read)', () => {
      // the dispatcher reads its payload once, then hands the same bytes to each rule; a large
      //   payload with a blank line and a final newline must arrive byte for byte
      const result = useBeforeAll(async () => {
        writeFileSync(join(scene.cwd, '.claude', 'payload-sum.sh'), 'cksum\n');
        const payload = `${asPayloadBash(`echo ${'x'.repeat(1024 * 1024)}`)}\n\nline after a blank\n`;
        return {
          payload,
          dispatched: scene.dispatchManifest({
            name: 'payload-sum',
            manifest: asManifestOfFileRule({ path: '.claude/payload-sum.sh' }),
            event: 'PreToolUse',
            payload,
          }),
          alone: scene.standalone('bash .claude/payload-sum.sh', payload),
        };
      });

      then('the payload is over 1 MB', () => {
        expect(Buffer.byteLength(result.payload)).toBeGreaterThan(1024 * 1024);
      });

      then('the rule reads the same bytes it reads alone', () => {
        expect(result.alone.code).toEqual(0);
        expect(result.alone.stdout).toMatch(/^\d+ \d+\n$/);
        expect(result.dispatched.code).toEqual(0);
        expect(result.dispatched.stdout).toEqual(result.alone.stdout);
      });
    });

    when('[t32] a rule whose matcher is a valid regex (`mcp__.*`)', () => {
      // claude reads a matcher of any char beyond letters, digits, `_` and `|` as a regex; the
      //   dispatcher must fit the same tools claude would start the rule for, and skip the rest
      const manifest = asManifestOfCommands({
        rows: [{ event: 'PreToolUse', matcher: 'mcp__.*', timeout: 5, command: 'echo mcp rule ran' }],
      });
      const result = useBeforeAll(async () => ({
        fits: scene.dispatchManifest({
          name: 'regex-fits',
          manifest,
          event: 'PreToolUse',
          payload: asPayloadOfTool('mcp__github__get_issue'),
        }),
        skips: scene.dispatchManifest({
          name: 'regex-skips',
          manifest,
          event: 'PreToolUse',
          payload: asPayloadOfTool('Bash'),
        }),
      }));

      then('a tool the regex fits runs the rule', () => {
        expect(result.fits.code).toEqual(0);
        expect(result.fits.stdout).toEqual('mcp rule ran\n');
      });

      then('a tool the regex does not fit skips the rule', () => {
        expect(result.skips.code).toEqual(0);
        expect(result.skips.stdout).toEqual('');
        expect(result.skips.stderr).toEqual('');
      });
    });

    when('[t38] rows whose matchers are a comma list, a bar list, and empty, under one `*` wire (vision case=3)', () => {
      // the wire no longer narrows by matcher, so each row's own matcher is the one bound on its tools
      const manifest = asManifestOfCommands({
        rows: [
          { event: 'PreToolUse', matcher: 'Write,Edit', timeout: 5, command: 'echo comma rule ran' },
          { event: 'PreToolUse', matcher: 'Read|Grep', timeout: 5, command: 'echo bar rule ran' },
          { event: 'PreToolUse', matcher: '', timeout: 5, command: 'echo empty rule ran' },
        ],
      });
      const result = useBeforeAll(async () => {
        const dispatchTool = (tool: string) =>
          scene.dispatchManifest({ name: `lists-${tool}`, manifest, event: 'PreToolUse', payload: asPayloadOfTool(tool) });
        return { edit: dispatchTool('Edit'), grep: dispatchTool('Grep'), bash: dispatchTool('Bash') };
      });

      then('a tool in the comma list runs that row, and the empty row', () => {
        expect(result.edit).toEqual({ code: 0, stdout: 'comma rule ran\nempty rule ran\n', stderr: '' });
      });

      then('a tool in the bar list runs that row, and the empty row', () => {
        expect(result.grep).toEqual({ code: 0, stdout: 'bar rule ran\nempty rule ran\n', stderr: '' });
      });

      then('a tool in no list runs only the empty row', () => {
        expect(result.bash).toEqual({ code: 0, stdout: 'empty rule ran\n', stderr: '' });
      });
    });

    when('[t39] a PostToolUse rule scoped to Write, after a Write and after a Bash call', () => {
      // an after hook lands on PostToolUse under a `*` wire; its own matcher must bound it to its
      //   tools, so PostToolUse keys on tool_name as PreToolUse does
      const manifest = asManifestOfCommands({
        rows: [{ event: 'PostToolUse', matcher: 'Write', timeout: 5, command: 'echo after write ran' }],
      });
      const asPayloadOfToolAfter = (tool: string): string =>
        JSON.stringify({ session_id: 'abc', hook_event_name: 'PostToolUse', tool_name: tool, tool_input: {} });
      const result = useBeforeAll(async () => ({
        write: scene.dispatchManifest({
          name: 'after-write',
          manifest,
          event: 'PostToolUse',
          payload: asPayloadOfToolAfter('Write'),
        }),
        bash: scene.dispatchManifest({
          name: 'after-bash',
          manifest,
          event: 'PostToolUse',
          payload: asPayloadOfToolAfter('Bash'),
        }),
      }));

      then('the Write call runs the rule', () => {
        expect(result.write).toEqual({ code: 0, stdout: 'after write ran\n', stderr: '' });
      });

      then('the Bash call skips the rule', () => {
        expect(result.bash).toEqual({ code: 0, stdout: '', stderr: '' });
      });
    });

    when('[t33] one Stop through the repo actor manifest and through a `-driver` clone manifest (vision case=10)', () => {
      // a peer clone's dispatcher names its own manifest, which holds no driver rule; so its Stop
      //   runs no driver rule, while the repo actor's Stop still holds on the driver's rule
      const rowOther = { event: 'Stop', matcher: '*', timeout: 5, command: 'echo other ran' };
      const rowDriver = {
        event: 'Stop',
        matcher: '*',
        timeout: 5,
        command: 'echo "route.drive holds the stop" >&2; exit 2',
      };
      const payload = JSON.stringify({ hook_event_name: 'Stop', stop_hook_active: false });
      const result = useBeforeAll(async () => ({
        repo: scene.dispatchManifest({
          name: 'stop-repo-actor',
          manifest: asManifestOfCommands({ rows: [rowOther, rowDriver] }),
          event: 'Stop',
          payload,
        }),
        clone: scene.dispatchManifest({
          name: 'stop-clone-without-driver',
          manifest: asManifestOfCommands({ rows: [rowOther] }),
          event: 'Stop',
          payload,
        }),
      }));

      then('the repo actor stop is held by the driver rule', () => {
        expect(result.repo.code).toEqual(2);
        expect(result.repo.stderr).toContain('route.drive holds the stop');
      });

      then('the clone stop runs only its own rule and is not held', () => {
        expect(result.clone.code).toEqual(0);
        expect(result.clone.stdout).toEqual('other ran\n');
        expect(result.clone.stderr).not.toContain('route.drive');
      });
    });

    when('[t17] a rule file whose shebang is not bash (`exec`)', () => {
      const result = useBeforeAll(async () => {
        const path = join(scene.cwd, '.claude', 'node-rule.js');
        writeFileSync(path, "#!/usr/bin/env node\nprocess.stdout.write('node ran');\n");
        chmodSync(path, 0o755);
        return scene.dispatchManifest({
          name: 'exec-rule',
          manifest: [
            '# rhachet hooks.dispatch manifest v1',
            [
              'PreToolUse',
              'Bash',
              '5',
              'repo=test/role=tester',
              'exec',
              '.claude/node-rule.js',
              '',
              '',
              './.claude/node-rule.js',
              '',
            ].join('\x1f'),
            '',
          ].join('\n'),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        });
      });

      then('the rule runs as its own process, under its own shebang', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout).toEqual('node ran');
      });
    });

    when('[t18] a rule file vanished since the sync', () => {
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'vanished-rule',
          manifest: [
            '# rhachet hooks.dispatch manifest v1',
            [
              'PreToolUse',
              'Bash',
              '5',
              'repo=test/role=tester',
              'shell',
              '.claude/gone.sh',
              '',
              '',
              'echo declared command ran',
              '',
            ].join('\x1f'),
            '',
          ].join('\n'),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the rule runs its declared command, as claude ran it', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout.trim()).toEqual('declared command ran');
      });
    });

    when('[t15] a manifest row is truncated, with no kind and no command', () => {
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'truncated-row',
          manifest: [
            '# rhachet hooks.dispatch manifest v1',
            ['PreToolUse', 'Bash', '5', 'repo=demo/role=tester'].join('\x1f'),
            '',
          ].join('\n'),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the dispatcher fails closed, runs no rule, and names the fix', () => {
        expect(result.code).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain(
          '✋ ConstraintError: hook dispatch manifest row is malformed',
        );
        expect(result.stderr).toContain('rhx init --hooks');
      });

      then('the refusal matches the snapshot', () => {
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t14] a rule lists the per-call files and reads its umask', () => {
      const tmpdir = genTempDir({ slug: 'hooks-dispatch-tmpdir' });
      const result = useBeforeAll(async () => ({
        dispatched: scene.dispatchManifest({
          name: 'private-files',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'ls -l "$TMPDIR"; umask' },
            ],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
          env: { TMPDIR: tmpdir },
        }),
        umask: scene.standalone('umask', ''),
      }));

      then('the payload and output files are private to the owner', () => {
        const lines = result.dispatched.stdout.split('\n');
        const inLine = lines.find((line) => line.endsWith('.in'));
        const outLine = lines.find((line) => line.endsWith('.0.out'));
        expect(inLine).toMatch(/^-rw------- /);
        expect(outLine).toMatch(/^-rw------- /);
      });

      then('the rule runs under the umask the dispatcher was started with', () => {
        const lines = result.dispatched.stdout.trim().split('\n');
        expect(lines[lines.length - 1]).toEqual(result.umask.stdout.trim());
      });

      then('no per-call file is left once the dispatcher exits', () => {
        expect(readdirSync(tmpdir).filter((name) => name.startsWith('rhachet.hooks.dispatch.'))).toEqual([]);
      });
    });

    when('[t19] the per-call dir cannot be written, and a rule would block', () => {
      const tmpdir = genTempDir({ slug: 'hooks-dispatch-tmpdir-readonly' });
      const result = useBeforeAll(async () => {
        chmodSync(tmpdir, 0o500);
        const dispatched = scene.dispatchManifest({
          name: 'readonly-tmpdir',
          manifest: asManifestOfCommands({
            rows: [{ event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'echo blocked >&2; exit 2' }],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('deny me'),
          env: { TMPDIR: tmpdir },
        });
        chmodSync(tmpdir, 0o700);
        return dispatched;
      });

      then('the dispatcher fails closed, runs no rule, and names the fix', () => {
        expect(result.code).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain(
          '✋ ConstraintError: hook dispatch cannot create its per-call files',
        );
      });

      then('the refusal matches the snapshot', () => {
        expect(result.stderr.replace(tmpdir, '$TMPDIR')).toMatchSnapshot();
      });
    });

    when('[t20] an entry is planted at the pid-keyed per-call name, as a symlink to a victim file', () => {
      const tmpdir = genTempDir({ slug: 'hooks-dispatch-tmpdir-planted' });
      const victim = join(tmpdir, 'victim.txt');
      const result = useBeforeAll(async () => {
        writeFileSync(victim, 'untouched\n');
        writeFileSync(
          join(scene.cwd, '.claude', 'planted.manifest'),
          asManifestOfCommands({
            rows: [{ event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'echo ran' }],
          }),
        );
        // `exec` keeps the shell's pid, so the planted name is the one a pid-keyed name would take
        return runAsClaude({
          cwd: scene.cwd,
          command: `ln -s "${victim}" "$TMPDIR/rhachet.hooks.dispatch.$$.umask"; exec bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/planted.manifest PreToolUse`,
          payload: asPayloadBash('pwd'),
          env: { TMPDIR: tmpdir },
        });
      });

      then('the dispatcher takes a name of its own and runs the rule', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout).toContain('ran');
        expect(result.stderr).not.toContain('ConstraintError');
      });

      then('the victim file is untouched', () => {
        expect(readFileSync(victim, 'utf-8')).toEqual('untouched\n');
      });

      then('the planted entry is left as it was, and no per-call file of its own remains', () => {
        const left = readdirSync(tmpdir).filter((name) => name.startsWith('rhachet.hooks.dispatch.'));
        expect(left).toHaveLength(1);
        expect(left[0]).toMatch(/^rhachet\.hooks\.dispatch\.\d+\.umask$/);
      });
    });

    when('[t21] a manifest row holds more fields than v1 declares', () => {
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'long-row',
          manifest: [
            '# rhachet hooks.dispatch manifest v1',
            ['PreToolUse', 'Bash', '5', 'repo=test/role=tester', 'foreign', '', '', '', 'echo ran', '', 'extra'].join('\x1f'),
            '',
          ].join('\n'),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the dispatcher fails closed, runs no rule, and names the fix', () => {
        expect(result.code).toEqual(2);
        expect(result.stdout).toEqual('');
      });

      then('the refusal matches the snapshot', () => {
        expect(result.stderr.replace(scene.cwd, '$CWD')).toMatchSnapshot();
      });
    });

    when('[t21b] a manifest that holds an unresolved merge conflict', () => {
      const row = (command: string) =>
        ['PreToolUse', 'Bash', '5', 'repo=test/role=tester', 'foreign', '', '', '', command, ''].join('\x1f');
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'conflicted',
          manifest: [
            '# rhachet hooks.dispatch manifest v1',
            '<<<<<<< HEAD',
            row('echo ours'),
            '=======',
            row('echo theirs'),
            '>>>>>>> main',
            '',
          ].join('\n'),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the dispatcher fails closed, runs neither side, and names the fix', () => {
        expect(result.code).toEqual(2);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain('✋ ConstraintError: hook dispatch manifest holds an unresolved merge conflict');
        expect(result.stderr).toContain('npx rhx init --hooks');
      });

      then('the refusal matches the snapshot', () => {
        expect(result.stderr.split(scene.cwd).join('$CWD')).toMatchSnapshot();
      });
    });

    when('[t22] two PermissionRequest rules decide via the behavior object', () => {
      const asBehaviorJson = (behavior: 'allow' | 'deny'): string =>
        JSON.stringify({
          hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior } },
        });
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'permission-request',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'PermissionRequest', matcher: 'Bash', timeout: 5, command: `printf '%s' '${asBehaviorJson('allow')}'` },
              { event: 'PermissionRequest', matcher: 'Bash', timeout: 5, command: `printf '%s' '${asBehaviorJson('deny')}'` },
            ],
          }),
          event: 'PermissionRequest',
          payload: JSON.stringify({ hook_event_name: 'PermissionRequest', tool_name: 'Bash' }),
        }),
      );

      then('the later deny wins over the earlier allow', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout).toEqual(asBehaviorJson('deny'));
      });

      then('the decision claude reads matches the snapshot', () => {
        expect(JSON.stringify(JSON.parse(result.stdout), null, 2)).toMatchSnapshot();
      });
    });

    when('[t22b] PermissionRequest fails toward the human', () => {
      const asBehaviorJson = (behavior: 'allow' | 'deny'): string =>
        JSON.stringify({
          hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior } },
        });
      const allow = `printf '%s' '${asBehaviorJson('allow')}'`;
      const payload = JSON.stringify({ hook_event_name: 'PermissionRequest', tool_name: 'Bash' });
      const dispatch = (input: { name: string; lines: Array<{ timeout: number; command: string }> }) =>
        scene.dispatchManifest({
          name: input.name,
          manifest: asManifestOfCommands({
            rows: input.lines.map((line) => ({ event: 'PermissionRequest', matcher: 'Bash', ...line })),
          }),
          event: 'PermissionRequest',
          payload,
        });
      const result = useBeforeAll(async () => ({
        allowAlone: dispatch({ name: 'permission-allow', lines: [{ timeout: 5, command: allow }] }),
        blocked: dispatch({
          name: 'permission-blocked',
          lines: [
            { timeout: 5, command: allow },
            { timeout: 5, command: "echo '✋ ConstraintError: rm -rf outside the repo is not allowed' >&2; exit 2" },
          ],
        }),
        crashed: dispatch({
          name: 'permission-crashed',
          lines: [
            { timeout: 5, command: allow },
            { timeout: 5, command: "echo 'the guard broke' >&2; exit 3" },
          ],
        }),
        hung: dispatch({
          name: 'permission-hung',
          lines: [
            { timeout: 5, command: allow },
            { timeout: 1, command: 'sleep 30' },
          ],
        }),
        absent: runAsClaude({
          cwd: scene.cwd,
          command: 'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/absent.manifest PermissionRequest',
          payload,
        }),
      }));

      then('[t0] an allow alone stands', () => {
        expect(result.allowAlone.code).toEqual(0);
        expect(result.allowAlone.stdout).toEqual(asBehaviorJson('allow'));
      });

      then('[t1] a block is written as a deny decision, exit 0, with the blocker named', () => {
        expect(result.blocked.code).toEqual(0);
        const decision = JSON.parse(result.blocked.stdout).hookSpecificOutput;
        expect(decision.hookEventName).toEqual('PermissionRequest');
        expect(decision.decision.behavior).toEqual('deny');
        expect(decision.decision.interrupt).toEqual(false);
        expect(decision.decision.message).toContain(
          '✋ ConstraintError: rm -rf outside the repo is not allowed',
        );
        expect(decision.decision.message).toContain('🪝 hooks.dispatch PermissionRequest blocked by');
      });

      then('[t1] the deny decision matches the snapshot', () => {
        expect(JSON.stringify(JSON.parse(result.blocked.stdout), null, 2)).toMatchSnapshot();
      });

      then('[t2] a crash beside an allow drops the allow: stdout empty, its own code, the cause named', () => {
        expect(result.crashed.code).toEqual(3);
        expect(result.crashed.stdout).toEqual('');
        expect(result.crashed.stderr).toContain('the guard broke');
        expect(result.crashed.stderr).toContain(
          '💥 MalfunctionError: a PermissionRequest rule failed, so no allow beside it stands; the prompt goes to the human',
        );
      });

      then('[t2] a hang beside an allow drops the allow too, exit 124', () => {
        expect(result.hung.code).toEqual(124);
        expect(result.hung.stdout).toEqual('');
        expect(result.hung.stderr).toContain('timed out after 1s');
        expect(result.hung.stderr).toContain(
          '💥 MalfunctionError: a PermissionRequest rule failed, so no allow beside it stands; the prompt goes to the human',
        );
      });

      then('[t3] an absent manifest exits 1, stdout empty: the prompt shows', () => {
        expect(result.absent.code).toEqual(1);
        expect(result.absent.stdout).toEqual('');
        expect(result.absent.stderr).toContain('✋ ConstraintError: hook dispatch manifest not found');
      });
    });

    when('[t23] a rule whose EXIT trap turns any crash into a block hangs past its timeout', () => {
      const result = useBeforeAll(async () => {
        // the trap the mechanic guards set: any exit other than 0 or 2 becomes 2
        writeFileSync(
          join(scene.cwd, '.claude', 'exit-trap.sh'),
          [
            'trap \'rc=$?; [ "$rc" -eq 0 ] || [ "$rc" -eq 2 ] || exit 2\' EXIT',
            'while :; do :; done',
            '',
          ].join('\n'),
        );
        const manifest = [
          '# rhachet hooks.dispatch manifest v1',
          ['PreToolUse', 'Bash', '1', 'repo=test/role=tester', 'shell', '.claude/exit-trap.sh', '', '', 'bash .claude/exit-trap.sh', ''].join('\x1f'),
          '',
        ].join('\n');
        const startedAt = Date.now();
        const sourced = scene.dispatchManifest({
          name: 'exit-trap',
          manifest,
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        });
        // as its own process (`bash <path>`), as a rule that reads `$$` or a bash < 5 host runs it
        const spawned = scene.dispatchManifest({
          name: 'exit-trap',
          manifest,
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
          env: { RHACHET_HOOKS_DISPATCH_SOURCE: '0' },
        });
        // a rule that traps TERM itself and exits 2 from it
        writeFileSync(
          join(scene.cwd, '.claude', 'term-trap.sh'),
          ["trap 'exit 2' TERM", 'while :; do :; done', ''].join('\n'),
        );
        const termTrapped = scene.dispatchManifest({
          name: 'term-trap',
          manifest: manifest.split('exit-trap.sh').join('term-trap.sh'),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        });
        return { sourced, spawned, termTrapped, elapsed: Date.now() - startedAt };
      });

      then('a TERM trap that exits 2 still counts as timed out, never as a block', () => {
        expect(result.termTrapped.code).toEqual(124);
        expect(result.termTrapped.stderr).toContain(
          '💥 MalfunctionError: hook rule timed out after 1s (.claude/term-trap.sh)',
        );
      });

      then('it counts as timed out, a non-block, as claude reads a timed-out hook', () => {
        expect(result.elapsed).toBeLessThan(15_000);
        for (const dispatched of [result.sourced, result.spawned]) {
          expect(dispatched.code).toEqual(124);
          expect(dispatched.stderr).toContain(
            '💥 MalfunctionError: hook rule timed out after 1s (.claude/exit-trap.sh)',
          );
        }
      });
    });

    when('[t25] a Bash call two rules block, with a trace file set', () => {
      const traceDir = genTempDir({ slug: 'hooks-dispatch-trace' });
      const tracePath = join(traceDir, 'trace.log');
      const payload = asPayloadBash('deny me');
      const env = { FORCE_COLOR: undefined, NO_COLOR: '1' };
      const result = useBeforeAll(async () => ({
        traced: scene.dispatch('PreToolUse', payload, {
          ...env,
          RHACHET_HOOKS_DISPATCH_TRACE: tracePath,
        }),
        plain: scene.dispatch('PreToolUse', payload, env),
      }));

      then('the verdict claude reads is unchanged by the trace', () => {
        expect(result.traced.code).toEqual(result.plain.code);
        expect(result.traced.stdout).toEqual(result.plain.stdout);
        expect(result.traced.stderr).toEqual(result.plain.stderr);
      });

      then('the trace names each rule that ran, its exit, each rule skipped, and the verdict', () => {
        const trace = readFileSync(tracePath, 'utf-8');
        expect(trace).toMatch(
          /hooks\.dispatch\[\d+\] PreToolUse · ran rhx-skill, exit 2 · \.agent\/repo=test\/role=tester\/skills\/block\.sh/,
        );
        expect(trace).toMatch(
          /hooks\.dispatch\[\d+\] PreToolUse · skip, matcher Read does not fit Bash/,
        );
        expect(trace).toMatch(/hooks\.dispatch\[\d+\] PreToolUse · 6 ran, 1 skipped · exit 2, \d+\.\d{3}s\n$/);
      });

      then('every line of the call carries one pid, so seats that share a trace file stay apart', () => {
        const pids = readFileSync(tracePath, 'utf-8')
          .split('\n')
          .filter((line) => line.length > 0)
          .map((line) => line.match(/^hooks\.dispatch\[(\d+)\] /)?.[1]);
        expect(pids.every((pid) => pid !== undefined)).toEqual(true);
        expect(new Set(pids).size).toEqual(1);
      });

      then('the trace matches the snapshot', () => {
        expect(
          readFileSync(tracePath, 'utf-8')
            .replace(/^hooks\.dispatch\[\d+\] /gm, 'hooks.dispatch[__PID__] ')
            .replace(/, \d+\.\d{3}s\n$/, ', __DURATION__\n'),
        ).toMatchSnapshot();
      });
    });

    when('[t24] a SessionStart where one rule emits json context and another plain context', () => {
      const json = JSON.stringify({
        hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: 'from json' },
      });
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'json-beside-plain',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'SessionStart', matcher: '*', timeout: 5, command: 'echo plain context' },
              { event: 'SessionStart', matcher: '*', timeout: 5, command: `printf '%s' '${json}'` },
            ],
          }),
          event: 'SessionStart',
          payload: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup' }),
        }),
      );

      then('the json is kept whole and the plain context is dropped, as one stdout carries one shape', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout).toEqual(json);
      });

      then('the context claude reads matches the snapshot', () => {
        expect(JSON.stringify(JSON.parse(result.stdout), null, 2)).toMatchSnapshot();
      });
    });

    when('[t30] a SessionStart where one rule emits plain context with control bytes and another crashes (vision case=4)', () => {
      // the crash beside plain context turns the context into json, so it can carry the crash as a
      //   `systemMessage`; every control byte of the context must be escaped, or the json is invalid
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'crash-beside-plain',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'SessionStart', matcher: '*', timeout: 5, command: "printf 'ctx\\001bell\\fform\\btab\\tend\\n'" },
              { event: 'SessionStart', matcher: '*', timeout: 5, command: 'echo boom >&2; exit 3' },
            ],
          }),
          event: 'SessionStart',
          payload: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup' }),
        }),
      );

      then('the context holds, so the event exits 0', () => {
        expect(result.code).toEqual(0);
      });

      then('stdout is valid json that carries the context byte for byte', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.hookSpecificOutput).toEqual({
          hookEventName: 'SessionStart',
          additionalContext: 'ctx\u0001bell\fform\btab\tend\n',
        });
      });

      then('the crash reaches the human as the systemMessage and on stderr', () => {
        expect(JSON.parse(result.stdout).systemMessage).toEqual('boom\n');
        expect(result.stderr).toEqual('boom\n');
      });

      then('the json claude reads matches the snapshot', () => {
        expect(JSON.stringify(JSON.parse(result.stdout), null, 2)).toMatchSnapshot();
      });
    });

    when('[t34] a UserPromptSubmit where one rule emits plain context and another crashes (vision case=4)', () => {
      // the same fold as [t30], on the other event whose stdout lands in context
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'crash-beside-plain-talk',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'UserPromptSubmit', matcher: '*', timeout: 5, command: 'echo talk context' },
              { event: 'UserPromptSubmit', matcher: '*', timeout: 5, command: 'echo boom >&2; exit 3' },
            ],
          }),
          event: 'UserPromptSubmit',
          payload: JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'hi' }),
        }),
      );

      then('the context holds, so the event exits 0', () => {
        expect(result.code).toEqual(0);
      });

      then('stdout is valid json that carries the context and the crash', () => {
        const parsed = JSON.parse(result.stdout);
        expect(parsed.hookSpecificOutput).toEqual({
          hookEventName: 'UserPromptSubmit',
          additionalContext: 'talk context\n',
        });
        expect(parsed.systemMessage).toEqual('boom\n');
        expect(result.stderr).toEqual('boom\n');
      });

      then('the json claude reads matches the snapshot', () => {
        expect(JSON.stringify(JSON.parse(result.stdout), null, 2)).toMatchSnapshot();
      });
    });

    when("[t36] a Bash call where one rule's json carries its own systemMessage and one crashes", () => {
      // the dispatcher never overwrites a rule's own systemMessage; the crash then shows on stderr alone
      const json = JSON.stringify({
        systemMessage: 'rule says hi',
        hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask' },
      });
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'own-system-message',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: `printf '%s' '${json}'` },
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'echo boom >&2; exit 3' },
            ],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the decision holds, with the rule json byte for byte', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout).toEqual(json);
      });

      then('the crash reaches the human on stderr', () => {
        expect(result.stderr).toEqual('boom\n');
      });
    });

    when('[t37] a Bash call where one rule names a .sh that is gone, beside a live blocker', () => {
      // an orphan rule fails as claude ran it alone: bash exits 127 with its own stderr; the live
      //   rule still decides, so its block holds
      const result = useBeforeAll(async () =>
        scene.dispatchManifest({
          name: 'orphan-beside-live',
          manifest: asManifestOfCommands({
            rows: [
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'bash .claude/gone.sh' },
              { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'echo live says no >&2; exit 2' },
            ],
          }),
          event: 'PreToolUse',
          payload: asPayloadBash('pwd'),
        }),
      );

      then('the live rule still decides: the call is blocked', () => {
        expect(result.code).toEqual(2);
        expect(result.stderr).toContain('live says no');
      });

      then("the orphan's own crash stderr reaches the human beside the block", () => {
        expect(result.stderr).toContain('.claude/gone.sh: No such file or directory');
      });

      then('the result matches the snapshot', () => {
        expect({ code: result.code, stdout: result.stdout, stderr: result.stderr }).toMatchSnapshot();
      });
    });

    when('[t35] SessionStart rules whose matchers key on the session source', () => {
      // claude matches a SessionStart hook against the payload's `source`; a live role keys one on
      //   `compact`, so the dispatcher must run it on a compact and skip it on a startup
      const manifest = asManifestOfCommands({
        rows: [
          { event: 'SessionStart', matcher: 'compact', timeout: 5, command: 'echo compact ran' },
          { event: 'SessionStart', matcher: 'startup', timeout: 5, command: 'echo startup ran' },
        ],
      });
      const result = useBeforeAll(async () => ({
        startup: scene.dispatchManifest({
          name: 'source-startup',
          manifest,
          event: 'SessionStart',
          payload: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup' }),
        }),
        compact: scene.dispatchManifest({
          name: 'source-compact',
          manifest,
          event: 'SessionStart',
          payload: JSON.stringify({ hook_event_name: 'SessionStart', source: 'compact' }),
        }),
      }));

      then('a startup runs only the rule keyed on startup', () => {
        expect(result.startup.code).toEqual(0);
        expect(result.startup.stdout).toEqual('startup ran\n');
      });

      then('a compact runs only the rule keyed on compact', () => {
        expect(result.compact.code).toEqual(0);
        expect(result.compact.stdout).toEqual('compact ran\n');
      });
    });

    when('[t26] one seat session, end to end (vision case=9)', () => {
      // one session in order over the one synced manifest: boot, an all-allow call, a many-block,
      //   an ask json beside a crash, a prompt, and a stop an rhx skill holds beside a foreign rule.
      //   each step must equal its rules run alone, and no step may leave a per-call file behind
      //   for the next to meet
      const tmp = genTempDir({ slug: 'hooks-dispatch-walk-tmp' });
      const tracePath = join(genTempDir({ slug: 'hooks-dispatch-walk-trace' }), 'trace.log');
      const env = { TMPDIR: tmp, RHACHET_HOOKS_DISPATCH_TRACE: tracePath };
      const payloadBoot = JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup' });
      const payloadTalk = JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'hi' });
      const payloadStop = JSON.stringify({
        hook_event_name: 'Stop',
        stop_hook_active: false,
        last_assistant_message: 'deny',
      });
      const walk = useBeforeAll(async () => ({
        boot: scene.dispatch('SessionStart', payloadBoot, env),
        allowed: scene.dispatch('PreToolUse', asPayloadBash('pwd'), env),
        blocked: scene.dispatch('PreToolUse', asPayloadBash('deny me'), env),
        asked: scene.dispatch('PreToolUse', asPayloadBash('ask crash'), env),
        talk: scene.dispatch('UserPromptSubmit', payloadTalk, env),
        stop: scene.dispatch('Stop', payloadStop, env),
        alone: {
          boot: scene.standalone(DECLARED.boot, payloadBoot),
          allow: scene.standalone(DECLARED.allow, asPayloadBash('pwd')),
          block: scene.standalone(DECLARED.block, asPayloadBash('pwd')),
          trap: scene.standalone(DECLARED.trap, asPayloadBash('pwd')),
          blockDenied: scene.standalone(DECLARED.block, asPayloadBash('deny me')),
          trapDenied: scene.standalone(DECLARED.trap, asPayloadBash('deny me')),
          json: scene.standalone(DECLARED.json, asPayloadBash('ask crash')),
          talkAllow: scene.standalone(DECLARED.talkAllow, payloadTalk),
          talkBoot: scene.standalone(DECLARED.talkBoot, payloadTalk),
          stopBlock: scene.standalone(DECLARED.stopBlock, payloadStop),
        },
      }));

      then('the boot lands the init frame and its output, as alone', () => {
        expect(walk.boot.code).toEqual(0);
        expect(walk.boot.stdout).toEqual(walk.alone.boot.stdout);
      });

      then('the all-allow call exits 0 with each rule stdout, in manifest order', () => {
        expect(walk.allowed.code).toEqual(0);
        expect(walk.allowed.stdout).toEqual(
          [walk.alone.allow.stdout, walk.alone.block.stdout, walk.alone.trap.stdout].join(''),
        );
      });

      then('the many-block call exits 2 with every blocker stderr, byte for byte', () => {
        expect(walk.blocked.code).toEqual(2);
        expect(walk.blocked.stderr).toEqual(
          [
            walk.alone.blockDenied.stderr,
            walk.alone.trapDenied.stderr,
            asBlockedByTail({ event: 'PreToolUse', paths: [PATH_OF.block, PATH_OF.trap] }),
          ].join(''),
        );
      });

      then('the ask call exits 0 with one parseable json, its decision intact', () => {
        expect(walk.asked.code).toEqual(0);
        expect(JSON.parse(walk.asked.stdout)).toMatchObject({
          ...JSON.parse(walk.alone.json.stdout),
          hookSpecificOutput: { permissionDecision: 'ask' },
        });
      });

      then('the prompt lands each rule context, in manifest order', () => {
        expect(walk.talk.code).toEqual(0);
        expect(walk.talk.stdout).toEqual(
          [walk.alone.talkAllow.stdout, walk.alone.talkBoot.stdout].join(''),
        );
      });

      then('the stop is held by the rhx skill rule, its stderr byte for byte', () => {
        expect(walk.stop.code).toEqual(2);
        expect(walk.stop.stderr).toEqual(
          walk.alone.stopBlock.stderr + asBlockedByTail({ event: 'Stop', paths: [PATH_OF.block] }),
        );
      });

      then('the foreign stop rule still ran beside the blocker', () => {
        expect(readFileSync(tracePath, 'utf-8')).toMatch(
          /hooks\.dispatch\[\d+\] Stop · ran foreign, exit 0/,
        );
      });

      then('each event left one verdict line in the trace, in session order', () => {
        const verdicts = readFileSync(tracePath, 'utf-8')
          .split('\n')
          .filter((line) => / · \d+ ran(, \d+ skipped)? · exit \d+, /.test(line))
          .map((line) => line.replace(/, \d+\.\d{3}s$/, ''));
        expect(verdicts.map((line) => line.split(' ')[1])).toEqual([
          'SessionStart',
          'PreToolUse',
          'PreToolUse',
          'PreToolUse',
          'UserPromptSubmit',
          'Stop',
        ]);
      });

      then('each call names its own dispatcher pid, so six calls read as six', () => {
        const pids = readFileSync(tracePath, 'utf-8')
          .split('\n')
          .filter((line) => / · \d+ ran(, \d+ skipped)? · exit \d+, /.test(line))
          .map((line) => line.match(/^hooks\.dispatch\[(\d+)\] /)?.[1]);
        expect(new Set(pids).size).toEqual(6);
      });

      then('no per-call file outlives its call', () => {
        expect(
          readdirSync(tmp).filter((name) => name.startsWith('rhachet.hooks.dispatch.')),
        ).toEqual([]);
      });
    });

    when('[t27] many calls at once, each with one rule that ends at once', () => {
      // a child signaled before its first command runs the dispatcher's traps; the watchdog, stopped
      //   the moment the last rule ends, once removed the call's output files, so the merge read a
      //   refusal. the race needs many fast calls under load to show, hence the count
      const RUNS = 240;
      const PARALLEL = 24;
      const result = useBeforeAll(async () => {
        const tmp = genTempDir({ slug: 'hooks-dispatch-race-tmp' });
        writeFileSync(
          join(scene.cwd, '.claude', 'race.manifest'),
          asManifestOfCommands({
            rows: [{ event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: 'echo ran' }],
          }),
        );
        const outcomes: Array<{ code: number; stdout: string; stderr: string }> = [];
        for (let start = 0; start < RUNS; start += PARALLEL) {
          const batch = Array.from({ length: Math.min(PARALLEL, RUNS - start) }, () =>
            runAsClaudeAsync({
              cwd: scene.cwd,
              command: 'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/race.manifest PreToolUse',
              payload: asPayloadBash('pwd'),
              env: { TMPDIR: tmp },
            }),
          );
          outcomes.push(...(await Promise.all(batch)));
        }
        return { outcomes, tmp };
      });

      then('every call returns the rule verdict, never a false refusal', () => {
        const deviants = result.outcomes.filter(
          (outcome) => outcome.code !== 0 || outcome.stdout !== 'ran\n' || outcome.stderr !== '',
        );
        expect(deviants).toEqual([]);
        expect(result.outcomes).toHaveLength(RUNS);
      });

      then('no per-call file outlives its call', () => {
        expect(
          readdirSync(result.tmp).filter((name) => name.startsWith('rhachet.hooks.dispatch.')),
        ).toEqual([]);
      });
    });
  });

  given(
    '[case2] a repo synced once, whose role then adds a row on a tool and an event no prior row named',
    () => {
      // each event is wired whole (`*`) at the first sync, so a later row needs no settings write
      const asRoleRegistry = (input: { hooks: string }): string => `
const getRoleRegistry = () => ({
  slug: 'test',
  readme: { uri: 'readme.md' },
  roles: [
    {
      slug: 'tester',
      name: 'Tester',
      purpose: 'test role whose hooks grow after the first sync',
      readme: { uri: 'roles/tester/readme.md' },
      traits: [],
      skills: { dirs: { uri: 'roles/tester/skills' }, refs: [] },
      briefs: { dirs: { uri: 'roles/tester/briefs' } },
      inits: { dirs: { uri: 'roles/tester/inits' } },
      hooks: { onBrain: ${input.hooks} },
    },
  ],
});
module.exports = { getRoleRegistry };
`;
      const HOOKS_FIRST = `{
        onTool: [{ command: 'echo "bash guard ran"', timeout: 'PT10S', filter: { what: 'Bash' } }],
      }`;
      const HOOKS_LATER = `{
        onTool: [
          { command: 'echo "bash guard ran"', timeout: 'PT10S', filter: { what: 'Bash' } },
          { command: 'echo "agent guard ran"', timeout: 'PT10S', filter: { what: 'Agent' } },
        ],
        onTalk: [{ command: 'echo "talk guard ran"', timeout: 'PT10S' }],
        onStop: [{ command: 'echo "stop guard ran"', timeout: 'PT10S' }],
        onBoot: [{ command: 'echo "boot guard ran"', timeout: 'PT10S' }],
      }`;
      const payloadBoot = JSON.stringify({ session_id: 'abc', hook_event_name: 'SessionStart', source: 'startup' });
      const payloadTalk = JSON.stringify({ session_id: 'abc', hook_event_name: 'UserPromptSubmit', prompt: 'hi' });
      const payloadStop = JSON.stringify({ session_id: 'abc', hook_event_name: 'Stop', stop_hook_active: false });

      const scene = useBeforeAll(async () => {
        const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
        setRhachetLinkedInto({ cwd });
        const registryPath = join(cwd, 'node_modules/rhachet-roles-test/dist/index.js');
        const settingsPath = join(cwd, '.claude/settings.of.repo.json');
        const syncHooks = (input: { hooks: string; args: string[] }) => {
          writeFileSync(registryPath, asRoleRegistry({ hooks: input.hooks }));
          return invokeRhachetCliBinary({
            args: input.args,
            cwd,
            env: { HOME: genTempDir({ slug: 'hooks-dispatch-later-home' }) },
          });
        };

        // the first sync: one PreToolUse row on Bash, no row on any other event
        const initFirst = syncHooks({ hooks: HOOKS_FIRST, args: ['init', '--roles', 'tester', '--hooks'] });
        const settingsTextFirst = readFileSync(settingsPath, 'utf-8');
        const settings = JSON.parse(settingsTextFirst);
        const commandOf = (event: string): string => asHooksOfEvent({ settings, event })[0]!.command;
        const dispatch = (event: string, payload: string) =>
          runAsClaude({ cwd, command: commandOf(event), payload });

        // before the later rows land: the wires hold, and do naught where no row fits
        const before = {
          agent: dispatch('PreToolUse', asPayloadOfTool('Agent')),
          talk: dispatch('UserPromptSubmit', payloadTalk),
          stop: dispatch('Stop', payloadStop),
        };

        // the later sync: the role adds an Agent row and a talk row
        const initLater = syncHooks({ hooks: HOOKS_LATER, args: ['init', '--hooks'] });
        const settingsTextLater = readFileSync(settingsPath, 'utf-8');

        // a re-init over an unchanged manifest
        const initAgain = syncHooks({ hooks: HOOKS_LATER, args: ['init', '--hooks'] });
        const settingsTextAgain = readFileSync(settingsPath, 'utf-8');

        // after: the wires the first sync wrote run the later rows
        const after = {
          agent: dispatch('PreToolUse', asPayloadOfTool('Agent')),
          bash: dispatch('PreToolUse', asPayloadOfTool('Bash')),
          read: dispatch('PreToolUse', asPayloadOfTool('Read')),
          talk: dispatch('UserPromptSubmit', payloadTalk),
          stop: dispatch('Stop', payloadStop),
          boot: dispatch('SessionStart', payloadBoot),
        };

        // last: a corrupt manifest, met by a tool no row names
        const manifestRel = commandOf('PreToolUse')
          .split(' ')
          .find((word) => word.endsWith('/hooks.dispatch.manifest'));
        if (!manifestRel)
          throw new MalfunctionError('the dispatcher command names no manifest path', {
            command: commandOf('PreToolUse'),
            hint: 'read the init --hooks output; each dispatcher command should end `<manifest> <event>`',
          });
        writeFileSync(join(cwd, manifestRel), 'not a manifest\n');
        const corrupt = {
          agent: dispatch('PreToolUse', asPayloadOfTool('Agent')),
          talk: dispatch('UserPromptSubmit', payloadTalk),
        };

        // then the fix the refusal names: the hooks sync over the corrupt file, as it stands (F12)
        const initRecover = syncHooks({ hooks: HOOKS_LATER, args: ['init', '--hooks'] });
        const settingsTextRecover = readFileSync(settingsPath, 'utf-8');
        const recovered = { agent: dispatch('PreToolUse', asPayloadOfTool('Agent')) };

        return {
          cwd,
          initFirst,
          initLater,
          initAgain,
          settings,
          settingsTextFirst,
          settingsTextLater,
          settingsTextAgain,
          before,
          after,
          corrupt,
          initRecover,
          settingsTextRecover,
          recovered,
        };
      });

      then('the calls a human reads match the snapshot', () => {
        const asView = (call: { code: number | null; stdout: string; stderr: string }): string =>
          asCallView({
            code: call.code,
            stdout: call.stdout.split(scene.cwd).join('$CWD'),
            stderr: call.stderr.split(scene.cwd).join('$CWD'),
          });
        expect(
          [
            '=== before: a tool no row names, under the first wire ===',
            asView(scene.before.agent),
            '=== before: a talk with no talk row ===',
            asView(scene.before.talk),
            '=== before: a stop with no stop row ===',
            asView(scene.before.stop),
            '=== a later Agent row, under the first wire ===',
            asView(scene.after.agent),
            '=== the first Bash row, under the first wire ===',
            asView(scene.after.bash),
            '=== a Read call no row names ===',
            asView(scene.after.read),
            '=== a later talk row, under the first wire ===',
            asView(scene.after.talk),
            '=== a later stop row, under the first wire ===',
            asView(scene.after.stop),
            '=== a later boot row, under the first wire ===',
            asView(scene.after.boot),
            '=== a corrupt manifest, met by a tool no row names ===',
            asView(scene.corrupt.agent),
            '=== a corrupt manifest, met by a talk ===',
            asView(scene.corrupt.talk),
            '=== after the sync the refusal names: the later Agent row ===',
            asView(scene.recovered.agent),
          ].join('\n'),
        ).toMatchSnapshot();
      });

      then('both syncs succeed', () => {
        expect(scene.initFirst.status).toEqual(0);
        expect(scene.initLater.status).toEqual(0);
      });

      then('the first sync wires every mapped event with one `*` dispatcher, rows or not', () => {
        const events = ['PreToolUse', 'SessionStart', 'Stop', 'UserPromptSubmit'];
        expect(Object.keys(scene.settings.hooks).sort()).toEqual(events);
        expect(
          events.map((event) => ({
            event,
            matchers: (scene.settings.hooks[event] as Array<{ matcher: string }>).map((entry) => entry.matcher),
            dispatchers: asHooksOfEvent({ settings: scene.settings, event }).length,
          })),
        ).toEqual(events.map((event) => ({ event, matchers: ['*'], dispatchers: 1 })));
      });

      when('[t0] a tool and an event no row names yet are called (vision case=3, case=5)', () => {
        then('each call exits 0 with no bytes: the wire is a no-op where no row fits', () => {
          for (const call of [scene.before.agent, scene.before.talk, scene.before.stop]) {
            expect(call).toEqual({ code: 0, stdout: '', stderr: '' });
          }
        });
      });

      when('[t1] the role adds an Agent row, a talk row, a stop row and a boot row, and the hooks sync again (vision case=1, case=2)', () => {
        then('the settings are byte-equal: the later rows need no settings write', () => {
          expect(scene.settingsTextLater).toEqual(scene.settingsTextFirst);
        });

        then('the wire the first sync wrote runs the new Agent row', () => {
          expect(scene.after.agent).toEqual({ code: 0, stdout: 'agent guard ran\n', stderr: '' });
        });

        then('the later sync names the rows it added, with no swap report (vision case=4 [t2], F9)', () => {
          expect(scene.initLater.stdout).toContain('test/tester → anthropic/claude/code: +4');
          expect(scene.initLater.stdout).toContain('4 created');
          expect(scene.initLater.stdout).not.toContain('🪝 hook dispatchers set');
          expect(scene.initLater.stdout).toMatchSnapshot();
        });

        then('the wire the first sync wrote runs the new talk row', () => {
          expect(scene.after.talk).toEqual({ code: 0, stdout: 'talk guard ran\n', stderr: '' });
        });

        then('the wires the first sync wrote run the new stop and boot rows', () => {
          expect(scene.after.stop).toEqual({ code: 0, stdout: 'stop guard ran\n', stderr: '' });
          expect(scene.after.boot).toEqual({ code: 0, stdout: 'boot guard ran\n', stderr: '' });
        });

        then('each row still runs only on the tools its own matcher names (vision case=3 [t1])', () => {
          expect(scene.after.bash).toEqual({ code: 0, stdout: 'bash guard ran\n', stderr: '' });
          expect(scene.after.read).toEqual({ code: 0, stdout: '', stderr: '' });
        });
      });

      when('[t1b] the hooks sync again over an unchanged manifest (vision case=4)', () => {
        then('the sync succeeds, the settings stay byte-equal, and it reports no change', () => {
          expect(scene.initAgain.status).toEqual(0);
          expect(scene.settingsTextAgain).toEqual(scene.settingsTextLater);
          expect(scene.initAgain.stdout).not.toContain('🪝 hook dispatchers set');
          expect(scene.initAgain.stdout).toMatchSnapshot();
        });
      });

      when('[t2] the manifest turns corrupt, and a tool no row names is called (vision case=8)', () => {
        then('the call fails closed, and names the fix', () => {
          expect(scene.corrupt.agent.code).toEqual(2);
          expect(scene.corrupt.agent.stderr).toContain('✋ ConstraintError');
          expect(scene.corrupt.agent.stderr).toContain('rhx init --hooks');
        });

        then('a talk exits 1, so the prompt is not held, and names the same fix', () => {
          expect(scene.corrupt.talk.code).toEqual(1);
          expect(scene.corrupt.talk.stderr).toContain('✋ ConstraintError');
          expect(scene.corrupt.talk.stderr).toContain('rhx init --hooks');
        });
      });

      when('[t3] the human runs the sync the refusal names, over the corrupt file (vision case=8 [t2], F12)', () => {
        then('the sync succeeds, and the settings stay byte-equal', () => {
          expect(scene.initRecover.status).toEqual(0);
          expect(scene.settingsTextRecover).toEqual(scene.settingsTextLater);
        });

        then('the sync names the corrupt row it dropped, and rewrites the declared rows', () => {
          expect(scene.initRecover.stdout).toContain('🪝 hook dispatch manifest rewritten past corrupt rows');
          expect(scene.initRecover.stdout).toContain('1 corrupt row dropped');
          expect(scene.initRecover.stdout).toMatchSnapshot();
        });

        then('the wire runs the Agent row again', () => {
          expect(scene.recovered.agent).toEqual({ code: 0, stdout: 'agent guard ran\n', stderr: '' });
        });
      });
    },
  );

  given(
    '[case3] an enrolled clone actor, whose role then adds a row on a tool no prior row named',
    () => {
      // the seats a human starts are clones: each holds its own settings and manifest, and the
      //   actor pass of a later sync must land the row there with no clone settings write
      const asRoleRegistry = (input: { hooks: string }): string => `
const asRole = (slug, hooks) => ({
  slug,
  name: slug,
  purpose: 'test role for the clone actor case',
  readme: { uri: 'roles/' + slug + '/readme.md' },
  traits: [],
  skills: { dirs: { uri: 'roles/' + slug + '/skills' }, refs: [] },
  briefs: { dirs: { uri: 'roles/' + slug + '/briefs' } },
  inits: { dirs: { uri: 'roles/' + slug + '/inits' } },
  hooks: { onBrain: hooks },
});
const getRoleRegistry = () => ({
  slug: 'test',
  readme: { uri: 'readme.md' },
  roles: [asRole('tester', ${input.hooks}), asRole('helper', {})],
});
module.exports = { getRoleRegistry };
`;
      const HOOKS_FIRST = `{
        onTool: [{ command: 'echo "bash guard ran"', timeout: 'PT10S', filter: { what: 'Bash' } }],
      }`;
      const HOOKS_LATER = `{
        onTool: [
          { command: 'echo "bash guard ran"', timeout: 'PT10S', filter: { what: 'Bash' } },
          { command: 'echo "agent guard ran"', timeout: 'PT10S', filter: { what: 'Agent' } },
        ],
      }`;

      const scene = useBeforeAll(async () => {
        const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
        setRhachetLinkedInto({ cwd });
        const packageDir = join(cwd, 'node_modules/rhachet-roles-test');
        for (const sub of ['skills', 'briefs', 'inits'])
          mkdirSync(join(packageDir, 'roles/helper', sub), { recursive: true });
        writeFileSync(join(packageDir, 'roles/helper/readme.md'), '# helper\n');
        writeFileSync(join(packageDir, 'roles/helper/briefs/helper.brief.md'), '# helper brief\n');
        const manifestPath = join(packageDir, 'rhachet.repo.yml');
        writeFileSync(
          manifestPath,
          readFileSync(manifestPath, 'utf-8') +
            [
              '  - slug: helper',
              '    name: helper',
              '    purpose: a second role, so a roleset without it lands in its own hash actor',
              '    readme: roles/helper/readme.md',
              '    briefs:',
              '      dirs: roles/helper/briefs',
              '    skills:',
              '      dirs: roles/helper/skills',
              '    inits:',
              '      dirs: roles/helper/inits',
              '',
            ].join('\n'),
        );
        const registryPath = join(packageDir, 'dist/index.js');
        const home = genTempDir({ slug: 'hooks-dispatch-clone-home' });
        const env = { HOME: home, PATH: setupStubBrainPath({ dir: cwd }) };
        const syncHooks = (input: { hooks: string; args: string[] }) => {
          writeFileSync(registryPath, asRoleRegistry({ hooks: input.hooks }));
          return invokeRhachetCliBinary({ args: input.args, cwd, env });
        };

        // the first sync links both roles; then a clone actor enrolls with the tester role alone
        const initFirst = syncHooks({ hooks: HOOKS_FIRST, args: ['init', '--roles', 'tester', 'helper', '--hooks'] });
        const enroll = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-helper'],
          cwd,
          env,
          logOnError: false,
        });
        const actorsRoot = join(cwd, '.agent/.actors');
        const actorDirs = readdirSync(actorsRoot).filter((name) => name.startsWith('actor.via.hash='));
        if (actorDirs.length !== 1)
          throw new MalfunctionError('the enroll did not land in exactly one hash actor', {
            actorDirs,
            stderr: enroll.stderr,
            hint: 'a `-helper` roleset differs from the ambient one, so it should land in its own hash actor',
          });
        const settingsPath = join(actorsRoot, actorDirs[0]!, 'brain/.claude/settings.of.repo.json');
        const settingsTextFirst = readFileSync(settingsPath, 'utf-8');
        const settings = JSON.parse(settingsTextFirst);
        const commandOf = (event: string): string => asHooksOfEvent({ settings, event })[0]!.command;
        const dispatch = (event: string, payload: string) =>
          runAsClaude({ cwd, command: commandOf(event), payload });
        const payloadStop = JSON.stringify({ session_id: 'abc', hook_event_name: 'Stop', stop_hook_active: false });
        const before = {
          agent: dispatch('PreToolUse', asPayloadOfTool('Agent')),
          stop: dispatch('Stop', payloadStop),
        };

        // the later sync: the role adds an Agent row; the actor pass re-derives the clone manifest
        const initLater = syncHooks({ hooks: HOOKS_LATER, args: ['init', '--hooks'] });
        const settingsTextLater = readFileSync(settingsPath, 'utf-8');
        const after = {
          agent: dispatch('PreToolUse', asPayloadOfTool('Agent')),
          bash: dispatch('PreToolUse', asPayloadOfTool('Bash')),
          read: dispatch('PreToolUse', asPayloadOfTool('Read')),
          stop: dispatch('Stop', payloadStop),
        };

        return { cwd, initFirst, enroll, initLater, settings, settingsTextFirst, settingsTextLater, before, after };
      });

      then('the clone calls a human reads match the snapshot', () => {
        const asView = (call: { code: number | null; stdout: string; stderr: string }): string =>
          asCallView({
            code: call.code,
            stdout: call.stdout.split(scene.cwd).join('$CWD'),
            stderr: call.stderr.split(scene.cwd).join('$CWD'),
          });
        expect(
          [
            '=== a later Agent row, under the clone wire ===',
            asView(scene.after.agent),
            '=== a Bash call, under the clone wire ===',
            asView(scene.after.bash),
            '=== a Stop, under the clone wire, with no stop row ===',
            asView(scene.after.stop),
          ].join('\n'),
        ).toMatchSnapshot();
      });

      then('the syncs and the enroll succeed', () => {
        expect(scene.initFirst.status).toEqual(0);
        expect(scene.enroll.status).toEqual(0);
        expect(scene.initLater.status).toEqual(0);
      });

      then('the clone actor holds one `*` wire per mapped event, named at its own manifest', () => {
        // the enroll writes the clone settings itself, in claude's own event names, so each after
        //   event is placeable too; the repo actor's four are the installed adapter's, which
        //   declares no hookMoments yet
        const events = [
          'PermissionRequest',
          'PostToolUse',
          'PreToolUse',
          'SessionStart',
          'Stop',
          'StopFailure',
          'UserPromptSubmit',
        ];
        expect(Object.keys(scene.settings.hooks).sort()).toEqual(events);
        for (const event of events) {
          const hooks = asHooksOfEvent({ settings: scene.settings, event });
          expect(hooks.length).toEqual(1);
          expect(hooks[0]!.command).toContain('.agent/.actors/actor.via.hash=');
        }
      });

      when('[t0] the clone calls a tool no row names yet, and stops (vision case=5)', () => {
        then('each call exits 0 with no bytes', () => {
          expect(scene.before.agent).toEqual({ code: 0, stdout: '', stderr: '' });
          expect(scene.before.stop).toEqual({ code: 0, stdout: '', stderr: '' });
        });
      });

      when('[t1] the role adds an Agent row, and the hooks sync again', () => {
        then('the clone settings are byte-equal: the later row needs no clone settings write', () => {
          expect(scene.settingsTextLater).toEqual(scene.settingsTextFirst);
        });

        then('the wire the clone was enrolled with runs the new Agent row', () => {
          expect(scene.after.agent).toEqual({ code: 0, stdout: 'agent guard ran\n', stderr: '' });
        });

        then('each row still runs only on the tools its own matcher names', () => {
          expect(scene.after.bash).toEqual({ code: 0, stdout: 'bash guard ran\n', stderr: '' });
          expect(scene.after.read).toEqual({ code: 0, stdout: '', stderr: '' });
        });

        then('the clone still stops quietly: its manifest holds no stop row', () => {
          expect(scene.after.stop).toEqual({ code: 0, stdout: '', stderr: '' });
        });

        then('the later sync a human reads, the actor pass included, matches the snapshot', () => {
          expect(
            scene.initLater.stdout
              .split(scene.cwd)
              .join('$CWD')
              .replace(/hash=[0-9a-f]+/g, 'hash=__HEX__'),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given('[case4] a role whose PreToolUse row runs slower than the wire floor', () => {
    // a 90s rule: the PreToolUse wire must rise to 95s, so claude never kills the dispatcher first
    const REGISTRY_SLOW = `
const getRoleRegistry = () => ({
  slug: 'test',
  readme: { uri: 'readme.md' },
  roles: [
    {
      slug: 'tester',
      name: 'Tester',
      purpose: 'test role with one slow hook',
      readme: { uri: 'roles/tester/readme.md' },
      traits: [],
      skills: { dirs: { uri: 'roles/tester/skills' }, refs: [] },
      briefs: { dirs: { uri: 'roles/tester/briefs' } },
      inits: { dirs: { uri: 'roles/tester/inits' } },
      hooks: {
        onBrain: {
          onTool: [{ command: 'echo "slow guard ran"', timeout: 'PT90S', filter: { what: 'Bash' } }],
        },
      },
    },
  ],
});
module.exports = { getRoleRegistry };
`;

    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      writeFileSync(join(cwd, 'node_modules/rhachet-roles-test/dist/index.js'), REGISTRY_SLOW);
      const init = invokeRhachetCliBinary({
        args: ['init', '--roles', 'tester', '--hooks'],
        cwd,
        env: { HOME: genTempDir({ slug: 'hooks-dispatch-slow-home' }) },
      });
      const settings = JSON.parse(readFileSync(join(cwd, '.claude/settings.of.repo.json'), 'utf-8'));
      return { init, settings };
    });

    when('[t0] the hooks sync', () => {
      then('the sync succeeds', () => {
        expect(scene.init.status).toEqual(0);
      });

      then('only the slow event wire rises above the floor, by the margin', () => {
        const timeoutsByEvent = Object.fromEntries(
          ['SessionStart', 'PreToolUse', 'UserPromptSubmit', 'Stop'].map((event) => [
            event,
            // this fixture's test brain writes the timeout as an iso-duration shape
            (scene.settings.hooks[event] as Array<{ hooks: Array<{ timeout: { seconds: number } }> }>).map(
              (entry) => entry.hooks.map((hook) => hook.timeout.seconds),
            ),
          ]),
        );
        expect(timeoutsByEvent).toEqual({
          SessionStart: [[65]],
          PreToolUse: [[95]],
          UserPromptSubmit: [[65]],
          Stop: [[65]],
        });
      });

      then('the settings a human reads match the snapshot, each timeout in seconds as claude reads it', () => {
        // this fixture's test brain writes `{ seconds }`; the claude adapter writes the bare number
        const asSeconds = (_key: string, value: unknown): unknown =>
          value && typeof value === 'object' && 'seconds' in value ? (value as { seconds: number }).seconds : value;
        expect(JSON.stringify(scene.settings.hooks, asSeconds, 2)).toMatchSnapshot();
      });

      then('the init a human reads matches the snapshot', () => {
        expect(scene.init.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case5] a seat an older rhachet wired by the union of its row matchers, beside a hand hook', () => {
    // an older rhachet wrote the PreToolUse wire under `Bash`, the one row's matcher; a later
    //   Agent row was dark under it. the upgrade sync must re-wire it whole and keep the hand hook
    const asRoleRegistry = (input: { onTool: string }): string => `
const getRoleRegistry = () => ({
  slug: 'test',
  readme: { uri: 'readme.md' },
  roles: [
    {
      slug: 'tester',
      name: 'Tester',
      purpose: 'test role on a seat wired by the union shape',
      readme: { uri: 'roles/tester/readme.md' },
      traits: [],
      skills: { dirs: { uri: 'roles/tester/skills' }, refs: [] },
      briefs: { dirs: { uri: 'roles/tester/briefs' } },
      inits: { dirs: { uri: 'roles/tester/inits' } },
      hooks: { onBrain: { onTool: ${input.onTool} } },
    },
  ],
});
module.exports = { getRoleRegistry };
`;
    const ROWS_FIRST = `[{ command: 'echo "bash guard ran"', timeout: 'PT10S', filter: { what: 'Bash' } }]`;
    const ROWS_LATER = `[
      { command: 'echo "bash guard ran"', timeout: 'PT10S', filter: { what: 'Bash' } },
      { command: 'echo "agent guard ran"', timeout: 'PT10S', filter: { what: 'Agent' } },
    ]`;
    const HAND_HOOK = { matcher: 'Write', hooks: [{ type: 'command', command: 'echo "hand hook ran"' }] };

    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      const registryPath = join(cwd, 'node_modules/rhachet-roles-test/dist/index.js');
      const settingsPath = join(cwd, '.claude/settings.of.repo.json');
      const env = { HOME: genTempDir({ slug: 'hooks-dispatch-union-home' }) };

      // the first sync, then roll the PreToolUse wire back to the union shape and add a hand hook
      writeFileSync(registryPath, asRoleRegistry({ onTool: ROWS_FIRST }));
      const initFirst = invokeRhachetCliBinary({ args: ['init', '--roles', 'tester', '--hooks'], cwd, env });
      const settingsFirst = JSON.parse(readFileSync(settingsPath, 'utf-8'));
      const [wire] = settingsFirst.hooks.PreToolUse as Array<{ matcher: string; hooks: unknown[] }>;
      const settingsUnion = {
        ...settingsFirst,
        hooks: { ...settingsFirst.hooks, PreToolUse: [{ ...wire, matcher: 'Bash' }, HAND_HOOK] },
      };
      writeFileSync(settingsPath, `${JSON.stringify(settingsUnion, null, 2)}\n`);

      // the upgrade: the role adds an Agent row, and the hooks sync again
      writeFileSync(registryPath, asRoleRegistry({ onTool: ROWS_LATER }));
      const initUpgrade = invokeRhachetCliBinary({ args: ['init', '--hooks'], cwd, env });
      const settings = JSON.parse(readFileSync(settingsPath, 'utf-8'));
      const command = asHooksOfEvent({ settings, event: 'PreToolUse' }).find(
        (hook) => hook.author === 'rhachet/hooks.dispatch',
      )!.command;
      const agent = runAsClaude({ cwd, command, payload: asPayloadOfTool('Agent') });

      return { initFirst, initUpgrade, settings, agent };
    });

    when('[t0] the hooks sync over the union shape (vision case=6)', () => {
      then('both syncs succeed', () => {
        expect(scene.initFirst.status).toEqual(0);
        expect(scene.initUpgrade.status).toEqual(0);
      });

      then('the PreToolUse wire sits whole under `*`, once, and the hand hook keeps its own matcher', () => {
        const entries = scene.settings.hooks.PreToolUse as Array<{
          matcher: string;
          hooks: Array<{ command: string; author?: string }>;
        }>;
        expect(
          entries.map((entry) => ({
            matcher: entry.matcher,
            authors: entry.hooks.map((hook) => hook.author ?? '(hand)'),
          })),
        ).toEqual([
          { matcher: '*', authors: ['rhachet/hooks.dispatch'] },
          { matcher: 'Write', authors: ['(hand)'] },
        ]);
      });

      then('the Agent row the union hid now runs under the whole wire', () => {
        expect(scene.agent).toEqual({ code: 0, stdout: 'agent guard ran\n', stderr: '' });
      });

      then('the swap report a human reads matches the snapshot', () => {
        expect(scene.initUpgrade.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case6] a repo whose roles declare no hook, so no manifest is written', () => {
    const REGISTRY_HOOKLESS = `
const getRoleRegistry = () => ({
  slug: 'test',
  readme: { uri: 'readme.md' },
  roles: [
    {
      slug: 'tester',
      name: 'Tester',
      purpose: 'test role with no hook',
      readme: { uri: 'roles/tester/readme.md' },
      traits: [],
      skills: { dirs: { uri: 'roles/tester/skills' }, refs: [] },
      briefs: { dirs: { uri: 'roles/tester/briefs' } },
      inits: { dirs: { uri: 'roles/tester/inits' } },
    },
  ],
});
module.exports = { getRoleRegistry };
`;

    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      writeFileSync(join(cwd, 'node_modules/rhachet-roles-test/dist/index.js'), REGISTRY_HOOKLESS);
      const init = invokeRhachetCliBinary({
        args: ['init', '--roles', 'tester', '--hooks'],
        cwd,
        env: { HOME: genTempDir({ slug: 'hooks-dispatch-hookless-home' }) },
      });
      const brainDir = join(cwd, '.claude');
      const settings = JSON.parse(readFileSync(join(brainDir, 'settings.of.repo.json'), 'utf-8'));
      const isManifestPresent = readdirSync(brainDir).includes('hooks.dispatch.manifest');
      return { init, settings, isManifestPresent };
    });

    when('[t0] rhx init --hooks runs (vision case=9)', () => {
      then('the sync succeeds', () => {
        expect(scene.init.status).toEqual(0);
      });

      then('no manifest is written', () => {
        expect(scene.isManifestPresent).toEqual(false);
      });

      then('the settings hold no dispatcher wire: a wire at an absent manifest would refuse every call', () => {
        const dispatchers = ['SessionStart', 'PreToolUse', 'UserPromptSubmit', 'Stop'].flatMap((event) =>
          asHooksOfEvent({ settings: scene.settings, event }).filter(
            (hook) => hook.author === 'rhachet/hooks.dispatch',
          ),
        );
        expect(dispatchers).toEqual([]);
      });

      then('the init a human reads matches the snapshot', () => {
        expect(scene.init.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case7] a repo synced once, whose role then drops its last row, and later adds one back', () => {
    // the manifest stays, with zero rows: the four wires wait, each a no-op, and a row added back
    //   lands under them with no settings write
    const asRoleRegistry = (input: { onTool: string }): string => `
const getRoleRegistry = () => ({
  slug: 'test',
  readme: { uri: 'readme.md' },
  roles: [
    {
      slug: 'tester',
      name: 'Tester',
      purpose: 'test role whose rows empty, then return',
      readme: { uri: 'roles/tester/readme.md' },
      traits: [],
      skills: { dirs: { uri: 'roles/tester/skills' }, refs: [] },
      briefs: { dirs: { uri: 'roles/tester/briefs' } },
      inits: { dirs: { uri: 'roles/tester/inits' } },
      hooks: { onBrain: { onTool: ${input.onTool} } },
    },
  ],
});
module.exports = { getRoleRegistry };
`;
    const ROWS_FIRST = `[{ command: 'echo "bash guard ran"', timeout: 'PT10S', filter: { what: 'Bash' } }]`;
    const ROWS_BACK = `[{ command: 'echo "agent says no" >&2; exit 2', timeout: 'PT10S', filter: { what: 'Agent' } }]`;

    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      const registryPath = join(cwd, 'node_modules/rhachet-roles-test/dist/index.js');
      const brainDir = join(cwd, '.claude');
      const settingsPath = join(brainDir, 'settings.of.repo.json');
      const env = { HOME: genTempDir({ slug: 'hooks-dispatch-emptied-home' }) };
      const syncHooks = (input: { onTool: string; args: string[] }) => {
        writeFileSync(registryPath, asRoleRegistry({ onTool: input.onTool }));
        return invokeRhachetCliBinary({ args: input.args, cwd, env });
      };

      // the first sync, then the role drops its last row
      const initFirst = syncHooks({ onTool: ROWS_FIRST, args: ['init', '--roles', 'tester', '--hooks'] });
      const settingsTextFirst = readFileSync(settingsPath, 'utf-8');
      const initEmptied = syncHooks({ onTool: '[]', args: ['init', '--hooks'] });
      const settingsTextEmptied = readFileSync(settingsPath, 'utf-8');
      const manifestTextEmptied = readFileSync(join(brainDir, 'hooks.dispatch.manifest'), 'utf-8');
      const settings = JSON.parse(settingsTextEmptied);
      const commandOf = (event: string): string => asHooksOfEvent({ settings, event })[0]!.command;
      const dispatch = (event: string, payload: string) => runAsClaude({ cwd, command: commandOf(event), payload });
      const emptied = { bash: dispatch('PreToolUse', asPayloadOfTool('Bash')) };

      // later: the role adds a row back, one that refuses its tool
      const initBack = syncHooks({ onTool: ROWS_BACK, args: ['init', '--hooks'] });
      const settingsTextBack = readFileSync(settingsPath, 'utf-8');
      const back = {
        agent: dispatch('PreToolUse', asPayloadOfTool('Agent')),
        bash: dispatch('PreToolUse', asPayloadOfTool('Bash')),
      };

      return {
        initFirst,
        initEmptied,
        initBack,
        settingsTextFirst,
        settingsTextEmptied,
        settingsTextBack,
        manifestTextEmptied,
        emptied,
        back,
      };
    });

    when('[t0] the role drops its last row, and the hooks sync (vision case=9 [t1])', () => {
      then('the sync succeeds, and the manifest stays, with no rule row', () => {
        expect(scene.initEmptied.status).toEqual(0);
        expect(scene.manifestTextEmptied).not.toContain('bash guard ran');
      });

      then('the settings are byte-equal: the four wires wait on an empty manifest', () => {
        expect(scene.settingsTextEmptied).toEqual(scene.settingsTextFirst);
      });

      then('a tool call through the empty manifest exits 0 with no bytes', () => {
        expect(scene.emptied.bash).toEqual({ code: 0, stdout: '', stderr: '' });
      });
    });

    when('[t1] the role adds a row back, one that refuses its tool (vision case=7 [t3])', () => {
      then('the settings are byte-equal: the row needs no settings write', () => {
        expect(scene.initBack.status).toEqual(0);
        expect(scene.settingsTextBack).toEqual(scene.settingsTextFirst);
      });

      then('the row refuses its tool with exit 2, under the wire the first sync wrote', () => {
        expect(scene.back.agent).toEqual({
          code: 2,
          stdout: '',
          stderr: 'agent says no\n🪝 hooks.dispatch PreToolUse blocked by echo "agent says no" >&2; exit 2\n',
        });
      });

      then('a tool the row does not name still passes', () => {
        expect(scene.back.bash).toEqual({ code: 0, stdout: '', stderr: '' });
      });

      then('the syncs a human reads match the snapshot', () => {
        expect(
          [
            '=== the role drops its last row ===',
            scene.initEmptied.stdout.trim(),
            '=== the role adds a row back ===',
            scene.initBack.stdout.trim(),
          ].join('\n'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case8] a seat synced once, whose role then drops its hooks, and whose manifest turns corrupt, then goes', () => {
    // each event is wired whole (`*`), so a wire left at a corrupt or absent manifest refuses every
    //   tool; the sync that refusal names must settle it even when no role holds a hook (F11, F12)
    const asRoleRegistry = (input: { hooks: string }): string => `
const getRoleRegistry = () => ({
  slug: 'test',
  readme: { uri: 'readme.md' },
  roles: [
    {
      slug: 'tester',
      name: 'Tester',
      purpose: 'test role whose hooks leave after the first sync',
      readme: { uri: 'roles/tester/readme.md' },
      traits: [],
      skills: { dirs: { uri: 'roles/tester/skills' }, refs: [] },
      briefs: { dirs: { uri: 'roles/tester/briefs' } },
      inits: { dirs: { uri: 'roles/tester/inits' } },
      ${input.hooks}
    },
  ],
});
module.exports = { getRoleRegistry };
`;
    const HOOKS_FIRST = `hooks: { onBrain: { onTool: [{ command: 'echo "bash guard ran"', timeout: 'PT10S', filter: { what: 'Bash' } }] } },`;

    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      const registryPath = join(cwd, 'node_modules/rhachet-roles-test/dist/index.js');
      const brainDir = join(cwd, '.claude');
      const settingsPath = join(brainDir, 'settings.of.repo.json');
      const manifestPath = join(brainDir, 'hooks.dispatch.manifest');
      const env = { HOME: genTempDir({ slug: 'hooks-dispatch-hookless-home' }) };
      const syncHooks = (input: { hooks: string; args: string[] }) => {
        writeFileSync(registryPath, asRoleRegistry({ hooks: input.hooks }));
        return invokeRhachetCliBinary({ args: input.args, cwd, env });
      };

      // the first sync wires every event; then the role drops its hooks key
      syncHooks({ hooks: HOOKS_FIRST, args: ['init', '--roles', 'tester', '--hooks'] });
      const settingsTextFirst = readFileSync(settingsPath, 'utf-8');
      const settings = JSON.parse(settingsTextFirst);
      const commandOf = (event: string): string => asHooksOfEvent({ settings, event })[0]!.command;
      const dispatch = (payload: string) => runAsClaude({ cwd, command: commandOf('PreToolUse'), payload });

      // the manifest turns corrupt: the wire refuses every tool, and names the sync as its fix
      writeFileSync(manifestPath, 'not a manifest\n');
      const corrupt = { read: dispatch(asPayloadOfTool('Read')) };
      const initCorrupt = syncHooks({ hooks: '', args: ['init', '--hooks'] });
      const settingsTextCorrupt = readFileSync(settingsPath, 'utf-8');
      const repaired = { read: dispatch(asPayloadOfTool('Read')) };

      // then the manifest goes: a wire at an absent manifest refuses every tool too
      unlinkSync(manifestPath);
      const absent = { read: dispatch(asPayloadOfTool('Read')) };
      const initAbsent = syncHooks({ hooks: '', args: ['init', '--hooks'] });
      const settingsAbsent = JSON.parse(readFileSync(settingsPath, 'utf-8'));

      return {
        settingsTextFirst,
        corrupt,
        initCorrupt,
        settingsTextCorrupt,
        repaired,
        absent,
        initAbsent,
        settingsAbsent,
      };
    });

    when('[t0] the hookless seat meets a corrupt manifest, and the hooks sync (F12)', () => {
      then('a tool no row names is refused first, and the refusal names the sync', () => {
        expect(scene.corrupt.read.code).toEqual(2);
        expect(scene.corrupt.read.stderr).toContain('rhx init --hooks');
      });

      then('the sync succeeds, and names the corrupt row it dropped', () => {
        expect(scene.initCorrupt.status).toEqual(0);
        expect(scene.initCorrupt.stdout).toContain('🪝 hook dispatch manifest rewritten past corrupt rows');
        expect(scene.initCorrupt.stdout).toContain('1 corrupt row dropped');
      });

      then('the settings are byte-equal, and the same tool now passes', () => {
        expect(scene.settingsTextCorrupt).toEqual(scene.settingsTextFirst);
        expect(scene.repaired.read).toEqual({ code: 0, stdout: '', stderr: '' });
      });
    });

    when('[t1] the manifest goes, and the hooks sync (F11)', () => {
      then('a tool no row names is refused first, and the refusal names the sync', () => {
        expect(scene.absent.read.code).toEqual(2);
        expect(scene.absent.read.stderr).toContain('rhx init --hooks');
      });

      then('the sync succeeds, and takes back the four wires', () => {
        expect(scene.initAbsent.status).toEqual(0);
        expect(scene.initAbsent.stdout).toContain('4 dispatchers taken back from the settings');
        const dispatchers = ['SessionStart', 'PreToolUse', 'UserPromptSubmit', 'Stop'].flatMap((event) =>
          asHooksOfEvent({ settings: scene.settingsAbsent, event }).filter(
            (hook) => hook.author === 'rhachet/hooks.dispatch',
          ),
        );
        expect(dispatchers).toEqual([]);
      });

      then('the syncs a human reads match the snapshot', () => {
        expect(
          [
            '=== a hookless sync over a corrupt manifest ===',
            scene.initCorrupt.stdout.trim(),
            '=== a hookless sync over an absent manifest ===',
            scene.initAbsent.stdout.trim(),
          ].join('\n'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case9] a role whose hooks sit where the installed adapter cannot place them', () => {
    // an after hook on an event with no after moment is refused at sync; an onPermission rule on an
    //   adapter that declares no hookMoments is named as stranded, never dropped in silence
    const asRoleRegistry = (input: { hooks: string }): string => `
const getRoleRegistry = () => ({
  slug: 'test',
  readme: { uri: 'readme.md' },
  roles: [
    {
      slug: 'tester',
      name: 'Tester',
      purpose: 'test role whose hooks the adapter cannot place',
      readme: { uri: 'roles/tester/readme.md' },
      traits: [],
      skills: { dirs: { uri: 'roles/tester/skills' }, refs: [] },
      briefs: { dirs: { uri: 'roles/tester/briefs' } },
      inits: { dirs: { uri: 'roles/tester/inits' } },
      ${input.hooks}
    },
  ],
});
module.exports = { getRoleRegistry };
`;
    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      const registryPath = join(cwd, 'node_modules/rhachet-roles-test/dist/index.js');
      const env = { HOME: genTempDir({ slug: 'hooks-dispatch-placement-home' }) };
      const syncHooks = (input: { hooks: string }) => {
        writeFileSync(registryPath, asRoleRegistry({ hooks: input.hooks }));
        return invokeRhachetCliBinary({ args: ['init', '--roles', 'tester', '--hooks'], cwd, env, logOnError: false });
      };
      const afterless = syncHooks({
        hooks: `hooks: { onBrain: { onBoot: [{ command: 'echo boot', timeout: 'PT10S', filter: { when: 'after' } }] } },`,
      });
      const permission = syncHooks({
        hooks: `hooks: { onBrain: { onPermission: [{ command: 'echo permit', timeout: 'PT10S' }] } },`,
      });
      return { cwd, afterless, permission };
    });

    when('[t0] an onBoot hook asks for an after moment', () => {
      then('the sync refuses the rule with its fix, wires no rule for it, and exits nonzero', () => {
        // a hook-sync fault set exits 1, at its harsher owner (asHookSyncFailureHeader); the rule
        //   still names its own class and fix
        expect(scene.afterless.status).toEqual(1);
        expect(scene.afterless.stdout).toContain('✋ ConstraintError: a onBoot hook has no after moment');
        expect(scene.afterless.stdout).toContain("hint = drop `when: 'after'` from the onBoot hook");
        expect(scene.afterless.stdout).toContain('0 rules → 4 dispatchers, one per event');
        expect(scene.afterless.stdout).toContain('💥 MalfunctionError: 1 hook sync error');
      });
    });

    when('[t1] an onPermission hook, on an adapter that declares no hookMoments', () => {
      then('the sync succeeds, and names the stranded rule', () => {
        expect(scene.permission.status).toEqual(0);
        expect(scene.permission.stdout).toContain('🟡 1 rule unsupported, on events this brain cannot place');
        expect(scene.permission.stdout).toContain('PermissionRequest = 1 rule');
      });
    });

    then('the outputs a human reads match the snapshot', () => {
      expect(
        [
          '=== an after hook on onBoot (stdout) ===',
          scene.afterless.stdout.split(scene.cwd).join('$CWD').trim(),
          '=== an after hook on onBoot (stderr) ===',
          scene.afterless.stderr.split(scene.cwd).join('$CWD').trim(),
          '=== an onPermission hook, stranded (stdout) ===',
          scene.permission.stdout.split(scene.cwd).join('$CWD').replace(/hash=[0-9a-f]+/g, 'hash=__HEX__').trim(),
        ].join('\n'),
      ).toMatchSnapshot();
    });
  });

  given('[case11] a manifest beside its compiled mech record', () => {
    // the record is what `rhx init --hooks` compiles from each mech.yml; here it is written by hand,
    //   so each dispatcher path is reached with no role churn. one entry per rule:
    //   author · command · line · fits · deny · safety · cpu · wall · source
    // the claim each case proves: a record cuts cost and never changes what the call returns
    const AUTHOR = 'repo=test/role=tester';
    const SOURCE = '.agent/repo=test/role=tester/mech.yml';
    const HEAD = '# rhachet hooks.dispatch.mech · compiled from mech.yml at init --hooks; the dispatcher reads this file, never the yaml';
    const COMMAND = {
      // a guard that refuses only a README, as its fits declares
      readme: `grep -qE '"file_path":"[^"]*/[A-Z]+[.]md"' && { echo "readme guard ran" 1>&2; exit 2; }; exit 0`,
      planmode: "touch planmode.ran; echo '✋ ConstraintError: EnterPlanMode is forbidden' 1>&2; exit 2",
      badfits: 'touch badfits.ran',
    } as const;
    const asRecordEntry = (input: { command: string; name: string; fits?: string; deny?: string }): string =>
      [AUTHOR, input.command, input.name, input.fits ?? '', input.deny ?? '', '1', '', '', SOURCE].join('\x1f');
    const manifestText = asManifestOfCommands({
      rows: [
        { event: 'PreToolUse', matcher: 'Write', timeout: 5, command: COMMAND.readme },
        { event: 'PreToolUse', matcher: 'EnterPlanMode', timeout: 5, command: COMMAND.planmode },
        { event: 'PreToolUse', matcher: 'Edit', timeout: 5, command: COMMAND.badfits },
      ],
    });

    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      mkdirSync(join(cwd, '.claude'), { recursive: true });
      mkdirSync(join(cwd, '.agent/repo=test/role=tester'), { recursive: true });

      // the source first, then the record, so the record is the newer of the two
      writeFileSync(join(cwd, SOURCE), 'hook:\n  readme:\n    fits: x\n');
      const past = new Date(Date.now() - 60_000);
      utimesSync(join(cwd, SOURCE), past, past);

      // one manifest with a record (priced), and the same manifest with none (stock)
      writeFileSync(join(cwd, '.claude/priced.manifest'), manifestText);
      writeFileSync(join(cwd, '.claude/stock.manifest'), manifestText);
      writeFileSync(
        join(cwd, '.claude/priced.mech'),
        [
          HEAD,
          `#@source\x1f${SOURCE}`,
          asRecordEntry({ command: COMMAND.readme, name: 'forbid-shouted-readme', fits: '"file_path":"[^"]*/[A-Z]+\\.md"' }),
          asRecordEntry({ command: COMMAND.planmode, name: 'forbid-planmode', deny: '✋ ConstraintError: EnterPlanMode is forbidden' }),
          asRecordEntry({ command: COMMAND.badfits, name: 'bad-fits', fits: '([' }),
          '',
        ].join('\n'),
      );
      const asPayloadOfWrite = (filePath: string): string =>
        JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: filePath } });
      const dispatch = (input: { manifest: string; payload: string }) =>
        runAsClaude({
          cwd,
          command: `bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/${input.manifest}.manifest PreToolUse`,
          payload: input.payload,
        });
      const priced = (payload: string) => dispatch({ manifest: 'priced', payload });
      const stock = (payload: string) => dispatch({ manifest: 'stock', payload });

      const fresh = {
        misfit: priced(asPayloadOfWrite('src/readme.notes.md')),
        fit: priced(asPayloadOfWrite('docs/README.md')),
        deny: priced(asPayloadOfTool('EnterPlanMode')),
        planmodeRan: existsSync(join(cwd, 'planmode.ran')),
        badfits: priced(asPayloadOfTool('Edit')),
        badfitsRan: existsSync(join(cwd, 'badfits.ran')),
      };
      const stockOf = {
        misfit: stock(asPayloadOfWrite('src/readme.notes.md')),
        fit: stock(asPayloadOfWrite('docs/README.md')),
        deny: stock(asPayloadOfTool('EnterPlanMode')),
        badfits: stock(asPayloadOfTool('Edit')),
      };

      // the source moves past the record: every rule of its role runs at the stock price
      const future = new Date(Date.now() + 60_000);
      utimesSync(join(cwd, SOURCE), future, future);
      unlinkSync(join(cwd, 'planmode.ran'));
      const staleDeny = priced(asPayloadOfTool('EnterPlanMode'));
      const stale = {
        deny: staleDeny,
        planmodeRan: existsSync(join(cwd, 'planmode.ran')),
        again: priced(asPayloadOfTool('EnterPlanMode')),
      };

      // a malformed rule on Write, beside the sound Edit rule: an Edit call it cannot gate
      const [manifestHead, ...manifestRest] = manifestText.split('\n');
      writeFileSync(
        join(cwd, '.claude/malformed.manifest'),
        [manifestHead, ['PreToolUse', 'Write', '5', AUTHOR].join('\x1f'), ...manifestRest].join('\n'),
      );
      unlinkSync(join(cwd, 'badfits.ran'));
      const malformed = {
        edit: dispatch({ manifest: 'malformed', payload: asPayloadOfTool('Edit') }),
        badfitsRan: existsSync(join(cwd, 'badfits.ran')),
        write: dispatch({ manifest: 'malformed', payload: asPayloadOfWrite('docs/README.md') }),
      };

      return { fresh, stockOf, stale, malformed };
    });

    when('[t0] a Write the fits regex rules out', () => {
      then('the rule is skipped in-process, and the call returns what its stock run returns', () => {
        expect(scene.fresh.misfit).toEqual({ code: 0, stdout: '', stderr: '' });
        expect(scene.fresh.misfit).toEqual(scene.stockOf.misfit);
      });
    });

    when('[t1] a Write the fits regex matches', () => {
      then('the rule runs, and returns what its stock run returns', () => {
        expect(scene.fresh.fit.code).toEqual(2);
        expect(scene.fresh.fit).toEqual(scene.stockOf.fit);
      });
    });

    when('[t2] a call a deny line names', () => {
      then('no process starts', () => {
        expect(scene.fresh.planmodeRan).toEqual(false);
      });

      then('the call returns the stock verdict, its tail line marked `(deny)`', () => {
        expect(scene.fresh.deny.code).toEqual(2);
        expect(scene.fresh.deny.stderr).toContain('✋ ConstraintError: EnterPlanMode is forbidden');
        expect(scene.fresh.deny.stderr).toContain(`🪝 hooks.dispatch PreToolUse blocked by ${COMMAND.planmode} (deny)`);
        expect(scene.fresh.deny).toEqual({
          ...scene.stockOf.deny,
          stderr: scene.stockOf.deny.stderr.replace(
            `blocked by ${COMMAND.planmode}`,
            `blocked by ${COMMAND.planmode} (deny)`,
          ),
        });
      });
    });

    when('[t3] a rule whose fits regex does not compile', () => {
      then('the rule runs, and the verdict is its stock verdict', () => {
        expect(scene.fresh.badfitsRan).toEqual(true);
        expect(scene.fresh.badfits.code).toEqual(scene.stockOf.badfits.code);
        expect(scene.fresh.badfits.stdout).toEqual(scene.stockOf.badfits.stdout);
      });

      then('stderr names the regex, the rule, and the fix', () => {
        expect(scene.fresh.badfits.stderr).toContain('🟡 hook line fits is no valid regex: `([`');
        expect(scene.fresh.badfits.stderr).toContain('fix = fix the fits: regex of its mech.yml line');
        expect(scene.fresh.badfits.stderr).toMatchSnapshot();
      });
    });

    when('[t4] the mech.yml moved after the record was written, with no init', () => {
      then('the deny no longer applies: its rule runs, with the stock verdict', () => {
        expect(scene.stale.planmodeRan).toEqual(true);
        expect(scene.stale.deny.code).toEqual(scene.stockOf.deny.code);
        expect(scene.stale.deny.stdout).toEqual(scene.stockOf.deny.stdout);
        expect(scene.stale.deny.stderr).toContain(scene.stockOf.deny.stderr);
      });

      then('stderr names the stale mech.yml and the fix, on the first call', () => {
        expect(scene.stale.deny.stderr).toContain(
          '🟡 test/tester mech.yml changed after the last init; its hooks run at the stock price',
        );
        expect(scene.stale.deny.stderr).toContain('fix = run `npx rhx init --hooks` to rewrite the record');
        expect(scene.stale.deny.stderr).toMatchSnapshot();
      });

      then('a second call names it no more, and returns what its stock run returns', () => {
        expect(scene.stale.again).toEqual(scene.stockOf.deny);
      });
    });

    when('[t5] a malformed rule that cannot gate the call, beside a sound rule', () => {
      then('the sound rule runs, and the call passes', () => {
        expect(scene.malformed.badfitsRan).toEqual(true);
        expect(scene.malformed.edit.code).toEqual(0);
        expect(scene.malformed.edit.stdout).toEqual('');
      });

      then('stderr names the malformed line and the fix', () => {
        expect(scene.malformed.edit.stderr).toContain(
          '🟡 hook dispatch manifest line 2 is malformed',
        );
        expect(scene.malformed.edit.stderr).toContain('rhx init --hooks');
        expect(scene.malformed.edit.stderr).toMatchSnapshot();
      });
    });

    when('[t6] the same malformed rule, on a call it could gate', () => {
      then('the dispatcher fails closed and names the fix, as before', () => {
        expect(scene.malformed.write.code).toEqual(2);
        expect(scene.malformed.write.stderr).toContain(
          '✋ ConstraintError: hook dispatch manifest row is malformed',
        );
      });
    });
  });

  given('[case10] a mech.yml in the old form, met by init', () => {
    // an upgrade meets each old-form line at once: one refusal lists every line at its file:line,
    //   with its fix, and init writes no record and no manifest until the file is moved
    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setAllExecutable({ dir: join(cwd, 'node_modules/rhachet-roles-test/roles') });
      setRhachetLinkedInto({ cwd });
      const env = { HOME: genTempDir({ slug: 'hooks-dispatch-mech-old-home' }) };
      const initFirst = invokeRhachetCliBinary({ args: ['init', '--roles', 'tester', '--hooks'], cwd, env });
      const mechPath = join(cwd, '.agent/repo=test/role=tester/mech.yml');
      const recordPath = join(cwd, '.claude/hooks.dispatch.mech');
      const manifestPath = join(cwd, '.claude/hooks.dispatch.manifest');
      const readOrNull = (path: string): string | null => (existsSync(path) ? readFileSync(path, 'utf-8') : null);
      const before = { record: readOrNull(recordPath), manifest: readOrNull(manifestPath) };

      // three lines to move: a claude event name, the onTool: key, and a bare Stop
      writeFileSync(
        mechPath,
        [
          'hook:',
          '  a:',
          '    on: PreToolUse Write',
          '  b:',
          '    on: onTool Write',
          "    onTool: '[A-Z]+\\.md'",
          '  c:',
          '    on: Stop',
          '',
        ].join('\n'),
      );
      const initMany = invokeRhachetCliBinary({ args: ['init', '--hooks'], cwd, env, logOnError: false });
      const afterMany = { record: readOrNull(recordPath), manifest: readOrNull(manifestPath) };

      // one line to move: refused as that line alone
      writeFileSync(mechPath, ['hook:', '  c:', '    on: Stop', ''].join('\n'));
      const initOne = invokeRhachetCliBinary({ args: ['init', '--hooks'], cwd, env, logOnError: false });
      return { cwd, initFirst, before, initMany, afterMany, initOne };
    });

    when('[t0] init --hooks meets three old-form lines', () => {
      then('it refuses with exit 2, and lists each line at its file:line', () => {
        expect(scene.initFirst.status).toEqual(0);
        expect(scene.initMany.status).toEqual(2);
        expect(scene.initMany.stderr).toContain('mech.yml: 3 lines to change');
        ['mech.yml:3', 'mech.yml:6', 'mech.yml:8'].forEach((at) =>
          expect(scene.initMany.stderr).toContain(at),
        );
        expect(scene.initMany.stderr).toContain('`onTool:` is no line key');
      });

      then('it writes naught: the record and the manifest are as they were', () => {
        expect(scene.afterMany).toEqual(scene.before);
      });
    });

    when('[t1] init --hooks meets one old-form line', () => {
      then('it refuses with exit 2, and names that line alone', () => {
        expect(scene.initOne.status).toEqual(2);
        expect(scene.initOne.stderr).toContain('mech.yml:3: ');
        expect(scene.initOne.stderr).not.toContain('lines to change');
      });
    });

    then('the refusals a human reads match the snapshot — on STDERR', () => {
      expect(
        [
          '=== three lines to move ===',
          scene.initMany.stderr.split(scene.cwd).join('$CWD').trim(),
          '=== one line to move ===',
          scene.initOne.stderr.split(scene.cwd).join('$CWD').trim(),
        ].join('\n'),
      ).toMatchSnapshot();
    });
  });

  given('[case12] a priced rule beside an unpriced one, and the run ledger', () => {
    // a priced rule (one with a record entry) runs under a measure subshell and appends one ledger
    //   entry per event; an unpriced rule forks as before, and writes none
    const AUTHOR = 'repo=test/role=tester';
    const SOURCE = '.agent/repo=test/role=tester/mech.yml';
    const HEAD = '# rhachet hooks.dispatch.mech · compiled from mech.yml at init --hooks; the dispatcher reads this file, never the yaml';
    const COMMAND = {
      // a pass writes no stderr a test can read, so each run leaves a marker file instead
      priced: 'touch priced.ran; [ -n "${RHACHET_HOOK_DELEGATE:-}" ] && touch priced.dlg; exit 0',
      unpriced: 'touch unpriced.ran; [ -n "${RHACHET_HOOK_DELEGATE:-}" ] && touch unpriced.dlg; exit 0',
      denied: "echo 'the denied rule ran' 1>&2; exit 2",
      skipped: "echo 'the skipped rule ran' 1>&2; exit 2",
    } as const;
    const asRecordEntry = (input: { command: string; name: string; fits?: string; deny?: string }): string =>
      [AUTHOR, input.command, input.name, input.fits ?? '', input.deny ?? '', '1', '', '', SOURCE].join('\x1f');

    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      mkdirSync(join(cwd, '.claude'), { recursive: true });
      mkdirSync(join(cwd, '.agent/repo=test/role=tester'), { recursive: true });
      writeFileSync(join(cwd, SOURCE), 'hook:\n  priced:\n    fits: x\n');
      const past = new Date(Date.now() - 60_000);
      utimesSync(join(cwd, SOURCE), past, past);
      writeFileSync(
        join(cwd, '.claude/priced.manifest'),
        asManifestOfCommands({
          rows: [
            { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: COMMAND.priced },
            { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: COMMAND.unpriced },
            { event: 'PreToolUse', matcher: 'EnterPlanMode', timeout: 5, command: COMMAND.denied },
            { event: 'PreToolUse', matcher: 'Write', timeout: 5, command: COMMAND.skipped },
          ],
        }),
      );
      writeFileSync(
        join(cwd, '.claude/priced.mech'),
        [
          HEAD,
          `#@source\x1f${SOURCE}`,
          asRecordEntry({ command: COMMAND.priced, name: 'priced-run' }),
          asRecordEntry({ command: COMMAND.denied, name: 'denied-run', deny: '✋ ConstraintError: denied' }),
          asRecordEntry({ command: COMMAND.skipped, name: 'skipped-run', fits: 'never-in-a-payload' }),
          '',
        ].join('\n'),
      );
      const ledgerDir = genTempDir({ slug: 'hooks-dispatch-ledger' });
      const offDir = genTempDir({ slug: 'hooks-dispatch-ledger-off' });
      const dispatch = (input: { payload: string; env: Record<string, string> }) =>
        runAsClaude({
          cwd,
          command: 'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/priced.manifest PreToolUse',
          payload: input.payload,
          env: input.env,
        });
      const bash = dispatch({ payload: asPayloadBash('pwd'), env: { RHACHET_MECH_LEDGER_DIR: ledgerDir } });
      const deny = dispatch({ payload: asPayloadOfTool('EnterPlanMode'), env: { RHACHET_MECH_LEDGER_DIR: ledgerDir } });
      const write = dispatch({
        payload: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: 'a.md' } }),
        env: { RHACHET_MECH_LEDGER_DIR: ledgerDir },
      });
      const off = dispatch({ payload: asPayloadBash('pwd'), env: { RHACHET_MECH_LEDGER_DIR: offDir, RHACHET_MECH_LEDGER: '0' } });
      const entries = readdirSync(ledgerDir)
        .filter((name) => name.endsWith('.jsonl'))
        .flatMap((name) => readFileSync(join(ledgerDir, name), 'utf-8').split('\n'))
        .filter((line) => line.length > 0)
        .map((line) => JSON.parse(line) as Record<string, unknown>);
      const dispatcherText = readFileSync(join(cwd, 'node_modules/rhachet/bin/hooks.dispatch.sh'), 'utf-8');
      const ran = {
        priced: existsSync(join(cwd, 'priced.ran')),
        unpriced: existsSync(join(cwd, 'unpriced.ran')),
        pricedDlg: existsSync(join(cwd, 'priced.dlg')),
        unpricedDlg: existsSync(join(cwd, 'unpriced.dlg')),
      };
      return { bash, deny, write, off, entries, ran, offFiles: readdirSync(offDir), dispatcherText };
    });

    when('[t0] the dispatcher text is read', () => {
      then('its two copies of the rule text match line for line', () => {
        const copies = [...scene.dispatcherText.matchAll(/# rule text: begin\n([\s\S]*?)# rule text: end/g)].map((match) =>
          match[1]!
            .split('\n')
            .map((line) => line.trim())
            .join('\n'),
        );
        expect(copies).toHaveLength(2);
        expect(copies[0]).toEqual(copies[1]);
      });
    });

    when('[t1] a Bash call meets a priced rule and an unpriced rule', () => {
      then('both run, and the call passes', () => {
        expect(scene.bash).toEqual({ code: 0, stdout: '', stderr: '' });
        expect(scene.ran.priced).toEqual(true);
        expect(scene.ran.unpriced).toEqual(true);
      });

      then('only the priced rule sees the delegate signal', () => {
        expect(scene.ran.pricedDlg).toEqual(true);
        expect(scene.ran.unpricedDlg).toEqual(false);
      });

      then('the ledger has one run entry, for the priced rule alone', () => {
        // the Bash call and the ledger-off call both run the priced rule; only the first writes here
        const runs = scene.entries.filter((entry) => entry.mech === 'test.tester.priced-run');
        expect(runs).toHaveLength(1);
        expect(runs[0]).toMatchObject({ event: 'PreToolUse', exit: 0, delegated: 0, struck: 0 });
        expect(runs[0]!.cpu).toBeGreaterThanOrEqual(0);
        expect(runs[0]!.wall).toBeGreaterThanOrEqual(0);
        expect(scene.entries.filter((entry) => String(entry.mech).includes('unpriced'))).toHaveLength(0);
      });
    });

    when('[t2] a deny and a fits skip', () => {
      then('each verdict is its own, and each writes one entry named so', () => {
        expect(scene.deny.code).toEqual(2);
        // the tail line quotes the rule's command; the rule's own output line never appears
        expect(scene.deny.stderr.split('\n')).not.toContain('the denied rule ran');
        expect(scene.write).toEqual({ code: 0, stdout: '', stderr: '' });
        expect(scene.entries.find((entry) => entry.mech === 'test.tester.denied-run')).toMatchObject({ exit: 2, cut: 'deny' });
        expect(scene.entries.find((entry) => entry.mech === 'test.tester.skipped-run')).toMatchObject({ exit: 0, skipped: 1 });
      });
    });

    when('[t3] RHACHET_MECH_LEDGER=0', () => {
      then('the call passes, and no ledger file is written', () => {
        expect(scene.off.code).toEqual(0);
        expect(scene.offFiles).toEqual([]);
      });
    });
  });

  given('[case13] a priced line with a quarantine marker (vision case=6, case=7)', () => {
    // three priced lines of one role on one event: `benched` (not safety, marked), `guarded` (a
    //   safety line, marked), and `free` (not safety, no marker). the marker is the file a trip
    //   writes, `<root>/tools/<key>.json`, here written by hand
    const AUTHOR = 'repo=test/role=tester';
    const SOURCE = '.agent/repo=test/role=tester/mech.yml';
    const HEAD = '# rhachet hooks.dispatch.mech · compiled from mech.yml at init --hooks; the dispatcher reads this file, never the yaml';
    const COMMAND = {
      benched: 'touch benched.ran',
      guarded: 'touch guarded.ran',
      free: 'touch free.ran',
    } as const;
    const asRecordEntry = (input: { command: string; name: string; safety: '0' | '1' }): string =>
      [AUTHOR, input.command, input.name, '', '', input.safety, '', '', SOURCE].join('\x1f');

    const scene = useBeforeAll(async () => {
      const cwd = (await genTestTempRepo({ fixture: 'with-hook-dispatch' })).path;
      setRhachetLinkedInto({ cwd });
      mkdirSync(join(cwd, '.claude'), { recursive: true });
      mkdirSync(join(cwd, '.agent/repo=test/role=tester'), { recursive: true });

      // the source first, then the record, so the record is the newer of the two
      writeFileSync(join(cwd, SOURCE), 'hook:\n  benched:\n    cpu: 10\n');
      const past = new Date(Date.now() - 60_000);
      utimesSync(join(cwd, SOURCE), past, past);
      writeFileSync(
        join(cwd, '.claude/q.manifest'),
        asManifestOfCommands({
          rows: [
            { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: COMMAND.benched },
            { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: COMMAND.guarded },
            { event: 'PreToolUse', matcher: 'Bash', timeout: 5, command: COMMAND.free },
          ],
        }),
      );
      writeFileSync(
        join(cwd, '.claude/q.mech'),
        [
          HEAD,
          `#@source\x1f${SOURCE}`,
          asRecordEntry({ command: COMMAND.benched, name: 'benched', safety: '0' }),
          asRecordEntry({ command: COMMAND.guarded, name: 'guarded', safety: '1' }),
          asRecordEntry({ command: COMMAND.free, name: 'free', safety: '0' }),
          '',
        ].join('\n'),
      );
      const ranOf = () => ({
        benched: existsSync(join(cwd, 'benched.ran')),
        guarded: existsSync(join(cwd, 'guarded.ran')),
        free: existsSync(join(cwd, 'free.ran')),
      });
      const asMarkers = (root: string) => {
        mkdirSync(join(root, 'tools'), { recursive: true });
        writeFileSync(join(root, 'tools', 'test.tester.benched.json'), '{}\n');
        writeFileSync(join(root, 'tools', 'test.tester.guarded.json'), '{}\n');
      };
      const dispatch = (env: Record<string, string | undefined>) =>
        runAsClaude({
          cwd,
          command: 'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/q.manifest PreToolUse',
          payload: asPayloadOfTool('Bash'),
          env,
        });

      // the root an env names
      const envRoot = genTempDir({ slug: 'hooks-dispatch-quarantine' });
      asMarkers(envRoot);
      const viaEnv = { call: dispatch({ RHACHET_QUARANTINE_DIR: envRoot }), ran: ranOf() };

      // no env: the root of the repo's git common dir, shared by its every worktree
      rmSync(join(cwd, 'benched.ran'), { force: true });
      rmSync(join(cwd, 'guarded.ran'), { force: true });
      rmSync(join(cwd, 'free.ran'), { force: true });
      asMarkers(join(cwd, '.git/rhachet/quarantine'));
      const viaGit = { call: dispatch({ RHACHET_QUARANTINE_DIR: undefined }), ran: ranOf() };

      // the ts reader of the same roots: the cli that lists and lifts what the dispatcher benches
      const readOf = (env: Record<string, string | undefined>) => {
        const read = invokeRhachetCliBinary({
          args: ['roles', 'mech', 'quarantine', 'get', '--output', 'json'],
          cwd,
          env,
          logOnError: false,
        });
        return {
          status: read.status,
          parsed: JSON.parse(read.stdout) as { quarantineDir: string; markers: Array<{ key: string }> },
        };
      };
      const readEnv = readOf({ RHACHET_QUARANTINE_DIR: envRoot });
      const readGit = readOf({ RHACHET_QUARANTINE_DIR: undefined });

      // the run ledger, at the repo's fallback dir (a plain `.claude` dir, no actor)
      const ledgerDir = join(cwd, '.agent/.mech/ledger');
      const ledger = (existsSync(ledgerDir) ? readdirSync(ledgerDir) : []).flatMap((file) =>
        readFileSync(join(ledgerDir, file), 'utf-8')
          .split('\n')
          .filter((line) => line.length > 0)
          .map((line) => JSON.parse(line) as Record<string, unknown>),
      );

      return { cwd, envRoot, viaEnv, viaGit, readEnv, readGit, ledger };
    });

    when('[t0] the event fires with the root an env names', () => {
      then('the call passes', () => {
        expect(scene.viaEnv.call.code).toEqual(0);
      });

      then('a marked line starts no process, a marked safety line stays live, an unmarked line runs', () => {
        expect(scene.viaEnv.ran).toEqual({ benched: false, guarded: true, free: true });
      });
    });

    when('[t1] the event fires with no env, markers under the git common dir', () => {
      then('the same lines are benched and run', () => {
        expect(scene.viaGit.call.code).toEqual(0);
        expect(scene.viaGit.ran).toEqual({ benched: false, guarded: true, free: true });
      });
    });

    when('[t2] the run ledger of these calls', () => {
      then('each benched call is an entry cut `quarantined`, with no cost', () => {
        const benched = scene.ledger.filter((entry) => entry.mech === 'test.tester.benched');
        expect(benched).toEqual([
          expect.objectContaining({ cut: 'quarantined', exit: 0, cpu: 0, wall: 0 }),
          expect.objectContaining({ cut: 'quarantined', exit: 0, cpu: 0, wall: 0 }),
        ]);
      });

      then('the safety line and the free line are plain runs', () => {
        ['test.tester.guarded', 'test.tester.free'].forEach((mech) => {
          const runs = scene.ledger.filter((entry) => entry.mech === mech);
          expect(runs).toHaveLength(2);
          runs.forEach((entry) => expect(entry.cut).toBeUndefined());
        });
      });
    });

    when('[t3] the ts reader lists the same roots (parity with the dispatcher)', () => {
      then('it resolves the root an env names to the dir the dispatcher read', () => {
        expect(scene.readEnv.status).toEqual(0);
        expect(scene.readEnv.parsed.quarantineDir).toEqual(scene.envRoot);
      });

      then('with no env, it resolves the root under the git common dir, as the dispatcher did', () => {
        expect(scene.readGit.status).toEqual(0);
        expect(scene.readGit.parsed.quarantineDir).toMatch(/\.git\/rhachet\/quarantine$/);
      });

      then('at each root, it names the two marked lines by the key the dispatcher logs', () => {
        const keysLogged = [...new Set(scene.ledger.map((entry) => entry.mech as string))]
          .filter((mech) => mech !== 'test.tester.free')
          .sort();
        expect(keysLogged).toEqual(['test.tester.benched', 'test.tester.guarded']);
        [scene.readEnv, scene.readGit].forEach((read) =>
          expect(read.parsed.markers.map((marker) => marker.key).sort()).toEqual(keysLogged),
        );
      });
    });
  });
});

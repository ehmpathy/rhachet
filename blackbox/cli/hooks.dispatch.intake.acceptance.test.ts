import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { genTempDir, given, then, useBeforeAll } from 'test-fns';

import { genSampleCloneTranscriptLine } from '@src/.test/assets/genSampleCloneTranscriptLine';

/**
 * .what = the repo root, whose `bin/` and `dist/` the dispatcher runs from
 */
const REPO_ROOT = join(__dirname, '../..');
const SERIAL = '00000000-0000-4000-8000-000000000001';

type Rule = { matcher: string; command: string; timeoutSeconds?: number };

/**
 * .what = a v1 manifest of Stop rules, each an intake consumer or a plain Stop rule
 */
const asManifestText = (input: { rules: Rule[] }): string =>
  [
    '# rhachet hooks.dispatch manifest v1',
    ...input.rules.flatMap((rule) => [
      [
        'Stop',
        rule.matcher,
        String(rule.timeoutSeconds ?? 10),
        'repo=test/role=tester',
        'foreign',
        '',
        '',
        '',
        rule.command,
        '',
      ].join('\x1f'),
    ]),
    '',
  ].join('\n');

/**
 * .what = a repo with one clone dir and a manifest, and the dispatcher run for Stop as a clone
 */
const genScene = (input: { slug: string; rules: Rule[] }) => {
  const cwd = genTempDir({ slug: input.slug });
  const cloneDir = join(
    cwd,
    '.agent/.actors/actor.via.repo=ambient/clones',
    `serial=${SERIAL}`,
  );
  mkdirSync(join(cloneDir, 'history'), { recursive: true });
  mkdirSync(join(cwd, 'node_modules'), { recursive: true });
  symlinkSync(REPO_ROOT, join(cwd, 'node_modules/rhachet'));
  writeFileSync(
    join(cwd, 'hooks.dispatch.manifest'),
    asManifestText({ rules: input.rules }),
  );
  const intakeDir = join(cloneDir, '.intake');

  // a `node` ahead of the real one on PATH notes each spawn, so a stop that starts no process shows as such
  const shimDir = join(cwd, 'shim');
  const spawnLog = join(cwd, 'node.spawns');
  mkdirSync(shimDir, { recursive: true });
  writeFileSync(
    join(shimDir, 'node'),
    `#!/bin/sh\necho spawn >> "${spawnLog}"\ncase "$1" in *intake.stop.js) [ -e "${join(cwd, 'fail.intake')}" ] && exit 7;; esac\nexec "${process.execPath}" "$@"\n`,
    { mode: 0o755 },
  );
  return {
    cwd,
    intakeDir,
    // the intake step then exits 7 with no output at all
    failIntakeStep: () => writeFileSync(join(cwd, 'fail.intake'), ''),
    nodeSpawns: (): number =>
      existsSync(spawnLog)
        ? readFileSync(spawnLog, 'utf-8').split('\n').filter(Boolean).length
        : 0,
    // what the clone's pty wrapper records when a `clone say` types a text into the brain
    ledger: (text: string) => {
      mkdirSync(intakeDir, { recursive: true });
      appendFileSync(join(intakeDir, 'say.ledger'), `${JSON.stringify(text)}\n`);
    },
    say: (text: string, transcript: string = 't1') =>
      appendFileSync(
        join(cloneDir, 'history', `${transcript}.jsonl`),
        `${genSampleCloneTranscriptLine({ kind: 'human', text })}\n`,
      ),
    stop: (env: Record<string, string> = { RHACHET_CLONE_SERIAL: SERIAL }) => {
      const result = spawnSync(
        'bash',
        [
          './node_modules/rhachet/bin/hooks.dispatch.sh',
          'hooks.dispatch.manifest',
          'Stop',
        ],
        {
          cwd,
          input: JSON.stringify({ session_id: 'abc', hook_event_name: 'Stop' }),
          timeout: 60_000,
          env: {
            ...process.env,
            HOME: cwd,
            PATH: `${shimDir}:${process.env.PATH}`,
            ...env,
          },
        },
      );
      return {
        status: result.status,
        stderr: result.stderr.toString('utf-8'),
      };
    },
    read: (file: string) =>
      existsSync(join(intakeDir, file))
        ? readFileSync(join(intakeDir, file), 'utf-8')
        : '',
  };
};

const CONSUMER = 'cat >> "$RHACHET_INTAKE_DIR/out.inbox"';

describe('hook dispatcher: the human intake on Stop', () => {
  given('[case1] a clone with one consumer, whose human typed one turn', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-ok',
        rules: [{ matcher: 'intake:inbox', command: CONSUMER }],
      });
      scene.say('please check the inbox for mail');
      return { scene, first: scene.stop(), second: scene.stop() };
    });

    then('the stop is allowed', () => {
      expect(scene.first.status).toEqual(0);
    });

    then('the consumer was handed the turn, on its stdin', () => {
      expect(scene.scene.read('out.inbox')).toContain(
        'please check the inbox for mail',
      );
    });

    then('a second stop with no new turn hands it naught', () => {
      expect(scene.second.status).toEqual(0);
      expect(
        scene.scene
          .read('out.inbox')
          .split('\n')
          .filter((line) => line.includes('please check')),
      ).toHaveLength(1);
    });
  });

  given('[case8] a session that ended with no stop, then a second transcript', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-nostop',
        rules: [{ matcher: 'intake:inbox', command: CONSUMER }],
      });
      scene.say('typed before the first stop', 't1');
      const first = scene.stop();
      // the session then ended with no stop: a tail lands in t1, and a new session starts t2
      scene.say('typed at the end of a session that never stopped', 't1');
      scene.say('typed in the next session', 't2');
      return { scene, first, second: scene.stop() };
    });

    then('the stop after the lost one hands over both the tail and the new turn, once each', () => {
      expect(scene.second.status).toEqual(0);
      const out = scene.scene.read('out.inbox');
      ['never stopped', 'the next session', 'before the first stop'].forEach(
        (words) =>
          expect(out.split('\n').filter((line) => line.includes(words))).toHaveLength(1),
      );
    });
  });

  given('[case9] a turn a director said into the clone, beside a turn its human typed', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-said',
        rules: [{ matcher: 'intake:inbox', command: CONSUMER }],
      });
      // the wrapper typed the said text, so the brain's transcript shows it as a user turn too
      scene.ledger('poke from a director');
      scene.say('poke from a director');
      scene.say('typed by the human');
      return { scene, stopped: scene.stop() };
    });

    then('the consumer is handed the human turn, and never the said text', () => {
      expect(scene.stopped.status).toEqual(0);
      const out = scene.scene.read('out.inbox');
      expect(out).toContain('typed by the human');
      expect(out).not.toContain('poke from a director');
    });
  });

  given('[case2] a clone whose consumer fails', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-fail',
        rules: [{ matcher: 'intake:inbox', command: 'cat > /dev/null; exit 3' }],
      });
      scene.say('hello there');
      return { scene, stopped: scene.stop() };
    });

    then('the stop is never blocked, since a crash is exit 1 and a block is exit 2', () => {
      expect(scene.stopped.status).toEqual(1);
    });

    then('the failure is shown to the human', () => {
      expect(scene.stopped.stderr).toContain('intake:inbox exited 3');
      expect(scene.stopped.stderr).toMatchSnapshot();
    });

    then('the consumer is left behind, so the next stop retries it', () => {
      expect(existsSync(join(scene.scene.intakeDir, '.behind'))).toEqual(true);
    });
  });

  given('[case4] a consumer feeds a stop gate, and the gate reads what the consumer just wrote', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-gate',
        rules: [
          // the consumer writes the gate its verdict, from the turn it was handed
          {
            matcher: 'intake:inbox',
            command: 'cat > "$RHACHET_INTAKE_DIR/gate.verdict"',
          },
          // a plain Stop rule that blocks the stop while the verdict names a turn
          {
            matcher: '',
            command:
              `if [ -s ".agent/.actors/actor.via.repo=ambient/clones/serial=${SERIAL}/.intake/gate.verdict" ]; then echo "a human turn awaits a reply" >&2; exit 2; fi`,
          },
        ],
      });
      scene.say('block the stop until you answer me');
      return { scene, stopped: scene.stop() };
    });

    then('the gate blocks the stop on the consumer fresh output', () => {
      expect(scene.stopped.status).toEqual(2);
      expect(scene.stopped.stderr).toContain('a human turn awaits a reply');
      expect(scene.stopped.stderr).toMatchSnapshot();
    });

    then('the consumer ran first, so the verdict names the turn', () => {
      expect(
        readFileSync(join(scene.scene.intakeDir, 'gate.verdict'), 'utf-8'),
      ).toContain('block the stop until you answer me');
    });
  });

  given('[case4b] a gate that blocks on a past-due entry, and a consumer that is caught up', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-gate-caught-up',
        rules: [
          {
            matcher: 'intake:inbox',
            command: 'cat >> "$RHACHET_INTAKE_DIR/out.inbox"; echo past-due > "$RHACHET_INTAKE_DIR/gate.verdict"',
          },
          {
            matcher: '',
            command:
              `if [ -s ".agent/.actors/actor.via.repo=ambient/clones/serial=${SERIAL}/.intake/gate.verdict" ]; then echo "an entry is past due" >&2; exit 2; fi`,
          },
        ],
      });
      scene.say('a turn that leaves an entry past due');
      const first = scene.stop();
      const spawnsAfterFirst = scene.nodeSpawns();
      const second = scene.stop();
      return { scene, first, second, spawnsAfterFirst };
    });

    then('the first stop is blocked by the gate, after the consumer ran', () => {
      expect(scene.first.status).toEqual(2);
      expect(scene.scene.read('out.inbox')).toContain(
        'a turn that leaves an entry past due',
      );
    });

    then('the next stop, with no new words, is blocked by the gate alone: no consumer runs', () => {
      expect(scene.second.status).toEqual(2);
      expect(scene.second.stderr).toContain('an entry is past due');
      expect(
        scene.scene
          .read('out.inbox')
          .split('\n')
          .filter((line) => line.includes('leaves an entry past due')),
      ).toHaveLength(1);
      expect(scene.scene.nodeSpawns()).toEqual(scene.spawnsAfterFirst);
    });
  });

  given('[case4c] a stop of a clone with no transcript at all', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-no-transcript',
        rules: [{ matcher: 'intake:inbox', command: CONSUMER }],
      });
      return { scene, stopped: scene.stop() };
    });

    then('the stop is allowed, and no consumer runs', () => {
      expect(scene.stopped.status).toEqual(0);
      expect(scene.scene.read('out.inbox')).toEqual('');
    });
  });

  given('[case4d] the intake step called with no manifest and no clone dir', () => {
    const scene = useBeforeAll(async () => {
      const result = spawnSync(
        process.execPath,
        [join(REPO_ROOT, 'dist/contract/hooks/intake.stop.js')],
        { timeout: 30_000 },
      );
      return {
        status: result.status,
        stderr: result.stderr.toString('utf-8'),
      };
    });

    then('it is refused, and names how to call it', () => {
      expect(scene.status).toEqual(2);
      expect(scene.stderr).toContain('intake.stop takes <manifest> <cloneDir>');
      expect(scene.stderr).toMatchSnapshot();
    });
  });

  given('[case3] a stop with no clone serial', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-noclone',
        rules: [{ matcher: 'intake:inbox', command: CONSUMER }],
      });
      scene.say('typed by a human');
      // blank, since the run may itself sit in a clone that exports a serial
      return { scene, stopped: scene.stop({ RHACHET_CLONE_SERIAL: '' }) };
    });

    then('the stop is never blocked, and the intake step never runs', () => {
      expect(scene.stopped.status).toEqual(1);
      expect(existsSync(scene.scene.intakeDir)).toEqual(false);
    });

    then('the stop says the seat has no intake, and how to get one', () => {
      expect(scene.stopped.stderr).toContain('intake capture skipped');
      expect(scene.stopped.stderr).toMatchSnapshot();
    });
  });

  given('[case3b] a stop whose serial names no clone dir', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-nodir',
        rules: [{ matcher: 'intake:inbox', command: CONSUMER }],
      });
      scene.say('typed by a human');
      return {
        scene,
        stopped: scene.stop({
          RHACHET_CLONE_SERIAL: '99999999-0000-4000-8000-000000000009',
        }),
      };
    });

    then('the intake step never runs, and the stop says no clone dir matched', () => {
      expect(existsSync(scene.scene.intakeDir)).toEqual(false);
      expect(scene.stopped.stderr).toContain('intake capture skipped');
      expect(scene.stopped.stderr).toContain('no clone dir of serial 99999999');
      expect(
        // the cwd is a fresh temp dir per run, so the snapshot masks it by shape
        scene.stopped.stderr.replace(/, from \/\S+/, ', from <cwd>'),
      ).toMatchSnapshot();
    });
  });

  given('[case3c] a manifest that declares no intake consumer', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({ slug: 'intake-dispatch-undeclared', rules: [] });
      return {
        scene,
        // no serial, and a serial with no clone dir: neither owes a notice to a seat with no consumer
        noSerial: scene.stop({ RHACHET_CLONE_SERIAL: '' }),
        noDir: scene.stop({
          RHACHET_CLONE_SERIAL: '99999999-0000-4000-8000-000000000009',
        }),
      };
    });

    then('a stop with no serial is silent, and exits 0', () => {
      expect(scene.noSerial.status).toEqual(0);
      expect(scene.noSerial.stderr).toEqual('');
    });

    then('a stop whose serial names no clone dir is silent, and exits 0', () => {
      expect(scene.noDir.status).toEqual(0);
      expect(scene.noDir.stderr).toEqual('');
    });
  });

  given('[case4e] an intake step that exits nonzero with no stderr', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-silent-fail',
        rules: [{ matcher: 'intake:inbox', command: CONSUMER }],
      });
      scene.say('typed by a human');
      scene.failIntakeStep();
      return { scene, stopped: scene.stop() };
    });

    then('the stop still runs on, and names the code and the way to look', () => {
      expect(scene.stopped.stderr).toContain(
        'the intake step exited 7 with no stderr',
      );
      expect(scene.stopped.stderr).toMatchSnapshot();
    });
  });

  given('[case5] a consumer that exits 2, and one that outlives its timeout', () => {
    const scene = useBeforeAll(async () => {
      const exit2 = genScene({
        slug: 'intake-dispatch-exit2',
        rules: [{ matcher: 'intake:gate', command: 'cat > /dev/null; exit 2' }],
      });
      exit2.say('a turn for the gate');
      const slow = genScene({
        slug: 'intake-dispatch-slow',
        rules: [
          {
            matcher: 'intake:slow',
            command: 'cat > /dev/null; sleep 30',
            timeoutSeconds: 1,
          },
        ],
      });
      slow.say('a turn for the slow one');
      return { exit2, slow, exit2Stopped: exit2.stop(), slowStopped: slow.stop() };
    });

    then('a consumer that exits 2 never blocks the stop, and the cause is shown', () => {
      expect(scene.exit2Stopped.status).toEqual(1);
      expect(scene.exit2Stopped.stderr).toContain('intake:gate exited 2');
      expect(scene.exit2Stopped.stderr).toMatchSnapshot();
    });

    then('a consumer that outlives its timeout never blocks the stop, and the cause is shown', () => {
      expect(scene.slowStopped.status).toEqual(1);
      expect(scene.slowStopped.stderr).toContain('intake:slow timed out');
      expect(scene.slowStopped.stderr).toMatchSnapshot();
    });

    then('each is left behind, so the next stop retries it', () => {
      expect(existsSync(join(scene.exit2.intakeDir, '.behind'))).toEqual(true);
      expect(existsSync(join(scene.slow.intakeDir, '.behind'))).toEqual(true);
    });
  });

  given('[case7] a consumer that fails on a record, then recovers', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-retry',
        rules: [
          {
            matcher: 'intake:inbox',
            command:
              'cat >> "$RHACHET_INTAKE_DIR/out.inbox"; test ! -e "$RHACHET_INTAKE_DIR/fail"',
          },
          {
            matcher: 'intake:other',
            command: 'cat >> "$RHACHET_INTAKE_DIR/out.other"',
          },
        ],
      });
      mkdirSync(scene.intakeDir, { recursive: true });
      writeFileSync(join(scene.intakeDir, 'fail'), '');
      scene.say('a turn the inbox cannot take yet');
      const failed = scene.stop();
      const failedAgain = scene.stop();
      rmSync(join(scene.intakeDir, 'fail'));
      const recovered = scene.stop();
      return { scene, failed, failedAgain, recovered };
    });

    then('the consumer that fails does not starve the one after it', () => {
      expect(scene.scene.read('out.other')).toContain(
        'a turn the inbox cannot take yet',
      );
    });

    then('the next stop hands the same record again, and shows how to skip past it', () => {
      expect(scene.failedAgain.status).toEqual(1);
      expect(scene.failedAgain.stderr).toContain('intake:inbox exited 1');
      expect(scene.failedAgain.stderr).toContain('--through <id>');
      expect(scene.failedAgain.stderr).toMatchSnapshot();
      expect(
        scene.scene
          .read('out.inbox')
          .split('\n')
          .filter((line) => line.includes('the inbox cannot take')),
      ).toHaveLength(3);
    });

    then('after the fix, the stop absorbs it and clears the marker', () => {
      expect(scene.recovered.status).toEqual(0);
      expect(existsSync(join(scene.scene.intakeDir, '.behind'))).toEqual(false);
    });
  });

  given('[case6] a stop of a clone that is caught up, with no consumer behind', () => {
    const scene = useBeforeAll(async () => {
      const scene = genScene({
        slug: 'intake-dispatch-idle',
        rules: [{ matcher: 'intake:inbox', command: CONSUMER }],
      });
      scene.say('a turn that is absorbed on the first stop');
      const first = scene.stop();
      const spawnsAfterFirst = scene.nodeSpawns();
      const second = scene.stop();
      return {
        scene,
        first,
        second,
        spawnsAfterFirst,
        spawnsAfterSecond: scene.nodeSpawns(),
      };
    });

    then('the first stop starts the intake process', () => {
      expect(scene.first.status).toEqual(0);
      expect(scene.spawnsAfterFirst).toBeGreaterThan(0);
    });

    then('the second stop starts no node process for the intake', () => {
      expect(scene.second.status).toEqual(0);
      expect(scene.spawnsAfterSecond).toEqual(scene.spawnsAfterFirst);
    });
  });
});

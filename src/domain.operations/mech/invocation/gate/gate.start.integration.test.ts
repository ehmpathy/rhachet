import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  type MechGateSaid,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { once } from 'node:events';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

/** a repo where `say.hello` has this one budget, and no one else has any */
const useGateWith = (slug: string, budget: string | null): Gate => {
  const gate = useBeforeAll(() =>
    genSampleMechGate({
      slug,
      files: budget
        ? { own: ['skills:', `  say.hello: { budget: ${budget} }`] }
        : {},
    }),
  );
  afterAll(() => gate.teardown());
  return gate;
};

/** none of it is alive, no node of it is there, and no file of it waits */
const expectGone = (gate: Gate): void => {
  expect(gate.getAllPids()).toEqual([]);
  expect(gate.getAllNodes()).toEqual([]);
  expect(gate.getAllFiles()).toEqual([]);
};

const isAlive = (pid: number): boolean => existsSync(`/proc/${pid}`);

describe('mech.gate start', () => {
  given('[case1] a skill that no budget reaches', () => {
    const gate = useGateWith('gate-none', null);

    when('[t0] it ends by itself', () => {
      then('its exit and its words are its own', async () => {
        const said = await gate.invoke({
          does: 'echo hi; echo hm >&2; exit 7',
        });
        expect(said).toMatchObject({
          exit: 7,
          stdout: 'hi\n',
          verdicts: ['began', 'ended'],
          err: 'hm\n',
          say: '',
          rest: '',
        });
        expectGone(gate);
      });
      then('an exit that reads like ours is still its own', async () => {
        for (const exit of [2, 124, 201])
          expect(await gate.invoke({ does: `exit ${exit}` })).toMatchObject({
            exit,
            verdicts: ['began', 'ended'],
          });
      });
      then('a signal that ended it reads as a shell says it', async () => {
        expect(await gate.invoke({ does: 'kill -TERM $$' })).toMatchObject({
          exit: 143,
          verdicts: ['began', 'ended'],
        });
      });
    });

    when('[t1] it looks around', () => {
      then('it has its own dir, and the env it was called with', async () => {
        const said = await gate.invoke({
          skill: WAX,
          does: 'cd "$RHACHET_MECH_DIR" && pwd; echo "$TIDE"',
          env: { TIDE: 'high' },
        });
        expect(said.stdout).toEqual(
          `${join(
            gate.repo.gitroot,
            '.agent/.cache/repo=surfschool/role=surfer/skill=wax.board',
          )}\nhigh\n`,
        );
      });
      then('it sits in a node under its role and its worktree', async () => {
        const { stdout } = await gate.invoke({
          skill: WAX,
          does: 'cat /proc/self/cgroup',
        });
        expect(stdout.trim()).toMatch(
          /\/rhachet\/[0-9a-f]{8}\/surfschool\.surfer\/skill=wax\.board\/[0-9a-f]{8}-\d+-\d+\/own$/,
        );
      });
      then('it hears each signal as with no gate', async () => {
        const { stdout } = await gate.invoke({
          does: 'grep -E "^Sig(Blk|Ign)" /proc/self/status',
        });
        const plain = readFileSync('/proc/self/status', 'utf8');
        expect(stdout).toContain('SigBlk:\t0000000000000000');
        expect(plain).toContain('SigBlk:\t0000000000000000');
        expect(stdout).toContain('SigIgn:\t0000000000000000');
      });
    });

    when('[t2] it leaves a process in the background', () => {
      then('that one goes on, as it does today', async () => {
        const said = await gate.invoke({
          does: 'sleep 60 > /dev/null 2>&1 & echo $!',
        });
        expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
        const pid = Number(said.stdout);
        expect(isAlive(pid)).toEqual(true);
        process.kill(pid);
      });
    });

    when("[t3] its program isn't there", () => {
      then('it is 127, as a shell has it', async () => {
        const said = await gate.invoke({ does: 'exec moon.phase' });
        expect(said).toMatchObject({ exit: 127, verdicts: ['began', 'ended'] });
        expect(said.err).toContain('moon.phase');
      });
    });
  });

  given('[case2] a skill past a budget of time', () => {
    when('[t0] it hangs, past its wall', () => {
      const gate = useGateWith('gate-wall', '{ time: { wall: PT0.4S } }');
      const said = useBeforeAll(() =>
        gate.invoke({ does: 'trap "" TERM; sleep 60 & sleep 60' }),
      );
      then('it is ended there, by that key', () =>
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled time.wall'],
        }),
      );
      then('within a second of its wall', () => {
        expect(toMilliseconds(said.wall)).toBeGreaterThanOrEqual(400);
        expect(toMilliseconds(said.wall)).toBeLessThan(1400);
      });
      then('none of it is left', () => expect(gate.getAllPids()).toEqual([]));
    });

    when('[t1] it spins, past its cpu', () => {
      const gate = useGateWith('gate-cpu', '{ time: { cpu: PT0.3S } }');
      then('it is ended by that key, two processes or one', async () => {
        for (const does of [
          'while :; do :; done',
          'while :; do :; done & while :; do :; done',
        ])
          expect(await gate.invoke({ does })).toMatchObject({
            exit: 201,
            verdicts: ['began', 'cancelled time.cpu'],
          });
        expect(gate.getAllPids()).toEqual([]);
      });
      then(
        '[i007] one that is over before its gate wakes is judged',
        async () => {
          // its gate sleeps from before the breach till after the end, as on a box with no core to spare
          const said = await gate.invoke({
            does: '(sleep 2.5; kill -CONT $PPID) & kill -STOP $PPID; timeout 1 sh -c "while :; do :; done"; exit 0',
          });
          expect(said).toMatchObject({
            exit: 201,
            verdicts: ['began', 'cancelled time.cpu'],
          });
        },
      );
      then('one that only sleeps is never ended by it', async () => {
        const said = await gate.invoke({ does: 'sleep 0.6' });
        expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
      });
    });
  });

  given('[case3] a skill past a budget of iron', () => {
    when('[t0] it asks for more ram than it may have', () => {
      const gate = useGateWith(
        'gate-ram',
        "{ iron: { ram: { size: 'MiB 48' } } }",
      );
      then('the kernel ends all of it, and the word says why', async () => {
        const said = await gate.invoke({
          does: 'sleep 60 & head -c 200M /dev/zero | tail -c 199M | wc -c',
        });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled iron.ram.size'],
        });
        expect(gate.getAllPids()).toEqual([]);
      });
      then('one within it is let be', async () => {
        const said = await gate.invoke({
          does: 'head -c 9M /dev/zero | wc -c',
        });
        expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
      });
    });

    when('[t1] it would use more cores than its rate', () => {
      const gate = useGateWith(
        'gate-rate',
        "{ iron: { cpu: { rate: 'CORE 0.25' } } }",
      );
      then('it is slowed, and ends well', async () => {
        const said = await gate.invoke({
          does: 'end=$((SECONDS+2)); while [ $SECONDS -lt $end ]; do :; done; cat /sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)/cpu.stat',
        });
        expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
        const figureOf = (name: string): number =>
          Number(new RegExp(`^${name} (\\d+)$`, 'm').exec(said.stdout)?.[1]);
        expect(figureOf('throttled_usec')).toBeGreaterThan(0);
        expect(figureOf('usage_usec') / 1000).toBeLessThan(
          toMilliseconds(said.wall) * 0.45,
        );
      });
    });
  });

  given('[case4] a skill past its depth', () => {
    const gate = useGateWith('gate-depth', "{ proc: { depth: 'TASK 12' } }");
    when('[t0] it forks without end', () => {
      then('it is ended by that key', async () => {
        const said = await gate.invoke({
          does: 'for i in $(seq 40); do sleep 60 & done; wait',
        });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled proc.depth'],
        });
        expect(gate.getAllPids()).toEqual([]);
      });
    });
    when('[t1] it has fewer at once', () => {
      then('it ends by itself', async () => {
        const said = await gate.invoke({
          does: 'for i in 1 2 3 4; do sleep 0.1 & done; wait',
        });
        expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
      });
    });
  });

  given('[case5] a skill with a wide budget', () => {
    const gate = useGateWith('gate-left', '{ time: { wall: PT1M } }');

    when('[t0] it leaves a process behind', () => {
      then('its exit is its own, and that process is ended', async () => {
        const said = await gate.invoke({
          does: 'setsid nohup sleep 60 > /dev/null 2>&1 & echo $!; exit 3',
        });
        expect(said).toMatchObject({ exit: 3, verdicts: ['began', 'ended'] });
        expect(isAlive(Number(said.stdout))).toEqual(false);
        expect(gate.getAllPids()).toEqual([]);
      });
    });

    when('[t1] whoever called it is gone', () => {
      then('it is ended, with all it started', async () => {
        const { gate: shell, said } = gate.start({
          does: 'sleep 60 & sleep 60',
          through: ['bash', '-c', '"$@"; exit', 'bash'],
        });
        await getUntilSo(() => gate.getAllPids().length > 1);
        shell.kill('SIGKILL');
        expect((await said).verdicts).toEqual([
          'began',
          'cancelled interrupted',
        ]);
        expectGone(gate);
      });
    });

    when('[t2] its gate is gone', () => {
      then('the next gate ends all it started', async () => {
        const { gate: child, said } = gate.start({
          does: 'sleep 60 & sleep 60',
        });
        await getUntilSo(() => gate.getAllPids().length > 1);
        child.kill('SIGKILL');
        await once(child, 'exit');

        // what is left has the gate's stdout open, so its last word is there only once the next has ended it
        const next = await gate.invoke({ does: 'exit 0' });
        expect(next).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
        expect((await said).verdicts).toEqual(['began']);

        // its settler is one that no start waits on
        await getUntilSo(() => gate.getAllFiles().length === 0);
        expectGone(gate);
      });
    });

    when('[t3] it says a lot on its stderr', () => {
      then('the last mebibyte of it is there, whole', async () => {
        const said: MechGateSaid = await gate.invoke({
          does: 'head -c 3M /dev/zero | tr "\\0" x >&2; echo end >&2',
        });
        expect(Buffer.byteLength(said.err)).toEqual(1024 * 1024);
        expect(said.err.endsWith('xend\n')).toEqual(true);
        expect(said.verdicts).toEqual(['began', 'ended']);
      });
    });
  });

  given('[case6] a skill that calls a skill', () => {
    const gate = useBeforeAll(() =>
      genSampleMechGate({
        slug: 'gate-nest',
        files: {
          own: [
            'skills:',
            '  say.hello: { budget: { time: { wall: PT0.6S } } }',
          ],
        },
      }),
    );
    afterAll(() => gate.teardown());

    when('[t0] the first is past its wall', () => {
      then('both are gone, and naught of either is left', async () => {
        const nested = `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${WAX}' --trigg call --invoke - --words -- sleep 60`;
        const said = await gate.invoke({ skill: HELLO, does: nested });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled time.wall'],
        });
        await getUntilSo(() => gate.getAllFiles().length === 0);
        expectGone(gate);
      });
    });
    when('[t1] both end by themselves', () => {
      then('the second sits below the first, under its role', async () => {
        const nested = `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${WAX}' --trigg call --invoke - --words -- cat /proc/self/cgroup`;
        const said = await gate.invoke({ skill: HELLO, does: nested });
        expect(said.stdout.trim()).toMatch(
          /\/\.this\.any\/skill=say\.hello\/[0-9a-f]{8}-\d+-\d+\/[0-9a-f]{8}-\d+-\d+\/own$/,
        );
        expectGone(gate);
      });
    });
  });

  given('[case7] flags that fit no trigg', () => {
    const gate = useGateWith('gate-flags', null);
    when('[t0] it is started', () => {
      then('naught began, and it says so', async () => {
        for (const flags of [
          ['--trigg8', '5c1f09aa'],
          ['--colour', 'red'],
        ]) {
          const said = await gate.invoke({ does: 'echo ran', flags });
          expect(said).toMatchObject({
            exit: 1,
            stdout: '',
            verdicts: ['unable flags'],
          });
        }
      });
    });
  });
});

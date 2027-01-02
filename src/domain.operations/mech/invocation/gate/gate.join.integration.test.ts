import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate, HELLO } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

const HOOK = 'hook://brain.onStop';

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

describe('mech.gate join', () => {
  given('[case1] a hook with a wall, and a width of one', () => {
    const gate = useGateWith(
      'join-budget',
      "{ time: { wall: PT0.8S }, proc: { width: 'TASK 1' } }",
    );

    when('[t0] it ends by itself', () => {
      then('its exit is its own, and its gate is told of it', async () => {
        const hook = gate.joinHook({ does: 'cat /proc/self/cgroup; exit 7' });
        expect(await hook.shellOver).toEqual({ exit: 7, signal: null });
        const said = await hook.said;
        expect(said).toMatchObject({
          verdicts: ['began', 'ended'],
          gateExit: 7,
        });

        // it was in its node from its first word on
        expect(said.stdout).toMatch(/\/skill=say\.hello\/[0-9a-f-]+\/own\n$/);
        expect(gate.getAllNodes()).toEqual([]);
        expect(gate.getAllFiles()).toEqual([]);
      });
    });

    when('[t1] it is past its wall', () => {
      then('all of it is ended, a child in its own session too', async () => {
        const hook = gate.joinHook({ does: 'setsid sleep 60 & sleep 60' });
        expect((await hook.said).verdicts).toEqual([
          'began',
          'cancelled time.wall',
        ]);
        expect(await hook.shellOver).toEqual({ exit: null, signal: 'SIGKILL' });
        expect(toMilliseconds((await hook.said).wall)).toBeLessThan(2000);
        expect(gate.getAllPids()).toEqual([]);
      });
    });

    when('[t2] there is no room for it', () => {
      then('it is told no, and naught of it runs', async () => {
        const first = gate.start({ trigg: HOOK, does: 'sleep 60' });
        await getUntilSo(() => gate.getAllFiles().length > 0);
        const hook = gate.joinHook({
          does: 'echo ran',
          flags: ['--within', '0.2'],
        });
        expect(await hook.said).toMatchObject({
          verdicts: ['refused skill-full'],
          stdout: '',
          gateExit: 2,
        });
        expect(await hook.shellOver).toEqual({ exit: 0, signal: null });
        first.gate.kill('SIGTERM');
        await first.said;
      });
    });

    when('[t3] its gate is killed as it is at work', () => {
      then('the words end, and the next gate ends what is left', async () => {
        const hook = gate.joinHook({ does: 'touch "$0.up"; sleep 60' });
        await getUntilSo(() => existsSync(`${hook.go}.up`));
        hook.gate.kill('SIGKILL');
        expect((await hook.said).verdicts).toEqual(['began']);
        expect((await gate.joinHook({ does: 'exit 0' }).said).verdicts).toEqual(
          ['began', 'ended'],
        );
        expect(await hook.shellOver).toEqual({ exit: null, signal: 'SIGKILL' });
      });
    });

    when('[t4] its gate was killed before it could say `began`', () => {
      then(
        "the next gate ends no process of it, since it is the dispatcher's to run",
        async () => {
          await gate.invoke({ does: 'exit 0' });
          const slug = '0a1b2c3d-1-2';
          const node = join(gate.nodes, '.this.any', 'skill=say.hello', slug);
          mkdirSync(join(node, 'own'), { recursive: true });
          const shell = spawn('sleep', ['60'], { stdio: 'ignore' });
          writeFileSync(join(node, 'own', 'cgroup.procs'), `${shell.pid}`);
          writeFileSync(
            join(gate.runtimeOfTree, 'invocations', slug),
            `v\t1\ninvocation\t${slug}\t${HELLO}\t${HOOK}\t-\t-\t-\t-\t1\t${node}\tyes\n`,
          );
          expect((await gate.invoke({ does: 'exit 0' })).verdicts).toEqual([
            'began',
            'ended',
          ]);
          await getUntilSo(() => gate.getAllFiles().length === 0);
          expect(gate.getAllPids()).toEqual([shell.pid]);
          shell.kill('SIGKILL');
        },
      );
    });

    when('[t5] ten come at once', () => {
      then('each has its turn', async () => {
        const all = Array.from({ length: 10 }, () =>
          gate.joinHook({ does: 'echo ran' }),
        );
        for (const hook of all)
          expect(await hook.said).toMatchObject({
            verdicts: ['began', 'ended'],
            stdout: 'ran\n',
          });
      });
    });
  });

  given('[case2] a hook that no budget reaches', () => {
    const gate = useGateWith('join-free', null);

    when('[t0] it is past the time it declared', () => {
      then('its shell alone is ended', async () => {
        const hook = gate.joinHook({
          does: 'sleep 60 > /dev/null & echo $!; wait',
          flags: ['--timeout', '0.3'],
        });
        const said = await hook.said;
        expect(said.verdicts).toEqual(['began', 'timedout']);
        expect(await hook.shellOver).toEqual({ exit: null, signal: 'SIGTERM' });
        expect(gate.getAllPids()).toEqual([Number(said.stdout)]);
        for (const pid of gate.getAllPids()) process.kill(pid);
      });
    });
  });

  given('[case3] a gate that can not begin it', () => {
    const gate = useGateWith('join-unable', null);

    when('[t0] there is no runtime dir', () => {
      then('its shell sleeps still, for the dispatcher to wake', async () => {
        const hook = gate.joinHook({
          does: 'echo ran',
          env: { XDG_RUNTIME_DIR: '/proc/no-such-dir' },
        });
        expect((await hook.said).verdicts).toEqual(['unable no-runtime-dir']);
        writeFileSync(hook.go, 'go\n');
        expect(await hook.shellOver).toEqual({ exit: 0, signal: null });
      });
    });
    when('[t1] that shell is over before its gate looks', () => {
      then('the gate says so, and leaves naught', () => {
        const most = Number(readFileSync('/proc/sys/kernel/pid_max', 'utf8'));
        const said = spawnSync(
          gate.gate,
          [
            ...['join', '--tree', gate.repo.gitroot, '--skill', HELLO],
            ...['--trigg', HOOK, '--invoke', '-', '--words'],
            ...['--pid', String(most + 1), '--go', '/dev/null'],
          ],
          {
            env: {
              ...process.env,
              XDG_RUNTIME_DIR: join(gate.runtimeOfTree, '..', '..'),
            },
          },
        );
        expect(said.stderr.toString('utf8')).toContain('unable no-start');
        expect(gate.getAllNodes()).toEqual([]);
        expect(gate.getAllFiles()).toEqual([]);
      });
    });
    when('[t2] it says `began`, and can not wake that shell then', () => {
      then('it is ended, and whoever comes next has it settled', async () => {
        const shell = spawn('sleep', ['60'], { stdio: 'ignore' });
        const over = new Promise((done) =>
          shell.on('exit', (_, signal) => done(signal)),
        );
        const said = spawnSync(
          gate.gate,
          [
            ...['join', '--tree', gate.repo.gitroot, '--skill', HELLO],
            ...['--trigg', HOOK, '--invoke', '-', '--words'],
            ...['--pid', String(shell.pid), '--go', '/no/such/pipe'],
          ],
          { env: gate.env },
        );
        expect(said.stderr.toString('utf8')).toContain('began');
        expect(await over).toEqual('SIGKILL');
        const files = gate.getAllFiles();
        expect(files).toHaveLength(1);

        await gate.invoke({ does: 'exit 0' });
        await getUntilSo(() => gate.getAllFiles().length === 0);
        expect(gate.getAllNodes()).toEqual([]);
        expect(gate.getAsked()).toContain(`invocation\t${files[0]}`);
      });
    });
  });

  given('[case4] the pipes of an event', () => {
    const gate = useGateWith('join-pipes', null);

    when('[t0] one of them can not be made', () => {
      then('it says so by its exit', () => {
        const made = join(gate.gate, '..', 'a');
        const pipes = (paths: string[]) =>
          spawnSync(gate.gate, ['pipes', ...paths]).status;
        expect(pipes([made, '/no/such/dir/b'])).toEqual(1);
        expect(pipes([])).toEqual(1);
        expect(pipes([join(gate.gate, '..', 'c')])).toEqual(0);
      });
    });
  });
});

import { toMilliseconds } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';

import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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

/** the private dir of a hook that is a plain command, and a process that stands in for its shell */
const genHookDir = (): { dir: string; shell: ChildProcess } => {
  const dir = genTempDir({ slug: 'gate-hook' });
  const shell = spawn('sleep', ['60'], { stdio: 'ignore' });
  const stat = readFileSync(`/proc/${shell.pid}/stat`, 'utf8');
  const ticks = stat.slice(stat.lastIndexOf(') ') + 2).split(' ')[19];
  writeFileSync(join(dir, 'shell'), `${shell.pid} ${ticks}\n`);
  writeFileSync(join(dir, 'timedout'), '');
  return { dir, shell };
};

const wait = (ms: number): Promise<void> =>
  new Promise((done) => setTimeout(done, ms));

describe("mech.gate, a hook's own time", () => {
  given('[case1] a hook that a budget reaches', () => {
    const gate = useGateWith('hook-budget', '{ time: { wall: PT1M } }');

    when('[t0] it is past the time it declared', () => {
      then('all of it is ended, and it is no breach', async () => {
        const { dir, shell } = genHookDir();
        const said = await gate.invoke({
          trigg: HOOK,
          does: 'sleep 60 & sleep 60',
          flags: ['--timeout', '0.3', '--within', '30', '--shell', dir],
        });
        expect(said).toMatchObject({
          exit: 124,
          verdicts: ['began', 'timedout'],
        });
        expect(toMilliseconds(said.wall)).toBeLessThan(1300);
        expect(gate.getAllPids()).toEqual([]);

        // whoever is inside it may ask why its shell went
        expect(readFileSync(join(dir, 'timedout')).length).toEqual(1);
        shell.kill();
      });
    });
    when('[t1] its event has less left than it declared', () => {
      then('the sooner one ends it', async () => {
        const said = await gate.invoke({
          trigg: HOOK,
          does: 'sleep 60',
          flags: ['--timeout', '30', '--within', '0.3'],
        });
        expect(said.verdicts).toEqual(['began', 'timedout']);
        expect(toMilliseconds(said.wall)).toBeLessThan(1300);
      });
    });
  });

  given('[case2] a hook that no budget reaches', () => {
    const gate = useGateWith('hook-free', null);

    when('[t0] it is past the time it declared', () => {
      then('its first process alone is ended', async () => {
        const said = await gate.invoke({
          trigg: HOOK,
          does: 'sleep 60 > /dev/null 2>&1 & echo $!; sleep 60 > /dev/null 2>&1',
          flags: ['--timeout', '0.3'],
        });
        expect(said).toMatchObject({
          exit: 124,
          verdicts: ['began', 'timedout'],
        });
        const left = Number(said.stdout);
        expect(existsSync(`/proc/${left}`)).toEqual(true);
        for (const pid of gate.getAllPids()) process.kill(pid);
      });
      then('one that heeds no SIGTERM is ended 2 s later', async () => {
        const said = await gate.invoke({
          trigg: HOOK,
          does: 'trap "" TERM; while :; do sleep 0.1; done',
          flags: ['--timeout', '0.2'],
        });
        expect(said.verdicts).toEqual(['began', 'timedout']);
        expect(toMilliseconds(said.wall)).toBeGreaterThanOrEqual(2150);
        expect(toMilliseconds(said.wall)).toBeLessThan(3500);
      });
    });
  });

  given('[case3] an rhx inside a hook that is a plain command', () => {
    const gate = useGateWith('hook-under', '{ time: { wall: PT0.8S } }');

    when("[t0] that hook's time runs out", () => {
      then('it is over too, and is no breach', async () => {
        const { dir, shell } = genHookDir();
        const { said } = gate.start({
          trigg: HOOK,
          does: 'sleep 60',
          flags: ['--under', dir],
        });
        await wait(200);
        writeFileSync(join(dir, 'timedout'), '.');
        shell.kill('SIGKILL');
        expect((await said).verdicts).toEqual(['began', 'timedout']);
        expect(toMilliseconds((await said).wall)).toBeLessThan(700);
        expect(existsSync(join(dir, 'stopped'))).toEqual(false);
      });
    });
    when('[t1] that hook ends by itself', () => {
      then('it goes on, under its own budget', async () => {
        const { dir, shell } = genHookDir();
        const { said } = gate.start({
          trigg: HOOK,
          does: 'sleep 0.5; echo done',
          flags: ['--under', dir],
        });
        await wait(150);
        shell.kill('SIGKILL');
        expect(await said).toMatchObject({
          stdout: 'done\n',
          verdicts: ['began', 'ended'],
        });
      });
    });
    when('[t2] it is past its own budget', () => {
      then('the dir says so, whatever that shell makes of it', async () => {
        const { dir, shell } = genHookDir();
        const said = await gate.invoke({
          trigg: HOOK,
          does: 'sleep 60',
          flags: ['--under', dir],
        });
        expect(said.verdicts).toEqual(['began', 'cancelled time.wall']);
        expect(readFileSync(join(dir, 'stopped'), 'utf8')).toEqual(
          'cancelled time.wall\n',
        );
        shell.kill();
      });
    });
    when('[t3] that hook was over before it began', () => {
      then('it is let in, and goes on to its own end', async () => {
        const said = await gate.invoke({
          trigg: HOOK,
          does: 'echo done',
          flags: ['--under', '/no/such/dir'],
        });
        expect(said).toMatchObject({
          stdout: 'done\n',
          verdicts: ['began', 'ended'],
        });
      });
    });
  });
});

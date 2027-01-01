import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { toMilliseconds } from 'iso-time';
import type { IPty } from 'node-pty';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  type MechGateAsk,
} from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import { getPtyModuleOrNull } from '@src/domain.operations/clone/pty/getPtyModuleOrNull';

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

// five seconds of one case are the gate's own wait
jest.setTimeout(30_000);

/** each terminal is shut, whatever came of its case */
const terminals: IPty[] = [];
afterAll(() => {
  for (const pty of terminals) pty.kill();
});

const CTRL_C = '\u0003';
const CTRL_Z = '\u001a';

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

/** `rhx`, as it is to its gate: it waits in one call, and a ctrl-c ends it at once, with no last word */
const RHX = `
const [program, ...words] = process.argv.slice(2);
const { spawnSync } = require('node:child_process');
const ran = spawnSync(program, words, { stdio: ['inherit', 'inherit', 'pipe'] });
console.log('rhx reads ' + ran.status);
process.exit(ran.status ?? 1);
`;

interface Terminal {
  pty: IPty;

  /** all that it showed so far */
  shown: { text: string };
}

/** a person at a real terminal, whose shell runs one call, till that call is at work */
const typeCall = async (gate: Gate, ask: MechGateAsk): Promise<Terminal> => {
  const ptyModule = getPtyModuleOrNull();
  if (!ptyModule)
    throw new ConstraintError('node-pty is required for this test', {
      hint: 'run: pnpm install',
    });
  const dir = genTempDir({ slug: 'gate-terminal' });
  const rhx = join(dir, 'rhx.js');
  writeFileSync(rhx, RHX);
  const { program, words, env } = gate.asCommandOf(ask);
  const quoted = [process.execPath, rhx, program, ...words].flatMap((word) => [
    `'${word.replace(/'/g, `'\\''`)}'`,
  ]);

  // a file, not a function: a shell puts a function aside in a way of its own
  const call = join(dir, 'call.sh');
  writeFileSync(call, `exec ${quoted.join(' ')}\n`);
  const profile = join(dir, 'profile');
  writeFileSync(profile, `PS1='ready> '\nalias rhx='bash ${call}'\n`);
  const pty = ptyModule.spawn(
    'bash',
    ['--noprofile', '--rcfile', profile, '-i'],
    { cwd: gate.repo.gitroot, env: env as Record<string, string> },
  );
  terminals.push(pty);
  const shown = { text: '' };
  pty.onData((part) => {
    shown.text += part;
  });
  await getUntilSo(() => shown.text.includes('ready>'));
  pty.write('rhx\r');
  await getUntilSo(() => shown.text.includes('at work'));
  return { pty, shown };
};

const wait = (ms: number): Promise<void> =>
  new Promise((done) => setTimeout(done, ms));

/** the record of a gate that wrote one alone, once it is there */
const getOneRecordOnce = async (gate: Gate): Promise<MechInvocationRecord> => {
  await getUntilSo(() => gate.getAllRecords().length > 0);
  const [record] = gate.getAllRecords();
  if (!record)
    throw new MalfunctionError('no record', { slug: gate.repo.gitroot });
  return record;
};

describe('mech.gate, at a terminal', () => {
  given('[case1] a skill that a budget reaches', () => {
    when('[t0] ctrl-c is pressed', () => {
      const gate = useGateWith('signals-plain', '{ time: { wall: PT1M } }');

      then('all of it is gone, and no one is struck', async () => {
        const { pty } = await typeCall(gate, {
          does: 'sleep 60 & echo at work; sleep 60',
        });
        pty.write(CTRL_C);
        const record = await getOneRecordOnce(gate);
        expect(record).toMatchObject({
          outcome: { how: 'cancelled', cause: 'interrupted' },
          strike: null,
        });
        expect(gate.getAllPids()).toEqual([]);
        expect(gate.getAsked()).toEqual([]);
      });
    });
    when('[t1] it cleans up by a trap of its own', () => {
      const gate = useGateWith('signals-trap', '{ time: { wall: PT1M } }');

      then('it has the time for that', async () => {
        const { pty, shown } = await typeCall(gate, {
          does: 'trap "sleep 0.5; echo swept; exit 3" INT; sleep 60 & echo at work; sleep 60',
        });
        pty.write(CTRL_C);
        await getUntilSo(() => shown.text.includes('swept'));
        const record = await getOneRecordOnce(gate);
        expect(record.outcome).toMatchObject({ cause: 'interrupted' });
        expect(gate.getAllPids()).toEqual([]);
      });
    });
    when('[t2] it ignores that key', () => {
      const gate = useGateWith(
        'signals-ignores',
        "{ time: { wall: PT1M }, proc: { width: 'TASK 1' } }",
      );

      then('its place is free at once, and it is ended 5 s later', async () => {
        const { pty } = await typeCall(gate, {
          does: 'trap "" INT; echo at work; sleep 60; sleep 60',
        });
        const pressed = Date.now();
        pty.write(CTRL_C);

        // the same call again, right away
        await getUntilSo(
          async () =>
            (
              await gate.getRoomAsync({
                skill: HELLO,
                trigg: 'call',
                role: '.this/any',
              })
            ).skill === '1',
        );
        const again = await gate.invoke({ does: 'exit 0' });
        expect(again.verdicts).toEqual(['began', 'ended']);
        expect(Date.now() - pressed).toBeLessThan(3000);

        await wait(3500);
        await getUntilSo(() => gate.getAllRecords().length === 2);
        expect(Date.now() - pressed).toBeGreaterThanOrEqual(4900);
        const record = gate.getAllRecords()[1];
        expect(record?.outcome).toMatchObject({ cause: 'interrupted' });
        expect(gate.getAllPids()).toEqual([]);

        // the gate slept through those 5 s, though its invoker was gone
        expect(
          toMilliseconds(record?.overhead?.time.cpu ?? 'PT1M'),
        ).toBeLessThan(200);
      });
    });
    when('[t3] it is put aside by ctrl-z, past its wall', () => {
      const gate = useGateWith('signals-aside', '{ time: { wall: PT2S } }');

      then('that time is not its own, and it runs to its end', async () => {
        const { pty, shown } = await typeCall(gate, {
          does: 'echo at work; for n in 1 2 3 4 5; do sleep 0.2; done; echo to its end',
        });
        pty.write(CTRL_Z);
        await getUntilSo(() => shown.text.includes('Stopped'));

        // the prompt is back, and it is alive still
        await wait(2500);
        expect(gate.getAllPids().length).toBeGreaterThan(0);
        expect(gate.getAllRecords()).toEqual([]);

        pty.write('fg\r');
        await getUntilSo(() => shown.text.includes('rhx reads 0'));
        expect(shown.text).toContain('to its end');
        const record = await getOneRecordOnce(gate);
        expect(record.outcome).toMatchObject({ how: 'ended', exit: 0 });
      });
    });
    when('[t4] its terminal is closed', () => {
      const gate = useGateWith('signals-closed', '{ time: { wall: PT1M } }');

      then('all of it is gone, and no one is struck', async () => {
        const { pty } = await typeCall(gate, {
          does: 'setsid sleep 60 & echo at work; sleep 60',
        });
        pty.kill('SIGHUP');
        const record = await getOneRecordOnce(gate);
        expect(record).toMatchObject({
          outcome: { how: 'cancelled', cause: 'interrupted' },
          strike: null,
        });
        expect(gate.getAllPids()).toEqual([]);
      });
    });
  });

  given('[case2] a skill that no budget reaches', () => {
    when('[t0] ctrl-c is pressed', () => {
      const gate = useGateWith('signals-free', null);

      then('its background child goes on, as today', async () => {
        const { pty } = await typeCall(gate, {
          does: 'sleep 60 > /dev/null 2>&1 & echo at work; sleep 60',
        });
        pty.write(CTRL_C);
        const record = await getOneRecordOnce(gate);
        expect(record.outcome).toMatchObject({
          how: 'cancelled',
          cause: 'interrupted',
        });
        expect(record.report?.cleanup.left).toEqual(['sleep 60']);
        expect(gate.getAllPids().length).toEqual(1);
      });
    });
    when('[t1] its terminal is closed', () => {
      const gate = useGateWith('signals-free-closed', null);

      then('it ends, and what it detached goes on, as today', async () => {
        const { pty } = await typeCall(gate, {
          // at work once that one is detached: till then, its terminal's end is its own too
          does: 'setsid sleep 61 > /dev/null 2>&1 & until read -r name < /proc/$!/comm && [ "$name" = sleep ]; do :; done; echo at work; sleep 60',
        });
        pty.kill('SIGHUP');
        const record = await getOneRecordOnce(gate);
        expect(record).toMatchObject({
          outcome: { how: 'cancelled', cause: 'interrupted' },
          strike: null,
        });
        expect(record.report?.cleanup.left).toEqual(['sleep 61']);
        expect(gate.getAllPids().length).toEqual(1);
      });
    });
  });

  given('[case3] a signal that no key sent', () => {
    const gate = useGateWith('signals-sent', '{ time: { wall: PT1M } }');

    when('[t0] its invoker ignores that one, as nohup does', () => {
      then('the gate ignores it too, and so does the skill', async () => {
        const at = join(genTempDir({ slug: 'gate-nohup' }), 'at');
        const { gate: invoker, said } = gate.start({
          does: `touch ${at}; sleep 0.8; echo to its end`,
          through: ['bash', '-c', 'trap "" HUP; "$0" "$@"; exit $?'],
        });
        await getUntilSo(() => existsSync(at));
        for (const pid of gate.getAllPids()) process.kill(pid, 'SIGHUP');
        gate.signalGateOf(invoker, 'SIGHUP');
        expect(await said).toMatchObject({
          exit: 0,
          verdicts: ['began', 'ended'],
          stdout: 'to its end\n',
        });
      });
    });
    when('[t1] it comes to the gate alone', () => {
      then('the skill has it too, and the time to end by it', async () => {
        const at = join(genTempDir({ slug: 'gate-term' }), 'at');
        const { gate: child, said } = gate.start({
          does: `trap 'echo swept; exit 0' TERM; touch ${at}; while :; do sleep 0.05; done`,
        });
        await getUntilSo(() => existsSync(at));
        child.kill('SIGTERM');
        expect(await said).toMatchObject({
          exit: 143,
          verdicts: ['began', 'cancelled interrupted'],
          stdout: 'swept\n',
        });
      });
    });
  });
});

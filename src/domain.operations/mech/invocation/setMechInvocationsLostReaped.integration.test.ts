import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { spawn } from 'node:child_process';
import { genMechTreeDir } from './genMechTreeDir';
import { setMechInvocationsLostReaped } from './setMechInvocationsLostReaped';

jest.setTimeout(60_000);

describe('setMechInvocationsLostReaped', () => {
  const gate = useBeforeAll(async () => {
    const made = await genSampleMechGate({ slug: 'lost-reaped', files: {} });
    made.setPeerReal();
    return made;
  });
  const envWas = { ...process.env };
  afterAll(() => {
    process.env = envWas;
    gate.teardown();
  });
  const reap = async () => {
    process.env.XDG_RUNTIME_DIR = gate.env.XDG_RUNTIME_DIR;
    process.env.HOME = gate.home;
    const tree = genMechTreeDir({ gitroot: gate.repo.gitroot });
    if (!tree) throw new Error('no runtime dir');
    return setMechInvocationsLostReaped(
      {},
      { tree },
      { gate: { path: gate.gate, lack: null } },
    );
  };

  given('[case1] none that was lost', () => {
    when('[t0] one is at work, and a sweep comes by', () => {
      then('it is let be', async () => {
        const live = gate.start({ does: 'sleep 0.5; exit 3' });
        await getUntilSo(() => gate.getAllPids().length > 0);
        expect(await reap()).toEqual({ kind: 'reaped' });
        expect(await live.said).toMatchObject({
          exit: 3,
          verdicts: ['began', 'ended'],
        });
        expect(gate.getAllRecords()).toHaveLength(1);
      });
    });
  });

  given('[case2] a gate that `kill -9` ended', () => {
    when('[t0] two sweeps come by at once', () => {
      then('what it left is over, and on record once', async () => {
        const { gate: child, said } = gate.start({ does: 'sleep 60' });
        await getUntilSo(() => gate.getAllPids().length > 0);
        child.kill('SIGKILL');
        await said;
        expect(gate.getAllFiles()).toHaveLength(1);
        spawn(gate.gate, ['reap', gate.repo.gitroot], {
          env: gate.env,
          stdio: 'ignore',
        });
        await reap();
        await getUntilSo(() => gate.getAllFiles().length === 0);
        expect(gate.getAllPids()).toEqual([]);
        expect(gate.getAllNodes()).toEqual([]);
        expect(
          gate
            .getAllRecords()
            .slice(1)
            .flatMap((record) => [[record.outcome.how, record.strike]]),
        ).toEqual([['lost', null]]);
      });
    });
  });

  given('[case3] a box with no gate', () => {
    when('[t0] a sweep comes by', () => {
      then('it says that it was unable', async () => {
        const tree = genMechTreeDir({ gitroot: gate.repo.gitroot });
        if (!tree) throw new Error('no runtime dir');
        expect(
          await setMechInvocationsLostReaped(
            {},
            { tree },
            { gate: { path: null, lack: 'absent' } },
          ),
        ).toEqual({ kind: 'unable' });
      });
    });
  });
});

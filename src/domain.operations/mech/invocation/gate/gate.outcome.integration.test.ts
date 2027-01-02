import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate, HELLO } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';

jest.setTimeout(60_000);

const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';

/** each kind of trigg, with what its gate is asked by */
const TRIGGS: { trigg: string; flags: string[] }[] = [
  { trigg: 'call', flags: [] },
  { trigg: 'cron://PT1H', flags: ['--trigg8', '5c1f09aa'] },
  { trigg: 'sock://github.events', flags: ['--trigg8', '5c1f09aa'] },
  { trigg: 'hook://brain.onTool', flags: [] },
];

describe('mech.gate, an exit that reads like one of ours', () => {
  const gate = useBeforeAll(() =>
    genSampleMechGate({
      slug: 'gate-outcome',
      files: {
        own: [
          'skills:',
          '  say.hello: { budget: { time: { wall: PT0.3S } } }',
          "  use.testdb: { budget: { proc: { width: 'TASK 1' } } }",
        ],
      },
    }),
  );
  afterAll(() => gate.teardown());

  /** what the last one of a skill came to, by its record */
  const outcomeOf = (skill: string): MechInvocationRecord['outcome'] | null =>
    [...gate.getAllRecordsOwed(), ...gate.getAllRecords()]
      .filter((record) => record.invoked.skill === skill)
      .sort((a, b) => a.observedAt.localeCompare(b.observedAt))
      .at(-1)?.outcome ?? null;

  TRIGGS.forEach(({ trigg, flags }, index) =>
    given(`[case${index + 1}] a skill on ${trigg}`, () => {
      when('[t0] it exits 2, or 201, or 124 by itself', () => {
        then('each is its own end, and no strike', async () => {
          for (const exit of [2, 201, 124]) {
            const said = await gate.invoke({
              trigg,
              flags,
              does: `exit ${exit}`,
            });
            expect(said).toMatchObject({ exit, verdicts: ['began', 'ended'] });
            expect(outcomeOf(HELLO)).toMatchObject({ how: 'ended', exit });
          }
          expect(gate.getAllRecordsOwed()).toEqual([]);
        });
      });
      when('[t1] it is past its budget', () => {
        then('its exit is 201 too, and the word tells them apart', async () => {
          gate.setPeer('exit 1');
          const said = await gate.invoke({ trigg, flags, does: 'sleep 30' });
          expect(said).toMatchObject({
            exit: 201,
            verdicts: ['began', 'cancelled time.wall'],
          });
          expect(outcomeOf(HELLO)).toMatchObject({
            how: 'cancelled',
            cause: 'time.wall',
          });
          gate.setPeer('');
          await gate.invoke({ does: 'exit 0' });
        });
      });
      when('[t2] it is refused', () => {
        then('its exit is 2 too, and naught began', async () => {
          const first = gate.start({
            skill: TESTDB,
            trigg,
            flags,
            does: 'echo up; sleep 30',
          });
          await getUntilSo(() => gate.getAllPids().length > 0);
          const said = await gate.invoke({
            skill: TESTDB,
            trigg,
            // a hook would wait for a place, as long as its event lets it
            flags: trigg.startsWith('hook')
              ? [...flags, '--within', '0.5']
              : flags,
            does: 'echo it ran',
          });
          expect(said).toMatchObject({
            exit: 2,
            stdout: '',
            verdicts: ['refused skill-full'],
          });
          for (const pid of gate.getAllPids()) process.kill(pid, 'SIGKILL');
          await first.said;
        });
      });
    }),
  );
});

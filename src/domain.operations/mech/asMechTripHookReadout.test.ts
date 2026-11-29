import { given, then } from 'test-fns';

import type { MechRecordLine } from './asMechRecordLines';
import { asMechTripHookReadout } from './asMechTripHookReadout';
import type { MechTrip } from './asMechTripsOfLedger';

const INVOCATION = 'roles cost --all --when hook.onStop';
const LINE_BENCHED: MechRecordLine = {
  key: 'ehmpathy.mechanic.guard',
  author: 'repo=ehmpathy/role=mechanic',
  command: 'bash guard.sh',
  lineName: 'guard',
  safety: false,
  cpu: 40,
  wall: 100,
  breach: null,
};
const LINE_SAFETY: MechRecordLine = {
  ...LINE_BENCHED,
  key: 'ehmpathy.mechanic.check-permissions',
  lineName: 'check-permissions',
  safety: true,
  cpu: null,
};

/**
 * .what = a trip of `line`, with `count` strikes of `runs`
 * .note = the strikes carry no entry the readout reads, so none is built
 */
const genTrip = (input: {
  line: MechRecordLine;
  count: number;
  runs: number;
}): MechTrip => ({
  line: input.line,
  strikes: Array.from({ length: input.count }, () => ({
    entry: {} as MechTrip['strikes'][number]['entry'],
    why: 'cpu' as const,
  })),
  windowRuns: input.runs,
});

describe('asMechTripHookReadout', () => {
  given('[case1] one hook benched', () => {
    const lines = asMechTripHookReadout({
      invocation: INVOCATION,
      trips: [genTrip({ line: LINE_BENCHED, count: 3, runs: 40 })],
    });

    then('it names the hook, its receipt, and the lift by trial', () => {
      expect(lines).toEqual([
        '🪝 roles cost --all --when hook.onStop',
        '   ├─ ✋ ConstraintError: 1 hook over its line in a share of its runs',
        '   │  └─ ehmpathy.mechanic.guard (quarantined)',
        '   │     ├─ 3 of 40 runs in the last 1h over cpu 40 · wall 100',
        '   │     └─ cure the cost, then lift with rhx roles mech quarantine del --mech ehmpathy.mechanic.guard --trial 3 --mode apply',
        '   │',
        '   └─ a benched hook skips each run until it is lifted; see them all with rhx roles mech quarantine get',
        '',
      ]);
    });
  });

  given('[case2] a benched hook and a safety hook', () => {
    const lines = asMechTripHookReadout({
      invocation: INVOCATION,
      trips: [
        genTrip({ line: LINE_BENCHED, count: 4, runs: 50 }),
        genTrip({ line: LINE_SAFETY, count: 3, runs: 20 }),
      ],
    });

    then('the safety hook is named as kept live', () => {
      expect(lines).toMatchSnapshot();
      expect(lines).toContain(
        '   │  └─ ehmpathy.mechanic.check-permissions (✋ over its line, a safety hook kept live)',
      );
      expect(lines).toContain(
        '   │  │  └─ cure the cost, then lift with rhx roles mech quarantine del --mech ehmpathy.mechanic.guard --trial 4 --mode apply',
      );
    });
  });
});

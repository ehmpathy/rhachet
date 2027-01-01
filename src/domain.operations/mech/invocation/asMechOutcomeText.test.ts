import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleMechAlives } from '@src/.test/assets/genSampleMechAlives';
import { genSampleMechReport } from '@src/.test/assets/genSampleMechReport';
import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';

import { asMechInTheWayNodes } from './asMechInTheWayNodes';
import { asMechOutcomeText } from './asMechOutcomeText';

const getText = (
  outcome: MechInvocationOutcome,
  skill = 'skill://repo=surfschool/role=surfer/skill=wax.board',
): string | null =>
  asMechOutcomeText({
    skill,

    // the hook time is a hook's, so one that ran past it was a hook
    trigg: outcome.how === 'timedout' ? 'hook://brain.onTool' : 'call',
    call: 'rhx wax.board --grain fine',
    outcome,
    report: genSampleMechReport(),
    home: { kind: 'package', from: 'surfschool/roles' },
    inTheWay: asMechInTheWayNodes({
      alive: genSampleMechAlives({ count: 5 }),
      now: asIsoTimeStamp('2026-12-29T17:12:00.000Z'),
    }),
  });

describe('asMechOutcomeText', () => {
  given('[case1] an end that owes no word', () => {
    when('[t0] it ended by itself, whatever its exit', () => {
      then('naught is said', () => {
        for (const exit of [0, 2])
          expect(
            getText({ watch: 'watched', how: 'ended', exit, loss: null }),
          ).toEqual(null);
      });
    });
  });

  given('[case2] an end that was no fault of its own', () => {
    const outcomes: MechInvocationOutcome[] = [
      { watch: 'watched', how: 'lost' },
      { watch: 'watched', how: 'timedout' },
      { watch: 'watched', how: 'cancelled', cause: 'interrupted' },
      { watch: 'watched', how: 'cancelled', cause: 'box-kill' },
      {
        watch: 'watched',
        how: 'cancelled',
        cause: 'role-spent',
        spentBy: 'self',
      },
      {
        watch: 'watched',
        how: 'cancelled',
        cause: 'repo-spent',
        spentBy: 'peers',
      },
      { watch: 'watched', how: 'refused', cause: 'skill-full' },
      { watch: 'watched', how: 'refused', cause: 'role-full' },
      { watch: 'watched', how: 'refused', cause: 'repo-full' },
      { watch: 'watched', how: 'refused', cause: 'keeper-in-fence' },
      { watch: 'watched', how: 'refused', cause: 'unknown' },
      { watch: 'watched', how: 'cancelled', cause: 'time.wall' },

      // the quarantine was lifted between the gate's look and this text
      { watch: 'watched', how: 'refused', cause: 'quarantined' },
    ];
    outcomes.forEach((outcome, index) =>
      when(
        `[t${index}] it is ${Object.values(outcome).slice(1).join(' ')}`,
        () => {
          then('it says so, and that it strikes no one', () => {
            expect(
              asClockTimesMasked(getText(outcome) ?? ''),
            ).toMatchSnapshot();
          });

          then('a hook that a hash names has its command beside it', () => {
            const line = 'its call = rhx wax.board --grain fine';
            expect(
              getText(outcome, 'shell://repo=.this/role=any/call=0a1b2c3d'),
            ).toContain(line);
            expect(getText(outcome)).not.toContain(line);
          });
        },
      ),
    );
  });
});

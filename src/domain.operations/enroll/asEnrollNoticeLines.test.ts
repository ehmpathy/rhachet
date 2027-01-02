import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asBrainCliConfigFaultLines } from './asBrainCliConfigFaultLines';
import { asCloneStuckInSkillLines } from './asCloneStuckInSkillLines';
import { asUnitsFaultLines } from './asUnitsFaultLines';
import { asUnitsLackLines } from './asUnitsLackLines';

/**
 * .what = the lines of four notices an enroll says on stderr, each as a reader sees it
 * .why = one suite for the four, since each is a few lines of the one family, and each is snapped whole
 */
describe('the notices of an enroll', () => {
  given('[case1] a role whose hooks could not be read', () => {
    when('[t0] its lines are made', () => {
      const lines = asBrainCliConfigFaultLines({
        faults: [
          {
            source: 'surfschool/surfer',
            error: new ConstraintError('the hook has no command', {
              role: 'surfschool/surfer',
              hint: 'give it one',
            }),
          },
        ],
      });

      then('it is named, with its cause, its fields, and the fix', () => {
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });

    when('[t1] no role has a fault', () => {
      then('there is naught to say', () => {
        expect(asBrainCliConfigFaultLines({ faults: [] })).toEqual([]);
      });
    });
  });

  given(
    '[case2] a clone that could not leave the skill that enrolled it',
    () => {
      when('[t0] the cause is an error', () => {
        then('it says when the clone ends, and why', () => {
          expect(
            asCloneStuckInSkillLines({
              cause: new Error('no cgroup to move to'),
            }).join('\n'),
          ).toMatchSnapshot();
        });
      });

      when('[t1] the cause is a word', () => {
        then('it says the word as it is', () => {
          const text = asCloneStuckInSkillLines({
            cause: 'no cgroup to move to',
          }).join('\n');
          expect(text).toContain('reason = no cgroup to move to');
          expect(text).toMatchSnapshot();
        });
      });
    },
  );

  given('[case3] crons and socks that were not put in step', () => {
    when('[t0] they were not installed at the enroll', () => {
      then('it says so, with the fix', () => {
        expect(
          asUnitsLackLines({
            by: 'enroll',
            lack: 'the user manager does not answer',
          }).join('\n'),
        ).toMatchSnapshot();
      });
    });

    when('[t1] they were not all taken away at the exit', () => {
      then('it says so, with the fix', () => {
        expect(
          asUnitsLackLines({
            by: 'exit',
            lack: 'one unit would not stop',
          }).join('\n'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case4] a fault that met the crons and socks on their way in', () => {
    when('[t0] the fault is a helpful error', () => {
      then('it is told whole, with its fields, and the fix', () => {
        expect(
          asUnitsFaultLines({
            error: new MalfunctionError('systemd answered with no unit', {
              unit: 'rhachet.clone.timer',
            }),
          }).join('\n'),
        ).toMatchSnapshot();
      });
    });

    when('[t1] the fault is a word', () => {
      then('it is told with its class tag, and the fix', () => {
        const lines = asUnitsFaultLines({ error: 'the bus is gone' });
        expect(lines[0]).toEqual(
          "💥 MalfunctionError: the crons and socks of this clone's roles could not be put in step",
        );
        expect(lines[lines.length - 1]).toContain('solve = rhx init');
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });
});

import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asRoleLinkFaultLines } from './asRoleLinkFaultLines';

describe('asRoleLinkFaultLines', () => {
  given('[case1] a role that would not link', () => {
    when('[t0] its lines are asked', () => {
      const lines = asRoleLinkFaultLines({
        faults: [
          {
            ref: { repo: 'surfschool', role: 'surfer' },
            step: 'link',
            error: new ConstraintError('its package has no such role', {
              hint: 'name a role that the package has',
            }),
          },
        ],
      });

      then('the first line says it has the links it had', () => {
        expect(lines[0]).toEqual(
          '✗ surfschool/surfer would not link, so it has the links it had',
        );
      });

      then('the error and its hint are in a tree beneath', () => {
        expect(lines.slice(1).join('\n')).toContain(
          'ConstraintError: its package has no such role',
        );
        expect(lines.slice(1).join('\n')).toContain(
          'hint = name a role that the package has',
        );
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given(
    '[case2] a role that is linked, and one of its init commands failed',
    () => {
      when('[t0] its lines are asked', () => {
        const lines = asRoleLinkFaultLines({
          faults: [
            {
              ref: { repo: 'surfschool', role: 'surfer' },
              step: 'inits',
              error: new MalfunctionError('the init wax.sh exited 3', {
                code: 3,
              }),
            },
          ],
        });

        then('the first line says it is linked, and an init failed', () => {
          expect(lines[0]).toEqual(
            '✗ surfschool/surfer is linked, and one of its init commands failed',
          );
        });

        then('the error is in a tree beneath, as one line', () => {
          expect(lines.slice(1).join('\n')).toContain(
            'MalfunctionError: the init wax.sh exited 3',
          );
          expect(lines).toHaveLength(2);
          expect(lines.join('\n')).toMatchSnapshot();
        });
      });
    },
  );

  given('[case3] no fault', () => {
    when('[t0] its lines are asked', () => {
      then('there are none', () => {
        expect(asRoleLinkFaultLines({ faults: [] })).toEqual([]);
      });
    });
  });
});

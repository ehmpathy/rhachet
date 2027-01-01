import { ConstraintError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asRoleBootsSkippedLines } from './asRoleBootsSkippedLines';

const SKIPPED = {
  ref: { repo: 'surfschool', role: 'surfer' },
  error: new ConstraintError('role not linked', { hint: 'run rhx init' }),
};

describe('asRoleBootsSkippedLines', () => {
  given(
    '[case1] one role that two boots lack, and a third boot that is whole',
    () => {
      when('[t0] the lines are made', () => {
        const lines = asRoleBootsSkippedLines({
          renders: [
            {
              scope: { kind: 'repo', actorExid: 'repo=ambient' },
              skipped: [SKIPPED],
            },
            {
              scope: { kind: 'actor', actorExid: 'slug=diver' },
              skipped: [SKIPPED],
            },
            { scope: { kind: 'actor', actorExid: 'slug=sailor' }, skipped: [] },
          ],
        });

        then('it is told once, with why, the fix, and each boot', () => {
          expect(lines).toEqual([
            '✗ surfschool/surfer is left out of boot.md',
            '   ├─ ✋ ConstraintError: role not linked',
            '   ├─ hint = run rhx init',
            '   └─ the brain boots without it, in',
            '      ├─ brain://repo=ambient',
            '      └─ brain://slug=diver',
          ]);
          expect(lines.join('\n')).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] a fault that names a list', () => {
    when('[t0] the lines are made', () => {
      then('the list is one leaf per item, never compact json', () => {
        const lines = asRoleBootsSkippedLines({
          renders: [
            {
              scope: { kind: 'repo', actorExid: 'repo=ambient' },
              skipped: [
                {
                  ref: SKIPPED.ref,
                  error: new ConstraintError('no such subject', {
                    hint: 'focus one of them',
                    declared: ['paddle', 'wax'],
                  }),
                },
              ],
            },
          ],
        });
        expect(lines.join('\n')).toMatchSnapshot();
        expect(lines).toEqual([
          '✗ surfschool/surfer is left out of boot.md',
          '   ├─ ✋ ConstraintError: no such subject',
          '   ├─ declared',
          '   │  ├─ paddle',
          '   │  └─ wax',
          '   ├─ hint = focus one of them',
          '   └─ the brain boots without it, in',
          '      └─ brain://repo=ambient',
        ]);
      });
    });
  });

  given('[case3] no boot that lacks a role', () => {
    when('[t0] the lines are made', () => {
      then('there are none', () => {
        expect(asRoleBootsSkippedLines({ renders: [] })).toEqual([]);
      });
    });
  });
});

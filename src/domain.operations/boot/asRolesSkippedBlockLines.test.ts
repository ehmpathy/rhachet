import { ConstraintError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asRolesSkippedBlockLines } from './asRolesSkippedBlockLines';

describe('asRolesSkippedBlockLines', () => {
  given('[case1] no role was left out', () => {
    when('[t0] the block is made', () => {
      then('there is naught to say', () => {
        expect(asRolesSkippedBlockLines({ skipped: [] })).toEqual([]);
      });
    });
  });

  given('[case2] two roles were left out, for two causes', () => {
    when('[t0] the block is made', () => {
      const lines = asRolesSkippedBlockLines({
        skipped: [
          {
            ref: { repo: 'surfschool', role: 'surfer' },
            error: new ConstraintError('role "surfer" not found', {
              hint: 'run rhx init',
            }),
          },
          {
            ref: { repo: 'surfschool', role: 'diver' },
            error: new ConstraintError(
              "role 'diver' declares no subject 'gone'",
            ),
          },
        ],
      });

      then('the lead names no cause, for each role has its own below', () => {
        expect(lines[1]).toEqual(
          'you are enrolled in each role below, and its boot could not be rendered, so this boot lacks it. mend it, then run rhx init',
        );
        expect(lines[1]).not.toContain('briefs');
      });

      then(
        'it is a block of its own, tagged, one line per role, and closed blank',
        () => {
          expect(lines).toEqual([
            '<roles.skipped>',
            'you are enrolled in each role below, and its boot could not be rendered, so this boot lacks it. mend it, then run rhx init',
            '- surfschool/surfer, since ✋ ConstraintError: role "surfer" not found',
            "- surfschool/diver, since ✋ ConstraintError: role 'diver' declares no subject 'gone'",
            '</roles.skipped>',
            '',
          ]);
          expect(lines.join('\n')).toMatchSnapshot();
        },
      );
    });
  });
});

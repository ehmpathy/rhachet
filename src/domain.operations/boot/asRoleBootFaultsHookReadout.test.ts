import { ConstraintError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asRoleBootFaultsHookReadout } from './asRoleBootFaultsHookReadout';

describe('asRoleBootFaultsHookReadout', () => {
  given('[case1] two roles that no boot has', () => {
    when('[t0] a stop is told', () => {
      const lines = asRoleBootFaultsHookReadout({
        invocation: 'roles cost --all --when hook.onStop',
        faults: [
          {
            ref: { repo: '.this', role: 'surfer' },
            error: new ConstraintError('its brief quotes the boundary', {
              hint: 'name it another way',
            }),
          },
          {
            ref: { repo: '.this', role: 'shaper' },
            error: new Error('no such brief'),
          },
        ],
      });

      then('each is named with why, its fix, and the init that ends it', () => {
        const text = lines.join('\n');
        expect(text).toContain('2 roles of this repo left out of each boot');
        expect(text).toContain('.this/surfer');
        expect(text).toContain('hint = name it another way');
        expect(text).toContain('.this/shaper');
        expect(text).toContain('then run rhx init');
        expect(text).toMatchSnapshot();
      });
    });
  });
});

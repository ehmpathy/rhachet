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
        expect(text.split('ConstraintError')).toHaveLength(2); // its class is told once
        expect(text).toMatchSnapshot();
      });
    });
  });

  given('[case3] the same two roles, found in the other order', () => {
    when('[t0] a stop is told', () => {
      const asLines = (roles: string[]) =>
        asRoleBootFaultsHookReadout({
          invocation: 'roles cost --all --when hook.onStop',
          faults: roles.flatMap((role) => [
            {
              ref: { repo: '.this', role },
              error: new Error('no such brief'),
            },
          ]),
        });

      then('it reads the same, by role', () => {
        expect(asLines(['surfer', 'shaper'])).toEqual(
          asLines(['shaper', 'surfer']),
        );
        expect(asLines(['surfer', 'shaper']).join('\n')).toMatch(
          /\.this\/shaper[\s\S]*\.this\/surfer/,
        );
      });
    });
  });

  given('[case2] one role that no boot has', () => {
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
        ],
      });

      then('the head counts one, and the cure is the same', () => {
        const text = lines.join('\n');
        expect(text).toContain('1 role of this repo left out of each boot');
        expect(text).toMatchSnapshot();
      });
    });
  });
});

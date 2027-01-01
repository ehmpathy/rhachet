import { given, then, when } from 'test-fns';

import { asHooksForbiddenLines } from './asHooksForbiddenLines';

const SURFER = { repo: 'surfschool', role: 'surfer' };

describe('asHooksForbiddenLines', () => {
  given('[case1] a ban on tool calls, and one on stops', () => {
    when('[t0] the lines are made', () => {
      const lines = asHooksForbiddenLines({
        bans: [
          {
            source: 'hook://brain.onTool',
            reason: 'no guards here',
            hooks: [
              { role: SURFER, command: 'rhx tide.guard' },
              { role: SURFER, command: 'rhx wax.board' },
            ],
          },
          {
            source: 'hook://brain.onStop',
            reason: 'no stops here',
            hooks: [{ role: SURFER, command: 'echo done' }],
          },
        ],
      });

      then('each guard is named, and the rest are a count', () => {
        expect(lines).toEqual([
          '🪝 hooks forbidden by .agent/budget.mech.yml',
          '   ├─ hook://brain.onTool · 2 hooks left out, since no guards here',
          '   │  ├─ surfschool/surfer · rhx tide.guard',
          '   │  └─ surfschool/surfer · rhx wax.board',
          '   └─ hook://brain.onStop · 1 hook left out, since no stops here',
        ]);
      });

      then('the block matches snapshot', () => {
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case2] no ban that leaves a hook out', () => {
    when('[t0] the lines are made', () => {
      then('there are none', () => {
        expect(asHooksForbiddenLines({ bans: [] })).toEqual([]);
      });
    });
  });
});

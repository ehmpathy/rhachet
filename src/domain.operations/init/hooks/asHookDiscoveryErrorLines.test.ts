import { given, then, when } from 'test-fns';

import { asHookDiscoveryErrorLines } from './asHookDiscoveryErrorLines';

describe('asHookDiscoveryErrorLines', () => {
  given('[case1] one load fault whose message spans lines', () => {
    when('[t0] the tree is rendered', () => {
      const lines = asHookDiscoveryErrorLines({
        errors: [
          {
            repoSlug: 'broken-import',
            roleSlug: 'broken',
            phase: 'load',
            error: new Error(
              "Cannot find module 'absent'\nRequire stack:\n- /repo/node_modules/x/index.js",
            ),
          },
        ],
      });
      then(
        'the phase is a leaf, and the fault nests under the branch whole',
        () => {
          expect(lines).toEqual([
            '💥 MalfunctionError: 1 hook discovery error',
            '   └─ broken-import/broken',
            '      ├─ phase = load',
            "      └─ Error: Cannot find module 'absent'",
            '         Require stack:',
            '         - /repo/node_modules/x/index.js',
          ]);
        },
      );
      then('it matches the snapshot', () => {
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case2] two faults', () => {
    when('[t0] the tree is rendered', () => {
      const lines = asHookDiscoveryErrorLines({
        errors: [
          {
            repoSlug: 'test',
            roleSlug: 'alpha',
            phase: 'use',
            error: new Error('boom'),
          },
          {
            repoSlug: 'test',
            roleSlug: 'beta',
            phase: 'load',
            error: new Error('bust'),
          },
        ],
      });
      then(
        'the tally counts both, and the first branch keeps the trunk',
        () => {
          expect(lines).toEqual([
            '💥 MalfunctionError: 2 hook discovery errors',
            '   ├─ test/alpha',
            '   │  ├─ phase = use',
            '   │  └─ Error: boom',
            '   └─ test/beta',
            '      ├─ phase = load',
            '      └─ Error: bust',
          ]);
        },
      );
      then('it matches the snapshot', () => {
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });
});

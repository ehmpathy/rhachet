import { given, then, when } from 'test-fns';

import { asHookDiscoveryErrorLines } from './asHookDiscoveryErrorLines';

describe('asHookDiscoveryErrorLines', () => {
  given('[case1] a load fault whose message spans lines', () => {
    when('[t0] the branch is rendered', () => {
      const text = asHookDiscoveryErrorLines({
        repoSlug: 'broken-import',
        roleSlug: 'broken',
        phase: 'load',
        error: new Error(
          "Cannot find module 'absent'\nRequire stack:\n- /repo/node_modules/x/index.js",
        ),
      });
      then('each continuation line nests under the branch', () => {
        expect(text.split('\n')).toEqual([
          "   └─ broken-import/broken [load]: Error: Cannot find module 'absent'",
          '      Require stack:',
          '      - /repo/node_modules/x/index.js',
        ]);
      });
      then('it matches the snapshot', () => {
        expect(text).toMatchSnapshot();
      });
    });
  });

  given('[case2] a fault whose message is one line', () => {
    when('[t0] the branch is rendered', () => {
      const text = asHookDiscoveryErrorLines({
        repoSlug: 'test',
        roleSlug: 'tester',
        phase: 'use',
        error: new Error('boom'),
      });
      then('it is one line', () => {
        expect(text).toEqual('   └─ test/tester [use]: Error: boom');
      });
    });
  });
});

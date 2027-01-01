import { given, then, when } from 'test-fns';

import { dirname, join } from 'node:path';
import { getAllBinPathsOf } from './getAllBinPathsOf';

/** runs a check with `process.versions.bun` set to a value, and puts it back after */
const withBun = <T>(input: { bun: string | undefined }, run: () => T): T => {
  const before = Object.getOwnPropertyDescriptor(process.versions, 'bun');
  Object.defineProperty(process.versions, 'bun', {
    value: input.bun,
    configurable: true,
    enumerable: true,
  });
  try {
    return run();
  } finally {
    if (before) Object.defineProperty(process.versions, 'bun', before);
    else Reflect.deleteProperty(process.versions, 'bun');
  }
};

describe('getAllBinPathsOf', () => {
  given('[case1] a program that is not a compiled one', () => {
    when('[t0] a bin name is asked of', () => {
      then('it is the bin dir of the package, by the source', () => {
        const got = withBun({ bun: undefined }, () =>
          getAllBinPathsOf({ name: 'mech.gate' }),
        );
        expect(got).toEqual([join(__dirname, '../../../bin', 'mech.gate')]);
      });
    });
  });

  given('[case2] a compiled program', () => {
    when('[t0] a bin name is asked of', () => {
      then('it is the name beside the program, and no other', () => {
        const got = withBun({ bun: '1.3.5' }, () =>
          getAllBinPathsOf({ name: 'mech.gate' }),
        );
        expect(got).toEqual([join(dirname(process.execPath), 'mech.gate')]);
      });
    });
  });
});

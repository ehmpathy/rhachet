import { genTempDir, given, then, when } from 'test-fns';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllMechSliceKeysUnkept } from './getAllMechSliceKeysUnkept';

const LIMITS = {
  'iron.ram.size': 'MiB 64',
  'iron.cpu.rate': 'CORE 0.5',
  'proc.depth': 'TASK 40',
} as const;

/** what the kernel says once each of those is kept */
const KEPT = {
  'memory.max': '67108864',
  'memory.swap.max': '0',
  'cpu.max': '50000 100000',
  'pids.max': '41',
};
const FREE = {
  'memory.max': 'max',
  'cpu.max': 'max 100000',
  'pids.max': 'max',
};

const TEST_CASES = [
  {
    description: 'each limit is kept',
    given: { limits: LIMITS, files: KEPT },
    expect: { unkept: [] },
  },
  {
    description: 'the kernel has none of them',
    given: { limits: LIMITS, files: FREE },
    expect: { unkept: ['iron.ram.size', 'iron.cpu.rate', 'proc.depth'] },
  },
  {
    description: 'the ram is limited, and may go to swap past it',
    given: { limits: LIMITS, files: { ...KEPT, 'memory.swap.max': 'max' } },
    expect: { unkept: ['iron.ram.size'] },
  },
  {
    description: 'no limit is asked for, and none binds',
    given: { limits: {}, files: FREE },
    expect: { unkept: [] },
  },
  {
    description: 'a limit was lifted, and binds yet',
    given: { limits: {}, files: { ...FREE, 'cpu.max': '50000 100000' } },
    expect: { unkept: ['iron.cpu.rate'] },
  },
];

describe('getAllMechSliceKeysUnkept', () => {
  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      const node = genTempDir({ slug: 'mech-slice-keys-unkept' });
      for (const [name, text] of Object.entries(thisCase.given.files))
        writeFileSync(join(node, name), `${text}\n`);
      when('[t0] the keys that the kernel does not keep are asked for', () => {
        then('it names each that it does not keep', () => {
          expect(
            getAllMechSliceKeysUnkept({ node, limits: thisCase.given.limits }),
          ).toEqual(thisCase.expect.unkept);
        });
      });
    }),
  );
});

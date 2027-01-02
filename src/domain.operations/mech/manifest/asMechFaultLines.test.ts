import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';

import { asMechFaultLines } from './asMechFaultLines';

const FAULT: MechManifestFault = {
  answer: 'skipped',
  file: '.agent/repo=surfschool/role=surfer/mech.yml',
  line: 1,
  place: 'budgit',
  what: '`budgit` is no key of this file',
  binds: 'what it last had, till it is fixed',
  owner: 'here',
};

const TEST_CASES: {
  description: string;
  fault: MechManifestFault;
  expected: string[];
}[] = [
  {
    description: 'one of this repo: where, what, and what binds',
    fault: FAULT,
    expected: [
      'budgit',
      '`budgit` is no key of this file',
      'meanwhile, what it last had, till it is fixed',
    ],
  },
  {
    description: 'one of a package: whose it is to mend, too',
    fault: { ...FAULT, owner: 'package' },
    expected: [
      'budgit',
      '`budgit` is no key of this file',
      'meanwhile, what it last had, till it is fixed',
      'its package has to mend that, and an upgrade of it has the fix',
    ],
  },
  {
    description: 'a file that won’t parse: it has no place',
    fault: { ...FAULT, place: '' },
    expected: [
      '`budgit` is no key of this file',
      'meanwhile, what it last had, till it is fixed',
    ],
  },
  {
    description: 'one that no one asked the last version of: no word on it',
    fault: { ...FAULT, binds: null },
    expected: ['budgit', '`budgit` is no key of this file'],
  },
];

describe('asMechFaultLines', () => {
  for (const { description, fault, expected } of TEST_CASES)
    test(description, () => {
      expect(asMechFaultLines({ fault })).toEqual(expected);
    });
});

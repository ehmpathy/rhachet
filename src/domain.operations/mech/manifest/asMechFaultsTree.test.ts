import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';

import { asMechFaultsTree } from './asMechFaultsTree';

const FAULT: MechManifestFault = {
  answer: 'ignored',
  file: '.agent/budget.mech.yml',
  line: 3,
  place: 'skills.tide.log.budget.time.wall',
  what: "'soon' is no duration. write one such as PT5M",
  binds: 'the limit of its role',
  owner: 'here',
};

const TEST_CASES = [
  { description: 'no fault has no branch', given: [] },
  { description: 'one fault, by its line', given: [FAULT] },
  {
    description: 'two faults, and the second has no line',
    given: [
      FAULT,
      { ...FAULT, answer: 'unread' as const, line: null, place: '' },
    ],
  },
];

describe('asMechFaultsTree', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      const lines = asMechFaultsTree({ faults: thisCase.given });
      expect(lines.length > 0).toEqual(thisCase.given.length > 0);
      expect(lines.join('\n')).toMatchSnapshot();
    });
});

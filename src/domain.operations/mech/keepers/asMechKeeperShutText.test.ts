import type { MechQuarantineMarker } from '@src/access/daos/daoMechQuarantineOrder';

import { asMechKeeperShutText } from './asMechKeeperShutText';

const SKILL = 'skill://repo=.this/role=any/skill=tide.feed';

const TEST_CASES: {
  description: string;
  marker: MechQuarantineMarker | null;
}[] = [
  { description: 'shut by a `keepers del`, or by an init', marker: null },
  {
    description: 'shut by a quarantine whose text can’t be read',
    marker: {
      path: '/beach/x.json',
      place: { kind: 'tree', tree: '/beach' },
      reach: null,
      order: null,
    },
  },
];

describe('asMechKeeperShutText', () => {
  TEST_CASES.forEach(({ description, marker }) =>
    it(description, () =>
      expect(
        asMechKeeperShutText({ skill: SKILL, trigg: 'call', marker }),
      ).toMatchSnapshot(),
    ),
  );
});

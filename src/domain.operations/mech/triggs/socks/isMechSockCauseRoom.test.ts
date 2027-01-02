import type { MechSockTriggCause } from '@src/domain.objects/mech/MechSockEventRecord';

import { isMechSockCauseRoom } from './isMechSockCauseRoom';

const TEST_CASES: { cause: MechSockTriggCause | null; expect: boolean }[] = [
  { cause: 'skill-full', expect: true },
  { cause: 'role-full', expect: true },
  { cause: 'repo-full', expect: true },
  { cause: 'exit 1', expect: false },
  { cause: 'quarantined', expect: false },
  { cause: 'unseen', expect: false },
  { cause: null, expect: false },
];

describe('isMechSockCauseRoom', () => {
  TEST_CASES.forEach((thisCase) =>
    test(`${thisCase.cause ?? 'none'} is ${thisCase.expect ? '' : 'not '}a lack of room`, () => {
      expect(isMechSockCauseRoom({ cause: thisCase.cause })).toEqual(
        thisCase.expect,
      );
    }),
  );
});

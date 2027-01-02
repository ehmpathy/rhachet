import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';
import type { MechSockEventAtTrigg } from '@src/domain.objects/mech/MechSockEventRecord';

import { isMechSockEventOwed } from './isMechSockEventOwed';

const asEvent = (statuses: MechSockEventAtTrigg['status'][]) =>
  genSampleMechSockEvent({
    exid: 'gh:1',
    trigg8: 'aaaaaaaa',
    status: 'kept',
    of: {
      triggs: Object.fromEntries(
        statuses.flatMap((status, n) => [
          [`aaaaaaa${n}`, { status, tries: 0, cause: null, invocation: null }],
        ]),
      ),
    },
  });

const TEST_CASES = [
  { description: 'one kept is owed', event: asEvent(['kept']), expect: true },
  {
    description: 'one kept among the served is owed',
    event: asEvent(['served', 'kept']),
    expect: true,
  },
  {
    description: 'each served or failed is not owed',
    event: asEvent(['served', 'failed']),
    expect: false,
  },
];

describe('isMechSockEventOwed', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(isMechSockEventOwed({ event: thisCase.event })).toEqual(
        thisCase.expect,
      );
    }),
  );
});

import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import { asMechKindsOfFlag, type MechKindsAsked } from './asMechKindsOfFlag';

const CASES: {
  description: string;
  flag: string | null;
  leftOut: MechKindsAsked['leftOut'];
  expect: MechKindsAsked;
}[] = [
  {
    description: 'no flag: what was left out stays so',
    flag: null,
    leftOut: ['cron'],
    expect: { named: null, leftOut: ['cron'], hooks: 'kept' },
  },
  {
    description: '-crons: every other kind is still to be done',
    flag: '-crons',
    leftOut: [],
    expect: { named: null, leftOut: ['cron'], hooks: 'kept' },
  },
  {
    description: '-socks after -crons: both are out',
    flag: '-socks',
    leftOut: ['cron'],
    expect: { named: null, leftOut: ['cron', 'sock'], hooks: 'kept' },
  },
  {
    description: 'crons: they are back, and the socks stay out',
    flag: 'crons',
    leftOut: ['cron', 'sock'],
    expect: { named: ['cron'], leftOut: ['sock'], hooks: 'kept' },
  },
  {
    description: 'crons,-socks: one back, one out, and both are touched',
    flag: 'crons,-socks',
    leftOut: ['cron'],
    expect: { named: ['cron', 'sock'], leftOut: ['sock'], hooks: 'kept' },
  },
  {
    description: 'all by name',
    flag: 'hooks,crons,socks',
    leftOut: ['cron'],
    expect: { named: ['cron', 'sock'], leftOut: [], hooks: 'kept' },
  },
  {
    description: 'hooks: no cron and no sock is touched',
    flag: 'hooks',
    leftOut: ['cron'],
    expect: { named: [], leftOut: ['cron'], hooks: 'kept' },
  },
  {
    description: '-hooks: they stay, and that is said',
    flag: '-hooks',
    leftOut: [],
    expect: { named: null, leftOut: [], hooks: 'kept-though-asked-out' },
  },
];

describe('asMechKindsOfFlag', () => {
  for (const thisCase of CASES)
    test(thisCase.description, () => {
      expect(asMechKindsOfFlag(thisCase)).toEqual(thisCase.expect);
    });
  for (const flag of ['cronz', '', '-hook,crons'])
    test(`refused: '${flag}'`, async () => {
      const error = await getError(async () =>
        asMechKindsOfFlag({ flag, leftOut: [] }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toMatchSnapshot();
    });
});

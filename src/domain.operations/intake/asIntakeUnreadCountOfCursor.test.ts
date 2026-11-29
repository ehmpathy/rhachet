import { then } from 'test-fns';

import { asIntakeUnreadCountOfCursor } from './asIntakeUnreadCountOfCursor';

describe('asIntakeUnreadCountOfCursor', () => {
  const ENTRIES = [{ id: '01' }, { id: '02' }, { id: '03' }];
  const CASES: Array<{
    description: string;
    entries: Array<{ id: string }>;
    through: string | null;
    expect: number;
  }> = [
    {
      description: 'a cursor with no through leaves every entry unread',
      entries: ENTRIES,
      through: null,
      expect: 3,
    },
    {
      description: 'a cursor mid-stream leaves the entries after it',
      entries: ENTRIES,
      through: '01',
      expect: 2,
    },
    {
      description: 'a cursor at the last entry leaves none',
      entries: ENTRIES,
      through: '03',
      expect: 0,
    },
    {
      description: 'no entries leave none',
      entries: [],
      through: null,
      expect: 0,
    },
  ];
  CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asIntakeUnreadCountOfCursor({
          entries: thisCase.entries,
          through: thisCase.through,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});

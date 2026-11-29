import { then } from 'test-fns';

import { asIntakeAckCountOfSpan } from './asIntakeAckCountOfSpan';

describe('asIntakeAckCountOfSpan', () => {
  const ENTRIES = [{ id: '01' }, { id: '02' }, { id: '03' }, { id: '04' }];
  const CASES: Array<{
    description: string;
    from: string | null;
    through: string;
    expect: number;
  }> = [
    {
      description: 'a first ack counts every entry up to through',
      from: null,
      through: '03',
      expect: 3,
    },
    {
      description: 'a later ack counts the entries after from, through through',
      from: '01',
      through: '03',
      expect: 2,
    },
    {
      description: 'an ack of the next entry counts one',
      from: '02',
      through: '03',
      expect: 1,
    },
    {
      description: 'an ack at from counts none',
      from: '03',
      through: '03',
      expect: 0,
    },
  ];
  CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asIntakeAckCountOfSpan({
          entries: ENTRIES,
          from: thisCase.from,
          through: thisCase.through,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});

import { then } from 'test-fns';

import { asOrderOfIntakeIds } from './asOrderOfIntakeIds';

describe('asOrderOfIntakeIds', () => {
  const CASES: Array<{
    description: string;
    a: string;
    b: string;
    expect: number;
  }> = [
    {
      description: 'an earlier id sorts before',
      a: '01A',
      b: '01B',
      expect: -1,
    },
    { description: 'a later id sorts after', a: '01B', b: '01A', expect: 1 },
    { description: 'the same id is the same', a: '01A', b: '01A', expect: 0 },
    {
      description: 'upper case sorts before lower case, in plain ascii order',
      a: 'Z',
      b: 'a',
      expect: -1,
    },
  ];
  CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asOrderOfIntakeIds({ id: thisCase.a }, { id: thisCase.b }),
      ).toEqual(thisCase.expect);
    }),
  );

  then('a list sorted by it is in id order', () => {
    const sorted = [{ id: '03' }, { id: '01' }, { id: '02' }].sort(
      asOrderOfIntakeIds,
    );
    expect(sorted.map((one) => one.id)).toEqual(['01', '02', '03']);
  });
});

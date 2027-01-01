import { schemaOfIsoTimeStamp } from './schemaOfIsoTimeStamp';

const TEST_CASES = [
  { description: 'a moment', given: '2026-03-01T06:00:00.000Z', expect: true },
  { description: 'a day alone', given: '2026-03-01', expect: false },
  { description: 'a word', given: 'dawn', expect: false },
  { description: 'a number', given: 1772344800000, expect: false },
  { description: 'null', given: null, expect: false },
];

describe('schemaOfIsoTimeStamp', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      const read = schemaOfIsoTimeStamp.safeParse(thisCase.given);
      expect(read.success).toEqual(thisCase.expect);
    });
});

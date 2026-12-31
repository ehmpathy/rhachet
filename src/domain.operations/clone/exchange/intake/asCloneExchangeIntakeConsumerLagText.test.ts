import { asCloneExchangeIntakeConsumerLagText } from './asCloneExchangeIntakeConsumerLagText';

const TEST_CASES = [
  {
    description: 'a consumer that has no cursor yet owes every record',
    given: { cursor: { through: null }, behind: 4 },
    expect: { text: 'none yet · 4 to hand off at the next stop' },
  },
  {
    description: 'a consumer with a cursor and records past it is behind',
    given: { cursor: { through: 'a' }, behind: 2 },
    expect: { text: '2 behind' },
  },
  {
    description: 'a consumer with a cursor and no record past it is caught up',
    given: { cursor: { through: 'a' }, behind: 0 },
    expect: { text: 'caught up' },
  },
];

describe('asCloneExchangeIntakeConsumerLagText', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        asCloneExchangeIntakeConsumerLagText({ consumer: thisCase.given }),
      ).toEqual(thisCase.expect.text);
    }),
  );
});

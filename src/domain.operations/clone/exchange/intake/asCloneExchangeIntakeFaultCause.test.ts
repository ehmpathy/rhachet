import { asCloneExchangeIntakeFaultCause } from './asCloneExchangeIntakeFaultCause';

const TEST_CASES = [
  {
    description: 'an error carries its message',
    given: { error: new Error('boom') as unknown },
    expect: { cause: 'boom' },
  },
  {
    description: 'a structural fault from another realm carries its message',
    given: { error: { message: 'EISDIR' } as unknown },
    expect: { cause: 'EISDIR' },
  },
  {
    description: 'an object with no message is no fault',
    given: { error: { code: 1 } as unknown },
    expect: { cause: null },
  },
  {
    description: 'an object whose message is no string is no fault',
    given: { error: { message: 7 } as unknown },
    expect: { cause: null },
  },
  {
    description: 'a primitive throw is no fault',
    given: { error: 'oops' as unknown },
    expect: { cause: null },
  },
  {
    description: 'a null throw is no fault',
    given: { error: null as unknown },
    expect: { cause: null },
  },
];

describe('asCloneExchangeIntakeFaultCause', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asCloneExchangeIntakeFaultCause(thisCase.given)).toEqual(
        thisCase.expect.cause,
      );
    }),
  );
});

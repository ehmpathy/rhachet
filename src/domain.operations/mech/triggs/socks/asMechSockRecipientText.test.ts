import { asMechSockRecipientText } from './asMechSockRecipientText';

const TEST_CASES = [
  {
    description: 'no clone is for the tree',
    given: { clone: null },
    expect: 'for the tree',
  },
  {
    description: 'a clone with no slug is read by its short serial',
    given: {
      clone: { serial: '5c1f09aa-0000-4000-8000-000000000000', slug: null },
    },
    expect: 'for @:5c1f09aa',
  },
  {
    description: 'a named clone is read by its slug',
    given: {
      clone: {
        serial: '5c1f09aa-0000-4000-8000-000000000000',
        slug: 'driver',
      },
    },
    expect: 'for @:driver',
  },
];

describe('asMechSockRecipientText', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechSockRecipientText(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});

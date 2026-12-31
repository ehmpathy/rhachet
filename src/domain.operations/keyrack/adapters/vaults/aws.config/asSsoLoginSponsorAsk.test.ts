import { asSsoLoginSponsorAsk } from './asSsoLoginSponsorAsk';

const TEST_CASES = [
  {
    description: 'device-code: asks to pass the link and the code on',
    given: { flow: 'device-code' as const },
    expect: {
      tree: 'pass the link and the code to your sponsor, who approves on any device; keyrack does not notify them',
      hint: 'pass the link and the code to your sponsor',
    },
  },
  {
    description:
      'browser: asks to approve in the tab on this box, never on another device',
    given: { flow: 'browser' as const },
    expect: {
      tree: 'ask your sponsor to approve in the browser tab that opened on this box; the link works only on this box, and keyrack does not notify them',
      hint: 'ask your sponsor to approve in the browser tab that opened on this box',
    },
  },
];

describe('asSsoLoginSponsorAsk', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asSsoLoginSponsorAsk(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});

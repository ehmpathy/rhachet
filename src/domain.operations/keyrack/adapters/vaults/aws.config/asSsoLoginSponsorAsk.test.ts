import { asSsoLoginSponsorAsk } from './asSsoLoginSponsorAsk';

const TEST_CASES = [
  {
    description: 'device-code: asks to send the link and the code on',
    given: { flow: 'device-code' as const },
    expect: {
      ask: 'send the link and the code to your sponsor',
      isCodeNamed: true,
    },
  },
  {
    description:
      'browser: asks to approve in the tab on this box, and names no code',
    given: { flow: 'browser' as const },
    expect: {
      ask: 'ask your sponsor to approve, in the tab open on this box',
      isCodeNamed: false,
    },
  },
];

describe('asSsoLoginSponsorAsk', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const ask = asSsoLoginSponsorAsk(thisCase.given);
      expect(ask).toEqual(thisCase.expect.ask);
      expect(ask).toContain('sponsor');
      expect(ask.includes('code')).toEqual(thisCase.expect.isCodeNamed);
    }),
  );
});

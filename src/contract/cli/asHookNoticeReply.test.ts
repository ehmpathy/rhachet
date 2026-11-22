import { asHookNoticeReply } from './asHookNoticeReply';

const TEST_CASES = [
  {
    description: 'one notice rides the reply as its lines',
    given: { notices: [['🌙 boot drift', '   └─ reboot to take it']] },
    expect: { systemMessage: '🌙 boot drift\n   └─ reboot to take it' },
  },
  {
    description: 'two notices share one reply, a blank line between them',
    given: {
      notices: [
        ['🌙 boot drift', '   └─ reboot to take it'],
        ['🟡 1 role content defect', '   └─ upgrade via rhx upgrade'],
      ],
    },
    expect: {
      systemMessage:
        '🌙 boot drift\n   └─ reboot to take it\n\n🟡 1 role content defect\n   └─ upgrade via rhx upgrade',
    },
  },
];

describe('asHookNoticeReply', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      const reply = asHookNoticeReply(thisCase.given);
      expect(JSON.parse(reply)).toEqual(thisCase.expect);
      expect(reply.split('\n')).toHaveLength(1);
    }),
  );
});

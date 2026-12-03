import { given, then, when } from 'test-fns';

import { asClaudePlanFromProfileReply } from './asClaudePlanFromProfileReply';

const TEST_CASES = [
  {
    description: 'reads the org type as the plan',
    given: { json: { organization: { organization_type: 'claude_max' } } },
    expect: { plan: 'claude_max' },
  },
  {
    description: 'null when the reply names no org',
    given: { json: { account: { uuid: 'u' } } },
    expect: { plan: null },
  },
  {
    description: 'null when the org type is empty',
    given: { json: { organization: { organization_type: '' } } },
    expect: { plan: null },
  },
  {
    description: 'null for a null body',
    given: { json: null },
    expect: { plan: null },
  },
];

describe('asClaudePlanFromProfileReply', () => {
  given('[case1] profile replies of each shape', () => {
    TEST_CASES.map((thisCase) =>
      when(`[t0] ${thisCase.description}`, () => {
        then('the plan matches', () => {
          expect(asClaudePlanFromProfileReply(thisCase.given)).toEqual(
            thisCase.expect.plan,
          );
        });
      }),
    );
  });
});

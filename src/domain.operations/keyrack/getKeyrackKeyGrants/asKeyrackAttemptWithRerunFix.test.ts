import type { KeyrackGrantAttempt } from '@src/domain.objects/keyrack/KeyrackGrantAttempt';

import { asKeyrackAttemptWithRerunFix } from './asKeyrackAttemptWithRerunFix';

const RERUN =
  'rhx keyrack get --key AWS_PROFILE --env test --unlock --output value';

const locked: KeyrackGrantAttempt = {
  status: 'locked',
  slug: 'testorg.test.AWS_PROFILE',
  message: "credential 'testorg.test.AWS_PROFILE' is locked. unlock it first.",
  fix: 'rhx keyrack unlock --env test --key AWS_PROFILE',
};

const absent: KeyrackGrantAttempt = {
  status: 'absent',
  slug: 'testorg.test.AWS_PROFILE',
  message: 'absent',
  fix: 'rhx keyrack set --key AWS_PROFILE --env test',
};

const TEST_CASES = [
  {
    description: 'a locked key with a caller rerun takes the rerun as its fix',
    given: { attempt: locked, rerun: RERUN },
    expect: { ...locked, fix: RERUN },
  },
  {
    description: 'a locked key with no caller rerun keeps its unlock fix',
    given: { attempt: locked, rerun: null },
    expect: locked,
  },
  {
    description:
      'an absent key keeps its set fix, since a re-run of the get would not fill it',
    given: { attempt: absent, rerun: RERUN },
    expect: absent,
  },
];

describe('asKeyrackAttemptWithRerunFix', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asKeyrackAttemptWithRerunFix(thisCase.given)).toEqual(
        thisCase.expect,
      );
    }),
  );
});

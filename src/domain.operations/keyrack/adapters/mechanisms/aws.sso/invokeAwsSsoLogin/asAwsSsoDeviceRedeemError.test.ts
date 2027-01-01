import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceRedeemError } from './asAwsSsoDeviceRedeemError';

const RECORD = {
  region: 'us-east-1',
  startUrl: 'https://example.awsapps.com/start',
};

const TEST_CASES = [
  {
    outcome: 'unreachable',
    expect: {
      kind: MalfunctionError,
      message: 'aws sso could not be reached to redeem the device code',
    },
  },
  {
    outcome: 'untrusted',
    expect: {
      kind: ConstraintError,
      message:
        'aws sso could not be trusted to redeem the device code, over tls',
    },
  },
  {
    outcome: 'scope-refused',
    expect: {
      kind: ConstraintError,
      message: 'aws sso refused the scopes of the device login',
    },
  },
  {
    outcome: 'request-refused',
    expect: {
      kind: MalfunctionError,
      message: 'aws sso refused the redeem as malformed',
    },
  },
] as const;

describe('asAwsSsoDeviceRedeemError', () => {
  TEST_CASES.forEach((thisCase) =>
    given(`[case] a redeem that ended as ${thisCase.outcome}`, () => {
      when('[t0] the error is cast', () => {
        const cause = new Error('the sdk said no');
        const error = asAwsSsoDeviceRedeemError({
          outcome: thisCase.outcome,
          profileName: 'testorg.test',
          record: RECORD,
          error: cause,
        });

        then('it is the class that names who must fix it', () => {
          expect(error).toBeInstanceOf(thisCase.expect.kind);
        });

        then('it says what failed', () => {
          expect(error?.message).toContain(thisCase.expect.message);
        });

        then('it names the profile, and no secret of the record', () => {
          expect(error?.message).toContain('testorg.test');
          expect(error?.message).not.toContain('clientSecret');
          expect(error?.message).not.toContain('deviceCode');
        });
      });
    }),
  );

  given('[case] a redeem whose outcome is no fault', () => {
    when('[t0] the error is cast', () => {
      then('it is null', () => {
        expect(
          asAwsSsoDeviceRedeemError({
            outcome: 'unapproved',
            profileName: 'testorg.test',
            record: RECORD,
            error: null,
          }),
        ).toBeNull();
      });
    });
  });
});

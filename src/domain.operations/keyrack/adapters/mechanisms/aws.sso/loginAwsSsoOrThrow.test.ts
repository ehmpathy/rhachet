import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { genSampleAwsSsoLoginResult } from '@src/.test/assets/genSampleAwsSsoLoginResult';

import { invokeAwsSsoLogin } from './invokeAwsSsoLogin';
import { loginAwsSsoOrThrow } from './loginAwsSsoOrThrow';

// mock the one sso login op, so each case names the status it returns
jest.mock('./invokeAwsSsoLogin', () => ({
  invokeAwsSsoLogin: jest.fn(),
}));

const loginMock = invokeAwsSsoLogin as jest.MockedFunction<
  typeof invokeAwsSsoLogin
>;

const input = {
  profileName: 'acme.prod',
  configFile: null,
  indent: '   │  ',
};

/**
 * .what = the guided wizard's failure policy over the one login op
 * .why = the wizard proves a human present by its own stdin prompts, so it always waits;
 *        every end but approval must surface as the shared error that names its fix
 */
describe('loginAwsSsoOrThrow', () => {
  beforeEach(() => jest.clearAllMocks());

  given('[case1] the login is approved', () => {
    beforeEach(() =>
      loginMock.mockResolvedValue(
        genSampleAwsSsoLoginResult({ status: 'approved' }),
      ),
    );

    when('[t0] the wizard logs in', () => {
      then('it returns, and asked the op to always wait', async () => {
        await loginAwsSsoOrThrow(input);
        expect(loginMock).toHaveBeenCalledWith(
          { profileName: 'acme.prod', configFile: null },
          { wait: 'always', indent: '   │  ' },
        );
      });
    });
  });

  given('[case2] the login times out', () => {
    const stderrBefore = console.error;
    beforeEach(() => {
      console.error = () => undefined;
      loginMock.mockResolvedValue(
        genSampleAwsSsoLoginResult({ status: 'timedout' }),
      );
    });
    afterEach(() => {
      console.error = stderrBefore;
    });

    when('[t0] the wizard logs in', () => {
      then(
        'it throws the timeout error, which names the guided set',
        async () => {
          const error = await getError(loginAwsSsoOrThrow(input));
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('aws sso login timed out');
          expect(error.message).toContain(
            'run: rhx keyrack set --vault aws.config',
          );
        },
      );
    });
  });

  given('[case3] the login fails', () => {
    beforeEach(() =>
      loginMock.mockResolvedValue(
        genSampleAwsSsoLoginResult({
          status: 'failed',
          exitCode: 255,
          output: 'Error when retrieving token from sso',
        }),
      ),
    );

    when('[t0] the wizard logs in', () => {
      then('it throws the login failure, with the exit code', async () => {
        const error = await getError(loginAwsSsoOrThrow(input));
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('aws sso login failed');
        expect(error.message).toContain('255');
      });
    });
  });
});

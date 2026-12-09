import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { initiateAwsSsoAuth, listAwsSsoStartUrls } from './setupAwsSsoProfile';
import { setupAwsSsoWithGuide } from './setupAwsSsoWithGuide';

// mock the profile ops, so a refusal that fires late would show as a call
jest.mock('./setupAwsSsoProfile', () => ({
  doesAwsProfileExist: jest.fn(),
  getAwsSsoProfileConfig: jest.fn(),
  initiateAwsSsoAuth: jest.fn(),
  listAwsSsoAccounts: jest.fn(),
  listAwsSsoRoles: jest.fn(),
  listAwsSsoStartUrls: jest.fn(),
  setupAwsSsoProfile: jest.fn(),
}));

jest.mock('./loginAwsSsoOrThrow', () => ({
  loginAwsSsoOrThrow: jest.fn(),
}));

const listAwsSsoStartUrlsMock = listAwsSsoStartUrls as jest.MockedFunction<
  typeof listAwsSsoStartUrls
>;
const initiateAwsSsoAuthMock = initiateAwsSsoAuth as jest.MockedFunction<
  typeof initiateAwsSsoAuth
>;

/**
 * .what = the guided aws.config wizard refuses where no human can answer it
 * .why = the wizard reads its choices from stdin; a robot's tool has no tty there, so without
 *        the refusal it would start the wizard and hang on the first prompt (inventory s1)
 */
describe('setupAwsSsoWithGuide', () => {
  given('[case1] stdin is not a tty', () => {
    const isTTYBefore = process.stdin.isTTY;
    beforeEach(() => {
      jest.clearAllMocks();
      Object.defineProperty(process.stdin, 'isTTY', {
        value: false,
        configurable: true,
      });
    });
    afterEach(() => {
      Object.defineProperty(process.stdin, 'isTTY', {
        value: isTTYBefore,
        configurable: true,
      });
    });

    when('[t0] the guided setup is started', () => {
      then('it refuses with a ConstraintError that names a human', async () => {
        const error = await getError(setupAwsSsoWithGuide({ org: 'acme' }));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'the guided aws.config setup needs a human at a terminal',
        );
        expect(error.message).toContain('--exid <profile>');
      });

      then('it refuses before any read or login', async () => {
        await getError(setupAwsSsoWithGuide({ org: 'acme' }));
        expect(listAwsSsoStartUrlsMock).not.toHaveBeenCalled();
        expect(initiateAwsSsoAuthMock).not.toHaveBeenCalled();
      });
    });
  });
});

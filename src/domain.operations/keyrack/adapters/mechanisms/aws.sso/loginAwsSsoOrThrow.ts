import { createSsoLoginFailureError } from './createSsoLoginFailureError';
import { invokeAwsSsoLogin } from './invokeAwsSsoLogin';
import { createSsoTimeoutError, isSsoTimeout } from './withSsoTimeout';

/**
 * .what = log in for the guided wizard, and throw on any end but approval
 * .why = the wizard's two logins share one failure policy: always wait (a human is present,
 *        proven by the wizard's own stdin prompts), and turn a timeout or a failure into the
 *        shared errors
 *
 * .note = the key is `exitCode`, never `code` — `helpful-errors` reserves `code` and strips it
 *         from BOTH the rendered message and the `.metadata` getter
 */
export const loginAwsSsoOrThrow = async (input: {
  profileName: string;
  configFile: string | null;
  indent: string;
}): Promise<void> => {
  const login = await invokeAwsSsoLogin(
    { profileName: input.profileName, configFile: input.configFile },
    { wait: 'always', indent: input.indent },
  );
  if (login.status === 'approved') return;
  if (login.status === 'timedout' || isSsoTimeout(login.output))
    throw createSsoTimeoutError({
      profileName: input.profileName,
      exitCode: login.exitCode,
      output: login.output,
      rerun: 'rhx keyrack set --vault aws.config',
      // a device code outlives this wait: name it, so the fix asks for its approval
      userCode: login.userCode,
      lastGoodAt: login.lastGoodAt,
    });
  throw createSsoLoginFailureError({
    profileName: input.profileName,
    exitCode: login.exitCode,
    output: login.output,
  });
};

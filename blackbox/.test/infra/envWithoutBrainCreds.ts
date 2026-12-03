/**
 * .what = the env credential keys a brain cli takes on its own, unset for a child process
 * .why = the runner's own env may carry one (a clone that runs the suite holds its own token), and
 *   `use` and a spawn on `--auth` refuse on it before aught else; a case that proves another
 *   refusal must not depend on the runner's env (rule.require.shared-test-fixtures)
 */
export const ENV_WITHOUT_BRAIN_CREDS = {
  CLAUDE_CODE_OAUTH_TOKEN: undefined,
  ANTHROPIC_API_KEY: undefined,
  ANTHROPIC_AUTH_TOKEN: undefined,
};

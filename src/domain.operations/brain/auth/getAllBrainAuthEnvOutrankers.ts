import { asBrainAuthTokenFingerprint } from './account/holder/asBrainAuthTokenFingerprint';
import {
  BRAIN_AUTH_ENV_KEYS,
  BRAIN_AUTH_PLACED_ENV_KEY,
} from './brainAuthEnvKeys';

/**
 * .what = the env credential keys the caller set, each of which outranks every holder
 * .why = a clone spawned from this env takes that credential, not a holder's; `use` refuses and
 *   names the key, and `get` marks the scope (case=8, case=2 [t2])
 * .note = a `CLAUDE_CODE_OAUTH_TOKEN` rhachet placed at spawn carries a fingerprint marker beside it,
 *   and is no outranker: it is the holder's own token, inherited
 */
export const getAllBrainAuthEnvOutrankers = (input: {
  env: NodeJS.ProcessEnv;
}): string[] =>
  BRAIN_AUTH_ENV_KEYS.filter((key) => {
    const value = input.env[key];
    if (!value) return false;
    if (key !== 'CLAUDE_CODE_OAUTH_TOKEN') return true;
    return (
      input.env[BRAIN_AUTH_PLACED_ENV_KEY] !==
      asBrainAuthTokenFingerprint({ token: value })
    );
  });

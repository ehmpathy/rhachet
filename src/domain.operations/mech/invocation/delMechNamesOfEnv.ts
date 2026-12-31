import { MECH_ENV_KEYS } from '@src/utils/mechEnvKeys';

import { asPathWithoutMechRefuse } from './asPathWithoutMechRefuse';

/**
 * .what = take all that an invocation was told out of an env: rhachet's own names, and the stand-ins for the
 *   schedulers on its `PATH`
 * .why = whoever outlives the invocation that started it is no part of it. a clone, and the person at its
 *   terminal, have the box as it is (`[i010]`)
 *
 * .note = deliberate mutation: an env is what each child reads, so it is cleaned once, before the first one.
 *   hand it a copy where this process is still part of the invocation
 */
export const delMechNamesOfEnv = (input: { env: NodeJS.ProcessEnv }): void => {
  const { env } = input;
  for (const name of Object.values(MECH_ENV_KEYS)) delete env[name];
  if (env.PATH) env.PATH = asPathWithoutMechRefuse({ path: env.PATH });
};

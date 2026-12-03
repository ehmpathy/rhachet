import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

/**
 * .what = the serial of the clone the caller's process runs in, or null in a process no
 *   clone runs
 * .why = the spawn injects the serial into the clone's env; every verb that asks "which
 *   clone am i" reads it here, so an empty value reads as absent at every reader alike
 */
export const getCloneSerialOfCaller = (): string | null => {
  const serial = process.env[CLONE_ENV_KEYS.serial];
  if (!serial) return null;
  return serial;
};

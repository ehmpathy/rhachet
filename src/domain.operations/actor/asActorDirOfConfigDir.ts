const BRAIN_DIR_SUFFIX = '/brain/.claude';

/**
 * .what = the actor dir that a CLAUDE_CONFIG_DIR names, or null where it names no actor's brain dir
 * .why = a clone's own data (its ledger, its intake) sits in its actor dir, one level above the
 *   brain dir its config dir points to
 *
 * .note = slashes at the end of the config dir are dropped first
 * .note = an actor's brain dir ends in `/brain/.claude`; any other config dir has no actor dir
 */
export const asActorDirOfConfigDir = (input: {
  configDir: string | null;
}): string | null => {
  const configDir = input.configDir?.replace(/\/+$/, '') ?? '';
  if (!configDir.endsWith(BRAIN_DIR_SUFFIX)) return null;
  return configDir.slice(0, -BRAIN_DIR_SUFFIX.length);
};

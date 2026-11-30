/**
 * .what = the one cure for a clone not on the current boot: a reboot onto it
 * .why = only a fresh boot changes the system prompt; a compaction loads the drift file and leaves
 *        the system prompt as it booted. no `rhx clone reboot` verb exists yet, so the line names
 *        the two acts a reboot is today
 * .note = one constant, so the drift tree and the version tree name the cure in the same words
 */
export const CLONE_BOOT_REBOOT_LINE =
  '   └─ to load the current boot, reboot the clone: exit its session, then `rhx enroll` again';

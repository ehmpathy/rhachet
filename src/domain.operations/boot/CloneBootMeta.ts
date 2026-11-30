/**
 * .what = what a clone boot dir records about its own two files
 * .why = a drift check compares hashes, never bytes: `booted.hash` names the boot the clone
 *        booted on, `drift.against` names the actor boot its `CLAUDE.md` was last written
 *        against, so a sweep whose current boot hash matches skips the clone with no delta
 * .note = `drift` is null only between the boot write and the first drift write of an enroll
 */
export type CloneBootMeta = {
  booted: { hash: string };
  drift: { against: string } | null;
};

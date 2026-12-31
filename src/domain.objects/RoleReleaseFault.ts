/**
 * .what = one fault in a role's build that keeps its package from a release
 * .why = each check gives back a list of these, so an author reads every one at once, by role and by
 *   place, and never one per build
 */
export interface RoleReleaseFault {
  /**
   * .what = the role it is in, by its slug
   */
  role: string;

  /**
   * .what = where in the role, as its author wrote it
   * .example = "boot.yml", "hooks.onBrain.onTool[0]", "mech.skills.use.testdb.budget.time.wall"
   */
  place: string;

  /**
   * .what = what is wrong, and what to write instead
   */
  what: string;
}

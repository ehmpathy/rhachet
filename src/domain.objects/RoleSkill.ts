import { DomainEntity } from 'domain-objects';

import { MechBudget } from './mech/MechBudget';

/**
 * .what = a skill a role has: the work itself
 * .why = one shape for each skill, named in a manifest or not
 *
 * .note = each key is always present; one with no value is null, never absent
 */
export interface RoleSkill {
  /**
   * .what = whose it is: the repo, or the package's own slug, `.this` among them
   */
  repo: string;
  role: string;

  /**
   * .what = its file's name, less the extension
   * .example = "init.bhuild", "git.worktree"
   */
  slug: string;

  /**
   * .what = where its file is
   */
  path: string;

  /**
   * .what = it leaves a process alive on purpose, and why; null for any other
   */
  keeper: {
    reason: string;
  } | null;

  /**
   * .what = the limits on its invocations; null = the role's default, then the repo's
   */
  budget: MechBudget | null;
}
export class RoleSkill extends DomainEntity<RoleSkill> implements RoleSkill {
  public static unique = ['repo', 'role', 'slug'] as const;
  public static nested = { budget: MechBudget };
}

/**
 * .what = a skill as its file alone shows it
 * .why = `rhx <skill>` finds a file and reads no manifest, so it can't say whether there is a keeper
 *   or a budget. a null there would be a lie
 */
export type RoleSkillFound = Pick<RoleSkill, 'repo' | 'role' | 'slug' | 'path'>;

import type {
  RoleTriggFilter,
  RoleTriggKind,
  RoleTriggSource,
} from '../RoleTrigg';
import type {
  MechManifestBudget,
  MechManifestBudgetLayers,
} from './MechManifestBudget';

/**
 * .what = what an author wrote of a role's mechs
 * .why = one shape in all three places it is written: a `mech.yml`, a mod of it, and a build's `mech`
 *
 * .note = sparse, and it may have faults. what exists is `RoleSkill` and `RoleTrigg`
 */
export interface RoleMechManifest {
  budget?: MechManifestBudgetLayers;

  /**
   * .what = by the skill's name, or by the address of a hook that is a plain command
   */
  skills?: Record<string, RoleMechManifestSkill>;
  triggs?: {
    hook?: RoleMechManifestTrigg<'hook'>[];
    cron?: RoleMechManifestTrigg<'cron'>[];
    sock?: RoleMechManifestTrigg<'sock'>[];
  };
}

/**
 * .what = what an author wrote of one skill
 */
export interface RoleMechManifestSkill {
  keeper?: {
    reason: string;
  };
  budget?: MechManifestBudget;
}

/**
 * .what = what an author wrote of one trigg
 *
 * .note = a cron has no `filter` to write. a hook and a sock always have one, null included
 */
export type RoleMechManifestTrigg<TKind extends RoleTriggKind = RoleTriggKind> =
  {
    source: RoleTriggSource[TKind];
    invoke: string;
    budget?: MechManifestBudget;
  } & (TKind extends 'cron'
    ? { filter?: never }
    : { filter: RoleTriggFilter[TKind] });

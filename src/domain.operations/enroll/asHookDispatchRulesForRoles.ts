import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { isHookOfRepoSweep } from '@src/domain.operations/mods/isHookOfRepoSweep';

import { isHookAuthorOfEnrolledRoles } from './isHookAuthorOfEnrolledRoles';

/**
 * .what = the rules authored by the given enrolled roles, plus the stop sweep
 * .why = an actor's dispatcher runs its own roles' rules alone — the narrow `getSettingsForRoles`
 *   applies to settings hooks, applied to manifest entries, through the same predicates
 *
 * .note = the sweep rides every actor (`isHookOfRepoSweep`): it is the repo's, whoever carries it
 *   and whatever arms it, so a seat that enrolls no `.this` role is told of a fault at its stop too
 */
export const asHookDispatchRulesForRoles = (input: {
  rules: HookDispatchRule[];
  roles: string[];
}): HookDispatchRule[] =>
  input.rules.filter(
    (rule) =>
      isHookAuthorOfEnrolledRoles({
        author: rule.author,
        roles: input.roles,
      }) === true ||
      isHookOfRepoSweep({ author: rule.author, command: rule.command }),
  );

import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';
import { isBrainHookOfRepoModSweep } from '@src/domain.operations/mods/isBrainHookOfRepoModSweep';

import { isBrainHookAuthorOfEnrolledRoles } from './isBrainHookAuthorOfEnrolledRoles';

/**
 * .what = the rules authored by the given enrolled roles, plus the mod-armed stop sweep
 * .why = an actor's dispatcher runs its own roles' rules alone — the narrow `getSettingsForRoles`
 *   applies to settings hooks, applied to manifest rows, through the same predicates
 *
 * .note = a mod-armed sweep rides every actor (`isBrainHookOfRepoModSweep`): a mod fault is the repo's,
 *   so a seat that holds no `.this` role is told of it at its stop too
 */
export const asBrainHookDispatchRulesForRoles = (input: {
  rules: BrainHookDispatchRule[];
  roles: string[];
  isArmedByMods: boolean;
}): BrainHookDispatchRule[] =>
  input.rules.filter(
    (rule) =>
      isBrainHookAuthorOfEnrolledRoles({
        author: rule.author,
        roles: input.roles,
      }) === true ||
      isBrainHookOfRepoModSweep({
        author: rule.author,
        command: rule.command,
        isArmedByMods: input.isArmedByMods,
      }),
  );

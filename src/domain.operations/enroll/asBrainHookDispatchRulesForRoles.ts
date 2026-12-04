import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';

import { isBrainHookAuthorOfEnrolledRoles } from './isBrainHookAuthorOfEnrolledRoles';

/**
 * .what = the rules authored by the given enrolled roles
 * .why = an actor's dispatcher runs its own roles' rules alone — the narrow `getSettingsForRoles`
 *   applies to settings hooks, applied to manifest rows, through the same predicate
 */
export const asBrainHookDispatchRulesForRoles = (input: {
  rules: BrainHookDispatchRule[];
  roles: string[];
}): BrainHookDispatchRule[] =>
  input.rules.filter(
    (rule) =>
      isBrainHookAuthorOfEnrolledRoles({
        author: rule.author,
        roles: input.roles,
      }) === true,
  );

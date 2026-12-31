import { BrainHook } from '@src/domain.objects/BrainHook';
import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';

import { asHookAuthorOfRole } from './asHookAuthorOfRole';
import { BRAIN_HOOK_EVENTS } from './dispatch/constants';

/**
 * .what = each hook a role declares, as a hook of the brain with that role as its author
 * .why = the repo's own sync and each actor's manifest compare the same hooks against what is installed
 */
export const asBrainHooksOfRole = (input: {
  role: HasRepo<Role>;
}): BrainHook[] => {
  const { role } = input;
  const author = asHookAuthorOfRole({ repo: role.repo, role: role.slug });
  return BRAIN_HOOK_EVENTS.flatMap((event) =>
    (role.hooks?.onBrain?.[event] ?? []).flatMap((hook) => [
      new BrainHook({
        author,
        event,
        command: hook.command,
        timeout: hook.timeout,
        filter: hook.filter,
        ...(hook.form && { form: hook.form }),
      }),
    ]),
  );
};

import { ConstraintError } from 'helpful-errors';

import type { BrainHook } from '@src/domain.objects/BrainHook';
import type { BrainHooksAdapter } from '@src/domain.objects/BrainHooksAdapter';
import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import type { HasHooksRead } from '@src/domain.objects/RoleHooksRead';

import { asBrainHooksOfRole } from './asBrainHooksOfRole';
import { asHookAuthorOfRole } from './asHookAuthorOfRole';
import { getOneRoleHookChanges } from './getOneRoleHookChanges';

/**
 * .what = syncs one role's hook declarations into one brain repl config
 * .why = enables declarative management of brain hooks
 *
 * .note = computes author namespace from role.repo + role.slug
 * .note = which hooks to add, change, and take away is `getOneRoleHookChanges`' to say, so a role that a
 *   fault hides in part loses none
 * .note = a hook that a brain refuses, as for a matcher it can't read, is given back in `refused`, and
 *   costs its peers naught. what the role had on that same event stays, since one of those may be the
 *   refused hook as it was before
 */
export const syncOneRoleHooksIntoOneBrainRepl = async (input: {
  role: HasHooksRead<HasRepo<Role>>;
  adapter: BrainHooksAdapter;
}): Promise<{
  hooks: {
    created: BrainHook[];
    updated: BrainHook[];
    deleted: BrainHook[];
    unchanged: BrainHook[];
  };
  refused: { hook: BrainHook; error: ConstraintError }[];
}> => {
  const { role, adapter } = input;

  // what it declares, beside what is installed
  const author = asHookAuthorOfRole({ repo: role.repo, role: role.slug });
  const changes = getOneRoleHookChanges({
    declared: asBrainHooksOfRole({ role }),
    installed: await adapter.dao.get.all({ by: { author } }),
    read: role.hooksRead,
  });

  // write each new or changed one, each on its own
  // .note = deliberate mutation: one hook at a time, in order, since each write is of one file
  const created: BrainHook[] = [];
  const updated: BrainHook[] = [];
  const refused: { hook: BrainHook; error: ConstraintError }[] = [];
  for (const { hooks, done } of [
    { hooks: changes.add, done: created },
    { hooks: changes.update, done: updated },
  ])
    for (const hook of hooks) {
      try {
        await adapter.dao.set.upsert({ hook });
        done.push(hook);
      } catch (error) {
        if (!(error instanceof ConstraintError)) throw error;
        refused.push({ hook, error });
      }
    }

  // take away those declared no more, but for the events of a refused one
  const deleted: BrainHook[] = [];
  const spared: BrainHook[] = [];
  for (const hook of changes.remove) {
    if (refused.some((one) => one.hook.event === hook.event)) {
      spared.push(hook);
      continue;
    }
    await adapter.dao.del({
      by: {
        unique: {
          author: hook.author,
          event: hook.event,
          command: hook.command,
        },
      },
    });
    deleted.push(hook);
  }

  return {
    hooks: {
      created,
      updated,
      deleted,
      unchanged: [...changes.same, ...changes.kept, ...spared],
    },
    refused,
  };
};

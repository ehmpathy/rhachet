import type { BrainHook } from '@src/domain.objects/BrainHook';
import { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleHooksRead } from '@src/domain.objects/RoleHooksRead';
import { asBrainHooksOfRole } from '@src/domain.operations/brains/asBrainHooksOfRole';
import { asHookAuthorOfRole } from '@src/domain.operations/brains/asHookAuthorOfRole';
import { getBrainsDetectedAndSupplied } from '@src/domain.operations/brains/getBrainsDetectedAndSupplied';
import { getLinkedRolesWithHooks } from '@src/domain.operations/brains/getLinkedRolesWithHooks';
import { isBrainClaudeCode } from '@src/domain.operations/brains/isBrainClaudeCode';
import { asRoleFocusParts } from '@src/domain.operations/roles/focus/asRoleFocusParts';
import { parseRoleSpecifier } from '@src/domain.operations/roles/parseRoleSpecifier';

import { isRoleHooksSpared } from './isRoleHooksSpared';

/**
 * .what = what one linked role declares of its hooks, and how much of that could be read
 */
export interface HooksOfLinkedRole {
  author: string;
  read: RoleHooksRead;
  hooks: BrainHook[];
}

/**
 * .what = the hooks that each linked role declares, for the given roles
 * .why = under `.agent/actors.yml` the repo actor is a declared actor, narrowed to its own roles
 *        like every other, so a peer actor cannot narrow from it. each actor narrows from this
 *        union instead — the same set the hook sync computes. it lives beside the hook sync, the
 *        one context that owns how a role's hooks are found
 *
 * .note = it throws for no role: a brain has to boot, whichever package is broken (F235). a role whose
 *   package won't load, and that is still wanted here, is in the list with `read: 'none'`, so its hooks
 *   stay as they were; and `faults` names it. one that is gone is in `faults` alone
 * .note = null where no installed package supplies a claude adapter, since then no one can say what
 *   claude should have
 * .note = only the given roles are read (matched by role slug, focus stripped, as the narrow
 *   matches): a linked role the actor does not have never faults its enroll, so a stale link a
 *   manifest keeps (F4) is told to no actor that never had it
 */
export const getAllHooksOfLinkedRolesForClaudeCode = async (input: {
  repoPath: string;
  roles: string[];
}): Promise<{
  roles: HooksOfLinkedRole[];
  faults: { author: string; error: Error }[];
} | null> => {
  const context = new ContextCli({
    cwd: input.repoPath,
    gitroot: input.repoPath,
  });

  // the claude brain this repo has an adapter for, if any
  const brains = await getBrainsDetectedAndSupplied(context);
  if (!brains.some((brain) => isBrainClaudeCode({ brain }))) return null;

  // the roles that this actor has, narrowed before the import, so no other package is loaded
  const slugs = input.roles.flatMap((token) => [
    parseRoleSpecifier({ specifier: asRoleFocusParts({ token }).role }).role,
  ]);
  const { roles, errors } = await getLinkedRolesWithHooks(
    { rolesHeld: Array.from(new Set(slugs)) },
    context,
  );

  // each role that could be read, and each whose hooks stay as they were
  const asAuthorOfFault = (one: (typeof errors)[number]): string =>
    asHookAuthorOfRole({ repo: one.repoSlug, role: one.roleSlug });
  return {
    roles: [
      ...roles.flatMap((role) => [
        {
          author: asHookAuthorOfRole({ repo: role.repo, role: role.slug }),
          read: role.hooksRead,
          hooks: asBrainHooksOfRole({ role }),
        },
      ]),
      ...errors.flatMap((fault): HooksOfLinkedRole[] =>
        isRoleHooksSpared({ fault, gitroot: context.gitroot })
          ? [{ author: asAuthorOfFault(fault), read: 'none', hooks: [] }]
          : [],
      ),
    ],
    faults: errors.flatMap((fault) => [
      { author: asAuthorOfFault(fault), error: fault.error },
    ]),
  };
};

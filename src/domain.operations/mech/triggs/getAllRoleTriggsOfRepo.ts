import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import {
  ROLE_TRIGG_KINDS,
  type RoleTriggKind,
} from '@src/domain.objects/RoleTrigg';
import { getAllRolesOfTree } from '@src/domain.operations/actor/manifest/getAllRolesOfTree';
import { asBrainHookOfHookDispatchRule } from '@src/domain.operations/brains/dispatch/asBrainHookOfHookDispatchRule';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getOneHookDispatchManifest } from '@src/domain.operations/brains/dispatch/getOneHookDispatchManifest';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { asRoleRefOfSlashed } from '@src/domain.operations/mech/address/asRoleRefOfSlashed';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asTriggOfSource } from '@src/domain.operations/mech/address/asTriggOfSource';
import type { MechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { getOneSkillOfInvoke } from '@src/domain.operations/mech/manifest/getOneSkillOfInvoke';

import { join } from 'node:path';

/**
 * .what = a trigg that is in force here: its address, what it runs, whose it is, and who carries it
 */
export interface RoleTriggFound {
  /** its address, as `hook://brain.onStop` */
  trigg: string;
  kind: RoleTriggKind;

  /** the role that declared it; null for a hook whose author is no role */
  role: RoleLinkRef | null;
  invoke: string;
  filter: { what: string; when: 'before' | 'after' | null } | null;

  /** the address of what it runs; null where its call leads to none, and `lack` says why */
  skill: string | null;
  lack: string | null;

  /**
   * .what = who has it run here
   *
   * .note = `none`: no actor of this worktree has its role, so naught sets it off
   * .note = `unread`: the file that would say can't be read
   */
  carrier: 'tree' | 'none' | 'unread';
}

/**
 * .what = every trigg of this worktree: each hook as it is installed for whoever asks, and each cron and
 *   sock that a role here declares
 * .why = "what runs in this worktree on its own?" has one answer, by one read
 *
 * .note = a hook is read from the manifest of one actor, never from what a role declares: so one in the old
 *   form is there beside one of `triggs`, and one that no init has installed yet isn't
 * .note = one that the repo forbids isn't there: `mechs.bans` says which those are
 */
export const getAllRoleTriggsOfRepo = async (
  input: {
    mechs: Pick<MechsOfRepo, 'roles'>;

    /** the actor whose hooks are asked for; null for the repo's own */
    actor: string | null;
  },
  context: ContextCli,
): Promise<{ triggs: RoleTriggFound[]; hooks: 'installed' | 'none' }> => {
  const { gitroot } = context;
  const skills = discoverSkillExecutables({ repoPath: gitroot });
  const asRunOf = (
    invoke: string,
  ): Pick<RoleTriggFound, 'skill' | 'lack' | 'invoke'> => {
    const { skill, lack } = getOneSkillOfInvoke({ invoke, skills });
    return {
      invoke,
      skill: skill && asSkillAddress({ ...skill, skill: skill.slug }),
      lack,
    };
  };

  // the hooks, as an init wrote them down
  const brainDir = input.actor
    ? join(gitroot, '.agent', '.actors', input.actor, 'brain', '.claude')
    : join(gitroot, '.claude');
  const manifest = await getOneHookDispatchManifest({
    path: getHookDispatchManifestPathOfBrainDir({ brainDir }),
  });
  const hooks = (manifest?.rules ?? []).flatMap((rule): RoleTriggFound[] => {
    const { event, filter } = asBrainHookOfHookDispatchRule({ rule });
    const run = asRunOf(rule.command);
    const [, author = ''] =
      /^repo=(.+)$/.exec(rule.author.replace('/role=', '/')) ?? [];
    return [
      {
        ...run,
        ...(rule.shell ? { skill: rule.shell, lack: null } : {}),
        trigg: `hook://brain.${event}`,
        kind: 'hook',
        role: asRoleRefOfSlashed({ slashed: author }),
        filter: filter
          ? { what: filter.what, when: filter.when ?? null }
          : null,
        carrier: 'tree',
      },
    ];
  });

  // the crons and socks, by who carries each role
  const refs = input.mechs.roles.flatMap(({ ref }) => [ref]);
  const carried = await getAllRolesOfTree({ refs }, context);
  const declared = input.mechs.roles.flatMap(({ ref, mechs }) =>
    mechs.triggs.flatMap((one): RoleTriggFound[] => {
      if (one.kind === 'hook') return [];
      const { trigg } = asTriggOfSource(one);
      if (!trigg) return [];
      const isCarried = carried.roles?.some(
        (role) => role.repo === ref.repo && role.role === ref.role,
      );
      return [
        {
          ...asRunOf(one.invoke),
          trigg: trigg.address,
          kind: one.kind,
          role: ref,
          filter: one.filter && { what: one.filter.what, when: null },
          carrier:
            carried.roles === null ? 'unread' : isCarried ? 'tree' : 'none',
        },
      ];
    }),
  );
  const all = [...hooks, ...declared];
  return {
    triggs: ROLE_TRIGG_KINDS.flatMap((kind) =>
      all.filter((one) => one.kind === kind),
    ),
    hooks: manifest ? 'installed' : 'none',
  };
};

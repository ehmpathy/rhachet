import type { IsoTimeStamp } from 'iso-time';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { getAllRolesOfTree } from '@src/domain.operations/actor/manifest/getAllRolesOfTree';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';

import { existsSync } from 'node:fs';

/**
 * .what = the crons and socks that a clone brings along: there once it is up, and gone once the last clone
 *   that has their role is over. at its exit, what was quarantined for it alone is lifted too, and what a sock
 *   owes it is given up on
 * .why = a role that only some actor has is no part of the worktree, so its crons and socks are there for as
 *   long as such a clone is, with no init (F203, F270)
 *
 * .note = most clones have no role beyond the worktree's, so none of the rest is loaded for them: each `-p`
 *   enroll waits for its exit's
 * .note = `clone.roles` are those it was enrolled with. an exit is asked for once its brain is over
 * .note = `lack` is what the box didn't let it do. a flaw of ours is thrown, for the enroll to say
 */
export const syncMechUnitsOfClone = async (
  input: {
    by: 'enroll' | 'exit';
    clone: { serial: string; roles: RoleLinkRef[] };
  },
  context: ContextCli & { path: string; getNow: () => IsoTimeStamp },
): Promise<{ lack: string | null }> => {
  const { by, clone } = input;

  // a clone may outlive its worktree, and an init elsewhere takes away what that one had
  if (!existsSync(context.gitroot)) return { lack: null };

  // what was set for it alone would refuse no one any more
  const lackOfLift =
    by === 'exit' ? await delOrdersOfClone({ clone }, context) : null;

  // its own, less what the worktree has with or without it
  const roles = await getAllRolesOfCloneAlone({ roles: clone.roles }, context);
  const isOwed =
    (roles.length > 0 && (await hasTriggsOfRoles({ roles }, context))) ||
    (by === 'exit' && (await hasEventsOfClone({ clone }, context)));
  if (!isOwed) return { lack: lackOfLift };
  const { syncMechUnits } = await import('./syncMechUnits');
  const { lack } = await syncMechUnits({ by, named: [] }, context);
  return { lack: lack ?? lackOfLift };
};

/**
 * .what = lift what was quarantined for this clone alone → why a disk wouldn't take that, or null
 */
const delOrdersOfClone = async (
  input: { clone: { serial: string } },
  context: ContextCli & { getNow: () => IsoTimeStamp },
): Promise<string | null> => {
  const { genMechTreeDir } = await import(
    '@src/domain.operations/mech/invocation/genMechTreeDir'
  );
  const { delMechQuarantineOrdersOfGone } = await import(
    '@src/domain.operations/mech/quarantine/delMechQuarantineOrdersOfGone'
  );
  try {
    const tree = genMechTreeDir({ gitroot: context.gitroot });
    if (tree)
      await delMechQuarantineOrdersOfGone(
        { clones: [input.clone.serial], now: context.getNow() },
        { tree },
      );
    return null;
  } catch (error) {
    const refusal = asDiskRefusalOrNull({ error });
    if (refusal === null) throw error;
    return refusal;
  }
};

/**
 * .what = those of a clone's roles that the worktree itself hasn't
 *
 * .note = where the file that says so can't be read, each may be one
 */
const getAllRolesOfCloneAlone = async (
  input: { roles: RoleLinkRef[] },
  context: ContextCli,
): Promise<RoleLinkRef[]> => {
  const refs = getAllLinkedRoleRefs({}, context);
  const { roles } = await getAllRolesOfTree({ refs }, context);
  return roles === null
    ? input.roles
    : input.roles.filter((role) => !isAmong({ role, roles }));
};

/**
 * .what = whether some cron or sock is of one of these roles, by a unit or by a manifest
 *
 * .note = by a unit first: it stays till its clone's exit, whatever a checkout did to the file since
 */
const hasTriggsOfRoles = async (
  input: { roles: RoleLinkRef[] },
  context: ContextCli,
): Promise<boolean> => {
  const { gitroot } = context;
  const { roles } = input;
  const { genMechTreePlaces } = await import(
    '@src/domain.operations/mech/invocation/genMechTreePlaces'
  );
  const { getAllMechUnitsInstalled } = await import(
    './getAllMechUnitsInstalled'
  );
  const { tree } = genMechTreePlaces({ gitroot });
  const isInstalled = getAllMechUnitsInstalled(tree).some(({ triggs }) =>
    triggs.some(({ role }) => isAmong({ role, roles })),
  );
  if (isInstalled) return true;
  const { getAllMechsOfRepo } = await import(
    '@src/domain.operations/mech/budget/getAllMechsOfRepo'
  );
  const mechs = await getAllMechsOfRepo({}, context);
  return mechs.roles.some(
    ({ ref, mechs: { triggs } }) =>
      isAmong({ role: ref, roles }) &&
      triggs.some(({ kind }) => kind !== 'hook'),
  );
};

/**
 * .what = whether a sock owes an event to this clone, whichever role it came to it by
 * .why = no one is left to have it once the clone is over, so its exit is what says so (F265)
 */
const hasEventsOfClone = async (
  input: { clone: { serial: string } },
  context: ContextCli,
): Promise<boolean> => {
  const { genMechTreePlaces } = await import(
    '@src/domain.operations/mech/invocation/genMechTreePlaces'
  );
  const { daoMechSockEvent } = await import(
    '@src/access/daos/daoMechSockEvent'
  );
  const { tree } = genMechTreePlaces(context).tree;
  return daoMechSockEvent.get
    .recipientsOpen({ tree, trigg: null })
    .some(({ clone }) => clone === input.clone.serial);
};

const isAmong = (input: { role: RoleLinkRef; roles: RoleLinkRef[] }): boolean =>
  input.roles.some(
    ({ repo, role }) => repo === input.role.repo && role === input.role.role,
  );

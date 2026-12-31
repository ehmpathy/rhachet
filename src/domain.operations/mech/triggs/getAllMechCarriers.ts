import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asRoleRefsOfTokens } from '@src/domain.operations/actor/manifest/asRoleRefsOfTokens';
import { getAllRolesOfTree } from '@src/domain.operations/actor/manifest/getAllRolesOfTree';
import { getAllClonesGroupedByActor } from '@src/domain.operations/clone/getAllClonesGroupedByActor';
import { getCloneReachState } from '@src/domain.operations/clone/getCloneReachState';

/**
 * .what = who has which role here: the worktree itself, and each clone that is alive
 * .why = a trigg goes only once no one is left who has its role (F192), and a clone's roles are its actor's own
 *   list, which no checkout changes (F270)
 *
 * .note = a clone with no socket is alive as any other is: it can't be reached, and its crons tick
 * .note = an actor's file that can't be read is a fault of the whole look, never an actor with no clone
 */
export const getAllMechCarriers = async (
  input: { refs: RoleLinkRef[] },
  context: ContextCli,
): Promise<Pick<MechTriggsView, 'tree' | 'clones'>> => {
  const { refs } = input;
  const { roles } = await getAllRolesOfTree({ refs }, context);
  const found = getAllClonesGroupedByActor({
    repoPath: context.gitroot,
  }).flatMap(({ actor, clones }) =>
    clones.flatMap((clone) => [{ clone, tokens: actor.roles }]),
  );
  const reaches = await Promise.all(
    Array.from(found, ({ clone }) => getCloneReachState({ clone })),
  );
  return {
    tree: roles,
    clones: found.flatMap(({ clone, tokens }, at) =>
      reaches[at] === 'DEAD'
        ? []
        : [
            {
              serial: clone.serial,
              roles: asRoleRefsOfTokens({ tokens, refs }),
            },
          ],
    ),
  };
};

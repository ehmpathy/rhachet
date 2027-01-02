import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import { getOneCloneByRef } from '@src/domain.operations/clone/getOneCloneByRef';
import { getAllMechCarriersOfRole } from '@src/domain.operations/mech/triggs/getAllMechCarriersOfRole';

/**
 * .what = who is on a sock by now: the worktree itself or not, and each clone alive that has a role which reads it
 * .why = an event is for one of these, so whoever picks one, or picked wrong, is shown them (F270)
 */
export const getAllMechSockClones = (
  input: { trigg: MechSockRecipientRef['trigg']; view: MechTriggsView },
  context: ContextCli,
): {
  tree: 'on' | 'off';
  clones: { serial: string; address: string }[];
} => {
  const { trigg, view } = input;
  const carriers = view.declared
    .filter((one) => one.trigg === trigg)
    .flatMap(({ role }) => [getAllMechCarriersOfRole({ role, view })]);
  const serials = new Set(carriers.flatMap(({ clones }) => clones));
  return {
    tree: carriers.some(({ tree }) => tree === 'carries') ? 'on' : 'off',
    clones: [...serials].flatMap((serial) => {
      const found = getOneCloneByRef({
        repoPath: context.gitroot,
        ref: { by: 'serial', serial },
      });
      const slug = found?.slug ?? null;
      return [{ serial, address: asCloneAddressHuman({ slug, serial }) }];
    }),
  };
};

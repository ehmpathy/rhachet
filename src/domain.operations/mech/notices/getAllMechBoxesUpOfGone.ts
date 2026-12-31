import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import { getAllMechTreesFound } from '@src/domain.operations/mech/invocation/getAllMechTreesFound';
import { asMechKeeperCallsNode } from '@src/domain.operations/mech/keepers/asMechKeeperCallsNode';
import { asMechNodeOfSlice } from '@src/domain.operations/mech/keepers/asMechNodeOfSlice';
import type { ContextMechKeeper } from '@src/domain.operations/mech/keepers/genContextMechKeeper';
import type { MechKeeperFound } from '@src/domain.operations/mech/report/getAllMechKeepersOfRoles';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getOneSystemdUserDir } from '@src/infra/systemd/getOneSystemdUserDir';

import { join } from 'node:path';

/**
 * .what = each keeper's box of this worktree that is up, though no role here has that keeper any more
 * .why = no role speaks for it, so no list by role has it. it is up till the next init, or a reboot
 *
 * .note = it is found by the drop-in it left, since the flat file may be compiled anew by then, with no line of it
 * .note = none where a keeper here has no line in that file yet: no one can say then whose each box is
 */
export const getAllMechBoxesUpOfGone = (
  input: { keepers: MechKeeperFound[] },
  context: Pick<ContextMechKeeper, 'tree' | 'root'>,
): { slice: string; about: string }[] => {
  const { tree, tree8 } = context.tree;
  const { boxes } = getAllMechSlicesCompiled({ gitroot: tree });
  const slicesHere = input.keepers.flatMap(({ skill }) => [
    boxes.find((one) => one.skill === skill)?.slice ?? null,
  ]);
  if (slicesHere.includes(null)) return [];
  const found = getAllMechTreesFound().find((one) => one.tree8 === tree8);
  return (found?.boxes ?? [])
    .filter((slice) => {
      const node = asMechNodeOfSlice({ slice });
      return (
        !slicesHere.includes(slice) &&
        [node, asMechKeeperCallsNode({ node })].some((one) =>
          isCgroupPopulated({ node: join(context.root, one) }),
        )
      );
    })
    .flatMap((slice) => [{ slice, about: getAboutOfSlice({ slice }) }]);
};

/** its drop-in has a few words on what it is of */
const getAboutOfSlice = (input: { slice: string }): string => {
  const { slice } = input;
  const path = join(getOneSystemdUserDir(), `${slice}.d`, 'box.conf');
  const [, words] =
    /^Description=(?:rhachet: )?(.+)$/m.exec(
      getFileContentOrNull({ path }) ?? '',
    ) ?? [];
  return words ?? slice;
};

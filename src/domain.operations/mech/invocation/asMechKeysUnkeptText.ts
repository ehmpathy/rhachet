import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import { asMechToldText } from '@src/domain.operations/mech/text/asMechToldText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = what is told of an invocation that ran without a limit it has, since this box did not keep that one;
 *   null where it kept each
 * .why = whoever wrote the limit counts on it. so a person learns which one was off, and how to have it, as
 *   they do of an invocation with no limit at all (F175)
 *
 * .note = its other limits bound it as ever, and it broke naught by this
 */
export const asMechKeysUnkeptText = (input: {
  skill: string;
  trigg: string;

  /** what its trigg runs, for a hook that its address names by a hash */
  call: string;
  keys: MechBudgetKey[];

  /** the kernel here, as `uname -r` has it */
  kernel: string;
}): string | null => {
  const keys = [...new Set(input.keys)];
  const [first] = keys;
  if (!first) return null;
  const ofDisk = keys.filter((key) => key.startsWith('iron.disk.'));
  const ofRest = keys.filter((key) => !key.startsWith('iron.disk.'));
  const nodes: TreeNode[] = [
    ...(ofDisk.length > 0
      ? [
          {
            text: `${ofDisk.join(', ')} · kept only by a kernel that can fence and count what a skill writes`,
            below: [
              `kernel = ${input.kernel}`,
              'solve = run it on linux 6.2 or later, on x64',
            ],
          },
        ]
      : []),
    ...(ofRest.length > 0
      ? [
          {
            text: `${ofRest.join(', ')} · not set by systemd, or what is up here is past it already`,
            below: [
              'solve = run it again, since each start asks anew. where that says the same, see systemctl --user status',
            ],
          },
        ]
      : []),
  ];
  return asMechToldText({
    head: `👉 rhx ${asMechName({ address: input.skill })} ran without ${keys.length === 1 ? first : `${keys.length} of its limits`}, since this box did not keep ${keys.length === 1 ? 'it' : 'them'}`,
    skill: input.skill,
    trigg: input.trigg,
    nodes: [
      ...asMechCallLines(input),
      ...nodes,
      'its other limits bind as ever',
    ],
  });
};

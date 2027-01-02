import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechCure } from './getAllMechCures';

/**
 * .what = what still passes a guard that failed, by its files and its commands, for its denial
 * .why = a clone that sees every call denied has no reason to try one more, so the denial says which ones
 *   go through (F198)
 *
 * .note = in the order they are of use: an init is after each file it reads, so "the rest" is above it
 * .note = the verbs of a quarantine come last, since they mend naught
 */
export const asMechCureLines = (input: {
  cures: MechCure[];
}): { text: string; below: TreeNode[] } => {
  const isMendable = input.cures.some((cure) => cure.kind !== 'verb');
  return {
    text: isMendable
      ? 'what still passes, each as a call by itself'
      : 'what still passes, as a call by itself; no mend of it is open',
    below: [
      ...input.cures.flatMap((cure) =>
        cure.kind === 'verb' ? [] : [asNodeOfCure({ cure })],
      ),
      'rhx roles mech quarantine get · del · snooze',
      'rhx roles mech cost',
    ],
  };
};

const asNodeOfCure = (input: {
  cure: Exclude<MechCure, { kind: 'verb' }>;
}): TreeNode => {
  const { cure } = input;
  switch (cure.kind) {
    case 'actors-file':
      return "an edit of .agent/actors.yml, which can't be read as it is, so mend it first";
    case 'install':
      return `${cure.command}, which puts back a package that isn't installed`;
    case 'mod': {
      const { ref, shadow, boot } = cure.mod;
      return {
        text: `a mod of ${ref.repo}/${ref.role} that mends its guard, by a write of`,
        below: [
          {
            text: shadow.path,
            below: [`a copy of ${shadow.copyOf}, with the fix in it`],
          },
          ...(boot
            ? [
                {
                  text: boot.path,
                  below: [{ text: 'its one line is', below: [boot.line] }],
                },
              ]
            : []),
        ],
      };
    }
    case 'init':
      return 'rhx init, once the rest is in';
    case 'read':
      return { text: 'a read of a file in', below: cure.below };
    case 'write':
      return { text: 'an edit of a file in', below: cure.below };
  }
};

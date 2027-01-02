import type { IsoTimeStamp } from 'iso-time';

import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asMechQuarantineParts } from './asMechQuarantineParts';
import type { MechQuarantineSeen } from './getAllMechQuarantinesSeen';

/**
 * .what = a quarantine → its branch: why it is there, whom it reaches, since when, and how to lift it
 * .why = whoever finds a skill refused can act on this alone
 */
export const asMechQuarantineReadout = (input: {
  seen: MechQuarantineSeen;

  /** the worktree it is read in */
  tree: string;
  now: IsoTimeStamp;
}): TreeNode => {
  const { seen, tree, now } = input;
  if (seen.kind === 'unnamed')
    return {
      text: 'one that names no one, and binds all the same',
      below: [
        `marker = ${seen.marker}`,
        'its text cannot be read, and its name was too long for a path',
        'the next call it refuses prints the command that lifts it',
      ],
    };
  const parts = asMechQuarantineParts({ seen, tree, now });

  // the same order as a notice of it, and as the text of each call it refuses
  return {
    text: parts.name,
    below: [
      ...parts.reasons,
      parts.whom,
      ...parts.facts,
      ...parts.more,
      parts.lift,
    ],
  };
};

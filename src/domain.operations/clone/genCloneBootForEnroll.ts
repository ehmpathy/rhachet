import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { rmSync } from 'node:fs';
import { asBootDriftFaultCause } from '../boot/asBootDriftFaultCause';
import { genCloneBoot } from '../boot/genCloneBoot';
import { getCloneBootPaths } from '../boot/getCloneBootPaths';
import { BRAIN_CLI_BOOT_FLAG } from '../enroll/asBrainCliSpawnArgs';
import { asBrainCliSpawnArgsWithCloneBoot } from '../enroll/asBrainCliSpawnArgsWithCloneBoot';
import { isBrainCliSpawnArgsResume } from '../enroll/isBrainCliSpawnArgsResume';
import { delCloneStagedDir } from './delCloneStagedDir';

/**
 * .what = write the boot a clone boots on, inside its clone dir, and return the argv pointed at it
 * .why = the system prompt reads the clone boot's bytes, and its drift rides the `CLAUDE.md`
 *        beside them, which every later render of the actor re-writes. so the drift base and the
 *        system prompt are the same bytes, and the clone owns both
 *
 * .note = an argv that names no boot carries no boot to drift from: no clone boot
 * .note = an actor with no rendered boot has no clone boot: the argv passes through
 * .note = a resume replays the system prompt its session first recorded, so this enroll's boot is
 *         not the boot it runs on: no clone boot is written, and the drift reader reads the clone
 *         as `unrecorded`, never `current`. the carry of the prior session's boot is a dream
 *         (`dreams/v2026_11_17.feat.resume-carries-its-session-boot-revision.md`)
 * .note = a disk fault never stops the enroll: it is named on stderr, the clone boots on its actor's boot,
 *         and the drift reader reads it as `unrecorded` (F360)
 */
export const genCloneBootForEnroll = (input: {
  actorDir: string;
  serial: string;
  cloneDir: string;
  args: string[];
}): { args: string[] } => {
  // an argv that names no boot, or a resume, boots as given
  if (!input.args.includes(BRAIN_CLI_BOOT_FLAG)) return { args: input.args };
  if (isBrainCliSpawnArgsResume({ args: input.args }))
    return { args: input.args };

  try {
    // the actor's current boot, written as this clone's own; none rendered → the argv as given
    const bootOfClone = genCloneBoot({
      actorDir: input.actorDir,
      serial: input.serial,
    });
    if (bootOfClone === null) return { args: input.args };

    // point the argv at it
    return {
      args: asBrainCliSpawnArgsWithCloneBoot({
        args: input.args,
        cloneBootDir: bootOfClone.dir,
        cloneBootMdPath: bootOfClone.bootMdPath,
      }),
    };
  } catch (error) {
    // a defect in the code rethrows, and leaves no half-built clone
    const cause = asBootDriftFaultCause({ error });
    if (cause === null) {
      delCloneStagedDir({ cloneDir: input.cloneDir });
      throw error;
    }

    // a disk fault costs the clone its own copy alone: it boots on its actor's boot, as given
    const { left } = delCloneBootPartial(input);
    console.error(
      [
        `👉 this clone boots on its actor's boot, since its own copy could not be written`,
        ...asTreeNodeLines({
          nodes: [
            asErrorClassText({ error: cause }),
            left === null
              ? 'so rhx clone boot drift can say naught of it'
              : `what was written of it is there yet, so put no trust in rhx clone boot drift for it, since ${asErrorClassText({ error: left })}`,
          ],
          indent: '   ',
        }),
      ].join('\n'),
    );
    return { args: input.args };
  }
};

/**
 * .what = take away what was written of a clone's own boot, as far as the disk lets us
 * .why = a boot dir with a meta reads as the boot this clone runs on, and it is not
 *
 * .note = the disk that refused the write may refuse this too. `left` is why, for the caller to tell
 */
const delCloneBootPartial = (input: {
  actorDir: string;
  serial: string;
}): { left: Error | null } => {
  try {
    rmSync(getCloneBootPaths(input).dir, { recursive: true, force: true });
    return { left: null };
  } catch (error) {
    const left = asBootDriftFaultCause({ error });
    if (left === null) throw error;
    return { left };
  }
};

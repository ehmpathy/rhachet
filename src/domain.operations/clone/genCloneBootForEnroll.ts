import { genCloneBoot } from '../boot/genCloneBoot';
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
 * .note = a fault reaps the clone dir, clone boot included, as a spawn fault does in
 *         `genCloneOndisk`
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
    delCloneStagedDir({ cloneDir: input.cloneDir });
    throw error;
  }
};

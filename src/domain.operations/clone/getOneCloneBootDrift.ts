import { MalfunctionError } from 'helpful-errors';

import { asBootDelta } from '@src/domain.operations/boot/asBootDelta';
import { getActorBootCurrentPath } from '@src/domain.operations/boot/getActorBootCurrentPath';
import { getCloneBootPaths } from '@src/domain.operations/boot/getCloneBootPaths';
import { getOneBootDriftFileContent } from '@src/domain.operations/boot/getOneBootDriftFileContent';
import { getOneCloneBootMeta } from '@src/domain.operations/boot/getOneCloneBootMeta';

import type { CloneBootDrift } from './CloneBootDrift';

/**
 * .what = the boot drift of one clone: the boot it booted on, and the delta from that boot to its
 *         actor's current boot, as the drift `CLAUDE.md` on disk has it
 * .why = the drift nudge and `rhx clone boot drift --of` each answer "what has this clone not
 *        yet taken?"; one read serves both, so the two never disagree
 *
 * .note = a clone with no clone boot dir is `unrecorded`, never an error: it was resumed (a resume
 *         replays the boot its session first recorded, which rhachet has no copy of), or enrolled
 *         before rhachet kept a copy
 * .note = the delta is re-computed from the clone boot and the actor's boot, for its counts, then
 *         compared with the drift on disk. a mismatch means the last render's fan-out did not reach
 *         this clone, so it would load a stale drift: that fails loud, with the path and the cure,
 *         never a quiet answer from the wrong file
 * .note = a render writes `boot.md` before it fans out the drifts, so a read inside that window
 *         also trips the stale check, on purpose: the hook arm exits 1, which never blocks a stop,
 *         the inspector exits 1, and a re-run once the render ends reads clean, where a quiet
 *         answer would hand a clone a drift that does not match its boot
 * .note = each fault names its path: a malformed meta, an unreadable file
 */
export const getOneCloneBootDrift = (input: {
  actorDir: string;
  cloneDir: string;
  serial: string;
}): CloneBootDrift => {
  // no meta: rhachet has no copy of the boot this clone booted on
  const paths = getCloneBootPaths({
    actorDir: input.actorDir,
    serial: input.serial,
  });
  const meta = getOneCloneBootMeta({ path: paths.metaJson });
  if (meta === null) return { kind: 'unrecorded' };

  // the clone boot, the actor's current boot, and the drift on disk
  const bootOfClone = getOneBootDriftFileContent({ path: paths.bootMd });
  const bootCurrent = getOneBootDriftFileContent({
    path: getActorBootCurrentPath({ actorDir: input.actorDir }),
  });
  const driftOnDisk = getOneBootDriftFileContent({ path: paths.driftMd });

  // the drift on disk must be the drift the boots imply
  const delta = asBootDelta({ bootOfClone, bootCurrent });
  if ((delta.markdown ?? '') !== driftOnDisk)
    throw new MalfunctionError(
      'the boot drift on disk is stale: the last render did not reach it',
      {
        path: paths.driftMd,
        hint: 'run `rhx init` to re-write every drift; if a render is in flight, re-run this once it ends',
      },
    );

  // no delta, or no drift hash to name it by: the clone is current
  const shape = {
    booted: meta.booted.hash,
    lines: delta.lines,
    counts: delta.counts,
    outside: delta.outside,
  };
  if (delta.markdown === null || delta.drift === null)
    return { kind: 'current', drift: null, capped: false, ...shape };
  return {
    kind: 'drifted',
    drift: delta.drift,
    capped: delta.capped,
    ...shape,
  };
};

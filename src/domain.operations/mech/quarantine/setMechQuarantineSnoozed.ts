import { ConstraintError } from 'helpful-errors';
import {
  addDuration,
  asDurationInWords,
  type IsoDuration,
  type IsoTimeStamp,
  toMilliseconds,
} from 'iso-time';

import {
  daoMechQuarantineOrder,
  type MechQuarantineMarker,
} from '@src/access/daos/daoMechQuarantineOrder';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import { MechQuarantineSnooze } from '@src/domain.objects/mech/MechQuarantineSnooze';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';

import {
  getAllMechQuarantineOrdersPicked,
  type MechQuarantinePick,
} from './getAllMechQuarantineOrdersPicked';

/**
 * .what = the stop's reminder of each quarantine that a pick takes, quiet in this worktree for a while
 * .why = someone is on it, and every other clone here is told of it at each turn's stop (F300)
 *
 * .note = each stays quarantined, and lapses back by itself. so it needs a reason, and has an end
 * .note = no lock: one small file, written whole, and the last one counts
 */
export const setMechQuarantineSnoozed = (
  input: {
    pick: MechQuarantinePick;

    /** how long; null for as long as one is by default */
    span: IsoDuration | null;
    reason: string | null;
    by: MechInvoker;
    now: IsoTimeStamp;
  },
  context: { tree: MechTreeDir },
): { snoozed: MechQuarantineMarker[]; snooze: MechQuarantineSnooze } => {
  const { snoozeSpan, snoozeMax } = MECH_BUILTIN_LIMITS.quarantine;
  const { pick, by, now } = input;
  const reason = input.reason?.trim();
  if (!reason)
    throw new ConstraintError('a snooze needs a reason', {
      hint: "say who is on it: --reason '<who is on it>'",
    });
  const span = input.span ?? snoozeSpan;
  if (
    toMilliseconds(span) <= 0 ||
    toMilliseconds(span) > toMilliseconds(snoozeMax)
  )
    throw new ConstraintError(
      `a snooze has a span, of ${asDurationInWords(snoozeMax)} at the most`,
      { for: span, hint: `--for ${snoozeMax}, and snooze it again later` },
    );

  // the grove's reach here as this worktree's own do
  const here = getAllMechQuarantineOrdersPicked(
    { pick, scope: 'grove' },
    context,
  ).picked.filter((one) => one.tree.tree8 === context.tree.tree8);
  if (here.length === 0)
    throw new ConstraintError('no such quarantine is here to snooze', {
      skill: pick.skill,
      trigg: pick.trigg,
      clone: pick.clone,
      hint: 'see which there are: rhx roles mech quarantine get',
    });
  const snooze = new MechQuarantineSnooze({
    range: { since: now, until: addDuration(now, span) },
    by,
    reason,
  });
  for (const { of, reach } of here)
    daoMechQuarantineOrder.snooze.set({
      tree: context.tree.tree,
      of,
      reach,
      snooze,
    });
  return { snoozed: here.flatMap((one) => [one.marker]), snooze };
};

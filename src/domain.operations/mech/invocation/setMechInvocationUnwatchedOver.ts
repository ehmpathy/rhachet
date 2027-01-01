import type { IsoDuration, IsoTimeStamp } from 'iso-time';

import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { getAllMechKeysOfInvocation } from '@src/domain.operations/mech/budget/getAllMechKeysOfInvocation';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import {
  asMechUnwatchedText,
  type MechUnwatchedCause,
} from './asMechUnwatchedText';
import type { MechGateTrigg } from './gate/asMechGateArgs';
import { getOneMechGatePath } from './gate/getOneMechGatePath';
import { getOneMechUnwatchedCause } from './getOneMechUnwatchedCause';
import { setMechInvocationUnwatched } from './setMechInvocationUnwatched';

/**
 * .what = put an invocation on record that has run with no gate; and where a budget would have bound it, say
 *   which box could not, and why
 * .why = an `rhx` and the hook dispatcher both run one so, and a reader tells no difference
 *
 * .note = its caller is told only where a budget would have bound it (F175)
 */
export const setMechInvocationUnwatchedOver = (
  input: {
    skill: string;
    trigg: MechGateTrigg;
    clone: string | null;
    cause: MechUnwatchedCause;
    outcome: MechInvocationOutcome;
    wall: IsoDuration;
    now: IsoTimeStamp;
  },
  context: { tree: { tree: string; tree8: string }; runtime: string | null },
): { slug: string; said: string; check: MechLedgerCheck } => {
  const { skill, trigg } = input;

  // which limits are off, by the flat file as it stands
  const { own, sums } = getAllMechKeysOfInvocation(
    {
      skill,
      trigg: trigg.kind === 'call' ? 'call' : trigg.address,
      invoke: trigg.kind === 'call' ? '-' : trigg.invoke,
      role: trigg.kind === 'call' ? null : trigg.role,
    },
    { gitroot: context.tree.tree },
  );

  // a disk sum binds none but an invocation with a disk key of its own
  const isReached =
    own.length > 0 || sums.some((key) => !key.startsWith('iron.disk.'));
  const text = isReached
    ? asMechUnwatchedText({
        skill,
        call: trigg.kind === 'call' ? null : trigg.invoke,
        cause: getOneMechUnwatchedCause({
          cause: input.cause,
          gate: getOneMechGatePath().path,
        }),
        delegated: getOneCgroupDelegated({ pid: process.pid }),
        seat: getOneSeatOrNull(),
        uid: process.getuid?.() ?? null,
      })
    : null;
  const { slug, check } = setMechInvocationUnwatched(
    {
      skill,
      trigg,
      clone: input.clone,
      outcome: input.outcome,
      wall: input.wall,
      unkept: own,
      text,
      now: input.now,
    },
    context,
  );
  return { slug, said: text ?? '', check };
};

const getOneSeatOrNull = (): string | null =>
  /^0::(.*)$/m.exec(
    getFileContentOrNull({ path: '/proc/self/cgroup' }) ?? '',
  )?.[1] ?? null;

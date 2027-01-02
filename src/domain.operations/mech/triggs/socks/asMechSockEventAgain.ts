import {
  type MechSockEventAtTrigg,
  MechSockEventRecord,
} from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechTriggSighted } from '@src/domain.operations/mech/triggs/getAllMechTriggsSighted';

import { isMechSockTriggMatched } from './isMechSockTriggMatched';

/**
 * .what = what came of an ask that an event have its tries once more
 *
 * .note = `owed`, `served`: it didn't fail, so there is naught to give it. `not-installed`: a role here would have
 *   it, once an init has installed that. `unwanted`: no trigg here wants it any more
 */
export type MechSockEventAgainWord =
  | 'again'
  | 'owed'
  | 'served'
  | 'not-installed'
  | 'unwanted';

/**
 * .what = an event that failed, owed once more with all its tries, to whoever would have it now
 * .why = whoever cured what failed it asks for that by one command, and no one sends it a second time (F171)
 *
 * .note = a trigg that is gone hands it on to each other that fits, and hasn't had it: a role that is back has a
 *   new one, and so has a role with another skill for it (F211)
 * .note = what the invocations of before printed is kept by name, till the next one
 */
export const asMechSockEventAgain = (input: {
  event: MechSockEventRecord;

  /** the triggs that may have it: those that can be asked now, those that can't, and those that no unit names yet */
  seen: Extract<MechTriggSighted, { sight: 'seen' }>[];
  unseen: MechTriggSighted[];
  uninstalled: MechTriggDeclared[];
}):
  | { word: 'again'; event: MechSockEventRecord }
  | { word: Exclude<MechSockEventAgainWord, 'again'>; event: null } => {
  const { event, seen, unseen, uninstalled } = input;
  const { kind } = event;
  const had = Object.entries(event.triggs);
  const failed = had.filter(([, { status }]) => status === 'failed');
  if (failed.length === 0) {
    const isOwed = had.some(([, { status }]) => status === 'kept');
    return { word: isOwed ? 'owed' : 'served', event: null };
  }

  // whoever may have it by now, and how it is owed to each
  const wants = [
    ...seen
      .filter(({ declared: { filter } }) =>
        isMechSockTriggMatched({ kind, filter }),
      )
      .flatMap(({ installed }) => [
        { trigg8: installed.trigg8, cause: null } as const,
      ]),
    ...unseen.flatMap(({ installed }) => [
      { trigg8: installed.trigg8, cause: 'unseen' } as const,
    ]),
  ];
  const isHere = (trigg8: string): boolean =>
    [...seen, ...unseen].some(({ installed }) => installed.trigg8 === trigg8);
  const isAnyGone = failed.some(([trigg8]) => !isHere(trigg8));
  const owed = wants.flatMap(
    ({ trigg8, cause }): [string, MechSockEventAtTrigg][] => {
      const at = event.triggs[trigg8] ?? null;
      const isNext = at ? at.status === 'failed' : isAnyGone;
      const invocation = at?.invocation ?? null;
      return isNext
        ? [[trigg8, { status: 'kept', tries: 0, cause, invocation }]]
        : [];
    },
  );
  if (owed.length > 0)
    return {
      word: 'again',
      event: new MechSockEventRecord({
        ...event,
        triggs: Object.fromEntries([
          ...had.filter(([, { status }]) => status !== 'failed'),
          ...owed,
        ]),
        dropped: null,
      }),
    };
  const isSoon = uninstalled.some(({ filter }) =>
    isMechSockTriggMatched({ kind, filter }),
  );
  return { word: isSoon ? 'not-installed' : 'unwanted', event: null };
};

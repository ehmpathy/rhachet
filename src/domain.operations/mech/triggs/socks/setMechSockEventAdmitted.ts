import { asIsoTimeStamp, toMillisecondsSinceEpoch } from 'iso-time';

import {
  daoMechSockEvent,
  type MechSockCount,
} from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { MECH_SOCKS_DIR } from '@src/domain.objects/mech/MECH_SOCKS_DIR';
import { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';
import { findsertAgentEphemeralGitignore } from '@src/domain.operations/invoke/link/findsertAgentEphemeralGitignore';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

import { join } from 'node:path';
import { withMechSockRecipientLock } from './withMechSockRecipientLock';

const PER_MINUTE_MOST = asQuantCount({
  quant: MECH_BUILTIN_LIMITS.socks.sockRate,
});
const BYTES_MOST = asQuantCount({
  quant: MECH_BUILTIN_LIMITS.socks.sockLedgerSize,
});

/**
 * .what = an event that fits, on disk; or why not
 * .why = from `kept` on it is ours to serve, so it is said only of an event that a power cut can't lose, and that
 *   a trigg which is installed right then has (`[i018]`, F272)
 *
 * .note = the slow part, its first write, is done before the lock is taken. under it no peer comes between a check
 *   and the event: of two alike one lands, and of 200 at once none takes the last place twice
 * .note = `ledger` is `due` with the first event of a minute: then someone looks for those that are done and old
 */
export const setMechSockEventAdmitted = async (
  input: { event: MechSockEventRecord },
  context: ContextMechSock,
): Promise<{
  word: 'kept' | 'repeat' | 'no-sock' | 'too-many' | 'sock-full';
  ledger: MechLedgerCheck;
}> => {
  const { event } = input;
  const { tree, runtime } = context.places;
  const ref = { tree: tree.tree, trigg: event.trigg, clone: event.clone };
  const asEnd = (word: 'repeat' | 'no-sock' | 'too-many' | 'sock-full') =>
    ({ word, ledger: 'not-due' }) as const;

  // it may have a person's words in it, so git never sees that dir
  findsertAgentEphemeralGitignore({
    dir: join(tree.tree, MECH_SOCKS_DIR),
    kind: 'cache',
  });
  const draft = daoMechSockEvent.genDraft({ tree: tree.tree, event });
  try {
    return await withMechSockRecipientLock(
      { recipient: event, runtime },
      async () => {
        // the unit may have been written anew since the event was judged
        const installed = getAllMechUnitsInstalled(tree)
          .flatMap(({ triggs }) => triggs)
          .flatMap(({ trigg8 }) => [trigg8]);
        const triggs = Object.fromEntries(
          Object.entries(event.triggs).filter(([trigg8]) =>
            installed.includes(trigg8),
          ),
        );
        const count = Object.keys(triggs).length;
        if (count === 0) return asEnd('no-sock');
        if (daoMechSockEvent.get.one({ ...ref, exid: event.exid }))
          return asEnd('repeat');

        // is there room for it?
        const minute = Math.floor(
          toMillisecondsSinceEpoch(event.observedAt) / 60_000,
        );
        const bytes = Buffer.byteLength(event.line, 'utf8');
        const { found, lack } = getCountOrLack({ ...ref, minute, bytes });
        if (lack !== null) return asEnd(lack);

        // and then it lands
        const isWhole = count === Object.keys(event.triggs).length;
        const landed = isWhole
          ? draft.land()
          : daoMechSockEvent
              .genDraft({
                tree: tree.tree,
                event: new MechSockEventRecord({ ...event, triggs }),
              })
              .land();
        if (landed === 'taken') return asEnd('repeat');
        daoMechSockEvent.count.set({
          ...ref,
          count: {
            minute,
            events: found.events + 1,
            bytes: found.bytes + bytes,
          },
        });
        return { word: 'kept', ledger: found.events === 0 ? 'due' : 'not-due' };
      },
    );
  } finally {
    draft.drop();
  }
};

/**
 * .what = what this recipient was sent this minute, and has unserved; or which of the two has no room for one more
 *
 * .note = by the figure beside its dir, and by the dir itself where that is gone or says "full": what was served
 *   since is in no figure, and no one is refused by one that is out of date
 */
const getCountOrLack = (
  input: Parameters<typeof daoMechSockEvent.count.get>[0] & {
    minute: number;
    bytes: number;
  },
):
  | { found: MechSockCount; lack: null }
  | { found: null; lack: 'too-many' | 'sock-full' } => {
  const { minute, bytes, ...ref } = input;
  const getLack = (count: MechSockCount): 'too-many' | 'sock-full' | null => {
    if (count.events >= PER_MINUTE_MOST) return 'too-many';
    return count.bytes + bytes > BYTES_MOST ? 'sock-full' : null;
  };
  const told = daoMechSockEvent.count.get(ref);
  const quick = told && {
    minute,
    events: told.minute === minute ? told.events : 0,
    bytes: told.bytes,
  };
  if (quick && getLack(quick) === null) return { found: quick, lack: null };
  const counted = getCountOfDir({ ...ref, minute });
  const lack = getLack(counted);
  return lack === null ? { found: counted, lack } : { found: null, lack };
};

/** no event was written before it was set, so those of this minute are among the files written since it began */
const getCountOfDir = (
  input: Parameters<typeof daoMechSockEvent.count.get>[0] & { minute: number },
): MechSockCount => {
  const { minute, ...ref } = input;
  const isOfMinute = ({ observedAt }: MechSockEventRecord): boolean =>
    Math.floor(toMillisecondsSinceEpoch(observedAt) / 60_000) === minute;
  const recent = daoMechSockEvent.get.writtenSince({
    ...ref,
    since: asIsoTimeStamp(new Date(minute * 60_000)),
  });
  const { events } = daoMechSockEvent.get.open(ref);
  return {
    minute,
    events: recent.filter(isOfMinute).length,
    bytes: events
      .filter(isOwed)
      .reduce((sum, { line }) => sum + Buffer.byteLength(line, 'utf8'), 0),
  };
};

/** one that failed waits for a person, and takes no one's room */
const isOwed = ({ triggs }: MechSockEventRecord): boolean =>
  Object.values(triggs).some(({ status }) => status === 'kept');

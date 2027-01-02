import {
  asIsoTimeStamp,
  type IsoTimeStamp,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type {
  MechSockEventAtTrigg,
  MechSockEventRecord,
  MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';

import { getAllMechSockEventAtTriggs } from './getAllMechSockEventAtTriggs';
import { isMechSockEventOwed } from './isMechSockEventOwed';
import { isMechSockTriggMatched } from './isMechSockTriggMatched';

/**
 * .what = an event, and what each of its triggs has made of it
 */
export interface MechSockEventSeen {
  event: MechSockEventRecord;
  triggs: {
    trigg8: string;

    /** null for a trigg that is gone, and that no record names */
    skill: string | null;
    at: MechSockEventAtTrigg;

    /** its last invocation that had this event; null where none did, or the ledger has it no more */
    last: MechInvocationRecord | null;
  }[];
}

/**
 * .what = how much one recipient of a sock was sent, and how much of it isn't done
 */
export interface MechSockRecipientSeen {
  clone: string | null;
  events: number;

  /** events that some trigg has yet to run */
  kept: number;

  /** events that no trigg has yet to run, that some trigg gave up on, and that no one has dropped */
  failed: number;

  /** what of its room is taken by those that are kept */
  bytes: number;
}

/**
 * .what = the latest events of a sock, or one by its exid, for each recipient or for one
 * .why = whoever feeds it, or cures its skill, asks what became of an event (F171, F186)
 *
 * .note = the latest by when it was last changed, so one that was just served is first
 * .note = `counts` are of all, however few are listed. what is done is counted by its file, and never read
 */
export const getAllMechSockEventsSeen = async (
  input: {
    trigg: MechSockRecipientRef['trigg'];

    /** one recipient alone; null for each that was ever sent an event */
    recipient: MechSockRecipientRef | null;
    pick: {
      exid: string | null;

      /** a regex, read as a trigg's filter is */
      kind: string | null;
      status: 'failed' | null;
    };
    most: number;
    now: IsoTimeStamp;
  },
  context: Pick<ContextMechSock, 'places'>,
): Promise<{
  events: MechSockEventSeen[];
  recipients: MechSockRecipientSeen[];
}> => {
  const { trigg, recipient, pick, most, now } = input;
  const { tree } = context.places;
  const refs = recipient
    ? [recipient]
    : daoMechSockEvent.get.recipients({ tree: tree.tree, trigg });

  // the ones that are asked for
  const isWanted = (event: MechSockEventRecord): boolean =>
    (pick.exid === null || event.exid === pick.exid) &&
    isMechSockTriggMatched({ kind: event.kind, filter: pick.kind }) &&
    (pick.status === null || isFailed(event));
  const found = refs
    .flatMap((ref) => {
      const of = { tree: tree.tree, ...ref };
      if (pick.exid === null)
        return daoMechSockEvent.get.latest({ ...of, most, isWanted });
      const event = daoMechSockEvent.get.one({ ...of, exid: pick.exid });
      return event && isWanted(event)
        ? [{ event, writtenAt: asIsoTimeStamp(new Date(0)) }]
        : [];
    })
    .sort(
      (a, b) =>
        toMillisecondsSinceEpoch(b.writtenAt) -
        toMillisecondsSinceEpoch(a.writtenAt),
    )
    .slice(0, most)
    .flatMap(({ event }) => [event]);

  // the last invocation of each
  const slugs = new Set(
    found.flatMap((event) =>
      Object.values(event.triggs).flatMap(({ invocation }) =>
        invocation === null ? [] : [invocation],
      ),
    ),
  );
  const records: MechInvocationRecord[] = [];
  const [first] = found
    .flatMap(({ observedAt }) => [observedAt])
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  if (first && slugs.size > 0)
    await daoMechLedger.get.all(
      { since: first, until: now, scope: { kind: 'tree', ...tree } },
      (record) => {
        if (record.kind === 'invocation' && slugs.has(record.slug))
          records.push(record);
      },
    );
  const getOneLast = (at: MechSockEventAtTrigg): MechInvocationRecord | null =>
    records.find(({ slug }) => slug === at.invocation) ?? null;
  const installed = getAllMechUnitsInstalled(tree).flatMap(
    ({ triggs }) => triggs,
  );
  return {
    events: found.flatMap((event) => [
      {
        event,
        triggs: getAllMechSockEventAtTriggs({
          event,
          skillOf: ({ trigg8, at }) =>
            installed.find((one) => one.trigg8 === trigg8)?.skill ??
            getOneLast(at)?.invoked.skill ??
            null,
        }).flatMap((one) => [{ ...one, last: getOneLast(one.at) }]),
      },
    ]),
    recipients: refs.flatMap((ref) => [
      getOneRecipientSeen({ ref }, { tree: tree.tree }),
    ]),
  };
};

const getOneRecipientSeen = (
  input: { ref: MechSockRecipientRef },
  context: { tree: string },
): MechSockRecipientSeen => {
  const of = { tree: context.tree, ...input.ref };
  const open = daoMechSockEvent.get.open(of).events;
  const kept = open.filter((event) => isMechSockEventOwed({ event }));
  return {
    clone: input.ref.clone,
    events: daoMechSockEvent.get.files(of).length,
    kept: kept.length,
    failed: open.length - kept.length,

    // by its line alone, as the limit counts it when an event is let in
    bytes: kept.reduce(
      (sum, { line }) => sum + Buffer.byteLength(line, 'utf8'),
      0,
    ),
  };
};

/** did some trigg give up on it, with no one who chose to be told of it no more? */
const isFailed = (event: MechSockEventRecord): boolean =>
  event.dropped === null &&
  Object.values(event.triggs).some(({ status }) => status === 'failed');

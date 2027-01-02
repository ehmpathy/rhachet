import type { IsoTimeStamp } from 'iso-time';

import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { asMechQuarantineDir } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineDir';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import {
  type MechLedgerCheck,
  setMechLedgerRecord,
} from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { setMechQuarantineRecorded } from '@src/domain.operations/mech/ledger/setMechQuarantineRecorded';
import { asMechLossText } from '@src/domain.operations/mech/text/asMechLossText';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';
import { getHomeDir } from '@src/infra/getHomeDir';

import { join } from 'node:path';
import {
  type MechStrikeSettled,
  setMechBudgetStrike,
} from './setMechBudgetStrike';

/**
 * .what = what came of a strike that was owed
 *
 * .note = `lost`: the disk would not take it
 */
export type MechStrikePaid =
  | MechStrikeSettled
  | { kind: 'lost'; dir: string; cause: string };

/**
 * .what = pay what is owed of one invocation, or of one breach of a box: its strike, its record, and that of
 *   the quarantine, where this strike set one; and what the disk would not take, left for the next stop
 * .why = both are paid alike, so a full disk is told of for a keeper as it is for a call (`[i009]`)
 *
 * .note = all that was lost is one notice, since a notice has one file per skill: a second would be written
 *   over the first
 * .note = a write that the disk refused is never thrown. any other fault is, so that whoever asked tries again
 */
export const setMechStrikeRecorded = async (
  input: {
    skill: string;
    trigg: string;

    /** the clone it was for, where it was an event of that clone alone; else null, for all */
    clone: string | null;

    /** null where none is owed */
    strike: MechBudgetStrike | null;

    /** its record, once it is known what came of the strike */
    asRecord: (paid: MechStrikePaid | null) => MechLedgerRecord;
    now: IsoTimeStamp;
  },
  context: { tree: MechTreeDir },
): Promise<{
  strike: MechStrikePaid | null;
  check: MechLedgerCheck;

  /** in words, each null where naught was lost */
  losses: { ofStrike: string | null; ofRecord: string | null };
}> => {
  const { skill, trigg, clone, strike, now } = input;
  const { tree, dir } = context.tree;

  // the strike, and at the third the marker
  const dirOfStrikes = asMechQuarantineDir({ place: { kind: 'tree', tree } });
  const paid: MechStrikePaid | null = strike
    ? await setMechBudgetStrike(
        { skill, trigg, clone, strike, now },
        context,
      ).catch((error: unknown) => {
        const cause = asDiskRefusalOrNull({ error });
        if (cause === null) throw error;
        return { kind: 'lost', dir: dirOfStrikes, cause } as const;
      })
    : null;

  // the records
  const own = setRecordOrLoss({ now, record: input.asRecord(paid) });
  const quarantine =
    paid?.kind === 'counted' && paid.quarantine?.by === 'this'
      ? paid.quarantine
      : null;
  const ofOrder = quarantine
    ? await setMechQuarantineRecorded(
        {
          act: 'struck',
          order: quarantine.order,
          ...quarantine.order.set,
          now,
        },
        context,
      )
    : null;

  // what was lost, in words
  const asText = (
    what: 'strike' | 'quarantine' | 'record',
    at: string,
    cause: string | null,
  ): string | null =>
    cause === null ? null : asMechLossText({ skill, what, dir: at, cause });
  const losses = {
    ofStrike:
      paid?.kind === 'lost'
        ? asText('strike', paid.dir, paid.cause)
        : quarantine?.marker.kind === 'unwritten'
          ? asText('quarantine', dirOfStrikes, quarantine.marker.cause)
          : null,
    ofRecord: asText(
      'record',
      join(getHomeDir(), '.rhachet/ledger'),
      own.lost ?? ofOrder?.lost ?? null,
    ),
  };

  // a hook, a cron, a sock, and a box have no one who reads it now, so the next stop tells it
  const text = [losses.ofStrike ?? '', losses.ofRecord ?? ''].join('');
  if (text)
    daoMechNotice.set({
      place: { tree, runtime: dir },
      notice: { kind: 'write-lost', occurredAt: now, skill, text },
    });
  return { strike: paid, check: own.check, losses };
};

const setRecordOrLoss = (
  input: Parameters<typeof setMechLedgerRecord>[0],
): { check: MechLedgerCheck; lost: string | null } => {
  try {
    return { ...setMechLedgerRecord(input), lost: null };
  } catch (error) {
    const lost = asDiskRefusalOrNull({ error });
    if (lost === null) throw error;
    return { check: 'not-due', lost };
  }
};

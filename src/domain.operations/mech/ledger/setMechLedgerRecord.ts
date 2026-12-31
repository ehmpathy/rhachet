import type { IsoTimeStamp } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

/** whether the ledger's own size is to be looked at now */
export type MechLedgerCheck = 'due' | 'not-due';

const CHECK_EVERY = asQuantCount({
  quant: MECH_BUILTIN_LIMITS.ledger.ledgerCheckEvery,
});

/**
 * .what = one record more on the box's ledger, and whether its size is due for a look
 * .why = a look at each append would cost every invocation a read of the dir. so it is due as a day's file
 *   begins, and as that file grows by one more part
 */
export const setMechLedgerRecord = (input: {
  record: MechLedgerRecord;
  now: IsoTimeStamp;
}): { check: MechLedgerCheck } => {
  const { before, after } = daoMechLedger.append(input).bytes;
  const isPast =
    Math.floor(after / CHECK_EVERY) > Math.floor(before / CHECK_EVERY);
  return { check: before === 0 || isPast ? 'due' : 'not-due' };
};

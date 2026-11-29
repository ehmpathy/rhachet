import { DomainLiteral } from 'domain-objects';
import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = the way a priced rule met one event, beyond a plain run
 *
 * - `skipped`   = its `fits:` regex ruled the payload out; no process
 * - `deny`      = its `deny:` text blocked the call; no process
 * - `malformed` = its manifest rule could not be read, and was skipped alone
 * - `timeout`   = it ran past its timeout, and the dispatcher ended it
 * - `quarantined` = its marker benched it; no process
 */
export type MechLedgerEntryCut =
  | 'skipped'
  | 'deny'
  | 'malformed'
  | 'timeout'
  | 'quarantined';

/**
 * .what = one entry of a clone's run ledger: how one priced rule met one event
 * .why = the dispatcher appends these (`bin/hooks.dispatch.sh`); the `roles mech` verbs read
 *   them to grade each line against what its hook spent
 *
 * .note = `mech` is `<repo>.<role>.<line name>`, as the dispatcher writes it (`asMechLedgerKey`)
 * .note = `at` is the event's instant; the day file has it as epoch seconds, cast at the read
 * .note = `cpu` and `wall` are ms, -1 where unmeasured (wall on bash < 5)
 * .note = `load1` is the box's one-minute load at the event, -1 where unread
 * .note = `cut` is null for a plain run
 */
export interface MechLedgerEntry {
  mech: string;
  at: IsoTimeStamp;
  event: string;
  exit: number;
  cpu: number;
  wall: number;
  delegated: boolean;
  struck: boolean;
  load1: number;
  cut: MechLedgerEntryCut | null;
}

export class MechLedgerEntry
  extends DomainLiteral<MechLedgerEntry>
  implements MechLedgerEntry {}

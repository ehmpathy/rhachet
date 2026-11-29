import type { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

/**
 * .what = the ledger entries of one event
 * .why = a unit's entries carry two units under one key: a stop entry's cpu is the total of a run,
 *   a poll entry's cpu is a rate. each is judged against its own bound, so a judge of one event
 *   reads only that event's entries: a daemon's restart total never strikes its per-minute bound,
 *   and its polls never dilute the share its stops are judged by
 */
export const asMechLedgerEntriesOfEvent = (input: {
  entries: MechLedgerEntry[];
  event: string;
}): MechLedgerEntry[] =>
  input.entries.filter((entry) => entry.event === input.event);

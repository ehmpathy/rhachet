import { asIsoTimeStamp } from 'iso-time';

import {
  MechLedgerEntry,
  type MechLedgerEntryCut,
} from '@src/domain.objects/MechLedgerEntry';

const CUTS: MechLedgerEntryCut[] = [
  'skipped',
  'deny',
  'malformed',
  'timeout',
  'quarantined',
];

/**
 * .what = a number field of a parsed entry, or null where absent or not a finite number
 */
const asNumberOf = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * .what = one line of a ledger day file as a MechLedgerEntry, or null where it is no entry
 * .why = the ledger is a lens: a torn or foreign line is counted by its reader, never thrown
 *
 * .note = the dispatcher marks a fits skip `"skipped":1` and any other way as `"cut":"<name>"`
 */
export const asMechLedgerEntryOfJsonLine = (input: {
  line: string;
}): MechLedgerEntry | null => {
  // parse the line; a line that is no json object is no entry
  const parsed = ((): Record<string, unknown> | null => {
    try {
      const value: unknown = JSON.parse(input.line);
      return value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
  })();
  if (!parsed) return null;

  // the fields every entry carries
  const at = asNumberOf(parsed.at);
  const exit = asNumberOf(parsed.exit);
  const cpu = asNumberOf(parsed.cpu);
  const wall = asNumberOf(parsed.wall);
  if (typeof parsed.mech !== 'string' || !parsed.mech) return null;
  if (at === null || exit === null || cpu === null || wall === null)
    return null;

  // the way it met the event
  const cutNamed = CUTS.find((cut) => cut === parsed.cut) ?? null;
  const cut: MechLedgerEntryCut | null =
    parsed.skipped === 1 ? 'skipped' : cutNamed;

  return new MechLedgerEntry({
    mech: parsed.mech,
    at: asIsoTimeStamp(new Date(at * 1000)),
    event: typeof parsed.event === 'string' ? parsed.event : '',
    exit,
    cpu,
    wall,
    delegated: parsed.delegated === 1,
    struck: parsed.struck === 1,
    load1: asNumberOf(parsed.load1) ?? -1,
    cut,
  });
};

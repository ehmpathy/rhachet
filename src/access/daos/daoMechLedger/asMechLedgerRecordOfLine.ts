import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

const KINDS: Record<MechLedgerRecord['kind'], string[]> = {
  invocation: ['slug', 'invoked', 'invoker', 'outcome'],
  'keeper-stop': ['slug', 'invoked'],
  quarantine: ['act', 'order', 'by'],
  upkeep: ['task', 'overhead'],
  'ticks-missed': ['invoked', 'missed', 'cause'],
  'event-refused': ['trigg', 'cause'],
};
const FIELDS_OF_EACH = ['occurredAt', 'observedAt', 'tree'];

/**
 * .what = one line of the ledger → its record; null for one that was cut short, or of a kind we don't know
 *
 * .note = its kind, and the fields that kind can't be without, are all that is asked. each writer is ours,
 *   and a ledger of a GiB is read a line at a time, so a look at every field would cost a reader seconds
 * .note = a line that a full disk cut short has no end of its own, so the next record is on that same line,
 *   behind it. it is whole, and is read from where it begins
 */
export const asMechLedgerRecordOfLine = (input: {
  line: string;
}): MechLedgerRecord | null => {
  let at = 0;
  while (at !== -1) {
    const value = asJsonParsedOrNull({ content: input.line.slice(at) });
    if (isMechLedgerRecord(value)) return value;
    if (value !== null) return null;
    at = input.line.indexOf(RECORD_BEGINS, at + 1);
  }
  return null;
};

/** how each writer begins a record */
const RECORD_BEGINS = '{"kind":"';

const isMechLedgerRecord = (value: unknown): value is MechLedgerRecord => {
  if (typeof value !== 'object' || value === null || !('kind' in value))
    return false;
  const fields = Object.entries(KINDS).find(
    ([kind]) => kind === value.kind,
  )?.[1];
  if (!fields) return false;
  return [...FIELDS_OF_EACH, ...fields].every((field) => field in value);
};

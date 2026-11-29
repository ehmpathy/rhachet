import { asMechLedgerKey } from './asMechLedgerKey';
import { MECH_RECORD_HEAD } from './asMechRecordText';

/**
 * .what = one priced rule, as the compiled record names it
 *
 * .note = `cpu` and `wall` are the line's ms bounds, null where the line declares none
 * .note = `breach` is the line's resolved trip gate (its own, else its file's, else 3 in 1h);
 *   null where the record predates it, and the trip then reads the stock gate
 */
export interface MechRecordLine {
  key: string;
  author: string;
  command: string;
  lineName: string;
  safety: boolean;
  cpu: number | null;
  wall: number | null;
  breach: { runs: number; windowS: number } | null;
}

/**
 * .what = the breach of a record entry, or null where either field is absent
 */
const asBreachOfFields = (input: {
  runs: string | null;
  windowS: string | null;
}): MechRecordLine['breach'] => {
  const runs = asBoundOfField(input.runs);
  const windowS = asBoundOfField(input.windowS);
  return runs !== null && windowS !== null ? { runs, windowS } : null;
};

/**
 * .what = a whole-number field of the record, or null where empty
 */
const asBoundOfField = (field: string | null): number | null =>
  field && /^\d+$/.test(field) ? Number(field) : null;

/**
 * .what = the priced rules of a compiled record, each with its ledger key and its bounds
 * .why = the `roles mech` verbs grade the lines the dispatcher actually reads, never a yaml
 *   the last init has not compiled yet
 *
 * .note = fields per entry: author · command · line name · fits · deny · safety · cpu · wall ·
 *   source · breach runs · breach window seconds
 * .note = a record of another head, or none, reads as no lines
 */
export const asMechRecordLines = (input: {
  recordText: string | null;
}): MechRecordLine[] => {
  if (!input.recordText || !input.recordText.startsWith(MECH_RECORD_HEAD))
    return [];
  return input.recordText
    .split('\n')
    .filter((line) => line.length && !line.startsWith('#'))
    .flatMap((line) => {
      // each field, or null where the entry is cut short
      const fields = line.split('\x1f');
      const fieldAt = (index: number): string | null => fields[index] ?? null;
      const author = fieldAt(0);
      const command = fieldAt(1);
      const lineName = fieldAt(2);
      const safety = fieldAt(5);
      const cpu = fieldAt(6);
      const wall = fieldAt(7);
      const breachRuns = fieldAt(9);
      const breachWindowS = fieldAt(10);
      if (!author || !lineName) return [];
      return [
        {
          key: asMechLedgerKey({ author, lineName }),
          author,
          command: command ?? '',
          lineName,
          safety: safety === '1',
          cpu: asBoundOfField(cpu),
          wall: asBoundOfField(wall),
          breach: asBreachOfFields({
            runs: breachRuns,
            windowS: breachWindowS,
          }),
        },
      ];
    });
};

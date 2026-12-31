import { MECH_RECORD_SIZES } from '@src/domain.objects/mech/MECH_RECORD_SIZES';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

import { asMechRecordTextWeight } from './asMechRecordTextWeight';

/**
 * .what = a text of a ledger record, within the most that its field may weigh
 * .why = a record is one append of at most 4096 bytes, so that it lands whole beside a peer's (F315)
 *
 * .note = it is weighed as json has it, its quotes left out. a longer one is cut between two letters, and
 *   ends in `…`. the gate does the same, in `json.rs`
 */
export const asMechRecordText = (input: {
  text: string;
  of: Exclude<keyof typeof MECH_RECORD_SIZES, 'tree'>;
}): string => {
  const { text } = input;
  const most = asQuantCount({ quant: MECH_RECORD_SIZES[input.of] });
  if (asMechRecordTextWeight({ text }) <= most) return text;

  // .note = deliberate mutation: letter by letter, till one more would be too many
  let kept = '';
  let weight = asMechRecordTextWeight({ text: '…' });
  for (const letter of text) {
    weight += asMechRecordTextWeight({ text: letter });
    if (weight > most) break;
    kept += letter;
  }
  return `${kept}…`;
};

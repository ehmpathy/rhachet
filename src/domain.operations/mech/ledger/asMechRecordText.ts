import { MECH_RECORD_SIZES } from '@src/domain.objects/mech/MECH_RECORD_SIZES';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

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
  const most = asQuantCount({ quant: MECH_RECORD_SIZES[input.of] });
  if (weightOf(input.text) <= most) return input.text;
  let kept = '';
  let weight = weightOf('…');
  for (const letter of input.text) {
    weight += weightOf(letter);
    if (weight > most) break;
    kept += letter;
  }
  return `${kept}…`;
};

/**
 * .what = a worktree as a record names it: by its path, or by its eight letters where that is too long
 *
 * .note = never cut, since a part of a path names no worktree
 */
export const asMechRecordTree = (input: {
  tree: string;
  tree8: string;
}): string =>
  weightOf(input.tree) <= asQuantCount({ quant: MECH_RECORD_SIZES.tree })
    ? input.tree
    : input.tree8;

const weightOf = (text: string): number =>
  Buffer.byteLength(JSON.stringify(text), 'utf8') - 2;

import { isMechNamedByHash } from '@src/domain.operations/mech/address/isMechNamedByHash';
import { asMechRecordText } from '@src/domain.operations/mech/ledger/asMechRecordText';

/**
 * .what = the command beside its hash, as a line; none for an address that says by itself what it runs, or where no one
 *   knows the command any more
 * .why = whoever is told to cure a hook has to know which one it is (F298)
 *
 * .note = it is on one line, and as long as the ledger has it at the most
 */
export const asMechCallLines = (input: {
  /** whose it is, by its address; null for every skill */
  skill: string | null;
  call: string | null;
}): string[] => {
  const { skill, call } = input;
  if (skill === null || call === null) return [];
  if (!isMechNamedByHash({ address: skill })) return [];
  const text = call.trim().replace(/\s*\n\s*/g, ' ');
  return [`its call = ${asMechRecordText({ text, of: 'invoke' })}`];
};

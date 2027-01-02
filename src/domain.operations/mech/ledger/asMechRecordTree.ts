import { MECH_RECORD_SIZES } from '@src/domain.objects/mech/MECH_RECORD_SIZES';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

import { asMechRecordTextWeight } from './asMechRecordTextWeight';

/**
 * .what = a worktree as a record names it: by its path, or by its eight letters where that is too long
 * .why = a record is one append of at most 4096 bytes, and a path may be longer than that by itself (F315)
 *
 * .note = never cut, since a part of a path names no worktree
 */
export const asMechRecordTree = (input: {
  tree: string;
  tree8: string;
}): string =>
  asMechRecordTextWeight({ text: input.tree }) <=
  asQuantCount({ quant: MECH_RECORD_SIZES.tree })
    ? input.tree
    : input.tree8;

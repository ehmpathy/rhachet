import type { MechBudgetValues } from '@src/domain.objects/mech/MechBudgetKey';
import { asMechTreeLine } from '@src/domain.operations/mech/tree/asMechTreeLine';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

/**
 * .what = the keys that systemd keeps on a slice
 *
 * .note = `proc.depth` is on a keeper's box alone: it is never a sum
 */
export type MechSliceLimits = Pick<
  MechBudgetValues,
  'iron.ram.size' | 'iron.cpu.rate' | 'proc.depth'
>;

/**
 * .what = the drop-in of a slice: its limits, its words, and the worktree it is of
 * .why = systemd puts back what a slice's own files say, so a limit is written there and nowhere else. and
 *   with no unit file, only this, a slice can still be shut by a mask
 *
 * .note = a box may have one task more than its key allows: that one is how a breach is seen (F329)
 */
export const asMechSliceText = (input: {
  tree: string;
  words: string;
  limits: MechSliceLimits;
}): string => {
  const { limits } = input;
  const [ram, rate, depth] = [
    limits['iron.ram.size'],
    limits['iron.cpu.rate'],
    limits['proc.depth'],
  ];
  return [
    '[Unit]',
    `Description=${asDescription(input.words)}`,
    '',
    '[Slice]',

    // the weight that each node has anyhow. with no word of cpu here, systemd would leave the last quota in
    // the kernel once that is lifted, for as long as an invocation below has a rate of its own
    'CPUWeight=100',

    // with swap left on, the kernel would move what is past the limit to disk, and the box would thrash
    ...(ram
      ? [`MemoryMax=${asQuantCount({ quant: ram })}`, 'MemorySwapMax=0']
      : []),
    ...(rate ? [`CPUQuota=${asPercent(asQuantCount({ quant: rate }))}`] : []),
    ...(depth ? [`TasksMax=${asQuantCount({ quant: depth }) + 1}`] : []),
    '',
    '[X-Rhachet]',
    asMechTreeLine({ tree: input.tree }),
    '',
  ].join('\n');
};

/** systemd reads two decimals, and naught below the first of those is a rate it can keep */
const asPercent = (cores: number): string =>
  `${Math.max(0.01, Math.round(cores * 10_000) / 100)}%`;

/** a `%` opens a word of systemd's own there, and a line break ends the line */
const asDescription = (words: string): string =>
  words.replace(/\s+/g, ' ').replace(/%/g, '%%').replace(/\\/g, '/');

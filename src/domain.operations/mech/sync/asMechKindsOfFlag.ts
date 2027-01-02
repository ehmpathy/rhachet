import { ConstraintError } from 'helpful-errors';

import type { MechUnitKind } from '@src/domain.objects/mech/MechTriggInstalled';

const WORDS = ['hooks', 'crons', 'socks'];

/**
 * .what = which kinds one init is for, by its `--mechs`
 */
export interface MechKindsAsked {
  /** the kinds of unit that are to be touched: null → all of them, and none of them for `hooks` alone */
  named: MechUnitKind[] | null;

  /** the kinds of unit that no init installs from here on, till one names it */
  leftOut: MechUnitKind[];

  /** whether hooks were asked to be left out, which they never are (F250) */
  hooks: 'kept' | 'kept-though-asked-out';
}

/**
 * .what = the words of `--mechs`, and what was left out before → what this init is for, and what is left out now
 * .why = `crons` has a kind back, `-crons` takes it out, and neither says aught of the other kind (F225)
 */
export const asMechKindsOfFlag = (input: {
  /** null where the flag wasn't given */
  flag: string | null;
  leftOut: MechUnitKind[];
}): MechKindsAsked => {
  const { flag, leftOut } = input;
  if (flag === null) return { named: null, leftOut, hooks: 'kept' };
  const words = flag.split(/[\s,]+/).filter((word) => word !== '');
  const unknown = words.filter(
    (word) => !WORDS.includes(word.replace(/^[-+]/, '')),
  );
  if (words.length === 0 || unknown.length > 0)
    throw new ConstraintError(
      unknown.length > 0
        ? `--mechs has no kind named ${Array.from(unknown, (word) => `"${word}"`).join(', ')}`
        : '--mechs names no kind',
      {
        mechs: flag,
        hint: 'name kinds by hooks, crons, socks, with a comma between them; -crons leaves crons out, and crons has them back',
      },
    );

  const kinds = ['cron', 'sock'] as const;
  const isOut = (kind: MechUnitKind): boolean => words.includes(`-${kind}s`);
  const isIn = (kind: MechUnitKind): boolean =>
    !isOut(kind) && (words.includes(`${kind}s`) || words.includes(`+${kind}s`));
  return {
    // one that is taken out alone still leaves each other kind to be done
    named: words.some((word) => !word.startsWith('-'))
      ? kinds.filter((kind) => isIn(kind) || isOut(kind))
      : null,
    leftOut: kinds.filter(
      (kind) => isOut(kind) || (leftOut.includes(kind) && !isIn(kind)),
    ),
    hooks: words.includes('-hooks') ? 'kept-though-asked-out' : 'kept',
  };
};

import {
  type IsoDuration,
  subDuration,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { asMechQuarantineOrderPath } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineOrderPath';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { isMechBudgetStrike } from './isMechBudgetStrike';

/**
 * .what = whose strikes: a skill on a trigg, in one worktree
 */
export interface MechStrikesOf {
  tree: string;
  reach: Omit<MechQuarantineReach, 'tree'>;
}

/**
 * .what = the strikes of a skill on a trigg, a json line each, beside its marker
 * .why = a file of their own, so a ledger may drop its old days and lose no strike (`[i014]`)
 *
 * .note = it takes no lock: whoever changes a strike has that skill's
 * .note = a line that is no strike of ours is passed over, and goes with the next change
 */
export const daoMechBudgetStrikes = {
  /**
   * .what = each strike that is there, the oldest first
   */
  get: (input: MechStrikesOf): MechBudgetStrike[] =>
    (getFileContentOrNull({ path: asPath(input) }) ?? '')
      .split('\n')
      .flatMap((line) => {
        const value = asJsonParsedOrNull({ content: line });
        return isMechBudgetStrike(value) ? [value] : [];
      })
      .sort(byTime),

  /**
   * .what = add one, and drop each further back from the newest than the window
   * .why = what is left is what counts, so the file never grows past a few lines
   *
   * .note = none is added for a record that has one: an invocation may be settled twice (`[i008]`)
   */
  append: (
    input: MechStrikesOf & { strike: MechBudgetStrike; window: IsoDuration },
  ): MechBudgetStrike[] => {
    const found = daoMechBudgetStrikes.get(input);
    const all = found.some((one) => one.record === input.strike.record)
      ? found
      : [...found, input.strike].sort(byTime);
    const newest = all.at(-1) ?? input.strike;
    const since = toMillisecondsSinceEpoch(
      subDuration(newest.occurredAt, input.window),
    );
    const kept = all.filter(
      (one) => toMillisecondsSinceEpoch(one.occurredAt) >= since,
    );
    setFileAtomic(
      {
        path: asPath(input),
        content: kept.flatMap((one) => [`${JSON.stringify(one)}\n`]).join(''),
      },
      { mode: 0o600 },
    );
    return kept;
  },

  /**
   * .what = clear them all, as a lift does
   */
  del: (input: MechStrikesOf): void => delFileSync({ path: asPath(input) }),
};

const asPath = (input: MechStrikesOf): string =>
  asMechQuarantineOrderPath({
    place: { kind: 'tree', tree: input.tree },
    reach: input.reach,
    file: 'strikes',
  });

/** by the moment, never by its text: one on a whole second has no milliseconds, and sorts after the rest of it */
const byTime = (a: MechBudgetStrike, b: MechBudgetStrike): number =>
  toMillisecondsSinceEpoch(a.occurredAt) -
  toMillisecondsSinceEpoch(b.occurredAt);

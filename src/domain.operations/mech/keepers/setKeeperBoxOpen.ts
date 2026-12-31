import type { ContextKeeper } from './genContextKeeper';
import { setKeeperBoxOpenWithinLock } from './setKeeperBoxOpenWithinLock';
import { withKeeperBox } from './withKeeperBox';

/**
 * .what = let the box of a keeper be filled again, as its quarantine is lifted; null where the skill is no keeper
 */
export const setKeeperBoxOpen = (
  input: { skill: string },
  context: ContextKeeper,
): Promise<{ box: 'opened' | 'as-it-was' } | null> =>
  withKeeperBox(input, context, ({ slice }) =>
    setKeeperBoxOpenWithinLock({ slice }, context),
  );

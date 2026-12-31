import type { ContextMechKeeper } from './genContextMechKeeper';
import { setMechKeeperBoxOpenWithinLock } from './setMechKeeperBoxOpenWithinLock';
import { withMechKeeperBox } from './withMechKeeperBox';

/**
 * .what = let the box of a keeper be filled again, as its quarantine is lifted; null where the skill is no keeper
 */
export const setMechKeeperBoxOpen = (
  input: { skill: string },
  context: ContextMechKeeper,
): Promise<{ box: 'opened' | 'as-it-was' } | null> =>
  withMechKeeperBox(input, context, ({ slice }) =>
    setMechKeeperBoxOpenWithinLock({ slice }, context),
  );

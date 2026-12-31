import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import type { MechUnitKind } from './MechTriggInstalled';

/**
 * .what = a cron or a sock as a role's file declares it now, with the skill that its call leads to
 * .why = what is installed is asked of these: which one is it, and what does it run today?
 */
export interface MechTriggDeclared {
  /** its address, as `sock://github.events` */
  trigg: string;
  kind: MechUnitKind;
  role: RoleLinkRef;

  /** the address of what it runs */
  skill: string;
  source: string;
  invoke: string;

  /** a regex over an event's kind; null where it takes each one, and for a cron */
  filter: string | null;

  /** how many events one invocation takes at most; null for a cron, whose tick is always one */
  eventsMost: number | null;
}

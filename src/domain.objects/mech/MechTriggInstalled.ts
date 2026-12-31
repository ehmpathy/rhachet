import { DomainEntity } from 'domain-objects';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';

/**
 * .what = the kinds of trigg that systemd wakes us for. a hook is the brain's to call
 */
export type MechUnitKind = Exclude<RoleTriggKind, 'hook'>;

/**
 * .what = a cron or a sock as a unit names it: whose it is, what it runs, and how it was declared as it was installed
 * .why = a unit outlives the file it was declared in, for a while or for good. so it says by itself what it is
 *   of, and a commit from before that declaration takes naught away (F266)
 *
 * .note = its hashes tell an edit from none. what it runs is read from the file at each wake, and never from here
 */
export interface MechTriggInstalled {
  /** its name for as long as it is installed: eight hex, drawn as it is, and never another's */
  trigg8: string;

  /** its address, as `cron://PT1H` */
  trigg: string;
  kind: MechUnitKind;
  role: RoleLinkRef;

  /** the address of what it runs */
  skill: string;

  /** a hash of its source and its call */
  call8: string;

  /** a hash of the filter it was installed with; null for a cron, which has none to edit */
  filter8: string | null;

  /** who carried its role then: the worktree itself, or a clone alone */
  carrier: 'tree' | 'clone';
}
export class MechTriggInstalled
  extends DomainEntity<MechTriggInstalled>
  implements MechTriggInstalled
{
  public static unique = ['trigg8'] as const;
}

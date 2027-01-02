import { DomainLiteral } from 'domain-objects';
import type { IsoTimeStampRange } from 'iso-time';

import type { MechInvoker } from './MechInvocationRecord';

/**
 * .what = the reminder of one quarantine, quiet in one worktree for a while
 *
 * .note = it lets naught run: the skill is as quarantined as before
 */
export interface MechQuarantineSnooze {
  range: IsoTimeStampRange;
  by: MechInvoker;
  reason: string;
}
export class MechQuarantineSnooze
  extends DomainLiteral<MechQuarantineSnooze>
  implements MechQuarantineSnooze {}

import { DomainLiteral } from 'domain-objects';
import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = a pin on one clone's brain: the choice it holds, since when, and who set it
 * .why =
 *   - a seat owner pins a clone's brain so no later caller (a `clone say`, a hook, a peer
 *     clone, or the clone itself) can move it.
 *     while a pin is present, every `/model` aimed at that clone is refused
 *   - the pin is per clone (one seat), never per actor: it derives from the seat, not
 *     from `{ brain, roles }` (rule.forbid.per-clone-config)
 *
 * .note = present ⟺ pinned. the record lives at `clones/serial=<uuid>/brain.pin.json`,
 *   beside `identity.json`, which holds durable identity only
 * .note = `choice` is the value rhachet last SENT as `/model <choice>`. rhachet cannot
 *   read which model a live brain-cli runs, so this is never a claim about the brain
 */
export interface CloneBrainPin {
  /**
   * .what = the brain choice the pin holds, as given to `/model`
   */
  choice: string;

  /**
   * .what = when the pin was set
   */
  since: IsoTimeStamp;

  /**
   * .what = who set the pin: a clone address (`@:<slug|serial>`), or `human` from a plain shell
   */
  by: string;
}

export class CloneBrainPin
  extends DomainLiteral<CloneBrainPin>
  implements CloneBrainPin {}

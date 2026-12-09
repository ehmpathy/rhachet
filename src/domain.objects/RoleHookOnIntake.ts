import { DomainLiteral } from 'domain-objects';
import type { IsoDuration } from 'iso-time';

/**
 * .what = one consumer of a clone's human intake, declared by a role
 * .why = a role that acts on what the human said declares a consumer in place of an `onTalk` hook: the
 *   dispatcher runs it at Stop, only when the intake keeps records past its cursor, with those records on
 *   stdin. no per-prompt process, and the cost per stop stays flat
 *
 * .note = `slug` is the cursor key (`cursor.<slug>`): stable across command edits, and unique per role
 * .note = exit 0 absorbs every record handed; any other exit absorbs naught, and the same records come back
 *   at the next stop. delivery is at least once, so a consumer must be idempotent
 * .note = a consumer never blocks a stop. a gate that must block one stays an `onStop` hook
 * .note = timeout format: ISO 8601 duration (e.g., "PT5S")
 */
export interface RoleHookOnIntake {
  slug: string;
  command: string;
  timeout: IsoDuration;
}

export class RoleHookOnIntake
  extends DomainLiteral<RoleHookOnIntake>
  implements RoleHookOnIntake {}

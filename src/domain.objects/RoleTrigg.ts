import { DomainEntity } from 'domain-objects';

import { MechBudget } from './mech/MechBudget';

/**
 * .what = the kinds of trigg there are
 */
export const ROLE_TRIGG_KINDS = ['hook', 'cron', 'sock'] as const;
export type RoleTriggKind = (typeof ROLE_TRIGG_KINDS)[number];

/**
 * .what = the events of the brain that a hook may be on
 */
export const ROLE_TRIGG_HOOK_SOURCES = [
  'hook://brain.onBoot',
  'hook://brain.onTool',
  'hook://brain.onStop',
  'hook://brain.onTalk',
] as const;

/**
 * .what = what runs each kind
 *
 * .note = `hook` is the address of an event of the brain; no command could print one later, so it is
 *   the address alone
 * .note = `cron` is the command that gets its ticks, `rhx get cron://<IsoDuration> --output echo`
 * .note = `sock` is the command that gets its events, `rhx get sock://<source> --output echo [--limit <n>]`
 */
export interface RoleTriggSource {
  hook: (typeof ROLE_TRIGG_HOOK_SOURCES)[number];
  cron: string;
  sock: string;
}

/**
 * .what = which events each kind runs for
 *
 * .note = `hook`: a regex over what the event names, a tool among them, and which side of a tool's
 *   call; a `when` of null is both
 * .note = `cron`: a tick has no kinds to pick from
 * .note = `sock`: a regex over the event's kind
 */
export interface RoleTriggFilter {
  hook: {
    what: string;
    when: 'before' | 'after' | null;
  } | null;
  cron: null;
  sock: {
    what: string;
  } | null;
}

/**
 * .what = what a role declares to have a skill run on its own: on an event, on a period, or on a stream
 * .why = one closed shape for all three kinds, so no kind grows a key of its own
 *
 * .note = each key is always present; one with no value is null, never absent
 */
export interface RoleTrigg<TKind extends RoleTriggKind = RoleTriggKind> {
  /**
   * .what = whose trigg it is: never written by its author, since the file it stands in says so
   */
  repo: string;
  role: string;

  /**
   * .what = which kind of trigg it is
   */
  kind: TKind;

  /**
   * .what = what runs it
   */
  source: RoleTriggSource[TKind];

  /**
   * .what = which of its source's events it runs for; null = every one
   */
  filter: RoleTriggFilter[TKind];

  /**
   * .what = the call it makes, as a human types it
   * .example = 'rhx git.pull.on-event --kind review'
   */
  invoke: string;

  /**
   * .what = the limits on its invocations; null = its skill's own, then the role's default, then the repo's
   * .note = a key set in none takes the lowest maximum; with no maximum either, it has no limit
   */
  budget: MechBudget | null;
}
export class RoleTrigg<TKind extends RoleTriggKind = RoleTriggKind>
  extends DomainEntity<RoleTrigg<TKind>>
  implements RoleTrigg<TKind>
{
  public static unique = ['repo', 'role', 'source', 'invoke'] as const;
  public static nested = { budget: MechBudget };
}

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

/**
 * .what = each kind of notice there is
 * .why = a clone's `told` file names a line's kind by it, so a rename here would tell all of them once more
 */
export const MECH_NOTICE_KIND_NAMES = [
  'quarantine-by-strikes',
  'quarantine-by-hand',
  'quarantine-unwritten',
  'fault',
  'box-cannot-wake',
  'trigg-not-installed',
  'invocation-hangs',
  'events-failed',
  'events-wait',
  'keeper-up',
  'process-outside',
  'process-left',
  'struck',
  'keeper-ended',
  'write-lost',
  'invocation-unwatched',
  'init-failed',
] as const;
export type MechNoticeKind = (typeof MECH_NOTICE_KIND_NAMES)[number];

/**
 * .what = who is to be told
 *
 * .note = `roles`: each clone that carries any of them. `ifNone` says who is, where no one here does
 */
export type MechNoticeWhose =
  | { kind: 'roles'; roles: RoleLinkRef[]; ifNone: 'no-one' | 'everyone' }
  | { kind: 'clone'; clone: string }
  | { kind: 'everyone' };

/**
 * .what = one fact that a clone, or the person at its terminal, is to be told
 * .why = each kind has a reader of its own, and all that comes after is the same for every kind
 */
export interface MechNoticeFact {
  /**
   * .what = what it is about, the same letters for as long as the fact lasts
   * .note = so no figure that moves is in it, or each stop would be refused (F257)
   */
  about: string;

  /** the word of the last who asked about it, by an `--again` or a `del`; null where no one has, or none can (F268) */
  lastAsk: string | null;
  whose: MechNoticeWhose;

  /** the brain can act on it, so its stop is refused; or only the person at the terminal can (F165) */
  to: 'brain' | 'person';

  /** `quiet`: someone snoozed it. `covered`: a peer has said the same, so its files alone go */
  stand: 'tell' | 'quiet' | 'covered';

  /** a branch under its kind's head, or a text that has a head of its own */
  said: { kind: 'node'; node: TreeNode } | { kind: 'text'; text: string };

  /** what goes once it was told; none, where the fact itself says when it is over */
  files: string[];
}

/**
 * .what = a fact, by the kind that found it
 */
export type MechNoticeFound = MechNoticeFact & { kind: MechNoticeKind };

/**
 * .what = when it is told: a boot, a turn's first stop, or a later one of that turn
 */
export type MechNoticeMoment = 'boot' | 'turn-first' | 'turn-later';

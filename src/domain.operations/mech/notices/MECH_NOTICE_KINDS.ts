import type {
  MechNoticeFact,
  MechNoticeKind,
} from '@src/domain.objects/mech/MechNoticeFact';
import { asCountText } from '@src/utils/asCountText';

import type { MechNoticeLook } from './genMechNoticeLook';
import { getAllMechNoticesOfBox } from './getAllMechNoticesOfBox';
import { getAllMechNoticesOfEventsFailed } from './getAllMechNoticesOfEventsFailed';
import { getAllMechNoticesOfEventsWait } from './getAllMechNoticesOfEventsWait';
import { getAllMechNoticesOfFaults } from './getAllMechNoticesOfFaults';
import { getAllMechNoticesOfHangs } from './getAllMechNoticesOfHangs';
import { getAllMechNoticesOfKeepers } from './getAllMechNoticesOfKeepers';
import { getAllMechNoticesOfMarks } from './getAllMechNoticesOfMarks';
import { getAllMechNoticesOfProcsLeft } from './getAllMechNoticesOfProcsLeft';
import { getAllMechNoticesOfQuarantine } from './getAllMechNoticesOfQuarantine';
import { getAllMechNoticesOfStrikes } from './getAllMechNoticesOfStrikes';
import { getAllMechNoticesOfTriggsNotInstalled } from './getAllMechNoticesOfTriggsNotInstalled';

/**
 * .what = all there is to know of one kind of notice
 */
export interface MechNoticeKindSpec {
  /** its facts here and now, each with what it is about, who is told, and its cure */
  read: (look: MechNoticeLook) => MechNoticeFact[] | Promise<MechNoticeFact[]>;

  /**
   * .what = the line above them; null where whoever saw such a fact wrote its whole text
   * .note = kinds with the same one share it, and are counted together
   */
  head: ((input: { count: number }) => string) | null;

  /**
   * .what = how often a clone is told of one that lasts
   * .note = `once` leaves no line of what was told: its own file goes instead, so one more is a new one
   */
  often: 'each-turn' | 'once-per-clone' | 'once';
}

const asHeadOfQuarantine = ({ count }: { count: number }): string =>
  `⚡ ${count} quarantined by the roles mech quarantine`;

/**
 * .what = each kind of notice, whole, in the order they are told (F289)
 * .why = a kind that had its parts in many places could lack one, and no one would see it. so whoever adds one
 *   writes its reader and its line here, and no code after that has a case for it
 *
 * .note = what a clone can mend comes first, and what only a person can, last
 */
export const MECH_NOTICE_KINDS: Record<MechNoticeKind, MechNoticeKindSpec> = {
  'quarantine-by-strikes': {
    read: (look) => getAllMechNoticesOfQuarantine({ sort: 'strikes' }, look),
    head: asHeadOfQuarantine,
    often: 'each-turn',
  },
  'quarantine-by-hand': {
    read: (look) => getAllMechNoticesOfQuarantine({ sort: 'hand' }, look),
    head: asHeadOfQuarantine,
    often: 'once-per-clone',
  },
  'quarantine-unwritten': {
    read: (look) => getAllMechNoticesOfQuarantine({ sort: 'unwritten' }, look),
    head: ({ count }) =>
      `⚡ ${count} quarantined till this box restarts, since its disk would not take the marker`,
    often: 'each-turn',
  },
  struck: {
    read: getAllMechNoticesOfStrikes,
    head: ({ count }) =>
      `⚡ ${asCountText({ count, of: 'mech' })} went past a budget, with no one there to hear of it`,
    often: 'once',
  },
  fault: {
    read: getAllMechNoticesOfFaults,
    head: ({ count }) =>
      `🪝 ${asCountText({ count, of: 'fault' })} in the manifests of the roles here`,
    often: 'each-turn',
  },
  'trigg-not-installed': {
    read: getAllMechNoticesOfTriggsNotInstalled,
    head: ({ count }) =>
      `🪝 ${asCountText({ count, of: 'trigg' })} not installed as declared`,
    often: 'each-turn',
  },
  'invocation-hangs': {
    read: getAllMechNoticesOfHangs,
    head: ({ count }) =>
      `🪝 ${asCountText({ count, of: 'invocation' })} with no end in sight`,
    often: 'each-turn',
  },
  'events-failed': {
    read: getAllMechNoticesOfEventsFailed,
    head: ({ count }) =>
      `🪝 ${asCountText({ count, of: 'sock' })} with events that failed`,
    often: 'each-turn',
  },
  'events-wait': {
    read: getAllMechNoticesOfEventsWait,
    head: ({ count }) =>
      `🪝 ${asCountText({ count, of: 'sock' })} with events that no one has served`,
    often: 'each-turn',
  },
  'init-failed': {
    read: (look) =>
      getAllMechNoticesOfMarks(
        { kind: 'init-failed', to: 'brain', goes: 'never' },
        look,
      ),
    head: null,
    often: 'each-turn',
  },
  'box-cannot-wake': {
    read: getAllMechNoticesOfBox,
    head: () => '🪝 this box and its triggs',
    often: 'each-turn',
  },
  'keeper-up': {
    read: getAllMechNoticesOfKeepers,
    head: ({ count }) => `🪝 ${asCountText({ count, of: 'keeper' })} up`,
    often: 'each-turn',
  },
  'keeper-ended': {
    read: (look) =>
      getAllMechNoticesOfMarks(
        { kind: 'keeper-ended', to: 'person', goes: 'once-told' },
        look,
      ),
    head: null,
    often: 'once',
  },
  'process-outside': {
    read: (look) =>
      getAllMechNoticesOfMarks(
        { kind: 'process-outside', to: 'person', goes: 'never' },
        look,
      ),
    head: null,
    often: 'each-turn',
  },
  'process-left': {
    read: getAllMechNoticesOfProcsLeft,
    head: ({ count }) =>
      `🪝 ${count} left alive by the shell of this clone, with no budget on ${count === 1 ? 'it' : 'them'}`,
    often: 'each-turn',
  },
  'invocation-unwatched': {
    read: (look) =>
      getAllMechNoticesOfMarks(
        { kind: 'invocation-unwatched', to: 'person', goes: 'once-told' },
        look,
      ),
    head: null,
    often: 'once',
  },
  'write-lost': {
    read: (look) =>
      getAllMechNoticesOfMarks(
        { kind: 'write-lost', to: 'person', goes: 'once-told' },
        look,
      ),
    head: null,
    often: 'once',
  },
};

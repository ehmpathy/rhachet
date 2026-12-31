import {
  MECH_SOCK_CAUSES_OF_ROOM,
  type MechSockTriggCause,
} from '@src/domain.objects/mech/MechSockEventRecord';

/**
 * .what = does an event wait for a place to free, and for naught else?
 * .why = a place that frees starts those alone. one that a bad try left behind isn't among them, or an outage
 *   would feed itself (F301)
 */
export const isMechSockCauseRoom = (input: {
  cause: MechSockTriggCause | null;
}): boolean => MECH_SOCK_CAUSES_OF_ROOM.some((one) => one === input.cause);

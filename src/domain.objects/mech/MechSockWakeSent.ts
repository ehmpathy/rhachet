/**
 * .what = why a sock is looked at, the widest last
 *
 * .note = `room`: a place freed, or an invocation it waited on is over. `event`: one more came. `ask`: someone
 *   asks that all it owes be tried once more
 */
export const MECH_SOCK_WORDS = ['room', 'event', 'ask'] as const;
export type MechSockWord = (typeof MECH_SOCK_WORDS)[number];

/**
 * .what = one line that a sock was sent, as it was meant
 */
export type MechSockWakeSent =
  | { word: 'ask' }
  | {
      word: 'event';

      /** the clone it is for, by its full serial; null where it is for the tree */
      clone: string | null;

      /** the event's own line, byte for byte */
      line: string;
    }
  | { word: 'room'; trigg8: string };

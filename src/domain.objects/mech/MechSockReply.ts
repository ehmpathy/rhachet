import type { MechSockEventRefusedRecord } from './MechSockEventRefusedRecord';

/**
 * .what = why an event was turned away
 *
 * .note = `quarantined` is each skill's own, so it is on record as an invocation of each that was refused
 */
export type MechSockRefusedCause =
  | MechSockEventRefusedRecord['cause']
  | 'quarantined';

/**
 * .what = what a sock says to one line
 *
 * .note = `kept`: ours to serve from now on. `repeat`: it was sent before. `filtered`: no one here wants it. each
 *   settles it, so its sender may forget it. `refused`: it is its sender's still
 * .note = `heard`: to a line that is no event
 */
export type MechSockReply =
  | { word: 'heard' }
  | {
      word: 'kept';
      exid: string;

      /** each skill that wants it and is quarantined, by address: it won't have this one */
      skipped: string[];
    }
  | { word: 'repeat' | 'filtered'; exid: string }
  | {
      word: 'refused';
      cause: MechSockRefusedCause;

      /** each skill that wants it and may not run, by address; none for any other cause */
      by: string[];
    };

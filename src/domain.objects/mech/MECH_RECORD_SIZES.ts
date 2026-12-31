import type { IsoQuant } from '@src/infra/quant/IsoQuant';

/**
 * .what = the most that each long field of a ledger record may weigh, as json has it, its quotes left out
 * .why = a record is one append of at most 4096 bytes, so that it lands whole beside a peer's. all else in
 *   a record is a number, a slug of ours, or a word of a closed list, and weighs 2,304 at the most
 *   (F315)
 *
 * .note = a longer one is cut and ends in `…`, but for a `tree`: its eight hex stand in its place
 * .note = the gate has the same in `limits.rs`, and a test compares the two
 */
export const MECH_RECORD_SIZES = {
  invoke: 'B 240',
  skill: 'B 256',
  left: 'B 288',
  tree: 'B 384',
  trigg: 'B 128',
  actor: 'B 192',

  /** whose sum it is, in each of the two */
  of: 'B 128',
} as const satisfies Record<string, IsoQuant<'B'>>;

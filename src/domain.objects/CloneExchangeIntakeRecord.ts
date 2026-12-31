import { DomainLiteral } from 'domain-objects';
import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = one human turn a clone heard, as its intake keeps it
 * .why =
 *   - roles that act on what the human said (an inbox, a seed ledger, a fire cue) each read the
 *     same words; one record, captured once at Stop, serves all of them through their own cursors
 *   - a record is a fact: it never changes once appended, so it is a literal, keyed by `id`
 *
 * .note = `id` derives from `transcript` + `byte`, so one turn yields one id however many reads
 *   meet it; a re-read never appends a twin
 * .note = `text` is the human's words verbatim, a pasted secret included; the intake dir is
 *   private (mode 0600) and git-ignored, under the clone dir
 */
export interface CloneExchangeIntakeRecord {
  /**
   * .what = the record's stable id, a short hash of { transcript, byte }
   */
  id: string;

  /**
   * .what = when the human sent the turn, per the transcript's own timestamp
   * .note = its UTC day names the day file the record lands in
   */
  at: IsoTimeStamp;

  /**
   * .what = the words the human typed, verbatim
   */
  text: string;

  /**
   * .what = the transcript the turn was read from, by its file name sans `.jsonl`
   */
  transcript: string;

  /**
   * .what = the byte offset of the turn's line within its transcript
   */
  byte: number;

  /**
   * .what = the brain-cli session the turn belongs to, per the transcript line
   */
  session: string;
}

export class CloneExchangeIntakeRecord
  extends DomainLiteral<CloneExchangeIntakeRecord>
  implements CloneExchangeIntakeRecord {}

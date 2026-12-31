import { DomainLiteral } from 'domain-objects';

/**
 * .what = how far one consumer has absorbed a clone's intake
 * .why =
 *   - each consumer reads the intake from its own cursor, so one writer serves many readers and each hears
 *     a record once
 *   - a cursor is a fact about a consumer at a moment: it is a literal, keyed by `consumer`
 *
 * .note = `through` is the id of the last record the consumer absorbed; null when it never absorbed one,
 *   which reads every record the intake keeps
 */
export interface CloneExchangeIntakeCursor {
  /**
   * .what = the consumer's slug, as its role declares it in `hooks.onIntake`
   */
  consumer: string;

  /**
   * .what = the id of the last record the consumer absorbed, or null when none
   */
  through: string | null;
}

export class CloneExchangeIntakeCursor
  extends DomainLiteral<CloneExchangeIntakeCursor>
  implements CloneExchangeIntakeCursor {}

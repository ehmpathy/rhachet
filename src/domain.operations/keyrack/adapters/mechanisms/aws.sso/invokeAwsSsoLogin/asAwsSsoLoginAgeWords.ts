import { asDurationWords } from './asDurationWords';

/**
 * .what = cast a login's age into the words its prompt shows
 * .why = a re-rendered code tells the human how long it has waited; under a minute reads as
 *        fresh, since a seconds count on a prompt only adds noise
 */
export const asAwsSsoLoginAgeWords = (input: { ageMs: number }): string =>
  input.ageMs < 60_000
    ? 'just now'
    : `${asDurationWords({ ms: input.ageMs })} ago`;

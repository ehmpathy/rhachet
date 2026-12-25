import type { CloneBrainSetPinOutcome } from './asCloneBrainPinOutcome';

/**
 * .what = whether a set outcome writes a fresh pin record
 * .why = a new pin and a moved pin each write; an unchanged pin and no pin do not
 */
export const isCloneBrainPinOutcomeWritten = (input: {
  pinOutcome: CloneBrainSetPinOutcome;
}): boolean =>
  input.pinOutcome.outcome === 'held' || input.pinOutcome.outcome === 'moved';

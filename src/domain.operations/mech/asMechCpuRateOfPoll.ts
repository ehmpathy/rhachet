/**
 * .what = the cpu rate of a daemon between two polls, in the unit its line is bound in
 * .why = a daemon's bound is cpu ms per wall minute, or else cpu ms per poll interval; the cpu it
 *   spent between two reads is scaled to whichever the line declares
 *
 * .note = the spent cpu is whole ms (the ns counter, floored), then the rate is floored too
 * .note = `elapsedS` is more than 0: the caller reads a rate only once time passed
 */
export const asMechCpuRateOfPoll = (input: {
  nsec: number;
  priorNsec: number;
  elapsedS: number;
  isPerMinute: boolean;
  pollIntervalS: number;
}): number => {
  const spentMs = Math.floor((input.nsec - input.priorNsec) / 1_000_000);
  return Math.floor(
    (spentMs * (input.isPerMinute ? 60 : input.pollIntervalS)) / input.elapsedS,
  );
};

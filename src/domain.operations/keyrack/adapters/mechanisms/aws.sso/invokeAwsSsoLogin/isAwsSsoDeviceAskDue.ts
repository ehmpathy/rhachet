import { addDuration, type IsoTimeStamp } from 'iso-time';

/**
 * .what = decide whether a re-run may ask aws about the code again
 * .why = a robot that loops on re-run would otherwise ask as fast as it loops; inside `interval`
 *        of the last ask, the re-run shows the same code and asks naught, so the calls per login
 *        stay at or below what the aws cli's own poller made, and none earns `SlowDownException`
 *
 * .note = `askedAt` is null until the first redeem ask; the first ask is always due
 */
export const isAwsSsoDeviceAskDue = (input: {
  askedAt: IsoTimeStamp | null;
  intervalSeconds: number;
  until: IsoTimeStamp;
}): boolean => {
  if (input.askedAt === null) return true;
  const dueAt = addDuration(input.askedAt, { seconds: input.intervalSeconds });
  return new Date(input.until).getTime() >= new Date(dueAt).getTime();
};

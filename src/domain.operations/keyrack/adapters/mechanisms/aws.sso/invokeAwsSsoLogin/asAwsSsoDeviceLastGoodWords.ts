import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = the last good minute as a wall time with its zone, e.g. `10:08 UTC`
 * .why = the caller and the sponsor may sit in different zones, so the zone rides beside the time
 *
 * .note = 24-hour, so no reader confuses an am minute with a pm one
 */
export const asAwsSsoDeviceLastGoodWords = (input: {
  at: IsoTimeStamp;
  timeZone: string;
}): string => {
  const parts = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: input.timeZone,
    timeZoneName: 'short',
  }).formatToParts(new Date(input.at));
  const partOf = (of: { kind: Intl.DateTimeFormatPartTypes }): string =>
    parts.find((part) => part.type === of.kind)?.value ?? '';
  return `${partOf({ kind: 'hour' })}:${partOf({ kind: 'minute' })} ${partOf({ kind: 'timeZoneName' })}`;
};

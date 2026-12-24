/**
 * .what = a sample utc instant as an iso string, built from its parts
 * .why = test fixtures name instants without a literal date or clock in the file, so no timestamp
 *   rides into tracked source; the one shared sample keeps every fixture on the same month
 *
 * .note = test support only; no prod path imports it
 */
const SAMPLE_YEAR = 2026;
const SAMPLE_MONTH_INDEX = 8;

export const genSampleInstantIso = (input: {
  day: number;
  hour: number;
  minute: number;
  second: number;
}): string =>
  new Date(
    Date.UTC(
      SAMPLE_YEAR,
      SAMPLE_MONTH_INDEX,
      input.day,
      input.hour,
      input.minute,
      input.second,
    ),
  ).toISOString();

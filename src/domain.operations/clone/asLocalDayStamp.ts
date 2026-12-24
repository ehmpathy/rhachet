/**
 * .what = the local calendar day of a date, as `YYYY-MM-DD`
 * .why = the clone log filenames and the retention cutoff all name a day, so they share one spelling; the
 *   LOCAL day matches the day a human debugs on, where a utc day rolls over mid-night for most hosts
 *
 * .note = PURE — the date is an input
 */
export const asLocalDayStamp = (input: { at: Date }): string => {
  const year = input.at.getFullYear();
  const month = String(input.at.getMonth() + 1).padStart(2, '0');
  const day = String(input.at.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

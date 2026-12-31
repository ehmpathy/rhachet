/**
 * .what = a text with the hour of each clock time in it masked, its minute kept
 * .why = no committed document may have a clock time, and a snapshot is one; the minute alone still tells one
 *   moment of a case from the next
 */
export const asClockTimesMasked = (text: string): string =>
  text.replace(/T\d\d:(\d\d):\d\d(?:\.\d+)?Z/g, 'T[time, minute $1]');

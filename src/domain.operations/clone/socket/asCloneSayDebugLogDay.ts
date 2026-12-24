/**
 * .what = the local calendar day a say debug log was written under, or null when the name is not ours
 * .why = the filename is the one key the prune trusts: a name that does not parse is never a candidate,
 *   and the same parse yields the day the cutoff compares against
 *
 * .note = PURE. validates the calendar, so `debug.2026-02-30.log` is null: our writer could never emit it
 */
export const asCloneSayDebugLogDay = (input: {
  filename: string;
}): string | null => {
  const match = /^debug\.(\d{4})-(\d{2})-(\d{2})\.log$/.exec(input.filename);
  if (!match) return null;

  // reject a day the calendar does not have
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const probe = new Date(year, month - 1, day);
  const isRealDay =
    probe.getFullYear() === year &&
    probe.getMonth() === month - 1 &&
    probe.getDate() === day;
  if (!isRealDay) return null;

  return `${match[1]}-${match[2]}-${match[3]}`;
};

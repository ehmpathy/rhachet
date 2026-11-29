/**
 * .what = the ms of a `times` field, `XmY.ZZZs`; 0 where the field does not read
 */
const asMsOfTimesField = (input: { field: string }): number => {
  const parts = /^(\d+)m(\d+)[.,](\d{3})s$/.exec(input.field);
  if (!parts) return 0;
  return (
    (Number(parts[1]) * 60 + Number(parts[2])) * 1000 + Number(parts[3] ?? 0)
  );
};

/**
 * .what = the exit codes of a command cut short: `timeout` (124), a KILL (137), a TERM (143)
 */
const EXIT_CODES_OF_A_CUT = ['124', '137', '143'];

/**
 * .what = the child cpu of one trial run and whether it was cut short, from what the run printed
 * .why = the trial command prints `rc=<exit>` then bash's `times`, whose second line is the
 *   children's user and sys; the decode lives here so the trial reads as narrative
 *
 * .note = a run is cut short where a signal ended it, or its exit names a cut
 */
export const asMechTrialMeasureOfSpawn = (input: {
  stdout: string | null;
  signal: string | null;
}): { cpu: number; isTimeout: boolean } => {
  const stdout = input.stdout ?? '';
  const lineOfChildren = stdout.trim().split('\n').pop() ?? '';
  const [user = '', sys = ''] = lineOfChildren.split(' ');
  const rc = /rc=(\d+)/.exec(stdout)?.[1] ?? null;
  return {
    cpu: asMsOfTimesField({ field: user }) + asMsOfTimesField({ field: sys }),
    isTimeout:
      input.signal !== null ||
      (rc !== null && EXIT_CODES_OF_A_CUT.includes(rc)),
  };
};

import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = a tick as its skill reads it on stdin: one line of json, an event like a sock's
 * .why = a person who prints it by `rhx get cron://… --output echo` can run the skill by hand on the same bytes
 */
export const asMechCronTickLine = (input: { tick: IsoTimeStamp }): string =>
  JSON.stringify({ exid: input.tick, kind: 'tick', body: null });

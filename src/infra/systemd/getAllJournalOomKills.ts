import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';
import { z } from 'zod';

import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

import { spawnSync } from 'node:child_process';

/** systemd's own name for the line it writes as the kernel ends a process of a unit for lack of ram */
const MESSAGE_ID = 'fe6faa94e7774663a0da52717891d8ef';

const schemaOfLine = z.object({
  __REALTIME_TIMESTAMP: z.string().regex(/^\d+$/),
});

/**
 * .what = when a process of one unit was ended for lack of ram, by this person's journal, since this boot; the
 *   oldest first
 * .why = the kernel counts each, and has no time for it
 *
 * .note = of a slice, systemd writes the line only once no process is in it: one line for all the kills till
 *   then, with that later time. so while others are up in there, the newest kill has none
 * .note = a journal that can't be asked, or that keeps no such line, tells none: whoever asks has the kernel's
 *   count beside it
 */
export const getAllJournalOomKills = (input: {
  unit: string;

  /** how many at the most, the newest ones */
  most: number;
}): IsoTimeStamp[] => {
  if (input.most <= 0) return [];
  const asked = spawnSync(
    'journalctl',
    [
      '--user',
      '--boot',
      '--no-pager',
      '--quiet',
      '--output',
      'json',
      '--lines',
      String(input.most),
      `MESSAGE_ID=${MESSAGE_ID}`,
      `USER_UNIT=${input.unit}`,
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  if (asked.error || asked.status !== 0) return [];
  return asked.stdout
    .toString('utf8')
    .split('\n')
    .flatMap((line) => {
      const read = schemaOfLine.safeParse(
        asJsonParsedOrNull({ content: line }),
      );
      return read.success
        ? [
            asIsoTimeStamp(
              new Date(Number(read.data.__REALTIME_TIMESTAMP) / 1000),
            ),
          ]
        : [];
    });
};

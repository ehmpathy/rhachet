import { toMilliseconds } from 'iso-time';

import type { AwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';
import { getClockNow } from '@src/infra/getClockNow';

import { hostname } from 'node:os';
import { asAwsSsoDeviceLeft } from './asAwsSsoDeviceLeft';
import { asAwsSsoLoginAgeMs } from './asAwsSsoLoginAgeMs';
import { asAwsSsoLoginAgeWords } from './asAwsSsoLoginAgeWords';
import { asAwsSsoLoginPromptLines } from './asAwsSsoLoginPromptLines';
import { asDurationWords } from './asDurationWords';

/**
 * .what = print the device-code prompt a record has: the link, the code, the box, the age, and
 *         the time left
 * .why = the same prompt the poller flow printed, so a caller sees one shape whichever flow ran;
 *        the bound counts down to the code's death, as the aws device page does
 *
 * .note = the device code and the client secret never reach this render; only the user code,
 *         which the sponsor types, and the link
 */
export const emitAwsSsoDevicePrompt = (input: {
  record: AwsSsoDeviceLogin;
  indent: string;
}): void => {
  const until = getClockNow();
  const left = asAwsSsoDeviceLeft({
    expiresAt: input.record.expiresAt,
    until,
  });
  asAwsSsoLoginPromptLines({
    indent: input.indent,
    prompt: {
      flow: 'device-code',
      url: input.record.verificationUriComplete,
      code: input.record.userCode,
      viaAutofill: true,
    },
    hostname: hostname(),
    age: asAwsSsoLoginAgeWords({
      ageMs: asAwsSsoLoginAgeMs({ startedAt: input.record.startedAt, until }),
    }),
    bound: asDurationWords({ ms: toMilliseconds(left) }),
  }).forEach((line) => console.log(line));
};

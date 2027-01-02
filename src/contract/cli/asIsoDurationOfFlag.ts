import { ConstraintError } from 'helpful-errors';
import { type IsoDuration, toMilliseconds } from 'iso-time';

import { asIsoDurationOrNull } from '@src/infra/time/asIsoDurationOrNull';

/**
 * .what = the value of a flag that takes a span → that span; null where the flag was left out
 * .why = `--since` and `--for` take one form everywhere, and one that is off says what the form is
 */
export const asIsoDurationOfFlag = (input: {
  flag: `--${string}`;
  raw: string | undefined;
  sample: IsoDuration;
}): IsoDuration | null => {
  const { flag, raw } = input;
  if (raw === undefined) return null;
  const read = asIsoDurationOrNull({ value: raw });
  if (read !== null && toMilliseconds(read) > 0) return read;
  throw new ConstraintError(`${flag} takes a span, and "${raw}" is none`, {
    flag,
    value: raw,
    hint: `write it as ${flag} ${input.sample}`,
  });
};

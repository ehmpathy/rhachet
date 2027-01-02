import { MalfunctionError } from 'helpful-errors';
import { type IsoDuration, toMilliseconds } from 'iso-time';

import { genMechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** where its birth line has when it began, in ns since the boot */
const BORN_AT = 8;

/**
 * .what = has the one invocation that is alive on a trigg read as older than it is, by that long
 * .why = one that hangs is told only once it is 10 minutes old, or past a tick of its cron, and no test can wait that
 *   long. so its own file says it began earlier, and all that reads it is the real cli
 *
 * .note = its gate has that file open, and adds to it, so it is written in place. its gate never reads that field
 * .note = the field is as wide as it was. it may be below 0, on a box that booted a moment ago
 */
export const setMechInvocationAged = (input: {
  gitroot: string;
  trigg: string;
  by: IsoDuration;
}): void => {
  const { dir } =
    genMechTreeDir({ gitroot: input.gitroot }) ??
    MalfunctionError.throw('this box has no runtime dir', { input });
  const found = readdirSync(join(dir, 'invocations')).flatMap((name) => {
    const path = join(dir, 'invocations', name);
    const text = readFileSync(path, 'utf8');
    const birth =
      text.split('\n').find((line) => line.startsWith('invocation\t')) ?? '';
    return birth.split('\t')[3] === input.trigg ? [{ path, text, birth }] : [];
  });
  const [one, ...others] = found;
  if (!one || others.length > 0)
    throw new MalfunctionError('not one invocation is alive on that trigg', {
      input,
      found,
    });

  const fields = one.birth.split('\t');
  const born = fields[BORN_AT] ?? '';
  const aged = Math.round(
    Number(born) / 1e9 - toMilliseconds(input.by) / 1000,
  );
  fields[BORN_AT] = `${aged}e9`.padStart(born.length);
  writeFileSync(one.path, one.text.replace(one.birth, fields.join('\t')), {
    flag: 'r+',
  });
};

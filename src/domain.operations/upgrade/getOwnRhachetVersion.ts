import { MalfunctionError } from 'helpful-errors';

import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * .what = the version of the rhachet that runs this line
 * .why = a file it writes says which version wrote it, so a later reader can tell
 *
 * .note = `dist/` has the same depth as `src/`, so one path fits both
 * .note = a compiled binary has no dir of its own source, and is in `bin/`: its package is one dir up
 */
export const getOwnRhachetVersion = (): string => {
  const paths = [
    join(__dirname, '../../../package.json'),
    join(dirname(process.execPath), '../package.json'),
  ];
  const [version] = paths.flatMap(
    (path) => getOneRhachetVersionAt({ path }) ?? [],
  );
  if (!version)
    throw new MalfunctionError(
      "rhachet's own package.json is not where it was",
      { paths },
    );
  return version;
};

/**
 * .what = the version in a `package.json`; null where there is none there, or it is of another package
 */
const getOneRhachetVersionAt = (input: { path: string }): string | null => {
  const text = ((): string | null => {
    try {
      return readFileSync(input.path, 'utf-8');
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes(asErrnoCode({ error }) ?? ''))
        throw error;
      return null;
    }
  })();
  if (text === null) return null;
  const { name, version }: { name?: string; version?: string } =
    JSON.parse(text);
  return name === 'rhachet' && version ? version : null;
};

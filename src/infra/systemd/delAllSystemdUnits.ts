import type { IsoDuration } from 'iso-time';

import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getHomeDir } from '@src/infra/getHomeDir';

import { join } from 'node:path';
import { asSystemdTargetsOfUnitText } from './asSystemdTargetsOfUnitText';
import { execSystemctlUser } from './execSystemctlUser';
import { getAllSystemdUnits } from './getAllSystemdUnits';
import { getOneSystemdUserDir } from './getOneSystemdUserDir';

/**
 * .what = take units of a person's own away: each timer and socket is stopped, and then its files go; one
 *   that isn't there is no fault
 * .why = a unit whose file goes first can be stopped by its name no more, and would wake on till a logout
 *
 * .note = a service is never stopped: what is at work goes on to its end, with its file gone (F216)
 * .note = systemd keeps the last time of a `Persistent=` timer in a file of its own, by that timer's name
 */
export const delAllSystemdUnits = async (
  input: { names: string[] },
  context: { path: string; wait: IsoDuration },
): Promise<{ gone: string[] }> => {
  const found = input.names.flatMap((name) =>
    getAllSystemdUnits({ prefix: name }).filter((unit) => unit.name === name),
  );
  if (found.length === 0) return { gone: [] };
  const ask = (args: string[]): Promise<{ stdout: string }> =>
    execSystemctlUser({ args, ...context });

  // what wakes them is stopped, and is over as this returns
  const wakers = found.filter(({ name }) => !name.endsWith('.service'));
  if (wakers.length > 0)
    await ask(['stop', ...wakers.flatMap(({ name }) => [name])]);

  // then each file of theirs
  const dir = getOneSystemdUserDir();
  for (const { name, text } of found) {
    for (const target of asSystemdTargetsOfUnitText({ text }))
      delFileSync({ path: join(dir, `${target}.wants`, name) });
    if (name.endsWith('.timer'))
      delFileSync({
        path: join(
          getHomeDir(),
          '.local/share/systemd/timers',
          `stamp-${name}`,
        ),
      });
    delFileSync({ path: join(dir, name) });
  }
  await ask(['daemon-reload']);
  return { gone: found.flatMap(({ name }) => [name]) };
};

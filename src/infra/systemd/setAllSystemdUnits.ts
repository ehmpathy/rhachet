import type { IsoDuration } from 'iso-time';

import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';
import { execSystemctlUser } from './execSystemctlUser';
import { getAllSystemdUnits } from './getAllSystemdUnits';
import { getOneSystemdUserDir } from './getOneSystemdUserDir';

/**
 * .what = write units of a person's own, and start each one that a target wants; one that is alike is left
 * .why = systemd reads all of a person's units at each reload, a second or more where there are many. so many
 *   are written, and it is told once
 *
 * .note = the files are what counts, and systemd is told only of what it hasn't read. so a call that was cut
 *   short after its write is finished by the next one
 * .note = a timer or a socket whose text changed goes on, and a service at work does too
 */
export const setAllSystemdUnits = async (
  input: { units: { name: string; text: string }[] },
  context: { path: string; wait: IsoDuration },
): Promise<{ written: string[] }> => {
  const { units } = input;
  if (units.length === 0) return { written: [] };
  const ask = (args: string[]): Promise<{ stdout: string }> =>
    execSystemctlUser({ args, ...context });

  // each file, as it is to be
  const foundOf = (name: string) =>
    getAllSystemdUnits({ prefix: name }).find((unit) => unit.name === name);
  const written = units.flatMap(({ name, text }) => {
    if (foundOf(name)?.text === text) return [];
    setFileAtomic({ path: join(getOneSystemdUserDir(), name), content: text });
    return [name];
  });

  // what systemd has of them
  const shown = await getAllUnitsShown(
    { names: units.flatMap(({ name }) => [name]) },
    { ask },
  );
  const unlinked = units.flatMap(({ name }) =>
    foundOf(name)?.links === 'unlinked' ? [name] : [],
  );
  const isStale =
    written.length > 0 || shown.some((unit) => unit.reload === 'owed');
  if (isStale) await ask(['daemon-reload']);
  if (unlinked.length > 0) await ask(['enable', ...unlinked]);

  // each that a target wants is to be up now, and not from the next login on alone
  const down = units.flatMap(({ name }) =>
    foundOf(name)?.links !== 'none' &&
    !shown.some((unit) => unit.name === name && unit.activity === 'active')
      ? [name]
      : [],
  );
  if (down.length > 0) await ask(['start', ...down]);
  return { written };
};

/**
 * .what = each unit as systemd has it by now
 * .note = a template, `one@.service`, is asked for by an instance of it, since it is no unit itself
 */
const getAllUnitsShown = async (
  input: { names: string[] },
  context: { ask: (args: string[]) => Promise<{ stdout: string }> },
): Promise<{ name: string; activity: string; reload: 'owed' | 'none' }[]> => {
  const { stdout } = await context.ask([
    'show',
    '-p',
    'Id,ActiveState,NeedDaemonReload',
    ...input.names.flatMap((name) => [name.replace('@.', '@show.')]),
  ]);
  return stdout.split('\n\n').flatMap((part) => {
    const fieldOf = (key: string): string =>
      new RegExp(`^${key}=(.*)$`, 'm').exec(part)?.[1] ?? '';
    return [
      {
        name: fieldOf('Id').replace('@show.', '@.'),
        activity: fieldOf('ActiveState'),
        reload: fieldOf('NeedDaemonReload') === 'yes' ? 'owed' : 'none',
      },
    ];
  });
};

import type { MechLine } from '@src/domain.objects/MechLine';

import { asRunPathOfCommand } from './asRunPathOfCommand';

/**
 * .what = the file name of a run path, with its `.sh` cut
 */
const asBaseOfPath = (path: string): string =>
  (path.split('/').pop() ?? '').replace(/\.sh$/, '');

/**
 * .what = is this line the line of this hook command?
 * .why = a manifest rule finds its price, its fits, its deny by the line this answers
 *
 * .note = a line binds a command by, in order:
 *   1. its `run:` names the same file
 *   2. its `front:` names the same file (the run it had before its swap)
 *   3. its name is the file name, with or without the `<role>.` prefix (`.sh` cut)
 */
export const isMechLineOfHookCommand = (input: {
  line: MechLine;
  command: string;
  roleSlug: string;
}): boolean => {
  const pathOfCommand = asRunPathOfCommand({ command: input.command });
  if (!pathOfCommand) return false;
  if (asRunPathOfCommand({ command: input.line.run }) === pathOfCommand)
    return true;
  if (asRunPathOfCommand({ command: input.line.front }) === pathOfCommand)
    return true;
  const base = asBaseOfPath(pathOfCommand);
  const prefix = `${input.roleSlug}.`;
  const nameBare = input.line.name.startsWith(prefix)
    ? input.line.name.slice(prefix.length)
    : input.line.name;
  return base === input.line.name || base === nameBare;
};

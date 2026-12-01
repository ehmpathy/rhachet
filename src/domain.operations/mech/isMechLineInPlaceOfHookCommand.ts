import type { MechLine } from '@src/domain.objects/MechLine';

import { asRunPathOfCommand } from './asRunPathOfCommand';

/**
 * .what = a hook name read alike: lowercase, `-` and `_` read as `.`, `.sh` cut
 */
const asHookNameComparable = (name: string): string =>
  name.toLowerCase().replace(/[-_]/g, '.').replace(/\.sh$/, '');

/**
 * .what = does this own-hook line stand in place of this stock hook?
 * .why = a mod ships a fast hook in place of a slow stock one; the stock one must leave, or
 *   both run
 *
 * .note = a line stands in place of a stock hook when its run file is the stock file with
 *   `.fast` (`pretooluse.x.fast.sh` for `pretooluse.x.sh`), or its `replaces:` names the stock
 *   file (with or without its event prefix, `-` `_` `.` read alike) or the tail of its command
 * .note = a line that runs the very same file binds it, and stands in place of naught
 */
export const isMechLineInPlaceOfHookCommand = (input: {
  line: MechLine;
  command: string;
}): boolean => {
  const pathOfLine = asRunPathOfCommand({ command: input.line.run });
  const pathOfStock = asRunPathOfCommand({ command: input.command });
  if (pathOfLine && pathOfLine === pathOfStock) return false;

  const baseOfStock = pathOfStock
    ? (pathOfStock.split('/').pop() ?? '').replace(/\.sh$/, '')
    : null;
  const baseOfLine = pathOfLine
    ? (pathOfLine.split('/').pop() ?? '').replace(/\.sh$/, '')
    : null;
  if (baseOfStock && baseOfLine === `${baseOfStock}.fast`) return true;

  const stockComparable = baseOfStock
    ? asHookNameComparable(baseOfStock)
    : null;
  return input.line.replaces.some((replaced) => {
    const replacedComparable = asHookNameComparable(replaced);
    if (
      stockComparable &&
      (stockComparable === replacedComparable ||
        stockComparable.endsWith(`.${replacedComparable}`))
    )
      return true;
    return (
      input.command === replaced ||
      input.command.endsWith(` ${replaced}`) ||
      input.command.endsWith(`/${replaced}`)
    );
  });
};

import { ConstraintError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import { asRecordOrNull } from '@src/infra/asRecordOrNull';

import { getOnePackageJsonOrNull } from './getOnePackageJsonOrNull';

/**
 * .what = each `role::subject` the `prepare:rhachet` replay names
 * .why = an install runs that line again as it was written, so a focus in it was typed by no one just now
 *
 * .note = read in each form `rhx init` reads: `--roles a b`, `--roles a,b`, `--roles=a,b`, with or without a `+`
 * .note = a repo with no `package.json`, no entry, or a `package.json` that is no json has no replay to read. a
 *         writer of the entry tells of the last (`setPrepareRhachetRolesDelta`), so this read stops no init over it
 */
export const getAllRoleFociOfPrepareRhachet = (
  _input: Record<string, never>,
  context: ContextCli,
): { role: string; subject: string }[] => {
  const command = asRecordOrNull({
    value: getPackageJsonReadable({ dir: context.cwd })?.scripts,
  })?.['prepare:rhachet'];
  if (typeof command !== 'string') return [];

  return command.split(/[\s,=]+/).flatMap((word) => {
    const [role, subject, ...rest] = word.replace(/^\+/, '').split('::');
    return role && subject && rest.length === 0 ? [{ role, subject }] : [];
  });
};

/**
 * .what = the repo's `package.json`, or null where there is none that reads as json
 */
const getPackageJsonReadable = (input: {
  dir: string;
}): Record<string, unknown> | null => {
  try {
    return getOnePackageJsonOrNull({ dir: input.dir })?.pkg ?? null;
  } catch (error) {
    if (error instanceof ConstraintError) return null;
    throw error;
  }
};

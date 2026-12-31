import { asErrorHeadline } from '@src/domain.operations/mods/asErrorHeadline';

import type { RoleBootSkipped } from './BrainDirBootRender';

/**
 * .what = the `<roles.skipped>` block that tells a clone which of its roles its boot lacks; naught
 *   where none
 * .why = a brain boots though one role's render throws. with no word of it, its clone would work on as
 *   if that role had said naught (F142)
 *
 * .note = it sits after the last role, so one that breaks or is mended leaves the cached part before it as is
 */
export const asRolesSkippedBlockLines = (input: {
  skipped: RoleBootSkipped[];
}): string[] => {
  if (input.skipped.length === 0) return [];
  return [
    '<roles.skipped>',
    'you are enrolled in each role below, and its briefs could not be read, so this boot lacks them. mend it, then run rhx init',
    ...input.skipped.flatMap(({ ref, error }) => [
      `- ${ref.repo}/${ref.role}, since ${asErrorHeadline({ error })}`,
    ]),
    '</roles.skipped>',
    '',
  ];
};

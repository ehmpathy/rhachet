import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';

import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { isDirLink } from './isDirLink';

/**
 * .what = whether a kind dir of a role that has a view record is the view itself
 * .why = a record may outlast its view: a refused mod's role is back to its published links, and keeps the
 *   record for the refusal alone. those links are linked anew as any other role's; a view never is
 *
 * .note = asked only of a role that has a record. a view is a dir of links to files; `roles link` leaves a
 *   link, or a dir of links to dirs
 */
export const isRoleKindDirOfView = (input: { kindDir: string }): boolean =>
  lstatSync(input.kindDir, { throwIfNoEntry: false })?.isDirectory() === true &&
  !getAllDirEntriesOrNone({ dir: input.kindDir }).some((entry) =>
    isDirLink({ path: join(input.kindDir, entry) }),
  );

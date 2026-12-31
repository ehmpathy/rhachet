import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';

import { join } from 'node:path';
import { asSystemdTargetsOfUnitText } from './asSystemdTargetsOfUnitText';
import { getOneSystemdUserDir } from './getOneSystemdUserDir';

/**
 * .what = a unit of a person's own, as its files are
 */
export interface SystemdUnitFound {
  /** its whole name, as `rhachet-1f0c9a2e-5b7d3c10.timer` */
  name: string;
  text: string;

  /**
   * .what = `linked` where each target its text names has a link to it, so that it is started at a login
   * .note = `none` where its text names no target, as a service that a timer starts
   */
  links: 'linked' | 'unlinked' | 'none';
}

const KINDS = /\.(timer|socket|service)$/;

/**
 * .what = each timer, socket, and service of a person's own whose name begins with a prefix
 * .why = what is installed is read from the files that systemd itself reads, with no call to it, so a stop
 *   can ask at every turn
 *
 * .note = one with no file but a link is not here: systemd has no unit by it
 */
export const getAllSystemdUnits = (input: {
  prefix: string;
}): SystemdUnitFound[] => {
  const dir = getOneSystemdUserDir();
  return getAllDirEntriesOrNone({ dir }).flatMap((name): SystemdUnitFound[] => {
    if (!name.startsWith(input.prefix) || !KINDS.test(name)) return [];
    const text = getFileContentOrNull({ path: join(dir, name) });
    if (text === null) return [];
    const targets = asSystemdTargetsOfUnitText({ text });
    const isLinked = targets.every((target) =>
      getFileStatOrNull({ path: join(dir, `${target}.wants`, name) }),
    );
    return [
      {
        name,
        text,
        links: targets.length === 0 ? 'none' : isLinked ? 'linked' : 'unlinked',
      },
    ];
  });
};

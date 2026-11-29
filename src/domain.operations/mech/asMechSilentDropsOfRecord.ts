import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import { BRAIN_HOOK_EVENTS } from '@src/domain.operations/brains/dispatch/constants';

import { asMechLinesOfRole } from './asMechLinesOfRole';
import { MECH_RECORD_HEAD } from './asMechRecordText';
import { asRunPathOfCommand } from './asRunPathOfCommand';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';
import { isMechLineOfHookCommand } from './isMechLineOfHookCommand';

/**
 * .what = one live rule this render would drop with no account of why
 */
export interface MechSilentDrop {
  author: string;
  command: string;
  lineName: string;
}

/**
 * .what = the repo and role an author names
 */
const asRepoRoleOfAuthor = (
  author: string,
): { repoSlug: string; roleSlug: string } | null => {
  const found = /^repo=([^/]+)\/role=([^/]+)$/.exec(author);
  return found ? { repoSlug: found[1]!, roleSlug: found[2]! } : null;
};

/**
 * .what = each rule the prior compiled record bound to a line, which this render would drop
 *   with no account: its line is gone, no drop line names it, and no hook of its role runs
 *   its file
 * .why = a mech.yml edit must never turn a live hook off in silence (2026-11-27: a cutover
 *   turned 20 live hooks off, the radio stop reminder among them, and init said only `unpriced`)
 *
 * .note = a rule whose role still declares it runs on: unpriced, never dropped
 * .note = a role no longer linked is out of scope: its unlink is its own act
 */
export const asMechSilentDropsOfRecord = (input: {
  recordText: string | null;
  roles: HasRepo<Role>[];
  mechFiles: MechFileOfRole[];
}): MechSilentDrop[] => {
  if (!input.recordText || !input.recordText.startsWith(MECH_RECORD_HEAD))
    return [];
  const entries = input.recordText
    .split('\n')
    .filter((line) => line.length && !line.startsWith('#'))
    .map((line) => line.split('\x1f'))
    .map(([author, command, lineName]) => ({
      author: author ?? '',
      command: command ?? '',
      lineName: lineName ?? '',
    }));

  return entries.filter((entry) => {
    const author = asRepoRoleOfAuthor(entry.author);
    if (!author) return false;
    const role = input.roles.find(
      (one) => one.repo === author.repoSlug && one.slug === author.roleSlug,
    );
    if (!role) return false;

    // its role still runs its file: no drop
    const onBrain = role.hooks?.onBrain ?? {};
    const pathOfEntry = asRunPathOfCommand({ command: entry.command });
    const isRunStill = BRAIN_HOOK_EVENTS.flatMap(
      (event) => onBrain[event] ?? [],
    ).some(
      (hook) =>
        hook.command === entry.command ||
        (!!pathOfEntry &&
          asRunPathOfCommand({ command: hook.command }) === pathOfEntry),
    );
    if (isRunStill) return false;

    // its line stands, or a drop line accounts for it
    const lines = asMechLinesOfRole({ mechFiles: input.mechFiles, ...author });
    if (lines.some(({ line }) => line.name === entry.lineName)) return false;
    const isDropped = lines.some(
      ({ line }) =>
        line.drop &&
        isMechLineOfHookCommand({
          line,
          command: entry.command,
          roleSlug: author.roleSlug,
        }),
    );
    return !isDropped;
  });
};

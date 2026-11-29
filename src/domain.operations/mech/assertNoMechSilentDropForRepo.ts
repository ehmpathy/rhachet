import { ConstraintError } from 'helpful-errors';

import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { join } from 'node:path';
import { asMechRecordPathOfManifest } from './asMechRecordPathOfManifest';
import { asMechSilentDropsOfRecord } from './asMechSilentDropsOfRecord';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

/**
 * .what = refuses an init whose render would turn off a live rule with no account of why
 * .why = the refusal comes before any write, so the prior manifest stands whole
 *
 * .note = reads the repo actor's prior compiled record (`<repo>/.claude/hooks.dispatch.mech`);
 *   a repo with none has naught to drop
 */
export const assertNoMechSilentDropForRepo = (input: {
  repoPath: string;
  roles: HasRepo<Role>[];
  mechFiles: MechFileOfRole[];
}): void => {
  const recordPath = asMechRecordPathOfManifest({
    manifestPath: join(input.repoPath, '.claude', 'hooks.dispatch.manifest'),
  });
  const recordText = getFileContentOrNull({ path: recordPath });
  const drops = asMechSilentDropsOfRecord({
    recordText,
    roles: input.roles,
    mechFiles: input.mechFiles,
  });
  if (!drops.length) return;
  throw new ConstraintError(
    `this render would drop ${drops.length === 1 ? 'a live rule' : `${drops.length} live rules`} with no account of why`,
    {
      rules: drops.map(
        (drop) => `${drop.author} · ${drop.lineName} · ${drop.command}`,
      ),
      why: 'its mech.yml line was removed; no drop line names it, and no hook of its role runs its file',
      fix: 'add a line with `drop: true` and a `why:` named for the hook, or restore the line',
      note: 'naught was written; the prior manifest stands',
    },
  );
};

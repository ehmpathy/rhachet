import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import type { MechUnitKind } from '@src/domain.objects/mech/MechTriggInstalled';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';

/**
 * .what = the kinds of trigg that an init was told to leave out of a worktree, `crons` and `socks`, a line each
 * .why = each install replays a bare init, and so does half of what we ask for. so a choice stays till an init
 *   names that kind again (F225)
 *
 * .note = hooks have no word here: a guard goes with its role, and never by a flag (F250)
 */
export const daoMechKindsLeftOut = {
  get: (input: { tree: string }): MechUnitKind[] => {
    const words = (
      getFileContentOrNull({ path: asPathOfLeftOut(input) }) ?? ''
    ).split('\n');
    return (['cron', 'sock'] as const).filter((kind) =>
      words.includes(`${kind}s`),
    );
  },
  set: (input: { tree: string; kinds: MechUnitKind[] }): void => {
    const path = asPathOfLeftOut(input);
    if (input.kinds.length === 0) {
      delFileSync({ path });
      return;
    }
    setFileAtomic(
      {
        path,
        content: input.kinds.flatMap((kind) => [`${kind}s\n`]).join(''),
      },
      { mode: 0o600 },
    );
  },
};

const asPathOfLeftOut = (input: { tree: string }): string =>
  join(input.tree, MECH_CACHE_DIR, 'units.left-out');

import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { asMechQuarantineDirs } from './asMechQuarantineDirs';
import { asMechQuarantineMarkerOfJson } from './asMechQuarantineMarkerOfJson';
import { getOneFileTextOrNull } from './getOneFileTextOrNull';

/**
 * .what = every quarantine marker under a root, by key
 * .why = a marker present is a line benched; the `get` verb names each, and `del` finds the one
 *   it lifts
 *
 * .note = a root with no `tools/` dir has no marker; a temp file of a write in flight
 *   (`.<key>.json.<pid>.<hex>.tmp`, by `setFileAtomic`) ends in `.tmp`, never `.json`, so it is no
 *   marker
 * .note = a key may start with a dot: a `.this` or `.mods` role keys `.this.<role>.<line>`, so a
 *   dot at the front never marks a file as a temp
 */
export const getAllMechQuarantineMarkers = (input: {
  quarantineDir: string;
}): MechQuarantineMarker[] => {
  const { toolsDir } = asMechQuarantineDirs({
    quarantineDir: input.quarantineDir,
  });
  if (!existsSync(toolsDir)) return [];
  return readdirSync(toolsDir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .flatMap((file) => {
      // a marker a peer lifted between the list and the read is no marker
      const text = getOneFileTextOrNull({ path: join(toolsDir, file) });
      if (text === null) return [];
      return [
        asMechQuarantineMarkerOfJson({
          key: file.slice(0, -'.json'.length),
          text,
        }),
      ];
    });
};

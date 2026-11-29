import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechQuarantineMarkerOfJson } from './asMechQuarantineMarkerOfJson';

/**
 * .what = every quarantine marker under a root, by key
 * .why = a marker present is a line benched; the `get` verb names each, and `del` finds the one
 *   it lifts
 *
 * .note = a root with no `tools/` dir has no marker; a temp file of a write in flight
 *   (`.<key>.json.tmp.<pid>`) ends in its pid, never `.json`, so it is no marker
 * .note = a key may start with a dot: a `.this` or `.mods` role keys `.this.<role>.<line>`, so a
 *   dot at the front never marks a file as a temp
 */
export const getAllMechQuarantineMarkers = (input: {
  quarantineDir: string;
}): MechQuarantineMarker[] => {
  const toolsDir = join(input.quarantineDir, 'tools');
  if (!existsSync(toolsDir)) return [];
  return readdirSync(toolsDir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) =>
      asMechQuarantineMarkerOfJson({
        key: file.slice(0, -'.json'.length),
        text: readFileSync(join(toolsDir, file), 'utf-8'),
      }),
    );
};

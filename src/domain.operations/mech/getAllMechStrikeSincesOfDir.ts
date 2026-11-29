import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { asMechQuarantineDirs } from './asMechQuarantineDirs';
import { getOneFileTextOrNull } from './getOneFileTextOrNull';

/**
 * .what = the instant each line was last lifted, by key, as epoch seconds
 * .why = a lift clears a line's strikes for good: the trip reads no run at or before it
 *
 * .note = a lift writes `#since <epoch>` as the first line of `strikes/<key>.tsv`; a file with no
 *   such line, or no file, has no floor
 * .note = a key may start with a dot (`.this.<role>.<line>`), so a dot at the front never marks a
 *   file as a temp; a temp of `setFileAtomic` ends in `.tmp`, never `.tsv`
 * .note = a strikes file a peer removed between the list and the read has no floor
 */
export const getAllMechStrikeSincesOfDir = (input: {
  quarantineDir: string;
}): Record<string, number> => {
  const { strikesDir } = asMechQuarantineDirs({
    quarantineDir: input.quarantineDir,
  });
  if (!existsSync(strikesDir)) return {};
  return Object.fromEntries(
    readdirSync(strikesDir)
      .filter((file) => file.endsWith('.tsv'))
      .flatMap((file): Array<[string, number]> => {
        const text = getOneFileTextOrNull({ path: join(strikesDir, file) });
        const head = text?.split('\n')[0] ?? '';
        const since = /^#since (\d+)$/.exec(head)?.[1];
        return since ? [[file.slice(0, -'.tsv'.length), Number(since)]] : [];
      }),
  );
};

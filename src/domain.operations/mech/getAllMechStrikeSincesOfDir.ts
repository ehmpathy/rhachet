import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the instant each line was last lifted, by key, as epoch seconds
 * .why = a lift clears a line's strikes for good: the trip reads no run at or before it
 *
 * .note = a lift writes `#since <epoch>` as the first line of `strikes/<key>.tsv`; a file with no
 *   such line, or no file, has no floor
 */
export const getAllMechStrikeSincesOfDir = (input: {
  quarantineDir: string;
}): Record<string, number> => {
  const strikesDir = join(input.quarantineDir, 'strikes');
  if (!existsSync(strikesDir)) return {};
  return Object.fromEntries(
    readdirSync(strikesDir)
      .filter((file) => file.endsWith('.tsv') && !file.startsWith('.'))
      .flatMap((file): Array<[string, number]> => {
        const head =
          readFileSync(join(strikesDir, file), 'utf-8').split('\n')[0] ?? '';
        const since = /^#since (\d+)$/.exec(head)?.[1];
        return since ? [[file.slice(0, -'.tsv'.length), Number(since)]] : [];
      }),
  );
};

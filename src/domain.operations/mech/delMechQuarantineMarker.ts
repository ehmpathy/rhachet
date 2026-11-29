import {
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

/**
 * .what = lift one line's quarantine: clear its strikes and remove its marker, in one step
 * .why = the strikes go with the marker, so one breach after the lift cannot re-trip the line on
 *   strikes it already paid for (the nheuron `quarantine del`)
 *
 * .note = a release by trial keeps a stub `tools/<key>.released` (`released.by: trial`, `at`,
 *   `window_s`): a re-trip inside one window of it marks the new marker `trial: refused`. a plain
 *   lift removes any stub
 * .note = idempotent: an absent marker, strike file, or stub is no error
 */
export const delMechQuarantineMarker = (input: {
  quarantineDir: string;
  key: string;
  releasedBy:
    | { kind: 'plain' }
    | { kind: 'trial'; at: number; windowS: number };
}): void => {
  const toolsDir = join(input.quarantineDir, 'tools');
  const strikesPath = join(input.quarantineDir, 'strikes', `${input.key}.tsv`);
  const stubPath = join(toolsDir, `${input.key}.released`);

  // the strikes: emptied, so the window starts clean
  if (existsSync(strikesPath)) writeFileSync(strikesPath, '');

  // the stub: written by a trial, removed by a plain lift
  if (input.releasedBy.kind === 'trial') {
    mkdirSync(toolsDir, { recursive: true });
    const stubTemp = `${stubPath}.tmp.${process.pid}`;
    writeFileSync(
      stubTemp,
      `released.by: trial\nat: ${input.releasedBy.at}\ntool: ${input.key}\nwindow_s: ${input.releasedBy.windowS}\n`,
    );
    renameSync(stubTemp, stubPath);
  }
  if (input.releasedBy.kind === 'plain') rmSync(stubPath, { force: true });

  // the marker: removed last, so a failure above leaves the line benched
  rmSync(join(toolsDir, `${input.key}.json`), { force: true });
};

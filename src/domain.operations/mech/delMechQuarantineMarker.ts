import { setFileAtomic } from '@src/infra/setFileAtomic';

import { rmSync } from 'node:fs';
import { asMechQuarantinePaths } from './asMechQuarantinePaths';

/**
 * .what = lift one line's quarantine: clear its strikes and remove its marker, in one step
 * .why = the strikes go with the marker, so one breach after the lift cannot re-trip the line on
 *   strikes it already paid for (the nheuron `quarantine del`)
 *
 * .note = the strike file becomes `#since <now>`: the trip reads no run at or before it, so the
 *   window starts clean even though the ledger keeps every run
 * .note = a release by trial keeps a stub `tools/<key>.released` (`released.by: trial`, `at`,
 *   `window_s`): a re-trip inside one window of it marks the new marker `trial: refused`. a plain
 *   lift removes any stub
 * .note = idempotent: an absent marker or stub is no error
 * .note = a blind write: a caller lifts through `setMechQuarantineLifted`, which owns the order and
 *   the refusals; only it and the tests call this
 */
export const delMechQuarantineMarker = (input: {
  quarantineDir: string;
  key: string;
  nowS: number;
  releasedBy: { kind: 'plain' } | { kind: 'trial'; windowS: number };
}): void => {
  const { markerPath, stubPath, strikesPath } = asMechQuarantinePaths({
    quarantineDir: input.quarantineDir,
    key: input.key,
  });

  // the strikes: cleared, with a floor the trip never reads past
  setFileAtomic({ path: strikesPath, content: `#since ${input.nowS}\n` });

  // the stub: written by a trial, removed by a plain lift
  if (input.releasedBy.kind === 'trial') {
    setFileAtomic({
      path: stubPath,
      content: `released.by: trial\nat: ${input.nowS}\ntool: ${input.key}\nwindow_s: ${input.releasedBy.windowS}\n`,
    });
  }
  if (input.releasedBy.kind === 'plain') rmSync(stubPath, { force: true });

  // the marker: removed last, so a failure above leaves the line benched
  rmSync(markerPath, { force: true });
};

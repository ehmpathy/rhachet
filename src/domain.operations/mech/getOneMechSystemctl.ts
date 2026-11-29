import { spawnSync } from 'node:child_process';

/**
 * .what = one call of the user systemd manager: its exit and its stdout
 * .why = every unit verb reads and moves units through this one seam, so a test injects a stand-in
 *
 * .note = `status` is null where the binary could not start (absent, or killed)
 */
export type MechSystemctl = (input: { args: string[] }) => {
  status: number | null;
  stdout: string;
};

/**
 * .what = the systemctl of this host, scoped to the user manager
 * .why = a unit quarantine moves only the human's own units, never the system's
 *
 * .note = `binary` is `systemctl`, else the stand-in a caller names (RHACHET_MECH_SYSTEMCTL)
 * .note = each call is bounded at 30s, so a hung manager cannot hang a unit's stop
 */
export const getOneMechSystemctl =
  (input: { binary: string }): MechSystemctl =>
  ({ args }) => {
    const result = spawnSync(input.binary, ['--user', ...args], {
      encoding: 'utf-8',
      timeout: 30_000,
    });
    return { status: result.status, stdout: result.stdout ?? '' };
  };

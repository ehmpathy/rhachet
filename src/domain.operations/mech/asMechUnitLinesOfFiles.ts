import type { MechLine } from '@src/domain.objects/MechLine';

import { asMechLedgerKey } from './asMechLedgerKey';
import type { MechRecordLine } from './asMechRecordLines';
import { assertMechLedgerKeyFits } from './assertMechLedgerKeyFits';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

/**
 * .what = one priced `cron:` or `daemon:` line that runs as a user systemd unit
 * .why = the trip reads a record line; a unit line is one, plus the names systemd knows it by
 *
 * .note = `unit` is the service that runs; a cron that names only its `timer:` runs the service of
 *   the timer's own base name (`nightly.timer` runs `nightly.service`), as systemd runs it
 * .note = `timer` is the systemd timer a line names; null where it names none, or names a
 *   calendar (the bench and the release then reach `<unit base>.timer`)
 * .note = `cpuPerMinute` is a daemon's bound per wall minute; null where the line declares none
 */
export interface MechUnitLine extends MechRecordLine {
  kind: 'cron' | 'daemon';
  unit: string;
  timer: string | null;
  cpuPerMinute: number | null;
}

/**
 * .what = whether a mech line is a cron or daemon line that runs as a unit of its own
 * .note = an `in:` part is measured by its parent; a `drop:` line runs no more
 * .note = a line with no `unit:` runs as a unit only where its `timer:` names a systemd timer
 *   (`nightly.timer`); a calendar or a tick name (`*-*-* 03:00`, `heartbeat`) runs as no unit
 */
const isUnitLine = (
  line: MechLine,
): line is MechLine & { kind: 'cron' | 'daemon' } =>
  (line.kind === 'cron' || line.kind === 'daemon') &&
  line.parent === null &&
  !line.drop &&
  (line.unit !== null || (line.timer ?? '').endsWith('.timer'));

/**
 * .what = the service a unit line runs: its `unit:`, else the service of its timer's base name
 */
const asServiceOfLine = (input: { line: MechLine }): string =>
  input.line.unit ??
  `${(input.line.timer ?? '').replace(/\.timer$/, '')}.service`;

/**
 * .what = every priced line of the repo that runs as a user systemd unit
 * .why = the unit strike, poll, census and release read one list, keyed as the hooks are keyed,
 *   so a unit's ledger entries and its marker meet the same verbs a hook's do
 */
export const asMechUnitLinesOfFiles = (input: {
  files: MechFileOfRole[];
}): MechUnitLine[] =>
  input.files.flatMap((found) =>
    found.file.lines.filter(isUnitLine).map((line): MechUnitLine => {
      const author = `repo=${found.repoSlug}/role=${found.roleSlug}`;
      const key = asMechLedgerKey({ author, lineName: line.name });
      assertMechLedgerKeyFits({ key, path: found.path, lineName: line.name });
      return {
        key,
        author,
        command: line.run ?? '',
        lineName: line.name,
        safety: line.safety,
        cpu: line.cost.pute.cpu,
        wall: line.cost.time.wall,
        breach: {
          runs: line.breach.runs,
          windowS: line.breach.window.seconds,
        },
        kind: line.kind,
        unit: asServiceOfLine({ line }),
        timer: (line.timer ?? '').endsWith('.timer') ? line.timer : null,
        cpuPerMinute: line.cost.pute.cpuPerMinute,
      };
    }),
  );

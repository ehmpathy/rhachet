import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname } from 'node:path';
import type { MechSystemctl } from './getOneMechSystemctl';

/**
 * .what = write the unit quarantine's systemd files, reload the manager, and start the poll
 * .why = a priced unit is measured only once its drop-in is in place; the files are the whole of
 *   the install, so the write is an upsert of each
 *
 * .note = idempotent: a file whose body already matches is left as it is, and is named `kept`
 * .note = each file is written by tmp + rename, so systemd never reads half of one
 * .note = `daemon-reload` runs once, after every write; the poll timer is enabled with `--now`
 *   only where the caller asks (`isPollEnabled`)
 */
export const setMechUnitDropins = (
  input: {
    files: Array<{ path: string; body: string }>;
    pollTimer: string;
    isPollEnabled: boolean;
  },
  context: { systemctl: MechSystemctl },
): { written: string[]; kept: string[] } => {
  const isKept = (file: { path: string; body: string }): boolean =>
    existsSync(file.path) && readFileSync(file.path, 'utf-8') === file.body;
  const kept = input.files.filter(isKept).map((file) => file.path);
  const toWrite = input.files.filter((file) => !isKept(file));

  // each file, whole or not at all
  toWrite.forEach((file) => {
    mkdirSync(dirname(file.path), { recursive: true });
    const temp = `${file.path}.tmp.${process.pid}`;
    writeFileSync(temp, file.body);
    renameSync(temp, file.path);
  });

  // the manager reads them, then the poll starts where asked
  context.systemctl({ args: ['daemon-reload'] });
  if (input.isPollEnabled)
    context.systemctl({ args: ['enable', '--now', input.pollTimer] });
  return { written: toWrite.map((file) => file.path), kept };
};

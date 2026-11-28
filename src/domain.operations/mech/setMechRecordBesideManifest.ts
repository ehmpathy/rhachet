import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { asMechRecordPathOfManifest } from './asMechRecordPathOfManifest';
import { asMechRecordText } from './asMechRecordText';
import { getAllMechFilesOfRepo } from './getAllMechFilesOfRepo';


/**
 * .what = writes the compiled per-hook record beside a manifest, or removes it where no rule's
 *   role has a mech.yml
 * .why = the dispatcher reads this record on each call; init is its one writer (F8)
 *
 * .note = idempotent in content; its mtime moves each init, since a stale check compares
 *   each source's mtime to it
 * .note = `written` reads true only where the content changed
 */
export const setMechRecordBesideManifest = (input: {
  manifestPath: string;
  rules: HookDispatchRule[];
  repoPath: string;
}): { recordPath: string; written: boolean } => {
  const recordPath = asMechRecordPathOfManifest({
    manifestPath: input.manifestPath,
  });
  const text = asMechRecordText({
    rules: input.rules,
    mechFiles: getAllMechFilesOfRepo({ repoPath: input.repoPath }),
  });

  // no source: a prior record goes, so a dispatcher never reads a price no file declares
  if (text === null) {
    if (existsSync(recordPath)) rmSync(recordPath);
    return { recordPath, written: false };
  }

  // write it each init, even unchanged: its mtime must pass every source, or an edit that
  //   leaves the record the same reads as stale on every call after
  const isChanged =
    !existsSync(recordPath) || readFileSync(recordPath, 'utf8') !== text;
  writeFileSync(recordPath, text);
  return { recordPath, written: isChanged };
};

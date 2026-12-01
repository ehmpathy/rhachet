import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { rmSync } from 'node:fs';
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
    rmSync(recordPath, { force: true });
    return { recordPath, written: false };
  }

  // write it each init, even unchanged: its mtime must pass every source, or an edit that
  //   leaves the record the same reads as stale on every call after
  // write it whole: a live dispatcher reads it on each call, and must see the old or the new
  //   record, never a torn one
  const isChanged = getFileContentOrNull({ path: recordPath }) !== text;
  setFileAtomic({ path: recordPath, content: text });
  return { recordPath, written: isChanged };
};

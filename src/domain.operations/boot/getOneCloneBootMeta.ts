import { MalfunctionError } from 'helpful-errors';

import { existsSync, readFileSync } from 'node:fs';
import type { CloneBootMeta } from './CloneBootMeta';

/**
 * .what = the meta a clone boot dir has, or null where it has none
 * .why = the sweep and the drift reader each key on these hashes; one reader keeps the parse
 *        and its fault in one place
 * .note = a meta that does not parse, or lacks the booted hash, fails loud with its path: a quiet
 *         null would read a corrupt dir as a clone with no recorded boot
 */
export const getOneCloneBootMeta = (input: {
  path: string;
}): CloneBootMeta | null => {
  // no meta means no clone boot was recorded here
  if (!existsSync(input.path)) return null;

  // parse it; a malformed meta names its path. a read fault throws as it is
  const raw = readFileSync(input.path, 'utf8');
  const parsed = ((): Partial<CloneBootMeta> | null => {
    try {
      return JSON.parse(raw);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      return null;
    }
  })();
  const hash = parsed?.booted?.hash;
  if (typeof hash !== 'string' || hash.length === 0)
    throw new MalfunctionError('the clone boot meta is malformed', {
      path: input.path,
      hint: 'the clone cannot be read for drift; reboot it to load the current boot',
    });

  // the drift key is optional: an enroll writes it right after the boot
  const against = parsed?.drift?.against;
  return {
    booted: { hash },
    drift: typeof against === 'string' ? { against } : null,
  };
};

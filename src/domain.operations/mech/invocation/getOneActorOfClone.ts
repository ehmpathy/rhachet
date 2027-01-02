import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';

import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the actor that a clone is of, by whose dir that clone is in; null where no dir has it
 * .why = a record says who did it by both, and only the clone is in the env
 *
 * .note = `actor_of`, in `start.rs`, asks the same
 */
export const getOneActorOfClone = (input: {
  clone: string | null;
  tree: string;
}): string | null => {
  const { clone } = input;
  if (clone === null) return null;
  const dir = join(input.tree, '.agent', '.actors');
  const own = join('clones', `serial=${asPathSegmentOfUri({ uri: clone })}`);
  return (
    getAllDirEntriesOrNone({ dir }).find((actor) =>
      existsSync(join(dir, actor, own)),
    ) ?? null
  );
};

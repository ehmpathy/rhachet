import { isPresent } from 'type-fns';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { asCloneSerialFromDirName } from '../clone/asCloneSerialFromDirName';
import { getCloneBootPaths } from './getCloneBootPaths';

/**
 * .what = the serial of every clone of an actor that holds a clone boot, sorted
 * .why = the drift sweep writes one drift per clone; a stable order keeps its readout and its
 *        fault list the same run to run
 * .note = an actor with no `clones/` dir has no clone yet; an entry that is no clone dir, or a
 *         clone dir with no clone boot (a resume, a clone from before boot drift), is left out
 * .note = a dir with no meta is no clone boot yet: a spawn writes its boot, then its meta, so a
 *         sweep in that window would fault on a half-written dir
 */
export const getAllCloneSerialsWithBoot = (input: {
  actorDir: string;
}): string[] => {
  // no clones dir means no clone has spawned yet
  const clonesDir = join(input.actorDir, 'clones');
  if (!existsSync(clonesDir)) return [];

  // each clone dir whose clone boot holds its meta, by the serial its name carries
  return readdirSync(clonesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => asCloneSerialFromDirName({ dirName: entry.name }))
    .filter(isPresent)
    .filter((serial) =>
      existsSync(
        getCloneBootPaths({ actorDir: input.actorDir, serial }).metaJson,
      ),
    )
    .sort();
};

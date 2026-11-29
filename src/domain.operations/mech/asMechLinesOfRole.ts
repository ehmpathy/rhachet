import type { MechLine } from '@src/domain.objects/MechLine';

import type { MechFileOfRole } from './getAllMechFilesOfRepo';

/**
 * .what = the lines that price one role: its package's lines, with each mod line laid over
 *   the package line of the same name
 * .why = a repo tunes a package role with a mod and no release; the mod's line wins by name
 *
 * .note = each line comes back with the mech.yml it was read from, so a later refusal and
 *   the compiled record name that file
 */
export const asMechLinesOfRole = (input: {
  mechFiles: MechFileOfRole[];
  repoSlug: string;
  roleSlug: string;
}): Array<{ line: MechLine; path: string }> => {
  const ofPackage = input.mechFiles.filter(
    (one) => one.repoSlug === input.repoSlug && one.roleSlug === input.roleSlug,
  );
  const ofMod = input.mechFiles.filter(
    (one) =>
      one.repoSlug === '.mods' &&
      one.roleSlug === input.roleSlug &&
      input.repoSlug !== '.mods',
  );
  const linesOfMod = ofMod.flatMap((one) =>
    one.file.lines.map((line) => ({ line, path: one.path })),
  );
  const namesOfMod = new Set(linesOfMod.map(({ line }) => line.name));
  const linesOfPackage = ofPackage
    .flatMap((one) => one.file.lines.map((line) => ({ line, path: one.path })))
    .filter(({ line }) => !namesOfMod.has(line.name));
  return [...linesOfPackage, ...linesOfMod];
};

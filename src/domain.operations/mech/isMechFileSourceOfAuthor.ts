import type { MechFileOfRole } from './getAllMechFilesOfRepo';

/**
 * .what = is this mech.yml a source of a rule by this author?
 * .why = a role's own mech.yml prices its rules, and a mod prices the rules of the role of its
 *   slug, whichever repo supplies that role
 */
export const isMechFileSourceOfAuthor = (input: {
  mechFile: MechFileOfRole;
  author: string;
}): boolean =>
  input.author.endsWith(`/role=${input.mechFile.roleSlug}`) &&
  (input.mechFile.repoSlug === '.mods' ||
    input.author ===
      `repo=${input.mechFile.repoSlug}/role=${input.mechFile.roleSlug}`);

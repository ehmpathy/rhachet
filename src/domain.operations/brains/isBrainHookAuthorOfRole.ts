import { asRoleSlugOfBrainHookAuthor } from '@src/domain.operations/brains/asRoleSlugOfBrainHookAuthor';

/**
 * .what = whether a hook author names a role: `repo=<repo>/role=<role>`
 * .why = a role-authored hook is the one rhachet owns — synced, pruned, narrowed, moved into the
 *   dispatch manifest; a hook of any other author (a human's, the dispatcher's) is never touched
 * .note = read through `asRoleSlugOfBrainHookAuthor`, the one parse of an author
 */
export const isBrainHookAuthorOfRole = (input: { author: string }): boolean =>
  asRoleSlugOfBrainHookAuthor({ author: input.author }) !== null;

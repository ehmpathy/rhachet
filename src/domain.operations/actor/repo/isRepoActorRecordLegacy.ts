/**
 * .what = whether an extant repo actor record predates the curated ambient set — it lacks
 *         the `rolesCurated` mark that only the record converge writes
 * .why = such a record was written whole by an enroll, with every linked role, lenses too,
 *        so it is re-seeded once (F7). the mark sits in the record itself, so no other
 *        writer can flip it: a `roles link`, which rewrites the `.actors/.gitignore`, leaves
 *        a legacy record legacy
 *
 * .note = an absent record is never legacy; it is created, not re-seeded
 */
export const isRepoActorRecordLegacy = (input: {
  record: { rolesCurated: boolean } | null;
}): boolean => input.record !== null && !input.record.rolesCurated;

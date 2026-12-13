/**
 * .what = the report lines for a `prepare:rhachet` rewrite, or null when naught changed
 * .why = the rewrite reports in the shape `persistPrepareEntries` uses, so a human reads one
 *        block for every prepare change; a pure transformer keeps the shape one-owned
 */
export const asPrepareRhachetBareReportLines = (input: {
  effect: 'ABSENT' | 'FOUND' | 'UPDATED';
  command: { before: string; after: string } | null;
}): string[] | null => {
  if (input.effect !== 'UPDATED' || !input.command) return null;
  return [
    '📦 persist prepare entries...',
    '   ↻ [updated] scripts["prepare:rhachet"]',
    `      └─ ${input.command.after}`,
  ];
};

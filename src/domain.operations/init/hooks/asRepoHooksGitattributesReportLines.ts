/**
 * .what = the report lines for a `.gitattributes` findsert, or none where every line was found
 * .why = `rhx init --hooks` says what it added to a file the human did not ask it to touch
 */
export const asRepoHooksGitattributesReportLines = (input: {
  result: { effect: 'FOUND' | 'APPENDED' | 'CREATED'; linesAdded: number };
}): string[] => {
  if (input.result.effect === 'FOUND') return [];
  const { linesAdded } = input.result;
  const lineNoun = linesAdded === 1 ? 'line' : 'lines';
  return [
    '🪝 .gitattributes findserted',
    `   └─ ${linesAdded} ${lineNoun}, so a merge of the hook files keeps one whole side`,
    '',
  ];
};

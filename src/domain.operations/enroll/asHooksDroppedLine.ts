/**
 * .what = the receipt enroll prints when it drops the hooks or rules of roles no link names
 * .why = the drop rewrites a tracked file, so the human learns which roles, how many, and which file
 *
 * .note = on stderr, beside enroll's other receipts; one tree per file, and none when naught was cut
 * .note = a tree, so no line outgrows a terminal; the noun is singular for one
 */
export const asHooksDroppedLine = (input: {
  kind: 'hooks' | 'rules';
  roles: string[];
  count: number;
  fileRel: string;
}): string | null => {
  // naught was dropped, so there is no receipt to print
  if (input.count === 0) return null;

  const noun = input.count === 1 ? input.kind.replace(/s$/, '') : input.kind;
  return [
    `ℹ dropped ${input.count} ${noun} of roles not linked`,
    `├─ roles = ${input.roles.join(', ')}`,
    `└─ from = ${input.fileRel}`,
  ].join('\n');
};

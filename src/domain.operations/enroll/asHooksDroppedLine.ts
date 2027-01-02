/**
 * .what = the one line enroll prints when it drops the hooks or rules of roles no link names
 * .why = the drop rewrites a tracked file, so the human learns which roles, how many, and which file
 *
 * .note = on stderr, beside enroll's other receipts; one line per file, and none when naught was cut
 */
export const asHooksDroppedLine = (input: {
  kind: 'hooks' | 'rules';
  roles: string[];
  count: number;
  fileRel: string;
}): string | null =>
  input.count === 0
    ? null
    : `ℹ dropped ${input.count} ${input.kind} of roles not linked (${input.roles.join(', ')}) from ${input.fileRel}`;

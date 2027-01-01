/**
 * .what = the body of one ini section of an aws config, from its header to the next header
 * .why = the login target and the device login read the same config one way, so they agree on
 *        which sso session a profile names
 */
export const asAwsIniSection = (input: {
  content: string;
  header: string;
}): string | null => {
  const lines = input.content.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === input.header);
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.trim().startsWith('['));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
};

/**
 * .what = the value of one key within an ini section body, or null when absent or blank
 * .why = one read of a key, shared by every cast of an aws config
 */
export const asAwsIniValue = (input: {
  section: string;
  key: string;
}): string | null => {
  const line = input.section
    .split('\n')
    .find((each) => each.trim().split('=')[0]?.trim() === input.key)
    ?.trim();

  // a key line with no `=` carries no value; never read the key's own name as one
  if (!line?.includes('=')) return null;
  const value = line.slice(line.indexOf('=') + 1).trim();
  return value ? value : null;
};

/**
 * .what = the text parsed as a json object, or the reason it is not one
 * .why = a reader of a file it wrote must tell a bad file (a data fault, named with a rewrite hint)
 *   from a defect in its own code (which must propagate with its own stack); only these two data
 *   faults are caught here
 * .note = a SyntaxError from `JSON.parse` and a parse that is not an object are the bad-file cases
 */
export const asJsonObjectOrFault = (input: {
  text: string;
}):
  | { status: 'ok'; value: Record<string, unknown> }
  | { status: 'fault'; reason: string } => {
  const parsed = ((): { value: unknown } | { reason: string } => {
    try {
      return { value: JSON.parse(input.text) };
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      return { reason: `${error.name}: ${error.message}` };
    }
  })();
  if ('reason' in parsed) return { status: 'fault', reason: parsed.reason };
  if (
    typeof parsed.value !== 'object' ||
    parsed.value === null ||
    Array.isArray(parsed.value)
  )
    return { status: 'fault', reason: 'the json is not an object' };
  return { status: 'ok', value: parsed.value as Record<string, unknown> }; // narrowed by the guard above; ts cannot narrow `unknown` to a record
};

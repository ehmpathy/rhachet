import { asKeyrackErroredFault } from '@src/domain.operations/keyrack/cli/asKeyrackErroredFault';

/**
 * .what = the line that closes the `which sso login?` branch when the login op refuses
 * .why = a refusal before any prompt leaves the branch open; a closed branch tells the reader
 *        the login ended here, and the glyph says who fixes it, as the errored row does
 *
 * .note = only the headline: the fix rides the errored row's tip, so it is not repeated here
 */
export const asSsoLoginRefusalLine = (input: { error: unknown }): string => {
  const glyph =
    asKeyrackErroredFault({ cause: input.error }) === 'constraint'
      ? '✋'
      : '💥';
  const message =
    input.error instanceof Error ? input.error.message : String(input.error);
  // a classed error heads its message with its own glyph and class; the line wears one glyph only
  const headline = (message.split('\n')[0] ?? '')
    .replace(/^\S+ \w*Error: /, '')
    .trim();
  return `${glyph} ${headline}`;
};

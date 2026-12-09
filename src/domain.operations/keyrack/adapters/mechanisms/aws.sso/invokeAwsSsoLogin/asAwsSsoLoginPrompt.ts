/**
 * .what = the facts a human needs to finish an `aws sso login`, read from the cli's output
 */
export type AwsSsoLoginPrompt =
  | {
      flow: 'device-code';
      url: string;
      code: string;
      viaAutofill: boolean;
    }
  | {
      flow: 'browser';
      url: string;
      code: null;
      viaAutofill: false;
    };

/**
 * .what = scrape the login prompt out of what `aws sso login` printed so far
 * .why = the cli speaks prose, not data; this is the one place that reads it
 *
 * .note = two flows, two shapes:
 *   - device code prints a plain url, a code, and (newer clis) an autofill url that carries
 *     the code in its query. the autofill url is preferred: one tap, no transcription
 *   - the default browser flow (pkce) prints one `/authorize?` url and no code
 * .note = returns null until the prompt is whole; the caller decides when to stop and wait
 */
export const asAwsSsoLoginPrompt = (input: {
  output: string;
}): AwsSsoLoginPrompt | null => {
  const urlAutofill = input.output.match(
    /autofill the code[^:]*:\s*(https:\/\/\S+)/i,
  )?.[1];
  const urlPlain = input.output.match(
    /(?:open|visit) the following URL:\s*(https:\/\/\S+)/i,
  )?.[1];

  // the browser flow: an authorize url, and no code to show
  if (urlPlain && urlPlain.includes('/authorize?'))
    return { flow: 'browser', url: urlPlain, code: null, viaAutofill: false };

  // the device-code flow: the code may come from its own line, or from the autofill url
  const codeFromLine = input.output.match(
    /enter the code:\s*([A-Z0-9]+-[A-Z0-9]+)/i,
  )?.[1];
  const codeFromAutofill = urlAutofill?.match(/user_code=([A-Z0-9-]+)/i)?.[1];
  const code = codeFromLine ?? codeFromAutofill;
  const url = urlAutofill ?? urlPlain;
  if (!url || !code) return null;
  return { flow: 'device-code', url, code, viaAutofill: !!urlAutofill };
};

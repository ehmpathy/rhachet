import { asAwsSsoLoginPrompt } from './asAwsSsoLoginPrompt';

/**
 * .what = the device-code prose a current aws cli prints (#500, defect 3)
 */
const DEVICE_CODE_PLAIN = [
  'Browser will not be automatically opened.',
  'Please visit the following URL:',
  '',
  'https://d-90660aa711.awsapps.com/start/#/device',
  '',
  'Then enter the code:',
  '',
  'BPPH-FGHL',
  '',
].join('\n');
const DEVICE_CODE_AUTOFILL_LINE = [
  'Alternatively, you may visit the following URL which will autofill the code upon loading:',
  'https://d-90660aa711.awsapps.com/start/#/device?user_code=BPPH-FGHL',
  '',
].join('\n');

/**
 * .what = the default browser-flow (pkce) prose
 */
const BROWSER_FLOW = [
  'Attempting to automatically open the SSO authorization page in your default browser.',
  'If the browser does not open or you wish to use a different device to authorize this request, open the following URL:',
  '',
  'https://oidc.us-east-1.amazonaws.com/authorize?response_type=code&client_id=abc&redirect_uri=http%3A%2F%2F127.0.0.1%3A33149%2Foauth%2Fcallback&code_challenge_method=S256',
  '',
].join('\n');

const TEST_CASES = [
  {
    description:
      'device code, plain url + code → the plain url, not via autofill',
    given: { output: DEVICE_CODE_PLAIN },
    expect: {
      flow: 'device-code',
      url: 'https://d-90660aa711.awsapps.com/start/#/device',
      code: 'BPPH-FGHL',
      viaAutofill: false,
    },
  },
  {
    description:
      'device code, autofill line present → the autofill url is preferred',
    given: { output: DEVICE_CODE_PLAIN + DEVICE_CODE_AUTOFILL_LINE },
    expect: {
      flow: 'device-code',
      url: 'https://d-90660aa711.awsapps.com/start/#/device?user_code=BPPH-FGHL',
      code: 'BPPH-FGHL',
      viaAutofill: true,
    },
  },
  {
    description:
      'device code, code line not yet arrived but autofill url has it → the code from the url',
    given: { output: DEVICE_CODE_AUTOFILL_LINE },
    expect: {
      flow: 'device-code',
      url: 'https://d-90660aa711.awsapps.com/start/#/device?user_code=BPPH-FGHL',
      code: 'BPPH-FGHL',
      viaAutofill: true,
    },
  },
  {
    description: 'device code, url only so far → not whole yet',
    given: { output: DEVICE_CODE_PLAIN.split('Then enter')[0]! },
    expect: null,
  },
  {
    description: 'browser flow → the authorize url, no code',
    given: { output: BROWSER_FLOW },
    expect: {
      flow: 'browser',
      url: 'https://oidc.us-east-1.amazonaws.com/authorize?response_type=code&client_id=abc&redirect_uri=http%3A%2F%2F127.0.0.1%3A33149%2Foauth%2Fcallback&code_challenge_method=S256',
      code: null,
      viaAutofill: false,
    },
  },
  {
    description: 'prose the scrape does not know → null',
    given: { output: 'Visit your portal, type the secret words, and wait.\n' },
    expect: null,
  },
];

describe('asAwsSsoLoginPrompt', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asAwsSsoLoginPrompt(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});

import { given, then, when } from 'test-fns';

import { asAwsSsoLoginPromptLines } from './asAwsSsoLoginPromptLines';

describe('asAwsSsoLoginPromptLines', () => {
  given('[case1] a device-code prompt', () => {
    when('[t0] rendered', () => {
      const lines = asAwsSsoLoginPromptLines({
        indent: '   │  ',
        prompt: {
          flow: 'device-code',
          url: 'https://d-90660aa711.awsapps.com/start/#/device?user_code=BPPH-FGHL',
          code: 'BPPH-FGHL',
          viaAutofill: true,
        },
        hostname: 'grove-7',
        age: 'just now',
        bound: '10m',
      });

      then(
        'it names the mode, the box that asked, the link, and the code',
        () => {
          const text = lines.join('\n');
          expect(text).toContain('mode: device-code, no browser on this box');
          expect(text).toContain('asked by: grove-7 (this box), just now');
          expect(text).toContain(
            'approve only if you expected this code from grove-7',
          );
          expect(text).toContain(
            '🔗 https://d-90660aa711.awsapps.com/start/#/device?user_code=BPPH-FGHL',
          );
          expect(text).toContain('🔑 BPPH-FGHL');
        },
      );

      then('it matches the snapshot', () => {
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case2] a browser-flow prompt', () => {
    when('[t0] rendered', () => {
      const lines = asAwsSsoLoginPromptLines({
        indent: '   │  ',
        prompt: {
          flow: 'browser',
          url: 'https://oidc.us-east-1.amazonaws.com/authorize?response_type=code',
          code: null,
          viaAutofill: false,
        },
        hostname: 'laptop',
        age: 'just now',
        bound: '10m',
      });

      then('it names the mode and the url, with no code line', () => {
        const text = lines.join('\n');
        expect(text).toContain('mode: browser, opened on this box');
        expect(text).toContain(
          '🔗 https://oidc.us-east-1.amazonaws.com/authorize?response_type=code',
        );
        expect(text).not.toContain('🔑');
      });

      then('it matches the snapshot', () => {
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });
});

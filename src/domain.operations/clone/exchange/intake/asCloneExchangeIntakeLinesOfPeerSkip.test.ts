import { given, then } from 'test-fns';

import { asCloneExchangeIntakeLinesOfPeerSkip } from './asCloneExchangeIntakeLinesOfPeerSkip';

describe('asCloneExchangeIntakeLinesOfPeerSkip', () => {
  given('a stop that skipped its intake for a peer stop', () => {
    then('the notice names the cause, and says no fix is needed', () => {
      const lines = asCloneExchangeIntakeLinesOfPeerSkip();
      expect(lines[0]).toContain('intake capture skipped');
      expect(lines.join('\n')).toContain('a peer stop of this clone');
      expect(lines.join('\n')).toContain('fix = none needed');
    });
  });
});

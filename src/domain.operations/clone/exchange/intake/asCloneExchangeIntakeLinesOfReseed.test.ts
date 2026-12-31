import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeLinesOfReseed } from './asCloneExchangeIntakeLinesOfReseed';

describe('asCloneExchangeIntakeLinesOfReseed', () => {
  given('no transcript reseeded', () => {
    then('no line is shown', () => {
      expect(asCloneExchangeIntakeLinesOfReseed({ reseeded: [] })).toEqual([]);
    });
  });

  given('two transcripts reseeded', () => {
    when('the lines are read', () => {
      then(
        'each transcript gets its own four lines, with its offset and size',
        () => {
          const lines = asCloneExchangeIntakeLinesOfReseed({
            reseeded: [
              { transcript: 't1', offset: 900, size: 120 },
              { transcript: 't2', offset: 50, size: 10 },
            ],
          });
          expect(lines).toHaveLength(8);
          expect(lines).toContain('   ├─ transcript = t1');
          expect(lines).toContain('   ├─ offset = 900, size = 120');
          expect(lines).toContain('   ├─ transcript = t2');
          expect(lines).toContain('   ├─ offset = 50, size = 10');
        },
      );
    });
  });
});

import { asSystemdWord } from './asSystemdWord';

const TEST_CASES = [
  {
    description: 'a space stays in the one word',
    given: '/home/a surfer/bin',
    expect: '"/home/a surfer/bin"',
  },
  {
    description: 'a percent is doubled, or systemd reads it as its own',
    given: '/waves/100%h',
    expect: '"/waves/100%%h"',
  },
  {
    description: 'a quote and a backslash are escaped',
    given: 'a"b\\c',
    expect: '"a\\"b\\\\c"',
  },
  {
    description: 'a dollar is left to whoever writes an ExecStart',
    given: '/waves/$HOME',
    expect: '"/waves/$HOME"',
  },
];

describe('asSystemdWord', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asSystemdWord({ text: thisCase.given })).toEqual(thisCase.expect);
    });
});

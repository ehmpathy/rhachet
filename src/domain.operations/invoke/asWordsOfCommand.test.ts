import { asWordsOfCommand } from './asWordsOfCommand';

const TEST_CASES = [
  {
    description: 'plain words, with more than one space between',
    given: '  rhx tide.log   --spot  reef ',
    expect: { words: ['rhx', 'tide.log', '--spot', 'reef'], lack: null },
  },
  {
    description:
      'a quoted word keeps its spaces, and may sit beside a plain part',
    given: `rhx tide.log --spot='the reef' "low tide"`,
    expect: {
      words: ['rhx', 'tide.log', '--spot=the reef', 'low tide'],
      lack: null,
    },
  },
  {
    description: 'single quotes take what a shell acts on',
    given: `rhx tide.log '$HOME | *'`,
    expect: { words: ['rhx', 'tide.log', '$HOME | *'], lack: null },
  },
  {
    description: 'a pipe',
    given: 'rhx tide.log | head',
    expect: { words: null, lack: 'it has a pipe outside single quotes' },
  },
  {
    description: 'a `$` in double quotes',
    given: 'rhx tide.log "$HOME"',
    expect: { words: null, lack: 'it has a `$` outside single quotes' },
  },
  {
    description: 'a `~` at the start of a word',
    given: 'rhx tide.log ~/reef',
    expect: { words: null, lack: 'it has a `~` outside single quotes' },
  },
  {
    description: 'a `~` amid a word',
    given: 'rhx tide.log reef~1',
    expect: { words: ['rhx', 'tide.log', 'reef~1'], lack: null },
  },
  {
    description: 'a quote with no end',
    given: "rhx tide.log 'reef",
    expect: { words: null, lack: 'it has a quote that never ends' },
  },
  {
    description: 'no word at all',
    given: '  ',
    expect: { words: [], lack: null },
  },
];

describe('asWordsOfCommand', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asWordsOfCommand({ command: thisCase.given })).toEqual(
        thisCase.expect,
      );
    });
});

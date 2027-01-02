import { asMechCureAsk, type MechCureAsk } from './asMechCureAsk';

const CASES: {
  description: string;
  given: unknown;
  expect: MechCureAsk | null;
}[] = [
  {
    description: 'a command',
    given: { tool_name: 'Bash', tool_input: { command: 'ls' }, cwd: '/a' },
    expect: { kind: 'command', command: 'ls', cwd: '/a' },
  },
  {
    description: 'a read of one file',
    given: { tool_name: 'Read', tool_input: { file_path: 'x' }, cwd: '/a' },
    expect: { kind: 'read', path: 'x', cwd: '/a' },
  },
  ...['Edit', 'MultiEdit', 'Write'].flatMap((tool) => [
    {
      description: `a write, by ${tool}`,
      given: { tool_name: tool, tool_input: { file_path: 'x' }, cwd: '/a' },
      expect: { kind: 'write' as const, path: 'x', cwd: '/a' },
    },
  ]),
  {
    description: 'a tool that reads many files',
    given: { tool_name: 'Glob', tool_input: { file_path: 'x' }, cwd: '/a' },
    expect: null,
  },
  {
    description: 'a command that is no text',
    given: { tool_name: 'Bash', tool_input: { command: 7 }, cwd: '/a' },
    expect: null,
  },
  {
    description: 'no dir to read it from',
    given: { tool_name: 'Bash', tool_input: { command: 'ls' } },
    expect: null,
  },
];

describe('asMechCureAsk', () => {
  for (const thisCase of CASES)
    test(thisCase.description, () => {
      expect(asMechCureAsk({ json: JSON.stringify(thisCase.given) })).toEqual(
        thisCase.expect,
      );
    });
  test('no json at all', () => {
    expect(asMechCureAsk({ json: '{"tool_name": "Bash' })).toEqual(null);
    expect(asMechCureAsk({ json: '' })).toEqual(null);
  });
});

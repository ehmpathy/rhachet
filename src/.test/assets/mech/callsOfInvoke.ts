/**
 * .what = the calls a trigg may make, and what each has to be read as
 * .why = one list for the reader alone, for the real `rhx`, and for the hook dispatcher, so the three
 *   can't come apart
 */
export const CALLS_READ: {
  description: string;
  invoke: string;
  expect: {
    skill: string;
    repo: string | null;
    role: string | null;
    args: string[];
  };
}[] = [
  {
    description: 'plain words',
    invoke: 'rhx echo-args --kind review ./a/b.ts',
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', '--kind', 'review', './a/b.ts'],
    },
  },
  {
    description: 'by npx, more than one space, and space at both ends',
    invoke: '  npx rhx   echo-args  one ',
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', 'one'],
    },
  },
  {
    description: 'by the path of its bin',
    invoke: './node_modules/.bin/rhx echo-args',
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args'],
    },
  },
  {
    description: 'single quotes keep each letter as it is',
    invoke: `rhx echo-args 'a b' '$HOME | \\d+ "x" *'`,
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', 'a b', '$HOME | \\d+ "x" *'],
    },
  },
  {
    description: 'double quotes',
    invoke: `rhx echo-args "it's a > b; ok"`,
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', "it's a > b; ok"],
    },
  },
  {
    description: 'quotes inside a word',
    invoke: `rhx echo-args --what='a b'"c d"e`,
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', '--what=a bc de'],
    },
  },
  {
    description: 'an empty arg, the last one too',
    invoke: `rhx echo-args '' x ""`,
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', '', 'x', ''],
    },
  },
  {
    description: 'a `--`, and all after it',
    invoke: 'rhx echo-args -- --attempts 3',
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', '--', '--attempts', '3'],
    },
  },
  {
    description: '--repo and --role after the skill',
    invoke: 'rhx echo-args --repo .this --role any one',
    expect: {
      skill: 'echo-args',
      repo: '.this',
      role: 'any',
      args: ['--skill', 'echo-args', '--repo', '.this', '--role', 'any', 'one'],
    },
  },
  {
    description: '--repo and --role at the end, past the args of the skill',
    invoke: 'rhx echo-args one --role=any --repo .this',
    expect: {
      skill: 'echo-args',
      repo: '.this',
      role: 'any',
      args: ['--skill', 'echo-args', 'one', '--role=any', '--repo', '.this'],
    },
  },
  {
    description: '--repo and --role before the skill, by the long form',
    invoke: 'npx rhachet run --repo .this --role any --skill echo-args one',
    expect: {
      skill: 'echo-args',
      repo: '.this',
      role: 'any',
      args: ['--repo', '.this', '--role', 'any', '--skill', 'echo-args', 'one'],
    },
  },
  {
    description: 'a short flag after the skill is its own',
    invoke: 'rhx echo-args -r dir --help',
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', '-r', 'dir', '--help'],
    },
  },
  {
    description: 'an --attempts past the first word of its own is the skill own',
    invoke: 'rhx echo-args one --attempts 3',
    expect: {
      skill: 'echo-args',
      repo: null,
      role: null,
      args: ['--skill', 'echo-args', 'one', '--attempts', '3'],
    },
  },
];

/**
 * .what = the lines that are no one call of a skill, and a word of why
 */
export const CALLS_REFUSED: {
  description: string;
  invoke: string;
  lack: string;
}[] = [
  { description: 'a variable', invoke: 'rhx x $HOME', lack: '`$`' },
  { description: 'one in double quotes', invoke: 'rhx x "$HOME"', lack: '`$`' },
  { description: 'a backtick', invoke: 'rhx x `date`', lack: 'backtick' },
  { description: 'a pipe', invoke: 'rhx x | rhx y', lack: 'pipe' },
  { description: 'an &&', invoke: 'rhx x && rhx y', lack: '`&`' },
  { description: 'a semicolon', invoke: 'rhx x; rhx y', lack: '`;`' },
  { description: 'a redirect', invoke: 'rhx x > out', lack: 'redirect' },
  { description: 'a glob', invoke: 'rhx x src/*.ts', lack: 'glob' },
  { description: 'a brace', invoke: 'rhx x {a,b}', lack: 'brace' },
  { description: 'a home dir', invoke: 'rhx x ~/a', lack: '`~`' },
  { description: 'a comment', invoke: 'rhx x # why', lack: 'comment' },
  { description: 'an escape', invoke: 'rhx x a\\ b', lack: 'backslash' },
  { description: 'two lines', invoke: 'rhx x\nrhx y', lack: 'second line' },
  { description: 'an open quote', invoke: "rhx x 'a", lack: 'never ends' },
  { description: 'empty', invoke: '', lack: 'no `rhx` call' },
  { description: 'no skill', invoke: 'rhx', lack: 'names no skill' },
  {
    description: 'a flag where the skill goes',
    invoke: 'rhx --repo .this x',
    lack: '`--repo`',
  },
  {
    description: 'another program',
    invoke: 'bash ./x.sh',
    lack: 'no `rhx` call',
  },
  {
    description: 'a command of ours',
    invoke: 'rhx init --hooks',
    lack: '`rhx init`',
  },
  {
    description: 'an init',
    invoke: 'rhachet run --init claude.hooks/x',
    lack: 'an init is no skill',
  },
  {
    description: 'a run with no skill',
    invoke: 'npx rhachet run one',
    lack: 'names no skill',
  },
  {
    description: 'an --attempts, which rhx refuses too',
    invoke: 'rhx x --attempts 3',
    lack: '`--attempts`',
  },
  {
    description: 'a --repo with no value',
    invoke: 'rhx x --repo',
    lack: '`--repo` has no value',
  },
];

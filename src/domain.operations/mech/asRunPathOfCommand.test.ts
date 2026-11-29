import { then } from 'test-fns';

import { asRunPathOfCommand } from './asRunPathOfCommand';

const TEST_CASES: Array<{
  description: string;
  command: string | null;
  expect: string | null;
}> = [
  {
    description: 'a bash command with a bare file name names no path',
    command: 'bash guard.sh',
    expect: null,
  },
  {
    description: 'a bash command with a path names that path',
    command: 'bash .agent/repo=a/role=b/guard.sh',
    expect: '.agent/repo=a/role=b/guard.sh',
  },
  {
    description: 'a lead ./ is cut',
    command: './bin/run.sh --flag',
    expect: 'bin/run.sh',
  },
  {
    description: 'the first word with a slash wins',
    command: 'node a/b.js c/d.js',
    expect: 'a/b.js',
  },
  {
    description: 'an rhx skill command names no file',
    command: 'rhx git.repo.test --what unit',
    expect: null,
  },
  {
    description: 'a null command names none',
    command: null,
    expect: null,
  },
  {
    description: 'an empty command names none',
    command: '',
    expect: null,
  },
  {
    description: 'a lone slash is a path',
    command: 'cat /',
    expect: '/',
  },
  {
    description: 'odd space between words is skipped',
    command: '  bash   \t x/y.sh ',
    expect: 'x/y.sh',
  },
  {
    description: 'a ../ lead is kept',
    command: '../up/run.sh',
    expect: '../up/run.sh',
  },
];

describe('asRunPathOfCommand', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(asRunPathOfCommand({ command: thisCase.command })).toEqual(
        thisCase.expect,
      );
    }),
  );
});

import { then } from 'test-fns';

import { asSystemdPropsOfShow } from './asSystemdPropsOfShow';

const TEST_CASES: Array<{
  description: string;
  text: string;
  expect: Record<string, string>;
}> = [
  {
    description: 'key=value lines read as a lookup',
    text: 'Result=success\nExecMainStatus=0\n',
    expect: { Result: 'success', ExecMainStatus: '0' },
  },
  {
    description: 'the first = splits, so a value keeps its own =',
    text: 'Environment=A=1 B=2',
    expect: { Environment: 'A=1 B=2' },
  },
  {
    description: 'a line with no = is no key',
    text: 'noise\nResult=done',
    expect: { Result: 'done' },
  },
  {
    description: 'an empty value is kept as empty',
    text: 'Result=',
    expect: { Result: '' },
  },
  {
    description: 'a later key of the same name wins',
    text: 'A=1\nA=2',
    expect: { A: '2' },
  },
  {
    description: 'empty text yields no keys',
    text: '',
    expect: {},
  },
  {
    description: 'a line that starts with = yields an empty key',
    text: '=x',
    expect: { '': 'x' },
  },
];

describe('asSystemdPropsOfShow', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(asSystemdPropsOfShow({ text: thisCase.text })).toEqual(
        thisCase.expect,
      );
    }),
  );
});

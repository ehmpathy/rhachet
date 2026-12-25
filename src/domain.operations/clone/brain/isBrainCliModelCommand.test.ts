import { isBrainCliModelCommand } from './isBrainCliModelCommand';

const TEST_CASES = [
  {
    description: 'a model swap with a choice',
    message: '/model haiku',
    expect: true,
  },
  { description: 'a bare model command', message: '/model', expect: true },
  {
    description: 'a model swap after a space',
    message: '  /model opus',
    expect: true,
  },
  {
    description: 'a model swap with a newline at its end',
    message: '/model opus\n',
    expect: true,
  },
  {
    description: 'a model swap with a tab',
    message: '/model\topus',
    expect: true,
  },
  {
    description: 'a swap in another case, since a false pass is the defect',
    message: '/Model opus',
    expect: true,
  },
  {
    description: 'a longer slash command that shares the prefix',
    message: '/modelx',
    expect: false,
  },
  { description: 'an effort command', message: '/effort high', expect: false },
  {
    description: 'prose that names the command mid-line',
    message: 'please run /model haiku',
    expect: false,
  },
  {
    description: 'a swap on a later line of a pasted message',
    message: 'hi there\n/model haiku',
    expect: true,
  },
  {
    description: 'a swap on a later line after a space',
    message: 'hi there\n  /model haiku\nthanks',
    expect: true,
  },
  {
    description: 'a later line that names the command mid-line',
    message: 'hi there\nplease run /model haiku',
    expect: false,
  },
  { description: 'an empty message', message: '', expect: false },
];

describe('isBrainCliModelCommand', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(isBrainCliModelCommand({ message: thisCase.message })).toEqual(
        thisCase.expect,
      );
    }),
  );
});

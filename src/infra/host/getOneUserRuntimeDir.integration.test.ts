import { getOneUserRuntimeDir } from './getOneUserRuntimeDir';

const TEST_CASES = [
  {
    description: 'it is set',
    given: '/run/elsewhere',
    expect: '/run/elsewhere',
  },
  {
    description: 'it is unset',
    given: undefined,
    expect: `/run/user/${process.getuid!()}`,
  },
  {
    description: 'it is empty',
    given: '',
    expect: `/run/user/${process.getuid!()}`,
  },
];

describe('getOneUserRuntimeDir', () => {
  const before = process.env['XDG_RUNTIME_DIR'];
  const setEnv = (value: string | undefined): void => {
    if (value === undefined) delete process.env['XDG_RUNTIME_DIR'];
    else process.env['XDG_RUNTIME_DIR'] = value;
  };
  afterEach(() => setEnv(before));

  for (const one of TEST_CASES)
    test(one.description, () => {
      setEnv(one.given);
      expect(getOneUserRuntimeDir()).toEqual(one.expect);
    });
});

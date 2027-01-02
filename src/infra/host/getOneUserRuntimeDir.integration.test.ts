import { given, then, when } from 'test-fns';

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

  TEST_CASES.forEach((one, index) =>
    given(`[case${index + 1}] XDG_RUNTIME_DIR: ${one.description}`, () => {
      when('[t0] the runtime dir is asked', () => {
        then('it is the one of the user', () => {
          setEnv(one.given);
          expect(getOneUserRuntimeDir()).toEqual(one.expect);
        });
      });
    }),
  );
});

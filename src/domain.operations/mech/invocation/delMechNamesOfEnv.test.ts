import { delMechNamesOfEnv } from './delMechNamesOfEnv';

const TEST_CASES: {
  description: string;
  given: Record<string, string>;
  expect: Record<string, string>;
}[] = [
  {
    description:
      'inside an invocation: each name goes, and so do the stand-ins',
    given: {
      RHACHET_MECH_DIR: '/repo/.agent/.cache/x',
      RHACHET_SOCK_FOR: 'tree',
      RHACHET_MECH_GATE: '/run/x.sock',
      RHACHET_MECH_HOOK: '123 …',
      PATH: '/opt/rhachet/bin/mech.refuse:/usr/bin:/bin',
      RHACHET_CLONE_SERIAL: 'abc',
      HOME: '/home/kai',
    },
    expect: {
      PATH: '/usr/bin:/bin',
      RHACHET_CLONE_SERIAL: 'abc',
      HOME: '/home/kai',
    },
  },
  {
    description: 'outside of one: it is left as it was',
    given: { PATH: '/usr/bin:/bin', HOME: '/home/kai' },
    expect: { PATH: '/usr/bin:/bin', HOME: '/home/kai' },
  },
  {
    description: 'no PATH: none is made up',
    given: { HOME: '/home/kai' },
    expect: { HOME: '/home/kai' },
  },
];

describe('delMechNamesOfEnv', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const env = { ...thisCase.given };
      delMechNamesOfEnv({ env });
      expect(env).toEqual(thisCase.expect);
    }),
  );
});

import type { CgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';

import {
  asMechUnwatchedText,
  type MechUnwatchedCause,
} from './asMechUnwatchedText';

const SOUND: CgroupDelegated = {
  root: '/sys/fs/cgroup/user.slice/user-1000.slice/user@1000.service',
  node: '/sys/fs/cgroup/user.slice/user-1000.slice/user@1000.service/app.slice',
  controllers: ['cpu', 'memory', 'pids'],
};

const TEST_CASES: {
  description: string;
  given: {
    cause: MechUnwatchedCause;
    delegated: CgroupDelegated;
    seat: string | null;
  };
}[] = [
  {
    description: 'a kind of box that no gate is built for',
    given: { cause: 'arch', delegated: SOUND, seat: null },
  },
  {
    description: 'an install with no gate in it',
    given: { cause: 'absent', delegated: SOUND, seat: null },
  },
  {
    description: 'a gate that was built for another kind of cpu',
    given: { cause: 'foreign', delegated: SOUND, seat: null },
  },
  {
    description: 'no runtime dir',
    given: { cause: 'no-runtime-dir', delegated: SOUND, seat: null },
  },
  {
    description: 'a kernel with no such tree',
    given: {
      cause: 'no-node',
      delegated: { root: null, why: 'no-tree' },
      seat: null,
    },
  },
  {
    description: 'a seat that is outside of its own tree',
    given: {
      cause: 'no-node',
      delegated: { root: null, why: 'no-user-manager' },
      seat: '/system.slice/ssh.service',
    },
  },
  {
    description: 'a gate that never came up',
    given: { cause: 'silent', delegated: SOUND, seat: '/user.slice/x' },
  },
];

describe('asMechUnwatchedText', () => {
  TEST_CASES.forEach((thisCase) =>
    test(`${thisCase.description}: why, and what to do`, () => {
      const text = asMechUnwatchedText({
        skill: 'skill://repo=surfschool/role=surfer/skill=wax.board',
        uid: 1000,
        ...thisCase.given,
      });
      expect(text).toContain('wax.board ran unwatched');
      expect(text).toMatchSnapshot();
    }),
  );
});

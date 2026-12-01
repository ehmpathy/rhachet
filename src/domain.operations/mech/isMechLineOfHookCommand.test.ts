import { then } from 'test-fns';

import { genSampleMechLine } from '@src/.test/assets/genSampleMechLine';
import type { MechLine } from '@src/domain.objects/MechLine';

import { isMechLineOfHookCommand } from './isMechLineOfHookCommand';

const TEST_CASES: Array<{
  description: string;
  line: Partial<MechLine>;
  command: string;
  roleSlug?: string;
  expect: boolean;
}> = [
  {
    description: 'a run that names the same file binds',
    line: { name: 'other', run: 'bash hooks/guard.sh' },
    command: 'bash hooks/guard.sh',
    expect: true,
  },
  {
    description: 'a lead ./ on either side is no difference',
    line: { name: 'other', run: 'bash ./hooks/guard.sh' },
    command: 'bash hooks/guard.sh',
    expect: true,
  },
  {
    description: 'a front that names the same file binds',
    line: {
      name: 'other',
      run: 'bash hooks/guard.fast.sh',
      front: 'bash hooks/guard.sh',
    },
    command: 'bash hooks/guard.sh',
    expect: true,
  },
  {
    description: 'a name that is the file name binds',
    line: { name: 'guard', run: null },
    command: 'bash hooks/guard.sh',
    expect: true,
  },
  {
    description: 'a name with the role prefix binds by the bare file name',
    line: { name: 'mechanic.guard', run: null },
    command: 'bash hooks/guard.sh',
    expect: true,
  },
  {
    description: 'a name with the role prefix binds by the full file name',
    line: { name: 'mechanic.guard', run: null },
    command: 'bash hooks/mechanic.guard.sh',
    expect: true,
  },
  {
    description: 'a file with no .sh suffix binds by its name',
    line: { name: 'guard', run: null },
    command: 'bash hooks/guard',
    expect: true,
  },
  {
    description: 'a prefix of another role is no bare name',
    line: { name: 'other.guard', run: null },
    command: 'bash hooks/guard.sh',
    expect: false,
  },
  {
    description: 'a different file and name does not bind',
    line: { name: 'sweep', run: 'bash hooks/sweep.sh' },
    command: 'bash hooks/guard.sh',
    expect: false,
  },
  {
    description: 'a command with no file path binds none, even by name',
    line: { name: 'guard', run: 'bash hooks/guard.sh' },
    command: 'rhx guard',
    expect: false,
  },
  {
    description: 'an empty command binds none',
    line: { name: 'guard', run: null },
    command: '',
    expect: false,
  },
  {
    description: 'a line with no run and no front falls back to its name',
    line: { name: 'sweep', run: null, front: null },
    command: 'bash hooks/guard.sh',
    expect: false,
  },
  {
    description: 'a name that only ends with the file name does not bind',
    line: { name: 'big-guard', run: null },
    command: 'bash hooks/guard.sh',
    expect: false,
  },
];

describe('isMechLineOfHookCommand', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        isMechLineOfHookCommand({
          line: genSampleMechLine(thisCase.line),
          command: thisCase.command,
          roleSlug: thisCase.roleSlug ?? 'mechanic',
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});

import { then } from 'test-fns';

import { asMechUnitRunOfShow } from './asMechUnitRunOfShow';

const TEST_CASES: Array<{
  description: string;
  text: string;
  expect: ReturnType<typeof asMechUnitRunOfShow>;
}> = [
  {
    description: 'a clean exit reads cpu, wall, and status',
    text: [
      'CPUUsageNSec=2500000000',
      'ExecMainStartTimestampMonotonic=1000000',
      'ExecMainExitTimestampMonotonic=4500000',
      'ExecMainCode=1',
      'ExecMainStatus=0',
      'Result=success',
    ].join('\n'),
    expect: { cpu: 2500, wall: 3500, exit: 0, isTimeout: false },
  },
  {
    description: 'a signal kill reads as 128 plus the signal',
    text: ['ExecMainCode=2', 'ExecMainStatus=9', 'Result=signal'].join('\n'),
    expect: { cpu: -1, wall: -1, exit: 137, isTimeout: false },
  },
  {
    description: 'a timeout result is flagged',
    text: 'Result=timeout\nExecMainCode=2\nExecMainStatus=15',
    expect: { cpu: -1, wall: -1, exit: 143, isTimeout: true },
  },
  {
    description: 'a nonzero exit code is kept as is',
    text: 'ExecMainCode=1\nExecMainStatus=3',
    expect: { cpu: -1, wall: -1, exit: 3, isTimeout: false },
  },
  {
    description: 'empty text reads all unread',
    text: '',
    expect: { cpu: -1, wall: -1, exit: -1, isTimeout: false },
  },
  {
    description: 'a not-set cpu reads as unread',
    text: 'CPUUsageNSec=[not set]',
    expect: { cpu: -1, wall: -1, exit: -1, isTimeout: false },
  },
  {
    description: 'cpu under a ms floors to zero',
    text: 'CPUUsageNSec=999999',
    expect: { cpu: 0, wall: -1, exit: -1, isTimeout: false },
  },
  {
    description: 'a start of zero (never ran) leaves wall unread',
    text: 'ExecMainStartTimestampMonotonic=0\nExecMainExitTimestampMonotonic=500000',
    expect: { cpu: -1, wall: -1, exit: -1, isTimeout: false },
  },
  {
    description: 'an exit before the start leaves wall unread',
    text: 'ExecMainStartTimestampMonotonic=900\nExecMainExitTimestampMonotonic=100',
    expect: { cpu: -1, wall: -1, exit: -1, isTimeout: false },
  },
  {
    description: 'an exit at the start reads a wall of zero',
    text: 'ExecMainStartTimestampMonotonic=900\nExecMainExitTimestampMonotonic=900',
    expect: { cpu: -1, wall: 0, exit: -1, isTimeout: false },
  },
  {
    description: 'a start with no exit leaves wall unread',
    text: 'ExecMainStartTimestampMonotonic=900',
    expect: { cpu: -1, wall: -1, exit: -1, isTimeout: false },
  },
  {
    description: 'a status with no code reads as a signal',
    text: 'ExecMainStatus=2',
    expect: { cpu: -1, wall: -1, exit: 130, isTimeout: false },
  },
  {
    description: 'a status that is no whole number reads unread',
    text: 'ExecMainCode=1\nExecMainStatus=-1',
    expect: { cpu: -1, wall: -1, exit: -1, isTimeout: false },
  },
];

describe('asMechUnitRunOfShow', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(asMechUnitRunOfShow({ text: thisCase.text })).toEqual(
        thisCase.expect,
      );
    }),
  );
});

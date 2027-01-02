import type { MechInvocationReport } from '@src/domain.objects/mech/MechInvocationRecord';

/**
 * .what = what a gate measured of one invocation that worked for 3.2 s of the 4 s it ran
 */
export const genSampleMechReport = (): MechInvocationReport => ({
  used: {
    time: { wall: 'PT4S', cpu: 'PT3.2S' },
    iron: {
      ram: { size: { max: 'MiB 40', cache: 'B 0' } },
      disk: null,
    },
    proc: { width: 'TASK 1', depth: { max: 'TASK 9' } },
  },
  slowed: { byBudget: { 'iron.cpu.rate': 'PT0.5S' }, byBox: 'PT0.1S' },
  cleanup: {
    left: [],
    freed: { iron: { ram: { size: 'MiB 12' } }, proc: { depth: 'TASK 9' } },
  },
  unkept: [],
  around: {
    load1: 1,
    sums: {
      tree8: '0a1b2c3d',
      role: {
        of: 'surfschool.surfer',
        node: null,
        iron: {
          cpu: { rate: null },
          ram: { size: { now: null, max: 'MiB 512' } },
        },
        proc: { width: null },
      },
      repo: {
        of: '*',
        node: null,
        iron: {
          cpu: { rate: null },
          ram: { size: { now: null, max: 'GiB 2' } },
        },
        proc: { width: null },
      },
    },
    box: null,
    disk: null,
  },
});

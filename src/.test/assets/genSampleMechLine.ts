import { MechLine } from '@src/domain.objects/MechLine';

/**
 * .what = a mech line with bare defaults; each case overrides what it tests
 * .why = the mech transformers' tests all build lines of this one shape
 */
export const genSampleMechLine = (input: Partial<MechLine>): MechLine =>
  new MechLine({
    name: 'guard',
    kind: 'hook',
    sourceLine: 1,
    on: null,
    run: null,
    timeout: null,
    cost: {
      pute: {
        cpu: null,
        reads: null,
        ram: null,
        spawns: null,
        cpuPerMinute: null,
      },
      time: { wall: null },
      toke: null,
    },
    delegate: null,
    breach: { runs: 3, window: { seconds: 3600 } },
    status: null,
    why: null,
    replaces: [],
    safety: false,
    drop: false,
    fits: null,
    deny: null,
    front: null,
    parent: null,
    unit: null,
    timer: null,
    ...input,
  });

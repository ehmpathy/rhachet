import { asIsoTimeStamp } from 'iso-time';

import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechKeeperReadout } from './asMechKeeperReadout';
import type { MechKeeperSeen } from './getAllMechKeepers';

const slice = 'rhachet-0a1b2c3d-4e5f6071-8293a4b5.slice';
const TEST_CASES: {
  description: string;
  box: MechKeeperSeen['box'];
  says: string;
}[] = [
  {
    description: 'one that is up, filled by a call of a clone',
    box: {
      kind: 'up',
      slice,
      filled: {
        since: asIsoTimeStamp('2026-12-30T04:00:00.000Z'),
        trigg: 'call',
        clone: '5be5fc17-0000-4000-8000-000000000000',
      },
      uses: [
        { key: 'iron.cpu.rate', used: 'CORE 0.04', limit: 'CORE 1' },
        { key: 'iron.ram.size', used: 'MiB 212', limit: 'GiB 1' },
        { key: 'proc.depth', used: 'TASK 14', limit: 'TASK 256' },
      ],
    },
    says: 'cpu CORE 0.04 of 1 · ram MiB 212 of GiB 1 · depth TASK 14 of 256',
  },
  {
    description: 'one that is just up, with no limit on its ram',
    box: {
      kind: 'up',
      slice,
      filled: null,
      uses: [
        { key: 'iron.cpu.rate', used: null, limit: 'CORE 1' },
        { key: 'iron.ram.size', used: 'MiB 212', limit: null },
      ],
    },
    says: 'cpu not known yet, of CORE 1 · ram MiB 212 with no limit',
  },
  {
    description: 'one that keeps naught up',
    box: { kind: 'empty' },
    says: 'rhx use.testdb starts it',
  },
  {
    description: 'one that was shut by hand',
    box: { kind: 'shut', slice, by: 'del' },
    says: 'rhx use.testdb opens it',
  },
  {
    description: 'one that is quarantined',
    box: { kind: 'shut', slice, by: 'quarantine' },
    says: 'rhx roles mech quarantine get --skill use.testdb',
  },
];

describe('asMechKeeperReadout', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const lines = asTreeNodeLines({
        nodes: [
          asMechKeeperReadout({
            seen: {
              skill: 'skill://repo=ehmpathy/role=tester/skill=use.testdb',
              reason: 'tests in later turns share one postgres',
              box: thisCase.box,
            },
            now: asIsoTimeStamp('2026-12-30T10:00:00.000Z'),
          }),
        ],
        indent: '   ',
      }).join('\n');
      expect(lines).toContain(thisCase.says);
      expect(lines).toMatchSnapshot();
    }),
  );
});

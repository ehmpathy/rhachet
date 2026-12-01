import { given, then } from 'test-fns';

import { asMechCostReportLines } from './asMechCostReportLines';
import type { MechCostRole } from './asMechCostRolesOfScene';

const ROLE_MECHANIC: MechCostRole = {
  label: 'ehmpathy/mechanic',
  counts: {
    run: 17,
    in: 2,
    quarantined: 1,
    retired: 0,
    external: 0,
    planned: 0,
    idle: 1,
    unwired: 0,
  },
  over: 1,
  measured: 15,
};

describe('asMechCostReportLines', () => {
  given('[case1] one role and two events', () => {
    const lines = asMechCostReportLines({
      kind: 'hook',
      hours: 72,
      roles: [ROLE_MECHANIC],
      events: [
        {
          event: 'PreToolUse',
          matcher: '*',
          rules: 3,
          live: 3,
          quarantined: 0,
          starts: 2,
        },
        {
          event: 'PreToolUse',
          matcher: 'Bash',
          rules: 9,
          live: 8,
          quarantined: 1,
          starts: 7,
        },
      ],
      dayFiles: 3,
    });

    then('a role names its nonzero kinds, then its measure', () => {
      expect(lines.slice(0, 4)).toEqual([
        '🧮 roles mech cost --kind hook --hours 72',
        '   ├─ ehmpathy/mechanic',
        '   │  ├─ run = 17 · in = 2 · quarantined = 1 · idle = 1',
        '   │  └─ over = 1 · measured = 15',
      ]);
    });

    then('the summary names every kind, and the ledger it read', () => {
      expect(lines[lines.length - 1]).toEqual(
        '      └─ run=17 · in=2 · quarantined=1 · retired=0 · external=0 · planned=0 · idle=1 · unwired=0 · over=1 · measured=15 (run ledger, 3 day files, 72h)',
      );
    });

    then('the readout reads as before', () => {
      expect(lines.join('\n')).toMatchSnapshot();
    });
  });

  given('[case2] no role prices a line of the kind', () => {
    const lines = asMechCostReportLines({
      kind: 'daemon',
      hours: 24,
      roles: [],
      events: [],
      dayFiles: 1,
    });

    then('it says so, with an all-zero summary', () => {
      expect(lines).toEqual([
        '🧮 roles mech cost --kind daemon --hours 24',
        '   ├─ no role prices a daemon line',
        '   └─ summary',
        '      └─ run=0 · in=0 · quarantined=0 · retired=0 · external=0 · planned=0 · idle=0 · unwired=0 · over=0 · measured=0 (run ledger, 1 day file, 24h)',
      ]);
    });
  });
});

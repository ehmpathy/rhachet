import { given, then } from 'test-fns';

import { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import { asMechQuarantineMarkerOfJson } from './asMechQuarantineMarkerOfJson';
import { asMechQuarantineReportLines } from './asMechQuarantineReportLines';
import type { MechRecordLine } from './asMechRecordLines';

const LINES: MechRecordLine[] = [
  {
    key: 'ehmpathy.mechanic.forbid-shouted-readme',
    author: 'repo=ehmpathy/role=mechanic',
    command: 'bash readme.sh',
    lineName: 'forbid-shouted-readme',
    safety: false,
    cpu: 44,
    wall: 85,
    breach: null,
  },
  {
    key: 'ehmpathy.mechanic.check-permissions',
    author: 'repo=ehmpathy/role=mechanic',
    command: 'bash perms.sh',
    lineName: 'check-permissions',
    safety: true,
    cpu: null,
    wall: 30,
    breach: null,
  },
];
const MARKER = asMechQuarantineMarkerOfJson({
  key: 'ehmpathy.mechanic.forbid-shouted-readme',
  text: JSON.stringify({
    tool: 'forbid-shouted-readme',
    kind: 'hook',
    breach: {
      runs: 3,
      window_s: 3600,
      over: Array(48).fill({}),
      share_pct: 5,
      window_runs: 951,
    },
    at: 1764374400,
  }),
});

describe('asMechQuarantineReportLines', () => {
  given('[case1] no marker', () => {
    const lines = asMechQuarantineReportLines({
      markers: [],
      lines: LINES,
      mech: null,
    });

    then('the empty line, then every priced line with its bounds', () => {
      expect(lines).toEqual([
        '🪝 roles mech quarantine get',
        '   ├─ no mech quarantined',
        '   └─ lines',
        '      ├─ ehmpathy.mechanic.forbid-shouted-readme · cpu 44 · wall 85',
        '      └─ ehmpathy.mechanic.check-permissions · cpu — · wall 30',
      ]);
    });
  });

  given('[case2] a marker, asked by its short name', () => {
    const lines = asMechQuarantineReportLines({
      markers: [MARKER],
      lines: LINES,
      mech: { typed: 'forbid-shouted-readme', key: MARKER.key },
    });

    then('the marker alone: its receipt and the lift command', () => {
      expect(lines).toEqual([
        '🪝 roles mech quarantine get --mech forbid-shouted-readme',
        '   └─ quarantined',
        '      └─ ehmpathy.mechanic.forbid-shouted-readme',
        '         ├─ kind hook · 48 of 951 runs over its line (5%) · since 2025-11-29T00:00:00Z',
        '         └─ lift with rhx roles mech quarantine del --mech ehmpathy.mechanic.forbid-shouted-readme',
      ]);
    });
  });

  given('[case3] a marker with no instant, and no --mech', () => {
    // .note = no `at`, so the snapshot names no instant (the timestamp scan refuses one)
    const lines = asMechQuarantineReportLines({
      markers: [new MechQuarantineMarker({ ...MARKER, at: null })],
      lines: LINES,
      mech: null,
    });

    then(
      'the quarantined branch, then the lines, with the benched one marked',
      () => {
        expect(lines).toMatchSnapshot();
        expect(lines).toContain(
          '      ├─ ehmpathy.mechanic.forbid-shouted-readme · cpu 44 · wall 85 · quarantined',
        );
      },
    );
  });
});

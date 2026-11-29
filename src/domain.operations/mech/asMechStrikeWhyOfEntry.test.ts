import { asIsoTimeStamp } from 'iso-time';
import { then } from 'test-fns';

import {
  MechLedgerEntry,
  type MechLedgerEntryCut,
} from '@src/domain.objects/MechLedgerEntry';

import type { MechRecordLine } from './asMechRecordLines';
import { asMechStrikeWhyOfEntry } from './asMechStrikeWhyOfEntry';

const NOW_S = 1764374400;
const LINE: MechRecordLine = {
  key: 'ehmpathy.mechanic.guard',
  author: 'repo=ehmpathy/role=mechanic',
  command: 'bash guard.sh',
  lineName: 'guard',
  safety: false,
  cpu: 40,
  wall: 100,
  breach: null,
};

/**
 * .what = a ledger entry of the line, `agoS` seconds before now
 */
const genEntry = (input: {
  agoS: number;
  cpu: number;
  wall: number;
  load1?: number;
  cut?: MechLedgerEntryCut;
}): MechLedgerEntry =>
  new MechLedgerEntry({
    mech: LINE.key,
    at: asIsoTimeStamp(new Date((NOW_S - input.agoS) * 1000)),
    event: 'onTool',
    exit: 0,
    cpu: input.cpu,
    wall: input.wall,
    delegated: false,
    struck: false,
    load1: input.load1 ?? 0,
    cut: input.cut ?? null,
  });

describe('asMechStrikeWhyOfEntry', () => {
  const CASES: Array<{
    description: string;
    line?: MechRecordLine;
    entry: Parameters<typeof genEntry>[0];
    expect: ReturnType<typeof asMechStrikeWhyOfEntry>;
  }> = [
    {
      description: 'under every bound is no strike',
      entry: { agoS: 1, cpu: 10, wall: 50 },
      expect: null,
    },
    {
      description: 'cpu over on an idle box strikes',
      entry: { agoS: 1, cpu: 80, wall: 90 },
      expect: 'cpu',
    },
    {
      description: 'cpu over on a box past its cores is excused',
      entry: { agoS: 1, cpu: 80, wall: 90, load1: 8 },
      expect: 'cpu-loaded',
    },
    {
      description: 'wall over, while the scheduler delayed it, is excused',
      entry: { agoS: 1, cpu: 20, wall: 300 },
      expect: 'wall-waited',
    },
    {
      description:
        'wall over on a box past its cores is excused (a line with no cpu bound)',
      line: { ...LINE, cpu: null },
      entry: { agoS: 1, cpu: 90, wall: 150, load1: 8 },
      expect: 'wall-loaded',
    },
    {
      description: 'wall past five times its line strikes at any load',
      entry: { agoS: 1, cpu: 20, wall: 600, load1: 8 },
      expect: 'wall',
    },
    {
      description: 'a timeout strikes',
      entry: { agoS: 1, cpu: -1, wall: -1, cut: 'timeout' },
      expect: 'cut',
    },
  ];
  CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asMechStrikeWhyOfEntry({
          entry: genEntry(thisCase.entry),
          line: thisCase.line ?? LINE,
          cores: 4,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});

import { asIsoTimeStamp } from 'iso-time';
import { given, then } from 'test-fns';

import {
  MechLedgerEntry,
  type MechLedgerEntryCut,
} from '@src/domain.objects/MechLedgerEntry';

import type { MechRecordLine } from './asMechRecordLines';
import {
  asMechStrikeWhyOfEntry,
  asMechTripsOfLedger,
} from './asMechTripsOfLedger';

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

/**
 * .what = `count` runs under every bound, one a second, from a minute back
 */
const genRunsUnder = (input: { count: number }): MechLedgerEntry[] =>
  Array.from({ length: input.count }, (_, index) =>
    genEntry({ agoS: 60 + index, cpu: 10, wall: 50 }),
  );

/**
 * .what = one cpu strike per age in `agesS`
 */
const genStrikes = (input: { agesS: number[] }): MechLedgerEntry[] =>
  input.agesS.map((agoS) => genEntry({ agoS, cpu: 90, wall: 95 }));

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

describe('asMechTripsOfLedger', () => {
  const asTrips = (input: {
    entries: MechLedgerEntry[];
    sinceByKey?: Record<string, number>;
    keysBenched?: string[];
  }) =>
    asMechTripsOfLedger({
      lines: [LINE],
      entries: input.entries,
      sinceByKey: input.sinceByKey ?? {},
      keysBenched: new Set(input.keysBenched ?? []),
      nowS: NOW_S,
      cores: 4,
    });

  given('[case1] three strikes in forty runs of the last hour', () => {
    then('the line trips, with its three strikes as the receipt', () => {
      const trips = asTrips({
        entries: [
          ...genRunsUnder({ count: 37 }),
          ...genStrikes({ agesS: [100, 200, 300] }),
        ],
      });
      expect(trips).toHaveLength(1);
      expect(trips[0]?.strikes).toHaveLength(3);
      expect(trips[0]?.windowRuns).toEqual(40);
    });
  });

  given('[case2] three strikes, yet under 5% of the runs', () => {
    then('a tail is no trip', () => {
      expect(
        asTrips({
          entries: [
            ...genRunsUnder({ count: 97 }),
            ...genStrikes({ agesS: [100, 200, 300] }),
          ],
        }),
      ).toEqual([]);
    });
  });

  given('[case3] three strikes, two of them before the last lift', () => {
    then('a lift clears the strikes before it', () => {
      expect(
        asTrips({
          entries: genStrikes({ agesS: [100, 200, 300] }),
          sinceByKey: { [LINE.key]: NOW_S - 150 },
        }),
      ).toEqual([]);
    });
  });

  given('[case4] three strikes, older than the window', () => {
    then('the window reads only the last hour', () => {
      expect(
        asTrips({ entries: genStrikes({ agesS: [4000, 4100, 4200] }) }),
      ).toEqual([]);
    });
  });

  given('[case6] a line that declares its own breach', () => {
    const lineDeclared: MechRecordLine = {
      ...LINE,
      breach: { runs: 5, windowS: 600 },
    };
    const asTripsOfDeclared = (entries: MechLedgerEntry[]) =>
      asMechTripsOfLedger({
        lines: [lineDeclared],
        entries,
        sinceByKey: {},
        keysBenched: new Set(),
        nowS: NOW_S,
        cores: 4,
      });

    then('three strikes are under its five', () => {
      expect(asTripsOfDeclared(genStrikes({ agesS: [100, 200, 300] }))).toEqual(
        [],
      );
    });
    then('five strikes inside its ten minutes trip it', () => {
      expect(
        asTripsOfDeclared(genStrikes({ agesS: [100, 200, 300, 400, 500] })),
      ).toHaveLength(1);
    });
    then('five strikes, two past its ten minutes, do not', () => {
      expect(
        asTripsOfDeclared(genStrikes({ agesS: [100, 200, 300, 700, 800] })),
      ).toEqual([]);
    });
  });

  given('[case5] a line already benched', () => {
    then('its marker stands, and no second trip is named', () => {
      expect(
        asTrips({
          entries: genStrikes({ agesS: [100, 200, 300] }),
          keysBenched: [LINE.key],
        }),
      ).toEqual([]);
    });
  });
});

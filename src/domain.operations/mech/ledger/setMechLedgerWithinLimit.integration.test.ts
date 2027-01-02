import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { getOneMechReportSpan } from '@src/domain.operations/mech/report/getOneMechReportSpan';

import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  truncateSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { join } from 'node:path';
import { setMechLedgerRecord } from './setMechLedgerRecord';
import { setMechLedgerWithinLimit } from './setMechLedgerWithinLimit';

const MIB = 1024 * 1024;
const now = asIsoTimeStamp('2026-12-29T14:00:00.000Z');
const RECORD = {
  kind: 'quarantine',
  occurredAt: now,
  observedAt: now,
  tree: '/a/tree',
  act: 'set',
  order: {
    skill: 'skill://repo=a/role=b/skill=c',
    trigg: 'call',
    tree: '/a/tree',
    clone: null,
  },
  by: { actor: null, clone: null },
} as const;

describe('setMechLedgerWithinLimit', () => {
  const { ledger, genTree } = useSampleMechTrees({ slug: 'ledger-limit' });
  const tree = genTree('any');

  /** a file of that size with naught on the disk */
  const setSized = (name: string, mib: number): void => {
    writeFileSync(join(ledger, name), '');
    truncateSync(join(ledger, name), mib * MIB);
  };
  const getAllNames = () =>
    daoMechLedger.parts.get.all().flatMap((part) => [part.name]);
  beforeEach(() => {
    rmSync(ledger, { recursive: true, force: true });
    mkdirSync(ledger, { recursive: true });
  });

  given('[case1] a ledger within its size', () => {
    when('[t0] it is looked at', () => {
      then('naught is done', async () => {
        setSized('2026-12-28.jsonl', 1);
        setSized('2026-12-29.jsonl', 127);
        expect(await setMechLedgerWithinLimit({ now }, { tree })).toEqual({
          closed: [],
          dropped: [],
        });
        expect(getAllNames()).toEqual(['2026-12-28.jsonl', '2026-12-29.jsonl']);
      });
    });
  });

  given('[case2] a part that is full', () => {
    when('[t0] four look at once, as a peer has it open', () => {
      then('it is closed once, and no line is lost', async () => {
        setSized('2026-12-29.jsonl', 128);
        const peer = openSync(join(ledger, '2026-12-29.jsonl'), 'a');
        const all = await Promise.all(
          Array.from({ length: 4 }, () =>
            setMechLedgerWithinLimit({ now }, { tree }),
          ),
        );
        writeSync(peer, 'late\n');
        closeSync(peer);
        expect(all.flatMap((one) => one.closed)).toEqual(['2026-12-29']);
        expect(getAllNames()).toEqual(['2026-12-29.1.jsonl']);
        expect(
          readFileSync(join(ledger, '2026-12-29.1.jsonl'))
            .subarray(-5)
            .toString(),
        ).toEqual('late\n');
      });
    });
  });

  given('[case3] more than a GiB in all', () => {
    when('[t0] the older days are past it', () => {
      then('the oldest go, each whole, till the rest fits', async () => {
        setSized('2026-12-26.1.jsonl', 128);
        setSized('2026-12-26.jsonl', 10);
        setSized('2026-12-27.jsonl', 100);
        for (const n of [1, 2, 3, 4, 5, 6, 7])
          setSized(`2026-12-29.${n}.jsonl`, 128);
        setSized('2026-12-29.jsonl', 1);
        expect(await setMechLedgerWithinLimit({ now }, { tree })).toEqual({
          closed: [],
          dropped: ['2026-12-26'],
        });
        expect(getAllNames()[0]).toEqual('2026-12-27.jsonl');
      });
    });
    when('[t1] all of it is of today', () => {
      then('[i014] its oldest parts go, and never the open one', async () => {
        for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9])
          setSized(`2026-12-29.${n}.jsonl`, 128);
        setSized('2026-12-29.jsonl', 1);
        expect(await setMechLedgerWithinLimit({ now }, { tree })).toEqual({
          closed: [],
          dropped: ['2026-12-29'],
        });
        expect(getAllNames()).toEqual([
          ...[3, 4, 5, 6, 7, 8, 9].flatMap((n) => [`2026-12-29.${n}.jsonl`]),
          '2026-12-29.jsonl',
        ]);
      });
      then('a report says that the day is there in part', () => {
        for (const n of [3, 4]) setSized(`2026-12-29.${n}.jsonl`, 1);
        const span = getOneMechReportSpan({ span: 'PT1H', now });
        expect(span.shortFrom).toEqual('2026-12-29');
      });
      then('a report of a day that is whole says naught', () => {
        for (const n of [1, 2]) setSized(`2026-12-29.${n}.jsonl`, 1);
        const span = getOneMechReportSpan({ span: 'PT1H', now });
        expect(span.shortFrom).toEqual(null);
      });
    });
  });

  given('[case4] a record more', () => {
    when('[t0] it begins a day, or takes it past 16 MiB', () => {
      then('a look is due, and at no other', () => {
        const append = () => setMechLedgerRecord({ record: RECORD, now }).check;
        expect([append(), append()]).toEqual(['due', 'not-due']);
        truncateSync(join(ledger, '2026-12-29.jsonl'), 16 * MIB - 10);
        expect([append(), append()]).toEqual(['due', 'not-due']);
      });
    });
  });
});

import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { MechScope } from '@src/domain.objects/mech/MechScope';

import { appendFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { daoMechLedger } from '.';

const at = (text: string) => asIsoTimeStamp(`2026-12-${text}:00.000Z`);

const genRecord = (input: {
  at: string;
  slug?: string;
  tree?: string;
}): MechLedgerRecord => ({
  kind: 'invocation',
  slug: input.slug ?? `0a1b2c3d-${input.at.replace(/\D/g, '')}-1`,
  occurredAt: at(input.at),
  observedAt: at(input.at),
  tree: input.tree ?? '/a/tree',
  invoked: { skill: 'skill://repo=a/role=b/skill=c', trigg: 'call' },
  invoker: { actor: null, clone: null },
  outcome: { watch: 'watched', how: 'ended', exit: 0, loss: null },
  strike: null,
  waited: 'PT0S',
  report: null,
  overhead: null,
});

const getAllBetween = async (
  since: string,
  until: string,
  scope: MechScope = { kind: 'grove' },
): Promise<string[]> => {
  const found: string[] = [];
  await daoMechLedger.get.all(
    { since: at(since), until: at(until), scope },
    (record) => {
      found.push(record.occurredAt.slice(8, 16));
    },
  );
  return found;
};

describe('daoMechLedger', () => {
  const homeWas = process.env.HOME;
  const home = genTempDir({ slug: 'dao-ledger-home' });
  beforeAll(() => {
    process.env.HOME = home;
  });
  afterAll(() => {
    process.env.HOME = homeWas;
  });
  const dir = join(home, '.rhachet/ledger');

  given('[case1] no ledger yet', () => {
    when('[t0] it is read', () => {
      then('there is naught in it', async () => {
        expect(await getAllBetween('01T00:00', '31T00:00')).toEqual([]);
        expect(daoMechLedger.parts.get.all()).toEqual([]);
      });
    });
    when('[t1] a first record is written', () => {
      then('it is in the file of its day, for this person alone', () => {
        const record = genRecord({ at: '29T14:00' });
        const { bytes } = daoMechLedger.append({
          record,
          now: at('29T14:00'),
        });
        expect(bytes).toEqual({
          before: 0,
          after: JSON.stringify(record).length + 1,
        });
        const { mode } = statSync(join(dir, '2026-12-29.jsonl'));
        expect(mode & 0o777).toEqual(0o600);
      });
    });
  });

  given('[case2] records of some days, in two worktrees', () => {
    when('[t0] a span is read', () => {
      then(
        'each in it comes once, by the worktree that is asked for',
        async () => {
          const tree = '/an/other';
          for (const one of [
            genRecord({ at: '29T15:00', tree }),
            genRecord({ at: '29T16:00', tree: '0a0a0a0a' }),
            genRecord({ at: '29T15:00', tree }),
          ])
            daoMechLedger.append({ record: one, now: at('29T16:00') });

          // one of the 29th that was seen a day later
          daoMechLedger.append({
            record: genRecord({ at: '29T23:00' }),
            now: at('30T07:00'),
          });
          expect(await getAllBetween('01T00:00', '31T00:00')).toEqual([
            '29T14:00',
            '29T15:00',
            '29T16:00',
            '29T23:00',
          ]);
          expect(await getAllBetween('29T15:00', '29T16:00')).toEqual([
            '29T15:00',
          ]);
          expect(await getAllBetween('30T00:00', '31T00:00')).toEqual([]);
          expect(
            await getAllBetween('01T00:00', '31T00:00', {
              kind: 'tree',
              tree,
              tree8: '0a0a0a0a',
            }),
          ).toEqual(['29T15:00', '29T16:00']);
        },
      );
    });
    when('[t2] a span begins and ends amid a second', () => {
      then('each is in it by its moment, whole second or not', async () => {
        const [whole, half, next] = [
          asIsoTimeStamp('2026-12-28T10:00:00Z'),
          asIsoTimeStamp('2026-12-28T10:00:00.500Z'),
          asIsoTimeStamp('2026-12-28T10:00:01Z'),
        ];
        for (const [slug, occurredAt] of Object.entries({
          'of-whole': whole,
          'of-half': half,
        }))
          daoMechLedger.append({
            record: { ...genRecord({ at: '28T10:00', slug }), occurredAt },
            now: whole,
          });
        const getSlugs = async (
          since: IsoTimeStamp,
          until: IsoTimeStamp,
        ): Promise<string[]> => {
          const slugs: string[] = [];
          await daoMechLedger.get.all(
            { since, until, scope: { kind: 'grove' } },
            (record) => {
              if ('slug' in record) slugs.push(record.slug);
            },
          );
          return slugs;
        };
        expect(await getSlugs(whole, next)).toEqual(['of-whole', 'of-half']);
        expect(await getSlugs(whole, half)).toEqual(['of-whole']);
        expect(await getSlugs(half, next)).toEqual(['of-half']);
        daoMechLedger.parts.del({ name: '2026-12-28.jsonl' });
      });
    });
    when('[t1] a line was cut short, and one is of a kind to come', () => {
      then('those are passed over, and one behind a cut is whole', async () => {
        const path = join(dir, '2026-12-30.jsonl');
        appendFileSync(path, '{"kind":"moon","tree":"/a/tree"}\n\n');
        appendFileSync(
          path,
          JSON.stringify(genRecord({ at: '30T08:00' })).slice(0, 80),
        );
        daoMechLedger.append({
          record: genRecord({ at: '30T09:00' }),
          now: at('30T09:00'),
        });
        expect(await getAllBetween('30T00:00', '31T00:00')).toEqual([
          '30T09:00',
        ]);
      });
    });
  });

  given('[case3] a day whose file is full', () => {
    when('[t0] it is closed, twice', () => {
      then('each is a part of that day, read in its order', async () => {
        daoMechLedger.parts.close({ day: '2026-12-29' });
        daoMechLedger.append({
          record: genRecord({ at: '29T23:30' }),
          now: at('29T23:30'),
        });
        daoMechLedger.parts.close({ day: '2026-12-29' });
        daoMechLedger.append({
          record: genRecord({ at: '29T23:40' }),
          now: at('29T23:40'),
        });
        expect(
          daoMechLedger.parts.get.all().flatMap((part) => [part.name]),
        ).toEqual([
          '2026-12-29.1.jsonl',
          '2026-12-29.2.jsonl',
          '2026-12-29.jsonl',
          '2026-12-30.jsonl',
        ]);
        expect(await getAllBetween('29T16:00', '30T00:00')).toEqual([
          '29T16:00',
          '29T23:30',
          '29T23:40',
          '29T23:00',
        ]);
      });
      then('one that is dropped takes its records with it', async () => {
        daoMechLedger.parts.del({ name: '2026-12-29.1.jsonl' });
        expect(await getAllBetween('29T00:00', '30T00:00')).toEqual([
          '29T23:30',
          '29T23:40',
          '29T23:00',
        ]);
      });
    });
  });

  given('[case5] one invocation, by its name', () => {
    when('[t0] it is on record, twice', () => {
      then('it is found, wherever it ran, and once', async () => {
        const record = genRecord({
          at: '30T11:00',
          slug: '0a1b2c3d-77-1',
          tree: '/yet/an/other',
        });
        for (const _ of [1, 2])
          daoMechLedger.append({ record, now: at('30T11:00') });
        expect(
          await daoMechLedger.get.one({ slug: '0a1b2c3d-77-1' }),
        ).toMatchObject({ slug: '0a1b2c3d-77-1', tree: '/yet/an/other' });
      });
    });
    when('[t1] no record has that whole name', () => {
      then('there is none', async () => {
        expect(await daoMechLedger.get.one({ slug: '0a1b2c3d-77' })).toBeNull();
      });
    });
  });

  given('[case6] one of a peer worktree that filled a sum of ours', () => {
    const tree = '/our/tree';
    const scope = { kind: 'tree', tree, tree8: 'beefbeef' } as const;
    const getSlugs = async (
      reach: 'own' | 'own-or-sums',
    ): Promise<string[]> => {
      const slugs: string[] = [];
      await daoMechLedger.get.all(
        { since: at('30T12:00'), until: at('30T13:00'), scope, reach },
        (record) => {
          if ('slug' in record) slugs.push(record.slug);
        },
      );
      return slugs;
    };
    when('[t0] it is read for its sums, and for itself alone', () => {
      then('only the first has it', async () => {
        const sum = {
          of: '*',
          node: null,
          iron: {
            cpu: { rate: null },
            ram: { size: { now: null, max: null } },
          },
          proc: { width: null },
        };
        for (const record of [
          genSampleMechRecord({ at: '30T12:01', slug: 'a', tree }),
          genSampleMechRecord({
            at: '30T12:02',
            slug: 'b',
            tree: '/a/peer',
            sums: { tree8: scope.tree8, role: sum, repo: sum },
          }),
          genSampleMechRecord({ at: '30T12:03', slug: 'c', tree: '/a/peer' }),
        ])
          daoMechLedger.append({ record, now: at('30T12:04') });
        expect(await getSlugs('own')).toEqual(['a']);
        expect(await getSlugs('own-or-sums')).toEqual(['a', 'b']);
      });
    });
  });

  given('[case4] what can not be written whole', () => {
    when('[t0] a record is past the most', () => {
      then('it is refused, and no part of it lands', async () => {
        const before = daoMechLedger.parts.get.all();
        const error = await getError(async () =>
          daoMechLedger.append({
            record: genRecord({ at: '30T10:00', tree: 'x'.repeat(4096) }),
            now: at('30T10:00'),
          }),
        );
        expect(error.message).toContain('too long to land whole');
        expect(daoMechLedger.parts.get.all()).toEqual(before);
      });
    });
    when('[t1] the dir is a file', () => {
      then('it says so', async () => {
        const homeOfFile = genTempDir({ slug: 'dao-ledger-file' });
        writeFileSync(join(homeOfFile, '.rhachet'), '');
        process.env.HOME = homeOfFile;
        const error = await getError(async () =>
          daoMechLedger.append({
            record: genRecord({ at: '30T10:00' }),
            now: at('30T10:00'),
          }),
        );
        process.env.HOME = home;
        expect(error.message).toContain('ENOTDIR');
      });
    });
  });
});

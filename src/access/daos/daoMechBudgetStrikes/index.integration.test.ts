import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, when } from 'test-fns';

import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';

import {
  appendFileSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { daoMechBudgetStrikes } from '.';
import { isMechBudgetStrike } from './isMechBudgetStrike';

const SKILL = 'skill://repo=ehmpathy/role=prioritizer/skill=eco.burn';
const FILE =
  '.agent/.cache/repo=rhachet/skill=mech/quarantine/repo=ehmpathy/role=prioritizer/skill=eco.burn/trigg=call/clone=all.strikes';

const genOf = () => ({
  tree: genTempDir({ slug: 'dao-strikes' }),
  reach: { skill: SKILL, trigg: 'call', clone: null },
});

const asTimes = (strikes: MechBudgetStrike[]): string[] =>
  strikes.flatMap((one) => [one.occurredAt.slice(11, 16)]);

describe('daoMechBudgetStrikes', () => {
  given('[case1] a skill with no strike', () => {
    const of = genOf();
    when('[t0] its strikes are read', () => {
      then('there are none, and no file is made', () => {
        expect(daoMechBudgetStrikes.get(of)).toEqual([]);
        expect(readdirSync(of.tree)).toEqual([]);
      });
    });
  });

  given('[case2] strikes that come in any order', () => {
    const of = genOf();
    const add = (strike: MechBudgetStrike): string[] =>
      asTimes(daoMechBudgetStrikes.append({ ...of, strike, window: 'PT1H' }));
    when('[t0] each is added', () => {
      then('those within the window of the newest stay', () => {
        const first = genSampleMechStrike({ at: '14:00' });
        expect(add(first)).toEqual(['14:00']);
        expect(add(genSampleMechStrike({ at: '14:20' }))).toEqual([
          '14:00',
          '14:20',
        ]);

        // the same record once more is no strike more
        expect(add(first)).toEqual(['14:00', '14:20']);

        // a late one goes where it belongs
        expect(add(genSampleMechStrike({ at: '13:50' }))).toEqual([
          '13:50',
          '14:00',
          '14:20',
        ]);

        // an hour apart, to the minute, is within
        expect(add(genSampleMechStrike({ at: '15:00' }))).toEqual([
          '14:00',
          '14:20',
          '15:00',
        ]);

        // and one that is too old by now is no strike at all
        expect(add(genSampleMechStrike({ at: '12:00' }))).toEqual([
          '14:00',
          '14:20',
          '15:00',
        ]);
        expect(asTimes(daoMechBudgetStrikes.get(of))).toEqual([
          '14:00',
          '14:20',
          '15:00',
        ]);
        expect(statSync(join(of.tree, FILE)).mode & 0o777).toEqual(0o600);
      });
      then('a lift clears them all, twice over', () => {
        daoMechBudgetStrikes.del(of);
        daoMechBudgetStrikes.del(of);
        expect(daoMechBudgetStrikes.get(of)).toEqual([]);
      });
    });
  });

  given('[case3] each kind of strike there is', () => {
    const of = genOf();
    const { occurredAt, by } = genSampleMechStrike({ at: '14:00' });
    const strikes: MechBudgetStrike[] = [
      genSampleMechStrike({ at: '14:00' }),
      {
        occurredAt,
        by,
        record: 'b',
        kind: 'box',
        key: 'iron.ram.size',
        killed: 'TASK 3',
        limit: { value: 'MiB 512', from: 'role.per.maximum' },
      },
      {
        occurredAt,
        by,
        record: 'c',
        kind: 'box',
        key: 'proc.depth',
        used: 'TASK 65',
        limit: { value: 'TASK 64', from: 'skill' },
      },
      { occurredAt, by, record: 'd', kind: 'orphan', left: ['sleep 60'] },
      {
        occurredAt,
        by,
        record: 'e',
        kind: 'invocation',
        key: 'proc.width',
        used: 'TASK 4',
        limit: { value: 'TASK 4', from: 'repo.per.default' },
        also: [],
        slowed: null,
      },
    ];
    when('[t0] it is written, and read back', () => {
      then('it is the same, whole', () => {
        for (const strike of strikes)
          daoMechBudgetStrikes.append({ ...of, strike, window: 'PT1H' });
        expect(daoMechBudgetStrikes.get(of)).toEqual(strikes);
      });
    });
  });

  given(
    '[case4] two within one second, one of them on the whole second',
    () => {
      const of = genOf();
      when('[t0] both are added', () => {
        then('they are in the order they came', () => {
          const strike = genSampleMechStrike({ at: '14:00' });
          const day = strike.occurredAt.slice(0, 10);
          const [whole, later] = [
            { ...strike, record: 'whole', occurredAt: `${day}T14:00:00Z` },
            { ...strike, record: 'later', occurredAt: `${day}T14:00:00.500Z` },
          ].flatMap((one) => (isMechBudgetStrike(one) ? [one] : []));
          if (!whole || !later)
            throw new MalfunctionError('a sample is no strike', { strike });
          daoMechBudgetStrikes.append({ ...of, strike: later, window: 'PT1H' });
          const kept = daoMechBudgetStrikes.append({
            ...of,
            strike: whole,
            window: 'PT1H',
          });
          expect(kept.flatMap((one) => [one.record])).toEqual([
            'whole',
            'later',
          ]);
        });
      });
    },
  );

  given('[case5] a file that others wrote in too', () => {
    const of = genOf();
    const path = join(of.tree, FILE);
    when('[t0] it is read', () => {
      then('what is no strike of ours is passed over', () => {
        mkdirSync(dirname(path), { recursive: true });
        const good = genSampleMechStrike({ at: '14:00' });
        writeFileSync(path, `${JSON.stringify(good)}\n`);
        for (const line of [
          'not json',
          'null',
          '{}',
          JSON.stringify({ ...good, kind: 'moon' }),
          JSON.stringify({ ...good, key: 'time.moon' }),
          JSON.stringify({ ...good, used: 'a lot' }),
          JSON.stringify({ ...good, occurredAt: 'today' }),
          JSON.stringify(good).slice(0, 60),
        ])
          appendFileSync(path, `${line}\n`);
        expect(daoMechBudgetStrikes.get(of)).toEqual([good]);
      });
    });
  });
});

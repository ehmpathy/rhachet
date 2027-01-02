import { asIsoTimeStamp, now } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { genSampleMechGate, HELLO } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { asMechUnitTexts } from '@src/domain.operations/mech/triggs/units/asMechUnitTexts';

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setMechInvocationsWalled } from './setMechInvocationsWalled';

jest.setTimeout(120_000);

const TRIGG8 = 'aaaaaaaa';
const CRON = 'cron://PT1H';

/** the role's words: a wall per cron, by its period, and one on the skill itself */
const asWords = (of: {
  skill?: string;
  crons?: { period: string; wall?: string; call?: string }[];
}): string[] => [
  'skills:',
  '  say.hello:',
  `    budget: { ${of.skill ? `time: { wall: ${of.skill} }` : 'iron: { ram: { size: MiB 500 } }'} }`,
  'triggs:',
  `  cron:${of.crons?.length === 0 ? ' []' : ''}`,
  ...(of.crons ?? [{ period: 'PT1H' }]).flatMap(({ period, wall, call }) => [
    `    - source: rhx get cron://${period} --output echo`,
    `      invoke: ${call ?? 'rhx say.hello'}`,
    ...(wall ? [`      budget: { time: { wall: ${wall} } }`] : []),
  ]),
];

/** a repo whose one cron is installed, in a home of the test's own */
const useGate = (slug: string, words = asWords({})) => {
  const gate = useBeforeAll(async () => {
    const made = await genSampleMechGate({ slug, files: { own: words } });
    mkdirSync(join(made.repo.gitroot, '.git'));
    const dir = join(made.home, '.config', 'systemd', 'user');
    mkdirSync(dir, { recursive: true });
    const trigg = genSampleMechTriggInstalled({
      of: genSampleMechTriggDeclared({
        kind: 'cron',
        trigg: CRON,
        source: 'rhx get cron://PT1H --output echo',
      }),
      trigg8: TRIGG8,
    });
    for (const { name, text } of asMechUnitTexts({
      tree: genMechTreePlaces({ gitroot: made.repo.gitroot }).tree,
      unit: { kind: 'cron', trigg: CRON, triggs: [trigg] },
      path: '/bin',
    }))
      writeFileSync(join(dir, name), text);
    return made;
  });
  const envWas = { ...process.env };
  beforeAll(() => {
    process.env = { ...envWas, ...gate.env };
  });
  afterAll(() => {
    process.env = envWas;
    gate.teardown();
  });

  /** one whose child hangs, once it is at work */
  const hang = async (of: { name: string; trigg?: string }) => {
    const up = join(gate.repo.gitroot, `up.${of.name}`);
    const trigg = of.trigg ?? CRON;
    const { said } = gate.start({
      trigg,
      invoke: trigg === 'call' ? '-' : 'rhx say.hello',
      flags: [
        ...['--role', '.this/any'],
        ...(trigg === 'call' ? [] : ['--trigg8', TRIGG8]),
      ],
      does: `echo > '${up}'; sleep 300 & wait`,
    });
    await getUntilSo(() => existsSync(up));
    return { said };
  };
  const give = (words: string[] | null, at = now()) => {
    if (words) gate.repo.put('own', words);
    return setMechInvocationsWalled(
      { now: at },
      {
        cli: gate.repo.context,
        places: genMechTreePlaces({ gitroot: gate.repo.gitroot }),
      },
    );
  };
  const wallsOf = async (words: string[] | null) =>
    (await give(words)).flatMap(({ wall }) => [wall]);
  return { gate, hang, give, wallsOf };
};

describe('setMechInvocationsWalled', () => {
  given('[case1] a cron’s invocation whose child hangs, with no wall', () => {
    const { gate, hang, give, wallsOf } = useGate('walled');

    /** how the last one ended, by the ledger */
    const howLast = (): string => JSON.stringify(gate.getAllRecords().at(-1));

    when('[t0] its skill has none yet', () => {
      then('it is left as it is', async () => {
        const { said } = await hang({ name: 'one' });
        expect(await give(null)).toEqual([]);

        // each later wall takes the place of the one before
        expect(await wallsOf(asWords({ skill: 'PT1H' }))).toEqual(['PT1H']);
        expect(await wallsOf(asWords({ skill: 'PT2H' }))).toEqual(['PT2H']);
        expect(await wallsOf(asWords({}))).toEqual([]);
        expect(gate.getAllPids().length).toBeGreaterThan(0);

        // younger than its wall: it ends by itself, as this said it would
        const [given] = await give(asWords({ skill: 'PT4S' }));
        expect(given).toMatchObject({
          ...{ skill: HELLO, trigg: CRON, wall: 'PT4S' },
        });
        await said;
        const ends = Date.parse(given?.time?.ends ?? '');
        expect(Math.abs(Date.now() - ends)).toBeLessThan(3_000);
        expect(gate.getAllPids()).toEqual([]);
        expect(howLast()).toContain('interrupted');
      });
    });

    when('[t1] it is past the wall already', () => {
      then('it ends at once, unstruck', async () => {
        gate.repo.put('own', asWords({}));
        await gate.compile();
        const { said } = await hang({ name: 'two' });
        await new Promise((done) => setTimeout(done, 1_100));
        const [given] = await give(asWords({ skill: 'PT1S' }));
        expect(given?.over).toEqual('now');
        await said;
        expect(gate.getAllPids()).toEqual([]);
        expect(howLast()).toContain('interrupted');
        expect(
          gate
            .getAllLedgerRecords()
            .filter((record) => record.kind !== 'invocation'),
        ).toEqual([]);
      });
    });
  });

  given('[case2] which trigg it is of', () => {
    const { gate, hang, wallsOf } = useGate('walled-of');

    when('[t0] its trigg was edited, or is gone', () => {
      then('its wall is found all the same', async () => {
        const { said } = await hang({ name: 'own' });
        const longest = [
          { period: 'PT1H', wall: 'PT2H', call: 'rhx say.hello --a' },
          { period: 'PT3H', wall: 'PT5H' },
        ];

        // its own by the name in its unit, though its call was edited
        expect(await wallsOf(asWords({ crons: longest }))).toEqual(['PT2H']);

        // a period is part of the address, so with that edited no line is its own: the longest
        const [, third] = longest;
        const others = [
          { period: 'PT2H', wall: 'PT2H' },
          ...(third ? [third] : []),
        ];
        expect(await wallsOf(asWords({ crons: others }))).toEqual(['PT5H']);

        // one of them with none: none
        expect(
          await wallsOf(asWords({ crons: [...others, { period: 'PT4H' }] })),
        ).toEqual([]);

        // taken out: the skill's own
        expect(await wallsOf(asWords({ skill: 'PT6H', crons: [] }))).toEqual([
          'PT6H',
        ]);
        expect(await wallsOf(asWords({ skill: 'PT1S', crons: [] }))).toEqual([
          'PT1S',
        ]);
        await said;
        expect(gate.getAllPids()).toEqual([]);
      });
    });
  });

  given('[case3] ones that no init may end', () => {
    const { gate, hang, give } = useGate(
      'walled-not',
      asWords({ crons: [{ period: 'PT1H', wall: 'PT1H' }] }),
    );

    when('[t0] one began with a wall, and one is a call by hand', () => {
      then('neither has another', async () => {
        const all = [
          await hang({ name: 'walled' }),
          await hang({ name: 'call', trigg: 'call' }),
        ];
        expect(
          await give(
            asWords({ crons: [{ period: 'PT1H', wall: 'PT1S' }] }),
            asIsoTimeStamp('2026-05-04T07:00:00Z'),
          ),
        ).toEqual([]);
        await new Promise((done) => setTimeout(done, 1_500));
        expect(gate.getAllNodes()).toHaveLength(2);
        gate.teardown();
        for (const { said } of all) await said;
      });
    });
  });
});

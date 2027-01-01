import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechCronTick } from '@src/access/daos/daoMechCronTick';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { asMechUnitTexts } from '@src/domain.operations/mech/triggs/units/asMechUnitTexts';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { execMechCronWake } from './execMechCronWake';

jest.setTimeout(120_000);

const CRON = [
  'triggs:',
  '  cron:',
  '    - source: rhx get cron://PT1H --output echo',
  '      invoke: rhx say.hello',
];
const TRIGG8 = 'aaaaaaaa';
const at = (time: string): IsoTimeStamp =>
  asIsoTimeStamp(`2026-05-04T${time}:00.000Z`);
const envWas = { ...process.env };
const cwdWas = process.cwd();

/**
 * a repo with one cron, its unit in a home of the test's own, so that no systemd wakes it: the test does
 */
const useCron = (slug: string) => {
  const gate = useBeforeAll(async () => {
    const made = await genSampleMechGate({ slug, files: { own: CRON } });
    made.setPeerReal();
    mkdirSync(join(made.repo.gitroot, '.git'));
    return made;
  });
  beforeAll(() => {
    process.env = { ...envWas, ...gate.env };
    process.chdir(gate.repo.gitroot);
    putUnits([TRIGG8]);
    writeSkill('cat >> said');
  });
  afterAll(() => {
    process.chdir(cwdWas);
    process.env = envWas;
    gate.teardown();
  });
  const placesOf = () => genMechTreePlaces({ gitroot: gate.repo.gitroot });
  const dir = () => join(gate.home, '.config', 'systemd', 'user');
  const putUnits = (triggs8: string[]): void => {
    rmSync(dir(), { recursive: true, force: true });
    mkdirSync(dir(), { recursive: true });
    for (const trigg8 of triggs8) {
      const trigg = genSampleMechTriggInstalled({
        of: genSampleMechTriggDeclared({
          kind: 'cron',
          trigg: 'cron://PT1H',
          source: 'rhx get cron://PT1H --output echo',
        }),
        trigg8,
      });
      for (const { name, text } of asMechUnitTexts({
        tree: placesOf().tree,
        unit: { kind: 'cron', trigg: trigg.trigg, triggs: [trigg] },
        path: '/bin',
      }))
        writeFileSync(join(dir(), name), text);
    }
  };
  const writeSkill = (does: string): void => {
    const path = join(
      gate.repo.gitroot,
      '.agent/repo=.this/role=any/skills/say.hello.sh',
    );
    writeFileSync(path, `#!/usr/bin/env bash\n${does}\n`);
    chmodSync(path, 0o755);
  };

  /** a wake at the first of the times, and each later look at the clock at the last */
  const wake = async (times: [string, string?], trigg8 = TRIGG8) => {
    const looks = [at(times[0])];
    const { word } = await execMechCronWake(
      { trigg8 },
      {
        cli: gate.repo.context,
        places: placesOf(),
        getNow: () => looks.pop() ?? at(times[1] ?? times[0]),
      },
    );
    return word;
  };
  return {
    gate,
    wake,
    putUnits,
    writeSkill,
    ref: () => ({ tree: gate.repo.gitroot, trigg8: TRIGG8 }),

    /** each tick that a skill was handed */
    said: (): string[] =>
      (getFileContentOrNull({ path: join(gate.repo.gitroot, 'said') }) ?? '')
        .split('\n')
        .filter((line) => line !== ''),

    /** why, and how many */
    missed: () =>
      gate
        .getAllLedgerRecords()
        .flatMap((record) =>
          record.kind === 'ticks-missed'
            ? [`${record.cause} ${record.missed}`]
            : [],
        ),
  };
};

describe('execMechCronWake', () => {
  given('[case1] a cron that runs each hour', () => {
    const cron = useCron('cron-wake');

    when('[t0] its timer comes round', () => {
      then('its skill is handed the tick, once', async () => {
        daoMechCronTick.set.findsert({ ...cron.ref(), tick: at('07:00') });
        expect(await cron.wake(['08:01'])).toEqual('ran');
        expect(cron.said()).toEqual([
          `{"exid":"${at('08:00')}","kind":"tick","body":null}`,
        ]);
        expect(await cron.wake(['08:30'])).toEqual('met-before');
        expect(cron.said()).toHaveLength(1);
        expect(cron.missed()).toEqual([]);
      });
    });

    when('[t1] the box slept through some', () => {
      then(
        'it runs for the last alone, and the rest are on record',
        async () => {
          expect(await cron.wake(['12:10'])).toEqual('ran');
          expect(cron.said()).toHaveLength(2);
          expect(cron.missed()).toEqual(['no-wake 3']);
        },
      );
    });

    when('[t2] its invocation is longer than its period', () => {
      then(
        'the ticks meanwhile are met, and it isn’t run back to back',
        async () => {
          expect(await cron.wake(['13:00', '15:05'])).toEqual('ran');
          expect(cron.missed().slice(1)).toEqual(['last-invocation-alive 2']);
          expect(await cron.wake(['15:05'])).toEqual('met-before');
          expect(await cron.wake(['16:00'])).toEqual('ran');
        },
      );
    });

    when('[t3] its declaration is out of view for a while', () => {
      then('no tick is met, and then it runs once', async () => {
        const runs = cron.said().length;
        cron.gate.repo.put('own', null);
        expect(await cron.wake(['17:00'])).toEqual('unseen');
        expect(await cron.wake(['18:00'])).toEqual('unseen');
        cron.gate.repo.put('own', CRON);
        expect(await cron.wake(['19:00'])).toEqual('ran');
        expect(cron.said()).toHaveLength(runs + 1);
        expect(cron.missed().at(-1)).toEqual('no-wake 2');
      });
    });

    when('[t4] its last tick is lost', () => {
      then('it waits for the next, as a new one does', async () => {
        const runs = cron.said().length;
        daoMechCronTick.del(cron.ref());
        expect(await cron.wake(['20:00'])).toEqual('missed');
        expect(cron.said()).toHaveLength(runs);
        expect(cron.missed().at(-1)).toEqual('no-wake 1');
        expect(await cron.wake(['21:00'])).toEqual('ran');
      });
    });

    when('[t5] no unit has that name any more', () => {
      then('it runs naught', async () => {
        expect(await cron.wake(['22:00'], 'bbbbbbbb')).toEqual('unseen');
      });
    });

    when('[t6] some were missed, and the disk takes no record', () => {
      then('the last has its skill all the same', async () => {
        const runs = cron.said().length;
        const missed = cron.missed();
        const ledger = join(cron.gate.home, '.rhachet/ledger');
        const files = Array.from(readdirSync(ledger), (name) =>
          join(ledger, name),
        );
        for (const file of files) chmodSync(file, 0o400);
        try {
          expect(await cron.wake(['23:30'])).toEqual('ran');
        } finally {
          for (const file of files) chmodSync(file, 0o600);
        }
        expect(cron.said()).toHaveLength(runs + 1);
        expect(cron.missed()).toEqual(missed);
      });
    });
  });

  given('[case2] an invocation that outlives its wake', () => {
    const cron = useCron('cron-outlives');

    when('[t0] its cron is installed anew meanwhile', () => {
      then('no second one begins till it is over', async () => {
        const { gate } = cron;
        const go = join(gate.repo.gitroot, 'go');
        const up = join(gate.repo.gitroot, 'up');
        const { said } = gate.start({
          trigg: 'cron://PT3H',
          invoke: 'rhx say.hello',
          flags: ['--role', '.this/any', '--trigg8', 'cccccccc'],
          does: `echo > '${up}'; until [ -e '${go}' ]; do sleep 0.05; done`,
        });
        await getUntilSo(() => existsSync(up));
        daoMechCronTick.set.findsert({ ...cron.ref(), tick: at('07:00') });
        expect(await cron.wake(['08:00'])).toEqual('missed');
        expect(cron.missed()).toEqual(['last-invocation-alive 1']);
        expect(cron.said()).toEqual([]);

        writeFileSync(go, '');
        await said;
        expect(await cron.wake(['09:00'])).toEqual('ran');
        expect(cron.said()).toHaveLength(1);
      });
    });

    when('[t1] a peer cron of the same skill has one alive', () => {
      then('this one has its tick all the same', async () => {
        const { gate } = cron;
        const go = join(gate.repo.gitroot, 'go2');
        const up = join(gate.repo.gitroot, 'up2');
        cron.putUnits([TRIGG8, 'dddddddd']);
        const { said } = gate.start({
          trigg: 'cron://PT1H',
          invoke: 'rhx say.hello',
          flags: ['--role', '.this/any', '--trigg8', 'dddddddd'],
          does: `echo > '${up}'; until [ -e '${go}' ]; do sleep 0.05; done`,
        });
        await getUntilSo(() => existsSync(up));
        expect(await cron.wake(['10:00'])).toEqual('ran');
        writeFileSync(go, '');
        await said;
      });
    });
  });
});

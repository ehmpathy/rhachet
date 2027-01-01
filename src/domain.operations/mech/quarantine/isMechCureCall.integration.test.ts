import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { asMechCureAsk } from './asMechCureAsk';
import { asMechCureLines } from './asMechCureLines';
import { getAllMechCures, type MechGuardFailed } from './getAllMechCures';
import { isMechCureCall } from './isMechCureCall';

const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const TIDE = 'skill://repo=surfschool/role=surfer/skill=tide.guard';
const TRIGG = 'hook://brain.onTool';
const OWN = '.agent/repo=.this/role=any';
const DEL = `rhx roles mech quarantine del --skill ${HELLO} --trigg ${TRIGG} --mode apply`;

describe('isMechCureCall', () => {
  const home = genTempDir({ slug: 'cure-home' });
  const homeWas = process.env.HOME;
  beforeAll(() => {
    process.env.HOME = home;
  });
  afterAll(() => {
    process.env.HOME = homeWas;
  });

  const genRepo = (slug: string) => {
    const { gitroot, context, put } = genSampleRepoWithMechs({
      slug,
      files: { package: ['skills: {}'] },
    });
    mkdirSync(join(gitroot, 'src'));
    const guardOf = (
      skill: string,
      why: MechGuardFailed['why'] = 'broke',
    ): MechGuardFailed => ({ skill, trigg: TRIGG, why });
    const getCures = (guards: MechGuardFailed[]) =>
      getAllMechCures({ guards, clone: null }, { cli: context, runtime: null });

    /** by the json that claude hands a guard */
    const isCure = async (
      call:
        | { run: string; cwd?: string }
        | { tool: 'Read' | 'Edit' | 'Write' | 'Glob'; path: string },
      guards: MechGuardFailed[],
    ): Promise<boolean> => {
      const ask = asMechCureAsk({
        json: JSON.stringify({
          session_id: 'x',
          hook_event_name: 'PreToolUse',
          cwd: 'run' in call ? (call.cwd ?? gitroot) : gitroot,
          ...('run' in call
            ? { tool_name: 'Bash', tool_input: { command: call.run } }
            : { tool_name: call.tool, tool_input: { file_path: call.path } }),
        }),
      });
      return (
        ask !== null &&
        isMechCureCall({ ask, cures: await getCures(guards) }, { gitroot })
      );
    };
    const getLines = async (guards: MechGuardFailed[]) =>
      asTreeNodeLines({
        nodes: [asMechCureLines({ cures: await getCures(guards) })],
        indent: '',
      }).join('\n');
    return { gitroot, put, guardOf, isCure, getLines };
  };

  given("[case1] a guard of this repo's own that broke", () => {
    const { gitroot, guardOf, isCure, getLines } = genRepo('cure-own');
    const guards = [guardOf(HELLO)];
    when('[t0] a command is run', () => {
      then('a verb or an init passes, in any of its forms', async () => {
        for (const run of [
          DEL,
          `npx ${DEL}`,
          `./node_modules/.bin/${DEL}`,
          `rhx roles mech quarantine del --skill '${HELLO}' --trigg "${TRIGG}"`,
          'rhx roles mech quarantine get',
          "rhx roles mech quarantine snooze --reason 'kai is on it' --for PT15M",
          'rhx roles mech cost --skill say.hello',
          'rhx init',
          'npx rhachet init --hooks',
        ])
          expect([run, await isCure({ run }, guards)]).toEqual([run, true]);
        expect(await isCure({ run: DEL, cwd: '/tmp' }, guards)).toEqual(true);
      });
      then('naught rides along, and no other command passes', async () => {
        for (const run of [
          `${DEL} && rm -rf src`,
          `${DEL}; ls`,
          `${DEL} | cat`,
          `(${DEL})`,
          `${DEL} > src/x.ts`,
          `${DEL}\nrm -rf src`,
          `X=1 ${DEL}`,
          'rhx roles mech cost $(rm x)',
          'rhx roles mech quarantine set --skill x',
          'rhx roles mech',
          'rhx init --roles x',
          'rhx init --prep',
          'pnpm install',
          'cat src/x.ts',
          '',
        ])
          expect([run, await isCure({ run }, guards)]).toEqual([run, false]);

        // another dir's program by that name is not ours
        expect(
          await isCure({ run: `npx ${DEL}`, cwd: '/tmp' }, guards),
        ).toEqual(false);
        expect(await isCure({ run: 'rhx init', cwd: '/tmp' }, guards)).toEqual(
          false,
        );
      });
    });
    when('[t1] a file is read or written', () => {
      const outside = join(OWN, 'skills', 'outside.sh');
      const nowhere = join(OWN, 'skills', 'nowhere.sh');
      beforeAll(() => {
        writeFileSync(join(gitroot, 'src', 'x.ts'), '');
        symlinkSync(join(gitroot, 'src', 'x.ts'), join(gitroot, outside));
        symlinkSync(join(gitroot, 'src', 'y.ts'), join(gitroot, nowhere));
      });
      then('what is of that role, or limits it, passes', async () => {
        for (const path of [
          `${OWN}/skills/say.hello.sh`,
          join(gitroot, OWN, 'skills/say.hello.sh'),
          `${OWN}/mech.yml`,
          `${OWN}/skills/new/deep.sh`,
          '.agent/budget.mech.yml',
          '.agent/repo=.mods/role=any/mech.yml',
        ])
          for (const tool of ['Read', 'Edit', 'Write'] as const)
            expect([path, await isCure({ tool, path }, guards)]).toEqual([
              path,
              true,
            ]);
      });
      then('all else is denied, a link that leads out among it', async () => {
        for (const path of [
          'src/x.ts',
          outside,
          nowhere,
          `${OWN}/../role=other/mech.yml`,
          `${OWN}/skills/../../../../src/x.ts`,
          '.agent/repo=.this/role=another/mech.yml',
          '.agent/repo=surfschool/role=surfer/mech.yml',
          '.agent/actors.yml',
          '.agent/budget.mech.yml.bak',
          '/etc/passwd',
        ])
          for (const tool of ['Read', 'Edit'] as const)
            expect([path, await isCure({ tool, path }, guards)]).toEqual([
              path,
              false,
            ]);
        expect(await isCure({ tool: 'Glob', path: OWN }, guards)).toEqual(
          false,
        );
      });
    });
    when('[t2] its denial says what passes', () => {
      then('it names each', async () => {
        expect(await getLines(guards)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a guard of a package that broke', () => {
    const { gitroot, put, guardOf, isCure, getLines } = genRepo('cure-package');
    const guards = [guardOf(TIDE)];
    const PUBLISHED =
      'node_modules/rhachet-roles-surfschool/dist/surfer/skills/tide.guard.sh';
    when('[t0] its files are asked for', () => {
      then('the published one is read, and never written', async () => {
        for (const path of [
          PUBLISHED,
          '.agent/repo=surfschool/role=surfer/skills/tide.guard.sh',
        ]) {
          expect(await isCure({ tool: 'Read', path }, guards)).toEqual(true);
          expect(await isCure({ tool: 'Edit', path }, guards)).toEqual(false);
        }
        expect(
          await isCure(
            {
              tool: 'Read',
              path: 'node_modules/rhachet-roles-surfschool/package.json',
            },
            guards,
          ),
        ).toEqual(false);
      });
      then('the first file of a mod of it passes', async () => {
        const mod = '.agent/repo=.mods/role=surfer';
        expect(existsSync(join(gitroot, mod))).toEqual(false);
        for (const path of [`${mod}/boot.yml`, `${mod}/skills/tide.guard.sh`])
          expect(await isCure({ tool: 'Write', path }, guards)).toEqual(true);
      });
      then('an install passes for none, since it is there', async () => {
        expect(await isCure({ run: 'pnpm install' }, guards)).toEqual(false);
      });
      then('its denial names each, and each file of that mod', async () => {
        const said = await getLines(guards);
        for (const line of [
          '.agent/repo=.mods/role=surfer/skills/tide.guard.sh',
          '.agent/repo=.mods/role=surfer/boot.yml',
          'of: surfschool/surfer@1.0.0',
        ])
          expect(said).toContain(`─ ${line}\n`);
        expect(said).toMatchSnapshot();
      });
      then(
        'of a mod that is there, its boot.yml is not asked for',
        async () => {
          put('modBoot', ['of: surfschool/surfer@1.0.0']);
          const said = await getLines(guards);
          expect(said).toContain('role=surfer/skills/tide.guard.sh\n');
          expect(said).not.toContain('boot.yml');
          put('modBoot', null);
        },
      );
      then('a package.json that is torn costs the version alone', async () => {
        const path = join(
          gitroot,
          'node_modules/rhachet-roles-surfschool/package.json',
        );
        const sound = readFileSync(path, 'utf8');
        writeFileSync(path, '{');
        const said = await getLines(guards);
        writeFileSync(path, sound);
        expect(said).toContain('─ of: surfschool/surfer\n');
      });
      then('a command that no mod may replace has none', async () => {
        const said = await getLines([
          guardOf(
            'shell://repo=surfschool/role=surfer/file=inits/tide.check.sh',
          ),
        ]);
        expect(said).not.toContain('a mod of');
      });
    });
    when('[t1] two guards broke at once, of two roles', () => {
      then('a mend of either passes', async () => {
        const both = [guardOf(TIDE), guardOf(HELLO)];
        for (const path of [
          `${OWN}/skills/say.hello.sh`,
          '.agent/repo=.mods/role=surfer/mech.yml',
        ])
          expect(await isCure({ tool: 'Edit', path }, both)).toEqual(true);
      });
    });
    when('[t2] that package is gone', () => {
      then("this repo's own install passes, and no other", async () => {
        renameSync(
          join(gitroot, 'node_modules/rhachet-roles-surfschool'),
          join(gitroot, 'node_modules/gone'),
        );
        const isPassed = (run: string, cwd?: string) =>
          isCure({ run, cwd }, guards);
        writeFileSync(join(gitroot, 'package-lock.json'), '{}');
        expect(await isPassed('npm install')).toEqual(true);
        writeFileSync(join(gitroot, 'pnpm-lock.yaml'), '');
        expect(await isPassed('pnpm install')).toEqual(true);
        for (const run of [
          'npm install',
          'pnpm install left-pad',
          'pnpm install && ls',
          'pnpm install --force',
        ])
          expect([run, await isPassed(run)]).toEqual([run, false]);
        expect(await isPassed('pnpm install', '/tmp')).toEqual(false);
        expect(await isCure({ run: 'pnpm install' }, [guardOf(HELLO)])).toEqual(
          false,
        );
        expect(await getLines(guards)).toMatchSnapshot();
      });
    });
  });

  given('[case3] an `actors.yml` in the middle of a rebase', () => {
    const { put, guardOf, isCure, getLines } = genRepo('cure-actors');
    const guards = [guardOf(HELLO)];
    const ask = { tool: 'Edit', path: '.agent/actors.yml' } as const;
    when('[t0] it has a conflict in it', () => {
      then('an edit of it passes, and is named first', async () => {
        put('actors', ['<<<<<<< ours', 'ambient: [', '=======']);
        expect(await isCure(ask, guards)).toEqual(true);
        expect(await getLines(guards)).toMatchSnapshot();
      });
    });
    when('[t1] it reads well again', () => {
      then('that edit is denied', async () => {
        put('actors', [
          "ambient: '@any'",
          'actor:',
          '  - slug: any',
          '    brain: claude',
          '    roles: [.this/any]',
        ]);
        expect(await isCure(ask, guards)).toEqual(false);
      });
    });
  });

  given('[case4] a guard that a quarantine turned away', () => {
    const { gitroot, guardOf, isCure, getLines } = genRepo('cure-quarantined');
    const guards = [guardOf(HELLO, 'quarantined')];
    const setOrder = (grounds: MechQuarantineOrder['grounds']): void => {
      const tree = realpathSync(gitroot);
      const reach = { skill: HELLO, trigg: TRIGG, clone: null };
      daoMechQuarantineOrder.set({
        place: { kind: 'tree', tree },
        reach,
        order: new MechQuarantineOrder({
          ...reach,
          tree,
          set: {
            occurredAt: asIsoTimeStamp('2026-12-29T14:00:00.000Z'),
            by: { actor: null, clone: null },
          },
          grounds,
          liftedBefore: null,
        }),
      });
    };
    const mend = { tool: 'Edit', path: `${OWN}/skills/say.hello.sh` } as const;
    when('[t0] it was set by strikes', () => {
      then('its mend passes', async () => {
        setOrder({ strikes: [genSampleMechStrike({ at: '14:00' })] });
        expect(await isCure(mend, guards)).toEqual(true);
      });
    });
    when('[t1] it was set by hand', () => {
      then('the verbs pass alone', async () => {
        setOrder({ reason: 'it loops' });
        expect(await isCure({ run: DEL }, guards)).toEqual(true);
        expect(await isCure(mend, guards)).toEqual(false);
        expect(await isCure({ ...mend, tool: 'Read' }, guards)).toEqual(false);
        expect(await isCure({ run: 'rhx init' }, guards)).toEqual(false);
        expect(await getLines(guards)).toMatchSnapshot();
      });
    });
  });
});

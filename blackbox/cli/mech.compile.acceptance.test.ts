import { genTempDir, given, then, useThen, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';
import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';

import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FLAT = '.agent/.cache/repo=rhachet/skill=mech/budgets.tsv';
const ROOT_OF_RHACHET = join(__dirname, '../..');

const linesOf = (gitroot: string): string[] =>
  readFileSync(join(gitroot, FLAT), 'utf8').trimEnd().split('\n');

/**
 * .what = `rhachet mech compile`, by the built binary
 * .why = a binary finds neither its own package nor a repo's packages as node does, so each is proven
 *   on the built one alone
 */
describe('mech.compile.acceptance', () => {
  given('[case1] a repo with a budget, and a slip in two files', () => {
    const repo = genSampleRepoWithMechs({
      slug: 'mech-compile',
      files: {
        package: [
          'skills:',
          '  wax.board: { budget: { time: { wall: PT5S } } }',
        ],
        own: ['skills:', '  use.testdbs: { budget: { time: { wall: PT5S } } }'],
        repo: ['budget: { time: {'],
      },
    });

    when('[t0] compiled from a dir below its root', () => {
      const cwd = join(repo.gitroot, 'src');
      mkdirSync(join(repo.gitroot, '.git'));
      mkdirSync(cwd);
      const result = useThen('it exits 0, whatever is at fault', async () => {
        const ran = invokeRhachetCliBinary({ args: ['mech', 'compile'], cwd });
        expect(ran.status).toEqual(0);
        return { stdout: ran.stdout, stderr: ran.stderr };
      });

      then('each fault is told, with where it is and what binds', () => {
        expect(result.stderr).toEqual('');
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
      then('what is sound is in the flat file, at the root', () => {
        const wax = linesOf(repo.gitroot).find((line) =>
          line.includes('skill=wax.board\t*'),
        );
        expect(wax).toContain('5000:skill');
        expect(existsSync(join(cwd, '.agent'))).toEqual(false);
      });
      then("it names the rhachet that wrote it, by the binary's own package", () => {
        const { version }: { version: string } = JSON.parse(
          readFileSync(join(ROOT_OF_RHACHET, 'package.json'), 'utf8'),
        );
        expect(linesOf(repo.gitroot)[0]).toEqual(`v\t1\t${version}`);
      });
      then("the cache is out of git's sight", () => {
        expect(
          existsSync(join(repo.gitroot, '.agent/.cache/.gitignore')),
        ).toEqual(true);
      });
    });
  });

  given('[case2] an `actors.yml` that takes its actor from a package', () => {
    const repo = genSampleRepoWithMechs({
      slug: 'mech-compile-actors',
      files: {
        packageManifest: [
          'slug: surfschool',
          'readme: readme.md',
          'roles:',
          '  - slug: surfer',
          '    readme: dist/surfer/readme.md',
          '    briefs: { dirs: dist/surfer/briefs }',
          '    skills: { dirs: dist/surfer/skills }',
          'actors:',
          '  - slug: crew',
          '    brain: claude',
          '    roles: [surfschool/surfer]',
        ],
        actors: [
          "ambient: '@seat'",
          'actor:',
          '  - slug: seat',
          '    brain: claude',
          "    roles: ['@surfschool/crew']",
        ],
      },
    });
    genSampleFileTree({
      dir: join(repo.gitroot, 'node_modules', 'rhachet-roles-surfschool'),
      files: {
        'readme.md': '# surfschool\n',
        'dist/surfer/readme.md': '# surfer\n',
        'dist/surfer/briefs/wax.md': 'wax on\n',
      },
    });
    mkdirSync(join(repo.gitroot, '.git'));

    when('[t0] compiled', () => {
      then('the binary finds that package, so there is no fault', () => {
        const ran = invokeRhachetCliBinary({
          args: ['mech', 'compile'],
          cwd: repo.gitroot,
        });
        expect(ran.status).toEqual(0);
        expect(ran.stdout).toContain(FLAT);
        expect(ran.stdout).toMatchSnapshot();
        expect(ran.stdout).not.toContain('fault');
      });
    });
  });

  given('[case3] a dir with no `.agent` in it', () => {
    when('[t0] compiled', () => {
      then('it says so, exits 0, and leaves no dir behind', () => {
        const cwd = genTempDir({ slug: 'mech-compile-none' });
        const ran = invokeRhachetCliBinary({ args: ['mech', 'compile'], cwd });
        expect(ran.status).toEqual(0);
        expect(ran.stdout).toMatchSnapshot();
        expect(existsSync(join(cwd, '.agent'))).toEqual(false);
      });
    });
  });

  given("[case4] it is rhachet's own step", () => {
    when('[t0] help is asked for', () => {
      then('no help lists it', () => {
        const bin = join(ROOT_OF_RHACHET, 'bin/run.bun.rhachet-roles.bc');
        const { status, stdout } = spawnSync(bin, ['--help']);
        expect(status).toEqual(0);
        expect(stdout.toString()).toContain('roles');
        expect(stdout.toString()).not.toContain('mech');
      });
    });
  });
});

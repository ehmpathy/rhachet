import { execSync } from 'child_process';
import { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';
import { getError, given, then, useThen, when } from 'test-fns';

import type { RoleContentDefectKind } from '@src/domain.objects/RoleContentDefect';
import { BOOT_CACHE_BOUNDARY_LINE } from '@src/domain.operations/boot/getOneBootCacheBoundary';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { invokeRepoIntrospect } from './invokeRepoIntrospect';

describe('invokeRepoIntrospect (integration)', () => {
  given('a CLI program with invokeRepoIntrospect registered', () => {
    const testDir = resolve(__dirname, './.temp/invokeRepoIntrospect');
    const originalCwd = process.cwd();

    beforeAll(() => {
      // create test directory structure
      mkdirSync(testDir, { recursive: true });

      // initialize as a git repo for getGitRepoRoot to work
      try {
        execSync('git init', { cwd: testDir, stdio: 'pipe' });
      } catch {
        // already a git repo
      }

      // create package.json with rhachet-roles-* name and main entry point
      writeFileSync(
        resolve(testDir, 'package.json'),
        JSON.stringify(
          {
            name: 'rhachet-roles-test',
            version: '1.0.0',
            main: 'dist/index.js',
          },
          null,
          2,
        ),
      );

      // create dist directory
      mkdirSync(resolve(testDir, 'dist'), { recursive: true });

      // create dist/index.js that exports getRoleRegistry
      writeFileSync(
        resolve(testDir, 'dist/index.js'),
        `
const { RoleRegistry, Role } = require('${resolve(__dirname, '../../domain.objects')}');

const testDir = '${testDir}';

const mechanic = new Role({
  slug: 'mechanic',
  name: 'Mechanic',
  purpose: 'fix things',
  readme: { uri: testDir + '/src/roles/mechanic/readme.md' },
  traits: [],
  briefs: { dirs: { uri: testDir + '/src/roles/mechanic/briefs' } },
  skills: {
    dirs: { uri: testDir + '/src/roles/mechanic/skills' },
    refs: [],
  },
  hooks: {
    onBrain: {
      onBoot: [{ command: './node_modules/.bin/rhachet run --skill say-hello' }],
    },
  },
  boot: { uri: testDir + '/src/roles/mechanic/boot.yml' },
  mech: { budget: { per: { default: { time: { wall: 'PT2M' } } } } },
});

const registry = new RoleRegistry({
  slug: 'ehmpathy',
  readme: { uri: testDir + '/readme.md' },
  roles: [mechanic],
});

exports.getRoleRegistry = () => registry;
`,
      );

      // create required directories and files
      mkdirSync(resolve(testDir, 'src/roles/mechanic/briefs'), {
        recursive: true,
      });
      mkdirSync(resolve(testDir, 'src/roles/mechanic/skills'), {
        recursive: true,
      });
      writeFileSync(resolve(testDir, 'readme.md'), '# Test Registry\n');
      writeFileSync(
        resolve(testDir, 'src/roles/mechanic/readme.md'),
        '# Mechanic Role\n',
      );
    });

    afterAll(() => {
      process.chdir(originalCwd);
      // cleanup test directory
      rmSync(testDir, { recursive: true, force: true });
    });

    const program = new Command('rhachet');
    /**
     * .mock = console.log, a spy that keeps each line and prints none
     * .why = the command tells its steps on stdout, and a test reads what it told
     * .real = the words and their order are the command's own; only the print is left out
     */
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    beforeEach(() => {
      logSpy.mockClear();
      process.chdir(testDir);

      // cleanup any prior rhachet.repo.yml
      const outputPath = resolve(testDir, 'rhachet.repo.yml');
      if (existsSync(outputPath)) {
        rmSync(outputPath);
      }
    });

    invokeRepoIntrospect({ program });

    when('[t0] repo introspect is invoked with default output', () => {
      then('it creates rhachet.repo.yml file', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const outputPath = resolve(testDir, 'rhachet.repo.yml');
        expect(existsSync(outputPath)).toBe(true);
      });

      then('yaml contains registry slug', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const outputPath = resolve(testDir, 'rhachet.repo.yml');
        const content = readFileSync(outputPath, 'utf8');
        expect(content).toContain('slug: ehmpathy');
        expect(content).toMatchSnapshot('yaml-output');
      });

      then('yaml contains mechanic role', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const outputPath = resolve(testDir, 'rhachet.repo.yml');
        const content = readFileSync(outputPath, 'utf8');
        expect(content).toContain('slug: mechanic');
      });

      then('yaml contains relative paths', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const outputPath = resolve(testDir, 'rhachet.repo.yml');
        const content = readFileSync(outputPath, 'utf8');
        expect(content).toContain('readme: readme.md');
        expect(content).toContain('src/roles/mechanic/readme.md');
      });

      then('logs success message', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const logs = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(logs).toContain('Done');
        expect(logs).toContain('rhachet.repo.yml');
      });
    });

    when('[t1] repo introspect is invoked with stdout output', () => {
      then('outputs yaml to stdout', async () => {
        await program.parseAsync(['repo', 'introspect', '-o', '-'], {
          from: 'user',
        });

        const logs = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(logs).toContain('slug: ehmpathy');
        expect(logs).toContain('slug: mechanic');
        expect(logs).toMatchSnapshot('stdout-output');
      });

      then('does not create file', async () => {
        await program.parseAsync(['repo', 'introspect', '-o', '-'], {
          from: 'user',
        });

        const outputPath = resolve(testDir, 'rhachet.repo.yml');
        expect(existsSync(outputPath)).toBe(false);
      });
    });

    when('[t2] repo introspect is invoked with custom output path', () => {
      afterEach(() => {
        const customPath = resolve(testDir, 'custom-manifest.yml');
        if (existsSync(customPath)) {
          rmSync(customPath);
        }
      });

      then('creates custom output file', async () => {
        await program.parseAsync(
          ['repo', 'introspect', '--output', 'custom-manifest.yml'],
          { from: 'user' },
        );

        const customPath = resolve(testDir, 'custom-manifest.yml');
        expect(existsSync(customPath)).toBe(true);
      });

      then('logs custom filename in success message', async () => {
        await program.parseAsync(
          ['repo', 'introspect', '--output', 'custom-manifest.yml'],
          { from: 'user' },
        );

        const logs = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(logs).toContain('custom-manifest.yml');
      });
    });

    when('[t3] package.json has no files array', () => {
      beforeEach(() => {
        // reset package.json without files array
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
            },
            null,
            2,
          ),
        );
      });

      then('adds rhachet.repo.yml to files array', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const packageJson = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(packageJson.files).toEqual(['rhachet.repo.yml']);
      });

      then('logs files array update', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const logs = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(logs).toContain('package.json:.files += "rhachet.repo.yml"');
      });
    });

    when('[t4] package.json has files array without rhachet.repo.yml', () => {
      beforeEach(() => {
        // reset package.json with files array missing rhachet.repo.yml
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
              files: ['dist', 'src'],
            },
            null,
            2,
          ),
        );
      });

      then('appends rhachet.repo.yml to files array', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const packageJson = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(packageJson.files).toEqual(['dist', 'src', 'rhachet.repo.yml']);
      });
    });

    when('[t5] package.json already has rhachet.repo.yml in files', () => {
      beforeEach(() => {
        // reset package.json with rhachet.repo.yml already present
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
              files: ['dist', 'rhachet.repo.yml'],
            },
            null,
            2,
          ),
        );
      });

      then('does not duplicate rhachet.repo.yml', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const packageJson = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(packageJson.files).toEqual(['dist', 'rhachet.repo.yml']);
      });

      then('does not log files array update', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const logs = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(logs).not.toContain('package.json:.files');
      });
    });

    when('[t6] output is stdout', () => {
      beforeEach(() => {
        // reset package.json without files array
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
            },
            null,
            2,
          ),
        );
      });

      then('does not modify package.json files array', async () => {
        await program.parseAsync(['repo', 'introspect', '-o', '-'], {
          from: 'user',
        });

        const packageJson = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(packageJson.files).toBeUndefined();
      });
    });

    when('[t7] package.json has exports without ./package.json', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
              files: ['dist', 'rhachet.repo.yml'],
              exports: {
                '.': './dist/index.js',
              },
            },
            null,
            2,
          ),
        );
      });

      then('adds ./package.json to exports', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const packageJson = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(packageJson.exports).toEqual({
          '.': './dist/index.js',
          './package.json': './package.json',
        });
      });

      then('logs exports update', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const logs = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(logs).toContain('package.json:.exports += "./package.json"');
      });
    });

    when('[t8] package.json has exports with ./package.json already', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
              files: ['dist', 'rhachet.repo.yml'],
              exports: {
                '.': './dist/index.js',
                './package.json': './package.json',
              },
            },
            null,
            2,
          ),
        );
      });

      then('does not duplicate ./package.json in exports', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const packageJson = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(packageJson.exports).toEqual({
          '.': './dist/index.js',
          './package.json': './package.json',
        });
      });

      then('does not log exports update', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const logs = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(logs).not.toContain('package.json:.exports');
      });
    });

    when('[t9] package.json has no exports field', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
              files: ['dist', 'rhachet.repo.yml'],
            },
            null,
            2,
          ),
        );
      });

      then('does not add exports field', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const packageJson = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(packageJson.exports).toBeUndefined();
      });
    });

    when('[t10] package.json needs both files and exports updates', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
              files: ['dist'],
              exports: {
                '.': './dist/index.js',
              },
            },
            null,
            2,
          ),
        );
      });

      then(
        'adds rhachet.repo.yml to files and ./package.json to exports',
        async () => {
          await program.parseAsync(['repo', 'introspect'], { from: 'user' });

          const packageJson = JSON.parse(
            readFileSync(resolve(testDir, 'package.json'), 'utf8'),
          );
          expect(packageJson.files).toEqual(['dist', 'rhachet.repo.yml']);
          expect(packageJson.exports).toEqual({
            '.': './dist/index.js',
            './package.json': './package.json',
          });
        },
      );

      then('logs both updates', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const logs = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(logs).toContain('package.json:.files += "rhachet.repo.yml"');
        expect(logs).toContain('package.json:.exports += "./package.json"');
      });
    });

    when('[t11] skills dir with executable .sh files', () => {
      beforeEach(() => {
        // reset package.json
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
            },
            null,
            2,
          ),
        );

        // create executable .sh skill
        const skillPath = resolve(
          testDir,
          'src/roles/mechanic/skills/test-skill.sh',
        );
        writeFileSync(skillPath, '#!/bin/bash\necho "test"');
        chmodSync(skillPath, 0o755);
      });

      afterEach(() => {
        // cleanup skill file
        const skillPath = resolve(
          testDir,
          'src/roles/mechanic/skills/test-skill.sh',
        );
        if (existsSync(skillPath)) rmSync(skillPath);
        rmSync(pathToSpec, { force: true });
      });

      const pathToSpec = `${testDir}/src/roles/mechanic/boot.yml`;
      const pathToYml = `${testDir}/rhachet.repo.yml`;

      then('command succeeds and yml generated', async () => {
        writeFileSync(
          pathToSpec,
          "budget: { tokens: 5000 }\nbriefs: { say: ['**/*.md'] }\n",
        );
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        expect(existsSync(pathToYml)).toBe(true);
        expect(
          readFileSync(`${testDir}/src/roles/mechanic/mech.yml`, 'utf8'),
        ).toContain('wall: PT2M');
      });

      then('🔴 with no boot.yml, it is refused before any write', async () => {
        const error = await getError(
          program.parseAsync(['repo', 'introspect'], { from: 'user' }),
        );
        expect(error?.message).toContain('by 1 fault in 1 role');
        expect(error?.message).toContain('boot.yml');
        expect(existsSync(pathToYml)).toBe(false);
        expect(error?.message).toMatchSnapshot('no-boot-yml-error');
      });
    });

    when('[t12] skills dir with non-executable .sh file', () => {
      const skillPath = resolve(
        testDir,
        'src/roles/mechanic/skills/broken-skill.sh',
      );

      beforeEach(() => {
        // reset package.json
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
            },
            null,
            2,
          ),
        );

        // create non-executable .sh skill
        writeFileSync(skillPath, '#!/bin/bash\necho "broken"');
        // intentionally NOT chmod
      });

      afterEach(() => {
        if (existsSync(skillPath)) rmSync(skillPath);
      });

      then('command fails with error that includes path', async () => {
        const error = await getError(
          program.parseAsync(['repo', 'introspect'], { from: 'user' }),
        );

        expect(error).toBeDefined();
        expect(error?.message).toContain('non-executable skill files detected');
        expect(error?.message).toContain(skillPath);
        // snapshot with path normalized for portability
        expect(
          error?.message?.replace(new RegExp(testDir, 'g'), '<testDir>'),
        ).toMatchSnapshot('non-executable-error');
      });

      then('error includes fix hint', async () => {
        const error = await getError(
          program.parseAsync(['repo', 'introspect'], { from: 'user' }),
        );

        expect(error?.message).toContain('chmod +x');
      });
    });

    when('[t13] skills dir with multiple non-executable .sh files', () => {
      const skillPath1 = resolve(
        testDir,
        'src/roles/mechanic/skills/broken1.sh',
      );
      const skillPath2 = resolve(
        testDir,
        'src/roles/mechanic/skills/broken2.sh',
      );

      beforeEach(() => {
        // reset package.json
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
            },
            null,
            2,
          ),
        );

        // create multiple non-executable .sh skills
        writeFileSync(skillPath1, '#!/bin/bash\necho "broken1"');
        writeFileSync(skillPath2, '#!/bin/bash\necho "broken2"');
        // intentionally NOT chmod
      });

      afterEach(() => {
        if (existsSync(skillPath1)) rmSync(skillPath1);
        if (existsSync(skillPath2)) rmSync(skillPath2);
      });

      then('error lists all paths', async () => {
        const error = await getError(
          program.parseAsync(['repo', 'introspect'], { from: 'user' }),
        );

        expect(error).toBeDefined();
        expect(error?.message).toContain(skillPath1);
        expect(error?.message).toContain(skillPath2);
        // snapshot with paths normalized for portability
        expect(
          error?.message?.replace(new RegExp(testDir, 'g'), '<testDir>'),
        ).toMatchSnapshot('multiple-non-executable-error');
      });
    });

    when('[t15] a role whose boot payload exceeds its declared budget', () => {
      const pathToSpec = resolve(testDir, 'src/roles/mechanic/boot.yml');
      /**
       * .mock = console.error, a spy that keeps each line and prints none
       * .why = a refusal may tell its cause on stderr, and a run of this suite is no place for it
       * .real = the words and their order are the command's own; only the print is held back
       */
      const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

      beforeEach(() => {
        errSpy.mockClear();

        // a cap no payload can meet — the role's own readme alone exceeds it
        writeFileSync(
          pathToSpec,
          ['budget:', '  tokens: 1', 'briefs:', "  say: ['**/*.md']", ''].join(
            '\n',
          ),
        );
      });

      afterEach(() => {
        if (existsSync(pathToSpec)) rmSync(pathToSpec);
      });

      /**
       * .what = ONE introspect, observed once — its message, and whether a manifest landed
       * .why = one introspect (a registry walk, a tokenizer load, a payload count) serves
       *        both facets (`rule.forbid.redundant-expensive-operations`).
       *
       * .note = the manifest check is captured HERE rather than read per `then`, because
       *   the suite's `afterEach` removes the spec — a later read would observe a tree the
       *   refusal never saw, and the negative assertion would pass for the wrong reason.
       */
      const refusal = useThen('it refuses the build', async () => {
        const error = await getError(
          program.parseAsync(['repo', 'introspect'], { from: 'user' }),
        );
        return {
          message: error?.message ?? '',
          manifestLanded: existsSync(resolve(testDir, 'rhachet.repo.yml')),
        };
      });

      then('the refusal names the budget', () => {
        // 🔴 this clamps the WIRING, never the gate's own logic — the operation is
        //    clamped beside itself. without this case, a builder could delete the call
        //    at `invokeRepoIntrospect.ts` and every budget test would stay green
        expect(refusal.message).toContain(
          'boot payload exceeds its declared budget',
        );
      });

      then('it refuses BEFORE it writes the manifest', () => {
        // the gate sits among the four extant `assertRegistry*` peers, so it fires while
        // the build is still refusable — a manifest written first would ship the overage
        expect(refusal.manifestLanded).toBe(false);
      });
    });

    /**
     * .what = one supplier sin per content kind, each written into the role before introspect
     * .why = a consumer cannot repair a supplier file, so its stop never holds on one; publish is
     *        the one gate that can refuse it. the record is keyed by kind, so a new kind with no
     *        case here fails to compile
     */
    const SUPPLIER_SINS: Record<
      RoleContentDefectKind,
      { files: Record<string, string>; pathNamed: string }
    > = {
      'orphan-min': {
        files: { 'briefs/gone.md.min': '# gone\n' },
        pathNamed: 'src/roles/mechanic/briefs/gone.md.min (orphan-min)',
      },
      'boundary-literal': {
        files: {
          'boot.yml': "briefs:\n  say: ['briefs/core.md']\n",
          'briefs/core.md': `# core\n${BOOT_CACHE_BOUNDARY_LINE}\n`,
        },
        pathNamed: 'src/roles/mechanic/briefs/core.md (boundary-literal)',
      },
      'spec-unparsed': {
        files: { 'boot.yml': 'briefs:\n  say: [briefs/core.md\n' },
        pathNamed: 'src/roles/mechanic/boot.yml (spec-unparsed)',
      },
    };

    for (const [kind, sin] of Object.entries(SUPPLIER_SINS)) {
      when(`[t16.${kind}] a role ships a ${kind} content defect`, () => {
        const dirRole = resolve(testDir, 'src/roles/mechanic');

        beforeEach(() => {
          for (const [pathRel, content] of Object.entries(sin.files))
            writeFileSync(resolve(dirRole, pathRel), content);
        });

        afterEach(() => {
          for (const pathRel of Object.keys(sin.files))
            rmSync(resolve(dirRole, pathRel), { force: true });
        });

        const refusal = useThen('it refuses the build', async () => {
          const error = await getError(
            program.parseAsync(['repo', 'introspect'], { from: 'user' }),
          );
          return {
            error,
            manifestLanded: existsSync(resolve(testDir, 'rhachet.repo.yml')),
          };
        });

        then(
          'the refusal is a ConstraintError that names the file and its kind',
          () => {
            expect(refusal.error).toBeInstanceOf(ConstraintError);
            expect(refusal.error.message).toContain(
              'role content defect would ship to every consumer',
            );
            expect(JSON.stringify(refusal.error)).toContain(sin.pathNamed);
          },
        );

        then('it refuses BEFORE it writes the manifest', () => {
          expect(refusal.manifestLanded).toBe(false);
        });
      });
    }

    when('[t17] a ref-only brief quotes the cache boundary literal', () => {
      const dirRole = resolve(testDir, 'src/roles/mechanic');

      beforeEach(() => {
        writeFileSync(
          resolve(dirRole, 'boot.yml'),
          "budget:\n  tokens: 5000\nbriefs:\n  say: ['briefs/core.md']\n  ref: ['briefs/quote.md']\n",
        );
        writeFileSync(resolve(dirRole, 'briefs/core.md'), '# core\n');
        writeFileSync(
          resolve(dirRole, 'briefs/quote.md'),
          `# quote\n${BOOT_CACHE_BOUNDARY_LINE}\n`,
        );
      });

      afterEach(() => {
        for (const pathRel of ['boot.yml', 'briefs/core.md', 'briefs/quote.md'])
          rmSync(resolve(dirRole, pathRel), { force: true });
      });

      then(
        'the build passes: only a said body can split the cache',
        async () => {
          await program.parseAsync(['repo', 'introspect'], { from: 'user' });
          expect(existsSync(resolve(testDir, 'rhachet.repo.yml'))).toBe(true);
        },
      );
    });

    when('[t14] skills dir with only .ts/.md files', () => {
      const tsPath = resolve(testDir, 'src/roles/mechanic/skills/helper.ts');
      const mdPath = resolve(testDir, 'src/roles/mechanic/skills/readme.md');

      beforeEach(() => {
        // reset package.json
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify(
            {
              name: 'rhachet-roles-test',
              version: '1.0.0',
              main: 'dist/index.js',
            },
            null,
            2,
          ),
        );

        // create .ts and .md files (no .sh files)
        writeFileSync(tsPath, 'export const x = 1;');
        writeFileSync(mdPath, '# Skills readme');
      });

      afterEach(() => {
        if (existsSync(tsPath)) rmSync(tsPath);
        if (existsSync(mdPath)) rmSync(mdPath);
      });

      then('command succeeds', async () => {
        await program.parseAsync(['repo', 'introspect'], { from: 'user' });

        const outputPath = resolve(testDir, 'rhachet.repo.yml');
        expect(existsSync(outputPath)).toBe(true);
      });
    });
  });
});

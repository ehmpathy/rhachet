import { execSync } from 'child_process';
import { Command } from 'commander';
import { genTempDir, given, then, when } from 'test-fns';

import { setSampleRepoCommitted } from '@src/.test/assets/setSampleRepoCommitted';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { getPreprocessedRoleArgv } from '@src/domain.operations/roles/deltas/getPreprocessedRoleArgv';

import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { invokeInit } from './invokeInit';

/**
 * .what = the MIGRATION report alone — the `rhx init` stdout with the role link/init
 *   preamble cut away
 * .why = 🔴 one `rhx init` run writes two different contracts' surfaces to one stream: the
 *   `roles link` / role-init preamble, then the brain-dir migration report. only the second
 *   is what a migration case claims to pin, and the first is already pinned by the
 *   `roles.link` suites that own it
 * .note = so this is a CUT, never a mask. the preamble embeds an absolute `node_modules`
 *   path under the reviewer's own HOME, a pinned `rhachet-roles-ehmpathy@<version>` plus
 *   every transitive version in the pnpm dir name, and the role corpus counts
 *   (`272 brief(s)`) — four spans that move per host and per dep bump, and not one of them
 *   belongs to the surface under test. to mask them all would be to keep a span this case
 *   does not own
 * .note = the cut anchors on the LAST `✨` summary line, so any NEW report line the
 *   migration grows is included rather than filtered out. a prefix allowlist would have
 *   dropped it in silence, which is `rule.forbid.failhide` at the mask grain
 * .note = the report of the hook sync, `🔭` through `🧢`, is cut too. jest can load no role package by a dynamic
 *   import, so what it says here is of jest alone. `blackbox/cli/init.hooks` pins it on the real program
 */
const asMigrationReportOnly = (output: string): string => {
  const [whole = '', afterHooks = ''] = output.split(
    /\n🔭 search for linked roles with hooks[\s\S]*?(?=\n💡 tip)/,
  );
  const lastSummaryAt = whole.lastIndexOf('\n✨ ');
  const afterSummaryBlock = whole.indexOf('\n', lastSummaryAt + 1);
  const migration =
    lastSummaryAt === -1 ? whole : whole.slice(afterSummaryBlock + 1);
  return `${migration}${afterHooks}`.trim();
};

/**
 * .what = an `rhx init` report with its three per-run spans neutralized, so the surface a
 *   human reads can be pinned whole
 * .why = 🔴 the report carries an absolute temp repo path (fresh every run) and a backup
 *   filename stamped with the clock. unmasked, a snapshot of it reddens on the next machine
 *   and on the very next run — causes unrelated to the render it claims to pin, and each
 *   such red teaches the maintainer to resnap rather than read
 * .note = what stays LIVE is every byte the cli owns: the `dropped:` / `moved:` lines, the
 *   `✗ … not written` lead, each `└─ hint =` cure, every path segment BELOW the repo root
 *   (so `/TMP_REPO/.claude` keeps its `.claude`), the `unrestorable` list, and the ROLE
 *   count. a reword, a lost hint, or a changed destination all still redden
 * .note = the repo root is replaced by its OWN value rather than by a pattern, and both of
 *   its names are replaced — the raw path and its realpath — since a temp dir on darwin
 *   resolves through `/private` and a pattern that guesses at the root will either miss a
 *   name or eat the contract-owned suffix after it
 *   (`rule.require.mask-both-names-of-a-temp-dir`)
 * .note = `/TMP_REPO` and `$STAMP` are the tokens `asSnapshotSafe` already uses for these
 *   concepts. ONE vocabulary per concept, so a reader never has to wonder whether two tokens
 *   name one value
 * .note = a `— N roles, M chars` census tail once needed a rule here too. that surface is
 *   gone — a brain dir reports as one `🧠 brain dir` treestruct — so the char count no
 *   longer renders, and the maskers that covered it retired with it
 */
const asMaskedInitReport = (input: {
  output: string;
  repoPath: string;
}): string => {
  const rootsOfRepo = [
    realpathSync(input.repoPath),
    input.repoPath,
    // longest first, so a prefix never masks ahead of its own realpath
  ].sort((a, b) => b.length - a.length);
  return (
    rootsOfRepo
      .reduce((text, root) => text.split(root).join('/TMP_REPO'), input.output)
      // a backup filename the migration stamps with the clock
      .replace(/\.\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.bak\./g, '.$STAMP.bak.')
      // a role's own init may back settings.json up more than once per `init`, each under a
      //   SECONDS-grain stamp: two backups in one second collide into one file, two across a
      //   second boundary stay two. once the stamp is masked those rows are identical, so all
      //   that is left to vary is their COUNT, and that count belongs to the wall clock. so
      //   consecutive identical stamped rows collapse to one (`rule.forbid.time-assumptions`)
      .split('\n')
      .filter(
        (line, index, lines) =>
          !(line.includes('$STAMP') && line === lines[index - 1]),
      )
      .join('\n')
  );
};

/**
 * .what = a file's content, or an empty string when it is absent
 * .why = a repo whose roles declare no hook has no settings.of.repo.json; an absent file holds
 *   no key, which is the claim a "does not contain" assert makes
 */
const asFileContentOrEmpty = (input: { path: string }): string =>
  existsSync(input.path) ? readFileSync(input.path, 'utf8') : '';

describe('invokeInit (integration)', () => {
  given('a CLI program with invokeInit registered', () => {
    const testDir = genTempDir({ slug: 'invokeInit' });
    const originalCwd = process.cwd();

    beforeAll(() => {
      // Initialize as a git repo for getGitRepoRoot to work
      try {
        execSync('git init', { cwd: testDir, stdio: 'pipe' });
      } catch {
        // already a git repo
      }

      // Symlink node_modules so rhachet-roles-* packages are discoverable
      const nodeModulesLink = join(testDir, 'node_modules');
      const nodeModulesTarget = resolve(__dirname, '../../..', 'node_modules');
      if (!existsSync(nodeModulesLink)) {
        symlinkSync(nodeModulesTarget, nodeModulesLink, 'dir');
      }
    });

    afterAll(() => {
      process.chdir(originalCwd);
    });

    const program = new Command('rhachet');
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const exitSpy = jest
      .spyOn(process, 'exit')
      .mockImplementation(() => undefined as never);

    beforeEach(() => {
      logSpy.mockClear();
      exitSpy.mockClear();
      process.chdir(testDir);

      // Clean up any extant rhachet.use.ts
      const configPath = resolve(testDir, 'rhachet.use.ts');
      if (existsSync(configPath)) {
        rmSync(configPath);
      }
    });

    // register the init command
    invokeInit({ program });

    when(
      'invoked with --config and package.json that has rhachet-roles-* packages',
      () => {
        beforeEach(() => {
          // create package.json with rhachet-roles packages
          writeFileSync(
            resolve(testDir, 'package.json'),
            JSON.stringify({
              name: 'test-project',
              dependencies: {
                'rhachet-roles-ehmpathy': '1.0.0',
              },
            }),
          );
        });

        then(
          'it should create rhachet.use.ts with discovered packages',
          async () => {
            await program.parseAsync(['init', '--config'], { from: 'user' });

            const configPath = resolve(testDir, 'rhachet.use.ts');
            expect(existsSync(configPath)).toBe(true);

            const content = readFileSync(configPath, 'utf8');
            expect(content).toContain('getRoleRegistryEhmpathy');
            expect(content).toContain('getInvokeHooksEhmpathy');
            expect(content).toContain("from 'rhachet-roles-ehmpathy'");

            // check log output
            expect(logSpy).toHaveBeenCalledWith(
              expect.stringContaining('rhachet-roles-ehmpathy'),
            );
            expect(logSpy).toHaveBeenCalledWith(
              expect.stringContaining('Done'),
            );
          },
        );
      },
    );

    when('invoked with --config and multiple rhachet-roles-* packages', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            dependencies: {
              'rhachet-roles-ehmpathy': '1.0.0',
            },
            devDependencies: {
              'rhachet-roles-other': '1.0.0',
            },
          }),
        );
      });

      then('it should include all packages in config', async () => {
        await program.parseAsync(['init', '--config'], { from: 'user' });

        const configPath = resolve(testDir, 'rhachet.use.ts');
        const content = readFileSync(configPath, 'utf8');

        expect(content).toContain('getRoleRegistryEhmpathy');
        expect(content).toContain('getRoleRegistryOther');
        expect(content).toContain(
          'getInvokeHooksEhmpathy(), getInvokeHooksOther()',
        );
      });
    });

    when('invoked with --config and no rhachet-roles-* packages', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            dependencies: {
              lodash: '4.0.0',
            },
          }),
        );
      });

      then('it should warn and not create config', async () => {
        await program.parseAsync(['init', '--config'], { from: 'user' });

        const configPath = resolve(testDir, 'rhachet.use.ts');
        expect(existsSync(configPath)).toBe(false);

        expect(logSpy).toHaveBeenCalledWith(
          expect.stringContaining('No rhachet-roles-* packages found'),
        );
      });
    });

    when('invoked with --config successfully', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            dependencies: { 'rhachet-roles-ehmpathy': '1.0.0' },
          }),
        );

        // clean up agent dirs
        const agentDir = resolve(testDir, '.agent');
        if (existsSync(agentDir)) rmSync(agentDir, { recursive: true });
      });

      then(
        'it should create .agent/repo=.this/role=any/briefs and skills directories',
        async () => {
          await program.parseAsync(['init', '--config'], { from: 'user' });

          const briefsDir = resolve(
            testDir,
            '.agent/repo=.this/role=any/briefs',
          );
          const skillsDir = resolve(
            testDir,
            '.agent/repo=.this/role=any/skills',
          );

          expect(existsSync(briefsDir)).toBe(true);
          expect(existsSync(skillsDir)).toBe(true);
        },
      );

      then(
        'it should create .agent/repo=.this/role=any/readme.md with correct content',
        async () => {
          await program.parseAsync(['init', '--config'], { from: 'user' });

          const readmePath = resolve(
            testDir,
            '.agent/repo=.this/role=any/readme.md',
          );

          expect(existsSync(readmePath)).toBe(true);
          expect(readFileSync(readmePath, 'utf8')).toBe(
            'this role applies to any agent that works within this repo\n',
          );
        },
      );

      then(
        'it should not overwrite prior agent directories or readme (findsert)',
        async () => {
          // pre-create with custom content
          const roleAnyDir = resolve(testDir, '.agent/repo=.this/role=any');
          const briefsDir = resolve(roleAnyDir, 'briefs');
          const readmePath = resolve(roleAnyDir, 'readme.md');

          mkdirSync(briefsDir, { recursive: true });
          writeFileSync(readmePath, 'custom content');

          await program.parseAsync(['init', '--config'], { from: 'user' });

          // should preserve custom content
          expect(readFileSync(readmePath, 'utf8')).toBe('custom content');
          expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining('○ [found]'),
          );
        },
      );
    });

    when('rhachet.use.ts already exists and --config is used', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            dependencies: {
              'rhachet-roles-ehmpathy': '1.0.0',
            },
          }),
        );
        writeFileSync(resolve(testDir, 'rhachet.use.ts'), '// prior config');
      });

      then(
        'it should report [found] and preserve prior content (findsert)',
        async () => {
          await program.parseAsync(['init', '--config'], { from: 'user' });

          // should preserve prior content
          const configPath = resolve(testDir, 'rhachet.use.ts');
          const content = readFileSync(configPath, 'utf8');
          expect(content).toBe('// prior config');

          // should report found
          expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining('○ [found]'),
          );
        },
      );
    });

    when(
      'rhachet.use.ts already exists and --config --mode upsert is used',
      () => {
        beforeEach(() => {
          writeFileSync(
            resolve(testDir, 'package.json'),
            JSON.stringify({
              name: 'test-project',
              dependencies: {
                'rhachet-roles-ehmpathy': '1.0.0',
              },
            }),
          );
          writeFileSync(resolve(testDir, 'rhachet.use.ts'), '// prior config');
        });

        then(
          'it should report [updated] and overwrite prior content',
          async () => {
            await program.parseAsync(['init', '--config', '--mode', 'upsert'], {
              from: 'user',
            });

            // should overwrite with new content
            const configPath = resolve(testDir, 'rhachet.use.ts');
            const content = readFileSync(configPath, 'utf8');
            expect(content).not.toBe('// prior config');
            expect(content).toContain('getRoleRegistryEhmpathy');

            // should report updated
            expect(logSpy).toHaveBeenCalledWith(
              expect.stringContaining('↻ [updated]'),
            );
          },
        );
      },
    );

    when(
      'rhachet.use.ts does not exist and --config --mode upsert is used',
      () => {
        beforeEach(() => {
          writeFileSync(
            resolve(testDir, 'package.json'),
            JSON.stringify({
              name: 'test-project',
              dependencies: {
                'rhachet-roles-ehmpathy': '1.0.0',
              },
            }),
          );
        });

        then('it should report [created] and create the file', async () => {
          await program.parseAsync(['init', '--config', '--mode', 'upsert'], {
            from: 'user',
          });

          // should create with new content
          const configPath = resolve(testDir, 'rhachet.use.ts');
          expect(existsSync(configPath)).toBe(true);
          const content = readFileSync(configPath, 'utf8');
          expect(content).toContain('getRoleRegistryEhmpathy');

          // should report created
          expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining('+ [created]'),
          );
        });
      },
    );

    when(
      '--config --mode findsert is explicitly used (default behavior)',
      () => {
        beforeEach(() => {
          writeFileSync(
            resolve(testDir, 'package.json'),
            JSON.stringify({
              name: 'test-project',
              dependencies: {
                'rhachet-roles-ehmpathy': '1.0.0',
              },
            }),
          );
          writeFileSync(resolve(testDir, 'rhachet.use.ts'), '// prior config');
        });

        then('it should preserve prior content like default', async () => {
          await program.parseAsync(['init', '--config', '--mode', 'findsert'], {
            from: 'user',
          });

          // should preserve prior content
          const configPath = resolve(testDir, 'rhachet.use.ts');
          const content = readFileSync(configPath, 'utf8');
          expect(content).toBe('// prior config');

          // should report found
          expect(logSpy).toHaveBeenCalledWith(
            expect.stringContaining('○ [found]'),
          );
        });
      },
    );

    when('invoked without flags, where no role is', () => {
      beforeEach(() => {
        rmSync(join(testDir, '.agent'), { recursive: true, force: true });
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            dependencies: {
              'rhachet-roles-ehmpathy': '1.0.0',
            },
          }),
        );
      });

      then('it should show usage instructions', async () => {
        await program.parseAsync(['init'], { from: 'user' });

        // should show usage header
        expect(logSpy).toHaveBeenCalledWith(
          expect.stringContaining('usage: rhachet init --roles'),
        );
      });
    });

    when('invoked with --prep but without --roles', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            scripts: {},
          }),
        );
      });

      then('it should throw ConstraintError', async () => {
        let thrownError: Error | null = null;
        try {
          await program.parseAsync(['init', '--prep'], { from: 'user' });
        } catch (error) {
          if (error instanceof Error) thrownError = error;
        }

        expect(thrownError).not.toBeNull();
        expect(thrownError?.message).toContain('--prep requires --roles');
      });
    });

    when('invoked with --prep --roles mechanic (no hooks)', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            scripts: {},
            dependencies: {
              'rhachet-roles-ehmpathy': '1.0.0',
            },
          }),
        );
      });

      then('it should upsert prepare:rhachet without --hooks', async () => {
        await program.parseAsync(['init', '--prep', '--roles', 'mechanic'], {
          from: 'user',
        });

        const pkg = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(pkg.scripts['prepare:rhachet']).toEqual(
          'rhachet init --roles mechanic',
        );
        expect(pkg.scripts['prepare:rhachet']).not.toContain('--hooks');
      });

      then(
        'it should findsert prepare with npm run prepare:rhachet',
        async () => {
          await program.parseAsync(['init', '--prep', '--roles', 'mechanic'], {
            from: 'user',
          });

          const pkg = JSON.parse(
            readFileSync(resolve(testDir, 'package.json'), 'utf8'),
          );
          expect(pkg.scripts.prepare).toEqual('npm run prepare:rhachet');
        },
      );
    });

    when('invoked with --prep --hooks --roles mechanic', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            scripts: {},
            dependencies: {
              'rhachet-roles-ehmpathy': '1.0.0',
            },
          }),
        );
      });

      then('it should upsert prepare:rhachet without --hooks', async () => {
        await program.parseAsync(
          ['init', '--prep', '--hooks', '--roles', 'mechanic'],
          { from: 'user' },
        );

        const pkg = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(pkg.scripts['prepare:rhachet']).toEqual(
          'rhachet init --roles mechanic',
        );
      });
    });

    when('invoked with --prep and prepare entry already extant', () => {
      beforeEach(() => {
        writeFileSync(
          resolve(testDir, 'package.json'),
          JSON.stringify({
            name: 'test-project',
            scripts: {
              prepare: 'husky install',
            },
            dependencies: {
              'rhachet-roles-ehmpathy': '1.0.0',
            },
          }),
        );
      });

      then('it should append to prepare entry', async () => {
        await program.parseAsync(['init', '--prep', '--roles', 'mechanic'], {
          from: 'user',
        });

        const pkg = JSON.parse(
          readFileSync(resolve(testDir, 'package.json'), 'utf8'),
        );
        expect(pkg.scripts.prepare).toEqual(
          'husky install && npm run prepare:rhachet',
        );
      });
    });
  });

  given('[case2] init against the brain dirs', () => {
    const REPO_ACTOR_BRAIN_DIR_REL =
      '.agent/.actors/actor.via.repo=ambient/brain/.claude';
    const originalCwd = process.cwd();
    const program = new Command('rhachet');
    invokeInit({ program });

    /**
     * .mock = the process-global output sinks, `console.log` / `console.error` /
     *         `process.exit` — and no part of the subject under test
     * .why = `invokeInit` is a cli contract: its stdout, stderr and exit code ARE the
     *        behavior each case below asserts. a cli writes those to process globals, so
     *        capture is the only way to read them from in-process. `rule.forbid.integration.mocks`
     *        forbids a mock that FAKES the integrated service; these fake no service — the
     *        real `invokeInit`, the real filesystem, and the real role packages all run.
     *        `process.exit` in particular must be intercepted or it tears down the jest worker.
     * .real = the same behavior is asserted out-of-process, with no spies at all, over the
     *         real built binary in `blackbox/cli/` — `init.acceptance.test.ts` and its peers
     *         read stdout, stderr and the status code from a real subprocess.
     */
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = jest
      .spyOn(process, 'exit')
      .mockImplementation(() => undefined as never);

    /**
     * .what = a fresh git repo that can link rhachet-roles-ehmpathy, cwd moved into it
     */
    const genRepoForInit = (input: { slug: string }): string => {
      const repoPath = genTempDir({ slug: input.slug, git: true });
      symlinkSync(
        join(__dirname, '../../..', 'node_modules'),
        join(repoPath, 'node_modules'),
        'dir',
      );
      writeFileSync(
        join(repoPath, 'package.json'),
        JSON.stringify({
          name: 'test-project',
          dependencies: { 'rhachet-roles-ehmpathy': '1.0.0' },
        }),
      );
      process.chdir(repoPath);
      return repoPath;
    };

    // pin HOME to a temp home with a grove: the `replaced` row for `settings.json` names the
    //   grove arrow only where `~/.claude/settings.json` is present, so the box must not decide it
    const homeBefore = process.env.HOME;
    beforeAll(() => {
      const home = genTempDir({ slug: 'init-brain-dirs-home' });
      mkdirSync(join(home, '.claude'), { recursive: true });
      writeFileSync(join(home, '.claude', 'settings.json'), '{}\n');
      process.env.HOME = home;
    });

    beforeEach(() => {
      logSpy.mockClear();
      errorSpy.mockClear();
      exitSpy.mockClear();
    });

    afterAll(() => {
      process.env.HOME = homeBefore;
      process.chdir(originalCwd);
      logSpy.mockRestore();
      errorSpy.mockRestore();
      exitSpy.mockRestore();
    });

    when(
      '[t0] <repo>/.claude is a real dir with a COMMITTED hand AGENTS.md',
      () => {
        then(
          'it migrates the dir: boot files drop, the rest move, and the link lands',
          async () => {
            const repoPath = genRepoForInit({ slug: 'init-migrate' });
            mkdirSync(join(repoPath, '.claude'));
            writeFileSync(join(repoPath, '.claude', 'AGENTS.md'), 'hand\n');
            writeFileSync(join(repoPath, '.claude', 'settings.json'), '{}\n');

            // the boot file is COMMITTED, so its drop is recoverable from git — the one
            // ground S11 rests on, and now the one state a drop proceeds from
            setSampleRepoCommitted({ repoPath });

            await program.parseAsync(['init', '--roles', 'mechanic'], {
              from: 'user',
            });

            expect(exitSpy).not.toHaveBeenCalled();
            expect(readlinkSync(join(repoPath, '.claude'))).toEqual(
              REPO_ACTOR_BRAIN_DIR_REL,
            );
            // the dir moved first (the layout runs before the role inits), so the role's own
            //   init meets the layout and writes its permissions into settings.of.repo.json by
            //   name (ehmpathy/rhachet-roles-ehmpathy#895; `inventory.of=requirements.case=8`)
            expect(
              asFileContentOrEmpty({
                path: join(
                  repoPath,
                  REPO_ACTOR_BRAIN_DIR_REL,
                  'settings.of.repo.json',
                ),
              }),
            ).toContain('"permissions"');
            expect(
              lstatSync(
                join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'settings.json'),
                { throwIfNoEntry: false },
              )?.isFile() ?? false,
            ).toBe(false);
            expect(
              readFileSync(join(repoPath, '.claude', 'AGENTS.md'), 'utf8'),
            ).toEqual('@boot.md\n');
            expect(
              readFileSync(join(repoPath, '.claude', 'boot.md'), 'utf8'),
            ).toContain('repo=ehmpathy/role=mechanic');
            const lines = logSpy.mock.calls.map((call) => String(call[0]));
            // two trees for the repo actor, each for its own step: the layout step names the
            //   migration the moment it lands — before the role inits, so an abort in them
            //   never hides it — and the boot sync after them names the corpus
            const headerIndexes = lines.flatMap((line, index) =>
              line === '🧠 brain://repo=ambient' ? [index] : [],
            );
            expect(headerIndexes).toHaveLength(2);
            expect(
              lines.findIndex((line) => line.includes('🔧 init')),
            ).toBeGreaterThan(headerIndexes[0]!);
            // stdout names the drop and the move, so the human can commit the rename —
            //   and each is a ROW of the brain dir tree, never a bare line wedged between
            //   two adjacent treestructs (`rule.require.treestruct-output`)
            expect(lines).toContain(
              '   │  └─ .claude/AGENTS.md — rhachet owns the boot context',
            );
            // the hand settings.json moved in and was then taken back by the grove arrow, so
            //   it reads once, as `replaced` — its content is gone
            expect(lines).toContain(
              '      └─ .claude/settings.json → settings.of.grove.json — a real file was here; its content is gone, rhachet owns this name (keep durable allows in a role or ~/.claude/settings.json)',
            );
            // the asserts above prove the two lines a human ACTS on are present; they
            // cannot catch a reordered block, a lost blank, or a reworded neighbour in
            // the migration report as a whole. this is a human-faced cli surface, so it
            // is pinned whole, BESIDE those asserts rather than in place of them — a
            // snapshot-only case passes on any content once resnapped
            // (`rule.forbid.failhide`). both trees are pinned: the layout step's, which
            // prints before the role inits, and the boot sync's after the last `✨`
            const layoutStepTree = lines
              .slice(headerIndexes[0], lines.indexOf('', headerIndexes[0]))
              .join('\n');
            expect({
              layoutStep: asMaskedInitReport({
                output: layoutStepTree,
                repoPath,
              }),
              bootSync: asMaskedInitReport({
                output: asMigrationReportOnly(lines.join('\n')),
                repoPath,
              }),
            }).toMatchSnapshot();
          },
        );
      },
    );

    when('[t0b] <repo>/.claude holds an UNTRACKED hand AGENTS.md', () => {
      then('it says so, goes on, and the hand file survives', async () => {
        const repoPath = genRepoForInit({ slug: 'init-migrate-untracked' });
        mkdirSync(join(repoPath, '.claude'));
        writeFileSync(join(repoPath, '.claude', 'AGENTS.md'), 'hand\n');

        // NO commit — git holds no copy, so the drop would be an unrecoverable loss
        await program.parseAsync(['init', '--roles', 'mechanic'], {
          from: 'user',
        });

        expect(exitSpy).not.toHaveBeenCalled();
        expect(
          readFileSync(join(repoPath, '.claude', 'AGENTS.md'), 'utf8'),
        ).toEqual('hand\n');
        const errors = errorSpy.mock.calls.map((call) => String(call[0]));
        expect(errors.join('\n')).toContain('git could not hand back');
        // the refusal frame is what a human reads to recover, so its whole render is
        // pinned beside the assert above (`rule.forbid.failhide`)
        expect(
          asMaskedInitReport({ output: errors.join('\n'), repoPath }),
        ).toMatchSnapshot();
      });
    });

    when(
      '[t1] <repo>/.claude and the default dir both hold settings.json',
      () => {
        then(
          'the repo-side copy overwrites the default dir, and the tree names it',
          async () => {
            const repoPath = genRepoForInit({ slug: 'init-overwrite' });
            mkdirSync(join(repoPath, '.claude'));
            writeFileSync(
              join(repoPath, '.claude', 'settings.json'),
              '{"repoSide":true}\n',
            );
            mkdirSync(join(repoPath, REPO_ACTOR_BRAIN_DIR_REL), {
              recursive: true,
            });
            writeFileSync(
              join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'settings.json'),
              '{"stale":true}\n',
            );

            await program.parseAsync(['init', '--roles', 'mechanic'], {
              from: 'user',
            });

            // rhachet owns the repo actor brain dir, so a shared name is overwritten rather
            //   than refused — `<repo>/.claude/settings.json` is the copy the role init
            //   just merged permissions into, so it is the live one and it wins. the
            //   layout findsert then replaces that real file with the grove arrow
            expect(exitSpy).not.toHaveBeenCalled();
            expect(lstatSync(join(repoPath, '.claude')).isSymbolicLink()).toBe(
              true,
            );
            const settingsRepo = asFileContentOrEmpty({
              path: join(
                repoPath,
                REPO_ACTOR_BRAIN_DIR_REL,
                'settings.of.repo.json',
              ),
            });
            expect(settingsRepo).not.toContain('repoSide');
            expect(settingsRepo).not.toContain('stale');
            expect(
              lstatSync(
                join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'settings.json'),
                { throwIfNoEntry: false },
              )?.isFile() ?? false,
            ).toBe(false);

            // the file moved in and was then taken back by the arrow, so its content is gone:
            //   it reads once, as `replaced`, never as a `moved` row that says it survived
            const lines = logSpy.mock.calls.map((call) => String(call[0]));
            expect(
              lines.some((line) =>
                line.includes(
                  '.claude/settings.json → settings.of.grove.json — a real file was here; its content is gone',
                ),
              ),
            ).toBe(true);
            expect(
              lines.some((line) =>
                line.includes(
                  `.claude/settings.json → ${REPO_ACTOR_BRAIN_DIR_REL}/settings.json`,
                ),
              ),
            ).toBe(false);
          },
        );
      },
    );

    when('[t2] <repo>/.claude is a file', () => {
      then('it goes on without a boot, and names the fix', async () => {
        const repoPath = genRepoForInit({ slug: 'init-claude-file' });
        writeFileSync(join(repoPath, '.claude'), 'not a dir\n');

        // --hooks alone syncs the brain dirs with no role init ahead of it
        await program.parseAsync(['init', '--hooks'], { from: 'user' });

        expect(exitSpy).not.toHaveBeenCalled();
        expect(readFileSync(join(repoPath, '.claude'), 'utf8')).toEqual(
          'not a dir\n',
        );
        const errors = errorSpy.mock.calls.map((call) => String(call[0]));
        expect(errors.some((line) => line.includes('└─ hint = move'))).toBe(
          true,
        );
        // the hint is the one span the assert above checks; the frame around it is what
        // a human reads, so it is pinned whole beside it (`rule.forbid.failhide`)
        expect(
          asMaskedInitReport({ output: errors.join('\n'), repoPath }),
        ).toMatchSnapshot();
      });
    });

    when('[t3] a role is subtracted with --roles -mechanic', () => {
      then('the default boot.md no longer carries it', async () => {
        const repoPath = genRepoForInit({ slug: 'init-subtract' });
        await program.parseAsync(['init', '--roles', 'mechanic'], {
          from: 'user',
        });
        const bootBefore = readFileSync(
          join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'boot.md'),
          'utf8',
        );
        expect(bootBefore).toContain('repo=ehmpathy/role=mechanic');

        // encode the `-role` sigil as the bin entry does, so commander keeps it
        await program.parseAsync(
          getPreprocessedRoleArgv({ args: ['init', '--roles', '-mechanic'] }),
          { from: 'user' },
        );

        expect(exitSpy).not.toHaveBeenCalled();
        const bootAfter = readFileSync(
          join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'boot.md'),
          'utf8',
        );
        expect(bootAfter).not.toContain('repo=ehmpathy/role=mechanic');
      });
    });

    when('[t4] the boots fail, since <repo>/.claude links elsewhere', () => {
      then(
        'the init goes on, and writes no boot and no hook into that place',
        async () => {
          // a symlink to ANOTHER place is still a dir, so the role inits ahead of it run clean, and the
          //   boots alone are refused, after them
          const repoPath = genRepoForInit({ slug: 'init-gate-hooks' });
          mkdirSync(join(repoPath, 'other'));
          symlinkSync('other', join(repoPath, '.claude'));

          await program.parseAsync(['init', '--roles', 'mechanic', '--hooks'], {
            from: 'user',
          });

          expect(exitSpy).not.toHaveBeenCalled();
          const errors = errorSpy.mock.calls.flatMap(([line]) => [
            String(line),
          ]);
          expect(errors.join('\n')).toContain(
            'brain://repo=ambient not synced',
          );
          expect(
            asMaskedInitReport({ output: errors.join('\n'), repoPath }),
          ).toMatchSnapshot();
          // `<repo>/.claude` still resolves to `other/`, which the sync never rendered into
          expect(existsSync(join(repoPath, '.claude', 'boot.md'))).toBe(false);
          const settings = JSON.parse(
            readFileSync(join(repoPath, '.claude', 'settings.json'), 'utf8'),
          ) as { hooks?: unknown };
          expect(settings.hooks).toBeUndefined();

          // whoever ran it may never read that, an install least of all: so the next stop is told too
          const { tree, runtime } = genMechTreePlaces({ gitroot: repoPath });
          const told = daoMechNotice.get
            .all({ place: { tree: tree.tree, runtime } })
            .flatMap(({ notice }) =>
              notice.kind === 'init-failed' ? [notice.text] : [],
            );
          expect(told).toHaveLength(1);
          expect(told[0]).toContain('the boot of brain://repo=ambient');
        },
      );
    });

    when('[t5] the brain-cli sits below the version floor', () => {
      then(
        'the init goes on, writes no boot for it, and has the next stop told [i020]',
        async () => {
          const repoPath = genRepoForInit({ slug: 'init-gate-floor' });
          const binDir = join(repoPath, '.stub-bin');
          mkdirSync(binDir, { recursive: true });
          writeFileSync(
            join(binDir, 'claude'),
            '#!/usr/bin/env bash\necho "2.1.276 (Claude Code)"\n',
            { mode: 0o755 },
          );
          const pathBefore = process.env.PATH;
          process.env.PATH = `${binDir}:/usr/bin:/bin`;
          try {
            await program.parseAsync(['init', '--roles', 'mechanic'], {
              from: 'user',
            });
          } finally {
            process.env.PATH = pathBefore;
          }
          expect(exitSpy).not.toHaveBeenCalled();
          const said = errorSpy.mock.calls
            .flatMap(([line]) => [String(line)])
            .join('\n');
          expect(said).toContain('below the floor');
          expect(said).toContain('2.1.276');
          expect(
            asMaskedInitReport({ output: said, repoPath }),
          ).toMatchSnapshot();
          expect(
            existsSync(join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'boot.md')),
          ).toBe(false);

          const { tree, runtime } = genMechTreePlaces({ gitroot: repoPath });
          const told = daoMechNotice.get
            .all({ place: { tree: tree.tree, runtime } })
            .flatMap(({ notice }) =>
              notice.kind === 'init-failed' ? [notice.text] : [],
            );
          expect(told).toHaveLength(1);
          expect(told[0]).toContain('below the floor');
        },
      );
    });
  });
});

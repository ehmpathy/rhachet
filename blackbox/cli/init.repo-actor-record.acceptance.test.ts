import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { asSummaryBlock } from '@/blackbox/.test/infra/asSummaryBlock';
import { getOneFixturePrepareRhachet } from '@/blackbox/.test/infra/getOneFixturePrepareRhachet';
import { getOneFixtureRecordRoles } from '@/blackbox/.test/infra/getOneFixtureRecordRoles';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import {
  getOneIsRoleLinked,
  getOneRepoActorBoot,
  setupRepoThisRoles,
  setupRoleFixtureRepo,
} from '@/blackbox/.test/infra/roleFixtureRepo';
import { setFixturePrepareRhachet } from '@/blackbox/.test/infra/setFixturePrepareRhachet';

const RECORD_PATH = '.agent/.actors/actor.via.repo=ambient/actor.json';

/**
 * .what = whether git ignores a path in the fixture repo
 * .why = the record is tracked (it is reviewed in a pr); every other actor file stays ignored
 */
const getOneIsGitIgnored = (input: { dir: string; path: string }): boolean =>
  spawnSync('git', ['check-ignore', '-q', input.path], { cwd: input.dir }).status === 0;

/**
 * .what = the `🎭 repo actor` block of a report, to the blank line that ends it
 * .why = an upgrade report also prints package versions and link counts, which move per
 *        release; the record's block is the deterministic part this suite owns
 */
const getOneRepoActorReportBlock = (input: { stdout: string }): string => {
  const start = input.stdout.indexOf('🎭 repo actor');
  if (start === -1)
    throw new MalfunctionError('report has no 🎭 repo actor block', {
      header: '🎭 repo actor',
      stdout: input.stdout,
      hint: 'the init report names its record changes under this header; read the stdout above for why init printed none',
    });
  const rest = input.stdout.slice(start);
  const end = rest.indexOf('\n\n');
  return end === -1 ? rest : rest.slice(0, end);
};

/**
 * .what = the report from the record block or the keyrack block (whichever comes first) to its end
 * .why = the link tree above it names the host's package path and version, which move per box
 *        and release; the blocks this suite owns follow it, and are deterministic
 */
const getOneReportAfterLinks = (input: { stdout: string; dir: string }): string => {
  const starts = ['🎭 repo actor', '🔑 keyrack init']
    .map((header) => input.stdout.indexOf(header))
    .filter((index) => index !== -1);
  if (starts.length === 0)
    throw new MalfunctionError('report has no record or keyrack block', {
      stdout: input.stdout,
      hint: 'the init report prints these after its links; read the stdout above for why it did not',
    });
  return input.stdout
    .slice(Math.min(...starts))
    .split(realpathSync(input.dir))
    .join('$TESTDIR')
    .split(input.dir)
    .join('$TESTDIR');
};

/**
 * .what = the repo actor record is the tracked definition of the ambient roles
 * .why = `inventory.of=requirements.case=10`: among `.this` roles only `any` boots by default;
 *        every package role the record names boots; `rhx init` is the record's one writer
 * .note = the experiences this proves are the vision's cases 3 and 5
 *   (`.behavior/v2026_10_18.fix-native-roles-not-ambient/1.vision.experience.case=3…`, `case=5…`)
 */
describe('rhx init — the repo actor record (acceptance)', () => {
  given('[case1] a fresh repo with two .this roles, any and a lens', () => {
    const dir = genTempDir({ slug: 'record-mint' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
    });

    when('[t0] `rhx init --roles mechanic`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir }),
      );

      then('the record names any and mechanic, never the lens', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('the repo actor boots any and mechanic, never the lens', () => {
        const boot = getOneRepoActorBoot({ dir });
        // the brief's own path — the intro names `repo=.this/role=any/` too, so a bare dir
        //   prefix would pass on a boot that holds no `any` brief at all
        expect(boot).toContain('repo=.this/role=any/briefs/brief.any.md');
        expect(boot).toContain('role=mechanic/');
        expect(boot).not.toContain('role=persona.carol/');
      });

      then('the record is tracked; the rest of the actor dir stays ignored', () => {
        expect(getOneIsGitIgnored({ dir, path: RECORD_PATH })).toEqual(false);
        expect(
          getOneIsGitIgnored({
            dir,
            path: '.agent/.actors/actor.via.repo=ambient/roles/enrollment.jsonl',
          }),
        ).toEqual(true);
      });

      then('the init report names the minted record', () => {
        expect(run.stdout).toContain('🎭 repo actor');
        expect(run.stdout).toContain('├─ recorded — 2 roles');
        expect(run.stdout).toContain(`└─ commit ${RECORD_PATH}`);
      });

      then('the mint report a human reads is locked', () => {
        expect(getOneReportAfterLinks({ stdout: run.stdout, dir })).toMatchSnapshot();
      });
    });

    when('[t1] a bare `rhx init` replays it', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: dir }),
      );

      then('the record is found unchanged, and the report stays quiet about it', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
        expect(run.stdout).not.toContain('🎭 repo actor');
      });
    });

    when('[t2] `rhx actor list --output json`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['actor', 'list', '--output', 'json'],
          cwd: dir,
        }),
      );

      then('the repo actor lists the recorded roles, never the lens', () => {
        expect(run.status).toEqual(0);
        const parsed = JSON.parse(run.stdout) as {
          actors: { exid: string; roles: string[] }[];
        };
        const repoActor = parsed.actors.find(
          (actor) => actor.exid === 'repo=ambient',
        );
        expect(repoActor?.roles).toEqual(['any', 'mechanic']);
      });

      then('the lens is named as one, so a maintainer sees why it never boots (F25)', () => {
        const parsed = JSON.parse(run.stdout) as { lenses: string[] };
        expect(parsed.lenses).toEqual(['persona.carol']);
      });

      then('the json a machine reads, with its lenses populated, is locked', () => {
        expect(asSnapshotSafe(run.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] `rhx actor list`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['actor', 'list'], cwd: dir }),
      );

      then('the lens sits under the repo actor, beside the enroll that boots it', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain('lenses, not ambient — enroll by name');
        expect(run.stdout).toContain('rhx enroll claude --roles +persona.carol');
      });

      then('the tree a human reads is locked', () => {
        expect(asSnapshotSafe(run.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a .this role made ambient, then dropped, via init (vision case 5)', () => {
    const dir = genTempDir({ slug: 'record-this-delta' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
    });

    when('[t0] `rhx init +persona.carol`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '+persona.carol'],
          cwd: dir,
        }),
      );

      then('the record names the lens, and every session boots it', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual([
          'any',
          'mechanic',
          'persona.carol',
        ]);
        expect(getOneRepoActorBoot({ dir })).toContain('role=persona.carol/');
      });

      then('the summary a human reads is locked', () => {
        expect(asSummaryBlock({ stdout: run.stdout, dir })).toMatchSnapshot();
      });
    });

    when('[t1] `rhx init -persona.carol`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '-persona.carol'],
          cwd: dir,
        }),
      );

      then('the record drops the lens, and the boot no longer holds it', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
        expect(getOneRepoActorBoot({ dir })).not.toContain('role=persona.carol/');
      });

      then('the removal summary a human reads is locked', () => {
        // a `.this` removal never unlinks, so it carries no subtractions subtree; the record
        //   block names what it removed
        expect(asSummaryBlock({ stdout: run.stdout, dir })).toMatchSnapshot();
      });

      then('the lens dir stays, so it is still enrollable by name', () => {
        expect(existsSync(join(dir, '.agent/repo=.this/role=persona.carol'))).toEqual(
          true,
        );
      });

      then('mechanic stays linked', () => {
        expect(getOneIsRoleLinked({ dir, role: 'mechanic' })).toEqual(true);
      });
    });
  });

  given('[case3] a repo from a prior release upgrades (vision case 3)', () => {
    const dir = genTempDir({ slug: 'record-uncurated' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol', 'persona.dave'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      // an uncurated record: an enroll of a prior release wrote every linked role, lenses too,
      //   with no rolesCurated flag
      writeFileSync(
        join(dir, RECORD_PATH),
        JSON.stringify({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'mechanic', 'persona.carol', 'persona.dave'],
          rolesDelta: null,
        }),
      );
      // and the role-list replay, with its role list
      setFixturePrepareRhachet({
        dir,
        command: 'rhachet init --hooks --roles mechanic',
      });
    });

    when('[t0] a bare `rhx init`, as the next install runs it', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: dir }),
      );

      then('the record is re-seeded: any and mechanic, no lens', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('every session sheds the lenses', () => {
        const boot = getOneRepoActorBoot({ dir });
        expect(boot).not.toContain('role=persona.carol/');
        expect(boot).not.toContain('role=persona.dave/');
        expect(boot).toContain('role=mechanic/');
      });

      then('the report names each lens beside the command that restores it', () => {
        expect(run.stdout).toContain('upgraded — 2 roles');
        expect(run.stdout).toContain('these .this roles are no longer ambient');
        expect(run.stdout).toContain('rhx init +persona.carol');
        expect(run.stdout).toContain('rhx init +persona.dave');
      });

      then('the replay becomes a bare init (S7)', () => {
        expect(getOneFixturePrepareRhachet({ dir })).toEqual('rhachet init');
      });

      then('one blank line parts each block of the report, never two', () => {
        expect(run.stdout).toContain(`commit ${RECORD_PATH}\n\n📦 persist prepare entries`);
        expect(run.stdout).not.toContain('\n\n\n');
      });

      then('the upgrade report a human reads is locked', () => {
        // mask both names of the temp dir, the realpath first: the child reports the resolved form
        expect(
          run.stdout.split(realpathSync(dir)).join('$TESTDIR').split(dir).join('$TESTDIR'),
        ).toMatchSnapshot();
      });
    });

    when('[t1] a second bare `rhx init`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: dir }),
      );

      then('the re-seed is once: the record is found, and no lens is named again', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
        expect(run.stdout).not.toContain('no longer ambient');
      });
    });
  });

  given('[case6] a repo from a prior release takes `rhx upgrade` (F13, Q1)', () => {
    const dir = genTempDir({ slug: 'record-uncurated-upgrade' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      // an uncurated record: an enroll of a prior release wrote every linked role, the lens too,
      //   with no rolesCurated flag
      writeFileSync(
        join(dir, RECORD_PATH),
        JSON.stringify({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'mechanic', 'persona.carol'],
          rolesDelta: null,
        }),
      );
      // the role packages as local refs, so the upgrade installs naught and runs offline:
      //   what is under test is the converge after the install, never the install itself
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify(
          {
            name: 'fixture-repo',
            version: '0.0.0',
            organization: 'ehmpathy',
            dependencies: {
              'rhachet-roles-ehmpathy': 'link:./node_modules/rhachet-roles-ehmpathy',
              'rhachet-roles-bhuild': 'link:./node_modules/rhachet-roles-bhuild',
              'rhachet-roles-bhrain': 'link:./node_modules/rhachet-roles-bhrain',
            },
          },
          null,
          2,
        ),
      );
    });

    when('[t0] `rhx upgrade --roles ehmpathy/mechanic`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['upgrade', '--roles', 'ehmpathy/mechanic'],
          cwd: dir,
        }),
      );

      then('the record is re-seeded: any and mechanic, no lens', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('the session sheds the lens', () => {
        expect(getOneRepoActorBoot({ dir })).not.toContain('role=persona.carol/');
      });

      then('the report names the lens beside the command that restores it', () => {
        expect(run.stdout).toContain('these .this roles are no longer ambient');
        expect(run.stdout).toContain('rhx init +persona.carol');
      });

      then('the upgrade report a human reads is locked', () => {
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case4] a recorded .this role whose dir was deleted (F6)', () => {
    const dir = genTempDir({ slug: 'record-dir-gone' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      invokeRhachetCliBinary({ args: ['init', '--roles', '+persona.carol'], cwd: dir });
      rmSync(join(dir, '.agent/repo=.this/role=persona.carol'), {
        recursive: true,
        force: true,
      });
    });

    when('[t0] a bare `rhx init`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: dir }),
      );

      then('the record drops the slug, and the report names it', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
        expect(run.stdout).toContain(
          'these roles were dropped — no .this dir or installed package holds them',
        );
        expect(run.stdout).toContain('└─ persona.carol');
      });

      then('the drop report a human reads is locked', () => {
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case5] a bare `rhx init` run from a subdir of the repo', () => {
    const dir = genTempDir({ slug: 'record-from-subdir' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      invokeRhachetCliBinary({ args: ['init', '--roles', '+persona.carol'], cwd: dir });
      mkdirSync(join(dir, 'src'), { recursive: true });
    });

    when('[t0] `rhx init` with cwd = <repo>/src', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: join(dir, 'src') }),
      );

      then('the record keeps every role; the converge reads the facts at the gitroot', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual([
          'any',
          'mechanic',
          'persona.carol',
        ]);
        expect(run.stdout).not.toContain('these roles were dropped');
      });

      then('the repo actor boots every recorded .this role; the boot reads the gitroot too', () => {
        const boot = getOneRepoActorBoot({ dir });
        expect(boot).toContain('repo=.this/role=any/briefs/brief.any.md');
        expect(boot).toContain('role=persona.carol/');
      });
    });

    when('[t1] `rhx init -persona.carol` with cwd = <repo>/src', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          binary: 'rhx',
          args: ['init', '-persona.carol'],
          cwd: join(dir, 'src'),
        }),
      );

      then('the lens is known as a .this role, and the record drops it', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });
    });
  });

  given('[case7] a role-list replay whose role list hand-names a lens (F12)', () => {
    const dir = genTempDir({ slug: 'record-uncurated-hand-named' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      // an uncurated record that never held the lens: only the old replay's list names it
      writeFileSync(
        join(dir, RECORD_PATH),
        JSON.stringify({
          schemaVersion: 1,
          brain: 'claude',
          roles: ['any', 'mechanic'],
          rolesDelta: null,
        }),
      );
    });

    when('[t0] the old replay runs, as the first install after the upgrade does', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['init', '--hooks', '--roles', 'mechanic', 'persona.carol'],
          cwd: dir,
        }),
      );

      then('the lens drops: the record holds any and mechanic', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('no session boots the lens', () => {
        expect(getOneRepoActorBoot({ dir })).not.toContain('role=persona.carol/');
      });

      then('the report names the lens beside the command that restores it', () => {
        expect(run.stdout).toContain('these .this roles are no longer ambient');
        expect(run.stdout).toContain('rhx init +persona.carol');
      });

      then('the report a human reads is locked', () => {
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case8] a teammate clones a repo whose record is tracked (vision case 26)', () => {
    // a fresh clone checks out the record and the `.this` dirs; every link and rendered boot is
    //   absent until `prepare:rhachet` runs its bare `rhachet init`
    const dir = genTempDir({ slug: 'record-fresh-clone' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      invokeRhachetCliBinary({ args: ['init', '--roles', '+persona.carol'], cwd: dir });
      readdirSync(join(dir, '.agent'))
        .filter((name) => name.startsWith('repo=') && !['repo=.this', 'repo=.mods'].includes(name))
        .forEach((name) => rmSync(join(dir, '.agent', name), { recursive: true, force: true }));
      rmSync(join(dir, '.agent/.actors/actor.via.repo=ambient/brain/.claude/boot.md'), {
        force: true,
      });
    });

    when('[t0] the bare `rhachet init` that `prepare:rhachet` runs', () => {
      const run = useThen('exits 0', () => invokeRhachetCliBinary({ args: ['init'], cwd: dir }));

      then('the record is unchanged', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic', 'persona.carol']);
      });

      then('the package role is linked again', () => {
        expect(getOneIsRoleLinked({ dir, role: 'mechanic' })).toEqual(true);
      });

      then('the repo actor boots the same set the author recorded', () => {
        const boot = getOneRepoActorBoot({ dir });
        expect(boot).toContain('repo=.this/role=any/briefs/brief.any.md');
        expect(boot).toContain('role=mechanic/');
        expect(boot).toContain('role=persona.carol/');
      });

      then('the fresh-clone report a human reads is locked', () => {
        expect(getOneReportAfterLinks({ stdout: run.stdout, dir })).toMatchSnapshot();
      });
    });
  });

  given('[case9] a record left with merge conflict markers', () => {
    const dir = genTempDir({ slug: 'record-conflict' });
    const recordConflicted = [
      '{',
      '  "schemaVersion": 1,',
      '  "brain": "claude",',
      '  "roles": [',
      '    "any",',
      '<<<<<<< HEAD',
      '    "mechanic",',
      '=======',
      '    "persona.carol",',
      '>>>>>>> lens',
      '  ],',
      '  "rolesDelta": null,',
      '  "rolesCurated": true',
      '}',
      '',
    ].join('\n');
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      writeFileSync(join(dir, RECORD_PATH), recordConflicted);
    });

    when('[t0] the bare `rhachet init` that `prepare:rhachet` runs', () => {
      const run = useThen('it is refused', () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: dir, logOnError: false }),
      );

      then('it exits 2, a constraint the human must fix', () => {
        expect(run.status).toEqual(2);
      });

      then('it names the record, the conflict, and that a delete drops the lenses', () => {
        expect(run.stderr).toContain('the repo actor record is corrupt');
        expect(run.stderr).toContain('merge conflict');
        expect(run.stderr).toContain('a delete drops the lenses');
      });

      then('the record is left as the human left it', () => {
        expect(readFileSync(join(dir, RECORD_PATH), 'utf8')).toEqual(recordConflicted);
      });

      then('the refusal a human reads is locked', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case9.1] a record written by a newer rhachet', () => {
    const dir = genTempDir({ slug: 'record-newer-schema' });
    const recordNewer = JSON.stringify(
      { schemaVersion: 99, brain: 'claude', roles: ['any'], rolesDelta: null, rolesCurated: true },
      null,
      2,
    );
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      writeFileSync(join(dir, RECORD_PATH), recordNewer);
    });

    when('[t0] a bare `rhx init`', () => {
      const run = useThen('it is refused', () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: dir, logOnError: false }),
      );

      then('it exits 1 — this rhachet is behind, the record is not at fault', () => {
        expect(run.status).toEqual(1);
      });

      then('it names the newer schema and the upgrade that reads it', () => {
        expect(run.stderr).toContain('a newer schema than this rhachet understands');
        expect(run.stderr).toContain('rhx upgrade');
      });

      then('the record is left untouched', () => {
        expect(readFileSync(join(dir, RECORD_PATH), 'utf8')).toEqual(recordNewer);
      });

      then('the refusal a human reads is locked', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case9.2] a record whose shape is corrupt, one verdict per fault', () => {
    const recordBase = {
      schemaVersion: 1,
      brain: 'claude',
      roles: ['any'],
      rolesDelta: null,
      rolesCurated: true,
    };
    const CORRUPT_CASES = [
      { slug: 'not-an-object', record: ['any'], verdict: 'not an object' },
      {
        slug: 'schema-not-a-number',
        record: { ...recordBase, schemaVersion: 'one' },
        verdict: 'schemaVersion is not a number',
      },
      {
        slug: 'roles-absent',
        record: { ...recordBase, roles: undefined },
        verdict: 'brain or roles is absent',
      },
      {
        slug: 'roles-not-slugs',
        record: { ...recordBase, roles: ['any', 7] },
        verdict: 'roles holds a value that is not a slug',
      },
      {
        slug: 'delta-not-a-list',
        record: { ...recordBase, rolesDelta: 'mechanic' },
        verdict: 'rolesDelta is not a list of role tokens',
      },
      {
        slug: 'curated-not-a-boolean',
        record: { ...recordBase, rolesCurated: 'yes' },
        verdict: 'rolesCurated is not a boolean',
      },
    ];

    CORRUPT_CASES.forEach((thisCase) => {
      when(`[t-${thisCase.slug}] a bare \`rhx init\``, () => {
        const dir = genTempDir({ slug: `record-corrupt-${thisCase.slug}` });
        beforeAll(() => {
          setupRoleFixtureRepo({ dir });
          setupRepoThisRoles({ dir, slugs: ['any'] });
          invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
          writeFileSync(join(dir, RECORD_PATH), JSON.stringify(thisCase.record, null, 2));
        });
        const run = useThen('it is refused', () =>
          invokeRhachetCliBinary({ args: ['init'], cwd: dir, logOnError: false }),
        );

        then('it exits 2, a constraint the human must fix', () => {
          expect(run.status).toEqual(2);
        });

        then('it names the record as corrupt, and the fault', () => {
          expect(run.stderr).toContain('the repo actor record is corrupt');
          expect(run.stderr).toContain(thisCase.verdict);
        });

        then('the refusal a human reads is locked', () => {
          expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
        });
      });
    });
  });

  given('[case10] a record edited by hand', () => {
    const dir = genTempDir({ slug: 'record-hand-edit' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      writeFileSync(
        join(dir, RECORD_PATH),
        JSON.stringify(
          {
            schemaVersion: 1,
            brain: 'claude',
            roles: ['any', 'mechanic', 'persona.carol', 'persona.nobody'],
            rolesDelta: null,
            rolesCurated: true,
          },
          null,
          2,
        ),
      );
    });

    when('[t0] a bare `rhx init`', () => {
      const run = useThen('exits 0', () => invokeRhachetCliBinary({ args: ['init'], cwd: dir }));

      then('a hand-added slug that resolves stays, and boots', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic', 'persona.carol']);
        expect(getOneRepoActorBoot({ dir })).toContain('role=persona.carol/');
      });

      then('a hand-added slug that resolves to naught is dropped, and named', () => {
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toContain('persona.nobody');
      });

      then('the drop report a human reads is locked', () => {
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case11] a `+.this/<slug>` that names no .this dir', () => {
    const dir = genTempDir({ slug: 'record-this-typo' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
    });

    when('[t0] `rhx init +.this/persona.nonesuch`', () => {
      const run = useThen('it is refused', () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', '+.this/persona.nonesuch'],
          cwd: dir,
          logOnError: false,
        }),
      );

      then('it exits 2, a constraint the human must fix', () => {
        expect(run.status).toEqual(2);
      });

      then('it names the slug and where a .this role lives', () => {
        expect(run.stderr).toContain('role "persona.nonesuch" not found');
        expect(run.stderr).toContain('.agent/repo=.this/role=<slug>');
      });

      then('it offers no near match: a shared prefix is no typo', () => {
        expect(run.stderr).not.toContain('did you mean');
      });

      then('the record is left as it was', () => {
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('the refusal a human reads is locked', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case12] an unqualified `+x` one letter off a .this lens (F25)', () => {
    const dir = genTempDir({ slug: 'record-lens-typo' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
    });

    when('[t0] `rhx init +persona.carl`', () => {
      const run = useThen('it is refused', () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', '+persona.carl'],
          cwd: dir,
          logOnError: false,
        }),
      );

      then('it exits 2, a constraint the human must fix', () => {
        expect(run.status).toEqual(2);
      });

      then('it offers the lens it most likely meant', () => {
        expect(run.stderr).toContain(
          'role "persona.carl" not found, did you mean "persona.carol"?',
        );
        expect(run.stderr).toContain('rhx init +persona.carol');
      });

      then('the record is left as it was', () => {
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('the refusal a human reads is locked', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case13] a `+x` already ambient and a `-y` never ambient (F25)', () => {
    const dir = genTempDir({ slug: 'record-noop-deltas' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any', 'persona.carol'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
    });

    when('[t0] `rhx init +mechanic -persona.carol`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', '+mechanic', '-persona.carol'],
          cwd: dir,
        }),
      );

      then('the record is left as it was', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('each delta that changed naught is named, with no file to commit', () => {
        const block = getOneRepoActorReportBlock({ stdout: run.stdout });
        expect(block).toContain('already ambient, so naught changed');
        expect(block).toContain('not ambient, so naught changed');
        expect(block).not.toContain('commit ');
      });

      then('the report a human reads is locked', () => {
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toMatchSnapshot();
      });
    });

    when('[t1] `rhx init +persona.carol`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', '+persona.carol'],
          cwd: dir,
        }),
      );

      then('the report names the role it added and the file to commit', () => {
        expect(run.status).toEqual(0);
        const block = getOneRepoActorReportBlock({ stdout: run.stdout });
        expect(block).toContain('├─ added');
        expect(block).toContain('persona.carol');
        expect(block).toContain(`└─ commit ${RECORD_PATH}`);
      });

      then('the report a human reads is locked', () => {
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case14] a root .gitignore that ignores all of .agent, a rule init does not rewrite (F25)', () => {
    const dir = genTempDir({ slug: 'record-ignored' });
    beforeAll(() => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any'] });
      appendFileSync(join(dir, '.gitignore'), '\n.agent/\n');
    });

    when('[t0] `rhx init --roles mechanic`', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir }),
      );

      then('git ignores the record, as the root rule says', () => {
        expect(run.status).toEqual(0);
        expect(getOneIsGitIgnored({ dir, path: RECORD_PATH })).toEqual(true);
      });

      then('the report names the rule that ignores it, in place of the commit line', () => {
        const block = getOneRepoActorReportBlock({ stdout: run.stdout });
        expect(block).toContain('git ignores this record, so a fresh clone never gets it');
        expect(block).toMatch(/rule = \.gitignore:\d+:\.agent\//);
        expect(block).not.toContain('└─ commit ');
      });

      then('the report a human reads is locked', () => {
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toMatchSnapshot();
      });
    });

    when('[t1] a bare `rhx init` replays it', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: dir }),
      );

      then('the report names the ignore again, since the clone gap stands', () => {
        expect(run.status).toEqual(0);
        expect(getOneRepoActorReportBlock({ stdout: run.stdout })).toContain(
          'git ignores this record',
        );
      });
    });
  });

  given('[case15] a recorded package role whose symlink was deleted by hand (F36)', () => {
    // the record is the truth of which roles are ambient; a hand unlink is not a removal, so
    //   the next init converges the links back to the record. a removal is `rhx init -<role>`
    const dir = genTempDir({ slug: 'record-hand-unlink' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      setupRepoThisRoles({ dir, slugs: ['any'] });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      readdirSync(join(dir, '.agent'))
        .filter((name) => name.startsWith('repo=') && !['repo=.this', 'repo=.mods'].includes(name))
        .forEach((name) =>
          rmSync(join(dir, '.agent', name, 'role=mechanic'), { recursive: true, force: true }),
        );
      return { isLinkedBefore: getOneIsRoleLinked({ dir, role: 'mechanic' }) };
    });

    when('[t0] a bare `rhx init`', () => {
      const run = useThen('exits 0', () => invokeRhachetCliBinary({ args: ['init'], cwd: dir }));

      then('the scene is real: the record names the role while its link is gone', () => {
        expect(scene.isLinkedBefore).toEqual(false);
      });

      then('the record still names the role', () => {
        expect(run.status).toEqual(0);
        expect(getOneFixtureRecordRoles({ dir })).toEqual(['any', 'mechanic']);
      });

      then('the role is linked again, and boots', () => {
        expect(getOneIsRoleLinked({ dir, role: 'mechanic' })).toEqual(true);
        expect(getOneRepoActorBoot({ dir })).toContain('role=mechanic/');
      });
    });
  });
});

import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { execSync, spawnSync } from 'node:child_process';

import { getAllActorHashDirNames } from '@/blackbox/.test/infra/brainDirBootJourney';
import {
  getAllHookDispatchManifestRows,
  HOOK_DISPATCH_AUTHOR,
} from '@/blackbox/.test/infra/getAllHookDispatchManifestRows';
import { seedRoleAuthoredHookRulesDispatched } from '@/blackbox/.test/infra/seedRoleAuthoredHookRulesDispatched';
import {
  asCloneSayHeadSnapshotSafe,
  expectCloneSaySuccessTree,
  setupEnrollFixture,
  readStubEnvDumped,
  setupRichStubBrainPath,
} from '@/blackbox/.test/infra/enrollCloneHarness';
import {
  asSnapshotSafe,
  asSnapshotSafeOfHostLogin,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { setupRoleFixtureRepo } from '@/blackbox/.test/infra/roleFixtureRepo';
import { seedRoleAuthoredHooks } from '@/blackbox/.test/infra/seedRoleAuthoredHooks';
import { setupStubBrainPath } from '@/blackbox/.test/infra/setupStubBrainPath';
import { spawnRhachetCliBackground } from '@/blackbox/.test/infra/spawnRhachetCliBackground';
import { waitForFile } from '@/blackbox/.test/infra/waitForFile';

import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';

/**
 * .what = replaces any test-fns temp dir path with a stable `$TESTDIR` token
 * .why = some errors embed the resolved gitroot (a per-run temp path) as metadata.
 *        the subprocess `process.cwd()` canonicalizes symlinks, so it can diverge
 *        from the `dir` we passed. a regex over the whole temp-path shape masks it
 *        deterministically regardless of that divergence.
 */
const maskTempPaths = (input: string): string =>
  input.replace(/\/(?:private\/)?tmp\/test-fns\/[^\s"]+/g, '$TESTDIR');

/**
 * .what = swaps both names of one temp dir for `$TESTDIR`, and keeps the path below it
 * .why = an argv row that names two temp files must still show which file is which, so the
 *        whole-path mask above would erase the very part the row is for. `genTempDir` answers
 *        to the path it returned and to that path's realpath; the swap names both exactly
 */
const maskTempDirBothNames = (input: { text: string; dir: string }): string =>
  input.text
    .split(realpathSync(input.dir))
    .join('$TESTDIR')
    .split(input.dir)
    .join('$TESTDIR');

/**
 * .what = masks the version-floor refusal's TWO stub `claude` paths to DISTINCT tokens
 * .why = 🔴 a general path mask collapses both to one token, and that destroys the very
 *        distinction the refusal exists to draw: the hint then reads "a newer 2.1.280 sits at X
 *        but X wins your PATH", which is self-contradictory and hides that they are different
 *        dirs. a mask must not eat the difference a reader checks — so the richer branch (the
 *        one with a shadowed newer install) gets two tokens that say which is which
 *
 * .note = keyed on each dir's OWN name rather than on a root, so it holds whether the cli
 *   renders the path absolute or relative to cwd — and it ends at `/claude`, so the comma that
 *   follows the path survives (the general mask eats that too)
 *
 * 🚨 .note = the leading class is `[^\s"]*`, never `\S*`. a `"` is non-whitespace, so a greedy
 *   `\S*` reaches BACK over the opening quote of a json value and renders
 *   `"resolvedPath": $TOKEN/claude",` — a value with one quote, which is the exact over-consume
 *   this file's own masker documents for its `"` terminator. measured here, so it is clamped here
 *
 * 🚨 .note = `-shadowed` FIRST, always. `.stub-bin` is a PREFIX of `.stub-bin-shadowed`, so the
 *   shorter pattern would match inside the longer path and leave a `-shadowed/claude` tail
 *   behind — the `rule.require.mask-both-names-of-a-temp-dir` order trap, one grain down
 */
const maskStubBrainPaths = (input: string): string =>
  input
    .replace(/[^\s"]*\.stub-bin-shadowed\/claude/g, '$STUBDIR_NEWER/claude')
    .replace(/[^\s"]*\.stub-bin\/claude/g, '$STUBDIR_WINNER/claude');

/**
 * .what = writes a stub `claude` that RECORDS the argv of each spawn, and returns a PATH
 *   that finds it first plus the path of the record
 * .why = the system-prompt file is a contract between rhachet and the brain cli, and a
 *   unit test of the argv builder cannot see past it: a later layer (the passthrough, the
 *   pty spawn) could drop or reorder the pair and every unit test would stay green. a stub
 *   at the far end of the real spawn reads exactly what the cli would receive
 *
 * .note = the stub accepts any flag, so a clamp on it proves the argv rhachet sends, never
 *   that claude accepts it. the real-brain journey holds that half
 *   (`brain-dir-boot.journey` — "the cli accepts the boot as its system-prompt file")
 * .note = the record is NUL-separated (`printf '%s\0'`), so an empty argv element survives
 *   as its own entry — a newline or space join would erase it
 * .note = `--version` answers the floor and records naught, so the record holds the spawn
 *   argv alone, never the floor probe
 * .note = the record lands by rename, never by `>` in place: `>` creates the file empty before
 *   printf fills it, and the reader polls for existence only, so under load it read `[]`
 */
const setupArgvRecorderBrainPath = (input: {
  dir: string;
}): { path: string; recordPath: string } => {
  const binDir = join(input.dir, '.stub-bin-recorder');
  mkdirSync(binDir, { recursive: true });
  const recordPath = join(input.dir, '.stub-brain-argv');
  const stubPath = join(binDir, 'claude');
  writeFileSync(
    stubPath,
    [
      '#!/usr/bin/env bash',
      'if [ "$1" = "--version" ]; then echo "2.1.280 (Claude Code)"; exit 0; fi',
      `printf '%s\\0' "$@" > "${recordPath}.tmp.$$"`,
      `mv "${recordPath}.tmp.$$" "${recordPath}"`,      'exit 0',
      '',
    ].join('\n'),
    'utf-8',
  );
  chmodSync(stubPath, 0o755);
  return { path: `${binDir}:${process.env.PATH ?? ''}`, recordPath };
};

/**
 * .what = asSnapshotSafe, minus the one enroll line the runner's own credentials decide
 * .why = a case that pins HOME still inherits the runner's env, so whether enroll prints
 *   `ℹ no claude login at …` differs between a dev box and ci; the grove line,
 *   which the pinned HOME decides, stays in the snapshot
 */
const asSnapshotSafeOfCredential = (output: string): string =>
  asSnapshotSafe(output).replace(/^ℹ no claude login at .*\n?/gm, '');

/**
 * .what = reads the argv the recorder stub captured, one entry per element
 * .why = a NUL closes every element, the last one included, so the final empty split is
 *   dropped; every other empty entry is a real `''` the spawn passed
 */
const readRecordedBrainArgv = async (input: {
  recordPath: string;
}): Promise<string[]> => {
  // an async enroll returns at handoff, before the child it spawned has written its record
  const waitForRecord = MalfunctionError.wrap(
    () => waitForFile({ path: input.recordPath }),
    {
      message: 'the recorder stub captured no spawn',
      metadata: {
        recordPath: input.recordPath,
        hint: 'check enroll reached the spawn and that the stub brain was first on PATH',
      },
    },
  );
  await waitForRecord();
  return readFileSync(input.recordPath, 'utf-8').split('\0').slice(0, -1);
};

/**
 * .what = finds the dir name of the one actor an enroll landed in
 * .why = a specific roleset lands in its own hash actor; a bare enroll, or one whose
 *   roleset equals the ambient roles, lands in the repo actor. a single hash actor
 *   dir therefore names the enrolled actor, and its absence names the repo actor
 */
const getOneEnrolledActorDirName = (input: { dir: string }): string => {
  const actorsRoot = join(input.dir, '.agent', '.actors');
  const hashDirs = getAllActorHashDirNames({ dir: input.dir });
  return asOneEnrolledActorDirName({ actorsRoot, hashDirs });
};

/**
 * .what = the enrolled actor's dir name, from the hash actor dirs found: the one hash
 *   actor, or the repo actor when none
 * .note = more than one hash actor means the case enrolled twice; that fails loud
 */
const asOneEnrolledActorDirName = (input: {
  actorsRoot: string;
  hashDirs: string[];
}): string => {
  if (input.hashDirs.length > 1)
    throw new MalfunctionError('more than one hash actor was authored', {
      actorsRoot: input.actorsRoot,
      hashDirs: input.hashDirs,
      hint: 'each case enrolls one roleset in a fresh temp repo; check the case did not enroll twice',
    });
  return input.hashDirs[0] ?? 'actor.via.repo=ambient';
};

/**
 * .what = what a clone of the enrolled actor meets first: the first brief its `boot.md`
 *   says, and whether its `.claude.json` trusts the repo
 * .why = the wish asks that every actor's boot open with the rhachet intro (vision e10) and
 *   that every actor trust the repo, so no clone meets the trust prompt (vision e18)
 * .note = the trust key is the repo's realpath; a plain repo is its own main checkout
 */
const getOneEnrolledActorFirstMeet = (input: {
  dir: string;
}): { firstBriefPath: string | null; isRepoTrusted: boolean } => {
  const brainDir = join(
    input.dir,
    '.agent',
    '.actors',
    getOneEnrolledActorDirName({ dir: input.dir }),
    'brain',
    '.claude',
  );
  const boot = readFileSync(join(brainDir, 'boot.md'), 'utf-8');
  const firstBriefPath = /<brief\.say path="([^"]+)">/.exec(boot)?.[1] ?? null;
  const state = JSON.parse(
    readFileSync(join(brainDir, '.claude.json'), 'utf-8'),
  ) as { projects?: Record<string, { hasTrustDialogAccepted?: boolean }> };
  const isRepoTrusted =
    state.projects?.[realpathSync(input.dir)]?.hasTrustDialogAccepted === true;
  return { firstBriefPath, isRepoTrusted };
};

/**
 * .what = reads the authored enrollment config artifact — the enrolled actor's
 *   `settings.of.repo.json`
 * .why = the positive-path proof asserts on the retained hook authors
 */
const readEnrollmentConfig = (input: { dir: string }): string => {
  const brainDir = join(
    input.dir,
    '.agent',
    '.actors',
    getOneEnrolledActorDirName({ dir: input.dir }),
    'brain',
    '.claude',
  );
  const configPath = join(brainDir, 'settings.of.repo.json');
  if (!existsSync(configPath))
    throw new MalfunctionError(
      'no enrollment config artifact was authored',
      {
        configPath,
        hint: 'check the stub brain exited 0 and that enroll wrote the config before the spawn',
      },
    );
  return readFileSync(configPath, 'utf-8');
};

/**
 * .what = reads the append-only enrollment.jsonl roles log for the one enrolled
 *   actor, parsed to its event objects (latest last)
 * .why = the `--reason` audit motive is recorded to this log BEFORE the spawn, so a
 *   stub-exit-0 run lets the acceptance assert the WHY landed — a spawn-free readout
 *   of the audit trail, the same shape the config-artifact readout uses for roles
 */
const readEnrollmentLog = (input: {
  dir: string;
}): Array<{ roles: string[]; delta: string | null; reason: string | null }> => {
  const actorsRoot = join(input.dir, '.agent', '.actors');
  const actorDir = getOneEnrolledActorDirName({ dir: input.dir });
  const logPath = join(actorsRoot, actorDir, 'roles', 'enrollment.jsonl');
  if (!existsSync(logPath))
    throw new MalfunctionError('no enrolled actor roles log was authored', {
      logPath,
      hint: 'check the stub brain exited 0 and that enroll findserted the actor before the spawn',
    });
  return readFileSync(logPath, 'utf-8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((raw) => JSON.parse(raw));
};

/**
 * .what = reads the raw enrollment.jsonl line(s) with the per-run wall-clock `at`
 *   stamp masked to a stable `$AT` token
 * .why = the `--reason` audit case snapshots the WHOLE persisted line (not just the
 *   reason field) to honor the suite's snapshot-paired discipline — a field assert
 *   cannot catch a widened/renamed schema, a drifted delta shape, or a lost
 *   `schemaVersion`. the `at` stamp is the one non-deterministic field, so it is
 *   masked; every other field is drift-locked in the pr diff
 */
const readEnrollmentLogRaw = (input: { dir: string }): string => {
  const actorsRoot = join(input.dir, '.agent', '.actors');
  const actorDir = getOneEnrolledActorDirName({ dir: input.dir });
  const logPath = join(actorsRoot, actorDir, 'roles', 'enrollment.jsonl');
  if (!existsSync(logPath))
    throw new MalfunctionError('no enrolled actor roles log was authored', {
      logPath,
      hint: 'check the stub brain exited 0 and that enroll findserted the actor before the spawn',
    });
  return readFileSync(logPath, 'utf-8').replace(
    /"at":"[^"]+"/g,
    '"at":"$AT"',
  );
};

/**
 * .what = blackbox acceptance for `rhachet enroll <brain> --roles <spec>`
 * .why = the enroll `--roles` delta regression (`-driver` → `\u0000driver`) lived
 *        in the entry-layer argv path (getPreprocessedRoleArgv), which only the
 *        real binary exercises. these subprocess cases prove the sentinel is
 *        decoded end-to-end for enroll, in BOTH the comma and quoted-space forms,
 *        and that the shared `--roles` grammar validations surface.
 *
 * .note = enroll's terminal action spawns the brain CLI (an interactive `claude`
 *   with no `-p`), which would hang a subprocess. the error cases here exit at
 *   parse/validate BEFORE the spawn — fully deterministic, no brain. the POSITIVE
 *   removal (`-driver` drops driver) runs the full path via a stub `claude` on
 *   PATH (setupStubBrainPath) that exits 0, then asserts on the authored config
 *   artifact — a spawn-free readout of the computed role set.
 * .note = enroll's `--roles` is a single-string option (it forwards the rest of
 *   its args to the brain), so the space form arrives as ONE quoted arg
 *   (`--roles "-a +b"`); the comma form is `--roles -a,+b`. both flatten to the
 *   same tokens via getRoleDeltaTokens.
 */
describe('rhx enroll --roles (acceptance)', () => {
  // link a known role set so getLinkedRoleSlugs is non-empty for enroll
  const setupEnrollFixture = (dir: string): void => {
    setupRoleFixtureRepo({ dir });
    invokeRhachetCliBinary({
      args: ['init', '--roles', 'mechanic', 'architect', 'driver'],
      cwd: dir,
    });
  };

  given('[case1] a repo with mechanic + architect + driver linked', () => {
    const dir = genTempDir({ slug: 'enroll-decode' });
    beforeAll(() => setupEnrollFixture(dir));

    when('[t0] `enroll claude --roles -ghostrole` (the regression path)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-ghostrole'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the sentinel is decoded — clean role name, NO null byte', () => {
        expect(run.status).not.toEqual(0);
        // the regression glued a NUL onto the role; the fix removes it
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('ghostrole');
        expect(run.stderr.toLowerCase()).toContain('not found');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t0b] `enroll claude --roles -ghostrole --output json` (the machine channel)', () => {
      // the MACHINE counterpart of t0: the human `✋` snapshot above renders the
      // readable fix (the intended withCliOutputErrors contract, criteria uc.1); the
      // STRUCTURED verification lives HERE — a cron/supervisor reads the same failure
      // as a parseable {class,message,hint}, so the structured error shape is drift-
      // locked in the machine channel (usecase.11 addendum 4). the role-not-found path
      // thus owns BOTH its human AND its machine snapshot — exhaustive coverage per
      // rule.require.contract-snapshot-exhaustiveness (this is where the pre-`✋`
      // json debug data is preserved, NOT lost — it moved to --output json)
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-ghostrole', '--output', 'json'],
          cwd: dir,
          logOnError: false,
        }),
      );

      then('the failure is a parseable structured error, not human prose', () => {
        expect(run.status).not.toEqual(0);
        // the human tree glyph must NOT appear — this is the machine channel
        expect(run.stderr).not.toContain('✋');
        // stderr parses as json the consumer branches on by field — the structured
        // {class,message,hint} the ergo/mech lenses feared was lost is captured here
        const shape = JSON.parse(run.stderr) as {
          class: string;
          message: string;
          hint: string | null;
        };
        expect(shape.class).toEqual('ConstraintError');
        expect(shape.message.toLowerCase()).toContain('ghostrole');
        expect(shape.message.toLowerCase()).toContain('not found');
        // the rolesLinked context survives — it rides the hint field (never dropped)
        expect(`${shape.hint}`.toLowerCase()).toContain('linked roles');
      });

      then('the structured error is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] `enroll claude --roles -ghostrole,+architect` (comma form)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-ghostrole,+architect'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('comma form reaches the shared grammar, decoded, no null byte', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('ghostrole');
        expect(run.stderr.toLowerCase()).toContain('not found');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] `enroll claude --roles "-ghostrole +architect"` (quoted space form)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-ghostrole +architect'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('quoted-space form reaches the shared grammar, decoded, no null byte', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('ghostrole');
        expect(run.stderr.toLowerCase()).toContain('not found');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] `enroll claude --roles +mechanic,-mechanic` (contradiction)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '+mechanic,-mechanic'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the shared grammar rejects add+remove of the same role', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('add and remove');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t4] `enroll claude --roles mechanic,+architect` (mixed call)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', 'mechanic,+architect'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the shared grammar rejects a mix of absolute and incremental', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('mix');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t5] `enroll claude --roles +` (empty role after sigil)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '+'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the shared grammar rejects a bare sigil with an empty role', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('empty');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t6] `enroll claude --roles ""` (empty spec)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', ''],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the shared grammar rejects an empty spec (no roles specified)', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('no roles specified');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case2] the POSITIVE regression path — `-driver` drops driver', () => {
    // this is the exact wish: `enroll claude --roles -driver` must boot the
    // defaults MINUS driver. we run the full path (stub `claude` exits 0) and
    // read the authored config artifact as a spawn-free readout of the role set.
    const dir = genTempDir({ slug: 'enroll-positive-driver' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      stubPath = setupStubBrainPath({ dir });
    });

    when('[t0] `enroll claude --roles -driver` (known role, delta subtract)', () => {
      const run = useThen('exits 0 (valid spec, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('no null byte leaks and no "not found" — driver IS a known role', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).not.toContain('not found');
      });

      then('the authored config drops driver but keeps the other roles', () => {
        const config = readEnrollmentConfig({ dir });
        // driver's hook is filtered out (delta subtract honored)
        expect(config).not.toContain('role=driver');
        // the rest of the defaults survive
        expect(config).toContain('role=mechanic');
        expect(config).toContain('role=architect');
      });

      then('the authored config turns claude attribution off', () => {
        // empty commit + pr: claude injects no co-author trailer or pr footer
        const config = JSON.parse(readEnrollmentConfig({ dir }));
        expect(config.attribution).toEqual({ commit: '', pr: '' });
      });

      then('the authored config body is locked to a snapshot', () => {
        // the generated actor settings.of.repo.json IS the wish's real
        // output. snapshot the full filtered-hook set so the retained role set
        // (sort order, retained permissions, dropped driver hook) is drift-locked
        // in the pr diff — the toContain checks above cannot catch a widened
        // filter that keeps too much
        expect(
          asSnapshotSafe(readEnrollmentConfig({ dir })),
        ).toMatchSnapshot();
      });

      then('the success output is locked to a snapshot', () => {
        // the stub brain emits no output; this locks that the success path leaks
        // no unexpected rhachet output to stderr before the spawn
        expect(asSnapshotSafeOfHostLogin(run.stderr)).toMatchSnapshot();
      });

      then('the hash actor boots with the rhachet intro first and trusts the repo', () => {
        // a hash actor is not special: its boot opens with the intro (vision e10), and its
        // own .claude.json trusts the repo, so its clone meets no trust prompt (vision e18)
        expect(getOneEnrolledActorDirName({ dir })).toMatch(/^actor\.via\.hash=/);
        expect(getOneEnrolledActorFirstMeet({ dir })).toEqual({
          firstBriefPath: 'rhachet/intro',
          isRepoTrusted: true,
        });
      });
    });
  });

  given('[case2b] the PRIMARY journey — bare `enroll claude` keeps the DEFAULT roleset', () => {
    // the wish's most common hot path: `rhx enroll claude` with NO --roles. it must
    // boot the repo's FULL default roleset (mechanic + architect + driver) unchanged.
    // the primary user experience owed a snapshot per rule.require.acceptance-journey-
    // coverage — every user-faced contract variant, above all the default one, needs
    // a locked snapshot so a regression in the default behavior cannot ship undetected
    const dir = genTempDir({ slug: 'enroll-default-roles' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      stubPath = setupStubBrainPath({ dir });
    });

    // init already rendered the repo's brain dir; capture its corpus before the enroll.
    // 🚨 held in an OBJECT rather than as a bare string: `useBeforeAll` hands back a proxy,
    //   and a proxy over a primitive compares as the proxy inside `toEqual`, never as the
    //   value. one property read resolves it, so the scene shape is what makes the
    //   immutable-reference idiom safe here (`howto.write-bdd`)
    const before = useBeforeAll(async () => ({
      repoBoot: readFileSync(join(dir, '.claude', 'boot.md'), 'utf-8'),
    }));

    when('[t0] `enroll claude` (no --roles → the default roleset)', () => {
      const run = useThen('exits 0 (valid bare path, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('no null byte leaks and no "not found" — the bare path is clean', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).not.toContain('not found');
      });

      then('the authored config keeps ALL default roles (none dropped, none added)', () => {
        const config = readEnrollmentConfig({ dir });
        expect(config).toContain('role=mechanic');
        expect(config).toContain('role=architect');
        expect(config).toContain('role=driver');
      });

      then('the authored repo-actor config turns claude attribution off', () => {
        // the everyday `claude` lands here; empty commit + pr mute the trailer + footer
        const config = JSON.parse(readEnrollmentConfig({ dir }));
        expect(config.attribution).toEqual({ commit: '', pr: '' });
      });

      then('the authored default-roleset config body is locked to a snapshot', () => {
        // the default-roleset config IS the primary human experience — snapshot the
        // full authored hook set so a regression that silently drops OR adds a default
        // role surfaces in the pr diff (the toContain checks above cannot catch a
        // widened set that keeps too much)
        //
        // .note = its `claudeMdExcludes` are the same four globs every actor holds: they close
        //   every brain dir door, own door included, so the boot loads once, from the system
        //   prompt; the drift reaches the clone through its `--add-dir` clone boot dir (F8)
        expect(
          asSnapshotSafe(readEnrollmentConfig({ dir })),
        ).toMatchSnapshot();
      });

      then('the success output is locked to a snapshot', () => {
        // the stub brain emits no output; this locks that the bare default-roles
        // success path leaks no unexpected rhachet output before the spawn
        expect(asSnapshotSafeOfHostLogin(run.stderr)).toMatchSnapshot();
      });

      then('the bare enroll lands in the repo actor and mints no hash actor', () => {
        // a bare enroll takes the ambient roles, which live only in the repo actor —
        // so the clone reads the repo actor's brain dir, the one `<repo>/.claude`
        // points at, and its corpus is the same one init rendered
        const actorsDir = join(dir, '.agent', '.actors');
        const actorHashDirs = readdirSync(actorsDir).filter((name) =>
          name.startsWith('actor.via.hash='),
        );
        expect(actorHashDirs).toEqual([]);
        const brainDir = join(actorsDir, 'actor.via.repo=ambient', 'brain', '.claude');
        expect(existsSync(join(brainDir, 'boot.md'))).toBe(true);
        expect(existsSync(join(brainDir, 'AGENTS.md'))).toBe(true);
        expect(existsSync(join(brainDir, 'settings.of.repo.json'))).toBe(true);
        expect(realpathSync(join(dir, '.claude'))).toEqual(realpathSync(brainDir));
        expect(readFileSync(join(dir, '.claude', 'boot.md'), 'utf-8')).toEqual(
          before.repoBoot,
        );
      });

      then('the repo actor boots with the rhachet intro first and trusts the repo', () => {
        // the everyday `claude` lands here: its boot opens with the intro (vision e10), and
        // the repo actor's .claude.json trusts the repo, so no trust prompt (vision e18)
        expect(getOneEnrolledActorFirstMeet({ dir })).toEqual({
          firstBriefPath: 'rhachet/intro',
          isRepoTrusted: true,
        });
      });
    });

    when('[t1] the same bare enroll with --output json (the machine handoff)', () => {
      // the MACHINE twin of the tree success above — a supervisor that spawns the bare
      // enroll with --output json reads a parseable handoff off stdout. this path runs
      // via spawnSync (NO tty), which is precisely the supervisor's case: it is the
      // DETACHED variant, a peer of the attended pty handoff (case2c), and each owes its
      // own snapshot per rule.require.contract-snapshot-exhaustiveness
      const run = useThen('exits 0 (bare enroll, machine handoff)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--output', 'json'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('a parseable handoff carries the serial + a NULL slug', () => {
        expect(run.status).toEqual(0);
        const parsed = JSON.parse(run.stdout) as {
          outcome: string;
          serial: string;
          slug: string | null;
          socketEligible: boolean;
        };
        expect(parsed.outcome).toEqual('baked');
        expect(parsed.serial).toMatch(/^[0-9a-f-]{36}$/);
        expect(parsed.slug).toEqual(null);
        // 🔴 REACHABLE, though no tty was present. this line once asserted `false`, with
        //   the comment "no tty under spawnSync → no socket stands up" — it encoded the
        //   defect as the contract. a tty decides how a clone is WATCHED, never whether
        //   it can be REACHED, so a supervisor (which never has one) would have been
        //   handed a clone it could not `say` to — the exact case the flag exists for
        //   (`define.invariant.clone-attendance-is-a-mode-never-a-reach`)
        expect(parsed.socketEligible).toEqual(true);
      });

      then('the detached machine handoff shape is locked (machine contract)', () => {
        // the serial (a uuid) is masked; outcome/slug/socketEligible stay stable — this
        // locks the DETACHED handoff, a peer of the attended pty variant
        expect(asSnapshotSafe(run.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2c] the grove, through a real enroll, under a HOME the case pins', () => {
    // the wish's central layout: `settings.of.grove.json -> ~/.claude/settings.json` and
    // `settings.json -> settings.of.grove.json`. the layout op has its own integration
    // suite; this case proves the enroll path calls it, on both grove branches, with
    // a HOME the case owns — never the host's, which decides the branch per box
    // (`rule.require.hermetic-tests`)
    //
    // .note = the default stub PATH suffices here: the stub dir LEADS the PATH, so the stub
    //   is the `claude` that runs on every box, and no row reads the version scan that a
    //   host install could join (the `shadowed` form exists for the rows that snap it)

    when('[t0] the HOME holds a `.claude/settings.json`', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-grove-present' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        const grove = join(home, '.claude', 'settings.json');
        writeFileSync(grove, '{ "model": "haiku" }\n', 'utf-8');
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: setupStubBrainPath({ dir }), HOME: home },
          logOnError: false,
        });
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        return { run, grove, brainDir };
      });

      then('enroll exits 0 and says naught of an absent grove', () => {
        expect(scene.run.status).toEqual(0);
        expect(scene.run.stderr).not.toContain('no grove at');
      });

      then('the grove-present output is locked to a snapshot', () => {
        // the case pins HOME, so the grove holds; only the credential line goes, since an
        //   ANTHROPIC_API_KEY in the runner's env decides it
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });

      then('settings.of.grove.json and settings.json are both arrows', () => {
        expect(
          lstatSync(join(scene.brainDir, 'settings.of.grove.json')).isSymbolicLink(),
        ).toEqual(true);
        expect(
          lstatSync(join(scene.brainDir, 'settings.json')).isSymbolicLink(),
        ).toEqual(true);
      });

      then('settings.json resolves, through the grove, to the HOME file', () => {
        expect(readlinkSync(join(scene.brainDir, 'settings.json'))).toEqual(
          'settings.of.grove.json',
        );
        expect(realpathSync(join(scene.brainDir, 'settings.json'))).toEqual(
          realpathSync(scene.grove),
        );
      });
    });

    when('[t1] the HOME holds no `.claude/settings.json`', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-grove-absent' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: setupStubBrainPath({ dir }), HOME: home },
          logOnError: false,
        });
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        return { run, brainDir };
      });

      then('enroll exits 0 and names the absent grove and its path', () => {
        expect(scene.run.status).toEqual(0);
        expect(scene.run.stderr).toContain('ℹ no grove at ');
        expect(scene.run.stderr).toContain(join('.home', '.claude', 'settings.json'));
      });

      then('the absent-grove notice is locked to a snapshot', () => {
        // the grove line is the subject, so it stays; only the credential line goes, since
        //   an ANTHROPIC_API_KEY in the runner's env decides it, never the pinned HOME
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });

      then('no home link is written, so the chain never reaches the HOME', () => {
        // lstat, never existsSync: existsSync follows the link, so a broken arrow to the
        //   absent grove would read as absent and the defect would ship green
        expect(
          lstatSync(join(scene.brainDir, '.home', '.claude', 'settings.json'), {
            throwIfNoEntry: false,
          }),
        ).toBeUndefined();
      });

      then('the two arrows git tracks stay, and end inside the brain dir', () => {
        // a box with no grove must leave the tracked arrows as they are, or its init would
        //   dirty git (#779, F6)
        expect(readlinkSync(join(scene.brainDir, 'settings.json'))).toEqual(
          'settings.of.grove.json',
        );
        expect(readlinkSync(join(scene.brainDir, 'settings.of.grove.json'))).toEqual(
          join('.home', '.claude', 'settings.json'),
        );
      });
    });

    when('[t2] a real settings.local.json sits in the actor brain dir at the next enroll', () => {
      // a real file at an arrow name is replaced (one answer, rhachet's), so its content is
      //   gone. enroll lays the layout too, so it names the loss as init does — never silent
      //   (`inventory.of=requirements.case=7`, fulcrum F10)
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-replaces-real-local' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(
          join(home, '.claude', 'settings.json'),
          '{ "model": "haiku" }\n',
          'utf-8',
        );
        const env = { PATH: setupStubBrainPath({ dir }), HOME: home };
        const args = ['enroll', 'claude', '--roles', '-driver'];

        // the first enroll lays the actor dir; a hand file then lands at the arrow name
        const first = invokeRhachetCliBinary({
          args,
          cwd: dir,
          env,
          logOnError: false,
        });
        const actorDirName = getOneEnrolledActorDirName({ dir });
        const brainDir = join(dir, '.agent', '.actors', actorDirName, 'brain', '.claude');
        const localPath = join(brainDir, 'settings.local.json');
        rmSync(localPath, { force: true });
        writeFileSync(
          localPath,
          '{ "permissions": { "allow": ["Bash(echo:*)"] } }\n',
          'utf-8',
        );

        // the second enroll meets the real file
        const second = invokeRhachetCliBinary({
          args,
          cwd: dir,
          env,
          logOnError: false,
        });
        return { first, second, brainDir, localPath, actorDirName };
      });

      then('both enrolls exit 0', () => {
        expect(scene.first.status).toEqual(0);
        expect(scene.second.status).toEqual(0);
      });

      then('the first enroll took back no real file, so it names none', () => {
        expect(scene.first.stderr).not.toContain('a real file was here');
      });

      then('the second enroll names the replaced file by its actor dir path', () => {
        expect(scene.second.stderr).toContain('   └─ replaced');
        expect(scene.second.stderr).toContain(
          `.agent/.actors/${scene.actorDirName}/brain/.claude/settings.local.json → settings.of.repo.json — a real file was here; its content is gone`,
        );
      });

      then('the file is the arrow once more', () => {
        expect(readlinkSync(scene.localPath)).toEqual('settings.of.repo.json');
      });

      then('the replace notice is locked to a snapshot', () => {
        // the actor dir name is a roleset hash, stable for the fixture; only the credential
        //   line goes, since an ANTHROPIC_API_KEY in the runner's env decides it
        expect(asSnapshotSafeOfCredential(scene.second.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] a bare enroll meets a real <repo>/.claude/settings.local.json', () => {
      // the everyday `claude` is a clone of the repo actor, and a hand `settings.local.json` in
      //   `<repo>/.claude` is the population this fix serves. the repo actor's row names the
      //   file by its reach path, `.claude/…`, never by the actor dir (fulcrum F10)
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-repo-actor-replaces-local' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(
          join(home, '.claude', 'settings.json'),
          '{ "model": "haiku" }\n',
          'utf-8',
        );
        const localPath = join(dir, '.claude', 'settings.local.json');
        rmSync(localPath, { force: true });
        writeFileSync(
          localPath,
          '{ "permissions": { "allow": ["Bash(echo:*)"] } }\n',
          'utf-8',
        );
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: setupStubBrainPath({ dir }), HOME: home },
          logOnError: false,
        });
        return { run, localPath };
      });

      then('enroll exits 0', () => {
        expect({ status: scene.run.status, stderr: scene.run.stderr }).toMatchObject({
          status: 0,
        });
      });

      then('stderr names the replaced file by its .claude reach path', () => {
        expect(scene.run.stderr).toContain('   └─ replaced');
        expect(scene.run.stderr).toContain(
          '.claude/settings.local.json → settings.of.repo.json — a real file was here; its content is gone',
        );
      });

      then('the file is the arrow once more', () => {
        expect(readlinkSync(scene.localPath)).toEqual('settings.of.repo.json');
      });

      then('the repo actor replace notice is locked to a snapshot', () => {
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case2g] the keybindings arrows, through a real enroll, under a HOME the case pins', () => {
    // the layout op has its own integration suite; this case proves the enroll path lays the
    //   keybindings arrows, on both source branches, with a HOME the case owns — never the
    //   host's, whose `~/.claude/keybindings.json` decides the branch per box
    //   (`rule.require.hermetic-tests`)
    //
    // .note = [t0], [t1] and [t5] seed a grove, so the stderr snapshot holds no grove line and
    //   shows only what the keybindings branch says

    when('[t0] the HOME holds a `.claude/keybindings.json`', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-keybindings-present' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(join(home, '.claude', 'settings.json'), '{}\n', 'utf-8');
        const keybindings = join(home, '.claude', 'keybindings.json');
        writeFileSync(keybindings, '{ "bindings": [] }\n', 'utf-8');
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: setupStubBrainPath({ dir }), HOME: home },
          logOnError: false,
        });
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        return { run, keybindings, brainDir };
      });

      then('enroll exits 0 and says naught of keybindings.json', () => {
        // success says naught, as for every layout arrow; the file name, never the bare word
        expect(scene.run.status).toEqual(0);
        expect(scene.run.stderr).not.toContain('keybindings.json');
        expect(scene.run.stdout).not.toContain('keybindings.json');
      });

      then('enroll stderr matches snapshot', () => {
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });

      then('keybindings.json is a relative arrow to the home name', () => {
        expect(readlinkSync(join(scene.brainDir, 'keybindings.json'))).toEqual(
          join('.home', '.claude', 'keybindings.json'),
        );
      });

      then('keybindings.json resolves to the HOME file', () => {
        expect(realpathSync(join(scene.brainDir, 'keybindings.json'))).toEqual(
          realpathSync(scene.keybindings),
        );
      });
    });

    when('[t1] the HOME holds no `.claude/keybindings.json`', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-keybindings-absent' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(join(home, '.claude', 'settings.json'), '{}\n', 'utf-8');
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: setupStubBrainPath({ dir }), HOME: home },
          logOnError: false,
        });
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        return { run, home, brainDir };
      });

      then('enroll exits 0 and says naught of keybindings.json', () => {
        // the file name, never the bare word: the temp dir slug names keybindings in every path
        expect(scene.run.status).toEqual(0);
        expect(scene.run.stderr).not.toContain('keybindings.json');
        expect(scene.run.stdout).not.toContain('keybindings.json');
      });

      then('enroll stderr matches snapshot', () => {
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });

      then('neither keybindings name is written', () => {
        // lstat, never existsSync: existsSync follows the link, so an arrow to an absent
        //   file would read as absent and the defect would ship green
        expect(
          lstatSync(join(scene.brainDir, 'keybindings.json'), { throwIfNoEntry: false }),
        ).toBeUndefined();
        expect(
          lstatSync(join(scene.brainDir, '.home', '.claude', 'keybindings.json'), {
            throwIfNoEntry: false,
          }),
        ).toBeUndefined();
      });

      then('the HOME gains no keybindings file', () => {
        expect(
          lstatSync(join(scene.home, '.claude', 'keybindings.json'), {
            throwIfNoEntry: false,
          }),
        ).toBeUndefined();
      });
    });

    when('[t2] the HOME holds the file, and enroll runs twice', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-keybindings-rerun' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(join(home, '.claude', 'keybindings.json'), '{ "bindings": [] }\n', 'utf-8');
        const env = { PATH: setupStubBrainPath({ dir }), HOME: home };
        const enroll = () =>
          invokeRhachetCliBinary({
            args: ['enroll', 'claude', '--roles', '-driver'],
            cwd: dir,
            env,
            logOnError: false,
          });
        const first = enroll();
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        const readArrows = () => ({
          top: readlinkSync(join(brainDir, 'keybindings.json')),
          home: readlinkSync(join(brainDir, '.home', '.claude', 'keybindings.json')),
        });
        const arrowsFirst = readArrows();
        const second = enroll();
        const homeBytesAfter = readFileSync(join(home, '.claude', 'keybindings.json'), 'utf-8');
        return { first, second, arrowsFirst, arrowsSecond: readArrows(), homeBytesAfter };
      });

      then('the HOME file holds the bytes the human wrote', () => {
        expect(scene.homeBytesAfter).toEqual('{ "bindings": [] }\n');
      });

      then('both enrolls exit 0', () => {
        expect(scene.first.status).toEqual(0);
        expect(scene.second.status).toEqual(0);
      });

      then('the second enroll leaves both arrows as the first laid them', () => {
        expect(scene.arrowsSecond).toEqual(scene.arrowsFirst);
      });
    });

    when('[t3] the HOME file is removed between two enrolls', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-keybindings-removed' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        const keybindings = join(home, '.claude', 'keybindings.json');
        writeFileSync(keybindings, '{ "bindings": [] }\n', 'utf-8');
        const env = { PATH: setupStubBrainPath({ dir }), HOME: home };
        const enroll = () =>
          invokeRhachetCliBinary({
            args: ['enroll', 'claude', '--roles', '-driver'],
            cwd: dir,
            env,
            logOnError: false,
          });
        const first = enroll();
        rmSync(keybindings);
        const second = enroll();
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        return { first, second, brainDir };
      });

      then('both enrolls exit 0', () => {
        expect(scene.first.status).toEqual(0);
        expect(scene.second.status).toEqual(0);
      });

      then('the second enroll removes both arrows: none dangles', () => {
        expect(
          lstatSync(join(scene.brainDir, 'keybindings.json'), { throwIfNoEntry: false }),
        ).toBeUndefined();
        expect(
          lstatSync(join(scene.brainDir, '.home', '.claude', 'keybindings.json'), {
            throwIfNoEntry: false,
          }),
        ).toBeUndefined();
      });
    });

    when('[t4] the HOME file is created after the first enroll', () => {
      // the likeliest real path: the human runs `/keybindings` in a bare claude after the
      //   actor was first enrolled; the next enroll lays the arrows
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-keybindings-created' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        const keybindings = join(home, '.claude', 'keybindings.json');
        const env = { PATH: setupStubBrainPath({ dir }), HOME: home };
        const enroll = () =>
          invokeRhachetCliBinary({
            args: ['enroll', 'claude', '--roles', '-driver'],
            cwd: dir,
            env,
            logOnError: false,
          });
        const first = enroll();
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        const topAfterFirst = lstatSync(join(brainDir, 'keybindings.json'), {
          throwIfNoEntry: false,
        });
        writeFileSync(keybindings, '{ "bindings": [] }\n', 'utf-8');
        const second = enroll();
        return { first, second, brainDir, keybindings, topAfterFirst };
      });

      then('both enrolls exit 0', () => {
        expect(scene.first.status).toEqual(0);
        expect(scene.second.status).toEqual(0);
      });

      then('the first enroll lays no arrow', () => {
        expect(scene.topAfterFirst).toBeUndefined();
      });

      then('the second enroll lays the arrows, which lead to the HOME file', () => {
        expect(readlinkSync(join(scene.brainDir, 'keybindings.json'))).toEqual(
          join('.home', '.claude', 'keybindings.json'),
        );
        expect(realpathSync(join(scene.brainDir, 'keybindings.json'))).toEqual(
          realpathSync(scene.keybindings),
        );
      });
    });

    when('[t5] the HOME keybindings name is a link loop, unreadable', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-keybindings-unreadable' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(join(home, '.claude', 'settings.json'), '{}\n', 'utf-8');
        // a two-link cycle: a stat through it throws ELOOP, as it does on any host
        symlinkSync('keybindings.loop.json', join(home, '.claude', 'keybindings.json'));
        symlinkSync('keybindings.json', join(home, '.claude', 'keybindings.loop.json'));
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: setupStubBrainPath({ dir }), HOME: home },
          logOnError: false,
        });
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        return { run, brainDir, home };
      });

      then('enroll exits 0: an optional file never fails the enroll', () => {
        expect(scene.run.status).toEqual(0);
      });

      then('enroll says the file could not be read, and that the clone keeps default keys', () => {
        // the snapshot masks the path, so the raw stderr proves the line names the HOME's own file
        expect(scene.run.stderr).toContain(
          `keybindings at ${join(scene.home, '.claude', 'keybindings.json')} could not be read`,
        );
        expect(scene.run.stderr).toContain("the clone keeps claude's default keys");
      });

      then('enroll stderr matches snapshot', () => {
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });

      then('neither keybindings name is written', () => {
        expect(
          lstatSync(join(scene.brainDir, 'keybindings.json'), { throwIfNoEntry: false }),
        ).toBeUndefined();
        expect(
          lstatSync(join(scene.brainDir, '.home', '.claude', 'keybindings.json'), {
            throwIfNoEntry: false,
          }),
        ).toBeUndefined();
      });
    });
  });

  given('[case2d] a repo still at the legacy repo actor dir, enrolled before any init', () => {
    // an everyday `claude` (a bare enroll) can run on an upgraded repo before its first
    //   `rhx init`. were enroll to make `actor.via.repo=ambient` first, the legacy move would
    //   skip forever (a current dir already exists) and strand the tracked config. so enroll
    //   moves the legacy dir before it makes any actor dir
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'enroll-legacy-actor-dir' });
      setupEnrollFixture(dir);

      // roll the repo actor dir back to its legacy name, with a marker the move must carry
      const actorsRoot = join(dir, '.agent', '.actors');
      const dirLegacy = join(actorsRoot, 'actor.via.slug=.default');
      const dirCurrent = join(actorsRoot, 'actor.via.repo=ambient');
      renameSync(dirCurrent, dirLegacy);
      const marker = join('brain', '.claude', 'keep.json');
      writeFileSync(join(dirLegacy, marker), '{"keep":"legacy"}\n', 'utf-8');

      // aim `<repo>/.claude` at the legacy brain dir, as a repo from before the rename holds it
      const linkRepo = join(dir, '.claude');
      rmSync(linkRepo, { recursive: true, force: true });
      symlinkSync(
        join('.agent', '.actors', 'actor.via.slug=.default', 'brain', '.claude'),
        linkRepo,
      );

      const home = join(dir, '.home');
      mkdirSync(join(home, '.claude'), { recursive: true });
      const run = invokeRhachetCliBinary({
        args: ['enroll', 'claude'],
        cwd: dir,
        env: { PATH: setupStubBrainPath({ dir }), HOME: home },
        logOnError: false,
      });
      return { run, dirLegacy, dirCurrent, marker, linkRepo };
    });

    when('[t0] a bare enroll runs', () => {
      then('enroll exits 0', () => {
        expect({ status: scene.run.status, stderr: scene.run.stderr }).toMatchObject({
          status: 0,
        });
      });

      then('the legacy dir is gone', () => {
        expect(existsSync(scene.dirLegacy)).toEqual(false);
      });

      then('its content now lives under the current name', () => {
        expect(readFileSync(join(scene.dirCurrent, scene.marker), 'utf-8')).toEqual(
          '{"keep":"legacy"}\n',
        );
      });

      then('`<repo>/.claude` is repointed at the current brain dir, never left to dangle', () => {
        expect(readlinkSync(scene.linkRepo)).toEqual(
          join('.agent', '.actors', 'actor.via.repo=ambient', 'brain', '.claude'),
        );
        expect(readFileSync(join(scene.linkRepo, 'keep.json'), 'utf-8')).toEqual(
          '{"keep":"legacy"}\n',
        );
      });

      then('the enroll report is locked, so what a human reads on the move is reviewable', () => {
        // the move itself prints no row of its own: the everyday `claude` reports as any
        //   bare enroll does, and the move shows only in the files above. the lock pins that
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
        expect(asSnapshotSafe(scene.run.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case2e] 🔴 core invariant — a `-driver` clone loads no driver hook from ANY layer', () => {
    // claude MERGES hooks across every settings source it reads, so a filtered `--settings`
    //   file proves naught on its own. this case reads every layer the recorded spawn argv
    //   names and asserts none carries a driver hook; then it plants a driver hook in the
    //   grove (the shape main shipped) and asserts enroll refuses before the brain starts
    //   (`inventory.of=requirements.case=9`)

    when('[t0] a `-driver` enroll in a repo whose roles author driver hooks', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-invariant-no-driver-layer' });
        setupEnrollFixture(dir);
        seedRoleAuthoredHooks({ dir });
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(join(home, '.claude', 'settings.json'), '{}\n', 'utf-8');
        const recorder = setupArgvRecorderBrainPath({ dir });
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: recorder.path, HOME: home },
          logOnError: false,
        });
        const argv = run.status === 0
          ? await readRecordedBrainArgv({ recordPath: recorder.recordPath })
          : [];
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        return { dir, run, argv, brainDir };
      });

      then('enroll exits 0', () => {
        expect(scene.run.status).toEqual(0);
      });

      then('the spawn reads the user source alone, so no repo layer joins the merge', () => {
        const index = scene.argv.indexOf('--setting-sources');
        expect(scene.argv[index + 1]).toEqual('user');
        expect(scene.argv.filter((arg) => arg === '--setting-sources')).toHaveLength(1);
      });

      then('no layer the clone reads carries a driver hook', () => {
        const flagLayers = scene.argv.flatMap((arg, index) =>
          arg === '--settings' ? [scene.argv[index + 1]!] : [],
        );
        const layers = [join(scene.brainDir, 'settings.json'), ...flagLayers];
        expect(flagLayers).toHaveLength(1);
        for (const layer of layers) {
          const content = existsSync(layer) ? readFileSync(layer, 'utf-8') : '';
          expect({ layer, hasDriver: content.includes('role=driver') }).toEqual({
            layer,
            hasDriver: false,
          });
        }
      });

      then('the enrolled roles still boot their own hooks', () => {
        const flagIndex = scene.argv.indexOf('--settings');
        const content = readFileSync(scene.argv[flagIndex + 1]!, 'utf-8');
        expect(content).toContain('repo=ehmpathy/role=mechanic');
      });
    });

    when('[t1] the HOME grove carries a driver-authored hook (the layout main shipped)', () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-invariant-grove-leak' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(
          join(home, '.claude', 'settings.json'),
          `${JSON.stringify(
            {
              hooks: {
                SessionStart: [
                  {
                    matcher: '*',
                    hooks: [
                      { type: 'command', command: 'true', author: 'repo=bhrain/role=driver' },
                    ],
                  },
                ],
              },
            },
            null,
            2,
          )}\n`,
          'utf-8',
        );
        const recorder = setupArgvRecorderBrainPath({ dir });
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: recorder.path, HOME: home },
          logOnError: false,
        });
        return { run, recorder };
      });

      then('enroll refuses with exit 2, before the brain spawns', () => {
        expect(scene.run.status).toEqual(2);
        expect(existsSync(scene.recorder.recordPath)).toEqual(false);
      });

      then('the refusal names the leaked author and the layer it came from', () => {
        expect(scene.run.stderr).toContain('ConstraintError');
        expect(scene.run.stderr).toContain('repo=bhrain/role=driver');
        expect(scene.run.stderr).toContain('.home/.claude/settings.json');
      });

      then('the refusal is locked to a snapshot', () => {
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] a `-driver` enroll in a repo on the hook dispatcher', () => {
      // the role rules live in the repo actor's manifest, behind one dispatcher per event. the
      //   actor's own manifest must hold no driver rule, and its dispatcher must name that
      //   manifest, never the repo actor's (rhachet#764)
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-invariant-dispatched-no-driver' });
        setupEnrollFixture(dir);
        seedRoleAuthoredHookRulesDispatched({ dir });
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(join(home, '.claude', 'settings.json'), '{}\n', 'utf-8');
        const recorder = setupArgvRecorderBrainPath({ dir });
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: recorder.path, HOME: home },
          logOnError: false,
        });
        const argv = run.status === 0
          ? await readRecordedBrainArgv({ recordPath: recorder.recordPath })
          : [];
        const brainDir = join(
          dir,
          '.agent',
          '.actors',
          getOneEnrolledActorDirName({ dir }),
          'brain',
          '.claude',
        );
        const rows = await getAllHookDispatchManifestRows({ claudeDir: brainDir });
        return { dir, run, argv, brainDir, rows };
      });

      then('enroll exits 0', () => {
        expect(scene.run.status).toEqual(0);
      });

      then("the actor's manifest holds the enrolled roles' rules and no driver rule", () => {
        const authors = scene.rows.map((row) => row.author);
        expect(authors).toContain('repo=ehmpathy/role=mechanic');
        expect(authors).not.toContain('repo=bhrain/role=driver');
      });

      then("the actor's dispatcher names the actor's own manifest", () => {
        const flagIndex = scene.argv.indexOf('--settings');
        const content = readFileSync(scene.argv[flagIndex + 1]!, 'utf-8');
        expect(content).toContain(HOOK_DISPATCH_AUTHOR);
        expect(content).toContain(`${getOneEnrolledActorDirName({ dir: scene.dir })}/brain/.claude/hooks.dispatch.manifest`);
        expect(content).not.toContain('actor.via.repo=ambient/brain/.claude/hooks.dispatch.manifest');
      });

      then("the clone's dispatcher hooks and manifest rows match the snapshot", () => {
        // a reader's view of what the clone loads: one dispatcher per event, and the rules it runs
        const flagIndex = scene.argv.indexOf('--settings');
        const settings = JSON.parse(readFileSync(scene.argv[flagIndex + 1]!, 'utf-8'));
        const view = JSON.stringify(
          {
            hooks: settings.hooks,
            rows: scene.rows.map((row) => ({ event: row.event, matcher: row.matcher, author: row.author })),
          },
          null,
          2,
        );
        // the actor hash derives from the roleset, not from this behavior; it is masked so a
        //   roleset change elsewhere never reds this snap
        expect(
          view
            .split(scene.dir)
            .join('$DIR')
            .replace(/actor\.via\.hash=[0-9a-f]+/g, 'actor.via.hash=__HEX__'),
        ).toMatchSnapshot();
      });
    });

    when('[t4] the repo actor settings name a dispatcher, but its manifest is absent', () => {
      // a fresh checkout held the committed settings with no manifest beside them. the author
      //   narrow drops the dispatcher, so a pass-through would spawn a clone with no role hook;
      //   enroll must refuse before the brain starts (rhachet#764, r010 blocker.1)
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-dispatcher-manifest-absent' });
        setupEnrollFixture(dir);
        seedRoleAuthoredHookRulesDispatched({ dir });
        rmSync(
          join(dir, '.agent', '.actors', 'actor.via.repo=ambient', 'brain', '.claude', 'hooks.dispatch.manifest'),
        );
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        writeFileSync(join(home, '.claude', 'settings.json'), '{}\n', 'utf-8');
        const recorder = setupArgvRecorderBrainPath({ dir });
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: recorder.path, HOME: home },
          logOnError: false,
        });
        return { run, recorder };
      });

      then('enroll refuses with exit 2, before the brain spawns', () => {
        expect(scene.run.status).toEqual(2);
        expect(existsSync(scene.recorder.recordPath)).toEqual(false);
      });

      then('the refusal names the absent manifest and the fix', () => {
        expect(scene.run.stderr).toContain('ConstraintError');
        expect(scene.run.stderr).toContain('actor.via.repo=ambient/brain/.claude/hooks.dispatch.manifest');
        expect(scene.run.stderr).toContain('npx rhx init --hooks');
      });

      then('the refusal is locked to a snapshot', () => {
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] the HOME grove starts a hook dispatcher whose manifest holds a driver rule', () => {
      // a dispatcher hook carries no role author; the roles it runs sit in its manifest. the
      //   guard must read through the dispatcher to the manifest, or a driver rule rides in
      //   unseen under an author that names no role (rhachet#764)
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'enroll-invariant-grove-dispatch-leak' });
        setupEnrollFixture(dir);
        const home = join(dir, '.home');
        mkdirSync(join(home, '.claude'), { recursive: true });
        const manifestPath = join(home, '.claude', 'hooks.dispatch.manifest');
        writeFileSync(
          manifestPath,
          [
            '# rhachet hooks.dispatch manifest v1',
            ['SessionStart', '*', '5', 'repo=bhrain/role=driver', 'shell', '', '', '', 'true', ''].join('\x1f'),
            '',
          ].join('\n'),
          'utf-8',
        );
        writeFileSync(
          join(home, '.claude', 'settings.json'),
          `${JSON.stringify(
            {
              hooks: {
                SessionStart: [
                  {
                    matcher: '*',
                    hooks: [
                      {
                        type: 'command',
                        command: `bash ./node_modules/rhachet/bin/hooks.dispatch.sh ${manifestPath} SessionStart`,
                        author: HOOK_DISPATCH_AUTHOR,
                      },
                    ],
                  },
                ],
              },
            },
            null,
            2,
          )}\n`,
          'utf-8',
        );
        const recorder = setupArgvRecorderBrainPath({ dir });
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: recorder.path, HOME: home },
          logOnError: false,
        });
        return { run, recorder };
      });

      then('enroll refuses with exit 2, before the brain spawns', () => {
        expect(scene.run.status).toEqual(2);
        expect(existsSync(scene.recorder.recordPath)).toEqual(false);
      });

      then('the refusal names the leaked author and the manifest it came from', () => {
        expect(scene.run.stderr).toContain('ConstraintError');
        expect(scene.run.stderr).toContain('repo=bhrain/role=driver');
        expect(scene.run.stderr).toContain('.home/.claude/hooks.dispatch.manifest');
      });

      then('the refusal matches the snapshot', () => {
        expect(asSnapshotSafeOfCredential(scene.run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case2f] a committed repo actor file that names two homes in claudeMdExcludes', () => {
    // a prior release wrote one absolute home path per machine that enrolled into the repo
    //   actor's committed settings.of.repo.json. the next bare enroll must clean them, and a
    //   second enroll must change naught
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'enroll-excludes-cleanup' });
      setupEnrollFixture(dir);
      const stubPath = setupStubBrainPath({ dir });
      const home = join(dir, '.home');
      mkdirSync(join(home, '.claude'), { recursive: true });

      // the committed file, as two machines left it
      const configPath = join(
        dir,
        '.agent',
        '.actors',
        'actor.via.repo=ambient',
        'brain',
        '.claude',
        'settings.of.repo.json',
      );
      const configPrior = JSON.parse(readFileSync(configPath, 'utf-8'));
      writeFileSync(
        configPath,
        JSON.stringify(
          {
            ...configPrior,
            claudeMdExcludes: [
              '/home/camper/.claude/CLAUDE.md',
              '/home/fixturehuman/.claude/CLAUDE.md',
              '**/CLAUDE.local.md',
            ],
          },
          null,
          2,
        ) + '\n',
        'utf-8',
      );

      const runFirst = invokeRhachetCliBinary({
        args: ['enroll', 'claude'],
        cwd: dir,
        env: { PATH: stubPath, HOME: home },
        logOnError: false,
      });
      const contentFirst = readFileSync(configPath, 'utf-8');
      const runSecond = invokeRhachetCliBinary({
        args: ['enroll', 'claude'],
        cwd: dir,
        env: { PATH: stubPath, HOME: home },
        logOnError: false,
      });
      const contentSecond = readFileSync(configPath, 'utf-8');
      return { runFirst, runSecond, contentFirst, contentSecond };
    });

    when('[t0] a bare enroll runs', () => {
      then('enroll exits 0', () => {
        expect({ status: scene.runFirst.status, stderr: scene.runFirst.stderr }).toMatchObject({
          status: 0,
        });
      });

      then('claudeMdExcludes holds the portable globs alone — no home path', () => {
        expect(JSON.parse(scene.contentFirst).claudeMdExcludes).toEqual([
          '**/.claude/AGENTS.md',
          '**/.claude/CLAUDE.md',
          '**/CLAUDE.local.md',
          '**/.claude/rules/**',
        ]);
        expect(scene.contentFirst).not.toContain('/home/');
      });

      then('the cleaned repo actor file matches snapshot', () => {
        // .note = the role's allowlist reduces to its count: it is the mechanic role's to own,
        //   and moves with each role bump. the keys, their order and the excludes stay whole
        const content = JSON.parse(scene.contentFirst) as {
          permissions?: { allow?: string[] };
        };
        const allowCount = content.permissions?.allow?.length ?? 0;
        expect(allowCount).toBeGreaterThan(0);
        expect(
          asSnapshotSafe(
            JSON.stringify(
              {
                ...content,
                permissions: {
                  ...content.permissions,
                  allow: `<${allowCount > 0 ? 'some' : 'no'} allow entries>`,
                },
              },
              null,
              2,
            ),
          ),
        ).toMatchSnapshot();
      });

      then('stderr matches snapshot', () => {
        expect(asSnapshotSafeOfHostLogin(scene.runFirst.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] a second bare enroll runs', () => {
      then('the committed file is byte-identical — idempotent', () => {
        expect(scene.runSecond.status).toEqual(0);
        expect(scene.contentSecond).toEqual(scene.contentFirst);
      });
    });
  });

  given('[case3] positive replace — bare `mechanic` keeps ONLY mechanic', () => {
    const dir = genTempDir({ slug: 'enroll-positive-replace' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      stubPath = setupStubBrainPath({ dir });
    });

    when('[t0] `enroll claude --roles mechanic` (replace mode)', () => {
      const run = useThen('exits 0 (valid spec, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', 'mechanic'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the authored config keeps ONLY mechanic — driver + architect gone', () => {
        expect(run.status).toEqual(0);
        const config = readEnrollmentConfig({ dir });
        expect(config).toContain('role=mechanic');
        expect(config).not.toContain('role=driver');
        expect(config).not.toContain('role=architect');
      });

      then('the authored config body is locked to a snapshot', () => {
        // lock the replace-path retained hook set in the pr diff
        expect(
          asSnapshotSafe(readEnrollmentConfig({ dir })),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case4] positive add — `+architect` keeps the default set', () => {
    const dir = genTempDir({ slug: 'enroll-positive-add' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      stubPath = setupStubBrainPath({ dir });
    });

    when('[t0] `enroll claude --roles +architect` (delta add)', () => {
      const run = useThen('exits 0 (valid spec, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '+architect'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the add path runs clean and the full default set is kept', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        const config = readEnrollmentConfig({ dir });
        expect(config).toContain('role=mechanic');
        expect(config).toContain('role=architect');
        expect(config).toContain('role=driver');
      });

      then('the authored config body is locked to a snapshot', () => {
        // lock the full retained hook set for the add path in the pr diff
        expect(
          asSnapshotSafe(readEnrollmentConfig({ dir })),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case5] positive mixed — `-driver,+architect` (comma) drops driver', () => {
    const dir = genTempDir({ slug: 'enroll-positive-mixed-comma' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      stubPath = setupStubBrainPath({ dir });
    });

    when('[t0] `enroll claude --roles -driver,+architect` (comma mixed)', () => {
      const run = useThen('exits 0 (valid spec, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver,+architect'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the comma mixed spec drops driver and keeps mechanic + architect', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        const config = readEnrollmentConfig({ dir });
        expect(config).not.toContain('role=driver');
        expect(config).toContain('role=mechanic');
        expect(config).toContain('role=architect');
      });

      then('the authored config body is locked to a snapshot', () => {
        // lock the comma-form retained hook set in the pr diff
        expect(
          asSnapshotSafe(readEnrollmentConfig({ dir })),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case6] positive mixed — `"-driver +architect"` (space) drops driver', () => {
    const dir = genTempDir({ slug: 'enroll-positive-mixed-space' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      stubPath = setupStubBrainPath({ dir });
    });

    when('[t0] `enroll claude --roles "-driver +architect"` (quoted space mixed)', () => {
      const run = useThen('exits 0 (valid spec, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver +architect'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the space mixed spec drops driver and keeps mechanic + architect', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        const config = readEnrollmentConfig({ dir });
        expect(config).not.toContain('role=driver');
        expect(config).toContain('role=mechanic');
        expect(config).toContain('role=architect');
      });

      then('the authored config body is locked to a snapshot', () => {
        // lock the space-form retained hook set in the pr diff
        expect(
          asSnapshotSafe(readEnrollmentConfig({ dir })),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case7] the `-r` short alias runs the full path end-to-end', () => {
    // the `-r` sentinel fix (getPreprocessedRoleArgv) was proven only at the unit
    // level; this subprocess case closes the exact blind spot that let the ORIGINAL
    // bug slip — the real binary driven through commander's argv parse.
    const dir = genTempDir({ slug: 'enroll-shortflag-r' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      stubPath = setupStubBrainPath({ dir });
    });

    when('[t0] `enroll claude -r -driver` (short alias + delta subtract)', () => {
      const run = useThen('exits 0 (valid spec via `-r`, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '-r', '-driver'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the `-r` alias decodes `-driver` cleanly — no null byte, driver dropped', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).not.toContain('not found');
        const config = readEnrollmentConfig({ dir });
        expect(config).not.toContain('role=driver');
        expect(config).toContain('role=mechanic');
        expect(config).toContain('role=architect');
      });

      then('the authored config body is locked to a snapshot', () => {
        // case7 is the highest-value regression clamp (`-r` short alias through
        // the real argv preprocessor — the exact seam the bug slipped through).
        // lock its authored hook set so the `-r` delta result is drift-proof
        expect(
          asSnapshotSafe(readEnrollmentConfig({ dir })),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case7b] a bare role delta after the brain is an alias of `--roles`', () => {
    // `rhx enroll claude -driver` ≡ `rhx enroll claude --roles -driver`
    // (inventory.of=requirements.case=4). a brain's own short flag still reaches the brain
    const dir = genTempDir({ slug: 'enroll-bare-delta-alias' });
    const scene = useBeforeAll(async () => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      return setupArgvRecorderBrainPath({ dir });
    });

    when('[t0] `enroll claude -driver -c` (bare delta + a brain short flag)', () => {
      const result = useThen('exits 0 and the stub records the spawn', async () => {
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '-driver', '-c'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
        expect(run.status).toEqual(0);
        return {
          argv: await readRecordedBrainArgv({ recordPath: scene.recordPath }),
          actorDirName: getOneEnrolledActorDirName({ dir }),
        };
      });

      then('driver is dropped and the other roles stay', () => {
        const config = readEnrollmentConfig({ dir });
        expect(config).not.toContain('role=driver');
        expect(config).toContain('role=mechanic');
        expect(config).toContain('role=architect');
      });

      then('the brain receives `-c` and never `-driver`', () => {
        expect(result.argv).toContain('-c');
        expect(result.argv).not.toContain('-driver');
      });

      then('the actor is a hash actor (not the repo actor)', () => {
        expect(result.actorDirName.startsWith('actor.via.hash=')).toEqual(true);
      });

      then('the authored config body is locked to a snapshot', () => {
        // the toContain checks above cannot catch a widened filter that keeps too much
        expect(asSnapshotSafe(readEnrollmentConfig({ dir }))).toMatchSnapshot();
      });
    });

    when('[t1] `enroll claude --roles -driver` in the same repo', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        }),
      );

      then('it lands in the one actor the bare alias made — no second actor', () => {
        expect(run.status).toEqual(0);
        // getOneEnrolledActorDirName throws on more than one hash actor
        const hashDirs = readdirSync(join(dir, '.agent', '.actors')).filter(
          (name) => name.startsWith('actor.via.hash='),
        );
        expect(hashDirs).toEqual([getOneEnrolledActorDirName({ dir })]);
      });
    });
  });

  given('[case7c] a delta actor re-derives when the repo drops a role', () => {
    // `rhx init --roles -driver` reaches every actor delta'd from the ambient roles, not
    // merely the next enroll (inventory.of=requirements.case=2)
    const dir = genTempDir({ slug: 'enroll-delta-rederive' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      seedRoleAuthoredHooks({ dir });
      stubPath = setupStubBrainPath({ dir });
    });

    when('[t0] `enroll claude --roles -architect`, then `init --roles -driver`', () => {
      const result = useThen('both exit 0', () => {
        const enroll = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-architect'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        });
        expect(enroll.status).toEqual(0);
        const actorDirName = getOneEnrolledActorDirName({ dir });
        const init = invokeRhachetCliBinary({
          args: ['init', '--roles', '-driver'],
          cwd: dir,
          logOnError: false,
        });
        expect(init.status).toEqual(0);
        return { actorDirName };
      });

      then('the extant actor drops driver from its record', () => {
        const manifest = JSON.parse(
          readFileSync(
            join(dir, '.agent', '.actors', result.actorDirName, 'actor.json'),
            'utf-8',
          ),
        ) as { roles: string[]; rolesDelta: string[] | null };
        expect(manifest.roles).toEqual(['mechanic']);
        expect(manifest.rolesDelta).toEqual(['-architect']);
      });

      then('the extant actor drops driver from its settings.of.repo.json', () => {
        const config = readEnrollmentConfig({ dir });
        expect(config).not.toContain('role=driver');
        expect(config).not.toContain('role=architect');
        expect(config).toContain('role=mechanic');
      });

      then('the re-derived config body is locked to a snapshot', () => {
        // the toContain checks above cannot catch a widened filter that keeps too much
        expect(asSnapshotSafe(readEnrollmentConfig({ dir }))).toMatchSnapshot();
      });
    });

    when('[t1] `enroll claude --roles -architect` again, over the new ambient set', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-architect'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('it lands in the same actor — no second hash actor', () => {
        expect(run.status).toEqual(0);
        // [t0] left exactly one hash actor; a fresh identity would mint a second
        const hashDirs = readdirSync(join(dir, '.agent', '.actors')).filter(
          (name) => name.startsWith('actor.via.hash='),
        );
        expect(hashDirs).toHaveLength(1);
      });
    });
  });

  given('[case8] a repo with no .agent/ directory', () => {
    const dir = genTempDir({ slug: 'enroll-no-agent' });
    // git-init so the binary passes its repo-root check and reaches the .agent/ guard
    beforeAll(() => execSync('git init', { cwd: dir, stdio: 'pipe' }));

    when('[t0] `enroll claude --roles mechanic` with no .agent/', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', 'mechanic'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('errors that no .agent/ was found', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('no .agent/');
      });
      then('the error output is locked to a snapshot', () => {
        // mask the temp gitroot (varies per run) — the error embeds it as metadata
        expect(maskTempPaths(run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case9] a repo with an empty .agent/ (no roles linked)', () => {
    const dir = genTempDir({ slug: 'enroll-empty-agent' });
    beforeAll(() => {
      // git-init so the binary reaches the roles guard, then an empty .agent/
      execSync('git init', { cwd: dir, stdio: 'pipe' });
      mkdirSync(join(dir, '.agent'), { recursive: true });
    });

    when('[t0] `enroll claude --roles mechanic` with empty .agent/', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', 'mechanic'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('errors that no roles were found', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('no roles found');
      });
      then('the error output is locked to a snapshot', () => {
        // mask the temp gitroot (varies per run) — the error embeds it as metadata
        expect(maskTempPaths(run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case10] pre-spawn validation errors on a linked repo', () => {
    const dir = genTempDir({ slug: 'enroll-prespawn-errors' });
    beforeAll(() => setupEnrollFixture(dir));

    when('[t0] `enroll claude --roles mechnic` (replace-mode typo)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', 'mechnic'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the replace-mode unknown role surfaces a did-you-mean suggestion', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('not found');
        expect(run.stderr.toLowerCase()).toContain("did you mean 'mechanic'");
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] `enroll openai --roles mechanic` (unsupported brain)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'openai', '--roles', 'mechanic'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the unsupported brain is rejected before any spawn', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('not supported');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] `enroll claude --brain codex` (brain conflict)', () => {
      // --roles is now OPTIONAL (absent => the default roleset), so the old
      // "required --roles" error no longer exists. the pre-spawn negative this
      // slot now proves is the three-form brain conflict: a positional brain and
      // a `--brain` flag that disagree fail loud, and name BOTH values.
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--brain', 'codex'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the conflict fails loud and shows both brain values', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('brain conflict');
        expect(run.stderr).toContain('claude');
        expect(run.stderr).toContain('codex');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] `enroll claude --roles -driver -architect` (unquoted space, 2 deltas)', () => {
      // enroll's `--roles` is single-valued, so a SECOND space-separated role is
      // left raw and commander would mangle it into a garbage spec. instead of a
      // misleading "role not found", enroll now fails loud and points at the comma
      // form. this is the friction hazard the space form hides for enroll alone.
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver', '-architect'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('enroll fails loud — the extra role and the comma-form fix are shown', () => {
        expect(run.status).not.toEqual(0);
        // no sentinel leak — neither the raw NUL control char NOR its json-escaped
        // TEXT form (`\u0000`, which `JSON.stringify` emits into error metadata).
        // the raw-char check alone is blind to the text form (the real leak surface).
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr).not.toContain('\\u0000');
        // the decoded delta is shown to the human, not the encoded form
        expect(run.stderr).toContain('-driver');
        expect(run.stderr).toContain('-architect');
        expect(run.stderr.toLowerCase()).toContain('single spec');
        expect(run.stderr).toContain('--roles -driver,-reviewer');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t4] `enroll claude --as @:<uuid>` (an unreachable uuid-shaped handle)', () => {
      // a uuid-shaped --as parses as a SERIAL on every reach path (say/get/list), so
      // a clone named this way would be permanently unreachable by its own address.
      // enroll must reject it at mint time, not let it fail loud only when a caller
      // tries to reach it. isSafeCloneSlug once accepted a lowercase uuid, so the
      // dead end shipped silently
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: [
            'enroll',
            'claude',
            '--as',
            '@:12345678-1234-1234-1234-123456789abc',
          ],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the uuid-shaped --as is rejected pre-spawn, the fix named', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain('uuid-shaped');
        expect(run.stderr.toLowerCase()).toContain('unreachable');
        // the fix names a non-uuid handle
        expect(run.stderr).toContain('--as @:driver');
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t4b] `enroll claude --as @:<unsafe>` (an unsafe-charset handle)', () => {
      // a slug with uppercase / space / punctuation is rejected at mint time — a
      // handle must be a safe path segment (lowercase, digits, - . _), so it can
      // never traverse or collide. acceptance parity with the uuid case (t4), so
      // BOTH `--as` rejection branches are locked at the blackbox grain
      const runUnsafe = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--as', '@:Bad Slug!'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the unsafe --as is rejected pre-spawn, the safe charset named', () => {
        expect(runUnsafe.status).not.toEqual(0);
        expect(runUnsafe.stderr).not.toContain('\u0000');
        expect(runUnsafe.stderr.toLowerCase()).toContain('not a safe handle');
        expect(runUnsafe.stderr.toLowerCase()).toContain('lowercase letters');
        // the hint names the flag, the charset, and a handle that parses
        expect(runUnsafe.stderr).toContain(
          "use lowercase letters, digits, and - . _ after the @: sigil, e.g. '--as @:driver'",
        );
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(runUnsafe.stderr)).toMatchSnapshot();
      });
    });

    when('[t4c] `enroll claude --as <no-marker>` (a dropped @: sigil)', () => {
      // a handle without the `@:` clone-grain marker is rejected with a did-you-mean
      // that names the correct form — the clone grain is never guessed. the
      // acceptance twin of the integration-grade did-you-mean coverage
      const runNoMarker = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--as', 'driver'],
          cwd: dir,
          logOnError: false,
        }),
      );
      then('the marker-less --as is rejected with a did-you-mean', () => {
        expect(runNoMarker.status).not.toEqual(0);
        expect(runNoMarker.stderr.toLowerCase()).toContain('not a clone address');
        expect(runNoMarker.stderr).toContain("did you mean '@:driver'");
      });
      then('the error output is locked to a snapshot', () => {
        expect(asSnapshotSafe(runNoMarker.stderr)).toMatchSnapshot();
      });
    });

    // the words that name the clone a command runs in are reserved: no clone may take one as its
    // slug. acceptance parity with the uuid, unsafe, and dropped-sigil refusals above
    ['@:self', '@self', '@me', 'self'].forEach((word, index) =>
      when(
        `[t4${['d', 'e', 'f', 'g'][index]}] \`enroll claude --as ${word}\` (a reserved self word)`,
        () => {
          const runSelfWord = useThen('exits non-zero', () =>
            invokeRhachetCliBinary({
              args: ['enroll', 'claude', '--as', word],
              cwd: dir,
              logOnError: false,
            }),
          );
          then('the self word is rejected pre-spawn, a slug that works named', () => {
            expect(runSelfWord.status).toEqual(2);
            expect(runSelfWord.stderr).not.toContain('\u0000');
            expect(runSelfWord.stderr).toContain(`'${word}' cannot name a clone`);
            expect(runSelfWord.stderr).toContain("'--as @:reviewer'");
            // a hint to `@self` would be refused by enroll next
            expect(runSelfWord.stderr).not.toContain('did you mean');
          });
          then('the error output is locked to a snapshot', () => {
            expect(asSnapshotSafe(runSelfWord.stderr)).toMatchSnapshot();
          });
        },
      ),
    );

    when('[t5] `enroll claude --brain codex --output json` (failing enroll, machine channel)', () => {
      // criteria usecase.11 addendum4, second scenario: a supervisor/cron that
      // spawns enroll with --output json must, on FAILURE, get a machine-parseable
      // STRUCTURED error (not human prose) with a non-zero exit — so it branches on
      // error fields the same way it branches on the talk verbs' errors. the brain
      // conflict is the cleanest failing enroll: it throws a ConstraintError at
      // parse (pre-spawn), which withCliOutputErrors renders as json on stderr.
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--brain', 'codex', '--output', 'json'],
          cwd: dir,
          logOnError: false,
        }),
      );

      then('the failure is a parseable structured error, not human prose', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        // the human tree glyph must NOT appear — this is the machine channel
        expect(run.stderr).not.toContain('✋');
        // stderr parses as json the consumer branches on by field
        const shape = JSON.parse(run.stderr) as {
          class: string;
          message: string;
          hint: string | null;
        };
        expect(shape.class).toEqual('ConstraintError');
        expect(shape.message.toLowerCase()).toContain('brain conflict');
        expect(shape.message).toContain('claude');
        expect(shape.message).toContain('codex');
      });

      then('the structured error is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });
  });

  /**
   * .what = the version-floor refusal, at the CONTRACT grain
   * .why = `rule.require.test-coverage-by-grain` puts a contract-layer op's FAILURE path
   *   on the acceptance grain with a snapshot, never the integration grain alone. the
   *   refusal is what a human meets when a stale `claude` shadows a current one, so its
   *   text is a shipped surface and a silent reword is a regression a snapshot catches
   *
   * .note = the integration suite (`assertBrainCliVersionFloor.integration.test.ts`)
   *   proves the two-binary PATH arithmetic. this proves the refusal survives the whole
   *   cli path — argv parse, pre-spawn order, stderr shape — and that it beats the spawn
   */
  given('[case11] a linked repo whose `claude` sits BELOW the version floor', () => {
    const dir = genTempDir({ slug: 'enroll-version-floor' });
    let stubPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      // 🚨 a hermetic two-stub PATH: the winner sits below the floor, and the one behind
      //   it clears the floor, so the refusal renders its RICHER branch (the "a newer X
      //   sits at Y but Z wins your PATH" hint plus a populated `shadowed`) — which is the
      //   very branch this acceptance case exists to pin, and the one the integration
      //   twin (`invokeEnroll.integration` case5, `shadowed: []`) cannot reach.
      //   both versions are ours, so the snapshot is identical on every host
      stubPath = setupStubBrainPath({
        dir,
        version: '2.1.87',
        shadowed: '2.1.280',
      });
    });

    when('[t0] `enroll claude --roles mechanic`', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', 'mechanic'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('it refuses before the spawn, and names the found version', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr).toContain('2.1.87');
      });

      then('the refusal carries a repair a human can run', () => {
        expect(run.stderr.toLowerCase()).toContain('claude');
        expect(
          run.stderr.includes('claude update') ||
            run.stderr.includes('@anthropic-ai/claude-code'),
        ).toEqual(true);
      });

      then('the refusal output is locked to a snapshot', () => {
        // the stub dirs are masked FIRST, so the general masker never sees them and cannot
        // collapse the winner and the shadowed dir into one indistinguishable token
        expect(
          asSnapshotSafe(maskStubBrainPaths(run.stderr)),
        ).toMatchSnapshot();
      });
    });
  });

  /**
   * .what = an enroll on a host where `claude` is absent from PATH entirely
   * .why = the floor guard's `onAbsent` forks its two callers, and this is the half that
   *   REFUSES: an enroll is about to SPAWN that binary, so an absent one is fatal and must
   *   be named before the spawn. its opposite half — the boot sweep, which PERMITS an
   *   absent cli because the corpus it writes has no reader on such a host — is pinned at
   *   `blackbox/cli/roles.link.acceptance.test.ts` `[case5]`
   *
   * .note = the PATH is hermetic: one dir that holds only a `node` symlink, plus the
   *   `/usr/bin:/bin` the shell dispatcher needs for `dirname`, `readlink` and `git`. the
   *   host PATH is dropped whole rather than filtered, because the dir a real `claude`
   *   installs into is commonly the very dir `node` lives in (`rule.require.hermetic-tests`).
   *   [t0] proves the PATH finds no claude rather than assume it
   */
  given('[case12] a linked repo on a host with NO `claude` on PATH', () => {
    const dir = genTempDir({ slug: 'enroll-brain-cli-absent' });
    let brainlessPath: string;
    beforeAll(() => {
      setupEnrollFixture(dir);
      const binDirNode = join(dir, '.stub-bin-node');
      mkdirSync(binDirNode, { recursive: true });
      const nodePath = join(binDirNode, 'node');
      if (!existsSync(nodePath)) symlinkSync(process.execPath, nodePath);
      brainlessPath = `${binDirNode}:/usr/bin:/bin`;
    });

    when('[t0] that PATH is searched for a claude', () => {
      then('it finds none — so the case is hermetic, never host-dependent', () => {
        const probe = spawnSync('/bin/sh', ['-c', 'command -v claude'], {
          env: { ...process.env, PATH: brainlessPath },
          encoding: 'utf-8',
        });
        expect(probe.status).not.toEqual(0);
        expect((probe.stdout ?? '').trim()).toEqual('');
      });
    });

    when('[t1] `enroll claude --roles mechanic`', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', 'mechanic'],
          cwd: dir,
          env: { PATH: brainlessPath },
          logOnError: false,
        }),
      );

      then('it refuses before the spawn, and says the binary was not found', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr).toContain('not found on PATH');
      });

      then('the refusal carries an install command a human can run', () => {
        expect(run.stderr).toContain('@anthropic-ai/claude-code');
      });
    });
  });
});

/**
 * .what = blackbox acceptance for the leaf refusal, at the enroll door
 *
 * .why = `rhx enroll` is reachable by a clone (the `attended` axis). per the
 *   ehmpathy/rhachet#577 vision, every work clone may enroll one level below itself, at
 *   any depth, and a leaf clone may enroll no one. a print-mode enroll
 *   (`-p`) and every repl-door child (`rhachet ask`, `rhachet act`) mints a
 *   leaf; the mark rides the child env as `RHACHET_CLONE_LEAF`.
 *
 * ⚠️ the mark is carried in the CHILD ENV, never on disk or in a flag — so the only
 *   honest surface test is one that sets that env on the subprocess, which is exactly
 *   what the harness's `env` seam is for.
 *
 * ⚠️ the guard fires BEFORE any clone dir or child process exists, so a refused enroll
 *   leaves no half-formed chain behind. that is why `[case1]` needs no stub brain on
 *   PATH — no child is ever spawned.
 *
 * ⚠️ the dogfood, with its reach stated (`rule.require.clamp-edge-cases`):
 *
 *   | mutation of the guard                    | this file |
 *   |------------------------------------------|-----------|
 *   | the leaf check is dropped                | 🔴 `[case1]` red — a leaf's enroll is admitted |
 *   | an absolute depth cap is restored at 1   | 🔴 `[case2]` red — a depth-1 work clone is refused |
 *   | a `-p` enroll mints its child as no leaf | 🔴 `[case5]` red — the child dumps no leaf mark |
 *   | restored                                 | 🟢 all green |
 */
describe('rhx enroll leaf clone (acceptance)', () => {
  const setupDepthFixture = (dir: string): void => {
    setupRoleFixtureRepo({ dir });
    invokeRhachetCliBinary({
      args: ['init', '--roles', 'mechanic', 'architect', 'driver'],
      cwd: dir,
    });
  };

  given('[case1] a linked repo, the caller is a leaf clone', () => {
    const dir = genTempDir({ slug: 'enroll-leaf-refused' });
    beforeAll(() => setupDepthFixture(dir));

    when('[t0] it enrolls a peer', () => {
      const run = useThen('it exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--output', 'json'],
          cwd: dir,
          logOnError: false,
          env: { RHACHET_CLONE_DEPTH: '1', RHACHET_CLONE_LEAF: '1' },
          // ⚠️ a cap on the guard: a REFUSED enroll returns in milliseconds, so this
          //   never bites on the green path. it bites when the guard is BROKEN — the
          //   enroll then reaches a real brain spawn and blocks forever, which would
          //   turn the clamp's red into a stalled suite (`rule.forbid.failhide`: a
          //   hang reports no verdict; a timed-out result carries its own output)
          timeoutMs: 20_000,
        }),
      );

      then('it is refused as a CONSTRAINT — the caller amends, exit 2', () => {
        expect(run.status).toEqual(2);
        const shape = JSON.parse(run.stderr) as {
          class: string;
          message: string;
          hint: string | null;
        };
        expect(shape.class).toEqual('ConstraintError');
        expect(shape.message).toContain('a leaf clone may not spawn');
      });

      then('the refusal names who CAN stand the clone up', () => {
        const shape = JSON.parse(run.stderr) as { hint: string | null };
        expect(shape.hint).toContain('a human');
      });

      then('the structured error is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    /**
     * 🚨 .what = the SAME refusal, rendered for a HUMAN — no `--output json`
     *
     * 🔴 .why it is its own case = `[t0]` asserts the MACHINE projection only, and the two
     *   renders share no code past the throw: `asCliErrorJson` builds the json, and
     *   `asCliErrorFrame` builds the human frame on top of it (glyph, class prefix, a
     *   hint-first metadata block). so every property a human actually reads — the `✋`
     *   glyph, the unabridged `ConstraintError:` prefix, the hint promoted above the bulk
     *   — was unsnapped, on the one channel a human sees.
     *
     * ⇒ a regression in the frame (a dropped glyph, an abridged class, a hint buried under
     *   `via`) would ship green: `[t0]` reads json and never looks at stderr's
     *   human shape. this is the clamp that reads it.
     *
     * .note = the frame is fully deterministic here — no serial, no temp path, no clock —
     *   so it earns a FULL snapshot rather than a masked head. that is what makes it a
     *   vibecheck a reviewer can read without a run (`rule.require.snapshots`).
     */
    when('[t1] the same enroll is refused in TREE mode, for a human', () => {
      const run = useThen('it exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          logOnError: false,
          env: { RHACHET_CLONE_DEPTH: '1', RHACHET_CLONE_LEAF: '1' },
          // the same cap, for the same reason as [t0]
          timeoutMs: 20_000,
        }),
      );

      then('it is refused as a CONSTRAINT — exit 2', () => {
        expect(run.status).toEqual(2);
      });

      then('the human frame carries the glyph + the UNABRIDGED class', () => {
        // ⚠️ asserted on top of the snapshot, never instead of it: a resnap accepts
        //   whatever it is handed, so the properties that must NEVER change are stated
        //   here where a resnap cannot paper over them
        //   (`rule.require.unabridged-error-prefix`)
        expect(run.stderr).toContain(
          '✋ ConstraintError: a leaf clone may not spawn',
        );
      });

      then('the hint sits ABOVE the bulk — the fix reads first', () => {
        // `asMetadataHintFirst` promotes `hint`; a regression that dropped it would bury
        // the one sentence that names the fix under `via` / `why`
        const out = run.stderr;
        expect(out.indexOf('"hint"')).toBeGreaterThan(-1);
        expect(out.indexOf('"hint"')).toBeLessThan(out.indexOf('"via"'));
      });

      then('the refusal names the door and why this process is a leaf', () => {
        expect(run.stderr).toContain('a clone enroll (`rhx enroll`)');
        expect(run.stderr).toContain('this process is a leaf');
        expect(run.stderr).not.toMatch(/review/i);
      });

      then('the refusal names who CAN stand the clone up', () => {
        expect(run.stderr).toContain('a human');
      });

      then('the TREE render is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a linked repo, the caller is a WORK clone at depth 1', () => {
    // 🚨 the row the #577 vision exists to PERMIT: a worker a top-level clone enrolled
    //   must enroll a clone of its own. the old absolute cap refused exactly this, so a
    //   worker clone could spawn no one at all
    const dir = genTempDir({ slug: 'enroll-work-depth-one' });
    let stubPath: string;
    beforeAll(() => {
      setupDepthFixture(dir);
      stubPath = setupStubBrainPath({ dir });
    });

    when('[t0] it enrolls a peer — which would sit at depth 2', () => {
      const run = useThen('it runs to completion', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          logOnError: false,
          env: { RHACHET_CLONE_DEPTH: '1', PATH: stubPath },
        }),
      );

      then('no refusal fires — depth caps no spawn', () => {
        expect(run.stderr).not.toContain('a leaf clone may not spawn');
        expect(run.status).toEqual(0);
      });
    });
  });

  /**
   * .what = the depth a DETACHED host mints its clone at
   * .why =
   *   - a no-tty enroll takes the `async` mode, so the clone is not stood up by the
   *     caller at all — the caller re-execs itself as a detached host, and THAT process
   *     re-derives the depth from its own inherited env (`genCloneEnrollDetached`)
   *   - 🔴 so the depth crosses a process seam, and its only carrier is one inherited
   *     env key. strip `RHACHET_CLONE_DEPTH` from the host's env and it reads 0, so a
   *     depth-0 clone's `--async` peer is minted at depth 0 too — every detached link
   *     resets the counter, and the recorded chain stops to tell the truth
   *   - the host re-derives the leaf mark from the argv it replays, so a work enroll's
   *     detached child must carry NO leaf mark — else a worker's peer could run no review
   *   - case1/case2 cannot catch that: both grade the CALLER's verdict, which fires
   *     before the detach. this grades what the HOST handed the child
   *
   * .note = the child's env is unobservable from outside — the pty owns its stdio, and
   *   `clone get` returns a classification rather than screen content. so the stub brain
   *   reports its own clone-identity env to `$CLAUDE_CONFIG_DIR/stub.env.json` — the
   *   actor's brain dir, since enroll points the child there — which is
   *   the one instrument that can answer this at all
   *
   * .note = DOGFOOD, the mutation that makes it bite:
   *   | mutation | result |
   *   |---|---|
   *   | `genCloneEnrollDetached` spawns with the depth key stripped | 🔴 red — depth reads `'0'`, never `'1'` |
   *   | the host reads `hostDetached` and keeps it in its env | 🔴 red — the child dumps `hostDetached: '1'` |
   */
  given('[case3] a clone at depth 0 enrolls a peer with NO tty', () => {
    const dir = genTempDir({ slug: 'enroll-depth-detached' });
    const configDir = genTempDir({ slug: 'enroll-depth-detached-cfg' });
    let env: Record<string, string>;
    // the child reads the actor's brain dir as its CLAUDE_CONFIG_DIR, so its dump lands there
    const readStubEnv = () => readStubEnvDumped({ dir });
    beforeAll(() => {
      setupDepthFixture(dir);
      // ⚠️ the RICH stub, never this file's local `setupStubBrainPath` — that one is an
      //   `exit 0` shim, so its child is dead before it can report an env at all
      env = {
        PATH: setupRichStubBrainPath({ dir }),
        CLAUDE_CONFIG_DIR: configDir,
        RHACHET_CLONE_DEPTH: '0',
      };
    });

    when('[t0] the detached host stands the peer up', () => {
      const run = useThen('the caller is handed an address and exits', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--as', '@:depthkid', '--output', 'json'],
          cwd: dir,
          env,
          timeoutMs: 60_000,
          logOnError: false,
        }),
      );

      afterAll(() => {
        invokeRhachetCliBinary({
          args: ['clone', 'say', '@:depthkid', '--what', 'exit 0'],
          cwd: dir,
          env,
          logOnError: false,
        });
      });

      then('the enroll succeeds', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('a leaf clone may not spawn');
      });

      // one read of the dump, shared by the asserts below
      const dumped = useThen('the child reports its env', () => readStubEnv());

      then('🔴 the child was minted at depth 1 — the depth crossed the seam', () => {
        expect(dumped.depth).toEqual('1');
      });

      then('the child is a work clone — it carries no leaf mark', () => {
        expect(dumped.leaf).toEqual(null);
      });

      then('the child carries its OWN serial and socket, never the caller\u2019s', () => {
        const handoff = JSON.parse(run.stdout) as { serial: string };
        expect(dumped.serial).toEqual(handoff.serial);
        expect(dumped.socket).toContain(handoff.serial);
      });

      // 🔴 the host consumes BOTH of its handoff keys before it spawns. a child that
      //   inherits the host marker reads itself as a host, so its own `--async` enroll
      //   for a peer never detaches (fulcrum F9)
      then('the child inherits neither of the host’s handoff keys', () => {
        expect(dumped.hostDetached).toEqual(null);
        expect(dumped.depthMinted).toEqual(null);
      });

      // 🔴 the env half of the boot door, at the far end of the pty spawn (via the detached
      //   host): the add-dir door on, so a compaction re-reads the boot drift, and no
      //   switch that would shut it (the excludes keep the boot to one load)
      then('the pty child spawns with the add-dir CLAUDE.md door on', () => {
        expect(dumped.addDirClaudeMd).toEqual('1');
        expect(dumped.disableClaudeMds).toEqual(null);
      });
    });
  });

  /**
   * .what = the motive a `--reason @stdin` enroll records when it DETACHES
   * .why =
   *   - 🔴 this one fails SILENTLY, which is what earns it an acceptance clamp on top of
   *     the unit cases in `asCloneDetachHostArgv.test.ts`. the caller drains the pipe
   *     BEFORE it detaches, and the host is spawned with `stdin: 'ignore'` — so a host
   *     handed `--reason @stdin` reads an empty pipe and records NO motive for an enroll
   *     whose caller supplied one
   *   - the unit cases grade the argv transformer in isolation; not one of them proves
   *     it is WIRED into the detach branch. this grades the artifact on disk, across the
   *     process seam, which is the only place the loss would ever have surfaced
   *
   * .note = the enrollment log is `<repo>/.agent/.actors/<hash>/roles/enrollment.jsonl`
   *   — repo-scoped, so it is readable without a reach outside the repo
   *   (`rule.forbid.reads-outside-the-repo`)
   *
   * .note = DOGFOOD, the mutations that make it bite:
   *   | mutation | result |
   *   |---|---|
   *   | the detach branch replays `process.argv.slice(1)` verbatim | 🔴 red — reason reads `null` |
   *   | `asCloneDetachHostArgv` handles only the `=` form | 🔴 red — this uses the SPACE form |
   */
  given('[case4] a detached enroll whose motive arrived down a PIPE', () => {
    const dir = genTempDir({ slug: 'enroll-detach-motive' });
    const configDir = genTempDir({ slug: 'enroll-detach-motive-cfg' });
    const motive = 'a motive that only ever existed on stdin';
    let env: Record<string, string>;
    beforeAll(() => {
      setupDepthFixture(dir);
      env = {
        PATH: setupRichStubBrainPath({ dir }),
        CLAUDE_CONFIG_DIR: configDir,
        RHACHET_CLONE_DEPTH: '0',
      };
    });

    when('[t0] the host is re-execed with the resolved motive', () => {
      const run = useThen('the caller is handed an address and exits', () =>
        invokeRhachetCliBinary({
          args: [
            'enroll',
            'claude',
            '--as',
            '@:motivekid',
            '--reason',
            '@stdin',
            '--output',
            'json',
          ],
          cwd: dir,
          env,
          stdin: motive,
          timeoutMs: 60_000,
          logOnError: false,
        }),
      );

      afterAll(() => {
        invokeRhachetCliBinary({
          args: ['clone', 'say', '@:motivekid', '--what', 'exit 0'],
          cwd: dir,
          env,
          logOnError: false,
        });
      });

      then('the enroll succeeds', () => {
        expect(run.status).toEqual(0);
      });

      then('🔴 the audit records the PIPED motive, never `@stdin` and never null', () => {
        // the actor dir is hash-named, so the log is found by its ARTIFACT rather than
        // by position. ⚠️ that filter carries weight: `.actors/` also holds `.gitignore`
        // and a `.serials/` dir, and each sorts ahead of any hash — a first-entry read
        // picked them and threw, which is a red-BY-ABSENCE, never the red this clamp is for
        const actorsRoot = join(dir, '.agent', '.actors');
        const logs = readdirSync(actorsRoot, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) =>
            join(actorsRoot, entry.name, 'roles', 'enrollment.jsonl'),
          )
          .filter((path) => existsSync(path));
        expect(logs.length).toBeGreaterThan(0);

        const reasons = logs.flatMap((path) =>
          readFileSync(path, 'utf8')
            .trim()
            .split('\n')
            .map((line) => (JSON.parse(line) as { reason: string | null }).reason),
        );

        expect(reasons).toContain(motive);
        expect(reasons).not.toContain('@stdin');
      });

      // a pipe is no tty, so the sanctioned `--reason @stdin` channel mints its clone one
      //   level down (seed S1). under #577 that costs no capacity — the child is a work
      //   clone and may enroll its own — but the recorded depth must still tell the truth
      then('the piped enroll mints its child at depth 1 — a pipe is no tty', async () => {
        const dumped = await readStubEnvDumped({ dir });
        expect(dumped.depth).toEqual('1');
      });
    });
  });

  /**
   * .what = a print-mode enroll (`-p`) mints a LEAF
   * .why =
   *   - per #577, the print-mode door marks its child a leaf: the child answers one
   *     prompt and exits
   *   - 🔴 the mark must REACH the child env, else the leaf could enroll clones of its
   *     own — the fan-out this route repairs
   *
   * .note = DOGFOOD, the mutation that makes it bite:
   *   | mutation | result |
   *   |---|---|
   *   | `invokeEnroll` passes `leaf: false` for every enroll | 🔴 red — the child dumps leaf `null` |
   */
  given('[case5] a work clone enrolls a print-mode leaf', () => {
    const dir = genTempDir({ slug: 'enroll-print-leaf' });
    const configDir = genTempDir({ slug: 'enroll-print-leaf-cfg' });
    let env: Record<string, string>;
    beforeAll(() => {
      setupDepthFixture(dir);
      env = {
        PATH: setupRichStubBrainPath({ dir }),
        CLAUDE_CONFIG_DIR: configDir,
        RHACHET_CLONE_DEPTH: '1',
      };
    });

    when('[t0] `enroll claude --await -p "<prompt>"` runs', () => {
      const run = useThen('the leaf answers and exits', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--await', '-p', 'review this'],
          cwd: dir,
          env,
          timeoutMs: 60_000,
          logOnError: false,
        }),
      );

      then('the enroll succeeds — a depth-1 work clone may spawn', () => {
        expect(run.status).toEqual(0);
      });

      const dumped = useThen('the child reports its env', () =>
        readStubEnvDumped({ dir }),
      );

      then('🔴 the child carries the leaf mark', () => {
        expect(dumped.leaf).toEqual('1');
      });

      then('the child sits one level below its caller — depth 2', () => {
        expect(dumped.depth).toEqual('2');
      });

      // 🔴 the env half of the boot door, at the far end of the plain (print-mode) spawn
      then('the plain child spawns with the add-dir CLAUDE.md door on', () => {
        expect(dumped.addDirClaudeMd).toEqual('1');
        expect(dumped.disableClaudeMds).toEqual(null);
      });
    });
  });

  /**
   * .what = a print-mode leaf enrolled `--async` keeps its leaf mark across the host
   * .why =
   *   - the detached host re-derives the mark from the argv it replays, never from an
   *     inherited env key (it drops its own handoff keys before it spawns)
   *   - 🔴 if a refactor dropped `-p` from that replay, the leaf would boot unmarked and
   *     could enroll clones of its own — the fan-out the leaf mark exists to stop
   *
   * .note = DOGFOOD, the mutation that makes it bite:
   *   | mutation | result |
   *   |---|---|
   *   | the host replays the argv with `-p` and its prompt dropped | 🔴 red — the child dumps leaf `null` |
   */
  given('[case6] a work clone enrolls a print-mode leaf `--async`', () => {
    const dir = genTempDir({ slug: 'enroll-print-leaf-async' });
    const configDir = genTempDir({ slug: 'enroll-print-leaf-async-cfg' });
    let env: Record<string, string>;
    beforeAll(() => {
      setupDepthFixture(dir);
      env = {
        PATH: setupRichStubBrainPath({ dir }),
        CLAUDE_CONFIG_DIR: configDir,
        RHACHET_CLONE_DEPTH: '1',
      };
    });

    when('[t0] `enroll claude --async -p "<prompt>"` runs', () => {
      const run = useThen('the caller is handed an address and exits', () =>
        invokeRhachetCliBinary({
          args: [
            'enroll',
            'claude',
            '--async',
            '--output',
            'json',
            '-p',
            'review this',
          ],
          cwd: dir,
          env,
          timeoutMs: 60_000,
          logOnError: false,
        }),
      );

      then('the enroll succeeds — a depth-1 work clone may spawn', () => {
        expect(run.status).toEqual(0);
      });

      const dumped = useThen('the detached child reports its env', () =>
        readStubEnvDumped({ dir }),
      );

      then('🔴 the child carries the leaf mark, re-derived by the host', () => {
        expect(dumped.leaf).toEqual('1');
      });

      then('the child sits one level below its caller — depth 2', () => {
        expect(dumped.depth).toEqual('2');
      });

      then('the child inherits neither of the host’s handoff keys', () => {
        expect(dumped.hostDetached).toEqual(null);
        expect(dumped.depthMinted).toEqual(null);
      });
    });
  });
});

/**
 * .what = blackbox acceptance for `rhx enroll` invoked with NO tty on stdout
 * .why =
 *   - `define.invariant.clone-attendance-is-a-mode-never-a-reach`: a tty decides how a
 *     clone is WATCHED; it must never decide whether a clone can be REACHED. before this
 *     clamp, a no-tty enroll produced a clone with NO socket, so every peer `say` to it
 *     failed — the exact defect a human named as "our acceptance tests should have caught
 *     this already"
 *   - 🔴 the suite WAS exhaustive over the wrong cube. every extant reach case enrolls via
 *     `spawnRhachetCliBackground`, which allocates a real pty — so every axis was walked
 *     with `tty: true` pinned, and the one value that broke was unreachable by construction
 *   - `invokeRhachetCliBinary` is the missing leg: it is a `spawnSync` with piped stdio, so
 *     the child sees `process.stdout.isTTY === undefined`. the instrument already existed;
 *     no case had ever aimed it at this axis
 *
 * .note = a no-tty enroll takes the `async` mode, which re-execs itself as a DETACHED host
 *   and hands its address back on stdout. so this case terminates on its own — it does not
 *   block on a brain that never exits, which is the second half of the same invariant
 *
 * .note = DOGFOOD, the mutations that make it bite:
 *   | mutation | result |
 *   |---|---|
 *   | `isCloneSocketEligible` reads attendance again | 🔴 red — `socketEligible: false` |
 *   | `computeCloneEnrollMode` returns `watch` with no tty | 🔴 red — the caller blocks on a cli that never exits, and the `timeoutMs` cap fires |
 */
describe('rhx enroll with no tty (acceptance)', () => {
  given('[case1] a linked repo + a live stub brain, enrolled with NO tty', () => {
    const dir = genTempDir({ slug: 'enroll-no-tty' });
    const configDir = genTempDir({ slug: 'enroll-no-tty-cfg' });
    let env: Record<string, string>;
    beforeAll(() => {
      setupEnrollFixture({ dir });
      env = {
        PATH: setupRichStubBrainPath({ dir }),
        CLAUDE_CONFIG_DIR: configDir,
      };
    });

    when('[t0] `enroll claude --output json` runs through a piped stdio spawn', () => {
      const run = useThen('it terminates on its own, exit 0', () =>
        // ⚠️ `invokeRhachetCliBinary` is a spawnSync with PIPED stdio — the child's
        //   `process.stdout.isTTY` is undefined, which is precisely the axis value
        //   the pty-based reach suites can never produce
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--as', '@:nottty', '--output', 'json'],
          cwd: dir,
          env,
          timeoutMs: 60_000,
          logOnError: false,
        }),
      );

      // tear the detached host down through the stub's own `exit <code>` contract —
      // an async enroll outlives its caller by design, so a case that leaves one up
      // leaks a live, billed clone onto the host that ran the suite
      afterAll(() => {
        invokeRhachetCliBinary({
          args: ['clone', 'say', '@:nottty', '--what', 'exit 0'],
          cwd: dir,
          env,
          logOnError: false,
        });
      });

      then('the caller is handed the clone address, never a blocked terminal', () => {
        expect(run.status).toEqual(0);
        const handoff = JSON.parse(run.stdout) as {
          serial: string;
          socketEligible: boolean;
        };
        expect(handoff.serial).toMatch(/^[0-9a-f-]{36}$/);
      });

      then('🔴 the clone is REACHABLE — attendance gated no part of it', () => {
        const handoff = JSON.parse(run.stdout) as { socketEligible: boolean };
        expect(handoff.socketEligible).toEqual(true);
      });

      then('🔴 the clone ANSWERS a say — reach is proven, never asserted', () => {
        /**
         * 🔴 .the gap this closes = the row above asserts `socketEligible`, a FLAG the
         *   ENROLLER writes onto its own handoff. it says "i intended a socket", and no
         *   more than that. so a clone whose brain-cli had already EXITED — socket
         *   closed, file unlinked, host loop drained — still satisfied it, and this
         *   suite stayed green while every real `say` to a fresh `--async` clone read
         *   DEAD.
         *
         * ⚠️ .the measured cost of the gap = the whole acceptance tier was green (3606
         *   tests, 2026-09-16) on the same day four consecutive `--async` enrolls each
         *   handed back an address and each was dead within seconds. a flag assertion
         *   cannot catch a dead clone, because the flag is written before the death.
         *
         * ⇒ so this row asserts the one thing intent cannot fake: the clone REPLIES. a
         *   say that returns exit 0 means the socket accepted, the pty took the bytes,
         *   and the brain was alive to be written to
         */
        const said = invokeRhachetCliBinary({
          args: ['clone', 'say', '@:nottty', '--what', 'poke nottty'],
          cwd: dir,
          env,
          logOnError: false,
        });
        expect(said.status).toEqual(0);
        // ⚠️ a bare `/said to|enqueued for/` match is too weak: it admits a tree addressed
        //   to SOME OTHER clone, which is exactly what a serial-collision defect would
        //   render. the harness ties the verdict to THIS clone's address and asserts the
        //   branch's structural tail
        const { serial } = JSON.parse(run.stdout) as { serial: string };
        expectCloneSaySuccessTree({
          stdout: said.stdout,
          serial,
          slug: 'nottty',
        });
        // the masked live vibecheck — a human who reviews this PR sees the shape a real
        // socket + subprocess + stdout write put on a terminal
        expect(
          asCloneSayHeadSnapshotSafe({ stdout: said.stdout }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] `enroll claude --async` with the mode named EXPLICITLY', () => {
      /**
       * 🔴 .the second half of the same gap = [t0] passes no mode flag at all, so the
       *   mode is INFERRED from the absent tty. that path never puts `--watch` or
       *   `--async` on the argv, so it could never exercise the flag-leak class:
       *   `getBrainCliPassthroughArgs` strips every flag enroll consumes off the RAW
       *   argv, and `--watch`/`--async` were absent from its list. a brain cli answers
       *   an unknown option with `error: unknown option '--async'` and EXITS, which
       *   cascades — pty child dies, socket closes and unlinks, detached host's loop
       *   drains, host exits. so the address was handed back and the clone was already
       *   gone (measured 2026-09-17, four clones, one per flag form).
       *
       * ⚠️ .why the explicit form needs its OWN case = an inferred mode and a named
       *   mode reach the same branch by different argv. only the named one puts the
       *   token where the stripper must see it, and that token is the whole defect.
       *   the unit clamp (`invokeEnroll.test.ts`) ties the two lists; this row proves
       *   the tie holds end to end, through a real spawn, at the CLI surface
       */
      const run = useThen(
        'an explicit --async enroll terminates on its own',
        () =>
          invokeRhachetCliBinary({
            args: [
              'enroll',
              'claude',
              '--async',
              '--as',
              '@:asyncflag',
              '--output',
              'json',
            ],
            cwd: dir,
            env,
            timeoutMs: 60_000,
            logOnError: false,
          }),
      );

      afterAll(() => {
        invokeRhachetCliBinary({
          args: ['clone', 'say', '@:asyncflag', '--what', 'exit 0'],
          cwd: dir,
          env,
          logOnError: false,
        });
      });

      then('the caller is handed the clone address, exit 0', () => {
        expect(run.status).toEqual(0);
        const handoff = JSON.parse(run.stdout) as { serial: string };
        expect(handoff.serial).toMatch(/^[0-9a-f-]{36}$/);
      });

      then('🔴 the clone ANSWERS — the explicit flag never reached the brain', () => {
        // the bite: with `--async` absent from BOOLEAN_FLAGS, the stub brain receives
        // it, refuses it, and exits — so this say reads DEAD and the row goes red
        const said = invokeRhachetCliBinary({
          args: ['clone', 'say', '@:asyncflag', '--what', 'poke asyncflag'],
          cwd: dir,
          env,
          logOnError: false,
        });
        expect(said.status).toEqual(0);
        // the same two clamps as [t0]: tie the verdict to THIS clone, then vibecheck the live
        // head render under a mask
        const { serial } = JSON.parse(run.stdout) as { serial: string };
        expectCloneSaySuccessTree({
          stdout: said.stdout,
          serial,
          slug: 'asyncflag',
        });
        expect(
          asCloneSayHeadSnapshotSafe({ stdout: said.stdout }),
        ).toMatchSnapshot();
      });
    });

    when('[t2] `enroll claude --await -p "<prompt>"` — the THIRD mode, stated', () => {
      /**
       * 🔴 .the gap this closes = `await` was DERIVABLE and not STATABLE for a release.
       *   `computeCloneEnrollMode` returned it whenever a print flag rode the passthrough,
       *   so the mode existed, had a name, and had no surface — a caller who wanted *"hand
       *   it this prompt and wait"* had to know that `-p` implies it rather than reach for
       *   rhachet's own word. a settled vocabulary with one value absent from its own
       *   surface teaches the surface rather than the vocabulary.
       *
       * ⚠️ .why the EXPLICIT form needs its own row, beside the inferred one = the same
       *   argument [t1] makes for `--async`. an inferred mode never puts its token on the
       *   argv, so it cannot exercise the strip class: `getBrainCliPassthroughArgs` cuts
       *   every flag enroll consumes off the RAW argv, and a flag absent from that list
       *   reaches the child, which refuses it and exits. so this row proves BOTH that the
       *   mode is askable and that the ask does not poison the child.
       *
       * .the two clamps it ties = the caller gets the child's ANSWER on stdout (never an
       *   enroll banner — the measured l3-lane defect), and the exit code is the child's
       */
      const run = useThen('an explicit --await enroll holds, then returns', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--await', '-p', 'poke awaitflag'],
          cwd: dir,
          env,
          timeoutMs: 60_000,
          logOnError: false,
        }),
      );

      then('the child`s exit code is forwarded, never the enroller`s own', () => {
        expect(run.status).toEqual(0);
      });

      then('🔴 the caller is handed the ANSWER, never an enroll banner', () => {
        // the bite: derive `async` here and this reads the address handoff instead
        expect(run.stdout).toContain('got:poke awaitflag');
        expect(run.stdout).not.toContain('clone enrolled');
      });

      then('🔴 the --await token never reached the brain', () => {
        // the bite: absent from BOOLEAN_FLAGS, the stub answers `unknown option
        // '--await'` and exits 1, so the status row above reddens too
        expect(run.stderr).not.toContain('unknown option');
      });
    });

    when('[t3] two modes stated at once', () => {
      /**
       * 🔴 .the defect this refuses = the prior read was a ternary chain
       *   (`watch ? 'watch' : async ? 'async' : null`), so `--watch --async` returned
       *   `watch`, the second flag VANISHED, and the exit was 0. that is
       *   `define.invariant.an-unknown-flag-is-refused-never-dropped` one grain in — the
       *   flag was RECOGNIZED and then discarded, which costs the caller exactly what a
       *   drop costs and is just as invisible.
       *
       * ⇒ and the cost grew with the axis: two modes have one pair to get wrong, three
       *   have three pairs plus the triple, so a precedence chain hid four asks over one
       */
      const run = useThen('the clash is REFUSED, never resolved', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--watch', '--async'],
          cwd: dir,
          env,
          timeoutMs: 60_000,
          logOnError: false,
        }),
      );

      then('the exit is a caller-fault code, never 0', () => {
        expect(run.status).toEqual(2);
      });

      then('🔴 the refusal NAMES both flags, never merely counts them', () => {
        const rendered = `${run.stdout}${run.stderr}`;
        expect(rendered).toContain('more than one mode');
        expect(rendered).toContain('--watch');
        expect(rendered).toContain('--async');
      });

      then('no clone was stood up — the refusal precedes the spawn', () => {
        expect(`${run.stdout}${run.stderr}`).not.toContain('clone enrolled');
      });
    });
  });
});

/**
 * .what = blackbox acceptance for `rhachet enroll <brain> --reason <text|@stdin>`
 * .why = the wish names enrollment.jsonl as the record of "the history of WHY and
 *   which roles were enrolled" (criteria usecase.11 addendum 6). the reason is
 *   written to that log BEFORE the spawn, so a stub-exit-0 run proves — at the real
 *   CLI surface, spawn-free — that the caller's motive is captured (plain AND piped),
 *   and that an absent reason records as null (a truthful audit, never a fabrication)
 *
 * .note = the reason threads through genCloneOndisk → findsertActorOndisk →
 *   setActorOndiskRolesLog, all of which run before the child spawn, so a stub
 *   `claude` that exits 0 leaves the enrollment.jsonl for a deterministic readout —
 *   the same spawn-free-artifact pattern the `--roles` positive cases use
 */
describe('rhx enroll --reason (acceptance)', () => {
  const setupReasonFixture = (dir: string): string => {
    setupRoleFixtureRepo({ dir });
    invokeRhachetCliBinary({
      args: ['init', '--roles', 'mechanic', 'architect', 'driver'],
      cwd: dir,
    });
    return setupStubBrainPath({ dir });
  };

  given('[case1] a linked repo, `--reason "<text>"` (plain)', () => {
    const dir = genTempDir({ slug: 'enroll-reason-plain' });
    let stubPath: string;
    beforeAll(() => {
      stubPath = setupReasonFixture(dir);
    });

    when('[t0] `enroll claude --reason "nightly cron refresh"` runs', () => {
      const run = useThen('exits 0 (valid enroll, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--reason', 'nightly cron refresh'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the audit log records WHY this enrollment happened', () => {
        expect(run.status).toEqual(0);
        const log = readEnrollmentLog({ dir });
        expect(log.at(-1)!.reason).toEqual('nightly cron refresh');
      });

      then('the full persisted audit line is locked to a snapshot', () => {
        // snapshot the WHOLE jsonl line (schemaVersion, roles, delta, reason),
        // not just the reason field — a field assert cannot catch a widened schema
        // or a lost schemaVersion. the wall-clock `at` is the one varying field, so
        // it is masked; everything else is drift-locked in the pr diff
        expect(readEnrollmentLogRaw({ dir })).toMatchSnapshot();
      });
    });
  });

  given('[case2] a linked repo, `--reason @stdin` (piped motive)', () => {
    const dir = genTempDir({ slug: 'enroll-reason-stdin' });
    let stubPath: string;
    beforeAll(() => {
      stubPath = setupReasonFixture(dir);
    });

    when('[t0] `enroll claude --reason @stdin` with the motive piped in', () => {
      const run = useThen('exits 0 (valid enroll, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--reason', '@stdin'],
          cwd: dir,
          env: { PATH: stubPath },
          stdin: 'payload-heavy motive from a pipe\nwith a second line',
          logOnError: false,
        }),
      );

      then('the piped motive is captured in the audit log (trimmed)', () => {
        expect(run.status).toEqual(0);
        const log = readEnrollmentLog({ dir });
        expect(log.at(-1)!.reason).toEqual(
          'payload-heavy motive from a pipe\nwith a second line',
        );
      });
    });
  });

  given('[case3] a linked repo, a bare enroll with NO `--reason`', () => {
    const dir = genTempDir({ slug: 'enroll-reason-absent' });
    let stubPath: string;
    beforeAll(() => {
      stubPath = setupReasonFixture(dir);
    });

    when('[t0] `enroll claude` runs with no motive', () => {
      const run = useThen('exits 0 (valid enroll, reaches the stub brain)', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the reason records as null — a truthful audit, never a fabrication', () => {
        expect(run.status).toEqual(0);
        const log = readEnrollmentLog({ dir });
        expect(log.at(-1)!.reason).toBeNull();
      });
    });
  });
});

/**
 * .what = blackbox acceptance for the global `--as @:<slug>` collision — a slug
 *   claimed by one actor cannot be re-claimed by a DIFFERENT actor
 * .why = the `.slugs/` index is GLOBAL-unique across actors (criteria usecase.2 /
 *   usecase.5 addressing). the collision was proven only at integration grain
 *   (genCloneOndisk / setCloneSlugIndex); this drives it through the REAL cli and
 *   snapshots the fail-loud error, matching the snapshot discipline its sibling
 *   negative (the uuid-shaped `--as` rejection, case10 t4) already follows.
 *
 * .note = spawn-free-ish: both enrolls run the full path via a stub `claude` (exit
 *   0). enroll 1 (default roleset) bakes a clone and writes `.slugs/foreman`; enroll
 *   2 (a DIFFERENT roleset via `-driver`, so a different actor hash) hits the
 *   collision at genCloneOndisk BEFORE its own spawn — a deterministic fail-loud, no brain
 */
describe('rhx enroll --as slug collision (acceptance)', () => {
  const setupCollisionFixture = (dir: string): string => {
    setupRoleFixtureRepo({ dir });
    invokeRhachetCliBinary({
      args: ['init', '--roles', 'mechanic', 'architect', 'driver'],
      cwd: dir,
    });
    return setupStubBrainPath({ dir });
  };

  given('[case1] `@:foreman` already claimed by the default-roleset actor', () => {
    const dir = genTempDir({ slug: 'enroll-slug-collision' });
    let stubPath: string;
    beforeAll(() => {
      stubPath = setupCollisionFixture(dir);
      // enroll 1: default roleset → actor H1, claims `.slugs/foreman`
      invokeRhachetCliBinary({
        args: ['enroll', 'claude', '--as', '@:foreman'],
        cwd: dir,
        env: { PATH: stubPath },
        logOnError: false,
      });
    });

    when('[t0] a DIFFERENT actor tries `--as @:foreman` (`-driver` roleset)', () => {
      const run = useThen('exits non-zero', () =>
        invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--roles', '-driver', '--as', '@:foreman'],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the second actor is refused — the slug is globally claimed', () => {
        expect(run.status).not.toEqual(0);
        expect(run.stderr).not.toContain('\u0000');
        expect(run.stderr.toLowerCase()).toContain(
          'already claimed by a different actor',
        );
        expect(run.stderr).toContain('foreman');
        // the fix names the two ways forward: a new slug, or reach the extant clone
        expect(run.stderr).toContain('--as @:<slug>');
      });

      then('the collision error is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] the same collision under `--output json` (the machine twin)', () => {
      // a supervisor/cron that bakes with `--as @:<slug> --output json` must read a
      // global slug collision as a structured error field, symmetric with the talk
      // verbs — NOT scrape the human tree (usecase.11 addendum 4, second scenario).
      // `.slugs/foreman` is still owned by the default-roleset actor from setup, so
      // the `-driver` actor is refused again, deterministically
      const run = useThen('exits non-zero with a machine shape', () =>
        invokeRhachetCliBinary({
          args: [
            'enroll',
            'claude',
            '--roles',
            '-driver',
            '--as',
            '@:foreman',
            '--output',
            'json',
          ],
          cwd: dir,
          env: { PATH: stubPath },
          logOnError: false,
        }),
      );

      then('the collision is a parseable structured error, not prose', () => {
        expect(run.status).toEqual(2);
        expect(run.stderr).not.toContain('✋');
        const parsed = JSON.parse(run.stderr) as {
          class: string;
          message: string;
        };
        expect(parsed.class).toEqual('ConstraintError');
        expect(parsed.message.toLowerCase()).toContain(
          'already claimed by a different actor',
        );
      });

      then('the collision json error shape is locked (machine contract)', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });
  });

});

/**
 * .what = the argv a real enroll hands the brain cli, read at the far end of the spawn
 * .why = rhachet owns the boot context: every clone spawns with `--system-prompt-file
 *   <its clone boot's boot.md>` (the actor's boot bytes at spawn, kept per clone under
 *   `clones/serial=<serial>/boot/`), so the vendor default prompt is gone and the corpus is the system
 *   prompt, where the prompt cache shares it across sessions. this clamps that the pair
 *   survives every layer between the argv builder and the cli, that no other prompt flag
 *   rides beside it, and that a passthrough cannot fork it
 */
describe('rhx enroll owns the system prompt (acceptance)', () => {
  given('[case1] a linked repo whose `claude` records the argv it is spawned with', () => {
    const dir = genTempDir({ slug: 'enroll-system-prompt' });
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      invokeRhachetCliBinary({
        args: ['init', '--roles', 'mechanic', 'architect', 'driver'],
        cwd: dir,
      });
      return setupArgvRecorderBrainPath({ dir });
    });

    when('[t0] `enroll claude` (no passthrough)', () => {
      const argv = useThen('exits 0 and the stub records the spawn', async () => {
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
        expect(run.status).toEqual(0);
        return { list: await readRecordedBrainArgv({ recordPath: scene.recordPath }) };
      });

      then('`--system-prompt-file` is followed by the clone boot the clone spawns on', () => {
        const index = argv.list.indexOf('--system-prompt-file');
        expect(index).toBeGreaterThan(-1);
        expect(argv.list[index + 1]).toMatch(
          /\.agent\/\.actors\/actor\.via\.(repo|hash)=[^/]+\/clones\/serial=[0-9a-f-]{36}\/boot\/boot\.md$/,
        );
      });

      then('the boot file it names holds the actor rendered corpus, byte for byte', () => {
        const index = argv.list.indexOf('--system-prompt-file');
        const bootMdPath = argv.list[index + 1]!;
        const actorBootMdPath = join(
          dirname(dirname(dirname(dirname(bootMdPath)))),
          'brain',
          '.claude',
          'boot.md',
        );
        expect(readFileSync(bootMdPath, 'utf8')).toContain('<brief.');
        expect(readFileSync(bootMdPath, 'utf8')).toEqual(
          readFileSync(actorBootMdPath, 'utf8'),
        );
      });

      then('`--add-dir` names that clone boot dir, where the drift rides', () => {
        const index = argv.list.indexOf('--add-dir');
        const bootMdPath = argv.list[argv.list.indexOf('--system-prompt-file') + 1]!;
        expect(argv.list[index + 1]).toEqual(dirname(bootMdPath));
        expect(readFileSync(join(dirname(bootMdPath), 'CLAUDE.md'), 'utf8')).toEqual('');
      });

      then('`--system-prompt-file` appears exactly once', () => {
        expect(argv.list.filter((arg) => arg === '--system-prompt-file')).toHaveLength(1);
      });

      then('no other flag touches the system prompt', () => {
        for (const flag of [
          '--system-prompt',
          '--append-system-prompt',
          '--append-system-prompt-file',
          '--exclude-dynamic-system-prompt-sections',
        ])
          expect(argv.list).not.toContain(flag);
      });

      then('the prefix is exact: config source, config, the drift dir, then the boot file', () => {
        expect(argv.list.slice(0, 2)).toEqual(['--setting-sources', 'user']);
        expect(argv.list[2]).toEqual('--settings');
        expect(argv.list[3]).toMatch(
          /\.agent\/\.actors\/actor\.via\.(repo|hash)=[^/]+\/brain\/\.claude\/settings\.of\.repo\.json$/,
        );
        expect(argv.list[4]).toEqual('--add-dir');
        expect(argv.list[6]).toEqual('--system-prompt-file');
        expect(argv.list).toHaveLength(8);
      });

      then('the clone boot dir is named by the clone serial', () => {
        expect(argv.list[5]).toMatch(/\/clones\/serial=[0-9a-f-]{36}\/boot$/);
      });

      then('the recorded argv is locked to a snapshot', () => {
        // mask the clone serial: it is fresh on every spawn, which the serial case above guards
        expect(
          argv.list.map((arg) =>
            arg === ''
              ? '<empty>'
              : maskTempDirBothNames({ text: arg, dir }).replace(
                  /serial=[0-9a-f-]{36}/g,
                  'serial=$SERIAL',
                ),
          ),
        ).toMatchSnapshot();
      });
    });

    when('[t1] `enroll claude --model haiku --append-system-prompt <text>` (passthrough)', () => {
      const argv = useThen('exits 0 and the stub records the spawn', async () => {
        // clear [t0]'s record first, so the wait below can only see this spawn's argv
        rmSync(scene.recordPath, { force: true });
        const run = invokeRhachetCliBinary({
          args: [
            'enroll',
            'claude',
            '--model',
            'haiku',
            '--append-system-prompt',
            'be brief',
          ],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
        expect(run.status).toEqual(0);
        return { list: await readRecordedBrainArgv({ recordPath: scene.recordPath }) };
      });

      then('the boot file still leads, and the passthrough follows it in order', () => {
        expect(argv.list[4]).toEqual('--add-dir');
        expect(argv.list[6]).toEqual('--system-prompt-file');
        expect(argv.list[7]).toMatch(
          /\.agent\/\.actors\/actor\.via\.(repo|hash)=[^/]+\/clones\/serial=[0-9a-f-]{36}\/boot\/boot\.md$/,
        );
        expect(argv.list).toHaveLength(12);
        expect(argv.list.slice(8)).toEqual([
          '--model',
          'haiku',
          '--append-system-prompt',
          'be brief',
        ]);
      });
    });

    when('[t2] `enroll claude --system-prompt <text>` (a passthrough override)', () => {
      const run = useThen('exits 2 — a constraint', () => {
        rmSync(scene.recordPath, { force: true });
        return invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--system-prompt', 'you are a pirate'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
      });

      then('it refuses with exit 2', () => {
        expect(run.status).toEqual(2);
      });

      then('the brain cli is never spawned', () => {
        expect(existsSync(scene.recordPath)).toBe(false);
      });

      then('stderr names the owned slot and the additive flag to use', () => {
        expect(run.stderr).toContain('enroll owns the system prompt');
        expect(run.stderr).toContain('--append-system-prompt');
      });

      then('the refusal is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] `enroll claude --system-prompt-file=<path>` (the file form, inline)', () => {
      const run = useThen('exits 2 — a constraint', () => {
        rmSync(scene.recordPath, { force: true });
        return invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--system-prompt-file=./prompt.md'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
      });

      then('it refuses with exit 2 and never spawns', () => {
        expect(run.status).toEqual(2);
        expect(existsSync(scene.recordPath)).toBe(false);
      });

      then('stderr names the owned slot, as for the spaced form', () => {
        expect(run.stderr).toContain('enroll owns the system prompt');
        expect(run.stderr).toContain('--append-system-prompt');
      });

      then('the refusal is locked to a snapshot', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t4] `enroll claude --system-prompt <text> --output json` (the machine channel)', () => {
      const run = useThen('exits 2 — a constraint', () => {
        rmSync(scene.recordPath, { force: true });
        return invokeRhachetCliBinary({
          args: [
            'enroll',
            'claude',
            '--output',
            'json',
            '--system-prompt',
            'you are a pirate',
          ],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
      });

      then('it refuses with exit 2 and never spawns', () => {
        expect(run.status).toEqual(2);
        expect(existsSync(scene.recordPath)).toBe(false);
      });

      then('the refusal is a parseable constraint that names the override, not prose', () => {
        expect(run.stderr).not.toContain('✋');
        const parsed = JSON.parse(run.stderr) as {
          class: string;
          message: string;
          metadata: { overrides: string[] };
        };
        expect(parsed.class).toEqual('ConstraintError');
        expect(parsed.message).toContain('enroll owns the system prompt');
        expect(parsed.metadata.overrides).toEqual(['--system-prompt']);
      });

      then('the json refusal a machine parses is locked', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    /**
     * .why = a resume replays the system prompt its session first recorded, so no clone boot names
     *   the boot it holds: the clone must never be told it holds the current boot
     */
    when('[t5] `enroll claude --resume <session>` (a resume)', () => {
      const result = useThen('exits 0 and the stub records the spawn', async () => {
        rmSync(scene.recordPath, { force: true });
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude', '--resume', 'a1b2c3d4'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
        expect(run.status).toEqual(0);
        return {
          run,
          list: await readRecordedBrainArgv({ recordPath: scene.recordPath }),
        };
      });

      then('stderr says rhachet has no copy of the boot, and names the reboot', () => {
        expect(result.run.stderr).toContain(
          '🟡 a resumed clone keeps the boot of its first session, and rhachet has no copy of that boot, so no boot change reaches it; reboot to load the current boot',
        );
      });

      then('no clone boot is named: no `--add-dir`, the boot file is the actor boot', () => {
        expect(result.list).not.toContain('--add-dir');
        expect(result.list).toContain('--resume');
        expect(result.list[result.list.indexOf('--system-prompt-file') + 1]).toMatch(
          /\/brain\/\.claude\/boot\.md$/,
        );
      });

      then('the resumed clone has no clone boot dir, so it reads as unrecorded', () => {
        const actorsDir = join(dir, '.agent', '.actors');
        const cloneDirs = readdirSync(actorsDir)
          .filter((name) => name.startsWith('actor.via.'))
          .flatMap((actor) => {
            const clonesDir = join(actorsDir, actor, 'clones');
            if (!existsSync(clonesDir)) return [];
            return readdirSync(clonesDir)
              .filter((name) => name.startsWith('serial='))
              .map((name) => join(clonesDir, name));
          });
        const unrecorded = cloneDirs.filter(
          (cloneDir) => !existsSync(join(cloneDir, 'boot')),
        );
        expect(unrecorded.length).toBeGreaterThanOrEqual(1);
      });

      then('a later `rhx init` exits 0: a resume holds no drift to fault', () => {
        const run = invokeRhachetCliBinary({
          args: ['init', '--hooks'],
          cwd: dir,
          logOnError: false,
        });
        expect(run.status).toEqual(0);
      });
    });

    when('[t5b] `enroll claude --resume <session>` from a human at a terminal (a pty)', () => {
      const attended = useThen('the attended enroll exits 0 once the brain exits', async () => {
        // a pty makes the enroll take the attended tree path, which prints its own resume line
        const handle = spawnRhachetCliBackground({
          args: ['enroll', 'claude', '--resume', 'a1b2c3d4'],
          cwd: dir,
          env: { PATH: scene.path },
        });
        try {
          const code = await handle.waitForExit({ timeoutMs: 60_000 });
          return { code, output: handle.getOutput() };
        } finally {
          await handle.kill();
        }
      });

      then('exits 0', () => {
        expect(attended.code).toEqual(0);
      });

      then('the human reads the resume line, once', () => {
        const resumeLines = attended.output
          .split(/\r?\n/)
          .filter((line) => line.includes('a resumed clone keeps the boot'));
        expect(resumeLines).toHaveLength(1);
        expect(resumeLines[0]!.trim()).toMatchSnapshot();
      });

      then('the human reads no booted line: a resume has no recorded boot', () => {
        expect(attended.output).not.toContain('booted on the current boot');
      });
    });

    when('[t5c] `enroll claude` from a human at a terminal (a pty), no resume', () => {
      const attended = useThen('the attended enroll exits 0 once the brain exits', async () => {
        const handle = spawnRhachetCliBackground({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: scene.path },
        });
        try {
          const code = await handle.waitForExit({ timeoutMs: 60_000 });
          return { code, output: handle.getOutput() };
        } finally {
          await handle.kill();
        }
      });

      then('exits 0', () => {
        expect(attended.code).toEqual(0);
      });

      then('the human reads the hash the clone booted on, once', () => {
        const bootedLines = attended.output
          .split(/\r?\n/)
          .filter((line) => line.includes('booted on the current boot'));
        expect(bootedLines).toHaveLength(1);
        expect(bootedLines[0]).toMatch(/booted on the current boot \([0-9a-f]{16}\)/);
        expect(bootedLines[0]).toContain('rhx clone boot version');
      });
    });
  });

  /**
   * .what = a boot edit reaches the next spawn whole, and a live clone as its drift
   * .why = inventory case 11: after `rhx init` re-renders an actor's boot, each clone spawned
   *   later boots the new bytes, with no new actor dir; a clone already up keeps its spawn
   *   bytes as its system prompt, and the edit lands in the drift `CLAUDE.md` beside them,
   *   which its next compaction reads (`--add-dir`)
   * .note = whether the brain cli re-reads that drift at `/compact` is a brain-cli fact; the
   *   journey [t4] and `rhx boot.compact.probe --door add-dir` hold it
   */
  given('[case2] a repo brief that boots whole, edited between two spawns', () => {
    const dir = genTempDir({ slug: 'enroll-boot-edit' });
    const briefsDir = join(dir, '.agent', 'repo=.this', 'role=any', 'briefs');
    const briefPath = join(briefsDir, 'about-the-surf.md');
    const asActorDirs = () =>
      readdirSync(join(dir, '.agent', '.actors')).filter((name) =>
        name.startsWith('actor.via.'),
      );
    const scene = useBeforeAll(async () => {
      setupRoleFixtureRepo({ dir });
      invokeRhachetCliBinary({ args: ['init', '--roles', 'mechanic'], cwd: dir });
      mkdirSync(briefsDir, { recursive: true });
      writeFileSync(briefPath, '# the surf\n\nsentinel=SWELL_BEFORE_EDIT\n');
      writeFileSync(
        join(dir, '.agent', 'repo=.this', 'role=any', 'boot.yml'),
        ['always:', '  briefs:', '    say:', '      - briefs/about-the-surf.md', ''].join(
          '\n',
        ),
      );
      return setupArgvRecorderBrainPath({ dir });
    });
    const asBootMdPathOf = (list: string[]): string =>
      list[list.indexOf('--system-prompt-file') + 1]!;

    when('[t0] a clone spawns, then the brief is edited and `rhx init --hooks` runs', () => {
      const before = useThen('the first spawn records its boot file', async () => {
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
        expect(run.status).toEqual(0);
        const list = await readRecordedBrainArgv({ recordPath: scene.recordPath });
        return {
          bootMdPath: asBootMdPathOf(list),
          bootMdContent: readFileSync(asBootMdPathOf(list), 'utf8'),
          actorDirs: asActorDirs(),
        };
      });

      const edited = useThen('init re-renders after the edit', () => {
        writeFileSync(briefPath, '# the surf\n\nsentinel=SWELL_AFTER_EDIT\n');
        return invokeRhachetCliBinary({
          args: ['init', '--hooks'],
          cwd: dir,
          logOnError: false,
        });
      });

      const readers = useThen('the drift readers name the first spawn, by its own serial', () => {
        // the chain from a real spawn: its clone boot, its meta, and the serial its hook inherits
        const actorDir = dirname(dirname(dirname(dirname(before.bootMdPath))));
        const serials = readdirSync(join(actorDir, 'clones'))
          .map(String)
          .filter((name) => name.startsWith('serial='))
          .map((name) => name.slice('serial='.length));
        expect(serials).toHaveLength(1);
        const serial = serials[0]!;
        const inspect = invokeRhachetCliBinary({
          args: ['clone', 'boot', 'drift', '--of', `@:${serial}`],
          cwd: dir,
          logOnError: false,
        });
        const hook = invokeRhachetCliBinary({
          args: ['roles', 'cost', '--all', '--when', 'hook.onStop'],
          cwd: dir,
          env: { RHACHET_CLONE_SERIAL: serial },
          logOnError: false,
        });
        const meta = JSON.parse(
          readFileSync(join(dirname(before.bootMdPath), 'boot.meta.json'), 'utf8'),
        ) as { booted: { hash: string } };
        return {
          inspect,
          hook,
          serial,
          cloneDirName: basename(dirname(dirname(before.bootMdPath))),
          bootedHash: meta.booted.hash,
        };
      });

      const after = useThen('the next spawn records its boot file', async () => {
        rmSync(scene.recordPath, { force: true });
        const run = invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
        expect(run.status).toEqual(0);
        const list = await readRecordedBrainArgv({ recordPath: scene.recordPath });
        return { bootMdPath: asBootMdPathOf(list), actorDirs: asActorDirs() };
      });

      then('the first clone booted the brief as it stood', () => {
        expect(before.bootMdContent).toContain('sentinel=SWELL_BEFORE_EDIT');
      });

      then('init exits 0', () => {
        expect(edited.status).toEqual(0);
      });

      then('init tells the editor the live clone gets the edit, at its next compaction', () => {
        // case=6: the editor asks "do my live clones get this?", and init answers in its drift branch
        const driftLines = edited.stdout
          .split('\n')
          .filter((line) => /─ drift$|drift file updated/.test(line));
        expect(driftLines.join('\n')).toContain(
          '1 clone had its drift file updated to this boot; it loads that file at its next compaction',
        );
        expect(driftLines).toMatchSnapshot();
      });

      then('the first clone boot is the clone own, keyed by its serial', () => {
        expect(readers.cloneDirName).toEqual(`serial=${readers.serial}`);
      });

      then('--of reads the first clone on the boot its meta names, under the threshold', () => {
        expect(readers.inspect.status).toEqual(0);
        expect(readers.inspect.stdout).toContain(`booted on = ${readers.bootedHash}`);
        expect(readers.inspect.stdout).toMatch(/drift = [0-9a-f]{16}/);
        expect(readers.inspect.stdout).toContain('under the 200 line threshold');
      });

      then('the hook, with the serial the spawn recorded, exits 0 silent under the threshold', () => {
        expect(readers.hook.status).toEqual(0);
        expect(readers.hook.stdout).toEqual('');
        expect(readers.hook.stderr).toEqual('');
      });

      then('the boot the first spawn read is kept as it was: its system prompt is never rewritten', () => {
        const content = readFileSync(before.bootMdPath, 'utf8');
        expect(content).toEqual(before.bootMdContent);
      });

      then('the drift beside the first clone boot now carries the edit, for its next compaction', () => {
        const drift = readFileSync(join(dirname(before.bootMdPath), 'CLAUDE.md'), 'utf8');
        expect(drift).toContain('sentinel=SWELL_AFTER_EDIT');
        expect(drift).toMatch(/\ndrift = [0-9a-f]{16}\n/);
      });

      then('the next spawn reads its own clone boot, which holds the edit whole', () => {
        expect(after.bootMdPath).not.toEqual(before.bootMdPath);
        const content = readFileSync(after.bootMdPath, 'utf8');
        expect(content).toContain('sentinel=SWELL_AFTER_EDIT');
        expect(content).not.toContain('sentinel=SWELL_BEFORE_EDIT');
        expect(readFileSync(join(dirname(after.bootMdPath), 'CLAUDE.md'), 'utf8')).toEqual('');
      });

      then('no new actor dir: the edit changed the content, not the actor', () => {
        expect(after.actorDirs).toEqual(before.actorDirs);
      });
    });

    when('[t1] the live clone boots cannot take their drift, then the brief is edited and a clone spawns', () => {
      // every clone boot so far is locked: its dir and its drift file are read-only, so the
      //   enroll's drift sweep meets a filesystem fault on each
      const locked = useBeforeAll(async () => {
        if (process.getuid?.() === 0)
          throw new ConstraintError('this case needs a non-root runner', {
            hint: 'root ignores the read-only mode the case sets; run the acceptance suite as a regular user',
          });
        const spawnDirs = readdirSync(join(dir, '.agent', '.actors'))
          .filter((name) => name.startsWith('actor.via.'))
          .flatMap((actor) => {
            const clonesDir = join(dir, '.agent', '.actors', actor, 'clones');
            if (!existsSync(clonesDir)) return [];
            return readdirSync(clonesDir)
              .filter((name) => String(name).startsWith('serial='))
              .map((name) => join(clonesDir, String(name), 'boot'))
              .filter((bootDir) => existsSync(join(bootDir, 'boot.meta.json')));
          });
        for (const spawnDir of spawnDirs) {
          chmodSync(join(spawnDir, 'CLAUDE.md'), 0o400);
          chmodSync(spawnDir, 0o500);
        }
        writeFileSync(briefPath, '# the surf\n\nsentinel=SWELL_AFTER_LOCK\n');
        return { spawnDirs };
      });
      afterAll(() => {
        for (const spawnDir of locked.spawnDirs) {
          chmodSync(spawnDir, 0o700);
          chmodSync(join(spawnDir, 'CLAUDE.md'), 0o600);
        }
      });

      const run = useBeforeAll(async () => {
        rmSync(scene.recordPath, { force: true });
        return invokeRhachetCliBinary({
          args: ['enroll', 'claude'],
          cwd: dir,
          env: { PATH: scene.path },
          logOnError: false,
        });
      });

      then('the enroll still spawns its clone, exit 0', async () => {
        expect(run.status).toEqual(0);
        const list = await readRecordedBrainArgv({ recordPath: scene.recordPath });
        expect(readFileSync(asBootMdPathOf(list), 'utf8')).toContain(
          'sentinel=SWELL_AFTER_LOCK',
        );
      });

      then('the drift fault is said aloud on stderr, with the fix', () => {
        expect(run.stderr).toContain('🟡 a boot drift was not written');
        expect(run.stderr).toContain('live clones keep a stale drift');
        expect(run.stderr).toContain('to fix, run `rhx init`');
        expect(run.stdout).not.toContain('a boot drift was not written');
      });

      then('the fault block matches snapshot', () => {
        const faultLines = run.stderr
          .split('\n')
          .filter((line) => /boot drift was not written|drift not written|to fix, run `rhx init`/.test(line));
        expect(faultLines.length).toBeGreaterThanOrEqual(3);
        // each distinct serial masks to its own token, by order of first sight, so two
        //   clones never snap as one row twice
        const serialsSeen = [
          ...new Set(faultLines.join('\n').match(/serial=[0-9a-f-]{36}/g) ?? []),
        ];
        expect(serialsSeen).toHaveLength(2);
        expect(
          maskTempPaths(
            asSnapshotSafe(
              faultLines
                .join('\n')
                .replace(
                  /serial=[0-9a-f-]{36}/g,
                  (serial) => `serial=$SERIAL${serialsSeen.indexOf(serial) + 1}`,
                ),
            ),
          ),
        ).toMatchSnapshot();
      });
    });
  });
});

/**
 * .what = a bare `rhx enroll --help` (no brain named) must render enroll's OWN
 *   usage — its flags stay discoverable (rule.require.help-on-demand)
 * .why = enroll disables the built-in --help so `enroll <brain> --help` forwards
 *   to the brain (the wish's passthrough mandate). that would leave a bare
 *   `enroll --help` a dead end, so the no-brain case renders enroll help instead.
 *   this clamps that fix: a human who explores enroll learns its flags, no source
 */
describe('rhx enroll --help (acceptance)', () => {
  given('[case1] a bare `enroll --help` with NO brain', () => {
    const dir = genTempDir({ slug: 'enroll-help' });

    when('[t0] the human asks for help without a brain', () => {
      const run = useThen('exits 0', () =>
        invokeRhachetCliBinary({
          args: ['enroll', '--help'],
          cwd: dir,
          logOnError: false,
        }),
      );

      then('enroll renders its own usage + every registered flag', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).toContain('--brain');
        expect(run.stdout).toContain('--roles');
        expect(run.stdout).toContain('--as');
        expect(run.stdout).toContain('--no-socket');
        expect(run.stdout).toContain('--reason');
        expect(run.stdout).toContain('--output');
        expect(run.stdout).toContain('--watch');
        expect(run.stdout).toContain('--async');
        expect(run.stdout).toContain('--await');
      });

      then('the help names the bare-delta alias of --roles', () => {
        // inventory.of=requirements.case=4: `rhx enroll claude -driver` ≡ `--roles -driver`
        expect(run.stdout).toContain('rhx enroll claude -driver ≡ --roles -driver');
      });

      then('the help format is locked (visual spot-check)', () => {
        expect(asSnapshotSafe(run.stdout)).toMatchSnapshot();
      });
    });
  });
});

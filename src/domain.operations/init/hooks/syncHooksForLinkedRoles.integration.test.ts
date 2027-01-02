import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleErrnoError } from '@src/.test/assets/genSampleErrnoError';
import { ContextCli } from '@src/domain.objects/ContextCli';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { syncHooksForLinkedRoles } from './syncHooksForLinkedRoles';

/**
 * .mock = the orchestrator's leaf collaborators: role discovery, the prune, the per-brain sync,
 *         the actor read, and the per-actor settings derivation
 * .why = each case proves how the orchestrator collects and reports ONE kind of leaf fault — a
 *        failed brain sync, a broken role config, an actor derivation that rejects with an
 *        Error, with a non-Error, or with a code defect. a real leaf cannot be made to raise a
 *        rejected non-Error or a TypeError on demand, so the fault is injected at the leaf and
 *        everything around it (the real cwd, `detectBrainReplsInRepo`, the report emitters)
 *        runs for real
 * .real = `invokeInit.integration` and the `init.hooks` acceptance suite drive these same paths
 *         through the real collaborators, with no mock at all
 */
jest.mock('@src/domain.operations/brains/getLinkedRolesWithHooks');
jest.mock('@src/domain.operations/brains/pruneOrphanedRoleHooksFromAllBrains');
jest.mock('@src/domain.operations/brains/syncAllRoleHooksIntoEachBrainRepl');
jest.mock('@src/domain.operations/actor/enrolled/getAllActorsOndisk', () => ({
  getAllActorsOndisk: jest.fn(() => []),
}));
jest.mock('@src/domain.operations/enroll/genBrainCliConfigArtifact');

import { ActorOndisk } from '@src/domain.objects/ActorOndisk';
import { BrainHook } from '@src/domain.objects/BrainHook';
import { getAllActorsOndisk } from '@src/domain.operations/actor/enrolled/getAllActorsOndisk';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getOneHookDispatchRuleOfBrainHook } from '@src/domain.operations/brains/dispatch/getOneHookDispatchRuleOfBrainHook';
import { setHookDispatchManifest } from '@src/domain.operations/brains/dispatch/setHookDispatchManifest';
import { getLinkedRolesWithHooks } from '@src/domain.operations/brains/getLinkedRolesWithHooks';
import { pruneOrphanedRoleHooksFromAllBrains } from '@src/domain.operations/brains/pruneOrphanedRoleHooksFromAllBrains';
import { syncAllRoleHooksIntoEachBrainRepl } from '@src/domain.operations/brains/syncAllRoleHooksIntoEachBrainRepl';
import { genBrainCliConfigArtifact } from '@src/domain.operations/enroll/genBrainCliConfigArtifact';

const mockGetAllActorsOndisk = getAllActorsOndisk as jest.Mock;
const mockGenBrainCliConfigArtifact = genBrainCliConfigArtifact as jest.Mock;
const mockGetLinkedRolesWithHooks = getLinkedRolesWithHooks as jest.Mock;
const mockPruneOrphanedRoleHooksFromAllBrains =
  pruneOrphanedRoleHooksFromAllBrains as jest.Mock;
const mockSyncAllRoleHooksIntoEachBrainRepl =
  syncAllRoleHooksIntoEachBrainRepl as jest.Mock;

/**
 * .what = captures console.log output so the operator summary lines can be
 *   asserted (the orchestrator reports via console.log)
 * .note = returns the logic's result beside the output, so a caller needs no outer binding
 */
const captureConsoleOutput = async <T>(input: {
  logic: () => Promise<T>;
}): Promise<{ output: string; result: T }> => {
  // .note = deliberate mutation — a local log buffer swapped in for the duration
  //   of the call and restored in `finally`; scoped to this helper, never leaks
  const logs: string[] = [];
  const originalLog = console.log;
  console.log = (...args: unknown[]) => logs.push(args.join(' '));
  try {
    const result = await input.logic();
    return { output: logs.join('\n'), result };
  } finally {
    console.log = originalLog;
  }
};

/**
 * .what = the two loud error paths of syncHooksForLinkedRoles — the operator
 *   summary a human reads when a hook sync FAILS, and when role DISCOVERY fails
 * .why = restores the coverage the deleted syncHooksForLinkedRoles.test.ts held
 *   for these paths (rule.require.clamp-edge-cases). the leaf error CONSTRUCTION
 *   is tested one layer down, but the orchestrator's own error-collection +
 *   `💥 N hook sync error(s)` summary was left unguarded — a regression that
 *   dropped the summary (a silent failure) would go undetected. the actor read
 *   returns [] until a case names the actors it needs
 */
describe('syncHooksForLinkedRoles (error paths)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  given('[case1] a role whose hook sync FAILS', () => {
    const scene = useBeforeAll(async () => {
      // the actor read is mocked to [] by default, so only the repo actor sync runs
      const dir = genTempDir({ slug: 'sync-hooks-err' });
      mockGetLinkedRolesWithHooks.mockResolvedValue({
        bans: [],
        roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
        errors: [],
      });
      mockPruneOrphanedRoleHooksFromAllBrains.mockResolvedValue({
        removed: [],
      });
      mockSyncAllRoleHooksIntoEachBrainRepl.mockResolvedValue({
        applied: [],
        errors: [
          {
            role: { slug: 'mechanic', repo: 'ehmpathy' },
            brain: 'unknown-brain',
            error: new MalfunctionError('no adapter found'),
          },
        ],
      });

      const context = new ContextCli({ cwd: dir, gitroot: dir });
      const { output, result } = await captureConsoleOutput({
        logic: () => syncHooksForLinkedRoles({}, context),
      });
      return { output, errors: result.errors };
    });

    when('[t0] sync is executed', () => {
      then('the sync error is collected into the returned errors', () => {
        expect(scene.errors).toHaveLength(1);
        expect(scene.errors[0]?.source).toContain('sync:ehmpathy/mechanic');
        expect(scene.errors[0]?.error.message).toContain('no adapter found');
      });

      then('the per-error line names the role, brain, class, and cause', () => {
        // 🚨 the CLASS token is the assertion that earns its keep: a glyph alone cannot be
        //   grepped, and a literal class would assert a verdict this site never read. the
        //   row leads with the neutral `✗` marker and the class is read off the error
        //   (`rule.require.unabridged-error-prefix`)
        expect(scene.output).toContain(
          '✗ ehmpathy/mechanic → unknown-brain: 💥 MalfunctionError: no adapter found',
        );
      });

      then('the operator sees the loud `1 hook sync error` summary', () => {
        // the one header syncHooksForLinkedRoles owns for a fault set, printed once
        expect(scene.output).toContain(
          '💥 MalfunctionError: 1 hook sync error — role hooks may be uninstalled',
        );
        expect(scene.output.split('hook sync error')).toHaveLength(2);
      });
    });
  });

  given('[case2] a role DISCOVERY error (a broken role config)', () => {
    const scene = useBeforeAll(async () => {
      // the actor read is mocked to [] by default
      const dir = genTempDir({ slug: 'sync-hooks-discover-err' });
      mockGetLinkedRolesWithHooks.mockResolvedValue({
        bans: [],
        roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
        errors: [
          {
            repoSlug: 'broken-repo',
            roleSlug: 'broken-role',
            phase: 'use' as const,
            error: new ConstraintError('failed to parse role config'),
          },
        ],
      });
      mockPruneOrphanedRoleHooksFromAllBrains.mockResolvedValue({
        removed: [],
      });
      mockSyncAllRoleHooksIntoEachBrainRepl.mockResolvedValue({
        applied: [
          {
            role: { slug: 'mechanic', repo: 'ehmpathy' },
            brain: 'claude-code',
            hooks: { created: [], updated: [], deleted: [], unchanged: [] },
          },
        ],
        errors: [],
      });

      const context = new ContextCli({ cwd: dir, gitroot: dir });
      const { output, result } = await captureConsoleOutput({
        logic: () => syncHooksForLinkedRoles({}, context),
      });
      return { output, errors: result.errors };
    });

    when('[t0] sync is executed', () => {
      then('the discovery error is collected into the returned errors', () => {
        expect(scene.errors).toHaveLength(1);
        expect(scene.errors[0]?.source).toContain(
          'discover:broken-repo/broken-role',
        );
      });

      then(
        'the discovery-error line surfaces the phase tag to the operator',
        () => {
          expect(scene.output).toContain('broken-repo/broken-role [use]');
        },
      );

      then(
        'the discovery-error line names the class, not a glyph alone',
        () => {
          // the same clamp the sync row carries — a phase tag says WHICH layer faulted, the
          // class token says WHAT was raised there, and only the pair is actionable
          expect(scene.output).toContain(
            '✗ broken-repo/broken-role [use]\n      └─ ✋ ConstraintError: failed to parse role config',
          );
        },
      );

      then('the last line names that role alone, since the rest bind', () => {
        expect(scene.output).toContain(
          '💥 MalfunctionError: 1 hook sync error — no hook of broken-repo/broken-role is installed',
        );
        expect(scene.output).not.toContain('role hooks may be uninstalled');
      });
    });
  });

  /**
   * .what = the PER-ACTOR fault sources — each is printed and aggregated, never dropped
   * .why = `invokeInit.ts` sets the exit code from `errors.length` and prints none of them,
   *   so a fault this operation drops is a fault no caller ever reports
   */
  given('[case3] an enrolled actor whose settings derivation FAILS', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'sync-hooks-actor-err' });
      mockGetLinkedRolesWithHooks.mockResolvedValue({
        bans: [],
        roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
        errors: [],
      });
      mockPruneOrphanedRoleHooksFromAllBrains.mockResolvedValue({
        removed: [],
      });
      mockSyncAllRoleHooksIntoEachBrainRepl.mockResolvedValue({
        applied: [],
        errors: [],
      });
      mockGetAllActorsOndisk.mockReturnValue([
        new ActorOndisk({
          repoPath: dir,
          exid: 'hash=051970ec',
          brain: 'claude',
          roles: ['mechanic'],
        }),
      ]);
      mockGenBrainCliConfigArtifact.mockRejectedValue(
        new Error('EACCES: permission denied'),
      );

      const context = new ContextCli({ cwd: dir, gitroot: dir });
      const { output, result } = await captureConsoleOutput({
        logic: () => syncHooksForLinkedRoles({}, context),
      });
      return { output, errors: result.errors, broke: result.broke };
    });

    when('[t0] sync is executed', () => {
      then('it is handed on, for the next stop to tell', () => {
        expect(scene.broke.flatMap((one) => one.step)).toEqual([
          'the hooks of hash=051970ec',
        ]);
      });

      then('the actor fault is collected into the returned errors', () => {
        expect(scene.errors).toHaveLength(1);
        expect(scene.errors[0]?.source).toEqual('sync:actor=hash=051970ec');
      });

      then('the actor row reads as a fault, never a quiet no-op', () => {
        // the row takes the brain rows' shape: a `✗` marker and the class read off the error
        const lines = scene.output.split('\n');
        const actorAt = lines.indexOf('🧢 apply hooks to enrolled actors...');
        expect(actorAt).toBeGreaterThan(-1);
        expect(lines[actorAt + 1]).toEqual(
          '   └─ ✗ hash=051970ec: Error: EACCES: permission denied',
        );
      });
    });
  });

  given(
    '[case4] an enrolled actor whose derivation rejects a non-Error',
    () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'sync-hooks-actor-nonerror' });
        mockGetLinkedRolesWithHooks.mockResolvedValue({
          bans: [],
          roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
          errors: [],
        });
        mockPruneOrphanedRoleHooksFromAllBrains.mockResolvedValue({
          removed: [],
        });
        mockSyncAllRoleHooksIntoEachBrainRepl.mockResolvedValue({
          applied: [],
          errors: [],
        });
        mockGetAllActorsOndisk.mockReturnValue([
          new ActorOndisk({
            repoPath: dir,
            exid: 'hash=051970ec',
            brain: 'claude',
            roles: ['mechanic'],
          }),
        ]);
        mockGenBrainCliConfigArtifact.mockRejectedValue('a bare string reason');

        const context = new ContextCli({ cwd: dir, gitroot: dir });
        const { output, result } = await captureConsoleOutput({
          logic: () => syncHooksForLinkedRoles({}, context),
        });
        return { output, errors: result.errors };
      });

      when('[t0] sync is executed', () => {
        then('the fault is wrapped in a MalfunctionError', () => {
          expect(scene.errors).toHaveLength(1);
          expect(scene.errors[0]?.error).toBeInstanceOf(MalfunctionError);
        });

        then('the fix reads beneath the actor row', () => {
          const lines = scene.output.split('\n');
          const actorAt = lines.indexOf('🧢 apply hooks to enrolled actors...');
          expect(lines[actorAt + 1]).toContain('└─ ✗ hash=051970ec: ');
          expect(lines[actorAt + 2]).toEqual(
            '      └─ hint = rerun `rhx init`; if it fails again, report this output as a rhachet bug',
          );
        });
      });
    },
  );

  given('[case5] an enrolled actor whose derivation hits a code defect', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'sync-hooks-actor-defect' });
      mockGetLinkedRolesWithHooks.mockResolvedValue({
        bans: [],
        roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
        errors: [],
      });
      mockPruneOrphanedRoleHooksFromAllBrains.mockResolvedValue({
        removed: [],
      });
      mockSyncAllRoleHooksIntoEachBrainRepl.mockResolvedValue({
        applied: [],
        errors: [],
      });
      mockGetAllActorsOndisk.mockReturnValue([
        new ActorOndisk({
          repoPath: dir,
          exid: 'hash=051970ec',
          brain: 'claude',
          roles: ['mechanic'],
        }),
      ]);
      mockGenBrainCliConfigArtifact.mockRejectedValue(
        new TypeError("cannot read properties of undefined (reading 'hooks')"),
      );

      const context = new ContextCli({ cwd: dir, gitroot: dir });
      const error = await captureConsoleOutput({
        logic: () => syncHooksForLinkedRoles({}, context),
      }).then(
        () => null,
        (caught: unknown) => caught,
      );
      return { error };
    });

    when('[t0] sync is executed', () => {
      then('the defect is rethrown, never folded into an actor row', () => {
        expect(scene.error).toBeInstanceOf(TypeError);
      });
    });
  });

  given('[case6] the ROOT sync THROWS an fs fault', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'sync-hooks-root-throw' });
      mockGetLinkedRolesWithHooks.mockResolvedValue({
        bans: [],
        roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
        errors: [],
      });
      mockGetAllActorsOndisk.mockReturnValue([
        new ActorOndisk({
          repoPath: dir,
          exid: 'hash=bee9012f',
          brain: 'claude',
          roles: ['mechanic'],
        }),
      ]);
      mockSyncAllRoleHooksIntoEachBrainRepl.mockResolvedValue({
        applied: [],
        errors: [],
      });
      // the root prune is the first call, so its throw exercises the root catch arm
      mockPruneOrphanedRoleHooksFromAllBrains
        .mockRejectedValueOnce(
          genSampleErrnoError({
            code: 'EACCES',
            message: 'settings.json is locked',
          }),
        )
        .mockResolvedValue({ removed: [] });

      mockGenBrainCliConfigArtifact.mockResolvedValue({
        faults: [],
        configPath: `${dir}/settings.of.repo.json`,
      });

      const context = new ContextCli({ cwd: dir, gitroot: dir });
      const { output, result } = await captureConsoleOutput({
        logic: () => syncHooksForLinkedRoles({}, context),
      });
      return { output, errors: result.errors, broke: result.broke };
    });

    when('[t0] sync is executed', () => {
      then('it is handed on, for the next stop to tell', () => {
        expect(scene.broke).toMatchObject([
          { step: 'the hooks', error: { message: 'settings.json is locked' } },
        ]);
      });

      then('the root fault reaches the operator, with its cause', () => {
        expect(scene.output).toContain(
          '✗ root: Error: settings.json is locked',
        );
        expect(scene.output).toContain(
          '💥 MalfunctionError: 1 hook sync error — role hooks may be uninstalled',
        );
      });

      then('the root fault is aggregated, never thrown', () => {
        expect(scene.errors.map((e) => e.source)).toEqual(['sync:root']);
      });

      then('the sweep CONTINUES to the actors', () => {
        expect(scene.output).toContain('hash=bee9012f');
      });
    });
  });

  given('[case7] the ROOT prune lands, then the ROOT sync THROWS', () => {
    const scene = useBeforeAll(async () => {
      // no actors on disk: the root call pair is the only one in play
      const dir = genTempDir({ slug: 'sync-hooks-root-prune-landed' });
      mockGetLinkedRolesWithHooks.mockResolvedValue({
        bans: [],
        roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
        errors: [],
      });
      mockPruneOrphanedRoleHooksFromAllBrains.mockResolvedValue({
        removed: [{ hooks: [{}, {}] }],
      });
      mockSyncAllRoleHooksIntoEachBrainRepl.mockRejectedValueOnce(
        genSampleErrnoError({
          code: 'EACCES',
          message: 'settings.json is locked',
        }),
      );

      mockGenBrainCliConfigArtifact.mockResolvedValue({
        faults: [],
        configPath: `${dir}/settings.of.repo.json`,
      });

      const context = new ContextCli({ cwd: dir, gitroot: dir });
      const { output, result } = await captureConsoleOutput({
        logic: () => syncHooksForLinkedRoles({}, context),
      });
      return { output, errors: result.errors };
    });

    when('[t0] sync is executed', () => {
      then('the removals the prune wrote are still reported', () => {
        // the prune mutated configs on disk before the sync faulted, so a report of 0 would
        // state the opposite of what the process did
        expect(scene.output).toContain('2 orphans removed');
      });

      then('the sync fault is reported beside them', () => {
        expect(scene.output).toContain(
          '✗ root: Error: settings.json is locked',
        );
        expect(scene.errors.map((e) => e.source)).toEqual(['sync:root']);
      });
    });
  });
});

describe('syncHooksForLinkedRoles (discovery faults, and the last hook)', () => {
  /**
   * .what = a role whose package could not be read keeps the hooks it had, where the repo still
   *   asks for it, and loses them where it does not
   * .why = a prune over a bad release drops the guards of every role in that package
   */
  given('[case8] roles whose packages could not be read', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'sync-hooks-spared' });

      // each role has its dir here; package.json still asks for `broken`, and no more for `gone`
      for (const [repo, role] of [
        ['broken', 'surfer'],
        ['broken', 'diver'],
        ['cut', 'rower'],
        ['gone', 'sailor'],
      ])
        mkdirSync(join(dir, '.agent', `repo=${repo}`, `role=${role}`), {
          recursive: true,
        });
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({
          devDependencies: {
            'rhachet-roles-broken': '1.0.0',
            'rhachet-roles-cut': '1.0.0',
          },
        }),
      );

      // `broken` is installed, and won't load; an install of `cut` never got to its end
      mkdirSync(join(dir, 'node_modules', 'rhachet-roles-broken'), {
        recursive: true,
      });

      const error = new TypeError('genTemplate is not a function');
      mockGetLinkedRolesWithHooks.mockResolvedValue({
        bans: [],
        roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
        errors: [
          { repoSlug: 'broken', roleSlug: 'surfer', phase: 'load', error },
          {
            ...{ repoSlug: 'broken', roleSlug: 'diver', phase: 'find' },
            error: new Error('role diver not found in registry broken'),
          },
          { repoSlug: 'cut', roleSlug: 'rower', phase: 'load', error },
          { repoSlug: 'gone', roleSlug: 'sailor', phase: 'load', error },
          {
            ...{ repoSlug: '.this', roleSlug: 'any', phase: 'use' },
            error: new Error('EACCES: permission denied, open boot.yml'),
          },
        ],
      });
      mockGetAllActorsOndisk.mockReturnValue([]);
      mockPruneOrphanedRoleHooksFromAllBrains.mockClear();
      mockPruneOrphanedRoleHooksFromAllBrains.mockResolvedValue({
        removed: [],
      });
      mockSyncAllRoleHooksIntoEachBrainRepl.mockResolvedValue({
        applied: [],
        errors: [],
      });

      const context = new ContextCli({ cwd: dir, gitroot: dir });
      const { output, result } = await captureConsoleOutput({
        logic: () => syncHooksForLinkedRoles({}, context),
      });
      return {
        output,
        result,
        authorsDesired: Array.from(
          mockPruneOrphanedRoleHooksFromAllBrains.mock.calls[0][0]
            .authorsDesired,
        ),
      };
    });

    when('[t0] sync is executed', () => {
      then('only a wanted role whose package is unread is spared', () => {
        expect(scene.authorsDesired).toEqual([
          'repo=ehmpathy/role=mechanic',
          'repo=broken/role=surfer',
          'repo=cut/role=rower',
        ]);
        expect(scene.result.spared.flatMap((one) => one.source)).toEqual([
          'discover:broken/surfer',
          'discover:cut/rower',
        ]);
      });

      then('every other fault is an error, so the caller still fails', () => {
        expect(scene.result.errors.flatMap((one) => one.source)).toEqual([
          'discover:broken/diver',
          'discover:gone/sailor',
          'discover:.this/any',
        ]);
      });

      then('and none is for a stop: it is a role each time, no place', () => {
        expect(scene.result.broke).toEqual([]);
      });

      then(
        'the tree names each fault, what was left alone, and the fix',
        () => {
          const lines = scene.output.split('\n');
          const at = lines.indexOf(
            '💥 MalfunctionError: 5 hook discovery errors',
          );
          expect(at).toBeGreaterThan(-1);
          const tree = lines.slice(at, lines.indexOf('', at));
          expect(tree).toContain(
            '   │  ├─ rhachet-roles-cut is not installed here',
          );
          expect(tree).toContain('   │  └─ solve = pnpm install');
          expect(tree.join('\n')).toMatchSnapshot();
        },
      );
    });
  });

  /**
   * .what = the last hook a repo has goes as any other does, out of each actor that has it
   * .why = with no hooked role left the sync once ended before its prune, so that guard ran on forever
   */
  given('[case9] no role with a hook, and two actors on disk', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'sync-hooks-last-one' });
      const putManifest = async (exid: string, commands: string[]) => {
        const brainDir = join(
          dir,
          `.agent/.actors/actor.via.${exid}/brain/.claude`,
        );
        mkdirSync(brainDir, { recursive: true });
        await setHookDispatchManifest({
          path: getHookDispatchManifestPathOfBrainDir({ brainDir }),
          rules: commands.flatMap((command) => [
            getOneHookDispatchRuleOfBrainHook({
              hook: new BrainHook({
                author: 'repo=surfschool/role=surfer',
                event: 'onStop',
                command,
                timeout: 'PT5S',
              }),
              repoPath: dir,
            }),
          ]),
        });
      };
      await putManifest('slug=surfer', ['echo tide']);
      await putManifest('slug=diver', []);
      mockGetLinkedRolesWithHooks.mockResolvedValue({
        bans: [
          {
            source: 'hook://brain.onStop',
            reason: 'no stops here',
            hooks: [
              {
                role: { repo: 'surfschool', role: 'surfer' },
                command: 'echo tide',
              },
            ],
          },
        ],
        roles: [],
        errors: [],
      });
      mockGetAllActorsOndisk.mockReturnValue(
        ['slug=surfer', 'slug=diver'].flatMap((exid) => [
          new ActorOndisk({
            repoPath: dir,
            exid,
            brain: 'claude',
            roles: ['surfer'],
          }),
        ]),
      );
      mockGenBrainCliConfigArtifact.mockClear();
      mockGenBrainCliConfigArtifact.mockResolvedValue({
        configPath: `${dir}/settings.of.repo.json`,
        faults: [],
      });
      const { result, output } = await captureConsoleOutput({
        logic: () =>
          syncHooksForLinkedRoles(
            { brains: [] },
            new ContextCli({ cwd: dir, gitroot: dir }),
          ),
      });
      return {
        output,
        errors: result.errors,
        exidsDerived: mockGenBrainCliConfigArtifact.mock.calls.flatMap(
          ([input]) => [input.exid],
        ),
      };
    });

    when('[t0] sync is executed', () => {
      then('the one with a rule left is derived anew, and no other', () => {
        expect(scene.errors).toEqual([]);
        expect(scene.exidsDerived).toEqual(['slug=surfer']);
      });

      then('what a ban of the repo left out is told', () => {
        expect(scene.output).toContain(
          '   └─ hook://brain.onStop · 1 hook left out, since no stops here',
        );
      });

      then('and with no fault told, no role is said to have a hook', () => {
        expect(scene.output).toContain('\n🫧 no roles with hooks found\n');
      });
    });
  });

  /**
   * .what = a repo whose one role faulted, with no other role that has a hook, is told the sync failed, as it is
   *   where another role has a hook
   * .why = the fault is in `errors`, so the caller fails over it, and the one header over the faults must be said
   */
  given(
    '[case10] no role with a hook, and one whose package could not be read',
    () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'sync-hooks-dropped-alone' });

        // package.json asks for no package, so the role's hooks go
        mkdirSync(join(dir, '.agent', 'repo=gone', 'role=sailor'), {
          recursive: true,
        });
        writeFileSync(join(dir, 'package.json'), JSON.stringify({}));
        mockGetLinkedRolesWithHooks.mockResolvedValue({
          bans: [],
          roles: [],
          errors: [
            {
              repoSlug: 'gone',
              roleSlug: 'sailor',
              phase: 'load',
              error: new TypeError('genTemplate is not a function'),
            },
          ],
        });
        mockGetAllActorsOndisk.mockReturnValue([]);
        const { result, output } = await captureConsoleOutput({
          logic: () =>
            syncHooksForLinkedRoles(
              { brains: [] },
              new ContextCli({ cwd: dir, gitroot: dir }),
            ),
        });
        return { output, errors: result.errors };
      });

      when('[t0] sync is executed', () => {
        then('the fault is an error, and the header says so, once', () => {
          expect(scene.errors.flatMap((one) => one.source)).toEqual([
            'discover:gone/sailor',
          ]);
          expect(scene.output.split('hook sync error')).toHaveLength(2);
          expect(scene.output).toContain(
            '💥 MalfunctionError: 1 hook sync error',
          );
        });

        then('and the line on hooks speaks of the other roles alone', () => {
          expect(scene.output).toContain('\n🫧 no other role has hooks\n');
          expect(scene.output).not.toContain('no roles with hooks found');
        });
      });
    },
  );
});

/**
 * .what = the manifest gate of the root hook pass reads the git root, never the cwd
 * .why = an init run from a subdir must see the same manifest every other read of that run
 *        sees; a read from the cwd missed it, so the root pass wrote the whole union into the
 *        repo actor's claude file and handed its clones a peer's hooks
 *        (inventory.of=requirements.case=9)
 */
describe('syncHooksForLinkedRoles (manifest gate)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  given(
    '[case1] a manifest at the git root, and init run from a subdir',
    () => {
      const scene = useBeforeAll(async () => {
        const gitroot = genTempDir({ slug: 'sync-hooks-manifest-subdir' });
        const cwd = join(gitroot, 'src', 'deep');
        mkdirSync(cwd, { recursive: true });
        mkdirSync(join(gitroot, '.agent'), { recursive: true });
        writeFileSync(
          join(gitroot, '.agent', 'actors.yml'),
          [
            "ambient: '@builder'",
            'actor:',
            '  - slug: builder',
            '    brain: anthropic/claude/code',
            '    roles: [ehmpathy/mechanic]',
          ].join('\n'),
        );
        mockGetLinkedRolesWithHooks.mockResolvedValue({
          bans: [],
          roles: [{ slug: 'mechanic', repo: 'ehmpathy' }],
          errors: [],
        });
        mockPruneOrphanedRoleHooksFromAllBrains.mockResolvedValue({
          removed: [],
        });
        mockSyncAllRoleHooksIntoEachBrainRepl.mockResolvedValue({
          applied: [],
          errors: [],
        });
        // a useBeforeAll runs before the describe's beforeEach, so clear the calls of prior cases
        mockGetAllActorsOndisk.mockClear();
        mockGenBrainCliConfigArtifact.mockClear();
        mockSyncAllRoleHooksIntoEachBrainRepl.mockClear();
        mockGetAllActorsOndisk.mockReturnValue([
          new ActorOndisk({
            repoPath: gitroot,
            exid: 'slug=builder',
            brain: 'claude',
            roles: ['mechanic'],
          }),
        ]);
        mockGenBrainCliConfigArtifact.mockResolvedValue({
          faults: [],
          configPath: `${gitroot}/settings.of.repo.json`,
        });
        const context = new ContextCli({ cwd, gitroot });
        await captureConsoleOutput({
          logic: () =>
            syncHooksForLinkedRoles(
              { brains: ['anthropic/claude/code'] },
              context,
            ),
        });
        return {
          gitroot,
          brainsSynced: mockSyncAllRoleHooksIntoEachBrainRepl.mock.calls.map(
            (call) => call[0].brains,
          ),
          actorsReadFrom: mockGetAllActorsOndisk.mock.calls.map(
            (call) => call[0].repoPath,
          ),
          actorsDerivedAt: mockGenBrainCliConfigArtifact.mock.calls.length,
        };
      });

      when('[t0] the hook sync runs', () => {
        then(
          'the root pass never writes claude — the actor pass owns it',
          () => {
            expect(scene.brainsSynced.flat()).not.toContain(
              'anthropic/claude/code',
            );
          },
        );
        then(
          'the actor pass reads its actors from the git root, never the cwd',
          () => {
            expect(scene.actorsReadFrom).toEqual([scene.gitroot]);
          },
        );
        then('the actor pass runs, and derives each actor it read', () => {
          expect(scene.actorsDerivedAt).toBeGreaterThan(0);
        });
      });
    },
  );
});

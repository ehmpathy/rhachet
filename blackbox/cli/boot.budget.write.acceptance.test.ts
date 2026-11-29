import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import { getAllHookDispatchManifestRows } from '@/blackbox/.test/infra/getAllHookDispatchManifestRows';
import { getIsPathPresent } from '@/blackbox/.test/infra/getIsPathPresent';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = the write-time boot budget: a write to a `.this` role's boot that would lift it past its
 *         budget is refused at the write, with the fix; every other write passes
 * .why = the stop sweep learns of a breach a stop after the write, in every seat; the writer is the
 *        one seat that can cure it in one edit (vision case=9)
 */

// the bash front, from this package, as `rhx init --hooks` wires it
const PATH_TO_FRONT = path.join(__dirname, '..', '..', 'bin', 'boot.budget.check.sh');

// bash by its absolute path, so a run with an empty PATH still finds the shell itself
const PATH_TO_BASH = spawnSync('bash', ['-c', 'command -v bash'], {
  encoding: 'utf-8',
}).stdout.trim();

// a brief large enough to push the role past its 5_000 token budget
const BRIEF_OVERGROWN = [
  '# overgrown',
  '',
  ...Array.from(
    { length: 1_500 },
    (_, index) =>
      `- rule ${index}: a lesson someone said once, then never moved to ref or condensed.`,
  ),
  '',
].join('\n');

/**
 * .what = one PreToolUse call through the bash front, as the dispatcher runs it
 */
const runBootBudgetFront = (input: {
  cwd: string;
  call: { tool_name: string; tool_input: Record<string, unknown> };
  args?: string[];
  env?: NodeJS.ProcessEnv;
}): { status: number | null; stdout: string; stderr: string } => {
  const result = spawnSync(
    PATH_TO_BASH,
    [PATH_TO_FRONT, ...(input.args ?? ['--when', 'hook.onTool'])],
    {
      cwd: input.cwd,
      input: JSON.stringify({
        hook_event_name: 'PreToolUse',
        cwd: input.cwd,
        ...input.call,
      }),
      env: input.env ?? process.env,
      encoding: 'utf-8',
    },
  );
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

describe('boot.budget.check.sh --when hook.onTool', () => {
  given('[case1] a repo whose own role declares a budget via init --hooks', () => {
    const repo = useBeforeAll(async () => {
      const found = await genTestTempRepo({ fixture: 'with-boot-guard-unset' });
      const init = invokeRhachetCliBinary({
        args: ['init', '--hooks'],
        cwd: found.path,
      });
      if (init.status !== 0)
        throw new MalfunctionError('init --hooks failed', {
          cwd: found.path,
          status: init.status,
          stderr: init.stderr,
          hint: 'the fixture repo must accept `rhx init --hooks` before a boot budget is checked',
        });
      return found;
    });
    const roleDir = () => path.join(repo.path, '.agent', 'repo=.this', 'role=any');

    when('[t0] the hooks are read from the manifest', () => {
      then('the write-time budget check is wired on PreToolUse, for Edit, Write, and MultiEdit', async () => {
        const rules = await getAllHookDispatchManifestRows({
          claudeDir: path.join(repo.path, '.claude'),
        });
        expect(rules).toContainEqual(
          expect.objectContaining({
            event: 'PreToolUse',
            author: 'repo=.this/role=any',
            command:
              'bash ./node_modules/rhachet/bin/boot.budget.check.sh --when hook.onTool',
          }),
        );
      });
    });

    when('[t1] a write outside any .this role, with no node on PATH', () => {
      const emptyBin = useBeforeAll(async () => ({
        path: genTempDir({ slug: 'boot-budget-no-node' }),
      }));
      const result = useThen('it runs', () =>
        runBootBudgetFront({
          cwd: repo.path,
          call: {
            tool_name: 'Write',
            tool_input: {
              file_path: path.join(repo.path, 'src', 'index.ts'),
              content: BRIEF_OVERGROWN,
            },
          },
          env: { ...process.env, PATH: emptyBin.path },
        }),
      );

      then('exits 0 with no node start, since node is not on PATH', () => {
        expect(result.status).toEqual(0);
        expect(result.stderr).toEqual('');
      });
    });

    when('[t2] an edit of a brief that keeps the boot within its budget', () => {
      const result = useThen('it runs', () =>
        runBootBudgetFront({
          cwd: repo.path,
          call: {
            tool_name: 'Write',
            tool_input: {
              file_path: path.join(roleDir(), 'briefs', 'core.md'),
              content: '# core\n\na rule this role always carries, now tighter.\n',
            },
          },
        }),
      );

      then('the write is allowed', () => {
        expect(result.status).toEqual(0);
        expect(result.stderr).toEqual('');
      });
    });

    when('[t3] a new brief that lifts the boot past its budget', () => {
      const result = useThen('it runs', () =>
        runBootBudgetFront({
          cwd: repo.path,
          call: {
            tool_name: 'Write',
            tool_input: {
              file_path: path.join(roleDir(), 'briefs', 'overgrown.md'),
              content: BRIEF_OVERGROWN,
            },
          },
        }),
      );

      then('the write is refused, exit 2', () => {
        expect(result.status).toEqual(2);
      });

      then('stderr names the count, the budget, the file, and the fix', () => {
        expect(result.stderr).toMatch(
          /^✋ ConstraintError: boot budget at write: this edit lifts the any boot to [\d,]+ tokens, over its budget of 5,000\n/,
        );
        expect(result.stderr).toContain(
          '   ├─ file = .agent/repo=.this/role=any/briefs/overgrown.md',
        );
        expect(result.stderr).toContain('   ├─ new file = ');
        expect(result.stderr).toContain(
          'rhx cost --what .agent/repo=.this/role=any/boot.yml',
        );
        expect(asSnapshotSafe(result.stderr).replace(/[\d,]+ tokens/g, 'N tokens').replace(/count = .*/, 'count = N')).toMatchSnapshot();
      });

      then('no file on disk changed', async () => {
        const isWritten = await getIsPathPresent({
          path: path.join(roleDir(), 'briefs', 'overgrown.md'),
        });
        expect(isWritten).toEqual(false);
      });
    });

    when('[t4] an orphan .md.min, with no .md beside it', () => {
      const result = useThen('it runs', () =>
        runBootBudgetFront({
          cwd: repo.path,
          call: {
            tool_name: 'Write',
            tool_input: {
              file_path: path.join(roleDir(), 'briefs', 'lonely.md.min'),
              content: 'a cue with no argument behind it\n',
            },
          },
        }),
      );

      then('the write is refused, exit 2, and names the absent source', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: orphan .md.min: .agent/repo=.this/role=any/boot.yml boots a brief whose .md source is absent',
        );
        expect(result.stderr).toContain(
          '   ├─ source = .agent/repo=.this/role=any/briefs/lonely.md (absent)',
        );
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot(
          'stderr-orphan-md-min',
        );
      });
    });

    when('[t5] a boot.yml edit that adds a say entry which names a .md.min', () => {
      const result = useThen('it runs', () =>
        runBootBudgetFront({
          cwd: repo.path,
          call: {
            tool_name: 'Edit',
            tool_input: {
              file_path: path.join(roleDir(), 'boot.yml'),
              old_string: '    - briefs/**/*.md',
              new_string: '    - briefs/**/*.md\n    - briefs/core.md.min',
            },
          },
        }),
      );

      then('the write is refused, exit 2, with the entry named', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          '   ├─ entry = say briefs/core.md.min (names a .md.min)',
        );
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot(
          'stderr-boot-yml-dropped-entry',
        );
      });
    });

    when('[t6] the boot sits over its budget on disk', () => {
      const pathOvergrown = () => path.join(roleDir(), 'briefs', 'overgrown.md');
      useBeforeAll(async () => {
        await fs.writeFile(pathOvergrown(), BRIEF_OVERGROWN);
        return {};
      });

      when('[t6.1] an edit trims it, though not back under', () => {
        const result = useThen('it runs', () =>
          runBootBudgetFront({
            cwd: repo.path,
            call: {
              tool_name: 'Edit',
              tool_input: {
                file_path: pathOvergrown(),
                old_string: '- rule 0: a lesson someone said once, then never moved to ref or condensed.\n',
                new_string: '',
              },
            },
          }),
        );

        then('the write is allowed: the cure is never the breach', () => {
          expect(result.status).toEqual(0);
          expect(result.stderr).toEqual('');
        });
      });

      when('[t6.2] an edit raises budget.tokens past the count', () => {
        const result = useThen('it runs', async () => {
          const spec = await fs.readFile(path.join(roleDir(), 'boot.yml'), 'utf-8');
          return runBootBudgetFront({
            cwd: repo.path,
            call: {
              tool_name: 'Write',
              tool_input: {
                file_path: path.join(roleDir(), 'boot.yml'),
                content: spec.replace('tokens: 5_000', 'tokens: 50_000'),
              },
            },
          });
        });

        then('the write is allowed: a deliberate raise is judged against the raised budget', () => {
          expect(result.status).toEqual(0);
          expect(result.stderr).toEqual('');
        });
      });
    });

    when('[t8] a boot.yml write that would break a boot which renders today', () => {
      const result = useThen('it runs', () =>
        runBootBudgetFront({
          cwd: repo.path,
          call: {
            tool_name: 'Write',
            tool_input: {
              file_path: path.join(roleDir(), 'boot.yml'),
              content: 'budget:\n  tokens: 5_000\nalways:\n  briefs:\n    say: [\n',
            },
          },
        }),
      );

      then('the write is refused, exit 2, with the boot own refusal named', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          '✋ ConstraintError: this edit breaks the boot of .agent/repo=.this/role=any/boot.yml, which renders today',
        );
        expect(result.stderr).toContain('   ├─ boot = ');
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot('stderr-spec-breaks-boot');
      });
    });

    when('[t7] a hand run that names no caller', () => {
      const result = useThen('it runs', () =>
        runBootBudgetFront({
          cwd: repo.path,
          call: { tool_name: 'Write', tool_input: {} },
          args: [],
        }),
      );

      then('exits 2 and names the expected form', () => {
        expect(result.status).toEqual(2);
        expect(result.stderr).toContain(
          "✋ ConstraintError: --when must be hook.onTool (got '')",
        );
      });

      then('the refusal renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot(
          'stderr-hand-run-no-caller',
        );
      });
    });

    when('[t9] a boot.yml already broken on disk, then a write of a brief', () => {
      const result = useThen('it runs', async () => {
        await fs.writeFile(
          path.join(roleDir(), 'boot.yml'),
          'budget:\n  tokens: 5_000\nalways:\n  briefs:\n    say: [\n',
        );
        return runBootBudgetFront({
          cwd: repo.path,
          call: {
            tool_name: 'Write',
            tool_input: {
              file_path: path.join(roleDir(), 'briefs', 'core.md'),
              content: '# core\n\na rule this role always carries.\n',
            },
          },
        });
      });

      then('the write is allowed unchecked, exit 0, and the 🟡 line names why', () => {
        expect(result.status).toEqual(0);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toContain('🟡 boot budget at write: the measure could not run (');
        expect(result.stderr).toContain(
          'this write is allowed unchecked, and the stop sweep still measures the boot',
        );
      });

      then('the notice renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot('stderr-spec-refused');
      });
    });
  });

  given('[case2] the front copied where no built entry sits beside it', () => {
    const scene = useBeforeAll(async () => {
      const home = genTempDir({ slug: 'boot-budget-front-no-dist' });
      await fs.mkdir(path.join(home, 'bin'), { recursive: true });
      const pathToCopy = path.join(home, 'bin', 'boot.budget.check.sh');
      await fs.copyFile(PATH_TO_FRONT, pathToCopy);
      const result = spawnSync(
        PATH_TO_BASH,
        [pathToCopy, '--when', 'hook.onTool'],
        {
          cwd: home,
          input: JSON.stringify({
            hook_event_name: 'PreToolUse',
            cwd: home,
            tool_name: 'Write',
            tool_input: {
              file_path: path.join(
                home,
                '.agent',
                'repo=.this',
                'role=x',
                'briefs',
                'a.md',
              ),
              content: '# a\n',
            },
          }),
          encoding: 'utf-8',
        },
      );
      return {
        status: result.status,
        stdout: result.stdout,
        stderr: result.stderr,
        isDistPresent: await getIsPathPresent({ path: path.join(home, 'dist') }),
      };
    });

    when('[t0] a Write to a `.this` role path', () => {
      then('exits 0, allows the write unchecked, and stdout is empty', () => {
        expect(scene.isDistPresent).toEqual(false);
        expect(scene.status).toEqual(0);
        expect(scene.stdout).toEqual('');
        expect(scene.stderr).toContain(
          '🟡 boot budget at write: the measure could not run (no node on PATH, or no ',
        );
        expect(scene.stderr).toContain('invokeBootBudgetCheck.js');
        expect(scene.stderr).toContain(
          'this write is allowed unchecked, and the stop sweep still measures the boot',
        );
      });

      then('the notice renders as snapshotted — on STDERR', () => {
        expect(asSnapshotSafe(scene.stderr)).toMatchSnapshot(
          'stderr-no-entry',
        );
      });
    });
  });
});

import { ConstraintError } from 'helpful-errors';
import { getError, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleRepoWithRoles } from '@src/.test/assets/genSampleRepoWithRoles';
import { ContextCli } from '@src/domain.objects/ContextCli';
import { findsertActorOndisk } from '@src/domain.operations/actor/enrolled/findsertActorOndisk';
import { genCloneBoot } from '@src/domain.operations/boot/genCloneBoot';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { syncAndReportBrainDirBoots } from './syncAndReportBrainDirBoots';

const REPO_ACTOR_BRAIN_DIR_REL =
  '.agent/.actors/actor.via.repo=ambient/brain/.claude';

/**
 * .what = a git repo with one synthetic role linked under `.agent/`, and its cli context
 * .why = the sweep needs a corpus to render, so the floor gate is exercised against a
 *   repo whose write would otherwise SUCCEED — else a pass proves naught
 */
const genRepoWithRole = (input: {
  slug: string;
}): { repoPath: string; context: ContextCli } => {
  const repoPath = genSampleRepoWithRoles({
    slug: input.slug,
    roles: [{ repo: '.this', role: 'any' }],
    gitignore: '.agent/.actors/\n',
  });
  return {
    repoPath,
    context: new ContextCli({ cwd: repoPath, gitroot: repoPath }),
  };
};

/**
 * .what = an env whose PATH finds a `claude` shim that reports the given version
 * .why = the floor gate reads the cli the corpus is written FOR, so the test supplies it
 */
const genShimEnv = (input: {
  dir: string;
  version: string;
}): NodeJS.ProcessEnv => {
  const binDir = join(input.dir, '.stub-bin');
  mkdirSync(binDir, { recursive: true });
  const shimPath = join(binDir, 'claude');
  writeFileSync(
    shimPath,
    `#!/usr/bin/env bash\necho "${input.version} (Claude Code)"\n`,
    'utf-8',
  );
  chmodSync(shimPath, 0o755);
  return { ...process.env, PATH: `${binDir}:/usr/bin:/bin` };
};

describe('syncAndReportBrainDirBoots', () => {
  given('[case1] a host whose brain-cli sits below the floor', () => {
    when('[t0] the sweep runs', () => {
      then(
        'a ConstraintError refuses before any corpus is written',
        async () => {
          const { repoPath, context } = genRepoWithRole({
            slug: 'sweep-floor-below',
          });
          const env = genShimEnv({ dir: repoPath, version: '2.1.276' });
          const error = await getError(() =>
            syncAndReportBrainDirBoots({ repoPath, env }, context),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('2.1.276');
          expect(error.message).toContain('2.1.280');
          expect(error.message).toContain('claude update');

          // the refusal precedes the write — no corpus, and no repo symlink
          expect(
            existsSync(join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'boot.md')),
          ).toEqual(false);
          expect(existsSync(join(repoPath, '.claude'))).toEqual(false);
        },
      );
    });
  });

  given('[case2] a host whose brain-cli sits at the floor', () => {
    when('[t0] the sweep runs', () => {
      then('the corpus is written and the exit code is clean', async () => {
        const { repoPath, context } = genRepoWithRole({
          slug: 'sweep-floor-at',
        });
        const env = genShimEnv({ dir: repoPath, version: '2.1.280' });
        const result = await syncAndReportBrainDirBoots(
          { repoPath, env },
          context,
        );
        expect(result.exitCode).toEqual(0);
        expect(result.repoActorRendered).toEqual(true);
        expect(
          existsSync(join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'boot.md')),
        ).toEqual(true);
      });
    });
  });

  given('[case3] a host with NO brain-cli on PATH', () => {
    when('[t0] the sweep runs', () => {
      then(
        'the corpus is still written — the floor binds no reader',
        async () => {
          const { repoPath, context } = genRepoWithRole({
            slug: 'sweep-floor-absent',
          });

          // an empty bin dir on PATH: the shim is absent, so the probe reports ENOENT.
          // a ci box that installs no cli is exactly this shape, and its write is correct
          const binDir = join(repoPath, '.empty-bin');
          mkdirSync(binDir, { recursive: true });
          const env = { ...process.env, PATH: binDir };

          const result = await syncAndReportBrainDirBoots(
            { repoPath, env },
            context,
          );
          expect(result.exitCode).toEqual(0);
          expect(result.repoActorRendered).toEqual(true);
          expect(
            existsSync(join(repoPath, REPO_ACTOR_BRAIN_DIR_REL, 'boot.md')),
          ).toEqual(true);
        },
      );
    });
  });

  given(
    '[case4] two clones with clone boots, one of which cannot be written',
    () => {
      when('[t0] a brief changes and the sweep runs', () => {
        then(
          'the other clone takes the drift, the fault is told, and the exit is clean',
          async () => {
            // render once; a clone spawns on that boot; the brief changes; a second clone spawns
            const { repoPath, context } = genRepoWithRole({
              slug: 'sweep-drift-fault',
            });
            const env = genShimEnv({ dir: repoPath, version: '2.1.280' });
            const actorDir = join(
              repoPath,
              REPO_ACTOR_BRAIN_DIR_REL,
              '..',
              '..',
            );
            const briefPath = join(
              repoPath,
              '.agent/repo=.this/role=any/briefs/core.md',
            );
            await syncAndReportBrainDirBoots({ repoPath, env }, context);
            const spawnedFaulted = genCloneBoot({
              actorDir,
              serial: 'aaaa',
            })!;
            writeFileSync(briefPath, 'any brief body, second\n');
            await syncAndReportBrainDirBoots({ repoPath, env }, context);
            const spawnedOk = genCloneBoot({
              actorDir,
              serial: 'bbbb',
            })!;

            // the first clone boot cannot take a write; the brief changes again
            chmodSync(spawnedFaulted.dir, 0o500);
            writeFileSync(briefPath, 'any brief body, third\n');
            /**
             * .mock = `console.log`, as a pass-through observer (no `mockImplementation`: the real line still
             *         prints), and no part of the subject under test
             * .why = the sweep tells a drift it could not write on stdout, a process global, and that word is what
             *        this case asserts. a spy that records it is the one way to read it from in-process. it fakes
             *        no service: the real sweep runs, over a real disk that refuses the write
             * .real = the same word is read out of process, from a real `rhx enroll`, in `blackbox/cli/enroll.acceptance.test.ts`
             */
            const logs = jest.spyOn(console, 'log');
            try {
              const result = await syncAndReportBrainDirBoots(
                { repoPath, env },
                context,
              );
              expect(result.exitCode).toEqual(0);
              expect(logs.mock.calls.flat().join('\n')).toContain(
                'drift not written',
              );
              expect(
                readFileSync(join(spawnedOk.dir, 'CLAUDE.md'), 'utf8'),
              ).toContain('any brief body, third');
            } finally {
              logs.mockRestore();
              chmodSync(spawnedFaulted.dir, 0o700);
            }
          },
        );
      });
    },
  );

  given(
    '[case5] the repo actor and a declared peer share a role that holds an orphan .md.min',
    () => {
      const scene = useBeforeAll(async () => {
        const roles = [
          { repo: 'fixture', role: 'any' },
          { repo: 'fixture', role: 'omega' },
        ];
        const repoPath = genSampleRepoWithRoles({
          slug: 'sweep-defect-shared',
          roles,
          gitignore: '.agent/.actors/\n',
        });
        writeFileSync(
          join(repoPath, 'package.json'),
          JSON.stringify({ name: 'sweep-defect-shared', private: true }),
        );
        writeFileSync(
          join(repoPath, '.agent', 'actors.yml'),
          [
            "ambient: '@crew'",
            'actor:',
            '  - slug: crew',
            '    brain: claude',
            '    roles: [fixture/any, fixture/omega]',
            '  - slug: peer',
            '    brain: claude',
            '    roles: [fixture/omega]',
            '',
          ].join('\n'),
        );
        writeFileSync(
          join(
            repoPath,
            '.agent',
            'repo=fixture',
            'role=omega',
            'briefs',
            'gone.md.min',
          ),
          '# gone\n',
        );
        // a stale peer record, so the sweep re-derives the peer and renders its corpus too
        await findsertActorOndisk(
          {
            repoPath,
            brain: 'claude',
            roles: ['any'],
            delta: 'any',
            reason: null,
            exidDeclared: 'slug=peer',
            logEnrollment: false,
          },
          { repo: { ambient: { exid: 'slug=crew', roles: ['any'] } } },
        );
        return { repoPath };
      });

      when('[t0] the sweep runs', () => {
        const stderr = useBeforeAll(async () => {
          /**
           * .mock = `console.error`, as a recorder that says naught to the terminal, and no part of the subject
           * .why = the sweep tells a content defect on stderr, a process global, and that receipt is what this
           *        case asserts. it fakes no service: the real sweep runs, over the real files of two actors
           * .real = the same receipt is read out of process, from a real `rhx init`, in `blackbox/cli/init.hooks.boot-guard.acceptance.test.ts`
           */
          const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
          await syncAndReportBrainDirBoots(
            {
              repoPath: scene.repoPath,
              env: genShimEnv({ dir: scene.repoPath, version: '2.1.280' }),
            },
            new ContextCli({ cwd: scene.repoPath, gitroot: scene.repoPath }),
          );
          const lines = spy.mock.calls.map((call) => String(call[0]));
          spy.mockRestore();
          return { text: lines.join('\n') };
        });

        then(
          'the receipt names the shared defect once, never once per actor',
          () => {
            expect(stderr.text).toContain(
              '👉 boot set aside 1 role content defect',
            );
            expect(
              stderr.text.split(
                '.agent/repo=fixture/role=omega/briefs/gone.md.min',
              ).length - 1,
            ).toEqual(1);
          },
        );
      });
    },
  );
});

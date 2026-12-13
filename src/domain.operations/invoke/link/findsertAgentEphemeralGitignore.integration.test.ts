import { MalfunctionError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { asSnapshotSafe } from '@src/.test/infra/asSnapshotSafe';
import { getOneIsPathIgnoredByGit } from '@src/.test/infra/getOneIsPathIgnoredByGit';

import { execFileSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import {
  AGENT_ACTORS_GITIGNORE_CONTENT,
  AGENT_EPHEMERAL_GITIGNORE_CONTENT,
  findsertAgentEphemeralGitignore,
} from './findsertAgentEphemeralGitignore';

/**
 * .what = the records a bare enroll writes into the repo actor dir, outside its brain dir
 * .note = claude's own runtime state lands inside `brain/.claude/`, where that dir's own
 *   allowlist `.gitignore` ignores it (`setRepoActorBrainDir`)
 * .note = `actor.json` is no runtime record here: it is the repo actor record, tracked
 *   (`define.invariant.repo-actor-record-is-written-only-by-init`)
 */
const REPO_ACTOR_RUNTIME_FILES = [
  'roles/enrollment.jsonl',
  'clones/serial=abc/identity.json',
  'clones/serial=abc/boot/boot.md',
  'clones/serial=abc/boot/boot.meta.json',
  'clones/serial=abc/boot/CLAUDE.md',
];

describe('findsertAgentEphemeralGitignore', () => {
  const testDir = resolve(__dirname, './.temp/findsertAgentEphemeralGitignore');
  const ephemeralDir = resolve(testDir, '.agent/.actors');
  const originalCwd = process.cwd();
  const originalCeiling = process.env.GIT_CEILING_DIRECTORIES;

  beforeAll(() => {
    rmSync(testDir, { recursive: true, force: true });
    mkdirSync(testDir, { recursive: true });
    // .note = deliberate mutation: the result `path` is relative to process.cwd(); afterAll restores it
    process.chdir(testDir);
    // .note = deliberate mutation: testDir sits inside this repo's own worktree, so cases 1-4
    //   would untrack against its real index; the ceiling stops git's walk at testDir
    process.env.GIT_CEILING_DIRECTORIES = realpathSync(testDir);
  });

  afterAll(() => {
    process.chdir(originalCwd);
    if (originalCeiling === undefined)
      delete process.env.GIT_CEILING_DIRECTORIES;
    if (originalCeiling !== undefined)
      process.env.GIT_CEILING_DIRECTORIES = originalCeiling;
    rmSync(testDir, { recursive: true, force: true });
  });

  beforeEach(() => {
    rmSync(ephemeralDir, { recursive: true, force: true });
  });

  given('[case1] dir does not exist yet', () => {
    when('[t0] findsertAgentEphemeralGitignore called for .actors', () => {
      then(
        'creates the anchored self-ignore that spares the default dir',
        () => {
          const result = findsertAgentEphemeralGitignore({
            dir: ephemeralDir,
            kind: 'actors',
            repoPath: testDir,
          });

          expect(result.status).toEqual('created');

          const content = readFileSync(
            resolve(ephemeralDir, '.gitignore'),
            'utf8',
          );
          expect(content).toEqual(AGENT_ACTORS_GITIGNORE_CONTENT);
          expect(content).toContain('\n/*\n');
          expect(content).toContain('\n!/.gitignore\n');
          expect(content).toContain('\n!/actor.via.repo=ambient/\n');
          expect(content).toContain(
            '\n!/actor.via.repo=ambient/brain/.claude/\n',
          );
        },
      );
    });
  });

  given('[case2] .gitignore exists with correct content', () => {
    beforeEach(() => {
      mkdirSync(ephemeralDir, { recursive: true });
      writeFileSync(
        resolve(ephemeralDir, '.gitignore'),
        AGENT_ACTORS_GITIGNORE_CONTENT,
        'utf8',
      );
    });

    when('[t0] findsertAgentEphemeralGitignore called', () => {
      then('returns unchanged, no modification', () => {
        const result = findsertAgentEphemeralGitignore({
          dir: ephemeralDir,
          kind: 'actors',
          repoPath: testDir,
        });

        expect(result.status).toEqual('unchanged');
      });
    });
  });

  given(
    '[case3] .gitignore exists with prior content (the pre-release `*`)',
    () => {
      beforeEach(() => {
        mkdirSync(ephemeralDir, { recursive: true });
        writeFileSync(
          resolve(ephemeralDir, '.gitignore'),
          AGENT_EPHEMERAL_GITIGNORE_CONTENT,
          'utf8',
        );
      });

      when('[t0] findsertAgentEphemeralGitignore called for .actors', () => {
        then('overwrites with the .actors content, status=updated', () => {
          const result = findsertAgentEphemeralGitignore({
            dir: ephemeralDir,
            kind: 'actors',
            repoPath: testDir,
          });

          expect(result.status).toEqual('updated');

          const content = readFileSync(
            resolve(ephemeralDir, '.gitignore'),
            'utf8',
          );
          expect(content).toEqual(AGENT_ACTORS_GITIGNORE_CONTENT);
        });
      });
    },
  );

  given('[case4] the .cache ephemeral dir', () => {
    beforeEach(() => {
      const cacheDir = resolve(testDir, '.agent/.cache');
      rmSync(cacheDir, { recursive: true, force: true });
    });

    when('[t0] called for the .cache ephemeral dir', () => {
      then('creates the dir + its plain self-ignore', () => {
        const cacheDir = resolve(testDir, '.agent/.cache');
        const result = findsertAgentEphemeralGitignore({
          dir: cacheDir,
          kind: 'cache',
        });

        expect(result.status).toEqual('created');
        expect(readFileSync(resolve(cacheDir, '.gitignore'), 'utf8')).toEqual(
          AGENT_EPHEMERAL_GITIGNORE_CONTENT,
        );
      });
    });
  });

  given('[case5] a git repo that tracks files in two actor dirs', () => {
    // the create-time untrack must spare the default dir, and only it
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'ephemeral-gitignore-spare', git: true });
      const actorsDir = join(repo, '.agent', '.actors');
      const defaultFile = join(
        actorsDir,
        'actor.via.repo=ambient',
        'brain',
        '.claude',
        'keep.md',
      );
      const hashFile = join(actorsDir, 'actor.via.hash=abc12345', 'drop.md');
      mkdirSync(join(defaultFile, '..'), { recursive: true });
      mkdirSync(join(hashFile, '..'), { recursive: true });
      writeFileSync(defaultFile, 'keep\n', 'utf8');
      writeFileSync(hashFile, 'drop\n', 'utf8');
      execFileSync('git', ['add', '-A'], { cwd: repo });

      // the repo actor's runtime records, as a bare enroll writes them (never added)
      for (const file of REPO_ACTOR_RUNTIME_FILES) {
        const path = join(actorsDir, 'actor.via.repo=ambient', file);
        mkdirSync(join(path, '..'), { recursive: true });
        writeFileSync(path, '{}\n', 'utf8');
      }
      return { repo, actorsDir };
    });

    when('[t0] the .actors self-ignore is created from the repo root', () => {
      const result = useBeforeAll(async () => {
        // .note = deliberate mutation, scoped by the finally: the call as a human runs it, from the repo root
        const cwdBefore = process.cwd();
        process.chdir(scene.repo);
        try {
          findsertAgentEphemeralGitignore({
            dir: scene.actorsDir,
            kind: 'actors',
            repoPath: scene.repo,
          });
        } finally {
          process.chdir(cwdBefore);
        }
        return {
          tracked: execFileSync('git', ['ls-files'], {
            cwd: scene.repo,
          }).toString(),
        };
      });

      then('the repo actor brain dir file stays tracked', () => {
        expect(result.tracked).toContain(
          '.agent/.actors/actor.via.repo=ambient/brain/.claude/keep.md',
        );
      });

      then(
        'the repo actor runtime records are ignored, as in every actor',
        () => {
          for (const file of REPO_ACTOR_RUNTIME_FILES)
            expect({
              file,
              ignored: getOneIsPathIgnoredByGit({
                repo: scene.repo,
                path: `.agent/.actors/actor.via.repo=ambient/${file}`,
              }),
            }).toEqual({ file, ignored: true });
        },
      );

      then(
        'the repo actor record is never ignored, so git can track it',
        () => {
          expect(
            getOneIsPathIgnoredByGit({
              repo: scene.repo,
              path: '.agent/.actors/actor.via.repo=ambient/actor.json',
            }),
          ).toBe(false);
        },
      );

      then('the hash actor file is untracked', () => {
        expect(result.tracked).not.toContain(
          '.agent/.actors/actor.via.hash=abc12345/drop.md',
        );
      });

      then(
        'git check-ignore spares the default dir and ignores the hash dir',
        () => {
          expect(
            getOneIsPathIgnoredByGit({
              repo: scene.repo,
              path: '.agent/.actors/actor.via.repo=ambient/brain/.claude/keep.md',
            }),
          ).toBe(false);
          expect(
            getOneIsPathIgnoredByGit({
              repo: scene.repo,
              path: '.agent/.actors/actor.via.hash=abc12345/drop.md',
            }),
          ).toBe(true);
        },
      );
    });
  });

  given('[case6] a dir outside any git repo', () => {
    // the ceiling stops git's walk at the temp dir, so it finds no repo above
    const scene = useBeforeAll(async () => {
      const root = genTempDir({ slug: 'ephemeral-gitignore-norepo' });
      return { root, dir: join(root, '.agent', '.cache') };
    });

    when('[t0] the self-ignore is created', () => {
      const result = useBeforeAll(async () => {
        // .note = deliberate mutation, scoped by the finally: git reads its ceiling only from env
        const ceilingBefore = process.env.GIT_CEILING_DIRECTORIES;
        process.env.GIT_CEILING_DIRECTORIES = scene.root;
        try {
          return findsertAgentEphemeralGitignore({
            dir: scene.dir,
            kind: 'cache',
          });
        } finally {
          if (ceilingBefore === undefined)
            delete process.env.GIT_CEILING_DIRECTORIES;
          else process.env.GIT_CEILING_DIRECTORIES = ceilingBefore;
        }
      });

      then('it creates the ignore; no index is a no-op, not a fault', () => {
        expect(result.status).toEqual('created');
        expect(readFileSync(join(scene.dir, '.gitignore'), 'utf8')).toEqual(
          AGENT_EPHEMERAL_GITIGNORE_CONTENT,
        );
      });
    });
  });

  given('[case7] a git repo whose index is locked', () => {
    // a real untrack fault must fail loud, never be swallowed
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({
        slug: 'ephemeral-gitignore-locked',
        git: true,
      });
      const cacheDir = join(repo, '.agent', '.cache');
      mkdirSync(cacheDir, { recursive: true });
      writeFileSync(join(cacheDir, 'stale.json'), '{}\n', 'utf8');
      execFileSync('git', ['add', '-A'], { cwd: repo });
      writeFileSync(join(repo, '.git', 'index.lock'), '', 'utf8');
      return { repo, cacheDir };
    });

    when('[t0] the self-ignore is created', () => {
      then('it throws a MalfunctionError that names the dir', async () => {
        const error = await getError(async () =>
          findsertAgentEphemeralGitignore({
            dir: scene.cacheDir,
            kind: 'cache',
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain(
          'could not untrack the dir before its .gitignore',
        );
        expect(error.message).toContain(scene.cacheDir);

        // the fault is the lock itself, never an outside-repo pathspec: git runs with
        //   `-C <dir>`, so the repo comes from the dir, not from process.cwd(). read git's
        //   own words from the cause — the hint also names index.lock, so the message
        //   alone would prove naught about which fault fired
        const cause = 'cause' in error ? error.cause : null;
        const gitMessage =
          cause instanceof Error ? cause.message : String(cause);
        expect(gitMessage).toContain('index.lock');
        expect(gitMessage).not.toContain('outside repository');
        expect(error.message).toContain('remove the stale .git/index.lock');
        expect(
          asSnapshotSafe({
            of: error.message,
            masks: [
              { path: scene.repo, into: '$REPO' },
              { path: realpathSync(scene.repo), into: '$REPO' },
            ],
          }),
        ).toMatchSnapshot();
      });

      then('it writes no .gitignore over a failed untrack', () => {
        // lstat sees a dangle link that a stat would miss; only ENOENT proves absence
        const error = getError(() =>
          lstatSync(join(scene.cacheDir, '.gitignore')),
        );
        expect(error).toMatchObject({ code: 'ENOENT' });
      });
    });
  });

  given(
    "[case8] a git repo whose actors.yml names `ambient: '@builder'`",
    () => {
      // the repo actor is the `ambient:` actor, so its dir is the one spared
      const scene = useBeforeAll(async () => {
        const repo = genTempDir({
          slug: 'ephemeral-gitignore-manifest',
          git: true,
        });
        mkdirSync(join(repo, '.agent'), { recursive: true });
        writeFileSync(
          join(repo, '.agent', 'actors.yml'),
          [
            "ambient: '@builder'",
            'actor:',
            '  - slug: builder',
            '    brain: anthropic/claude/code',
            '    roles: [ehmpathy/mechanic]',
          ].join('\n'),
          'utf8',
        );
        const actorsDir = join(repo, '.agent', '.actors');
        findsertAgentEphemeralGitignore({
          dir: actorsDir,
          kind: 'actors',
          repoPath: repo,
        });
        return { repo, actorsDir };
      });

      when('[t0] the .actors self-ignore is created', () => {
        then('it re-includes the `slug=builder` brain dir', () => {
          const content = readFileSync(
            join(scene.actorsDir, '.gitignore'),
            'utf8',
          );
          expect(content).toContain('\n!/actor.via.slug=builder/\n');
          expect(content).toContain(
            '\n!/actor.via.slug=builder/brain/.claude/\n',
          );
          expect(content).not.toContain('repo=ambient');
        });

        then(
          'git spares the `slug=builder` brain dir and ignores `repo=ambient`',
          () => {
            expect(
              getOneIsPathIgnoredByGit({
                repo: scene.repo,
                path: '.agent/.actors/actor.via.slug=builder/brain/.claude/keep.md',
              }),
            ).toBe(false);
            expect(
              getOneIsPathIgnoredByGit({
                repo: scene.repo,
                path: '.agent/.actors/actor.via.repo=ambient/brain/.claude/keep.md',
              }),
            ).toBe(true);
          },
        );
      });
    },
  );
});

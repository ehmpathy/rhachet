import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import {
  getOneIsRoleLinked,
  setupRoleFixtureRepo,
} from '@/blackbox/.test/infra/roleFixtureRepo';
import { setupStubBrainPath } from '@/blackbox/.test/infra/setupStubBrainPath';

/**
 * .what = the repo actor's brain dir, relative to a repo
 */
const ACTOR_BRAIN_DIR = '.agent/.actors/actor.via.repo=ambient/brain/.claude';

/**
 * .what = the paths of the two repo actor files a drop rewrites, relative to a repo
 */
const SETTINGS_REL = `${ACTOR_BRAIN_DIR}/settings.of.repo.json`;
const MANIFEST_REL = `${ACTOR_BRAIN_DIR}/hooks.dispatch.manifest`;

/**
 * .what = the resume a paused crew runs: a bare roleset that is the repo actor's own
 */
const RESUME_ARGS = [
  'enroll',
  'claude',
  '--roles',
  '+driver,+mechanic',
  '--resume',
  'a1b2c3d4',
];

type SettingsOfHooks = {
  hooks?: Record<string, Array<Record<string, unknown>>>;
};

/**
 * .what = the stderr a human reads, with the temp repo and home paths masked
 */
const asStderrMasked = (input: {
  stderr: string;
  dir: string;
  home: string;
}): string =>
  input.stderr
    .split(realpathSync(input.dir))
    .join('<repo>')
    .split(input.dir)
    .join('<repo>')
    .split(realpathSync(input.home))
    .join('<home>')
    .split(input.home)
    .join('<home>');

/**
 * .what = the cli, run in a home with no grove, so no role hook reaches the clone from the home
 */
const invoke = (input: {
  dir: string;
  home: string;
  args: string[];
  stubPath: string | null;
}) =>
  invokeRhachetCliBinary({
    args: input.args,
    cwd: input.dir,
    env: {
      HOME: input.home,
      ...(input.stubPath === null ? {} : { PATH: input.stubPath }),
    },
    logOnError: false,
  });

/**
 * .what = a repo whose roles are linked, and `init --hooks` run over them
 */
const setupInitedRepo = (input: {
  dir: string;
  home: string;
  roles: string[];
}): void => {
  setupRoleFixtureRepo({ dir: input.dir });
  const init = invoke({
    dir: input.dir,
    home: input.home,
    args: ['init', '--hooks', '--roles', ...input.roles],
    stubPath: null,
  });

  // a red init shows what the cli said, since the run logs no error of its own
  expect({ status: init.status, stderr: init.status === 0 ? '' : init.stderr }).toEqual({
    status: 0,
    stderr: '',
  });
};

/**
 * .what = the hooks of a role no link names, written by hand into the repo actor settings,
 *         the way a tracked file from another tree carries them; plus one hook with no author
 */
const setFileWithStaleHooks = (input: { dir: string }): { text: string } => {
  const path = join(input.dir, SETTINGS_REL);
  // the file is one this test wrote, so its shape is known; the cast names it
  const settings = JSON.parse(readFileSync(path, 'utf8')) as SettingsOfHooks;
  const hooks = settings.hooks ?? {};
  hooks.SessionStart = [
    ...(hooks.SessionStart ?? []),
    {
      matcher: '*',
      hooks: [
        {
          type: 'command',
          command: 'echo achiever-boot',
          author: 'repo=bhrain/role=achiever',
        },
        {
          type: 'command',
          command: 'echo driver-boot',
          author: 'repo=bhrain/role=driver',
        },
      ],
    },
  ];
  hooks.Stop = [
    ...(hooks.Stop ?? []),
    {
      hooks: [
        {
          type: 'command',
          command: 'echo telepath-stop',
          author: 'repo=bhrain/role=telepath',
        },
      ],
    },
  ];
  hooks.PreToolUse = [
    ...(hooks.PreToolUse ?? []),
    {
      matcher: '*',
      hooks: [{ type: 'command', command: 'echo by-hand' }],
    },
  ];
  const text = JSON.stringify({ ...settings, hooks }, null, 2);
  writeFileSync(path, text);
  return { text };
};

/**
 * .what = a manifest of dispatch rules, and the settings hook that names it, written by hand
 * .why = the fixture roles carry no hooks, so init writes neither; the manifest is the shape a
 *         tracked file from another tree carries: rules of a role no link names, and one of a role
 *         that is linked
 */
const setFileWithStaleManifest = (input: { dir: string }): void => {
  const asRule = (rule: { event: string; role: string }): string =>
    [
      rule.event,
      '*',
      '5',
      `repo=bhrain/role=${rule.role}`,
      'shell',
      '',
      '',
      '',
      `echo ${rule.role}-${rule.event}`,
      '',
    ].join('\x1f');
  const rules = [
    { event: 'SessionStart', role: 'driver' },
    { event: 'SessionStart', role: 'achiever' },
    { event: 'Stop', role: 'achiever' },
    { event: 'Stop', role: 'telepath' },
  ];
  writeFileSync(
    join(input.dir, MANIFEST_REL),
    [
      '# rhachet hooks.dispatch manifest v1 — written by `rhx init --hooks`; fields split by \\x1f',
      ...rules.flatMap((rule) => [`# ${rule.event} · * · 5s · ${rule.role}`, asRule(rule)]),
      '',
    ].join('\n'),
  );
  const path = join(input.dir, SETTINGS_REL);
  // the file is one this test wrote, so its shape is known; the cast names it
  const settings = JSON.parse(readFileSync(path, 'utf8')) as SettingsOfHooks;
  const hooks = settings.hooks ?? {};
  hooks.SessionStart = [
    ...(hooks.SessionStart ?? []),
    {
      matcher: '*',
      hooks: [
        {
          type: 'command',
          command:
            'bash ./node_modules/rhachet/bin/hooks.dispatch.sh .claude/hooks.dispatch.manifest SessionStart',
          timeout: 65,
          author: 'rhachet/hooks.dispatch',
        },
      ],
    },
  ];
  writeFileSync(path, JSON.stringify({ ...settings, hooks }, null, 2));
};

/**
 * .what = the lines of a dispatch manifest that a role authored, comments skipped
 */
const getAllManifestLinesOfRoles = (input: {
  text: string;
  roles: string[];
}): string[] =>
  input.text
    .split('\n')
    .filter((line) => !line.startsWith('#'))
    .filter((line) =>
      input.roles.some((role) => line.includes(`repo=bhrain/role=${role}`)),
    );

/**
 * .what = the three lines of the drop receipt on stderr, or null where none was said
 * .why = a snapshot of the whole stderr would pin every other receipt of the enroll; the tree is
 *   the contract of this change, and it has no path that varies between runs
 */
const getOneDropTreeOfStderr = (input: { stderr: string }): string | null => {
  const lines = input.stderr.split('\n');
  const at = lines.findIndex((line) => line.startsWith('ℹ dropped'));
  // the tree was not said, so there is none to return
  if (at < 0) return null;

  return lines.slice(at, at + 3).join('\n');
};

/**
 * .what = each drop tree on stderr, three lines each, in the order they were said
 */
const getAllDropTreesOfStderr = (input: { stderr: string }): string[] => {
  const lines = input.stderr.split('\n');
  return lines.flatMap((line, at) =>
    line.startsWith('ℹ dropped') ? [lines.slice(at, at + 3).join('\n')] : [],
  );
};

describe('rhx enroll drops the hooks of roles not linked (acceptance)', () => {
  given('[case1] repo actor settings that name the hooks of two roles no link names (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-unlinked-hooks-settings' });
    const home = genTempDir({ slug: 'enroll-unlinked-hooks-settings-home' });
    const scene = useBeforeAll(async () => {
      setupInitedRepo({ dir, home, roles: ['mechanic', 'driver'] });
      const stale = setFileWithStaleHooks({ dir });
      return { stubPath: setupStubBrainPath({ dir }), stale };
    });

    when('[t0] the resume runs', () => {
      const run = useThen('it runs', () =>
        invoke({ dir, home, args: RESUME_ARGS, stubPath: scene.stubPath }),
      );

      then('neither role is linked, and both have hooks in the file', () => {
        expect(getOneIsRoleLinked({ dir, role: 'achiever' })).toEqual(false);
        expect(getOneIsRoleLinked({ dir, role: 'telepath' })).toEqual(false);
        expect(scene.stale.text).toContain('repo=bhrain/role=achiever');
      });

      then('the resume is not refused', () => {
        expect(run.stderr).not.toContain('not enrolled in');
        expect(run.status).toEqual(0);
      });

      then('a tree says how many hooks, which roles, which file', () => {
        expect(run.stderr).toContain(
          `dropped 2 hooks of roles not linked\n├─ roles = bhrain/achiever, bhrain/telepath\n└─ from = ${SETTINGS_REL}`,
        );
        expect(getOneDropTreeOfStderr({ stderr: run.stderr })).toMatchSnapshot();
      });

      then('the file has no hook of either role, and keeps the rest', () => {
        const text = readFileSync(join(dir, SETTINGS_REL), 'utf8');
        expect(text).not.toContain('repo=bhrain/role=achiever');
        expect(text).not.toContain('repo=bhrain/role=telepath');
        expect(text).toContain('repo=bhrain/role=driver');
      });

      then('a hook with no author is still there', () => {
        expect(readFileSync(join(dir, SETTINGS_REL), 'utf8')).toContain(
          'echo by-hand',
        );
      });
    });

    when('[t1] the same resume runs again', () => {
      const run = useThen('it runs', () =>
        invoke({ dir, home, args: RESUME_ARGS, stubPath: scene.stubPath }),
      );

      then('it exits 0 and says naught of a drop', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('dropped');
      });
    });

    when('[t2] git puts the stale file back, and the resume runs', () => {
      const run = useThen('it runs', () => {
        writeFileSync(join(dir, SETTINGS_REL), scene.stale.text);
        return invoke({
          dir,
          home,
          args: RESUME_ARGS,
          stubPath: scene.stubPath,
        });
      });

      then('the drop happens again, and is said again', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).toContain(
          `dropped 2 hooks of roles not linked\n├─ roles = bhrain/achiever, bhrain/telepath\n└─ from = ${SETTINGS_REL}`,
        );
      });
    });
  });

  given('[case3] the repo stop sweep, with no `.this` role linked, known-bad until #988 (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-unlinked-hooks-sweep' });
    const home = genTempDir({ slug: 'enroll-unlinked-hooks-sweep-home' });
    const scene = useBeforeAll(async () => {
      setupInitedRepo({ dir, home, roles: ['mechanic', 'driver'] });
      const path = join(dir, SETTINGS_REL);
      // the file is one this test wrote, so its shape is known; the cast names it
      const settings = JSON.parse(
        readFileSync(path, 'utf8'),
      ) as SettingsOfHooks;
      const hooks = settings.hooks ?? {};
      hooks.Stop = [
        ...(hooks.Stop ?? []),
        {
          hooks: [
            {
              type: 'command',
              command: 'npx rhx roles cost --all --when hook.onStop',
              author: 'repo=.this/role=any',
            },
            {
              type: 'command',
              command: 'echo telepath-stop',
              author: 'repo=bhrain/role=telepath',
            },
          ],
        },
      ];
      writeFileSync(path, JSON.stringify({ ...settings, hooks }, null, 2));
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] the resume runs', () => {
      const run = useThen('it runs', () =>
        invoke({ dir, home, args: RESUME_ARGS, stubPath: scene.stubPath }),
      );

      // the spawn check reads a sweep no mod arms as a leak, and #988 changes that on purpose;
      //   this case pins the refusal as it stands, so the day #988 lands it turns red and flips
      //   to a resume (status 0). the drop is the half that must never remove the sweep itself
      then('the resume is refused at the spawn check, for the sweep alone', () => {
        expect(run.status).toEqual(1);
        expect(run.stderr).toContain('not enrolled in');
        expect(run.stderr).toContain('repo=.this/role=any');
        expect(run.stderr).not.toContain('repo=bhrain/role=telepath');
        expect(asStderrMasked({ stderr: run.stderr, dir, home })).toMatchSnapshot();
      });

      then('the drop names the telepath hook alone', () => {
        expect(run.stderr).toContain(
          `dropped 1 hook of roles not linked\n├─ roles = bhrain/telepath\n└─ from = ${SETTINGS_REL}`,
        );
      });

      then('the stop sweep stays', () => {
        const text = readFileSync(join(dir, SETTINGS_REL), 'utf8');
        expect(text).toContain('roles cost --all --when hook.onStop');
        expect(text).not.toContain('telepath-stop');
      });
    });
  });

  given('[case2] a repo actor manifest that names the rules of two roles whose links are gone (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-unlinked-hooks-manifest' });
    const home = genTempDir({ slug: 'enroll-unlinked-hooks-manifest-home' });
    const scene = useBeforeAll(async () => {
      setupInitedRepo({
        dir,
        home,
        roles: ['mechanic', 'driver', 'achiever', 'telepath'],
      });
      setFileWithStaleManifest({ dir });
      expect(existsSync(join(dir, MANIFEST_REL))).toEqual(true);
      const before = readFileSync(join(dir, MANIFEST_REL), 'utf8');
      const staleLines = getAllManifestLinesOfRoles({
        text: before,
        roles: ['achiever', 'telepath'],
      });
      // the links go, as they would in a tree the roles were never linked in; the manifest stays
      rmSync(join(dir, '.agent', 'repo=bhrain', 'role=achiever'), {
        force: true,
        recursive: true,
      });
      rmSync(join(dir, '.agent', 'repo=bhrain', 'role=telepath'), {
        force: true,
        recursive: true,
      });
      return { stubPath: setupStubBrainPath({ dir }), staleLines };
    });

    when('[t0] the resume runs', () => {
      const run = useThen('it runs', () =>
        invoke({ dir, home, args: RESUME_ARGS, stubPath: scene.stubPath }),
      );

      then('both roles have rules in the manifest, and neither is linked', () => {
        expect(scene.staleLines.length).toBeGreaterThan(0);
        expect(getOneIsRoleLinked({ dir, role: 'achiever' })).toEqual(false);
        expect(getOneIsRoleLinked({ dir, role: 'telepath' })).toEqual(false);
      });

      then('the resume is not refused', () => {
        expect(run.stderr).not.toContain('not enrolled in');
        expect(run.status).toEqual(0);
      });

      then('a tree says how many rules, which roles, which file', () => {
        expect(run.stderr).toContain(
          `dropped ${scene.staleLines.length} rules of roles not linked\n├─ roles = bhrain/achiever, bhrain/telepath\n└─ from = ${MANIFEST_REL}`,
        );
        expect(getOneDropTreeOfStderr({ stderr: run.stderr })).toMatchSnapshot();
      });

      then('the manifest has no rule of either role, and keeps the rest', () => {
        const text = readFileSync(join(dir, MANIFEST_REL), 'utf8');
        expect(
          getAllManifestLinesOfRoles({
            text,
            roles: ['achiever', 'telepath'],
          }),
        ).toEqual([]);
        expect(text).toContain('repo=bhrain/role=driver');
      });

      then('the settings still name the dispatchers', () => {
        expect(readFileSync(join(dir, SETTINGS_REL), 'utf8')).toContain(
          'hooks.dispatch',
        );
      });
    });
  });

  given('[case5] stale entries in both files, in one resume (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-unlinked-hooks-both' });
    const home = genTempDir({ slug: 'enroll-unlinked-hooks-both-home' });
    const scene = useBeforeAll(async () => {
      setupInitedRepo({
        dir,
        home,
        roles: ['mechanic', 'driver', 'achiever', 'telepath'],
      });
      setFileWithStaleHooks({ dir });
      setFileWithStaleManifest({ dir });
      rmSync(join(dir, '.agent', 'repo=bhrain', 'role=achiever'), {
        force: true,
        recursive: true,
      });
      rmSync(join(dir, '.agent', 'repo=bhrain', 'role=telepath'), {
        force: true,
        recursive: true,
      });
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] the resume runs', () => {
      const run = useThen('it runs', () =>
        invoke({ dir, home, args: RESUME_ARGS, stubPath: scene.stubPath }),
      );

      then('the resume is not refused', () => {
        expect(run.stderr).not.toContain('not enrolled in');
        expect(run.status).toEqual(0);
      });

      then('two trees are said, the manifest first, then the settings', () => {
        const trees = getAllDropTreesOfStderr({ stderr: run.stderr });
        expect(trees).toHaveLength(2);
        expect(trees[0]).toContain(MANIFEST_REL);
        expect(trees[1]).toContain(SETTINGS_REL);
        expect(trees.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case6] the same stale settings, with the json output of a supervisor (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-unlinked-hooks-json' });
    const home = genTempDir({ slug: 'enroll-unlinked-hooks-json-home' });
    const scene = useBeforeAll(async () => {
      setupInitedRepo({ dir, home, roles: ['mechanic', 'driver'] });
      setFileWithStaleHooks({ dir });
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] the resume runs with --output json', () => {
      const run = useThen('it runs', () =>
        invoke({
          dir,
          home,
          args: [...RESUME_ARGS, '--output', 'json'],
          stubPath: scene.stubPath,
        }),
      );

      then('the tree goes to stderr, and stdout says naught of the drop', () => {
        expect(run.status).toEqual(0);
        expect(run.stdout).not.toContain('dropped');
        expect(getOneDropTreeOfStderr({ stderr: run.stderr })).toMatchSnapshot();
      });
    });
  });

  given('[case7] stale settings, and `rhx init --hooks` runs before any enroll (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-unlinked-hooks-init' });
    const home = genTempDir({ slug: 'enroll-unlinked-hooks-init-home' });
    const scene = useBeforeAll(async () => {
      setupInitedRepo({ dir, home, roles: ['mechanic', 'driver'] });
      setFileWithStaleHooks({ dir });
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] init runs over the stale file', () => {
      const run = useThen('it runs', () =>
        invoke({
          dir,
          home,
          args: ['init', '--hooks', '--roles', 'mechanic', 'driver'],
          stubPath: null,
        }),
      );

      then('init exits 0, says no drop, and leaves the cure to the enroll', () => {
        expect(run.status).toEqual(0);
        expect(getOneDropTreeOfStderr({ stderr: run.stderr })).toBeNull();
        expect(readFileSync(join(dir, SETTINGS_REL), 'utf8')).toContain(
          'repo=bhrain/role=achiever',
        );
      });
    });

    when('[t1] the resume runs after init', () => {
      const run = useThen('it runs', () =>
        invoke({ dir, home, args: RESUME_ARGS, stubPath: scene.stubPath }),
      );

      then('the enroll drops the stale hooks, and says so', () => {
        expect(run.status).toEqual(0);
        expect(getOneDropTreeOfStderr({ stderr: run.stderr })).toMatchSnapshot();
        const text = readFileSync(join(dir, SETTINGS_REL), 'utf8');
        expect(text).not.toContain('repo=bhrain/role=achiever');
        expect(text).toContain('echo by-hand');
      });
    });
  });

  given('[case4] a role that is linked but not enrolled, its hook in the home grove (#941)', () => {
    const dir = genTempDir({ slug: 'enroll-unlinked-hooks-blend' });
    const home = genTempDir({ slug: 'enroll-unlinked-hooks-blend-home' });
    const scene = useBeforeAll(async () => {
      setupInitedRepo({ dir, home, roles: ['mechanic', 'driver'] });
      mkdirSync(join(home, '.claude'), { recursive: true });
      writeFileSync(
        join(home, '.claude', 'settings.json'),
        JSON.stringify({
          hooks: {
            SessionStart: [
              {
                matcher: '*',
                hooks: [
                  {
                    type: 'command',
                    command: 'echo driver-boot',
                    author: 'repo=bhrain/role=driver',
                  },
                ],
              },
            ],
          },
        }),
      );
      return { stubPath: setupStubBrainPath({ dir }) };
    });

    when('[t0] the resume enrolls mechanic without driver', () => {
      const run = useThen('it runs', () =>
        invoke({
          dir,
          home,
          args: ['enroll', 'claude', '--roles', '-driver', '--resume', 'a1b2c3d4'],
          stubPath: scene.stubPath,
        }),
      );

      then('driver is linked, so it is not a role to drop', () => {
        expect(getOneIsRoleLinked({ dir, role: 'driver' })).toEqual(true);
      });

      then('the resume is still refused, as a real blend', () => {
        expect(run.status).toEqual(2);
        expect(run.stderr).toContain('not enrolled in');
        expect(run.stderr).toContain('repo=bhrain/role=driver');
        expect(asStderrMasked({ stderr: run.stderr, dir, home })).toMatchSnapshot();
      });

      then('no drop is said, since no role is unlinked', () => {
        expect(getOneDropTreeOfStderr({ stderr: run.stderr })).toBeNull();
      });
    });
  });
});

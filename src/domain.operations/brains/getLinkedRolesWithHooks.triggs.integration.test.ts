import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';
import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';
import { importPackageExports } from '@src/infra/importEsmSafe/importPackageExports';

import { getLinkedRolesWithHooks } from './getLinkedRolesWithHooks';

/**
 * .mock = the npm package load leaf (`importPackageExports`)
 * .why = each case needs a package whose role has other hooks; a real one per case is an install per case
 * .real = `src/infra/importEsmSafe/`, and `src/contract/cli/invokeInit.integration.test.ts`
 */
jest.mock('@src/infra/importEsmSafe/importPackageExports');
const mockImportPackageExports = importPackageExports as jest.Mock;

const GUARD = [
  '    - source: hook://brain.onTool',
  '      filter: { what: Bash, when: before }',
  '      invoke: rhx tide.guard',
];

/**
 * .what = the roster of a repo whose package's role has these hooks in code, and these files
 */
const getRoster = async (input: {
  slug: string;
  onBrain: RoleHooksOnBrain | null;
  files: Parameters<typeof genSampleRepoWithMechs>[0]['files'];
  rolesHeld?: string[];
}) => {
  mockImportPackageExports.mockResolvedValue({
    ok: true,
    module: {
      getRoleRegistry: () => ({
        slug: 'surfschool',
        roles: [
          {
            slug: 'surfer',
            ...(input.onBrain && { hooks: { onBrain: input.onBrain } }),
          },
        ],
      }),
    },
  });
  const { context } = genSampleRepoWithMechs(input);
  const { roles, errors, bans } = await getLinkedRolesWithHooks(
    { rolesHeld: input.rolesHeld ?? null },
    context,
  );
  return {
    errors,
    bans,
    read: Object.fromEntries(
      Array.from(roles, (role) => [
        `${role.repo}/${role.slug}`,
        role.hooksRead,
      ]),
    ),
    hooks: Object.fromEntries(
      Array.from(roles, (role) => [
        `${role.repo}/${role.slug}`,
        role.hooks?.onBrain,
      ]),
    ),
  };
};

describe('getLinkedRolesWithHooks, of the hooks under `triggs`', () => {
  given('[case1] a role that declares a guard there, and none in code', () => {
    const roster = useBeforeAll(async () =>
      getRoster({
        slug: 'hooks-of-triggs-alone',
        onBrain: null,
        files: { package: ['triggs:', '  hook:', ...GUARD] },
      }),
    );

    when('[t0] the roster is read', () => {
      then('the role is in it, with that guard', () => {
        expect(roster.errors).toEqual([]);
        expect(roster.hooks['surfschool/surfer']?.onTool).toEqual([
          {
            command: 'rhx tide.guard',
            timeout: 'PT60S',
            filter: { what: 'Bash', when: 'before' },
            form: 'triggs',
          },
        ]);
      });

      then("the repo's own role, which declares none, is not", () => {
        expect(Object.keys(roster.hooks)).toEqual(['surfschool/surfer']);
      });
    });
  });

  given('[case2] a guard in both places, beside one in code alone', () => {
    const roster = useBeforeAll(async () =>
      getRoster({
        slug: 'hooks-of-both-places',
        onBrain: {
          onTool: [
            { command: 'rhx tide.guard', timeout: 'PT5S' },
            { command: 'rhx wax.board', timeout: 'PT5S' },
          ],
          onStop: [{ command: 'echo done', timeout: 'PT5S' }],
        },
        files: { package: ['triggs:', '  hook:', ...GUARD] },
      }),
    );

    when('[t0] the roster is read', () => {
      then('it is one hook, by its entry under `triggs`', () => {
        const { onTool = [], onStop = [] } =
          roster.hooks['surfschool/surfer'] ?? {};
        expect(
          Array.from(onTool, ({ command, form }) => ({ command, form })),
        ).toEqual([
          { command: 'rhx wax.board', form: undefined },
          { command: 'rhx tide.guard', form: 'triggs' },
        ]);
        expect(onStop).toEqual([{ command: 'echo done', timeout: 'PT5S' }]);
      });
    });
  });

  given('[case3] a guard with a wall, and a repo that caps it lower', () => {
    const files = {
      package: [
        'triggs:',
        '  hook:',
        ...GUARD,
        '      budget: { time: { wall: PT9S } }',
      ],
    };

    when('[t0] no cap is set', () => {
      const roster = useBeforeAll(async () =>
        getRoster({ slug: 'hooks-of-a-wall', onBrain: null, files }),
      );

      then('its timeout is its own wall', () => {
        const [guard] = roster.hooks['surfschool/surfer']?.onTool ?? [];
        expect(guard?.timeout).toEqual('PT9S');
      });
    });

    when('[t1] the repo caps that event', () => {
      const roster = useBeforeAll(async () =>
        getRoster({
          slug: 'hooks-of-a-capped-wall',
          onBrain: null,
          files: {
            ...files,
            repo: [
              'triggs:',
              '  hook:',
              '    - source: hook://brain.onTool',
              '      budget: { time: { wall: PT2S } }',
            ],
          },
        }),
      );

      then('its timeout is the cap', () => {
        const [guard] = roster.hooks['surfschool/surfer']?.onTool ?? [];
        expect(guard?.timeout).toEqual('PT2S');
      });
    });
  });

  given('[case4] a repo that forbids hooks on tool calls and on stops', () => {
    const roster = useBeforeAll(async () =>
      getRoster({
        slug: 'hooks-of-a-ban',
        onBrain: {
          onTool: [{ command: 'rhx wax.board', timeout: 'PT5S' }],
          onBoot: [{ command: 'echo hi', timeout: 'PT5S' }],
        },
        files: {
          package: ['triggs:', '  hook:', ...GUARD],
          modBoot: [`of: surfschool@1.0.0`],
          repo: [
            'triggs:',
            '  hook:',
            '    - source: hook://brain.onTool',
            '      forbid: { reason: no guards here }',
            '    - source: hook://brain.onStop',
            '      forbid: { reason: no stops here }',
          ],
        },
      }),
    );

    when('[t0] the roster is read', () => {
      then('no hook of either place is on that event', () => {
        const { onTool, onBoot } = roster.hooks['surfschool/surfer'] ?? {};
        expect(onTool).toEqual([]);
        expect(onBoot).toHaveLength(1);
      });

      then(
        'each guard left out is told, of both places, and a ban of none is not',
        () => {
          const role = { repo: 'surfschool', role: 'surfer' };
          expect(roster.bans).toEqual([
            {
              source: 'hook://brain.onTool',
              reason: 'no guards here',
              hooks: [
                { role, command: 'rhx tide.guard' },
                { role, command: 'rhx wax.board' },
              ],
            },
          ]);
        },
      );

      then("rhachet's own sweep stays: no role declared it", () => {
        const [sweep] = roster.hooks['.this/any']?.onStop ?? [];
        expect(sweep?.command).toContain('roles cost --all');
      });
    });
  });

  given("[case6] a role whose `mech.yml` won't parse", () => {
    const roster = useBeforeAll(async () =>
      getRoster({
        slug: 'hooks-of-an-unread-mech',
        onBrain: null,
        files: { package: ['triggs: [', '  hook'], own: ['triggs: ['] },
      }),
    );

    when('[t0] the roster is read', () => {
      then('each is in it, though no hook is in view, as read in part', () => {
        expect(roster.read).toEqual({
          'surfschool/surfer': 'part',
          '.this/any': 'part',
        });
        expect(roster.errors).toEqual([]);
      });
    });
  });

  given('[case7] a role whose hooks in code have a shape no one knows', () => {
    const roster = useBeforeAll(async () =>
      getRoster({
        slug: 'hooks-of-a-malformed-role',
        onBrain: { onTool: { command: 'echo hi' } } as never,
        files: {
          own: [
            'triggs:',
            '  hook:',
            '    - source: hook://brain.onStop',
            '      filter: null',
            '      invoke: rhx say.hello',
          ],
        },
      }),
    );

    when('[t0] the roster is read', () => {
      then('it is that role’s fault alone', () => {
        expect(
          roster.errors.flatMap(({ repoSlug, roleSlug }) => [
            `${repoSlug}/${roleSlug}`,
          ]),
        ).toEqual(['surfschool/surfer']);
        expect(roster.read).toEqual({ '.this/any': 'whole' });
      });
    });
  });

  given("[case5] the repo's own role with a hook there", () => {
    const files = {
      own: [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onStop',
        '      filter: null',
        '      invoke: rhx say.hello',
      ],
    };

    when('[t0] the whole roster is read', () => {
      const roster = useBeforeAll(async () =>
        getRoster({ slug: 'hooks-of-own', onBrain: null, files }),
      );

      then('the role is in it', () => {
        expect(roster.hooks['.this/any']?.onStop).toEqual([
          { command: 'rhx say.hello', timeout: 'PT60S', form: 'triggs' },
        ]);
      });
    });

    when('[t1] a mod arms the sweep too, for one who has another role', () => {
      const rosterOf = async (rolesHeld: string[]) =>
        getRoster({
          slug: 'hooks-of-own-with-sweep',
          onBrain: null,
          files: { ...files, modBoot: ['of: surfschool@1.0.0'] },
          rolesHeld,
        });
      const roster = useBeforeAll(async () => ({
        ofOwn: await rosterOf(['any']),
        ofOther: await rosterOf(['surfer']),
      }));
      const asCommands = (hooks: RoleHooksOnBrain | undefined) =>
        Array.from(hooks?.onStop ?? [], ({ command }) => command);

      then('one who has the role gets both', () => {
        expect(asCommands(roster.ofOwn.hooks['.this/any'])).toEqual([
          expect.stringContaining('roles cost --all'),
          'rhx say.hello',
        ]);
      });

      then('the other gets the sweep alone', () => {
        expect(asCommands(roster.ofOther.hooks['.this/any'])).toEqual([
          expect.stringContaining('roles cost --all'),
        ]);
      });
    });
  });
});

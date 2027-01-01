import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';
import { genBrainHooksAdapterForClaudeCode } from '@src/_topublish/rhachet-brains-anthropic/src/hooks/genBrainHooksAdapterForClaudeCode';
import { REPO_THIS_BUDGET_HOOK_COMMAND } from '@src/domain.operations/brains/asRepoThisSweepCarrierRole';

import { readdirSync } from 'node:fs';

/**
 * .mock = the adapter lookup only: it loads the brain packages a repo installs, and a temp
 *   repo installs none. it answers with the real claude adapter from this repo, so what claude is
 *   detected by runs for real
 */
jest.mock('@src/domain.operations/config/getBrainHooksAdapterByConfigImplicit');

import { getBrainHooksAdapterByConfigImplicit } from '@src/domain.operations/config/getBrainHooksAdapterByConfigImplicit';

import { getAllHooksOfLinkedRolesForClaudeCode } from './getAllHooksOfLinkedRolesForClaudeCode';

const mockGetAdapter = getBrainHooksAdapterByConfigImplicit as jest.Mock;

/**
 * .what = what the linked roles of a temp repo with these files declare, for these roles
 */
const getHooksOf = async (input: {
  slug: string;
  files: Record<string, string>;
  roles: string[];
}) => {
  const repoPath = genTempDir({ slug: input.slug });
  genSampleFileTree({ dir: repoPath, files: input.files });
  const entriesBefore = readdirSync(repoPath, { recursive: true }).sort();
  const union = await getAllHooksOfLinkedRolesForClaudeCode({
    repoPath,
    roles: input.roles,
  });
  const entriesAfter = readdirSync(repoPath, { recursive: true }).sort();
  return {
    union,
    readOf: Object.fromEntries(
      (union?.roles ?? []).flatMap(({ author, read }) => [[author, read]]),
    ),
    authorsOfFaults: union?.faults.flatMap(({ author }) => [author]),
    entriesBefore,
    entriesAfter,
  };
};

/**
 * .what = the roles the actor under test has — `any` for the `.this` budget gate, `phantom`
 *   for the unreadable package of case4
 */
const ROLES_OF_ACTOR = ['any', 'phantom'];

const FILES_CLAUDE_SEEDED = { '.claude/settings.of.repo.json': '{}\n' };
const FILES_THIS_BUDGETED = {
  '.agent/repo=.this/role=any/boot.yml':
    'budget:\n  tokens: 5_000\nbriefs:\n  say: []\n',
};
const FILES_GHOST = {
  '.agent/repo=ghost/role=phantom/readme.md': '# phantom\n',
};

describe('getAllHooksOfLinkedRolesForClaudeCode', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAdapter.mockImplementation(
      async (input: { configTargetDir: string }) =>
        genBrainHooksAdapterForClaudeCode({ repoPath: input.configTargetDir }),
    );
  });

  given('[case1] a repo where no claude brain is detected', () => {
    const scene = useBeforeAll(async () =>
      getHooksOf({
        slug: 'hooks-union-no-claude',
        files: FILES_THIS_BUDGETED,
        roles: ROLES_OF_ACTOR,
      }),
    );

    when('[t0] the hooks are read', () => {
      then('no one can say what claude should have', () => {
        expect(scene.union).toBeNull();
      });
    });
  });

  given('[case2] claude detected, and no linked role declares a hook', () => {
    const scene = useBeforeAll(async () =>
      getHooksOf({
        slug: 'hooks-union-no-roles',
        files: FILES_CLAUDE_SEEDED,
        roles: ROLES_OF_ACTOR,
      }),
    );

    when('[t0] the hooks are read', () => {
      then('it has none', () => {
        expect(scene.union).toEqual({ roles: [], faults: [] });
      });
    });
  });

  given(
    '[case3] claude detected, and a `.this` role whose boot.yml declares a budget',
    () => {
      const scene = useBeforeAll(async () =>
        getHooksOf({
          slug: 'hooks-union-budget',
          files: { ...FILES_CLAUDE_SEEDED, ...FILES_THIS_BUDGETED },
          roles: ROLES_OF_ACTOR,
        }),
      );

      when('[t0] the hooks are read', () => {
        then('it has the budget gate of that role', () => {
          expect(scene.union).toMatchObject({
            roles: [
              {
                author: 'repo=.this/role=any',
                read: 'whole',
                hooks: [
                  { event: 'onStop', command: REPO_THIS_BUDGET_HOOK_COMMAND },
                ],
              },
            ],
            faults: [],
          });
        });

        then('no file is written', () => {
          expect(scene.entriesAfter).toEqual(scene.entriesBefore);
        });
      });
    },
  );

  given(
    '[case4] claude detected, and a linked role whose package cannot be read',
    () => {
      const scene = useBeforeAll(async () =>
        getHooksOf({
          slug: 'hooks-union-fault',
          files: {
            ...FILES_CLAUDE_SEEDED,
            ...FILES_THIS_BUDGETED,
            ...FILES_GHOST,
          },
          roles: ROLES_OF_ACTOR,
        }),
      );

      when('[t0] the hooks are read', () => {
        then(
          'it is no throw: that role is unread, and every other read',
          () => {
            expect(scene.readOf).toEqual({
              'repo=ghost/role=phantom': 'none',
              'repo=.this/role=any': 'whole',
            });
          },
        );

        then('that role is told, and no other', () => {
          expect(scene.authorsOfFaults).toEqual(['repo=ghost/role=phantom']);
        });

        then(
          'its fault is no silent absence: it carries the error of the package that will not load',
          () => {
            const [fault] = scene.union?.faults ?? [];
            expect(fault?.error).toBeInstanceOf(Error);
            expect(fault?.error.message).toContain('rhachet-roles-ghost');
          },
        );
      });
    },
  );

  given(
    '[case5] claude detected, and an unreadable linked role the actor does not have',
    () => {
      const scene = useBeforeAll(async () =>
        getHooksOf({
          slug: 'hooks-union-stale-link',
          files: {
            ...FILES_CLAUDE_SEEDED,
            ...FILES_THIS_BUDGETED,
            ...FILES_GHOST,
          },
          roles: ['any'],
        }),
      );

      when('[t0] the hooks are read for that actor', () => {
        then('the stale link is told to no actor that never had it', () => {
          expect(scene.authorsOfFaults).toEqual([]);
          expect(scene.readOf).toEqual({ 'repo=.this/role=any': 'whole' });
        });
      });
    },
  );

  given(
    '[case6] claude detected, and a hooked role the actor does not have',
    () => {
      const scene = useBeforeAll(async () =>
        getHooksOf({
          slug: 'hooks-union-not-its-own',
          files: { ...FILES_CLAUDE_SEEDED, ...FILES_THIS_BUDGETED },
          roles: ['mechanic'],
        }),
      );

      when('[t0] the hooks are read for that actor', () => {
        then('it has none', () => {
          expect(scene.union).toEqual({ roles: [], faults: [] });
        });
      });
    },
  );
});
